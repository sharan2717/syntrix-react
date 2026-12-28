import { DeleteRecord } from "./DeleteRecord";
import { useState, lazy, Suspense } from "react";
import { Link, Routes, Route } from "react-router-dom";
import {
  Activity,
  Timer,
  BookOpen,
  ChartCandlestick,
  ChevronRight,
  History,
  Layers3,
  Plus,
  Settings2,
  ScanLine,
  Radio,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { setupStatus, eventLabel } from "./setupStatus";
import { TrendWindow } from "./TrendWindow";
import { Button } from "./components/ui/button";
import { Editor, Form, Journal, TradeForm, Sheet } from "./Forms";
import {
  local,
  api,
  request,
  savePreferences,
  slugs,
  workspaceNames,
  symbols,
  marketPairs,
  terminal,
  useDesk,
  useStream,
  periodOf,
  type Timeframe,
  type Snapshot,
  type Setup,
  type Candle,
  type EventRow,
} from "./api";
const Chart = lazy(() => import("./Chart"));
const zones = [
  { label: "IST", value: "Asia/Kolkata" },
  { label: "EST", value: "Etc/GMT+5" },
];
const tabs = ["Syntrix", "Asterix", "Setups", "History", "Journal"];
const icons = [ChartCandlestick, Timer, Layers3, History, BookOpen];
function Brand() {
  return (
    <Link to="/" className="brand">
      <Activity size={29} strokeWidth={2.7} />
      STX
    </Link>
  );
}
export function TimezoneButtons({ zone }: { zone: string }) {
  const [selected, setSelected] = useState(zone);
  return (
    <fieldset>
      <legend className="mb-2">Timezone</legend>
      <input type="hidden" name="timezone" value={selected} />
      <div className="grid grid-cols-2 gap-2">
        {zones.map(({ label, value }) => (
          <Button
            key={value}
            type="button"
            aria-pressed={selected === value}
            variant={selected === value ? "primary" : "outline"}
            onClick={() => setSelected(value)}
          >
            {label}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

function Desk({ slug }: { slug: string }) {
  const { symbol, pick } = useDesk();
  const qc = useQueryClient(),
    owner = slug === "owner",
    path = "/workspaces/" + slug;
  const { frame, online, alert } = useStream(slug);
  const { data, error } = useQuery({
    queryKey: [slug, "snapshot"],
    queryFn: () => request<Snapshot>(path + "/snapshot"),
    refetchInterval: 15000,
  });
  const [tab, go] = useState("Syntrix"),
    [chosen, select] = useState(""),
    [modal, open] = useState(""),
    [bar, setBar] = useState<Candle>(),
    [filter, search] = useState(""),
    [notice, tell] = useState(""),
    [expanded, expand] = useState(false);
  const [firstFeed, setFirstFeed] = useState(2);
  const [timeframe, changePeriod] = useState<Timeframe>("M15");
  const chartTab = tab === "Syntrix" || tab === "Asterix";
  const health = frame?.health || data?.health,
    savedZone = data?.preferences.timezone,
    { value: zone, label: zoneLabel } =
      zones.find((z) => z.value === savedZone) ??
      (savedZone === "EST" || savedZone === "America/New_York"
        ? zones[1]
        : zones[0]);
  const all = data?.setups || [],
    active = all.filter((x) => !terminal.includes(x.state)),
    setup = all.find((x) => x.id === chosen);
  const { data: events } = useQuery({
    queryKey: [slug, "events", chosen],
    enabled: !!chosen,
    queryFn: () => request<EventRow[]>(path + "/setups/" + chosen + "/events"),
  });
  const { data: stats } = useQuery({
    queryKey: [slug, "stats"],
    queryFn: () =>
      request<{
        total: number;
        rate: number;
        resets: number;
        mean_seconds: number;
        outcomes: Record<string, number>;
      }>(path + "/analytics"),
  });
  function close() {
    open("");
    setBar(undefined);
    qc.invalidateQueries({ queryKey: [slug] });
  }
  function choose(s: string) {
    pick(s);
    if (s !== symbol) select("");
  }
  async function action(s: Setup, a: string) {
    try {
      await request(path + "/setups/" + s.id + "/" + a, "POST");
      close();
    } catch (e) {
      tell(String(e));
    }
  }
  const shown = (
    chartTab
      ? active.filter((x) => periodOf(x) === timeframe)
      : tab === "History"
        ? all.filter((x) => terminal.includes(x.state))
        : all
  ).filter((x) =>
    [
      setupStatus(x).label,
      x.symbol,
      periodOf(x),
      x.state,
      x.direction,
      local(x.config.reference_open_at, zone),
    ]
      .join(" ")
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  function renderSetup(x: Setup) {
    const status = setupStatus(x);
    const fresh =
      online &&
      health?.db &&
      health.worker &&
      health.quotes[x.symbol]?.status === "FRESH";
    return (
      <article className={"item setup-card " + status.tone} key={x.id}>
        <div className="setup-heading">
          <button
            className="row"
            aria-expanded={chosen === x.id}
            onClick={() => {
              select(chosen === x.id ? "" : x.id);
              pick(x.symbol);
            }}
          >
            <strong>
              {x.symbol} <small>{periodOf(x)}</small>{" "}
              <span className={x.direction === "BUY" ? "green" : "red"}>
                {x.direction}
              </span>
            </strong>
            <ChevronRight size={15} />
          </button>
          {!chartTab && (
            <DeleteRecord
              iconOnly
              path={path + "/setups/" + x.id}
              label={tab === "History" ? "Delete from history" : "Delete setup"}
              message={`Delete the ${x.symbol} ${periodOf(x)} ${x.direction} setup from Setups and History? Monitoring will stop. Journal entries will stay. This cannot be undone in the app.`}
              onDeleted={() => {
                if (chosen === x.id) select("");
                close();
              }}
            />
          )}
        </div>
        <div className="setup-flags">
          {status.tracking && (
            <span
              className={"monitor-flag " + (fresh ? "running" : "unverified")}
            >
              <Radio size={14} />
              {fresh ? "Monitoring" : "Monitoring unverified"}
            </span>
          )}
          <span className="state">{status.label}</span>
        </div>
        <div className="setup-sub">
          {local(x.config.reference_open_at, zone).replace("T", " ")} /{" "}
          {x.reset_count} {x.reset_count === 1 ? "reset" : "resets"}
        </div>
        <div className="levels">
          <span>
            SL <b>{x.effective_sl}</b>
          </span>
          <span>
            CL <b>{x.cl}</b>
          </span>
          <span>
            TP <b>{x.effective_tp || "—"}</b>
          </span>
        </div>
        {status.incomplete && (
          <small className="missing">
            Missing{" "}
            {[!x.effective_tp && "TP", !x.expires_at && "expiry"]
              .filter(Boolean)
              .join(" and ")}
          </small>
        )}
        {x.expires_at && (
          <p>
            Expiry {local(x.expires_at, zone).replace("T", " ")}
            {status.tracking &&
              health?.server_time &&
              " / " +
                Math.max(
                  0,
                  Math.ceil(
                    (Date.parse(x.expires_at) -
                      Date.parse(health.server_time)) /
                      60000,
                  ),
                ) +
                " min left"}
          </p>
        )}
        {tab === "History" &&
          (x.state === "MANUALLY_ENTERED" ? (
            <small>Already in journal</small>
          ) : (
            <Button
              variant="outline"
              className="mt-3"
              onClick={() => {
                pick(x.symbol);
                select(x.id);
                open("Add to journal");
              }}
            >
              Add to journal
            </Button>
          ))}
        {chosen === x.id && (
          <>
            <p>
              Raw SL {x.raw_sl} · {x.config.price_basis} · Spread{" "}
              {x.config.spread}
              <br />
              {x.confirmed_at &&
                "Confirmed " +
                  local(x.confirmed_at, zone).replace("T", " ")}{" "}
            </p>
            <div className="actions">
              {!terminal.includes(x.state) && (
                <>
                  {x.state === "CREATED" && (
                    <Button onClick={() => action(x, "start")}>
                      Start monitoring
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => open("Edit")}>
                    Edit
                  </Button>
                  <button
                    onClick={() => {
                      if (confirm("Cancel this setup?")) action(x, "cancel");
                    }}
                  >
                    Cancel setup
                  </button>
                </>
              )}
              {owner && (
                <Button variant="outline" onClick={() => open("Risk preview")}>
                  Risk preview
                </Button>
              )}
              {x.state === "CONFIRMED" && (
                <Button onClick={() => open("Record manual entry")}>
                  Record manual entry
                </Button>
              )}
            </div>
            <h3>Event timeline</h3>
            {events?.map((e) => (
              <div className="event" key={e.id}>
                {eventLabel(e.reason)}
                <small>
                  {local(e.occurred_at, zone).replace("T", " ")} · {e.source} ·
                  v{e.config_version}
                </small>
              </div>
            ))}
          </>
        )}
      </article>
    );
  }
  return (
    <>
      {alert && (
        <div role="status" className="toast">
          {alert}
        </div>
      )}
      <header>
        <Brand />
        <nav>
          {tabs.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={name}
                className={tab === name ? "on" : ""}
                onClick={() => {
                  if (name === "Syntrix" || name === "Asterix") {
                    const next = name === "Asterix" ? "M1" : "M15";
                    if (next !== periodOf(setup)) select("");
                    changePeriod(next);
                  }
                  go(name);
                  search("");
                }}
              >
                <Icon size={17} />
                {name}
              </button>
            );
          })}
        </nav>
        <div className="tools">
          <span
            className="mr-1 text-sm font-semibold text-[#62ebbf]"
            title="Workspace timezone"
          >
            {zoneLabel}
          </span>
          <span className="badge">{workspaceNames[slug]}</span>
          <button aria-label="Settings" onClick={() => open("Settings")}>
            <Settings2 size={18} />
          </button>
        </div>
      </header>
      <main>
        <div className="row title">
          <div>
            <h1>{tab === "Syntrix" ? "Market overview" : tab}</h1>
            <div className="line">
              <span
                className={
                  online && health?.worker && health.db ? "green" : "red"
                }
              >
                <Radio size={14} />{" "}
                {!online
                  ? "Disconnected"
                  : !health?.db
                    ? "Database unavailable"
                    : !health.worker
                      ? "Feed offline"
                      : "Connected"}
              </span>
              <em>
                {health?.mode === "mock"
                  ? "Mock data"
                  : health?.mode === "mt5"
                    ? "MT5"
                    : "Waiting"}
              </em>
              <small>
                {health && local(health.server_time, zone).slice(11)}{" "}
                {zoneLabel}
              </small>
            </div>
          </div>
        </div>
        {(error || notice) && (
          <p role="alert" onClick={() => tell("")}>
            {notice || "Cannot load workspace. Retrying…"}
          </p>
        )}
        {chartTab ? (
          <div className="switch pair-switch">
            {marketPairs.map((pair) => (
              <button
                key={pair.feed}
                className={pair.symbols.includes(symbol) ? "on" : ""}
                aria-pressed={pair.symbols.includes(symbol)}
                onClick={() => {
                  setFirstFeed(pair.feed);
                  choose(pair.symbols[0]);
                }}
              >
                {pair.symbols.join(" / ")}
              </button>
            ))}
          </div>
        ) : (
          tab === "Journal" && (
            <div className="switch">
              {symbols.map((s) => (
                <button
                  key={s}
                  className={s === symbol ? "on" : ""}
                  onClick={() => choose(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )
        )}
        {tab === "Journal" ? (
          <Journal
            timeframe={timeframe}
            symbol={symbol}
            zone={zone}
            path={path}
          />
        ) : (
          <div className={chartTab ? "layout" : "stack"}>
            {chartTab && (
              <section className={"gridCharts " + (expanded ? "expanded" : "")}>
                {marketPairs.map((pair) => {
                  const selected = pair.symbols.includes(symbol);
                  if (expanded && !selected) return null;
                  return (
                    <section
                      key={pair.feed}
                      className={
                        "pair-group " +
                        (selected ? "selected " : "") +
                        (firstFeed === pair.feed ? "first-pair" : "")
                      }
                      aria-label={pair.symbols.join(" / ")}
                    >
                      <div className="pair-heading">
                        <h2>{pair.symbols.join(" / ")}</h2>
                        <span>{pair.category}</span>
                      </div>
                      <div className="pair-content">
                        {pair.symbols.map((s) => {
                          const i = symbols.indexOf(s);
                          if (expanded && s !== symbol) return null;
                          const q = health?.quotes[s];
                          return (
                            <article
                              key={s}
                              className={
                                "tile " + (s === symbol ? "picked" : "")
                              }
                              onPointerDown={() => choose(s)}
                            >
                              <div className="row instrument">
                                <button
                                  aria-label={"Select " + s}
                                  onClick={() => choose(s)}
                                >
                                  <span className={"coin c" + i}>
                                    {["€", "£", "N", "S"][i]}
                                  </span>
                                  <strong>{s}</strong>
                                  <small>{timeframe}</small>
                                </button>
                                <Button
                                  className="pair-new"
                                  aria-label={"New setup for " + s}
                                  disabled={!data || !online}
                                  onClick={() => {
                                    choose(s);
                                    setBar(
                                      qc
                                        .getQueryData<Candle[]>([
                                          "bars",
                                          s,
                                          timeframe,
                                        ])
                                        ?.findLast((c) => c.closed),
                                    );
                                    open("New");
                                  }}
                                >
                                  <Plus size={15} />
                                  New setup
                                </Button>
                                <button
                                  aria-label={
                                    expanded
                                      ? "Restore charts"
                                      : "Expand " + s + " chart"
                                  }
                                  onClick={() => {
                                    choose(s);
                                    expand(!expanded);
                                  }}
                                >
                                  <ScanLine size={17} />
                                </button>
                              </div>
                              <div className="quote">
                                {q?.bid || "—"}{" "}
                                <small>Ask {q?.ask || "—"}</small>
                                {q?.status !== "FRESH" && <em>{q?.status}</em>}
                              </div>
                              <Suspense
                                fallback={
                                  <div className="plot">Loading chart...</div>
                                }
                              >
                                <Chart
                                  timeframe={timeframe}
                                  key={timeframe}
                                  symbol={s}
                                  zone={zone}
                                  current={
                                    timeframe === "M1"
                                      ? frame?.minute_bars?.[s]
                                      : frame?.bars[s]
                                  }
                                  setup={
                                    setup?.symbol === s &&
                                    periodOf(setup) === timeframe
                                      ? setup
                                      : undefined
                                  }
                                  events={events}
                                  onSelect={(b) => {
                                    choose(s);
                                    setBar(b);
                                    open("New");
                                  }}
                                />
                              </Suspense>
                            </article>
                          );
                        })}
                        <TrendWindow pair={pair} />
                      </div>
                    </section>
                  );
                })}
              </section>
            )}
            <aside className="panel">
              <div className="row">
                <h2>
                  {chartTab
                    ? "Active setups"
                    : tab === "History"
                      ? "Completed setups"
                      : "Monitoring"}
                </h2>
                <span className="badge">{shown.length}</span>
              </div>
              {!chartTab && (
                <>
                  <p>
                    {stats?.total || 0} setups · {stats?.rate ?? "—"}% confirmed
                    · {stats?.resets || 0} resets
                  </p>
                  <details>
                    <summary>Outcomes and timing</summary>
                    <p>
                      Mean time to confirm{" "}
                      {stats?.mean_seconds != null
                        ? Math.round(stats.mean_seconds / 60) + " min"
                        : "Unavailable"}
                    </p>
                    {Object.entries(stats?.outcomes || {}).map(([r, n]) => (
                      <div className="row" key={r}>
                        {eventLabel(r)}
                        <b>{n}</b>
                      </div>
                    ))}
                    <a href={api + "/api/v1" + path + "/monitoring-export"}>
                      Export setups CSV
                    </a>
                  </details>
                  <input
                    placeholder="Date, symbol, direction or state"
                    value={filter}
                    onChange={(e) => search(e.target.value)}
                  />
                </>
              )}
              {tab !== "Setups" && !shown.length && (
                <div className="empty">
                  <Layers3 size={30} />
                  <h3>{data ? "No matching setups" : "Loading workspace…"}</h3>
                  <p>
                    Tap a completed {timeframe} candle or select New setup to
                    begin.
                  </p>
                </div>
              )}
              {tab === "Setups" ? (
                <div className="setup-columns">
                  {(["M15", "M1"] as const).map((period) => {
                    const rows = shown.filter((x) => periodOf(x) === period);
                    const name = period === "M15" ? "Syntrix" : "Asterix";
                    return (
                      <section
                        key={period}
                        aria-label={name + " setups"}
                        className="setup-section"
                      >
                        <div className="row">
                          <h2>
                            {name} <small>{period}</small>
                          </h2>
                          <span className="badge">{rows.length}</span>
                        </div>
                        {rows.length ? (
                          rows.map(renderSetup)
                        ) : (
                          <p>
                            {data ? "No matching setups" : "Loading setups..."}
                          </p>
                        )}
                      </section>
                    );
                  })}
                </div>
              ) : (
                shown.map(renderSetup)
              )}
            </aside>
          </div>
        )}
        <footer>
          Monitoring only · {chartTab ? timeframe : "M1 / M15"} · Charts by{" "}
          <a href="https://www.tradingview.com/">TradingView</a>
        </footer>
      </main>
      {["New", "Edit"].includes(modal) && (
        <Editor
          timeframe={modal === "Edit" ? periodOf(setup) : timeframe}
          path={path}
          symbol={symbol}
          zone={zone}
          close={close}
          setup={modal === "Edit" ? setup : undefined}
          bar={
            bar || (modal === "Edit" ? setup?.checkpoint.reference : undefined)
          }
          onStarted={(id) => {
            select(id);
            go(timeframe === "M1" ? "Asterix" : "Syntrix");
            search("");
          }}
          spread={data?.preferences.default_spread}
        />
      )}
      {((owner && modal === "Risk preview") ||
        ["Record manual entry", "Add to journal"].includes(modal)) && (
        <TradeForm
          timeframe={periodOf(setup)}
          kind={modal}
          onSaved={() => {
            if (modal === "Add to journal") {
              go("Journal");
              search("");
            }
          }}
          path={path}
          setup={setup}
          symbol={symbol}
          zone={zone}
          close={close}
        />
      )}
      {modal === "Settings" && (
        <Sheet name="Workspace settings" close={close}>
          <Form
            label="Save preferences"
            action={async (v) => {
              const preferences = await savePreferences(path, v);
              qc.setQueryData<Snapshot>(
                [slug, "snapshot"],
                (current) => current && { ...current, preferences },
              );
              close();
            }}
          >
            <TimezoneButtons key={zone} zone={zone} />
            <label>
              Default spread · price
              <input
                type="number"
                min="0"
                step="any"
                name="default_spread"
                defaultValue={data?.preferences.default_spread || "0"}
              />
            </label>
            <p>
              Workspace URLs provide no identity verification. Anyone with
              access can change records.
            </p>
          </Form>
        </Sheet>
      )}
    </>
  );
}
export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <main className="home">
            <Brand />
            <h1>Select a workspace</h1>
            <p>Monitoring only · Shared URLs have no login protection.</p>
            {slugs.map((s) => (
              <Link key={s} to={"/" + workspaceNames[s].toLowerCase()}>
                {workspaceNames[s]}
                <ChevronRight />
              </Link>
            ))}
          </main>
        }
      />
      {slugs
        .filter((s) => s !== "owner")
        .map((s) => (
          <Route
            key={workspaceNames[s]}
            path={"/" + workspaceNames[s].toLowerCase()}
            element={<Desk key={s} slug={s} />}
          />
        ))}
      {slugs.map((s) => (
        <Route key={s} path={"/" + s} element={<Desk key={s} slug={s} />} />
      ))}
      <Route
        path="*"
        element={
          <main>
            Unknown workspace · <Link to="/">Go home</Link>
          </main>
        }
      />
    </Routes>
  );
}
