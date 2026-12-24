import type { PrismaClient } from "@/generated/prisma/client";
import mqtt from "mqtt";
import { buildDisplaySnapshot } from "@/usecases/snapshot";
import { displayTopic } from "@/infra/mqtt/topics";

/**
 * Shared retained-snapshot publisher for any process that mutates zone state
 * (the ingest worker's MQTT path and the app's HTTP ingest route). One lazy
 * client per process; per-code debounce coalesces bursts.
 */

const DEBOUNCE_MS = 250;

type Publisher = {
  schedule: (codes: string[]) => void;
};

let singleton: Publisher | null = null;

export function getSnapshotPublisher(opts: {
  prisma: PrismaClient;
  url: string;
  username: string;
  password: string;
}): Publisher {
  if (singleton) return singleton;

  const client = mqtt.connect(opts.url, {
    username: opts.username,
    password: opts.password,
    clientId: `asdp-publisher-${process.pid}-${Math.random().toString(16).slice(2, 8)}`,
    clean: true,
    reconnectPeriod: 3000,
    keepalive: 30,
  });
  client.on("error", () => undefined); // reconnect loop handles recovery

  const pending = new Map<string, ReturnType<typeof setTimeout>>();

  const publish = async (code: string) => {
    try {
      const snapshot = await buildDisplaySnapshot(opts.prisma, code);
      if (!snapshot) return;
      client.publish(displayTopic(code), JSON.stringify(snapshot), {
        qos: 1,
        retain: true,
      });
    } catch {
      // transient (db/broker) — next state change or sweep republishes
    }
  };

  singleton = {
    schedule(codes: string[]) {
      for (const code of codes) {
        const existing = pending.get(code);
        if (existing) clearTimeout(existing);
        pending.set(
          code,
          setTimeout(() => {
            pending.delete(code);
            void publish(code);
          }, DEBOUNCE_MS),
        );
      }
    },
  };
  return singleton;
}
