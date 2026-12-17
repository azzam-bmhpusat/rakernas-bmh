"use client";

import { useId } from "react";
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { BentoStat } from "@/lib/dashboard-stats";

const BAR = "#095046";
const TICK = { fontSize: 11, fill: "#5B6F68", fontWeight: 600 };
const LABEL = { fill: BAR, fontSize: 11, fontWeight: 700 };
const ROW_HEIGHT = 28;

export function BentoBarChart({ data, horizontal }: Omit<NonNullable<BentoStat["chart"]>, "empty">) {
  const height = horizontal ? data.length * ROW_HEIGHT + 8 : 200;

  const gradient = `bento-bar-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;

  return (
    // Daftar wilayah panjang digulir di dalam kotak.
    <div className={horizontal ? "max-h-60 overflow-y-auto" : undefined}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={data}
          layout={horizontal ? "vertical" : "horizontal"}
          margin={horizontal ? { top: 0, right: 36, bottom: 0, left: 0 } : { top: 20, right: 4, bottom: 0, left: 4 }}
        >
          <defs>
            {/* Gelap di pangkal batang, hijau terang di ujung. */}
            <linearGradient id={gradient} x1="0" y1={horizontal ? "0" : "1"} x2={horizontal ? "1" : "0"} y2="0">
              <stop offset="0%" style={{ stopColor: "var(--brand-green-deep)" }} />
              <stop offset="100%" style={{ stopColor: "var(--brand-green)" }} />
            </linearGradient>
          </defs>
          {horizontal ? (
            <>
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="label"
                width={132}
                // Satu baris per wilayah; nama lengkap tetap ada di tooltip.
                tickFormatter={(label: string) => (label.length > 18 ? `${label.slice(0, 17)}…` : label).replaceAll(" ", "\u00a0")}
                tick={TICK}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
            </>
          ) : (
            <>
              <XAxis dataKey="label" tick={TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis hide />
            </>
          )}
          <Tooltip
            cursor={{ fill: "rgba(57,186,135,0.08)" }}
            labelFormatter={(label, payload) => payload?.[0]?.payload?.name ?? label}
            formatter={(value) => [value, "Presensi"]}
          />
          <Bar dataKey="value" fill={`url(#${gradient})`} maxBarSize={horizontal ? 14 : 40} radius={999} isAnimationActive={false}>
            <LabelList dataKey="value" position={horizontal ? "right" : "top"} style={LABEL} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
