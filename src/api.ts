import { eventLabel } from "./setupStatus";
import { create } from "zustand";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
export const api = (
  import.meta.env.VITE_API_URL ||
  "https://stereo-staining-datebook.ngrok-free.dev"
).replace(/\/+$/, "");
const socket =
  import.meta.env.VITE_WS_URL?.replace(/\/+$/, "") ||
  api.replace(/^http/, "ws") + "/ws/v1";
export const symbols = ["EURUSD", "GBPUSD", "NAS100", "US500"];
export const workspaceNames: Record<string, string> = {
  owner: "Owner",
  friend1: "Ajith",
  friend2: "Malai",
};
export const slugs = Object.keys(workspaceNames);
export const terminal = [
  "EXPIRED",
  "CANCELLED",
  "INVALIDATED",
  "MANUALLY_ENTERED",
];
export type Timeframe = "M1" | "M15";
export function periodOf(setup?: Setup): Timeframe {
  return setup?.config.timeframe === "M1" ? "M1" : "M15";
}
export function barQuery(symbol: string, timeframe: Timeframe) {
  return {
    queryKey: ["bars", symbol, timeframe],
    queryFn: () =>
      request<Candle[]>(
        "/market/" + symbol + "/candles?timeframe=" + timeframe,
      ),
  };
}
export type Candle = {
  time: number;
  open: string;
  high: string;
  low: string;
  close: string;
  closed: boolean;
};
export type Setup = {
  id: string;
  symbol: string;
  direction: string;
  state: string;
  reason: string;
  revision: number;
  config_version: number;
  raw_sl: string;
  effective_sl: string;
  effective_tp: string;
  cl: string;
  reset_count: number;
  config: Record<string, string>;
  expires_at: string;
  confirmed_at: string;
  checkpoint: { reference: Candle };
};
export type EventRow = {
  id: string;
  reason: string;
  source: string;
  occurred_at: string;
  config_version: number;
};
type Health = {
  mode: string;
  db: boolean;
  worker: boolean;
  quotes: Record<string, { bid: string; ask: string; status: string }>;
  server_time: string;
};
export type Snapshot = {
  health: Health;
  cursor: number;
  setups: Setup[];
  preferences: { timezone: string; default_spread: string };
};
type Frame = {
  changes: {
    event_id: string;
    timeframe: Timeframe;
    symbol: string;
    source: string;
    reason: string;
  }[];
  cursor: number;
  health: Health;
  bars: Record<string, Candle>;
  minute_bars: Record<string, Candle>;
};
export const useDesk = create<{ symbol: string; pick: (s: string) => void }>(
  (set) => ({ symbol: "EURUSD", pick: (s) => set({ symbol: s }) }),
);
export async function savePreferences(
  path: string,
  values: Record<string, string>,
) {
  const url = path + "/preferences";
  const body = {
    timezone: values.timezone,
    default_spread: values.default_spread || "0",
  };
  for (let attempt = 0; ; attempt++) {
    try {
      return await request<Snapshot["preferences"]>(
        url,
        attempt ? "POST" : "PATCH",
        body,
      );
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      // A dropped response can follow a successful commit. Check before resending.
      const saved = await request<Snapshot["preferences"]>(url).catch(
        () => undefined,
      );
      if (
        saved?.timezone === body.timezone &&
        Number(saved.default_spread ?? "0") === Number(body.default_spread)
      )
        return saved;
      if (attempt)
        throw new Error(
          saved
            ? "Settings could be read, but both save attempts failed. Check that your backend is up to date and allows PATCH or POST."
            : "Could not verify the save. Check your connection and the ngrok tunnel, then try again.",
          { cause: error },
        );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}

export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const res = await fetch(api + "/api/v1" + path, {
    method,
    headers: {
      "ngrok-skip-browser-warning": "1",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : JSON.stringify(data.detail),
    );
  return data;
}
export function useStream(slug: string) {
  const qc = useQueryClient();
  const [frame, set] = useState<Frame>();
  const [alert, notify] = useState("");
  const [online, connect] = useState(false);
  useEffect(() => {
    let done = false,
      ws: WebSocket,
      retry = 500,
      timer: number,
      watch: number,
      cursor = -1;
    let toast: number;
    const seen = new Set<string>();
    function open() {
      ws = new WebSocket(socket + "/workspaces/" + slug);
      ws.onmessage = (e) => {
        if (done) return;
        const next: Frame = JSON.parse(e.data);
        for (const change of next.changes || []) {
          if (change.source !== "LIVE" || seen.has(change.event_id)) continue;
          seen.add(change.event_id);
          if (seen.size > 500) seen.delete(seen.values().next().value!);
          notify(
            change.symbol +
              " " +
              change.timeframe +
              " / " +
              eventLabel(change.reason),
          );
          clearTimeout(toast);
          toast = window.setTimeout(() => notify(""), 7000);
        }
        set(next);
        connect(true);
        retry = 500;
        clearTimeout(watch);
        watch = window.setTimeout(() => ws.close(), 8000);
        if (cursor !== next.cursor) {
          qc.invalidateQueries({ queryKey: [slug] });
          cursor = next.cursor;
        }
      };
      ws.onopen = () => {
        cursor = -1;
        qc.invalidateQueries({ queryKey: ["bars"] });
      };
      ws.onclose = () => {
        if (done) return;
        connect(false);
        clearTimeout(watch);
        timer = window.setTimeout(open, retry + Math.random() * 300);
        retry = Math.min(15000, retry * 2);
      };
    }
    open();
    return () => {
      done = true;
      clearTimeout(toast);
      ws.close();
      clearTimeout(timer);
      clearTimeout(watch);
    };
  }, [slug, qc]);
  return { frame, online, alert };
}
export function local(t: number | string, zone = "Asia/Kolkata") {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(typeof t === "string" ? new Date(t) : new Date(t * 1000));
  return parts.replace(" ", "T");
}
export function instant(v: string, zone: string) {
  const base = Date.parse(v + "Z");
  let t = base;
  for (let i = 0; i < 3; i++)
    t += base - Date.parse(local(t / 1000, zone) + "Z");
  if (local(t / 1000, zone) !== v) throw Error("Invalid local time");
  return new Date(t).toISOString();
}
export const pretty = (s: string) => s?.replaceAll("_", " ").toLowerCase();

export const marketPairs = [
  { symbols: ["EURUSD", "GBPUSD"], category: "FX pair", feed: 2 },
  { symbols: ["NAS100", "US500"], category: "Indices", feed: 1 },
];
