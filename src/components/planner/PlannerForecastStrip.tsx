import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ForecastData } from '@/lib/carbonApi';
import { formatLondonTime } from '@/lib/londonTime';

interface PlannerForecastStripProps {
  forecast: ForecastData[];
  windowStartIso: string;
  durationHours: number;
  deadlineDate?: Date | null | undefined;
}

interface Point {
  ts: number;
  label: string;
  intensity: number;
}

export function PlannerForecastStrip({
  forecast,
  windowStartIso,
  durationHours,
  deadlineDate,
}: PlannerForecastStripProps) {
  const { points, winStart, winEnd, deadlineTs } = useMemo(() => {
    const nowMs = Date.now();
    const horizonMs = nowMs + 48 * 3_600_000;
    const list: Point[] = [];
    for (const slot of forecast) {
      const ts = Date.parse(slot.from);
      const val = slot.intensity?.forecast;
      if (!Number.isFinite(ts) || typeof val !== 'number' || !Number.isFinite(val)) continue;
      if (ts < nowMs - 30 * 60_000 || ts > horizonMs) continue;
      list.push({
        ts,
        label: formatLondonTime(new Date(ts)),
        intensity: Math.round(val),
      });
    }
    list.sort((a, b) => a.ts - b.ts);

    const startMs = Date.parse(windowStartIso);
    const endMs = startMs + durationHours * 3_600_000;
    const dlMs = deadlineDate ? deadlineDate.getTime() : null;

    return {
      points: list,
      winStart: Number.isFinite(startMs) ? startMs : null,
      winEnd: Number.isFinite(endMs) ? endMs : null,
      deadlineTs: dlMs,
    };
  }, [forecast, windowStartIso, durationHours, deadlineDate]);

  if (points.length < 4) return null;

  return (
    <div
      className="rounded-xl bg-background/60 border border-border/50 p-3 space-y-1.5"
      data-testid="planner-forecast-strip"
    >
      <div className="flex items-center justify-between text-[12px] text-muted-foreground">
        <span>Forecast intensity</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-primary/30 border border-primary inline-block" />
          Chosen window
        </span>
      </div>
      <div className="h-24 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="plannerStripFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.28} />
                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="ts"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v) => formatLondonTime(new Date(Number(v)))}
              tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
              tickLine={false}
              axisLine={false}
              minTickGap={42}
            />
            <YAxis hide domain={[0, 'dataMax + 20']} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                borderColor: 'hsl(var(--border))',
                borderRadius: '0.5rem',
                fontSize: '12px',
              }}
              labelFormatter={(v) => formatLondonTime(new Date(Number(v)))}
              formatter={(value: number) => [`${value} gCO₂/kWh`, 'Intensity']}
            />
            {winStart !== null && winEnd !== null && (
              <ReferenceArea
                x1={winStart}
                x2={winEnd}
                fill="hsl(var(--primary))"
                fillOpacity={0.22}
                stroke="hsl(var(--primary))"
                strokeOpacity={0.5}
              />
            )}
            {deadlineTs !== null && (
              <ReferenceLine
                x={deadlineTs}
                stroke="hsl(var(--muted-foreground))"
                strokeDasharray="3 3"
              />
            )}
            <Area
              type="monotone"
              dataKey="intensity"
              stroke="hsl(var(--primary))"
              strokeWidth={1.75}
              fill="url(#plannerStripFill)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
