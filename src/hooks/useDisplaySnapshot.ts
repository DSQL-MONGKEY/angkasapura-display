"use client";

import { useEffect, useRef, useState } from "react";
import type { MqttClient } from "mqtt";
import {
  DisplaySnapshotSchema,
  type DisplaySnapshot,
} from "@/domain/snapshot";
import { displayTopic } from "@/infra/mqtt/topics";

/** Connection modes surfaced by the tiny status dot. */
export type ConnectionMode = "connecting" | "live" | "offline";

/**
 * Display state from the MQTT broker only (no database):
 * - live snapshots arrive on the retained `display/{code}` topic;
 * - when the WebSocket drops, the last snapshot stays on screen (dot amber);
 * - on reconnect the broker re-delivers the RETAINED snapshot instantly;
 * - a reload while the broker is down falls back to the last snapshot cached
 *   in localStorage (still amber until live again).
 */
export function useDisplaySnapshot(args: {
  code: string;
  mqttUsername: string;
  mqttPassword: string;
  mqttWsUrl: string | null;
}) {
  const { code, mqttUsername, mqttPassword, mqttWsUrl } = args;
  const [snapshot, setSnapshot] = useState<DisplaySnapshot | null>(null);
  const [mode, setMode] = useState<ConnectionMode>("connecting");
  const modeRef = useRef<ConnectionMode>("connecting");

  const setModeSafe = (next: ConnectionMode) => {
    if (modeRef.current !== next) {
      modeRef.current = next;
      setMode(next);
    }
  };

  // Restore the locally cached snapshot after mount (client-only; SSR-safe).
  useEffect(() => {
    try {
      const cached = window.localStorage.getItem(`asdp:snapshot:${code}`);
      if (cached) {
        const parsed = DisplaySnapshotSchema.safeParse(JSON.parse(cached));
        if (parsed.success) {
          // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only cache hydration
          setSnapshot((prev) => prev ?? parsed.data);
        }
      }
    } catch {
      // ignore corrupt cache
    }
  }, [code]);

  useEffect(() => {
    let disposed = false;
    let client: MqttClient | undefined;

    void (async () => {
      try {
        const mqtt = (await import("mqtt")).default;
        if (disposed) return;
        const url =
          mqttWsUrl && mqttWsUrl.length > 0
            ? mqttWsUrl
            : `ws://${window.location.hostname}:8083/mqtt`;
        client = mqtt.connect(url, {
          username: mqttUsername,
          password: mqttPassword,
          clientId: `asdp-tv-${code}-${Math.random().toString(16).slice(2, 8)}`,
          clean: true,
          reconnectPeriod: 3000,
          connectTimeout: 8000,
          keepalive: 30,
        });
        client.on("connect", () => {
          if (disposed) return;
          setModeSafe("live");
          client?.subscribe(displayTopic(code), { qos: 1 });
        });
        client.on("close", () => setModeSafe("offline"));
        client.on("offline", () => setModeSafe("offline"));
        client.on("error", () => undefined);
        client.on("message", (_topic, payload) => {
          try {
            const parsed = DisplaySnapshotSchema.parse(
              JSON.parse(payload.toString()),
            );
            setSnapshot(parsed);
            try {
              window.localStorage.setItem(
                `asdp:snapshot:${code}`,
                JSON.stringify(parsed),
              );
            } catch {
              // storage full/unavailable — live state still works
            }
          } catch {
            // malformed message — ignore, previous snapshot remains
          }
        });
      } catch {
        setModeSafe("offline");
      }
    })();

    return () => {
      disposed = true;
      client?.end(true);
    };
  }, [code, mqttUsername, mqttPassword, mqttWsUrl]);

  return { snapshot, connection: mode };
}
