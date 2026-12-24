"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Renders children on a fixed-size design canvas, scaled to fit any viewport
 * via a single CSS transform. This makes the kiosk pixel-perfect on the 55"
 * portrait TV and immune to Android TV WebView viewport quirks.
 *
 * Centering uses absolute 50%/50% + translate(-50%,-50%) so an oversized
 * layout box is never affected by grid track sizing (an oversized grid item
 * would otherwise be laid out from the top and clip off-viewport).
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
      <div className="kiosk-gradient" />
      <div className="kiosk-gradient-accent" />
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
