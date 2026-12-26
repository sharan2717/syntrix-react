import { useEffect, useRef, useState } from "react";
import {
  Video,
  Maximize2,
  Minimize2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from "lucide-react";
import "./trend.css";

import type { marketPairs } from "./api";
const hosted = "https://appraisal-joining-waving.ngrok-free.dev";
const local =
  import.meta.env.DEV &&
  ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const base = (
  import.meta.env.VITE_TREND_BASE_URL ||
  (local ? "http://127.0.0.1:5001" : hosted)
).replace(/\/$/, "");
type Status = "Connecting" | "Live" | "Unavailable";
function Stream({ url, label }: { url: string; label: string }) {
  const [status, setStatus] = useState<Status>("Connecting");
  const [attempt, retry] = useState(0);
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (status === "Live") return;
    if (status === "Unavailable") {
      const delay = window.setTimeout(
        () => {
          retry((a) => a + 1);
          setStatus("Connecting");
        },
        Math.min(120000, 10000 * 2 ** attempt),
      );
      return () => clearTimeout(delay);
    }
    // Multipart JPEG streams can render frames before the browser fires load.
    const check = window.setInterval(() => {
      if (img.current?.naturalWidth) setStatus("Live");
    }, 250);
    const timer = window.setTimeout(() => setStatus("Unavailable"), 12000);
    return () => {
      clearInterval(check);
      clearTimeout(timer);
    };
  }, [status, attempt]);
  return (
    <>
      <span className={"feed-state " + status.toLowerCase()} role="status">
        {status}
      </span>
      <div className="trend-frame">
        {status !== "Unavailable" && (
          <img
            key={attempt}
            ref={img}
            src={url}
            alt={label + " trend feed"}
            referrerPolicy="no-referrer"
            onLoad={() => setStatus("Live")}
            onError={() => setStatus("Unavailable")}
          />
        )}
        {status === "Unavailable" && (
          <div className="feed-error">
            <Video size={22} />
            <span>Trend feed unavailable</span>
            <button
              onClick={() => {
                retry((a) => a + 1);
                setStatus("Connecting");
              }}
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        )}
      </div>
    </>
  );
}
export function TrendWindow({ pair }: { pair: (typeof marketPairs)[number] }) {
  const [collapsed, collapse] = useState(false);
  const [large, enlarge] = useState(false);
  const [visible, show] = useState(!document.hidden);
  const label = pair.symbols.join(" / ");
  useEffect(() => {
    const visibility = () => show(!document.hidden);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") enlarge(false);
    };
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  return (
    <section
      aria-label={label + " trend"}
      className={
        "trend-window" +
        (large ? " enlarged" : "") +
        (collapsed ? " collapsed" : "")
      }
    >
      <div className="trend-heading">
        <Video size={17} />
        <strong>Trend</strong>
        <button
          type="button"
          aria-label={(large ? "Restore " : "Enlarge ") + label + " trend"}
          onClick={() => {
            collapse(false);
            enlarge(!large);
          }}
        >
          {large ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
        {!large && (
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={(collapsed ? "Show " : "Hide ") + label + " trend"}
            onClick={() => collapse(!collapsed)}
          >
            {collapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </button>
        )}
      </div>
      {!collapsed && visible && (
        <Stream label={label} url={base + "/video_feed_" + pair.feed} />
      )}
    </section>
  );
}
