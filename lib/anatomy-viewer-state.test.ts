import { describe, expect, it } from "vitest";
import {
  activeHighlightIds,
  createViewerState,
  viewerReducer,
} from "./anatomy-viewer-state";

describe("anatomy viewer state reducer", () => {
  it("initialises from options and safe defaults", () => {
    const state = createViewerState({ initialMotion: "shoulder-abduction", labels: false });
    expect(state.mode).toBe("combined");
    expect(state.view).toBe("front");
    expect(state.labels).toBe(false);
    expect(state.playing).toBe(false);
    expect(state.progress).toBe(0);
    expect(activeHighlightIds(state)).toContain("muscle_deltoid_right");

    const plain = createViewerState();
    expect(plain.mode).toBe("skeletal");
    expect(plain.motion).toBeNull();
    expect(plain.labels).toBe(true);
  });

  it("switches modes, selects structures and isolates safely", () => {
    let state = createViewerState();
    state = viewerReducer(state, { type: "SET_MODE", mode: "isolate" });
    expect(state.mode).toBe("isolate");
    expect(state.selectedId).toBeTruthy();

    state = viewerReducer(state, { type: "SELECT", structureId: "bone_skull" });
    expect(state.selectedId).toBe("bone_skull");
    expect(viewerReducer(state, { type: "SELECT", structureId: "not-real" }).selectedId).toBe("bone_skull");
  });

  it("loads a movement with its preferred view and highlight mapping", () => {
    let state = createViewerState({ initialMode: "skeletal" });
    state = viewerReducer(state, { type: "SET_MOTION", motion: "elbow-flexion", play: true });
    expect(state.motion).toBe("elbow-flexion");
    expect(state.playing).toBe(true);
    expect(state.mode).toBe("combined");
    expect(state.view).toBe("side");
    expect(activeHighlightIds(state)).toContain("muscle_biceps-brachii_right");

    state = viewerReducer(state, { type: "SET_PROGRESS", progress: 0.4 });
    expect(state.progress).toBeCloseTo(0.4);
    expect(state.playing).toBe(false);
    state = viewerReducer(state, { type: "SET_PLAYING", playing: true });
    state = viewerReducer(state, { type: "TICK_PROGRESS", progress: 2 });
    expect(state.progress).toBe(1);
    expect(state.playing).toBe(true);
  });

  it("toggles comparison only for motions that define it", () => {
    let state = createViewerState({ initialMotion: "shoulder-flexion" });
    state = viewerReducer(state, { type: "SET_COMPARE", enabled: true });
    expect(state.compare).toBe(true);
    state = viewerReducer(state, { type: "SET_MODE", mode: "joint" });
    expect(state.compare).toBe(false);
    expect(state.jointId).toBe("shoulder-right");

    const noCompare = viewerReducer(createViewerState(), { type: "SET_COMPARE", enabled: true });
    expect(noCompare.compare).toBe(false);
  });

  it("applies validated viewer tools with status feedback", () => {
    let state = createViewerState({ labels: true });
    state = viewerReducer(state, {
      type: "APPLY_TOOL",
      tool: { action: "load_motion", movementSlug: "shoulder-abduction", play: true },
    });
    expect(state.motion).toBe("shoulder-abduction");
    expect(state.playing).toBe(true);
    expect(state.status).toContain("Shoulder abduction");

    state = viewerReducer(state, {
      type: "APPLY_TOOL",
      tool: { action: "highlight_muscles", structureIds: ["muscle_deltoid_right"], enabled: true },
    });
    expect(activeHighlightIds(state)).toEqual(["muscle_deltoid_right"]);
    expect(state.status).toContain("Deltoid");

    state = viewerReducer(state, { type: "APPLY_TOOL", tool: { action: "set_view", view: "posterior" } });
    expect(state.view).toBe("posterior");
    expect(state.cameraNonce).toBeGreaterThan(1);

    state = viewerReducer(state, { type: "APPLY_TOOL", tool: { action: "toggle_planes", enabled: true } });
    expect(state.planes).toBe(true);

    state = viewerReducer(state, { type: "APPLY_TOOL", tool: { action: "focus_joint", jointId: "knee-right" } });
    expect(state.mode).toBe("joint");
    expect(state.jointId).toBe("knee-right");
    expect(state.view).toBe("side");

    state = viewerReducer(state, {
      type: "APPLY_TOOL",
      tool: { action: "set_visibility", structureId: "bone_skull", visible: false },
    });
    expect(state.hiddenIds.has("bone_skull")).toBe(true);

    state = viewerReducer(state, { type: "APPLY_TOOL", tool: { action: "clear_motion" } });
    expect(state.motion).toBeNull();
    expect(state.status).toContain("movement cleared");
    expect(viewerReducer(state, { type: "CLEAR_STATUS" }).status).toBeNull();
  });

  it("handles hidden, joint and highlight actions deterministically", () => {
    let state = createViewerState();
    state = viewerReducer(state, { type: "TOGGLE_HIDDEN", structureId: "bone_skull" });
    expect(state.hiddenIds.has("bone_skull")).toBe(true);
    state = viewerReducer(state, { type: "SET_VISIBILITY", structureId: "bone_skull", visible: true });
    expect(state.hiddenIds.has("bone_skull")).toBe(false);
    state = viewerReducer(state, { type: "SET_JOINT", jointId: "hip-right" });
    expect(state.jointId).toBe("hip-right");
    state = viewerReducer(state, { type: "SET_MOTION", motion: "shoulder-abduction" });
    state = viewerReducer(state, { type: "SET_HIGHLIGHT", structureIds: ["muscle_deltoid_right"] });
    expect(activeHighlightIds(state)).toEqual(["muscle_deltoid_right"]);
    state = viewerReducer(state, { type: "TOGGLE_HIGHLIGHT_ENABLED" });
    expect(activeHighlightIds(state)).toEqual([]);
    state = viewerReducer(state, { type: "TOGGLE_HIGHLIGHT_ENABLED" });
    expect(activeHighlightIds(state)).toContain("muscle_deltoid_right");
    state = viewerReducer(state, { type: "SET_SPEED", speed: 9 });
    expect(state.speed).toBe(2);
  });
});
