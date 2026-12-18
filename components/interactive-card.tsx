"use client";

import { useEffect, useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

type InteractiveCardProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  children: ReactNode;
  /** Maximum tilt in degrees on each axis. Kept gentle for readability. */
  maxTilt?: number;
  /** Lift in pixels applied while hovered. */
  lift?: number;
  as?: "div" | "article" | "section";
};

type InteractiveStyle = CSSProperties & {
  "--tilt-x"?: string;
  "--tilt-y"?: string;
  "--glow-x"?: string;
  "--glow-y"?: string;
  "--lift"?: string;
  "--parallax-x"?: string;
  "--parallax-y"?: string;
};

/**
 * Pointer-responsive liquid-glass card. Tilt/parallax/ripple effects are
 * progressive enhancement: they are skipped for touch pointers and when the
 * visitor prefers reduced motion. All essential content remains keyboard and
 * screen-reader accessible without the effect.
 */
export function InteractiveCard({
  children,
  className = "",
  maxTilt = 4.5,
  lift = 6,
  as: Tag = "div",
  ...rest
}: InteractiveCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const frame = useRef<number | null>(null);
  const pending = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (motionQuery.matches || !hoverQuery.matches) return;

    const apply = () => {
      frame.current = null;
      const point = pending.current;
      if (!point) return;
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const px = Math.min(1, Math.max(0, (point.x - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (point.y - rect.top) / rect.height));
      const rotateY = (px - 0.5) * maxTilt * 2;
      const rotateX = (0.5 - py) * maxTilt * 2;
      node.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
      node.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
      node.style.setProperty("--glow-x", `${(px * 100).toFixed(1)}%`);
      node.style.setProperty("--glow-y", `${(py * 100).toFixed(1)}%`);
      node.style.setProperty("--parallax-x", `${((px - 0.5) * 10).toFixed(2)}px`);
      node.style.setProperty("--parallax-y", `${((py - 0.5) * 8).toFixed(2)}px`);
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pending.current = { x: event.clientX, y: event.clientY };
      if (frame.current === null) {
        frame.current = window.requestAnimationFrame(apply);
      }
    };

    const handleEnter = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      node.style.setProperty("--lift", `-${lift}px`);
      node.dataset.hovered = "true";
      handleMove(event);
    };

    const reset = () => {
      if (frame.current !== null) {
        window.cancelAnimationFrame(frame.current);
        frame.current = null;
      }
      pending.current = null;
      node.style.setProperty("--tilt-x", "0deg");
      node.style.setProperty("--tilt-y", "0deg");
      node.style.setProperty("--glow-x", "50%");
      node.style.setProperty("--glow-y", "0%");
      node.style.setProperty("--lift", "0px");
      node.style.setProperty("--parallax-x", "0px");
      node.style.setProperty("--parallax-y", "0px");
      delete node.dataset.hovered;
    };

    const handleDown = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = node.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.className = "click-ripple";
      ripple.setAttribute("aria-hidden", "true");
      ripple.style.left = `${event.clientX - rect.left}px`;
      ripple.style.top = `${event.clientY - rect.top}px`;
      node.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 720);
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) reset();
    };

    node.addEventListener("pointerenter", handleEnter);
    node.addEventListener("pointermove", handleMove);
    node.addEventListener("pointerleave", reset);
    node.addEventListener("pointercancel", reset);
    node.addEventListener("pointerdown", handleDown);
    motionQuery.addEventListener("change", handleMotionChange);
    const hoverHandler = () => {
      if (!hoverQuery.matches) reset();
    };
    hoverQuery.addEventListener("change", hoverHandler);

    return () => {
      if (frame.current !== null) window.cancelAnimationFrame(frame.current);
      node.removeEventListener("pointerenter", handleEnter);
      node.removeEventListener("pointermove", handleMove);
      node.removeEventListener("pointerleave", reset);
      node.removeEventListener("pointercancel", reset);
      node.removeEventListener("pointerdown", handleDown);
      motionQuery.removeEventListener("change", handleMotionChange);
      hoverQuery.removeEventListener("change", hoverHandler);
    };
  }, [lift, maxTilt]);

  const style: InteractiveStyle = {
    "--tilt-x": "0deg",
    "--tilt-y": "0deg",
    "--glow-x": "50%",
    "--glow-y": "0%",
    "--lift": "0px",
  };

  return (
    <Tag
      ref={ref as never}
      className={`interactive-card ${className}`.trim()}
      style={style}
      {...rest}
    >
      {children}
    </Tag>
  );
}
