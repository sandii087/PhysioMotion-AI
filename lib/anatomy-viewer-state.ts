import {
  getJointPreset,
  getStructure,
  type CameraView,
  type JointPresetId,
  type ViewerMode,
} from "@/lib/anatomy";
import {
  anatomyMotions,
  getAnatomyMotion,
  type AnatomyMotion,
  type MotionKind,
} from "@/lib/anatomy-motions";
import type { ViewerTool } from "@/lib/anatomy-tools";

export type AnatomyViewerState = {
  mode: ViewerMode;
  selectedId: string | null;
  jointId: JointPresetId | null;
  hiddenIds: Set<string>;
  motion: MotionKind | null;
  progress: number;
  playing: boolean;
  speed: number;
  compare: boolean;
  view: CameraView;
  planes: boolean;
  labels: boolean;
  highlightOverride: string[] | null;
  highlightEnabled: boolean;
  cameraNonce: number;
  status: string | null;
};

export type AnatomyViewerStateOptions = {
  mode?: ViewerMode;
  initialMode?: ViewerMode;
  initialMotion?: MotionKind | null;
  initialView?: CameraView;
  initialJointId?: JointPresetId | null;
  initialCompare?: boolean;
  initialHighlightIds?: string[];
  initialSelectedId?: string | null;
  labels?: boolean;
  highlightEnabled?: boolean;
  defaultMode?: ViewerMode;
};

export type AnatomyViewerAction =
  | { type: "SET_MODE"; mode: ViewerMode }
  | { type: "SELECT"; structureId: string | null }
  | { type: "SET_JOINT"; jointId: JointPresetId }
  | { type: "TOGGLE_HIDDEN"; structureId: string }
  | { type: "SET_VISIBILITY"; structureId: string; visible: boolean }
  | { type: "SET_MOTION"; motion: MotionKind; play?: boolean; progress?: number }
  | { type: "CLEAR_MOTION" }
  | { type: "SET_PROGRESS"; progress: number }
  | { type: "TICK_PROGRESS"; progress: number }
  | { type: "SET_PLAYING"; playing: boolean }
  | { type: "SET_SPEED"; speed: number }
  | { type: "SET_COMPARE"; enabled?: boolean }
  | { type: "SET_VIEW"; view: CameraView }
  | { type: "SET_PLANES"; enabled?: boolean }
  | { type: "SET_LABELS"; enabled?: boolean }
  | { type: "SET_HIGHLIGHT"; structureIds: string[]; enabled?: boolean }
  | { type: "TOGGLE_HIGHLIGHT_ENABLED"; enabled?: boolean }
  | { type: "RESET_VIEW" }
  | { type: "CLEAR_STATUS" }
  | { type: "APPLY_TOOL"; tool: ViewerTool };

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

const JOINT_BY_MOTION_JOINT: Record<string, JointPresetId> = {
  shoulder: "shoulder-right",
  elbow: "elbow-right",
  wrist: "wrist-right",
  hip: "hip-right",
  knee: "knee-right",
  ankle: "ankle-right",
};

export function createViewerState(options: AnatomyViewerStateOptions = {}): AnatomyViewerState {
  const defaultMode: ViewerMode =
    options.initialMode ?? options.defaultMode ?? options.mode ?? (options.initialMotion ? "combined" : "skeletal");
  const motion = options.initialMotion ?? null;
  const meta = motion ? getAnatomyMotion(motion) : undefined;
  return {
    mode: defaultMode,
    selectedId: options.initialSelectedId ?? null,
    jointId: options.initialJointId ?? null,
    hiddenIds: new Set<string>(),
    motion,
    progress: 0,
    playing: false,
    speed: 1,
    compare: Boolean(options.initialCompare && meta?.compare),
    view: options.initialView ?? meta?.preferredView ?? "threeQuarter",
    planes: false,
    labels: options.labels ?? true,
    highlightOverride: options.initialHighlightIds ? [...options.initialHighlightIds] : null,
    highlightEnabled: options.highlightEnabled ?? true,
    cameraNonce: 0,
    status: null,
  };
}

