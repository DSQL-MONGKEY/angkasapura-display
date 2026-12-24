"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Renders children on a fixed 1080×1920 design canvas, scaled to fit any
 * viewport via a single CSS transform. This makes the kiosk pixel-perfect on
 * the 55" portrait TV and immune to Android TV WebView viewport quirks.
 */
export function KioskStage({ children }: { children: React.ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setScale(Math.min(el.clientWidth / 1080, el.clientHeight / 1920));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="kiosk-root">
      <div className="kiosk-drift" />
      <div className="absolute inset-0 grid place-items-center">
        <div
          className="kiosk-canvas"
          style={{
            visibility: scale === null ? "hidden" : "visible",
            transform: `scale(${scale ?? 1})`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
