import { useState } from "react";
import { Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";

import { color } from "@/design/tokens";

export interface Point {
  label: string;
  value: number | null;
}

const PAD = { top: 14, right: 10, bottom: 22, left: 34 };

function useWidth(initial = 320) {
  const [width, setWidth] = useState(initial);
  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== width) setWidth(w);
  };
  return { width, onLayout };
}

function niceRange(values: number[], floorZero: boolean): [number, number] {
  if (!values.length) return [0, 1];
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (floorZero) min = 0;
  if (min === max) {
    min = floorZero ? 0 : min - 1;
    max = max + 1;
  }
  const pad = (max - min) * 0.12;
  return [floorZero ? 0 : Math.max(0, min - pad), max + pad];
}

function fmtTick(n: number): string {
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 100) return String(Math.round(n));
  return n.toFixed(n < 10 ? 1 : 0);
}

function labelStep(count: number): number {
  if (count <= 7) return 1;
  if (count <= 14) return 2;
  return Math.ceil(count / 6);
}

export function LineChart({
  data,
  stroke = color.accent.pulse,
  height = 160,
  floorZero = false,
  band,
  id,
}: {
  data: Point[];
  stroke?: string;
  height?: number;
  floorZero?: boolean;
  /** Optional shaded reference band, e.g. a healthy range. */
  band?: [number, number];
  id: string;
}) {
  const { width, onLayout } = useWidth();
  const values = data.map((d) => d.value).filter((v): v is number => v != null);
  const [min, max] = niceRange(band ? [...values, ...band] : values, floorZero);
  const w = width - PAD.left - PAD.right;
  const h = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length <= 1 ? w / 2 : (i / (data.length - 1)) * w);
  const y = (v: number) => PAD.top + h - ((v - min) / (max - min)) * h;

  const segments: string[] = [];
  let current = "";
  data.forEach((d, i) => {
    if (d.value == null) {
      if (current) segments.push(current);
      current = "";
      return;
    }
    current += `${current ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)} `;
  });
  if (current) segments.push(current);

  const present = data.map((d, i) => ({ ...d, i })).filter((d) => d.value != null) as (Point & { i: number; value: number })[];
  const area =
    present.length > 1
      ? `M${x(present[0].i)},${PAD.top + h} ` +
        present.map((p) => `L${x(p.i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ") +
        ` L${x(present[present.length - 1].i)},${PAD.top + h} Z`
      : "";
  const ticks = values.length ? [min, (min + max) / 2, max] : [];
  const step = labelStep(data.length);
  const last = present[present.length - 1];

  return (
    <View onLayout={onLayout} style={{ width: "100%" }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={stroke} stopOpacity={0.35} />
            <Stop offset="1" stopColor={stroke} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {band ? (
          <Rect
            x={PAD.left}
            y={y(band[1])}
            width={w}
            height={Math.max(0, y(band[0]) - y(band[1]))}
            fill={color.status.ok}
            opacity={0.08}
          />
        ) : null}
        {ticks.map((t, i) => (
          <Line key={i} x1={PAD.left} x2={PAD.left + w} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
        ))}
        {ticks.map((t, i) => (
          <SvgText key={`t${i}`} x={PAD.left - 6} y={y(t) + 3} fontSize={9} fill={color.text.muted} textAnchor="end">
            {fmtTick(t)}
          </SvgText>
        ))}
        {area ? <Path d={area} fill={`url(#fill-${id})`} /> : null}
        {segments.map((d, i) => (
          <Path key={i} d={d} stroke={stroke} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {present.map((p) => (
          <Circle key={p.i} cx={x(p.i)} cy={y(p.value)} r={p === last ? 4.5 : 2.5} fill={p === last ? stroke : color.bg.surface} stroke={stroke} strokeWidth={1.5} />
        ))}
        {data.map((d, i) =>
          i % step === 0 || i === data.length - 1 ? (
            <SvgText key={`l${i}`} x={x(i)} y={height - 6} fontSize={9} fill={color.text.muted} textAnchor="middle">
              {d.label}
            </SvgText>
          ) : null,
        )}
      </Svg>
      {!values.length ? <EmptyOverlay height={height} /> : null}
    </View>
  );
}

export function BarChart({
  data,
  fill = color.accent.glow,
  height = 160,
  goal,
  id,
}: {
  data: Point[];
  fill?: string;
  height?: number;
  goal?: number;
  id: string;
}) {
  const { width, onLayout } = useWidth();
  const values = data.map((d) => d.value).filter((v): v is number => v != null);
  const [, max] = niceRange(goal ? [...values, goal] : values, true);
  const w = width - PAD.left - PAD.right;
  const h = height - PAD.top - PAD.bottom;
  const slot = w / Math.max(1, data.length);
  const barW = Math.max(3, Math.min(22, slot * 0.62));
  const y = (v: number) => PAD.top + h - (v / max) * h;
  const step = labelStep(data.length);
  const ticks = values.length ? [0, max / 2, max] : [];

  return (
    <View onLayout={onLayout} style={{ width: "100%" }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`bar-${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={fill} stopOpacity={1} />
            <Stop offset="1" stopColor={fill} stopOpacity={0.35} />
          </LinearGradient>
        </Defs>
        {ticks.map((t, i) => (
          <Line key={i} x1={PAD.left} x2={PAD.left + w} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
        ))}
        {ticks.map((t, i) => (
          <SvgText key={`t${i}`} x={PAD.left - 6} y={y(t) + 3} fontSize={9} fill={color.text.muted} textAnchor="end">
            {fmtTick(t)}
          </SvgText>
        ))}
        {data.map((d, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          if (d.value == null || d.value <= 0) {
            return <Rect key={i} x={cx - barW / 2} y={PAD.top + h - 2} width={barW} height={2} rx={1} fill="rgba(255,255,255,0.08)" />;
          }
          const top = y(d.value);
          const met = goal != null && d.value >= goal;
          return (
            <Rect
              key={i}
              x={cx - barW / 2}
              y={top}
              width={barW}
              height={PAD.top + h - top}
              rx={Math.min(6, barW / 2)}
              fill={met ? color.status.ok : `url(#bar-${id})`}
            />
          );
        })}
        {goal != null ? (
          <>
            <Line x1={PAD.left} x2={PAD.left + w} y1={y(goal)} y2={y(goal)} stroke={color.status.ok} strokeWidth={1} strokeDasharray="5 4" opacity={0.7} />
            <SvgText x={PAD.left + w} y={y(goal) - 4} fontSize={9} fill={color.status.ok} textAnchor="end">
              goal {fmtTick(goal)}
            </SvgText>
          </>
        ) : null}
        {data.map((d, i) =>
          i % step === 0 || i === data.length - 1 ? (
            <SvgText key={`l${i}`} x={PAD.left + slot * i + slot / 2} y={height - 6} fontSize={9} fill={color.text.muted} textAnchor="middle">
              {d.label}
            </SvgText>
          ) : null,
        )}
      </Svg>
      {!values.length ? <EmptyOverlay height={height} /> : null}
    </View>
  );
}

function EmptyOverlay({ height }: { height: number }) {
  return (
    <View style={{ position: "absolute", left: 0, right: 0, top: 0, height, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: color.text.muted, fontSize: 12 }}>No data yet for this period</Text>
    </View>
  );
}

/** Concentric activity rings (Move / Exercise / Stand style). */
export function ActivityRings({
  rings,
  size = 128,
}: {
  rings: { progress: number; color: string }[];
  size?: number;
}) {
  const strokeW = size * 0.1;
  return (
    <Svg width={size} height={size}>
      {rings.map((r, i) => {
        const radius = size / 2 - strokeW / 2 - i * (strokeW + 3);
        const c = 2 * Math.PI * radius;
        const p = Math.max(0, Math.min(1, r.progress));
        return (
          <G key={i}>
            <Circle cx={size / 2} cy={size / 2} r={radius} stroke={r.color} strokeOpacity={0.18} strokeWidth={strokeW} fill="none" />
            {p > 0 ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={r.color}
              strokeWidth={strokeW}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${c * p} ${c}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

/** Half-circle gauge for 0–100 scores. */
export function Gauge({
  value,
  size = 150,
  stroke,
  label,
  caption,
}: {
  value: number | null;
  size?: number;
  stroke: string;
  label: string;
  caption?: string;
}) {
  const sw = size * 0.09;
  const r = size / 2 - sw;
  const cx = size / 2;
  const cy = size / 2;
  const half = Math.PI * r;
  const p = value == null ? 0 : Math.max(0, Math.min(1, value / 100));
  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  return (
    <View style={{ alignItems: "center" }}>
      <Svg width={size} height={size / 2 + sw}>
        <Path d={arc} stroke={stroke} strokeOpacity={0.16} strokeWidth={sw} fill="none" strokeLinecap="round" />
        {p > 0 ? (
          <Path
            d={arc}
            stroke={stroke}
            strokeWidth={sw}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${half * p} ${half}`}
          />
        ) : null}
      </Svg>
      <View style={{ position: "absolute", top: size * 0.2, alignItems: "center" }}>
        <Text style={{ color: color.text.primary, fontSize: size * 0.22, fontWeight: "800" }}>{value ?? "—"}</Text>
      </View>
      <Text style={{ color: color.text.primary, fontWeight: "700", marginTop: 2 }}>{label}</Text>
      {caption ? <Text style={{ color: stroke, fontSize: 12, fontWeight: "700", marginTop: 2 }}>{caption}</Text> : null}
    </View>
  );
}
