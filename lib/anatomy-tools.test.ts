import { describe, expect, it } from "vitest";
import {
  describeViewerTool,
  extractViewerTools,
  parseViewerTool,
  stripViewerCommands,
} from "./anatomy-tools";

describe("validated AI viewer tools", () => {
  it("accepts allowlisted actions and normalises values", () => {
    expect(parseViewerTool({ action: "set_mode", mode: "skeletal" })).toEqual({
      ok: true,
      value: { action: "set_mode", mode: "skeletal" },
    });
    const highlight = parseViewerTool({
      action: "highlight_muscles",
      structureIds: ["muscle_deltoid_right"],
    });
    expect(highlight.ok && highlight.value.action).toBe("highlight_muscles");
    if (highlight.ok && highlight.value.action === "highlight_muscles") {
      expect(highlight.value.enabled).toBe(true);
    }
    const query = parseViewerTool({ action: "highlight_muscles", query: "deltoid" });
    expect(query.ok && query.value.action === "highlight_muscles" && query.value.structureIds).toEqual([
      "muscle_deltoid_right",
    ]);
    const load = parseViewerTool({
      action: "load_motion",
      movementSlug: "shoulder-abduction",
      progress: 2,
    });
    if (load.ok && load.value.action === "load_motion") {
      expect(load.value.play).toBe(true);
      expect(load.value.progress).toBe(1);
    }
    expect(parseViewerTool({ action: "set_view", view: "posterior" }).ok).toBe(true);
    const speed = parseViewerTool({ action: "set_playback_speed", speed: 1.5 });
    expect(speed.ok && speed.value.action).toBe("set_playback_speed");
    if (speed.ok && speed.value.action === "set_playback_speed") {
      expect(speed.value.speed).toBe(1.5);
    }
    expect(parseViewerTool({ action: "focus_joint", jointId: "knee-right" }).ok).toBe(true);
    expect(parseViewerTool({ action: "toggle_planes", enabled: true }).ok).toBe(true);
  });

  it("rejects unknown actions, invalid ids and loose types", () => {
    expect(parseViewerTool(null).ok).toBe(false);
    expect(parseViewerTool({ action: "run_javascript" }).ok).toBe(false);
    expect(parseViewerTool({ action: "set_mode", mode: "made-up" }).ok).toBe(false);
    expect(parseViewerTool({ action: "select_structure", structureId: "bone_unicorn" }).ok).toBe(false);
    expect(parseViewerTool({ action: "highlight_muscles", structureIds: [] }).ok).toBe(false);
    expect(parseViewerTool({ action: "highlight_muscles", structureIds: ["bone_femur_right"] }).ok).toBe(false);
    expect(parseViewerTool({ action: "highlight_muscles", structureIds: ["muscle_deltoid_right"], enabled: "yes" }).ok).toBe(
      false,
    );
    expect(parseViewerTool({ action: "load_motion", movementSlug: "running" }).ok).toBe(false);
    expect(parseViewerTool({ action: "load_motion", movementSlug: "shoulder-abduction", play: 1 }).ok).toBe(false);
    expect(parseViewerTool({ action: "set_progress", progress: Number.NaN }).ok).toBe(false);
    expect(parseViewerTool({ action: "set_compare", enabled: "true" }).ok).toBe(false);
    expect(parseViewerTool({ action: "set_view", view: "top" }).ok).toBe(false);
    expect(parseViewerTool({ action: "set_playback_speed", speed: 0 }).ok).toBe(false);
    expect(parseViewerTool({ action: "set_playback_speed", speed: 4 }).ok).toBe(false);
    expect(parseViewerTool({ action: "set_playback_speed", speed: "fast" }).ok).toBe(false);
  });

  it("extracts valid commands from assistant text and removes malformed blocks", () => {
    const raw =
      'Let us look at the shoulder.\n[[viewer:{"action":"load_motion","movementSlug":"shoulder-abduction"}]]\n' +
      '[[viewer:{"action":"set_mode","mode":"skeletal"}]]\n[[viewer:{"action":"hack"}]]\nNow observe the deltoid.';
    const parsed = extractViewerTools(raw);
    expect(parsed.tools).toHaveLength(2);
    expect(parsed.tools[0].action).toBe("load_motion");
    expect(parsed.tools[1].action).toBe("set_mode");
    expect(parsed.cleanText).toBe("Let us look at the shoulder.\n\nNow observe the deltoid.");
  });

  it("hides complete and partially streamed command markers", () => {
    expect(stripViewerCommands("Hello [[viewer:{\"action\":\"set_mode\",\"mode\":\"skeletal\"}]] world")).toBe(
      "Hello  world",
    );
    expect(stripViewerCommands("Hello [[viewer:{\"action\":\"set_mo")).toBe("Hello");
    expect(stripViewerCommands("A [[v")).toBe("A");
    expect(stripViewerCommands("Normal [link] text")).toBe("Normal [link] text");
  });

  it("returns human-readable action labels", () => {
    expect(describeViewerTool({ action: "set_mode", mode: "skeletal" })).toBe("Switch view mode");
    expect(describeViewerTool({ action: "load_motion", movementSlug: "knee-extension", play: true })).toBe(
      "Load movement",
    );
  });
});
