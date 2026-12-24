"use client";

import { useEffect, useRef, useState } from "react";

/** Pick a random viewport position (in %) noticeably far from the last one. */
function nextSpot(prev?: { x: number; y: number }) {
  for (let i = 0; i < 20; i++) {
    const x = 8 + Math.random() * 84;
    const y = 6 + Math.random() * 88;
    if (!prev || Math.hypot(x - prev.x, y - prev.y) > 25) return { x, y };
  }
  return { x: 20 + Math.random() * 60, y: 15 + Math.random() * 70 };
}

/**
 * Renders children on a fixed-size design canvas, scaled to fit any viewport
 * via a single CSS transform — pixel-perfect on the kiosk TV and immune to
 * viewport quirks. Owns the atmosphere: steel gradient, breathing halo and
 * two roaming light spots (ported from the toilet-board reference).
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
  // Spots start null so SSR and the first client render match (Math.random
  // must never run during prerender); they appear after mount.
  const [spots, setSpots] = useState<{
    a: { x: number; y: number };
    b: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    setSpots({ a: nextSpot(), b: nextSpot() });
  }, []);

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

  // Roam the light spots every few seconds.
  useEffect(() => {
    const t = setInterval(() => {
      setSpots((prev) => ({
        a: nextSpot(prev?.a),
        b: nextSpot(prev?.b),
      }));
    }, 4500);
    return () => clearInterval(t);
  }, []);

  return (
    <div ref={containerRef} className="kiosk-root">
      <div className="kiosk-breathe" aria-hidden />
      {spots && (
        <>
          <div
            className="kiosk-spot"
            aria-hidden
            style={{ left: `${spots.a.x}%`, top: `${spots.a.y}%` }}
          />
          <div
            className="kiosk-spot kiosk-spot-b"
            aria-hidden
            style={{ left: `${spots.b.x}%`, top: `${spots.b.y}%` }}
          />
        </>
      )}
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
