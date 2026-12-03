"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { FunnelStage } from "@/lib/repository/analytics";

const TOOLTIP_STYLE = {
  background: "#141416",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 12,
  fontSize: 12,
  color: "#f5f1e8"
};

export function RevenueChart({ data }: { data: Array<{ date: string; orders: number; value: number }> }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c8ab74" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#c8ab74" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(value: string) => value.slice(5)}
            stroke="rgba(245,241,232,0.3)"
            fontSize={10}
            tickLine={false}
            axisLine={false}
          />
          <YAxis stroke="rgba(245,241,232,0.3)" fontSize={10} tickLine={false} axisLine={false} width={44} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "rgba(245,241,232,0.5)" }} />
          <Area type="monotone" dataKey="value" name="Value (USD)" stroke="#c8ab74" strokeWidth={2} fill="url(#revenue)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FunnelChart({ data }: { data: FunnelStage[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
          <XAxis type="number" stroke="rgba(245,241,232,0.25)" fontSize={10} tickLine={false} axisLine={false} />
          <YAxis
            type="category"
            dataKey="stage"
            width={112}
            stroke="rgba(245,241,232,0.4)"
            fontSize={10}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar dataKey="count" name="Sessions" radius={[0, 6, 6, 0]}>
            {data.map((entry, index) => (
              <Cell key={entry.stage} fill={index === 0 ? "#c8ab74" : `rgba(200,171,116,${0.85 - index * 0.13})`} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CountryChart({ data }: { data: Array<{ country: string; count: number }> }) {
  if (data.length === 0) {
    return <p className="py-10 text-center text-[12.5px] text-ivory/35">No orders recorded yet.</p>;
  }
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="country" stroke="rgba(245,241,232,0.3)" fontSize={10} tickLine={false} axisLine={false} />
          <YAxis stroke="rgba(245,241,232,0.3)" fontSize={10} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar dataKey="count" name="Orders" fill="#8fb2c9" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
export function TrafficChart({ data }: { data: Array<{ date: string; views: number; visitors: number }> }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="views" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c8ab74" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#c8ab74" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="visitors" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6ee7b7" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#6ee7b7" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} stroke="rgba(245,241,232,0.3)" fontSize={10} tickLine={false} axisLine={false} minTickGap={18} />
          <YAxis stroke="rgba(245,241,232,0.3)" fontSize={10} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "rgba(245,241,232,0.5)" }} />
          <Area type="monotone" dataKey="views" name="Page views" stroke="#c8ab74" strokeWidth={2} fill="url(#views)" />
          <Area type="monotone" dataKey="visitors" name="Visitors" stroke="#6ee7b7" strokeWidth={2} fill="url(#visitors)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
