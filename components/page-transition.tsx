"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Lightweight CSS-only page transition wrapper keyed by pathname. */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-transition">
      {children}
    </div>
  );
}