export function currentMotionMeta(state: AnatomyViewerState): AnatomyMotion | undefined {
  return state.motion ? getAnatomyMotion(state.motion) : undefined;
}

export function activeHighlightIds(state: AnatomyViewerState): string[] {
  if (!state.highlightEnabled) return [];
  if (state.highlightOverride) return state.highlightOverride;
  return currentMotionMeta(state)?.highlightStructureIds ?? [];
}

function ensureModeShowsMuscles(state: AnatomyViewerState): ViewerMode {
  if (state.mode === "transparent" || state.mode === "muscular" || state.mode === "combined" || state.mode === "joint") {
    return state.mode;
  }
  return "combined";
}

function withJointDefault(state: AnatomyViewerState): JointPresetId {
  if (state.jointId) return state.jointId;
  const meta = currentMotionMeta(state);
  return (meta && JOINT_BY_MOTION_JOINT[meta.activeJoint]) || "knee-right";
}

function statusForTool(tool: ViewerTool, state: AnatomyViewerState): string {
  const highlighted = activeHighlightIds(state)
    .map((id) => getStructure(id)?.name)
    .filter(Boolean)
    .slice(0, 3);
  switch (tool.action) {
    case "set_mode":
      return `Visualizer: switched to ${tool.mode} view.`;
    case "select_structure":
      return `Visualizer: selected ${getStructure(tool.structureId)?.name ?? tool.structureId}.`;
    case "highlight_muscles":
      if (tool.enabled === false) return "Visualizer: muscle highlighting off.";
      return `Visualizer: highlighting ${highlighted.join(", ") || "selected muscles"}.`;
    case "set_view":
      return `Visualizer: ${tool.view} camera view.`;
    case "toggle_planes":
      return `Visualizer: anatomical planes ${tool.enabled ? "shown" : "hidden"}.`;
    case "toggle_labels":
      return `Visualizer: floating labels ${tool.enabled ? "shown" : "hidden"}.`;
    case "load_motion":
      return `Visualizer: loaded ${anatomyMotions[tool.movementSlug].shortLabel}.`;
    case "play_motion":
      return "Visualizer: playing movement.";
    case "pause_motion":
      return "Visualizer: paused.";
    case "set_progress":
      return `Visualizer: timeline set to ${Math.round(tool.progress * 100)}%.`;
    case "set_compare":
      return `Visualizer: comparison ${tool.enabled ? "on" : "off"}.`;
    case "focus_joint":
      return `Visualizer: focused on ${getJointPreset(tool.jointId)?.label ?? "joint"}.`;
    case "set_visibility":
      return `Visualizer: ${getStructure(tool.structureId)?.name ?? "structure"} ${tool.visible ? "shown" : "hidden"}.`;
    case "clear_motion":
      return "Visualizer: movement cleared.";
    case "reset_view":
      return "Visualizer: camera reset.";
    default:
      return "Visualizer updated.";
  }
}

