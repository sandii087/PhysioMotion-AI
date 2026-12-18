# Anatomy asset pipeline

This directory documents and reproduces the curated anatomy asset shipped at
`public/models/anatomy.glb` with its structure index at
`public/models/anatomy-manifest.json`.

## Source and license

- **Source model:** Z-Anatomy human anatomy model (`Startup.blend` inside
  `Z-Anatomy.zip`), <https://github.com/Z-Anatomy/Models-of-human-anatomy>
  (also archived as Zenodo record 4953712,
  <https://zenodo.org/records/4953712>).
- **Upstream source:** BodyParts3D, The Database Center for Life Science
  (DBCLS), Japan, <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html>.
- **License of this derivative:** Creative Commons Attribution-ShareAlike 4.0
  International (CC BY-SA 4.0), because Z-Anatomy distributes its model and
  code under CC BY-SA 4.0 and requires distribution of derivative works under
  the same license.
- **Required attribution:**
  - BodyParts3D — The Database Center for Life Science — CC BY-SA 2.1 Japan
  - Z-Anatomy — The libre 3D atlas of anatomy — CC BY-SA 4.0

  Z-Anatomy's repository README lists the BodyParts3D credit above (CC BY-SA
  2.1 Japan). The BodyParts3D download README checked on 2026-12-18 states
  that the current BodyParts3D database license is CC Attribution 4.0
  International; both are attribution/share-alike compatible with the
  CC BY-SA 4.0 license applied to this derivative.

The full in-app attribution notice is served at
`public/licenses/anatomy-license.txt`.

The source files themselves are **not** committed to this repository. They
were downloaded to a temporary workspace outside the project for asset
building only.

### Source files used for the shipped build

| File | SHA-256 |
|---|---|
| `Startup.blend` (from `Z-Anatomy.zip`) | `9f08a17ea0115fed80b2a73ecdf0a1bc2ab2f6956f37c593ce23d513ea35afcd` |
| `Z-Anatomy.zip` | `e029688545627bd0214b269e1063143abb580aad72b2c2445d6d8a9a0d9da736` |
| `public/models/anatomy.glb` (output) | `455f3740d4b6eb9945084227a371e1137c4329bd2031403972a4cb4ed7014195` |
| `public/models/anatomy-manifest.json` (output) | `82a7a4f398275b6ee36610357430866ee0bd16af5d5a97d8a42c6aa4da31858c` |

## Shipped contents

- 151 structures, 239,804 triangles, 5.2 MB GLB (5,401,212 bytes).
- 40 bone structures: skull, mandible, hyoid, cervical/thoracic/lumbar
  vertebrae, bony pelvis, sternum, ribs, clavicles, scapulae, humeri,
  radii, ulnae, carpals, metacarpals, hand phalanges, femora, patellae,
  tibiae, fibulae, tarsals, metatarsals and foot phalanges.
- 82 selected skeletal muscles across the shoulder, arm, forearm, trunk,
  hip, thigh and leg.
- 14 ligaments (knee cruciates and collaterals, iliofemoral, annular
  ligament of the radius, glenohumeral ligaments; left/right) and 2
  calcaneal tendons.
- 13 body-surface segments grouped from the source skin patches.
- No source structure is missing from the curated set (`missingStructures: []`).
- Not included: nerves, vessels, organs, small hand/foot muscles and many
  deeper muscles. The model has no skeletal rig, skin weights or morph targets;
  movement is a draft rigid-segment illustration driven by the app's rig.

## Build

Requirements: Blender 5.3.1 (verified with binary SHA-256
`06033f8b57a87dc29cd93ad0046cb9b8aabfdcc7f03414bf31d652670da7288f`) and Python
3.9+ for optional inspection. The source scene is opened read-only and never
saved by these scripts.

```bash
# Optional: inspect the source scene collections/materials/objects.
Blender -b --factory-startup --python scripts/anatomy/inspect_blend.py -- \
  /path/to/Startup.blend /tmp/blend-summary.json

# Build the curated, decimated, re-materialed GLB and manifest.
Blender -b --factory-startup --python scripts/anatomy/build_anatomy_asset.py -- \
  /path/to/Startup.blend public/models/anatomy.glb public/models/anatomy-manifest.json
```

The build script selects source objects by curated name patterns, joins them
into per-structure groups, applies decimation, replaces source materials with
five simple study materials (`M_Bone`, `M_Muscle`, `M_Skin`, `M_Ligament`,
`M_Tendon`), centers the model vertically, and exports a GLB without
animations, skins, morph targets, cameras or lights.

## Modifications and status

See `public/licenses/anatomy-license.txt` for the modification statement. The
anatomy labels, descriptions, muscle-role mappings, joint presets, motion arcs
and rig angles in `lib/anatomy.ts`, `lib/anatomy-rig.ts` and
`lib/anatomy-motions.ts` are **draft, unreviewed study content** and are not
measured ranges of motion, clinical guidance or validated anatomical claims.
A qualified anatomy educator/clinician has not reviewed this asset or any
motion illustration.
