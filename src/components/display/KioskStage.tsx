"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Renders children on a fixed-size design canvas, scaled to fit any viewport
 * via a single CSS transform — pixel-perfect on the kiosk TV and immune to
 * viewport quirks. Owns the atmosphere: steel gradient, breathing halo and
 * two CSS-roaming light spots (no React state → SSR/prerender-safe).
 */
export function KioskStage({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth === 0 || el.clientHeight === 0) return;
      setScale(Math.min(el.clientWidth / width, el.clientHeight / height));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);

  return (
    <div ref={containerRef} className="kiosk-root">
      <div className="kiosk-breathe" aria-hidden />
      <div className="kiosk-spot kiosk-spot-a" aria-hidden />
      <div className="kiosk-spot kiosk-spot-b" aria-hidden />
      <div className="absolute inset-0">
        <div
          className="kiosk-canvas"
          style={{
            width,
            height,
            visibility: scale === null ? "hidden" : "visible",
            transform: `translate(-50%, -50%) scale(${scale ?? 1})`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