function applyTool(state: AnatomyViewerState, tool: ViewerTool): AnatomyViewerState {
  let next: AnatomyViewerState;
  switch (tool.action) {
    case "set_mode":
      next = viewerReducer(state, { type: "SET_MODE", mode: tool.mode });
      break;
    case "select_structure":
      next = viewerReducer(state, { type: "SELECT", structureId: tool.structureId });
      break;
    case "highlight_muscles":
      next = viewerReducer(state, {
        type: "SET_HIGHLIGHT",
        structureIds: tool.structureIds,
        enabled: tool.enabled,
      });
      break;
    case "set_view":
      next = viewerReducer(state, { type: "SET_VIEW", view: tool.view });
      break;
    case "toggle_planes":
      next = { ...state, planes: tool.enabled, cameraNonce: state.cameraNonce };
      break;
    case "toggle_labels":
      next = { ...state, labels: tool.enabled, cameraNonce: state.cameraNonce };
      break;
    case "load_motion":
      next = {
        ...viewerReducer(state, {
          type: "SET_MOTION",
          motion: tool.movementSlug,
          play: tool.progress === undefined && tool.play !== false,
          progress: tool.progress,
        }),
        compare: state.compare && Boolean(getAnatomyMotion(tool.movementSlug)?.compare),
      };
      break;
    case "play_motion":
      next = viewerReducer(state, { type: "SET_PLAYING", playing: true });
      break;
    case "pause_motion":
      next = viewerReducer(state, { type: "SET_PLAYING", playing: false });
      break;
    case "set_progress":
      next = viewerReducer(state, { type: "SET_PROGRESS", progress: tool.progress });
      break;
    case "set_compare":
      next = viewerReducer(state, { type: "SET_COMPARE", enabled: tool.enabled });
      break;
    case "focus_joint": {
      const preset = getJointPreset(tool.jointId);
      next = {
        ...state,
        jointId: tool.jointId,
        mode: "joint",
        compare: false,
        view: preset?.view ?? state.view,
        labels: true,
        cameraNonce: state.cameraNonce + 1,
      };
      break;
    }
    case "set_visibility":
      next = viewerReducer(state, {
        type: "SET_VISIBILITY",
        structureId: tool.structureId,
        visible: tool.visible,
      });
      break;
    case "clear_motion":
      next = viewerReducer(state, { type: "CLEAR_MOTION" });
      break;
    case "reset_view":
      next = viewerReducer(state, { type: "RESET_VIEW" });
      break;
    case "set_playback_speed":
      // Playback speed is a viewer playback control; no viewer state
      // changes for this tool.
      next = state;
      break;
  }
  void tool;
  return { ...next, status: statusForTool(tool, next) };
}

