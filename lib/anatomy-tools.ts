import {
  isValidJointId,
  isValidMuscleId,
  isValidStructureId,
  isValidViewerMode,
  resolveStructureQuery,
  type CameraView,
  type JointPresetId,
  type ViewerMode,
} from "@/lib/anatomy";
import { isMotionKind, type MotionKind } from "@/lib/anatomy-motions";

export type ViewerTool =
  | { action: "set_mode"; mode: ViewerMode }
  | { action: "select_structure"; structureId: string }
  | { action: "highlight_muscles"; structureIds: string[]; enabled?: boolean }
  | { action: "set_view"; view: CameraView }
  | { action: "toggle_planes"; enabled: boolean }
  | { action: "toggle_labels"; enabled: boolean }
  | { action: "load_motion"; movementSlug: MotionKind; play?: boolean; progress?: number }
  | { action: "play_motion" }
  | { action: "pause_motion" }
  | { action: "set_progress"; progress: number }
  | { action: "set_playback_speed"; speed: number }
  | { action: "set_compare"; enabled: boolean }
  | { action: "focus_joint"; jointId: JointPresetId }
  | { action: "set_visibility"; structureId: string; visible: boolean }
  | { action: "clear_motion" }
  | { action: "reset_view" };

export type ViewerToolResult = { ok: true; value: ViewerTool } | { ok: false; error: string };

export const VIEWER_TOOL_EVENT = "physiomotion:viewer-tool";

const CAMERA_VIEWS: CameraView[] = ["front", "posterior", "side", "threeQuarter"];
const MAX_HIGHLIGHTED = 8;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function parseViewerTool(input: unknown): ViewerToolResult {
  if (!isRecord(input)) return { ok: false, error: "Viewer tool must be an object." };
  const action = input.action;
  if (typeof action !== "string") return { ok: false, error: "Viewer tool needs an action." };

  switch (action) {
    case "set_mode": {
      if (typeof input.mode !== "string" || !isValidViewerMode(input.mode)) {
        return { ok: false, error: "Unknown visualization mode." };
      }
      return { ok: true, value: { action, mode: input.mode } };
    }
    case "select_structure": {
      if (typeof input.structureId !== "string" || !isValidStructureId(input.structureId)) {
        return { ok: false, error: "Unknown structure id." };
      }
      return { ok: true, value: { action, structureId: input.structureId } };
    }
    case "highlight_muscles": {
      const ids: string[] = [];
      if (Array.isArray(input.structureIds)) {
        if (
          input.structureIds.length === 0 ||
          input.structureIds.length > MAX_HIGHLIGHTED ||
          !input.structureIds.every((id) => typeof id === "string")
        ) {
          return { ok: false, error: "Provide 1–8 valid muscle structure ids." };
        }
        for (const id of input.structureIds as string[]) {
          if (!isValidMuscleId(id)) return { ok: false, error: `Not a curated muscle: ${id}` };
          ids.push(id);
        }
      } else if (typeof input.query === "string" && input.query.trim()) {
        const direct = resolveStructureQuery(input.query, "right");
        if (!direct || direct.type !== "muscle") {
          return { ok: false, error: "Could not resolve that muscle name in the curated set." };
        }
        ids.push(direct.id);
      } else {
        return { ok: false, error: "Provide muscle structureIds or a muscle query." };
      }
      if (input.enabled !== undefined && typeof input.enabled !== "boolean") {
        return { ok: false, error: "enabled must be boolean." };
      }
      const enabled = input.enabled === undefined ? true : input.enabled;
      return { ok: true, value: { action, structureIds: ids, enabled } };
    }
    case "set_view": {
      if (typeof input.view !== "string" || !CAMERA_VIEWS.includes(input.view as CameraView)) {
        return { ok: false, error: "Unknown camera view." };
      }
      return { ok: true, value: { action, view: input.view as CameraView } };
    }
    case "toggle_planes": {
      if (typeof input.enabled !== "boolean") return { ok: false, error: "enabled must be boolean." };
      return { ok: true, value: { action, enabled: input.enabled } };
    }
    case "toggle_labels": {
      if (typeof input.enabled !== "boolean") return { ok: false, error: "enabled must be boolean." };
      return { ok: true, value: { action, enabled: input.enabled } };
    }
    case "load_motion": {
      if (typeof input.movementSlug !== "string" || !isMotionKind(input.movementSlug)) {
        return { ok: false, error: "Unknown movement slug." };
      }
      if (input.play !== undefined && typeof input.play !== "boolean") {
        return { ok: false, error: "play must be boolean." };
      }
      const play = input.play === undefined ? true : input.play;
      let progress: number | undefined;
      if (input.progress !== undefined) {
        if (typeof input.progress !== "number" || !Number.isFinite(input.progress)) {
          return { ok: false, error: "progress must be a number from 0 to 1." };
        }
        progress = clamp01(input.progress);
      }
      return { ok: true, value: { action, movementSlug: input.movementSlug, play, progress } };
    }
    case "play_motion":
    case "pause_motion":
    case "clear_motion":
    case "reset_view":
      return { ok: true, value: { action } };
    case "set_playback_speed": {
      if (typeof input.speed !== "number" || !Number.isFinite(input.speed) || input.speed < 0.1 || input.speed > 3) {
        return { ok: false, error: "speed must be a number from 0.1 to 3." };
      }
      return { ok: true, value: { action, speed: input.speed } };
    }
    case "set_progress": {
      if (typeof input.progress !== "number" || !Number.isFinite(input.progress)) {
        return { ok: false, error: "progress must be a number from 0 to 1." };
      }
      return { ok: true, value: { action, progress: clamp01(input.progress) } };
    }
    case "set_compare": {
      if (typeof input.enabled !== "boolean") return { ok: false, error: "enabled must be boolean." };
      return { ok: true, value: { action, enabled: input.enabled } };
    }
    case "focus_joint": {
      if (typeof input.jointId !== "string" || !isValidJointId(input.jointId)) {
        return { ok: false, error: "Unknown joint preset." };
      }
      return { ok: true, value: { action, jointId: input.jointId } };
    }
    case "set_visibility": {
      if (typeof input.structureId !== "string" || !isValidStructureId(input.structureId)) {
        return { ok: false, error: "Unknown structure id." };
      }
      if (typeof input.visible !== "boolean") return { ok: false, error: "visible must be boolean." };
      return { ok: true, value: { action, structureId: input.structureId, visible: input.visible } };
    }
    default:
      return { ok: false, error: "Unsupported viewer action." };
  }
}

