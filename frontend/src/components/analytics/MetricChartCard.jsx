import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity } from 'lucide-react';
import { Badge, Card } from '../ui/Primitives';

/**
 * Reusable Recharts container for Kavi telemetry & usage metrics.
 * Renders a latency, cost, or usage chart from live API records.
 */
export function MetricChartCard({
  title,
  subtitle,
  unit = '',
  data = [],
  dataKey = 'value',
  xKey = 'label',
  chartType = 'area',
  className = '',
}) {
  const hasData = Array.isArray(data) && data.length > 0;
  const gradientId = `kavi-grad-${title.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

  return (
    <Card className={className} padding="p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-medium text-[#F2F2F2]">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-[#9A9A9A]">{subtitle}</p>}
        </div>
        <Badge variant="neutral">{hasData ? unit || 'Live' : 'No Data'}</Badge>
      </div>

      <div className="relative h-52 w-full">
        {!hasData ? (
          <div className="relative h-full w-full rounded-xl border border-[#222222] bg-[#0D0D0D] overflow-hidden flex flex-col items-center justify-center p-4 text-center">
            {/* Subtle structural grid lines matching chart aesthetic without fake curves */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #1D1D1D 1px, transparent 1px), linear-gradient(to bottom, #1D1D1D 1px, transparent 1px)',
                backgroundSize: '40px 34px',
              }}
            />
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-full border border-[#262626] bg-[#141414] text-[#9A9A9A]">
                <Activity className="h-4 w-4" />
              </div>
              <p className="text-xs font-medium text-[#F2F2F2]">No calls recorded</p>
              <p className="mt-1 max-w-[230px] text-[11px] leading-relaxed text-[#9A9A9A]">
                {title} data will appear here after voice calls are recorded.
              </p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
              <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#1F1F1F" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey={xKey} stroke="#666666" tick={{ fill: '#9A9A9A', fontSize: 11 }} />
                <YAxis stroke="#666666" tick={{ fill: '#9A9A9A', fontSize: 11 }} />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: '#141414',
                    borderColor: '#262626',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F2F2F2',
                  }}
                />
                <Bar dataKey={dataKey} fill="#E8602C" radius={[6, 6, 0, 0]} />
              </BarChart>
            ) : (
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E8602C" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#E8602C" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1F1F1F" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey={xKey} stroke="#666666" tick={{ fill: '#9A9A9A', fontSize: 11 }} />
                <YAxis stroke="#666666" tick={{ fill: '#9A9A9A', fontSize: 11 }} />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: '#141414',
                    borderColor: '#262626',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F2F2F2',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={dataKey}
                  stroke="#E8602C"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill={`url(#${gradientId})`}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}