export function viewerReducer(state: AnatomyViewerState, action: AnatomyViewerAction): AnatomyViewerState {
  switch (action.type) {
    case "SET_MODE": {
      let selectedId = state.selectedId;
      let jointId = state.jointId;
      let view = state.view;
      let cameraNonce = state.cameraNonce;
      let labels = state.labels;
      if (action.mode === "isolate" && !selectedId) {
        selectedId = activeHighlightIds(state)[0] ?? "bone_femur_right";
        labels = true;
      }
      if (action.mode === "joint") {
        jointId = withJointDefault(state);
        const preset = getJointPreset(jointId);
        if (preset) {
          view = preset.view;
          cameraNonce += 1;
          labels = true;
        }
      }
      const isolateOrJoint = action.mode === "isolate" || action.mode === "joint";
      return {
        ...state,
        mode: action.mode,
        selectedId,
        jointId,
        view,
        labels,
        cameraNonce,
        compare: isolateOrJoint ? false : state.compare,
        playing: isolateOrJoint ? false : state.playing,
      };
    }
    case "SELECT": {
      const id = action.structureId;
      if (id && !getStructure(id)) return state;
      let hiddenIds = state.hiddenIds;
      if (id && hiddenIds.has(id)) {
        hiddenIds = new Set(hiddenIds);
        hiddenIds.delete(id);
      }
      let labels = state.labels;
      if (id && (state.mode === "isolate" || state.mode === "external")) labels = true;
      return { ...state, selectedId: id, hiddenIds, labels };
    }
    case "SET_JOINT": {
      const preset = getJointPreset(action.jointId);
      return {
        ...state,
        jointId: action.jointId,
        view: preset?.view ?? state.view,
        cameraNonce: state.cameraNonce + 1,
      };
    }
    case "TOGGLE_HIDDEN": {
      const hiddenIds = new Set(state.hiddenIds);
      if (hiddenIds.has(action.structureId)) hiddenIds.delete(action.structureId);
      else hiddenIds.add(action.structureId);
      return { ...state, hiddenIds };
    }
    case "SET_VISIBILITY": {
      const hiddenIds = new Set(state.hiddenIds);
      if (action.visible) hiddenIds.delete(action.structureId);
      else hiddenIds.add(action.structureId);
      return { ...state, hiddenIds };
    }
    case "SET_MOTION": {
      const meta = getAnatomyMotion(action.motion);
      if (!meta) return state;
      const wantPlay = action.play ?? state.playing;
      const progress = action.progress === undefined ? 0 : clamp01(action.progress);
      const keepCompare = state.compare && Boolean(meta.compare);
      return {
        ...state,
        motion: action.motion,
        progress,
        playing: Boolean(wantPlay),
        mode:
          state.mode === "external" ||
          state.mode === "skeletal" ||
          state.mode === "isolate" ||
          state.mode === "joint"
            ? "combined"
            : state.mode,
        jointId: state.jointId,
        view: meta.preferredView,
        cameraNonce: state.cameraNonce + 1,
        compare: keepCompare,
        labels: true,
        highlightOverride: null,
        highlightEnabled: true,
        hiddenIds: new Set(state.hiddenIds),
      };
    }
    case "CLEAR_MOTION":
      return {
        ...state,
        motion: null,
        playing: false,
        progress: 0,
        compare: false,
        highlightOverride: null,
      };
    case "SET_PROGRESS":
      return { ...state, progress: clamp01(action.progress), playing: false };
    case "TICK_PROGRESS":
      return { ...state, progress: clamp01(action.progress) };
    case "SET_PLAYING": {
      if (!state.motion) return { ...state, playing: false };
      if (!action.playing) return { ...state, playing: false };
      return { ...state, progress: state.progress >= 0.999 ? 0 : state.progress, playing: true };
    }
    case "SET_SPEED":
      return { ...state, speed: Math.max(0.25, Math.min(2, action.speed)) };
    case "SET_COMPARE": {
      const meta = currentMotionMeta(state);
      if (!meta?.compare) return state;
      const enabled = action.enabled ?? !state.compare;
      if (!enabled) return { ...state, compare: false, cameraNonce: state.cameraNonce + 1 };
      let mode = state.mode;
      if (mode === "isolate" || mode === "joint") mode = "combined";
      const view = state.view === "posterior" ? "front" : state.view;
      return {
        ...state,
        compare: true,
        mode,
        view,
        labels: true,
        cameraNonce: state.cameraNonce + 1,
      };
    }
    case "SET_VIEW":
      return { ...state, view: action.view, cameraNonce: state.cameraNonce + 1 };
    case "SET_PLANES":
      return { ...state, planes: action.enabled ?? !state.planes };
    case "SET_LABELS":
      return { ...state, labels: action.enabled ?? !state.labels };
    case "SET_HIGHLIGHT": {
      const enabled = action.enabled ?? true;
      if (!enabled) {
        return { ...state, highlightEnabled: false, highlightOverride: [] };
      }
      return {
        ...state,
        highlightEnabled: true,
        highlightOverride: [...action.structureIds],
        mode: ensureModeShowsMuscles(state),
        labels: true,
        selectedId:
          state.mode === "isolate" || state.mode === "joint"
            ? action.structureIds[0] ?? state.selectedId
            : state.selectedId,
      };
    }
    case "TOGGLE_HIGHLIGHT_ENABLED": {
      const enabled = action.enabled ?? !state.highlightEnabled;
      if (!enabled) return { ...state, highlightEnabled: false };
      return {
        ...state,
        highlightEnabled: true,
        highlightOverride: null,
        mode: ensureModeShowsMuscles(state),
      };
    }
    case "RESET_VIEW":
      return { ...state, view: "threeQuarter", cameraNonce: state.cameraNonce + 1 };
    case "CLEAR_STATUS":
      return state.status === null ? state : { ...state, status: null };
    case "APPLY_TOOL":
      return applyTool(state, action.tool);
    default:
      return state;
  }
}

export function jointPresetForMotion(motion: MotionKind | null): JointPresetId | null {
  if (!motion) return null;
  return JOINT_BY_MOTION_JOINT[anatomyMotions[motion].activeJoint] ?? null;
}
