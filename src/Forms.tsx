import { DeleteRecord } from "./DeleteRecord";
import {
  lazy,
  Suspense,
  useState,
  useRef,
  type ReactNode,
  type FormEvent,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Button } from "./components/ui/button";
import {
  barQuery,
  type Timeframe,
  api,
  instant,
  local,
  request,
  type Candle,
  type Setup,
} from "./api";
const PreviewChart = lazy(() => import("./Chart"));
export function Sheet({
  name,
  close,
  children,
}: {
  name: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <div className="shade">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={name}
        className="sheet"
      >
        <div className="row">
          <h2>{name}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function Form({
  children,
  action,
  label,
  disabled = false,
}: {
  children: ReactNode;
  action: (v: Record<string, string>, key: string) => Promise<void>;
  label: string;
  disabled?: boolean;
}) {
  const [error, fail] = useState(""),
    [busy, set] = useState(false);
  const key = useRef(crypto.randomUUID());
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    set(true);
    fail("");
    try {
      await action(
        Object.fromEntries(new FormData(e.currentTarget)) as Record<
          string,
          string
        >,
        key.current,
      );
      key.current = crypto.randomUUID();
    } catch (err) {
      fail(String(err));
    } finally {
      set(false);
    }
  }
  return (
    <form onSubmit={send}>
      {children}
      {error && <p role="alert">{error}</p>}
      <Button disabled={busy || disabled}>{busy ? "Saving…" : label}</Button>
    </form>
  );
}
function field(
  name: string,
  title: string,
  value?: string,
  required = false,
  type = "number",
) {
  return (
    <label key={name}>
      {title}
      <input
        name={name}
        defaultValue={value ?? ""}
        type={type}
        required={required}
        step={type === "number" ? "any" : undefined}
        inputMode={type === "number" ? "decimal" : undefined}
      />
    </label>
  );
}
function choice(name: string, title: string, values: string[], value?: string) {
  return (
    <label>
      {title}
      <select name={name} defaultValue={value}>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
type Props = {
  timeframe: Timeframe;
  path: string;
  symbol: string;
  setup?: Setup;
  zone: string;
  close: () => void;
};
export function Editor({
  timeframe,
  path,
  symbol,
  setup,
  zone,
  close,
  bar,
  spread,
  onStarted,
}: Props & { onStarted: (id: string) => void; bar?: Candle; spread?: string }) {
  const [expiryDay, setExpiryDay] = useState(() =>
    local(setup?.expires_at || Date.now() / 1000, zone).slice(0, 10),
  );
  const [expiryTime, setExpiryTime] = useState(() =>
    setup?.expires_at ? local(setup.expires_at, zone).slice(11) : "",
  );
  const [ref, set] = useState(bar ? local(bar.time, zone) : "");
  const [side, direction] = useState(setup?.direction || "BUY");
  const { data } = useQuery({
    ...barQuery(symbol, timeframe),
  });
  const b =
    setup?.checkpoint.reference ||
    data?.find((x) => x.closed && local(x.time, zone) === ref);
  const c = setup?.config || {};
  const draft = useRef("");
  return (
    <Sheet
      name={
        (setup ? "Edit setup" : "New setup") + " · " + symbol + " " + timeframe
      }
      close={close}
    >
      <Form
        label={setup ? "Save & replay" : "Start monitoring"}
        action={async (v, key) => {
          if (!b) throw Error("Select a completed " + timeframe + " candle");
          const settings = {
            ...Object.fromEntries(
              Object.entries(v).map(([k, x]) => [k, x || null]),
            ),
            spread: v.spread || "0",
            expires_at: expiryTime
              ? instant(expiryDay + "T" + expiryTime, zone)
              : null,
          };
          if (setup)
            await request(path + "/setups/" + setup.id + "/settings", "PATCH", {
              ...settings,
              revision: setup.revision,
            });
          else {
            if (!draft.current)
              draft.current = (
                await request<Setup>(
                  path + "/setups",
                  "POST",
                  {
                    ...settings,
                    timeframe,
                    symbol,
                    direction: side,
                    reference_open_at: new Date(b.time * 1000).toISOString(),
                  },
                  key,
                )
              ).id;
            await request(
              path + "/setups/" + draft.current + "/start",
              "POST",
              undefined,
              key,
            );
            onStarted(draft.current);
          }
          close();
        }}
      >
        <div className="pair">
          {["BUY", "SELL"].map((s) => (
            <button
              type="button"
              disabled={!!setup}
              className={s === side ? s : "inactive"}
              key={s}
              onClick={() => direction(s)}
            >
              {s} setup
            </button>
          ))}
        </div>
        <label>
          Reference open · {zone}
          <input
            aria-label="Reference open"
            disabled={!!setup}
            type="datetime-local"
            value={ref}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {!setup && (
          <button
            type="button"
            className="link"
            onClick={() => {
              const last = data?.findLast((x) => x.closed);
              if (last) set(local(last.time, zone));
            }}
          >
            Use latest completed candle
          </button>
        )}
        {b ? (
          <div className="note">
            {timeframe} · {local(b.time, zone).slice(11)} –{" "}
            {local(b.time + (timeframe === "M1" ? 60 : 900), zone).slice(11)}
            <br />O {b.open} · H {b.high} · L {b.low} · C {b.close}
          </div>
        ) : (
          <p>Choose an exact completed {timeframe} opening time.</p>
        )}
        <LevelInputs
          timeframe={timeframe}
          key={ref + side}
          symbol={symbol}
          zone={zone}
          bar={b}
          initialSL={
            c.manual_sl || (b ? (side === "BUY" ? b.low : b.high) : "")
          }
          initialCL={
            c.manual_cl || (b ? (side === "BUY" ? b.high : b.low) : "")
          }
        />
        <div className="pair">
          {field("tp", "Target", c.tp)}
          {field("spread", "Spread · price", c.spread || spread || "0")}
        </div>
        <div className="pair expiry-fields">
          <label>
            Expiry date
            <input
              type="date"
              value={expiryDay}
              required={!!expiryTime}
              onChange={(e) => setExpiryDay(e.target.value)}
            />
          </label>
          <label>
            Expiry time
            <input
              type="time"
              value={expiryTime}
              onChange={(e) => setExpiryTime(e.target.value)}
            />
          </label>
        </div>
        <div className="row expiry-help">
          <small>
            {zone} /{" "}
            {expiryTime ? "Expiry set" : "No expiry until you enter a time"}
          </small>
          {expiryTime && (
            <button
              type="button"
              className="link"
              onClick={() => setExpiryTime("")}
            >
              Clear expiry
            </button>
          )}
        </div>
        <details>
          <summary>Price basis & overrides</summary>
          {choice(
            "price_basis",
            "Touches · EXIT uses buy bid / sell ask",
            ["CHART", "EXIT"],
            c.price_basis,
          )}
          <div className="pair">
            {field("effective_sl", "Adjusted SL", c.effective_sl)}
            {field("effective_tp", "Adjusted TP", c.effective_tp)}
          </div>
          <p>Manual SL offset follows resets. Overrides skip spread.</p>
        </details>
        <p>
          {side === "BUY" ? "Subtract" : "Add"} spread on SL and TP. Changing
          settings replays history. No order is placed.
        </p>
      </Form>
    </Sheet>
  );
}
type Trade = {
  id: string;
  symbol: string;
  direction: string;
  status: string;
  price: string;
  volume: string;
  net: string;
  entry_at: string;
  revision: number;
  data: Record<string, string>;
};
export function TradeForm({
  timeframe,
  path,
  setup,
  symbol,
  zone,
  close,
  kind,
  trade,
  onSaved,
}: Props & { onSaved?: () => void; kind: string; trade?: Trade }) {
  const [result, show] = useState<Record<string, string>>();
  const [openedAt] = useState(() => local(Date.now() / 1000, zone));
  const capture = useRef<(() => HTMLCanvasElement) | null>(null);
  const [attachment, attach] = useState("");
  const [imageError, report] = useState("");
  const [ready, setReady] = useState(false);
  const [automatic, auto] = useState(!trade);
  const risk = kind === "Risk preview";
  const correcting = kind === "Correct record";
  return (
    <Sheet name={kind + " · " + symbol} close={close}>
      <Form
        disabled={!risk && ((automatic && !ready) || !!imageError)}
        label={risk ? "Calculate estimate" : kind}
        action={async (v, key) => {
          const values = Object.fromEntries(
            Object.entries(v).filter(([, x]) => x !== ""),
          );
          if (risk) {
            show(
              await request(path + "/risk-preview", "POST", {
                ...values,
                symbol,
              }),
            );
            return;
          }
          if (imageError) throw Error(imageError);
          if (attachment) values.screenshot = attachment;
          else if (automatic) {
            if (!capture.current)
              throw Error("Wait for the chart or disable automatic capture.");
            values.screenshot = jpeg(capture.current());
          }
          if (trade)
            await request(path + "/journal/" + trade.id, "PATCH", {
              ...values,
              exit_at: v.exit_at ? instant(v.exit_at, zone) : undefined,
              revision: trade.revision,
            });
          else
            await request(
              path + "/journal",
              "POST",
              {
                ...values,
                symbol,
                timeframe,
                setup_id: setup?.id,
                entry_at: instant(v.entry_at, zone),
              },
              key,
            );
          close();
          onSaved?.();
        }}
      >
        {kind === "Add to journal" && (
          <div className="note">
            This setup has ended. Confirm your actual trade details. The entry
            will be marked unverified and the setup will stay closed.
          </div>
        )}
        {trade && correcting ? (
          <div className="pair">
            {field("price", "Entry price", trade.price, true)}
            {field("volume", "Volume", trade.volume, true)}
            {field("sl", "SL", trade.data.sl)}
            {field("tp", "TP", trade.data.tp)}
            {field("risk", "Planned risk", trade.data.risk)}
          </div>
        ) : trade ? (
          <>
            <p>
              Recorded {trade.direction} · {trade.volume} @ {trade.price}
            </p>
            {field(
              "exit_at",
              "Exit · " + zone,
              openedAt,
              true,
              "datetime-local",
            )}
            <div className="pair">
              {field("exit_price", "Exit price", undefined, true)}
              {field("net", "Actual net P&L", undefined, true)}
              {field("commission", "Commission")}
              {field("swap", "Swap")}
            </div>
            {choice("reason", "Exit reason", ["MANUAL", "SL", "TP", "OTHER"])}
          </>
        ) : (
          <>
            {choice(
              "direction",
              "Direction",
              ["BUY", "SELL"],
              setup?.direction,
            )}
            {risk ? (
              <>
                {choice("mode", "Risk basis", ["FIXED", "BALANCE", "EQUITY"])}
                {field("amount", "Cash or percentage", undefined, true)}
                {field("capital", "Manual balance or equity")}
                {field("entry", "Entry · blank uses quote", setup?.cl)}
              </>
            ) : (
              <>
                {field(
                  "entry_at",
                  "Actual entry · " + zone,
                  openedAt,
                  true,
                  "datetime-local",
                )}
                <div className="pair">
                  {field("price", "Entry price", undefined, true)}
                  {field("volume", "Lots", undefined, true)}
                  {field("currency", "Currency", "USD", true, "text")}
                  {field("risk", "Intended risk")}
                </div>
              </>
            )}
            <div className="pair">
              {field("sl", "Effective SL", setup?.effective_sl, risk)}
              {field("tp", "Effective TP", setup?.effective_tp)}
            </div>
          </>
        )}
        {risk ? (
          <>
            <p>
              Estimate only. Fees, gaps and slippage can change losses. Mock
              contracts use illustrative values.
            </p>
            {result && (
              <div className="note">
                {Object.entries(result).map(([k, v]) => (
                  <div className="row" key={k}>
                    {k}
                    <b>{v ?? "—"}</b>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            {field("notes", "Notes", trade?.data.notes, false, "text")}
            <fieldset className="capture">
              <legend>Trade screenshot</legend>
              <label className="capture-toggle">
                <input
                  type="checkbox"
                  checked={automatic}
                  onChange={(e) => {
                    auto(e.target.checked);
                    attach("");
                    report("");
                  }}
                />
                Capture {timeframe} chart on save
              </label>
              {automatic && (
                <>
                  <small>
                    {symbol} / {zone} /{" "}
                    {setup ? "Setup reference" : "Current chart"}
                  </small>
                  <Suspense fallback={<p>Loading chart...</p>}>
                    <PreviewChart
                      timeframe={timeframe}
                      symbol={symbol}
                      zone={zone}
                      setup={setup}
                      capture={capture}
                      onReady={setReady}
                    />
                  </Suspense>
                  <p>Pan or zoom to frame the trade before saving.</p>
                </>
              )}
              {attachment && <img src={attachment} alt="Selected screenshot" />}
              <label>
                Use your own screenshot
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    e.target.value = "";
                    auto(false);
                    attach("");
                    report("Processing image...");
                    try {
                      if (
                        file.size > 10000000 ||
                        !["image/jpeg", "image/png", "image/webp"].includes(
                          file.type,
                        )
                      )
                        throw Error();
                      const bitmap = await createImageBitmap(file);
                      try {
                        attach(jpeg(bitmap));
                        report("");
                      } finally {
                        bitmap.close();
                      }
                    } catch {
                      report("Choose a PNG, JPEG or WebP under 10 MB.");
                    }
                  }}
                />
              </label>
              {(attachment || imageError) && (
                <button
                  type="button"
                  onClick={() => {
                    attach("");
                    report("");
                  }}
                >
                  Clear attachment
                </button>
              )}
              {imageError && <p role="alert">{imageError}</p>}
              <small>
                Anyone with the workspace link can see this image. Crop out
                account details.
              </small>
            </fieldset>
            <p>Record an external trade only. Verify all actual values.</p>
          </>
        )}
      </Form>
    </Sheet>
  );
}
export function Journal({
  timeframe,
  path,
  zone,
  symbol,
}: {
  timeframe: Timeframe;
  path: string;
  zone: string;
  symbol: string;
}) {
  const qc = useQueryClient();
  const slug = path.split("/").at(-1)!;
  const [selected, edit] = useState<Trade>(),
    [adding, add] = useState(false),
    [correcting, correct] = useState(false),
    [filter, search] = useState("");
  const { data, error } = useQuery({
    queryKey: [slug, "journal"],
    queryFn: () => request<Trade[]>(path + "/journal"),
  });
  const stats = useQuery({
    queryKey: [slug, "performance"],
    queryFn: () =>
      request<Record<string, Record<string, string>>>(
        path + "/journal/analytics",
      ),
  });
  function close() {
    add(false);
    correct(false);
    edit(undefined);
    qc.invalidateQueries({ queryKey: [slug] });
  }
  return (
    <section className="panel">
      <div className="row">
        <h2>Manual journal</h2>
        <a href={api + "/api/v1" + path + "/journal/export"}>Export CSV</a>
      </div>
      {Object.entries(stats.data || {}).map(([k, v]) => (
        <div className="note" key={k}>
          {k} · Net {Number(v.net)} · {v.closed} closed · {v.win_rate}% wins ·
          Profit factor {v.profit_factor || "—"} · R {v.realized_r || "—"}
        </div>
      ))}
      <Button onClick={() => add(true)}>Record manual entry · {symbol}</Button>
      {error && <p role="alert">{error.message}</p>}
      {!data?.length && <p>No recorded trades yet.</p>}
      <input
        aria-label="Filter journal"
        placeholder="Date, symbol, direction or status"
        value={filter}
        onChange={(e) => search(e.target.value)}
      />
      {data
        ?.filter((t) =>
          [
            t.symbol,
            t.data.timeframe || "M15",
            t.direction,
            t.status,
            local(t.entry_at, zone),
          ]
            .join(" ")
            .toLowerCase()
            .includes(filter.toLowerCase()),
        )
        .map((t) => (
          <article key={t.id}>
            <b>
              {t.symbol} {t.data.timeframe || "M15"} · {t.direction} ·{" "}
              {t.status}
            </b>
            <p>
              {local(t.entry_at, zone).replace("T", " ")} · {t.volume} @{" "}
              {t.price} · {t.data.verification}
            </p>
            {t.net && (
              <strong>
                {t.net} {t.data.currency}
              </strong>
            )}
            <p>{t.data.notes}</p>
            {t.data.has_screenshot && <TradeImage path={path} trade={t} />}
            {t.status !== "VOID" && (
              <button
                onClick={() => {
                  correct(true);
                  edit(t);
                }}
              >
                Correct record
              </button>
            )}
            {t.status === "CLOSED" && (
              <button onClick={() => edit(t)}>Correct exit</button>
            )}
            {t.status === "OPEN" && (
              <Button variant="outline" onClick={() => edit(t)}>
                Record exit
              </Button>
            )}
            {t.status !== "VOID" && (
              <button
                onClick={async () => {
                  if (confirm("Void this journal record?")) {
                    await request(path + "/journal/" + t.id, "PATCH", {
                      revision: t.revision,
                      void: true,
                    });
                    close();
                  }
                }}
              >
                Void
              </button>
            )}
            <DeleteRecord
              path={path + "/journal/" + t.id}
              label="Delete journal entry"
              message={`Delete the ${t.symbol} ${t.direction} journal entry and hide its screenshot? The setup will stay. This cannot be undone in the app.`}
              onDeleted={close}
            />
          </article>
        ))}
      {(selected || adding) && (
        <TradeForm
          timeframe={
            selected
              ? selected.data.timeframe === "M1"
                ? "M1"
                : "M15"
              : timeframe
          }
          kind={
            correcting
              ? "Correct record"
              : selected
                ? "Record exit"
                : "Record manual entry"
          }
          trade={selected}
          symbol={selected?.symbol || symbol}
          path={path}
          zone={zone}
          close={close}
        />
      )}
    </section>
  );
}

function LevelInputs({
  timeframe,
  symbol,
  zone,
  bar,
  initialSL,
  initialCL,
}: {
  symbol: string;
  zone: string;
  bar?: Candle;
  timeframe: Timeframe;
  initialSL: string;
  initialCL: string;
}) {
  const [sl, setSL] = useState(initialSL);
  const [cl, setCL] = useState(initialCL);
  return (
    <>
      <div className="pair">
        <label>
          Raw SL
          <input
            name="manual_sl"
            inputMode="decimal"
            type="number"
            step="any"
            value={sl}
            onChange={(e) => setSL(e.target.value)}
          />
        </label>
        <label>
          Confirmation line
          <input
            name="manual_cl"
            inputMode="decimal"
            type="number"
            step="any"
            value={cl}
            onChange={(e) => setCL(e.target.value)}
          />
        </label>
      </div>
      {bar && (
        <div className="level-preview">
          <small>Raw levels before spread or overrides</small>
          <Suspense fallback={null}>
            <PreviewChart
              timeframe={timeframe}
              symbol={symbol}
              zone={zone}
              preview={{ sl, cl, time: bar.time }}
            />
          </Suspense>
        </div>
      )}
    </>
  );
}

function jpeg(source: HTMLCanvasElement | ImageBitmap) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1440 / Math.max(source.width, source.height));
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.94, 0.82, 0.68, 0.5]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length < 1400000) return url;
  }
  throw Error("Screenshot too large");
}

function TradeImage({ path, trade }: { path: string; trade: Trade }) {
  const [open, show] = useState(false);
  const { data, error } = useQuery({
    queryKey: ["image", path, trade.id, trade.revision],
    queryFn: async () => {
      const res = await fetch(
        api + "/api/v1" + path + "/journal/" + trade.id + "/screenshot",
        { headers: { "ngrok-skip-browser-warning": "1" } },
      );
      if (!res.ok) throw Error("Image unavailable");
      const blob = await res.blob();
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    },
  });
  if (!data)
    return <p>{error ? "Screenshot unavailable" : "Loading screenshot..."}</p>;
  return (
    <div className="trade-image">
      <button aria-label="View trade screenshot" onClick={() => show(true)}>
        <img src={data} alt={trade.symbol + " trade screenshot"} />
      </button>
      {open && (
        <Sheet
          name={trade.symbol + " / " + trade.direction}
          close={() => show(false)}
        >
          <img src={data} alt="Trade screenshot enlarged" />
          <a href={data} download={trade.symbol + "-" + trade.id + ".jpg"}>
            Download screenshot
          </a>
        </Sheet>
      )}
    </div>
  );
}
