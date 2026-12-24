"use client";

import { useEffect, useRef, useState } from "react";
import type { MqttClient } from "mqtt";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DisplaySnapshotSchema,
  type DisplaySnapshot,
} from "@/domain/snapshot";
import { displayTopic } from "@/infra/mqtt/topics";

/** Connection modes surfaced by the tiny status dot. */
export type ConnectionMode = "connecting" | "live" | "fallback";

/**
 * Single source of truth for the display state:
 * - MQTT (retained display topic) pushes snapshots when connected;
 * - React Query polls the REST API when MQTT is down (fallback);
 * - both write into the same query cache, so the UI never re-renders
 *   through a reload and transitions stay smooth.
 */
export function useDisplaySnapshot(args: {
  code: string;
  token: string;
  initialSnapshot: DisplaySnapshot;
  mqttUsername: string;
  mqttPassword: string;
  mqttWsUrl: string | null;
}) {
  const {
    code,
    token,
    initialSnapshot,
    mqttUsername,
    mqttPassword,
    mqttWsUrl,
  } = args;
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<ConnectionMode>("connecting");
  const modeRef = useRef<ConnectionMode>("connecting");

  const setModeSafe = (next: ConnectionMode) => {
    if (modeRef.current !== next) {
      modeRef.current = next;
      setMode(next);
    }
  };

  const query = useQuery({
    queryKey: ["display", code],
    queryFn: async () => {
      const res = await fetch(
        `/api/display/${encodeURIComponent(code)}?token=${encodeURIComponent(token)}`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error(`display fetch failed: ${res.status}`);
      const json: unknown = await res.json();
      return DisplaySnapshotSchema.parse(json);
    },
    initialData: initialSnapshot,
    staleTime: 10_000,
    // While MQTT is live the retained topic is authoritative → no polling.
    refetchInterval: () => (modeRef.current === "live" ? false : 5000),
  });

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
        client.on("close", () => setModeSafe("fallback"));
        client.on("offline", () => setModeSafe("fallback"));
        // Browsers suppress most WS error details; the close handler drives state.
        client.on("error", () => undefined);
        client.on("message", (_topic, payload) => {
          try {
            const parsed = DisplaySnapshotSchema.parse(
              JSON.parse(payload.toString()),
            );
            queryClient.setQueryData(["display", code], parsed);
          } catch {
            // malformed message — ignore, retained value remains
          }
        });
      } catch {
        setModeSafe("fallback");
      }
    })();

    return () => {
      disposed = true;
      client?.end(true);
    };
  }, [code, mqttUsername, mqttPassword, mqttWsUrl, queryClient]);

  return { snapshot: query.data ?? initialSnapshot, connection: mode };
}
