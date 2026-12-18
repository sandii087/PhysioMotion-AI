"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Box,
  ChevronDown,
  Eye,
  EyeOff,
  Focus,
  Layers,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  Search,
  Tag,
  X,
} from "lucide-react";
import {
  Component,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type ErrorInfo,
  type ReactNode,
} from "react";
import type { ProjectedLabel } from "@/components/anatomy-scene";
import {
  ANATOMY_SOURCE,
  getJointPreset,
  getStructure,
  isStructureInMode,
  JOINT_PRESETS,
  REGION_GROUPS,
  regionGroupFor,
  STRUCTURE_COUNTS,
  STRUCTURE_TYPE_LABELS,
  structures,
  VIEWER_MODES,
  type AnatomyStructure,
  type CameraView,
  type JointPresetId,
  type StructureType,
  type ViewerMode,
} from "@/lib/anatomy";
import {
  anatomyMotionList,
  getAnatomyMotion,
  isMotionKind,
  type MotionKind,
} from "@/lib/anatomy-motions";
import { parseViewerTool, VIEWER_TOOL_EVENT } from "@/lib/anatomy-tools";
import {
  activeHighlightIds,
  createViewerState,
  currentMotionMeta,
  viewerReducer,
} from "@/lib/anatomy-viewer-state";
import { recordLearningEvent } from "@/lib/learning-events-client";

const AnatomyScene = dynamic(() => import("@/components/anatomy-scene"), {
  ssr: false,
  loading: () => null,
});

export type AnatomyVariant = "lab" | "detail" | "compact" | "hero";

export type AnatomyViewerProps = {
  variant?: AnatomyVariant | "thumbnail";
  initialMotion?: MotionKind | null;
  initialView?: CameraView;
  initialMode?: ViewerMode;
  initialJointId?: JointPresetId | null;
  initialCompare?: boolean;
  initialHighlightIds?: string[];
  initialSelectedId?: string | null;
  labels?: boolean;
  autoRotate?: boolean;
  trackActivity?: boolean;
  movementSlug?: string;
  listenForTools?: boolean;
  viewerId?: string;
  className?: string;
};

const CAMERA_VIEWS: Array<{ id: CameraView; label: string; shortLabel: string }> = [
  { id: "front", label: "Front view", shortLabel: "Front" },
  { id: "side", label: "Side view", shortLabel: "Side" },
  { id: "posterior", label: "Posterior view", shortLabel: "Posterior" },
  { id: "threeQuarter", label: "Three-quarter view", shortLabel: "3/4" },
];

const TYPE_FILTERS: Array<{ id: "all" | StructureType; label: string }> = [
  { id: "all", label: "All" },
  { id: "bone", label: "Bones" },
  { id: "muscle", label: "Muscles" },
  { id: "ligament", label: "Ligaments" },
  { id: "tendon", label: "Tendons" },
  { id: "skin", label: "Surface" },
];

const TYPE_ORDER: Record<StructureType, number> = {
  bone: 0,
  muscle: 1,
  ligament: 2,
  tendon: 3,
  skin: 4,
};

const ORDERED_STRUCTURES = [...structures].sort((a, b) => {
  const groupCompare = REGION_GROUPS.findIndex((g) => g.label === regionGroupFor(a.region)) -
    REGION_GROUPS.findIndex((g) => g.label === regionGroupFor(b.region));
  if (groupCompare !== 0) return groupCompare;
  const typeCompare = TYPE_ORDER[a.type] - TYPE_ORDER[b.type];
  if (typeCompare !== 0) return typeCompare;
  return a.name.localeCompare(b.name);
});