const COMMAND_PATTERN = /\[\[\s*viewer\s*:\s*([\s\S]*?)\]\]/gi;

/** Extract and validate viewer tool commands from an assistant message. */
export function extractViewerTools(text: string): { cleanText: string; tools: ViewerTool[] } {
  const tools: ViewerTool[] = [];
  const cleanText = text
    .replace(COMMAND_PATTERN, (match, body: string) => {
      try {
        const parsed = JSON.parse(body.trim());
        const result = parseViewerTool(parsed);
        if (result.ok) tools.push(result.value);
      } catch {
        // Ignore malformed command blocks; they are never shown to learners.
      }
      return "";
    })
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return { cleanText, tools };
}

/** Streaming-safe display text: hides complete and in-progress command blocks. */
export function stripViewerCommands(text: string): string {
  const withoutComplete = text.replace(COMMAND_PATTERN, "");
  const withoutPartial = withoutComplete.replace(/\[\[\s*(?:v(?:i(?:e(?:w(?:e(?:r)?)?)?)?)?)?[\s\S]*$/i, "");
  return withoutPartial.replace(/[ \t]+\n/g, "\n").trimEnd();
}

export function dispatchViewerTool(tool: ViewerTool, targetId?: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(VIEWER_TOOL_EVENT, { detail: { tool, targetId } }));
}

const ACTION_LABELS: Record<ViewerTool["action"], string> = {
  set_mode: "Switch view mode",
  select_structure: "Select structure",
  highlight_muscles: "Highlight muscles",
  set_view: "Change camera",
  toggle_planes: "Toggle anatomical planes",
  toggle_labels: "Toggle floating labels",
  load_motion: "Load movement",
  play_motion: "Play movement",
  pause_motion: "Pause movement",
  set_progress: "Scrub movement timeline",
  set_playback_speed: "Change playback speed",
  set_compare: "Toggle comparison",
  focus_joint: "Focus joint region",
  set_visibility: "Change visibility",
  clear_motion: "Clear movement",
  reset_view: "Reset view",
};

export function describeViewerTool(tool: ViewerTool): string {
  return ACTION_LABELS[tool.action] ?? "Viewer action";
}
