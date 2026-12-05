import React, { useEffect, useState } from 'react';
import { Card, cn } from '../components/ui/Primitives';
import { MetricChartCard } from '../components/analytics/MetricChartCard';
import { api } from '../services/kaviApi';

const TIMEFRAMES = ['24H', '7D', '30D'];
const CATEGORIES = [
  { id: 'all', label: 'All Metrics' },
  { id: 'latency', label: 'Latency Pipeline' },
  { id: 'usage', label: 'Usage & Cost' },
];

export function AnalyticsPage() {
  const [timeframe, setTimeframe] = useState('7D');
  const [category, setCategory] = useState('all');
  const [metrics, setMetrics] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    const windowKey = timeframe.toLowerCase();
    Promise.allSettled([api.analyticsMetrics(windowKey), api.analyticsOverview()]).then(([seriesResult, overviewResult]) => {
      if (!active) return;
      if (seriesResult.status === 'fulfilled') setMetrics(seriesResult.value);
      if (overviewResult.status === 'fulfilled') setOverview(overviewResult.value);
      setLoadError(seriesResult.status === 'rejected' || overviewResult.status === 'rejected'
        ? 'Some insights are temporarily unavailable. They will appear here when Kavi has recorded call data.'
        : '');
    });
    return () => { active = false; };
  }, [timeframe]);

  const showLatency = category === 'all' || category === 'latency';
  const showUsage = category === 'all' || category === 'usage';

  return (
    <div className="space-y-6 animate-kavi-page">
      {/* Header & Interactive Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#F2F2F2]">Analytics</h2>
          <p className="mt-1 text-sm text-[#9A9A9A]">
            Call performance, conversation duration, and estimated service costs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-[#262626] bg-[#121212] p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                  category === cat.id
                    ? 'bg-[#E8602C] text-[#0A0A0A]'
                    : 'text-[#9A9A9A] hover:text-[#F2F2F2]'
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl border border-[#262626] bg-[#121212] p-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  timeframe === tf
                    ? 'bg-[#1E1E1E] text-[#F2F2F2]'
                    : 'text-[#9A9A9A] hover:text-[#F2F2F2]'
                )}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loadError && <Card padding="p-4" className="text-sm text-[#C8C8C8]">{loadError}</Card>}
      {overview && <Card padding="p-4"><div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4"><div><span className="text-[#9A9A9A]">Turns</span><p className="font-display text-xl">{overview.total_turns}</p></div><div><span className="text-[#9A9A9A]">Sessions</span><p className="font-display text-xl">{overview.total_sessions}</p></div><div><span className="text-[#9A9A9A]">Avg. latency</span><p className="font-display text-xl">{overview.avg_total_latency_ms ?? '—'} ms</p></div><div><span className="text-[#9A9A9A]">Estimated cost</span><p className="font-display text-xl">${Number(overview.total_estimated_cost_usd || 0).toFixed(4)}</p></div></div></Card>}

      {/* Latency Pipeline Section */}
      {showLatency && (
        <section className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-[#9A9A9A]">
            Voice Pipeline Latency ({timeframe})
          </h3>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <MetricChartCard
              title="Speech-to-Text Latency"
              subtitle="Audio frame transcription turnaround"
              unit="ms"
              data={metrics?.stt_latency_series || []}
              chartType="area"
            />
            <MetricChartCard
              title="LLM Response Latency"
              subtitle="First-token and reasoning completion time"
              unit="ms"
              data={metrics?.llm_latency_series || []}
              chartType="area"
            />
            <MetricChartCard
              title="Text-to-Speech Latency"
              subtitle="Voice synthesis first-byte latency"
              unit="ms"
              data={metrics?.tts_latency_series || []}
              chartType="area"
            />
            <MetricChartCard
              title="Total Response Latency"
              subtitle="End-to-end user turn to spoken reply"
              unit="ms"
              data={metrics?.total_latency_series || []}
              chartType="area"
            />
          </div>
        </section>
      )}

      {/* Usage & Cost Section */}
      {showUsage && (
        <section className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-[#9A9A9A]">
            Cost, Duration & Token Consumption ({timeframe})
          </h3>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <MetricChartCard
              title="Estimated Cost"
              subtitle="Estimated cost of voice conversations"
              unit="USD"
              data={metrics?.estimated_cost_series || []}
              chartType="bar"
            />
            <MetricChartCard
              title="Conversation Duration"
              subtitle="Active session lengths over time"
              unit="min"
              data={metrics?.conversation_duration_series || []}
              chartType="bar"
            />
            <MetricChartCard
              title="Token Consumption"
              subtitle="Prompt and completion tokens processed"
              unit="tokens"
              data={metrics?.token_consumption_series || []}
              chartType="area"
            />
          </div>
        </section>
      )}
    </div>
  );
}
