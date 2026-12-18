import { describe, expect, it } from "vitest";
import manifest from "@/public/models/anatomy-manifest.json";
import {
  ANATOMY_SOURCE,
  getJointPreset,
  getStructure,
  isStructureInMode,
  isValidJointId,
  isValidMuscleId,
  isValidStructureId,
  isValidViewerMode,
  JOINT_PRESETS,
  jointPresetStructureIds,
  REGION_GROUPS,
  regionGroupFor,
  resolveStructureQuery,
  SKIN_STRUCTURE_ID,
  STRUCTURE_COUNTS,
  structures,
  VIEWER_MODES,
} from "./anatomy";
import { segmentForStructure } from "./anatomy-rig";

describe("licensed anatomy catalog", () => {
  it("matches the generated manifest and keeps attribution metadata", () => {
    expect(structures).toHaveLength(manifest.totalStructures);
    expect(structures).toHaveLength(151);
    expect(STRUCTURE_COUNTS.total).toBe(151);
    expect(STRUCTURE_COUNTS.bones).toBeGreaterThanOrEqual(40);
    expect(STRUCTURE_COUNTS.muscles).toBeGreaterThanOrEqual(70);
    expect(STRUCTURE_COUNTS.triangles).toBe(manifest.totalTriangles);
    expect(ANATOMY_SOURCE.license).toBe("CC BY-SA 4.0");
    expect(ANATOMY_SOURCE.zenodo).toContain("4953712");
    expect(ANATOMY_SOURCE.attribution).toContain("BodyParts3D");
    expect(ANATOMY_SOURCE.attribution).toContain("Z-Anatomy");
  });

  it("covers every source region with a browsing group and descriptive notes", () => {
    const knownRegions = new Set(REGION_GROUPS.flatMap((group) => group.regions));
    for (const structure of structures) {
      expect(knownRegions.has(structure.region), `unmapped region ${structure.region}`).toBe(true);
      expect(regionGroupFor(structure.region)).not.toBe("Other structures");
      expect(structure.description.length).toBeGreaterThan(30);
      expect(structure.triangles).toBeGreaterThan(0);
    }
  });

  it("includes the required skeleton regions and major muscles", () => {
    for (const id of [
      "bone_skull",
      "bone_cervical_spine",
      "bone_thoracic_spine",
      "bone_lumbar_spine",
      "bone_ribs_right",
      "bone_sternum",
      "bone_clavicle_right",
      "bone_scapula_right",
      "bone_humerus_right",
      "bone_radius_right",
      "bone_ulna_right",
      "bone_carpals_right",
      "bone_metacarpals_right",
      "bone_hand_phalanges_right",
      "bone_pelvis",
      "bone_femur_right",
      "bone_patella_right",
      "bone_tibia_right",
      "bone_fibula_right",
      "bone_tarsals_right",
      "bone_metatarsals_right",
      "bone_foot_phalanges_right",
      "muscle_deltoid_right",
      "muscle_biceps-brachii_right",
      "muscle_quadriceps-femoris-not-real",
    ]) {
      const expected = id !== "muscle_quadriceps-femoris-not-real";
      expect(isValidStructureId(id), id).toBe(expected);
    }
    expect(SKIN_STRUCTURE_ID).toBe("skin_torso_head");
    expect(getStructure(SKIN_STRUCTURE_ID)?.type).toBe("skin");
  });

  it("defines viewer modes with matching visibility semantics", () => {
    expect(VIEWER_MODES.every((mode) => mode.available)).toBe(true);
    expect(new Set(VIEWER_MODES.map((mode) => mode.id)).size).toBe(VIEWER_MODES.length);
    expect(isValidViewerMode("skeletal")).toBe(true);
    expect(isValidViewerMode("nerves")).toBe(false);

    const bone = getStructure("bone_femur_right")!;
    const muscle = getStructure("muscle_deltoid_right")!;
    const skin = getStructure("skin_torso_head")!;
    expect(isStructureInMode(bone, "skeletal")).toBe(true);
    expect(isStructureInMode(muscle, "skeletal")).toBe(false);
    expect(isStructureInMode(muscle, "muscular")).toBe(true);
    expect(isStructureInMode(bone, "muscular")).toBe(false);
    expect(isStructureInMode(skin, "external")).toBe(true);
    expect(isStructureInMode(skin, "combined")).toBe(false);
    expect(isStructureInMode(bone, "combined")).toBe(true);
    expect(isStructureInMode(muscle, "transparent")).toBe(true);
    expect(isStructureInMode(skin, "transparent")).toBe(true);
    expect(isStructureInMode(bone, "isolate", { selectedId: bone.id })).toBe(true);
    expect(isStructureInMode(muscle, "isolate", { selectedId: bone.id })).toBe(false);
  });

  it("builds joint presets only from existing structure ids", () => {
    expect(JOINT_PRESETS).toHaveLength(7);
    for (const preset of JOINT_PRESETS) {
      expect(isValidJointId(preset.id)).toBe(true);
      expect(getJointPreset(preset.id)?.label).toBe(preset.label);
      expect(preset.focusStructure && isValidStructureId(preset.focusStructure), preset.id).toBe(true);
      const members = jointPresetStructureIds(preset.id);
      expect(members.size, preset.id).toBeGreaterThan(0);
      expect(members.has(preset.focusStructure), preset.id).toBe(true);
    }
    expect(isValidJointId("neck-left")).toBe(false);
  });

  it("resolves friendly structure queries and rejects non-muscles as muscles", () => {
    expect(resolveStructureQuery("deltoid")?.id).toBe("muscle_deltoid_right");
    expect(resolveStructureQuery("deltoid", "left")?.id).toBe("muscle_deltoid_left");
    expect(resolveStructureQuery("ACL")?.id).toBe("ligament_acl_right");
    expect(resolveStructureQuery("achilles")?.id).toBe("tendon_calcaneal_right");
    expect(resolveStructureQuery("shoulder blade")?.id).toBe("bone_scapula_right");
    expect(resolveStructureQuery("skin")?.id).toBe("skin_torso_head");
    expect(resolveStructureQuery("not a structure")).toBeNull();
    expect(isValidMuscleId("muscle_deltoid_right")).toBe(true);
    expect(isValidMuscleId("bone_femur_right")).toBe(false);
  });

  it("maps articulated structures to rig segments and keeps the torso on the root", () => {
    expect(segmentForStructure(getStructure("bone_humerus_right")!)).toBe("upperArmR");
    expect(segmentForStructure(getStructure("bone_tibia_left")!)).toBe("shinL");
    expect(segmentForStructure(getStructure("skin_foot_right")!)).toBe("footR");
    expect(segmentForStructure(getStructure("skin_torso_head")!)).toBe("root");
    expect(segmentForStructure(getStructure("muscle_gastrocnemius_right")!)).toBe("shinR");
    expect(segmentForStructure(getStructure("muscle_trapezius_right")!)).toBe("root");
  });
});
