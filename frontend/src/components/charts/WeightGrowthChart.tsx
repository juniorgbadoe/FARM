import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatDate, formatNumber } from '../../utils/dateUtils';
import { Badge } from '../ui/Badge';

interface WeightPoint {
  date: string;
  avgWeightG: number | null;
}

export function WeightGrowthChart({
  logs,
  compact = false
}: {
  logs: WeightPoint[];
  compact?: boolean;
}) {
  const data = logs
    .filter((log): log is { date: string; avgWeightG: number } => log.avgWeightG !== null)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((log) => ({ date: formatDate(log.date), poids: log.avgWeightG }));

  const first = data[0];
  const latest = data[data.length - 1];
  const change =
    first && latest && first.poids > 0
      ? Math.round(((latest.poids - first.poids) / first.poids) * 100)
      : null;

  return (
    <div className={`chart ${compact ? 'chart-compact' : ''}`}>
      <div className="chart-top">
        <div>
          <span>Poids moyen</span>
          <strong>{latest ? `${formatNumber(latest.poids, 0)} g` : '—'}</strong>
        </div>
        {change !== null ? (
          <Badge tone={change >= 0 ? 'success' : 'warning'}>
            {change >= 0 ? '+' : ''}
            {change} % sur la période
          </Badge>
        ) : null}
      </div>

      {data.length === 0 ? (
        <p className="chart-empty">Aucun poids moyen enregistré pour le moment.</p>
      ) : (
        <div className="chart-canvas" style={{ height: compact ? 150 : 210 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
              <defs>
                <linearGradient id="weightArea" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--green)" stopOpacity={0.16} />
                  <stop offset="100%" stopColor="var(--green)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 5" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: 'var(--muted)', fontSize: 10 }}
                tickMargin={8}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                unit="g"
                width={48}
                tick={{ fill: 'var(--muted)', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '3 4' }}
                formatter={(value: number) => [`${formatNumber(value, 0)} g`, 'Poids moyen']}
                contentStyle={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  boxShadow: 'var(--shadow)',
                  color: 'var(--text)',
                  fontSize: 12,
                  fontWeight: 550
                }}
                labelStyle={{ color: 'var(--muted)', fontSize: 11, marginBottom: 2 }}
              />
              <Area
                type="monotone"
                dataKey="poids"
                stroke="none"
                fill="url(#weightArea)"
                activeDot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="poids"
                stroke="var(--green)"
                strokeWidth={2.5}
                dot={{ r: 2.5, fill: 'var(--surface)', stroke: 'var(--green)', strokeWidth: 2 }}
                activeDot={{ r: 4.5, fill: 'var(--green)', stroke: 'var(--surface)', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