class SceneErrorBoundary extends Component<
  { children: ReactNode; onRetry: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Anatomy viewer failed to render", error, info.componentStack);
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="anatomy-fallback" role="alert">
          <h3>The 3D view could not start</h3>
          <p>
            Your browser may not support WebGL or the licensed model could not be loaded. You can still browse the
            structure names and notes in the panel.
          </p>
          <button
            type="button"
            className="button-primary"
            onClick={() => {
              this.props.onRetry();
              this.setState({ failed: false });
            }}
          >
            <RotateCcw size={15} /> Reload 3D view
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function SceneSkeleton({ label = "Loading licensed anatomy model…" }: { label?: string }) {
  return (
    <div className="anatomy-loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

function modeTargetForStructure(
  structure: AnatomyStructure,
  currentMode: ViewerMode,
): ViewerMode {
  if (currentMode === "transparent" || currentMode === "isolate") return currentMode;
  if (structure.type === "skin") return "external";
  if (structure.type === "muscle" || structure.type === "tendon") {
    return currentMode === "skeletal" || currentMode === "external" ? "combined" : "muscular";
  }
  return currentMode === "muscular" || currentMode === "external" ? "combined" : "skeletal";
}

export default function AnatomyViewer({
  variant = "lab",
  initialMotion = null,
  initialView,
  initialMode,
  initialJointId = null,
  initialCompare = false,
  initialHighlightIds,
  initialSelectedId = null,
  labels = true,
  autoRotate = false,
  trackActivity = false,
  movementSlug,
  listenForTools = variant === "lab" || variant === "compact",
  viewerId,
  className = "",
}: AnatomyViewerProps) {
  const reactId = useId();
  const domId = viewerId ?? `anatomy-viewer-${reactId.replace(/[:]/g, "")}`;
  const [state, dispatch] = useReducer(viewerReducer, undefined, () =>
    createViewerState({
      initialMotion,
      initialView,
      initialMode,
      initialJointId,
      initialCompare,
      initialHighlightIds,
      initialSelectedId,
      labels,
    }),
  );
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneKey, setSceneKey] = useState(0);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [panelsOpen, setPanelsOpen] = useState(variant === "lab");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | StructureType>("all");
  const containerRef = useRef<HTMLElement | null>(null);
  const statusTimer = useRef<number | null>(null);

  const isHero = variant === "hero";
  const isCompact = variant === "compact";
  const isThumb = variant === "thumbnail";
  const showSide = variant === "lab" && panelsOpen;
  const showModes = variant === "lab" || variant === "detail";
  const meta = currentMotionMeta(state) ?? null;
  const selectedStructure = state.selectedId ? getStructure(state.selectedId) ?? null : null;
  const visibleLabels = state.labels ? projectedLabels : [];
  const activeHighlights = activeHighlightIds(state);
  const activeHighlightNames = activeHighlights
    .map((id) => getStructure(id)?.name)
    .filter(Boolean) as string[];

  const groupedStructures = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = ORDERED_STRUCTURES.filter((structure) => {
      if (typeFilter !== "all" && structure.type !== typeFilter) return false;
      if (!query) return true;
      return (
        structure.name.toLowerCase().includes(query) ||
        structure.id.toLowerCase().includes(query) ||
        structure.region.toLowerCase().includes(query) ||
        STRUCTURE_TYPE_LABELS[structure.type].toLowerCase().includes(query)
      );
    });
    const groups: Array<{ label: string; items: AnatomyStructure[] }> = [];
    for (const structure of filtered) {
      const label = regionGroupFor(structure.region);
      let group = groups.find((entry) => entry.label === label);
      if (!group) {
        group = { label, items: [] };
        groups.push(group);
      }
      group.items.push(structure);
    }
    return groups;
  }, [searchQuery, typeFilter]);

  const clearStatus = useCallback(() => dispatch({ type: "CLEAR_STATUS" }), []);

  useEffect(() => {
    if (!state.status) return;
    if (statusTimer.current) window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => {
      dispatch({ type: "CLEAR_STATUS" });
    }, 5200);
    return () => {
      if (statusTimer.current) window.clearTimeout(statusTimer.current);
    };
  }, [state.status]);

  useEffect(() => {
    if (!trackActivity) return;
    const slug = movementSlug ?? state.motion;
    if (slug && isMotionKind(slug)) recordLearningEvent(slug, "view");
    // Only record the initial view per tracked slug.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackActivity, movementSlug]);

  useEffect(() => {
    if (!trackActivity || !state.playing) return;
    const slug = movementSlug ?? state.motion;
    if (slug && isMotionKind(slug)) recordLearningEvent(slug, "animation_play");
  }, [state.playing, trackActivity, movementSlug, state.motion]);

  useEffect(() => {
    if (!trackActivity || !state.compare) return;
    const slug = movementSlug ?? state.motion;
    if (slug && isMotionKind(slug)) recordLearningEvent(slug, "comparison");
  }, [state.compare, trackActivity, movementSlug, state.motion]);

  useEffect(() => {
    if (!listenForTools) return;
    function handleViewerTool(event: Event) {
      const detail = (event as CustomEvent<{ tool?: unknown; targetId?: string }>).detail;
      if (!detail || typeof detail !== "object") return;
      if (detail.targetId && detail.targetId !== domId) return;
      const parsed = parseViewerTool(detail.tool);
      if (!parsed.ok) return;
      dispatch({ type: "APPLY_TOOL", tool: parsed.value });
    }
    window.addEventListener(VIEWER_TOOL_EVENT, handleViewerTool);
    return () => window.removeEventListener(VIEWER_TOOL_EVENT, handleViewerTool);
  }, [listenForTools, domId]);

  useEffect(() => {
    function handleFullscreenChange() {
      setFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === containerRef.current));
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  useEffect(() => {
    function handleKeydown(event: KeyboardEvent) {
      if (event.key === "Escape" && fullscreen && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
    }
    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  }, [fullscreen]);

  const handleReady = useCallback(() => setSceneReady(true), []);
  const handleLabels = useCallback((next: ProjectedLabel[]) => setProjectedLabels(next), []);
  const handleProgressTick = useCallback((progress: number) => {
    dispatch({ type: "TICK_PROGRESS", progress });
  }, []);
  const handlePlaybackEnd = useCallback(() => {
    dispatch({ type: "SET_PLAYING", playing: false });
  }, []);
  const handleHover = useCallback(() => undefined, []);
  const handleSceneSelect = useCallback(
    (id: string | null) => {
      if (isHero) return;
      dispatch({ type: "SELECT", structureId: id });
    },
    [isHero],
  );
  const handleInteraction = useCallback(() => undefined, []);

  function selectFromScene(id: string) {
    dispatch({ type: "SELECT", structureId: id });
  }

  function handleSelectFromPanel(structure: AnatomyStructure) {
    const visible = isStructureInMode(structure, state.mode, {
      selectedId: structure.id,
      jointId: state.jointId,
    });
    if (!visible) {
      dispatch({ type: "SET_MODE", mode: modeTargetForStructure(structure, state.mode) });
    }
    dispatch({ type: "SELECT", structureId: structure.id });
  }

  function handleMode(mode: ViewerMode) {
    dispatch({ type: "SET_MODE", mode });
  }

  function handleJoint(jointId: JointPresetId) {
    dispatch({ type: "SET_JOINT", jointId });
    dispatch({ type: "SET_MODE", mode: "joint" });
  }

  function handleMotionSelect(value: string) {
    if (!value) {
      dispatch({ type: "CLEAR_MOTION" });
      return;
    }
    if (!isMotionKind(value)) return;
    dispatch({ type: "SET_MOTION", motion: value, play: false });
  }

  function handleTogglePlay() {
    dispatch({ type: "SET_PLAYING", playing: !state.playing });
  }

  function handleReset() {
    dispatch({ type: "SET_PROGRESS", progress: 0 });
  }

  function handleScrub(value: number) {
    dispatch({ type: "SET_PROGRESS", progress: value / 100 });
  }

  function handleCompare() {
    dispatch({ type: "SET_COMPARE", enabled: !state.compare });
  }

  async function toggleFullscreen() {
    const element = containerRef.current;
    if (!element) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await element.requestFullscreen();
      }
    } catch {
      setFullscreen(false);
    }
  }

  const stage = (
    <div
      className={`anatomy-stage glass-panel${sceneReady ? " anatomy-stage-ready" : ""}${fullscreen ? " anatomy-stage-fullscreen" : ""}`}
    >
      <div className="anatomy-stage-ambient" aria-hidden="true" />
      <div className="anatomy-canvas">
        <SceneErrorBoundary
          key={sceneKey}
          onRetry={() => {
            setSceneReady(false);
            setSceneKey((key) => key + 1);
          }}
        >
          <AnatomyScene
            mode={state.mode}
            selectedId={state.selectedId}
            jointId={state.jointId}
            hiddenIds={state.hiddenIds}
            highlightIds={activeHighlights}
            motion={state.motion}
            progress={state.progress}
            playing={state.playing}
            speed={state.speed}
            compare={state.compare && Boolean(meta?.compare)}
            view={state.view}
            planes={state.planes}
            labels={state.labels && !isHero}
            autoRotate={autoRotate && (variant === "lab" || variant === "hero")}
            variant={variant as any}
            cameraNonce={state.cameraNonce}
            onSelect={handleSceneSelect}
            onHover={handleHover}
            onReady={handleReady}
            onProgressTick={handleProgressTick}
            onPlaybackEnd={handlePlaybackEnd}
            onLabels={handleLabels}
            onInteractionChange={handleInteraction}
          />
        </SceneErrorBoundary>
        {!sceneReady && <SceneSkeleton label={isHero ? "Loading licensed anatomy…" : "Loading licensed anatomy model…"} />}
      </div>

      {!isHero && !isThumb && (
        <div className="anatomy-topline">
          <div className="anatomy-badge-group">
            <span className="anatomy-status-pill">
              <span className="anatomy-status-dot" aria-hidden="true" />
              Anatomical draft
            </span>
            <span className="anatomy-mode-pill">
              {VIEWER_MODES.find((mode) => mode.id === state.mode)?.label ?? state.mode}
            </span>
            {state.motion && meta && (
              <span className="anatomy-motion-pill">{meta.shortLabel}</span>
            )}
          </div>
          <div className="anatomy-quick-actions" role="group" aria-label="View options">
            <button
              type="button"
              className={`stage-icon-button${state.labels ? " active" : ""}`}
              aria-label={state.labels ? "Hide floating labels" : "Show floating labels"}
              aria-pressed={state.labels}
              title="Floating labels"
              onClick={() => dispatch({ type: "SET_LABELS", enabled: !state.labels })}
            >
              <Tag size={16} />
            </button>
            <button
              type="button"
              className={`stage-icon-button${state.planes ? " active" : ""}`}
              aria-label={state.planes ? "Hide anatomical planes" : "Show anatomical planes"}
              aria-pressed={state.planes}
              title="Anatomical planes & axes"
              onClick={() => dispatch({ type: "SET_PLANES", enabled: !state.planes })}
            >
              <Layers size={16} />
            </button>
            {variant === "lab" && (
              <button
                type="button"
                className={`stage-icon-button${panelsOpen ? " active" : ""}`}
                aria-label={panelsOpen ? "Hide side panels" : "Show side panels"}
                title={panelsOpen ? "Hide side panels" : "Show side panels"}
                onClick={() => setPanelsOpen((value) => !value)}
              >
                {panelsOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
              </button>
            )}
            <button
              type="button"
              className={`stage-icon-button${fullscreen ? " active" : ""}`}
              aria-label={fullscreen ? "Exit fullscreen learning mode" : "Enter fullscreen learning mode"}
              title={fullscreen ? "Exit fullscreen" : "Fullscreen learning mode"}
              onClick={() => void toggleFullscreen()}
            >
              {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        </div>
      )}

      {!isHero && !isThumb && visibleLabels.length > 0 && (
        <div className="anatomy-labels" aria-label="Floating structure labels">
          {visibleLabels.map((label) => {
            const structure = getStructure(label.id);
            if (!structure) return null;
            return (
              <button
                key={label.id}
                type="button"
                className="anatomy-label"
                style={{ transform: `translate(${label.x}px, ${label.y}px)` } as CSSProperties}
                onClick={() => selectFromScene(label.id)}
                aria-label={`Select label: ${structure.name}`}
              >
                {structure.name}
              </button>
            );
          })}
        </div>
      )}

      {state.status && !isHero && (
        <div className="anatomy-toast glass-panel" role="status" aria-live="polite">
          <Activity size={15} aria-hidden="true" />
          <span>{state.status}</span>
          <button type="button" aria-label="Dismiss viewer message" onClick={clearStatus}>
            <X size={14} />
          </button>
        </div>
      )}

      {isHero && (
        <div className="anatomy-hero-overlay">
          <span className="anatomy-hero-badge">
            <span className="anatomy-status-dot" aria-hidden="true" />
            Licensed anatomical model · Z-Anatomy / BodyParts3D
          </span>
          <div className="anatomy-hero-caption glass-panel">
            <span>
              <strong>Real anatomy, interactive preview</strong>
              <small>CC BY-SA 4.0 · drag to orbit · simplified draft rig</small>
            </span>
            <Link href="/anatomy" className="button-primary button-compact">
              Open 3D anatomy lab <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      )}

      {!isHero && (
        <div className="anatomy-dock glass-panel" role="group" aria-label="Viewer controls">
          {meta && state.motion && variant !== "compact" && (
            <div className="playback-row">
              <button
                type="button"
                className="icon-control"
                onClick={handleReset}
                aria-label="Restart movement"
                title="Restart movement"
              >
                <RotateCcw size={16} />
              </button>
              <button
                type="button"
                className="play-control"
                onClick={handleTogglePlay}
                aria-label={state.playing ? "Pause movement" : "Play movement"}
              >
                {state.playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
              </button>
              <div className="timeline-control">
                <input
                  aria-label="Movement timeline"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(state.progress * 100)}
                  onChange={(event) => handleScrub(Number(event.target.value))}
                />
                <div className="timeline-labels">
                  <span>{meta.startLabel}</span>
                  <span>{meta.endLabel}</span>
                </div>
              </div>
              <label className="speed-select">
                <span className="sr-only">Playback speed</span>
                <select
                  aria-label="Playback speed"
                  value={state.speed}
                  onChange={(event) => dispatch({ type: "SET_SPEED", speed: Number(event.target.value) })}
                >
                  <option value={0.25}>0.25×</option>
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1×</option>
                  <option value={1.5}>1.5×</option>
                </select>
              </label>
              {meta.compare && (
                <button
                  type="button"
                  className={`compare-toggle${state.compare ? " active" : ""}`}
                  aria-pressed={state.compare}
                  onClick={handleCompare}
                >
                  Compare: {meta.compare.opposingName}
                </button>
              )}
            </div>
          )}

          {isCompact && meta && state.motion && (
            <div className="playback-row playback-row-compact">
              <button
                type="button"
                className="play-control"
                onClick={handleTogglePlay}
                aria-label={state.playing ? "Pause movement" : "Play movement"}
              >
                {state.playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
              </button>
              <div className="timeline-control">
                <input
                  aria-label="Movement timeline"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(state.progress * 100)}
                  onChange={(event) => handleScrub(Number(event.target.value))}
                />
                <div className="timeline-labels">
                  <span>{meta.startLabel}</span>
                  <span>{meta.endLabel}</span>
                </div>
              </div>
              {meta.compare && (
                <button
                  type="button"
                  className={`compare-toggle${state.compare ? " active" : ""}`}
                  aria-pressed={state.compare}
                  onClick={handleCompare}
                >
                  Compare
                </button>
              )}
            </div>
          )}

          {showModes && (
            <div className="dock-row">
              <div className="mode-switch" role="group" aria-label="Visualization mode">
                {VIEWER_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    className={`mode-button${state.mode === mode.id ? " selected" : ""}`}
                    aria-pressed={state.mode === mode.id}
                    title={mode.description}
                    onClick={() => handleMode(mode.id)}
                  >
                    {mode.shortLabel}
                  </button>
                ))}
              </div>
              <div className="camera-switch" role="group" aria-label="Camera view">
                {CAMERA_VIEWS.map((camera) => (
                  <button
                    key={camera.id}
                    type="button"
                    className={`camera-button${state.view === camera.id ? " selected" : ""}`}
                    aria-pressed={state.view === camera.id}
                    onClick={() => dispatch({ type: "SET_VIEW", view: camera.id })}
                  >
                    {camera.shortLabel}
                    <span className="sr-only"> view</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!isHero && (state.compare || activeHighlights.length > 0) && (
        <div className="anatomy-context-strip" aria-live="polite">
          {state.compare && meta?.compare && (
            <span>
              <strong>Comparing:</strong> {meta.compare.description}
            </span>
          )}
          {activeHighlights.length > 0 && (
            <span>
              <strong>{state.highlightEnabled ? "Highlighted" : "Highlight paused"}:</strong>{" "}
              {activeHighlightNames.slice(0, 4).join(", ")}
              {activeHighlightNames.length > 4 ? ` +${activeHighlightNames.length - 4} more` : ""}
            </span>
          )}
        </div>
      )}

      {isCompact && sceneReady && (
        <p className="anatomy-compact-note">
          Draft rigid-segment illustration · licensed Z-Anatomy / BodyParts3D geometry (CC BY-SA 4.0) · not clinically
          reviewed.
        </p>
      )}
    </div>
  );

  if (isThumb) {
    return (
      <div
        ref={containerRef as any}
        id={domId}
        className={`anatomy-viewer anatomy-viewer-thumbnail ${className}`.trim()}
        aria-label={meta ? `${meta.shortLabel} anatomical preview` : "3D anatomical preview"}
        data-ready={sceneReady ? "true" : "false"}
      >
        <div className="anatomy-thumb-canvas">
          <SceneErrorBoundary onRetry={() => { setSceneKey((k) => k + 1); setSceneReady(false); }} key={sceneKey}>
            <AnatomyScene
              mode={state.mode}
              selectedId={null}
              jointId={state.jointId}
              hiddenIds={state.hiddenIds}
              highlightIds={activeHighlights}
              motion={state.motion}
              progress={state.progress}
              playing={state.playing}
              speed={state.speed}
              compare={false}
              view={state.view}
              planes={false}
              labels={false}
              autoRotate={false}
              variant="compact"
              cameraNonce={state.cameraNonce}
              onSelect={() => {}}
              onHover={() => {}}
              onReady={handleReady}
              onProgressTick={handleProgressTick}
              onPlaybackEnd={handlePlaybackEnd}
              onLabels={() => {}}
              onInteractionChange={() => {}}
            />
          </SceneErrorBoundary>
          {!sceneReady && <SceneSkeleton label="Loading anatomy…" />}
        </div>
      </div>
    );
  }

  const side = showSide ? (
    <aside className="anatomy-side" aria-label="Anatomy controls and structures">
      {variant === "lab" && (
        <section className="anatomy-side-card glass-panel">
          <div className="side-card-heading">
            <div>
              <p className="eyebrow">GUIDED MOTION</p>
              <h3>Movement illustration</h3>
            </div>
            {state.motion && (
              <button type="button" className="text-button" onClick={() => handleMotionSelect("")}>
                Clear
              </button>
            )}
          </div>
          <label className="field anatomy-motion-select">
            <span>Choose a draft movement</span>
            <select
              value={state.motion ?? ""}
              onChange={(event) => handleMotionSelect(event.target.value)}
            >
              <option value="">Resting anatomical position</option>
              {anatomyMotionList.map((motion) => (
                <option key={motion.kind} value={motion.kind}>
                  {motion.shortLabel}
                </option>
              ))}
            </select>
          </label>
          {meta ? (
            <div className="motion-brief">
              <p className="motion-brief-title">{meta.label}</p>
              <p>{meta.description}</p>
              <dl>
                <div><dt>Joint</dt><dd>{meta.jointLabel}</dd></div>
                <div><dt>Plane</dt><dd>{meta.plane}</dd></div>
                <div><dt>Axis</dt><dd>{meta.axis}</dd></div>
                <div><dt>Draft mapping</dt><dd>{meta.primaryMuscles.join(", ")}</dd></div>
              </dl>
              {meta.compare && (
                <p className="field-hint">
                  Comparison: {meta.compare.opposingName} — {meta.compare.mode === "opposing" ? "opposite rotation" : meta.compare.mode === "reverse" ? "reverse-phase return arc" : "opposing draft arc"}.
                </p>
              )}
              <p className="field-hint">{meta.limitation}</p>
            </div>
          ) : (
            <p className="side-empty-copy">
              Choose one of the eight draft movements to see a movement-specific illustration with highlighted muscle
              mappings, or pick a joint focus below.
            </p>
          )}
        </section>
      )}

      <section className="anatomy-side-card glass-panel anatomy-selected-card" aria-live="polite">
        {selectedStructure ? (
          <>
            <div className="side-card-heading">
              <div>
                <p className="eyebrow">{STRUCTURE_TYPE_LABELS[selectedStructure.type].toUpperCase()}</p>
                <h3>{selectedStructure.name}</h3>
              </div>
              <button
                type="button"
                className="icon-control"
                aria-label="Clear selection"
                title="Clear selection"
                onClick={() => dispatch({ type: "SELECT", structureId: null })}
              >
                <X size={15} />
              </button>
            </div>
            <p className="selected-meta">
              {selectedStructure.region}
              {selectedStructure.side !== "center" ? ` · ${selectedStructure.side}` : ""} · {selectedStructure.triangles.toLocaleString()} triangles
            </p>
            <p className="selected-description">{selectedStructure.description}</p>
            <div className="selected-actions">
              <button
                type="button"
                className={`soft-control${state.mode === "isolate" ? " active" : ""}`}
                aria-pressed={state.mode === "isolate"}
                onClick={() => handleMode("isolate")}
              >
                <Focus size={14} /> Isolate
              </button>
              <button
                type="button"
                className="soft-control"
                onClick={() => dispatch({ type: "TOGGLE_HIDDEN", structureId: selectedStructure.id })}
                aria-pressed={!state.hiddenIds.has(selectedStructure.id)}
              >
                {state.hiddenIds.has(selectedStructure.id) ? <Eye size={14} /> : <EyeOff size={14} />}
                {state.hiddenIds.has(selectedStructure.id) ? "Show" : "Hide"}
              </button>
            </div>
            <p className="field-hint">Draft study note — confirm details in a trusted anatomy text.</p>
          </>
        ) : (
          <div className="selected-empty">
            <span className="selected-empty-icon"><Box size={18} /></span>
            <h3>Select a structure</h3>
            <p>
              Click the model or choose a structure from the list to see its name, location and a draft study note.
            </p>
          </div>
        )}
      </section>

      <section className="anatomy-side-card glass-panel anatomy-browser-card">
        <div className="side-card-heading">
          <div>
            <p className="eyebrow">STRUCTURE LIBRARY</p>
            <h3>{STRUCTURE_COUNTS.total} curated structures</h3>
          </div>
        </div>
        <div className="browser-body">
          <label className="browser-search">
            <Search size={15} aria-hidden="true" />
            <span className="sr-only">Search structures</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search 151 structures…"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")} aria-label="Clear structure search">
                <X size={14} />
              </button>
            )}
          </label>
          <div className="browser-filters" role="group" aria-label="Filter by structure type">
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                className={`filter-chip${typeFilter === filter.id ? " selected" : ""}`}
                aria-pressed={typeFilter === filter.id}
                onClick={() => setTypeFilter(filter.id)}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="browser-list">
            {groupedStructures.length === 0 ? (
              <p className="side-empty-copy">No structures match that search.</p>
            ) : (
              groupedStructures.map((group) => (
                <div key={group.label} className="browser-group">
                  <p className="browser-group-label">
                    {group.label} <span>{group.items.length}</span>
                  </p>
                  <ul aria-label={`${group.label} structures`}>
                    {group.items.map((structure) => {
                      const inMode = isStructureInMode(structure, state.mode, {
                        selectedId: structure.id,
                        jointId: state.jointId,
                      });
                      const selected = state.selectedId === structure.id;
                      const hidden = state.hiddenIds.has(structure.id);
                      return (
                        <li
                          key={structure.id}
                          className={`structure-row${selected ? " selected" : ""}${!inMode ? " not-in-mode" : ""}${hidden ? " is-hidden" : ""}`}
                        >
                          <button
                            type="button"
                            className="structure-select"
                            aria-pressed={selected}
                            onClick={() => handleSelectFromPanel(structure)}
                            title={inMode ? structure.name : `${structure.name} — not visible in the current mode; selecting switches mode`}
                          >
                            <span className={`structure-dot type-${structure.type}`} aria-hidden="true" />
                            <span className="structure-copy">
                              <span>{structure.name}</span>
                              <small>
                                {STRUCTURE_TYPE_LABELS[structure.type]}
                                {structure.side !== "center" ? ` · ${structure.side}` : ""}
                              </small>
                            </span>
                          </button>
                          <button
                            type="button"
                            className="structure-eye"
                            aria-label={hidden ? `Show ${structure.name}` : `Hide ${structure.name}`}
                            title={hidden ? "Show structure" : "Hide structure"}
                            onClick={() => dispatch({ type: "TOGGLE_HIDDEN", structureId: structure.id })}
                          >
                            {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <details className="anatomy-advanced glass-panel">
        <summary>
          <span>Joint focus & advanced settings</span>
          <ChevronDown size={15} aria-hidden="true" />
        </summary>
        <div className="advanced-body">
          <p className="field-hint">Focus the camera and visibility on one joint complex. Draft joint groupings.</p>
          <div className="joint-grid">
            {JOINT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`joint-button${state.mode === "joint" && state.jointId === preset.id ? " selected" : ""}`}
                aria-pressed={state.mode === "joint" && state.jointId === preset.id}
                onClick={() => handleJoint(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="advanced-actions">
            {state.jointId && (
              <button
                type="button"
                className="soft-control"
                onClick={() => handleJoint(state.jointId as JointPresetId)}
              >
                <Focus size={14} /> Re-focus {getJointPreset(state.jointId)?.label}
              </button>
            )}
            <button
              type="button"
              className="soft-control"
              onClick={() => dispatch({ type: "RESET_VIEW" })}
            >
              <RotateCcw size={14} /> Reset camera
            </button>
            {state.motion && (
              <button
                type="button"
                className="soft-control"
                onClick={() => dispatch({ type: "CLEAR_MOTION" })}
              >
                Clear movement
              </button>
            )}
            <button
              type="button"
              className="soft-control"
              onClick={() => dispatch({ type: "TOGGLE_HIGHLIGHT_ENABLED" })}
            >
              {state.highlightEnabled ? "Pause highlights" : "Resume highlights"}
            </button>
          </div>
        </div>
      </details>

      <p className="anatomy-legal-note">
        Anatomy geometry: {ANATOMY_SOURCE.name}, {ANATOMY_SOURCE.license}. Motion arcs are draft rigid-segment
        illustrations, not measured ranges or clinical guidance.{" "}
        <Link href="/licenses/anatomy-license.txt">Attribution & license</Link>
      </p>
    </aside>
  ) : null;

  return (
    <section
      ref={containerRef}
      id={domId}
      className={`anatomy-viewer anatomy-viewer-${variant}${state.mode === "joint" ? " anatomy-viewer-joint" : ""} ${className}`.trim()}
      aria-label={`3D anatomy viewer${meta ? `: ${meta.shortLabel} draft illustration` : ""}`}
      data-ready={sceneReady ? "true" : "false"}
    >
      <div className={`anatomy-shell${showSide ? "" : " anatomy-shell-single"}`}>
        {stage}
        {side}
      </div>
    </section>
  );
}
