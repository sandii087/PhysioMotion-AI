import type { Metadata } from "next";
import { ArrowUpRight, Box, ExternalLink, Layers, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import AnatomyViewer from "@/components/anatomy-viewer";
import { InteractiveCard } from "@/components/interactive-card";
import {
  ANATOMY_SOURCE,
  JOINT_PRESETS,
  STRUCTURE_COUNTS,
  UNSUPPORTED_LAYERS,
  VIEWER_MODES,
} from "@/lib/anatomy";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "3D anatomy lab | PhysioMotion AI",
  description:
    "Explore licensed Z-Anatomy / BodyParts3D anatomy with draft movement illustrations, structure notes and comparison controls.",
};

export default async function AnatomyPage({ searchParams }: { searchParams?: Promise<{ select?: string }> }) {
  const user = await getSessionUser();
  const sp = (await searchParams) ?? {};
  const selectedId = typeof sp.select === "string" ? sp.select : undefined;

  return (
    <div className="anatomy-page">
      <section className="lab-header">
        <div className="lab-header-copy">
          <p className="eyebrow">
            <span className="eyebrow-line" /> 3D ANATOMY LAB · LICENSED GEOMETRY · DRAFT MOTION
          </p>
          <h1>
            See the structure behind the <em>movement.</em>
          </h1>
          <p>
            Orbit the licensed human anatomy atlas, isolate bones and muscles, focus on a joint complex and play draft
            movement illustrations. Geometry comes from Z-Anatomy / BodyParts3D; motion arcs and muscle mappings are
            unreviewed draft teaching illustrations.
          </p>
        </div>
        <div className="lab-header-meta" aria-label="Anatomy lab summary">
          <span className="meta-pill">
            <Box size={15} aria-hidden="true" /> {STRUCTURE_COUNTS.total} structures
          </span>
          <span className="meta-pill">
            <Layers size={15} aria-hidden="true" /> {STRUCTURE_COUNTS.triangles.toLocaleString()} triangles
          </span>
          <span className="meta-pill">
            <Sparkles size={15} aria-hidden="true" /> 22 draft motions / 39 movement previews
          </span>
          <span className="meta-pill">
            <ShieldCheck size={15} aria-hidden="true" /> CC BY-SA 4.0
          </span>
        </div>
      </section>

      <AnatomyViewer
        variant="lab"
        viewerId="anatomy-lab"
        trackActivity={Boolean(user)}
        listenForTools
        initialSelectedId={selectedId ?? null}
      />

      <section className="lab-source-grid" aria-label="Model contents, sources and limitations">
        <InteractiveCard className="lab-info-card glass-panel" maxTilt={2.5}>
          <p className="eyebrow">WHAT IS INSIDE</p>
          <h2>Curated licensed geometry</h2>
          <ul className="lab-list">
            <li><strong>{STRUCTURE_COUNTS.bones} bone structures</strong> — skull, vertebrae, ribs, sternum, shoulder girdle, upper and lower limb bones, hands and feet.</li>
            <li><strong>{STRUCTURE_COUNTS.muscles} major skeletal muscles</strong> — selected shoulder, arm, forearm, trunk, hip, thigh and leg muscles.</li>
            <li><strong>{STRUCTURE_COUNTS.ligaments} ligaments and {STRUCTURE_COUNTS.tendons} tendon</strong> — selected knee, hip, shoulder, elbow ligaments and the calcaneal tendon where available.</li>
            <li><strong>{STRUCTURE_COUNTS.skin} body-surface segments</strong> — grouped from the atlas surface patches for external-body orientation.</li>
          </ul>
        </InteractiveCard>

        <InteractiveCard className="lab-info-card glass-panel" maxTilt={2.5}>
          <p className="eyebrow">SIX VISUAL LAYERS + ISOLATION</p>
          <h2>Modes and interaction</h2>
          <div className="mode-grid">
            {VIEWER_MODES.map((mode) => (
              <div key={mode.id} className="mode-info">
                <strong>{mode.label}</strong>
                <p>{mode.description}</p>
              </div>
            ))}
          </div>
          <p className="field-hint">
            Joint focus presets: {JOINT_PRESETS.map((preset) => preset.label).join(" · ")}. Use advanced settings for
            joint focus, planes/axes, labels, hide/show and isolate.
          </p>
        </InteractiveCard>

        <InteractiveCard className="lab-info-card glass-panel" maxTilt={2.5}>
          <p className="eyebrow">HONEST LIMITS</p>
          <h2>Draft status & what is not modeled</h2>
          <ul className="lab-list lab-list-warn">
            {UNSUPPORTED_LAYERS.map((item) => (
              <li key={item}>{item}</li>
            ))}
            <li>Surface patches are grouped into rigid body segments; seams can appear when limbs move.</li>
            <li>Decimation reduces source detail to keep the asset practical for web and mobile viewing.</li>
            <li>No content here has been reviewed by a qualified clinician or anatomy educator.</li>
          </ul>
        </InteractiveCard>

        <InteractiveCard className="lab-info-card glass-panel lab-license-card" maxTilt={2.5}>
          <p className="eyebrow">SOURCE & LICENSE</p>
          <h2>Z-Anatomy / BodyParts3D</h2>
          <p>
            {ANATOMY_SOURCE.name}, derived from BodyParts3D. The derivative model is distributed under{" "}
            <strong>{ANATOMY_SOURCE.license}</strong>; attribution and share-alike terms apply.
          </p>
          <ul className="license-links">
            <li>
              <a href={ANATOMY_SOURCE.zenodo} target="_blank" rel="noreferrer noopener">
                Z-Anatomy archive — Zenodo record 4953712 <ExternalLink size={13} />
              </a>
            </li>
            <li>
              <a href={ANATOMY_SOURCE.repository} target="_blank" rel="noreferrer noopener">
                Z-Anatomy model repository <ExternalLink size={13} />
              </a>
            </li>
            <li>
              <a href={ANATOMY_SOURCE.bodyparts3d} target="_blank" rel="noreferrer noopener">
                BodyParts3D download & license <ExternalLink size={13} />
              </a>
            </li>
            <li>
              <Link href="/licenses/anatomy-license.txt">
                Full attribution, modification & license notice <ArrowUpRight size={13} />
              </Link>
            </li>
          </ul>
          <p className="license-attribution">{ANATOMY_SOURCE.attribution}</p>
        </InteractiveCard>
      </section>
    </div>
  );
}
