# Asset and license manifest

_Last updated: 2026-12-18_

## Registered third-party assets

| Asset ID | Description | Source URL | Creator | License/version | Required attribution | Modifications allowed | Redistribution allowed | Review status |
|---|---|---|---|---|---|---|---|---|
| `anatomy.glb` + `anatomy-manifest.json` | Curated, decimated, re-materialed human anatomy GLB (151 structures; 239,804 triangles; 5,401,212 bytes) and JSON structure index | <https://github.com/Z-Anatomy/Models-of-human-anatomy> (`Z-Anatomy.zip` → `Startup.blend`); archive <https://zenodo.org/records/4953712>; upstream <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html> | Z-Anatomy — Gauthier Kervyn, Marcin Zielinski and contributors; derived from BodyParts3D (DBCLS, Japan; Kousaku Okubo) | Derivative distributed under **CC BY-SA 4.0** (<https://creativecommons.org/licenses/by-sa/4.0/>). Z-Anatomy is CC BY-SA 4.0; Z-Anatomy credits BodyParts3D under CC BY-SA 2.1 Japan (the BodyParts3D download README checked 2026-12-18 now states CC Attribution 4.0 International). | **BodyParts3D — The Database Center for Life Science — CC BY-SA 2.1 Japan**; **Z-Anatomy — The libre 3D atlas of anatomy — CC BY-SA 4.0** | Yes — adaptation, remix, transformation and redistribution under CC BY-SA 4.0 with attribution and share-alike | Yes — under CC BY-SA 4.0 terms | License documented and attribution published; **content not source-checked or clinically reviewed** (draft educational use only) |

The full in-app attribution and modification notice is at
`public/licenses/anatomy-license.txt` and linked from `/anatomy` and movement
detail pages. Reproduction steps and source/output SHA-256 hashes are in
`scripts/anatomy/README.md`.

## What is in the shipped asset

- **151 structures / 239,804 triangles / 5.2 MB GLB**: 40 bones, 82 muscles,
  14 ligaments, 2 tendons (calcaneal tendons) and 13 grouped body-surface
  segments. Source structures selected and grouped by
  `scripts/anatomy/build_anatomy_asset.py`; the manifest reports
  `missingStructures: []`.
- Includes skull, mandible, hyoid, cervical/thoracic/lumbar vertebrae, bony
  pelvis, sternum, ribs, clavicles, scapulae, humeri, radii, ulnae, carpals,
  metacarpals, hand phalanges, femora, patellae, tibiae, fibulae, tarsals,
  metatarsals and foot phalanges; selected major skeletal muscles; knee
  cruciate/collateral ligaments, iliofemoral, annular and glenohumeral
  ligaments; calcaneal tendons; and body-surface segments for orientation.
- **Not included:** nerves, blood vessels, organs, small hand/foot muscles,
  many deeper muscles, and any source asset requiring a non-compatible
  license (for example CC BY-NC material listed in Z-Anatomy's README).
- The GLB has no animations, skins, morph targets, cameras or lights; app
  motion is a separate draft rigid-segment illustration driven by
  `lib/anatomy-rig.ts` and `lib/anatomy-motions.ts`.

## Modifications (CC BY-SA 4.0)

- Selected a curated subset of source meshes from `Startup.blend` (opened
  read-only; never saved back) and grouped related structures.
- Decimated meshes for web/mobile delivery and replaced source materials with
  five study materials (`M_Bone`, `M_Muscle`, `M_Skin`, `M_Ligament`,
  `M_Tendon`).
- Grouped body-surface patches into 13 articulated skin segments; centered
  the model vertically for glTF Y-up/+Z-front export; exported GLB and
  generated the structure manifest.
- Structure display names, short descriptions, muscle-role mappings, joint
  presets, motion arcs and rig angles in the app were authored locally as
  **unreviewed draft study content**; they are not copied clinical claims or
  measured ranges of motion.

## Source files and provenance

Source `.blend`/`.zip` files are not committed. Hashes from the temporary
build workspace on 2026-12-18:

| File | SHA-256 |
|---|---|
| `Startup.blend` | `9f08a17ea0115fed80b2a73ecdf0a1bc2ab2f6956f37c593ce23d513ea35afcd` |
| `Z-Anatomy.zip` | `e029688545627bd0214b269e1063143abb580aad72b2c2445d6d8a9a0d9da736` |
| `public/models/anatomy.glb` | `455f3740d4b6eb9945084227a371e1137c4329bd2031403972a4cb4ed7014195` |
| `public/models/anatomy-manifest.json` | `82a7a4f398275b6ee36610357430866ee0bd16af5d5a97d8a42c6aa4da31858c` |

Blender 5.3.1 was used only as an offline build tool (not shipped).

## Review and publication status

- License compatibility and required attribution were checked against the
  Z-Anatomy repository README/license notice and the BodyParts3D download
  README on 2026-12-18.
- **Anatomy content is draft:** no qualified anatomist, physiotherapist or
  clinician has reviewed structure descriptions, joint presets, muscle-role
  mappings, motion arcs, rig angles or clinical claims. Motion arcs are
  presentational choices, not measured ranges of motion.
- Do not present the model or illustrations as clinically validated. Keep
  the in-app draft notices and attribution visible.

## Other assets

- Code dependencies (Next.js, React, Three.js, React Three Fiber, Drei,
  lucide-react, etc.) are npm packages under their own licenses in
  `node_modules`; no additional media, textures, animation clips, video or
  audio assets are bundled.
- The application's own UI, authored draft copy and CSS are covered by the
  project's licensing terms; the CC BY-SA 4.0 derivative applies to
  `anatomy.glb` and `anatomy-manifest.json`.
