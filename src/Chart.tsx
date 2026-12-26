import { useEffect, useRef, useImperativeHandle } from "react";
import {
  createChart,
  CandlestickSeries,
  ColorType,
  LineStyle,
  createSeriesMarkers,
  type UTCTimestamp,
  type IPrimitivePaneRenderer,
  type ISeriesPrimitive,
  type Time,
} from "lightweight-charts";
import { useQuery } from "@tanstack/react-query";
import {
  barQuery,
  type Timeframe,
  local,
  type Setup,
  type Candle,
  type EventRow,
} from "./api";
const price = (b: Candle) => ({
  time: b.time as UTCTimestamp,
  open: +b.open,
  high: +b.high,
  low: +b.low,
  close: +b.close,
});
export default function Chart({
  symbol,
  timeframe,
  current,
  onSelect,
  preview,
  setup,
  events,
  zone,
  capture,
  focusTime,
  onReady,
}: {
  symbol: string;
  timeframe: Timeframe;
  current?: Candle;
  onSelect?: (b: Candle) => void;
  preview?: { sl: string; cl: string; time: number };
  setup?: Setup;
  events?: EventRow[];
  zone: string;
  capture?: React.MutableRefObject<(() => HTMLCanvasElement) | null>;
  focusTime?: number;
  onReady?: (ready: boolean) => void;
}) {
  const sl = Number(preview?.sl ?? setup?.effective_sl);
  const cl = Number(preview?.cl ?? setup?.cl);
  const anchor = preview?.time ?? setup?.checkpoint.reference.time;
  const el = useRef<HTMLDivElement>(null);
  const cb = useRef(onSelect);
  useEffect(() => {
    cb.current = onSelect;
  });
  const { data, error, refetch } = useQuery({
    ...barQuery(symbol, timeframe),
    refetchInterval: 60000,
  });
  const series = useRef<ReturnType<typeof make>>(null);
  useImperativeHandle(
    capture,
    () => () => {
      if (!series.current)
        throw Error(
          "Wait for the chart to load or choose your own screenshot.",
        );
      return series.current.chart.takeScreenshot();
    },
    [],
  );
  function make(node: HTMLDivElement) {
    const fmt = (t: Time) => local(Number(t), zone).slice(11);
    const compact = node.clientWidth > 0 && node.clientWidth < 225;
    const chart = createChart(node, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: "#475569",
        fontSize: 10,
      },
      grid: {
        vertLines: { color: "#edf1f5" },
        horzLines: { color: "#e5eaf0" },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderVisible: false,
        rightOffset: compact ? 1 : 4,
        barSpacing: compact ? 4 : 7,
        tickMarkFormatter: fmt,
      },
      localization: {
        timeFormatter: (t: Time) => local(Number(t), zone).replace("T", " "),
      },
      rightPriceScale: { borderVisible: false, visible: !compact },
      handleScroll: { vertTouchDrag: false },
    });
    const digits = symbol.endsWith("USD") ? 5 : 1;
    const s = chart.addSeries(CandlestickSeries, {
      upColor: "#16c653",
      downColor: "#f33737",
      wickUpColor: "#16c653",
      wickDownColor: "#f33737",
      borderVisible: false,
      priceFormat: { type: "price", precision: digits, minMove: 10 ** -digits },
    });
    return { chart, s };
  }
  useEffect(() => {
    if (!data || !el.current) return;
    const { chart, s } = (series.current = make(el.current));
    s.setData(data.map(price));
    const paint = requestAnimationFrame(() => onReady?.(true));

    chart.subscribeClick((p) => {
      const bar = data.find((b) => b.time === Number(p.time));
      if (bar?.closed) cb.current?.(bar);
    });
    if (setup) {
      for (const [title, value, color] of [
        ["TP", setup.effective_tp, "#16c653"],
      ])
        if (value)
          s.createPriceLine({
            price: +value,
            color,
            title,
            lineStyle: LineStyle.Dashed,
          });
      const ref = setup.checkpoint.reference;
      createSeriesMarkers(s, [
        {
          time: ref.time as UTCTimestamp,
          position: "belowBar" as const,
          color: "#225cc7",
          shape: "circle" as const,
          text: "Ref",
        },
        ...(events || [])
          .filter(
            (e) =>
              e.config_version === setup.config_version &&
              ["LEVELS_RESET", "CONFIRMED"].includes(e.reason),
          )
          .reverse()
          .map((e) => ({
            time: (Date.parse(e.occurred_at) / 1000 -
              (timeframe === "M1" ? 60 : 900)) as UTCTimestamp,
            position: "aboveBar" as const,
            color: "#995400",
            shape: "arrowDown" as const,
            text: e.reason === "CONFIRMED" ? "Confirmed" : "Reset",
          })),
      ]);
    }
    return () => {
      cancelAnimationFrame(paint);
      onReady?.(false);
      chart.remove();
      series.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, setup, events, symbol, zone, timeframe, capture, onReady]);
  // Reserve space to the right of the selected bar even for the latest close.
  useEffect(() => {
    const pair = series.current;
    const t = anchor ?? focusTime;
    if (!pair || !data || !t) return;
    const index = data.findIndex((b) => b.time === t);
    if (index < 0) return;
    const scale = pair.chart.timeScale();
    const focus = () => {
      const count = Math.max(12, Math.floor(scale.width() / 7));
      if (scale.width() > 0)
        scale.setVisibleLogicalRange({
          from: index - count * 0.54,
          to: index + count * 0.46,
        });
    };
    focus();
    scale.subscribeSizeChange(focus);
    return () => {
      if (series.current === pair) scale.unsubscribeSizeChange(focus);
    };
  }, [anchor, focusTime, data, setup, events, symbol, zone, capture]);
  useEffect(() => {
    const pair = series.current;
    if (!pair || !anchor || !data?.some((b) => b.time === anchor)) return;
    const { chart, s } = pair;
    const levels = [
      { value: sl, color: "#ff3939" },
      { value: cl, color: "#2784ff" },
    ].filter((l) => Number.isFinite(l.value) && l.value > 0);
    if (!levels.length) return;
    const renderer: IPrimitivePaneRenderer = {
      draw(target) {
        target.useMediaCoordinateSpace(
          ({ context: ctx, mediaSize: { width } }) => {
            const length = Math.min(180, width * 0.4);
            const start = chart
              .timeScale()
              .timeToCoordinate(anchor as UTCTimestamp);
            if (start === null) return;
            ctx.save();
            for (const { value, color } of levels) {
              const y = s.priceToCoordinate(value);
              if (y === null) continue;
              ctx.fillStyle = color;
              ctx.fillRect(start, Math.round(y) - 1, length, 2);
            }
            ctx.restore();
          },
        );
      },
    };
    const values = levels.map((l) => l.value);
    const overlay: ISeriesPrimitive = {
      paneViews: () => [{ zOrder: () => "top", renderer: () => renderer }],
      autoscaleInfo: () => ({
        priceRange: {
          minValue: Math.min(...values),
          maxValue: Math.max(...values),
        },
      }),
    };
    s.attachPrimitive(overlay);
    return () => {
      if (series.current === pair) s.detachPrimitive(overlay);
    };
  }, [anchor, sl, cl, data, setup, events, symbol, zone]);
  useEffect(() => {
    if (current && data?.length) {
      if (current.time > data[data.length - 1].time) {
        void refetch();
      } else if (current.time === data[data.length - 1].time)
        series.current?.s.update(price(current));
    }
  }, [current, data, refetch]);
  return (
    <div
      className="plot"
      aria-label={anchor ? "SL " + sl + " CL " + cl : symbol + " " + timeframe}
      ref={el}
    >
      {error ? "History unavailable" : !data ? "Loading candles…" : null}
    </div>
  );
}
