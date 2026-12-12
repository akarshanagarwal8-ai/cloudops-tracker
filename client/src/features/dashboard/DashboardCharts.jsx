import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardHeader } from '@/components/ui/Card.jsx'

const STATUSES = [
  { name: 'Open', color: 'var(--status-open-ink)' },
  { name: 'In Progress', color: 'var(--status-progress-ink)' },
  { name: 'Resolved', color: 'var(--status-resolved-ink)' },
]
const PRIORITIES = [
  { name: 'Low', color: 'var(--priority-low-ink)' },
  { name: 'Medium', color: 'var(--priority-medium-ink)' },
  { name: 'High', color: 'var(--priority-high-ink)' },
  { name: 'Critical', color: 'var(--priority-critical-ink)' },
]
const CATEGORIES = [
  { name: 'Infrastructure', color: 'var(--chart-1)' },
  { name: 'Network', color: 'var(--chart-2)' },
  { name: 'Database', color: 'var(--chart-3)' },
  { name: 'Security', color: 'var(--chart-4)' },
  { name: 'Application', color: 'var(--chart-5)' },
  { name: 'Other', color: 'var(--chart-6)' },
]
const countFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })
const formatCount = (value) => countFormatter.format(value)

function DashboardChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const name = label ?? payload[0]?.name
  const value = payload[0]?.value
  return (
    <div className="dashboard-chart-tooltip">
      <strong>{name}</strong>
      <span>{formatCount(value)} {value === 1 ? 'incident' : 'incidents'}</span>
    </div>
  )
}

function ChartLegend({ entries, counts }) {
  return (
    <ul className="dashboard-chart-legend">
      {entries.map(({ name, color }) => (
        <li key={name}>
          <span className="dashboard-chart-legend__mark" style={{ '--legend-color': color }} aria-hidden="true" />
          <span>{name}</span><strong>{formatCount(counts[name])}</strong>
        </li>
      ))}
    </ul>
  )
}

function ChartEmpty() {
  return <p className="dashboard-chart-empty">No incidents to chart yet.</p>
}

function StatusChart({ stats, reduceMotion }) {
  const data = STATUSES.map(({ name }) => ({ name, value: stats.statusCounts[name] }))
  const summary = data.map(({ name, value }) => `${name}: ${formatCount(value)}`).join(', ')
  return (
    <Card className="dashboard-chart-card">
      <CardHeader title="Incident status" description="Current distribution across your incidents." />
      {stats.totalIncidents === 0 ? <ChartEmpty /> : (
        <>
          <div className="dashboard-status-chart" role="img" aria-label={`Incident status distribution. ${summary}`}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius="65%" outerRadius="88%" paddingAngle={3} stroke="none" isAnimationActive={!reduceMotion}>
                  {STATUSES.map(({ name, color }) => <Cell key={name} fill={color} />)}
                </Pie>
                <Tooltip content={<DashboardChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="dashboard-status-chart__center" aria-hidden="true"><strong>{formatCount(stats.totalIncidents)}</strong><span>incidents</span></div>
          </div>
          <ChartLegend entries={STATUSES} counts={stats.statusCounts} />
        </>
      )}
      <p className="dashboard-sr-only">{summary}</p>
    </Card>
  )
}

function PriorityChart({ stats, reduceMotion }) {
  const data = PRIORITIES.map(({ name }) => ({ name, value: stats.priorityCounts[name] }))
  const summary = data.map(({ name, value }) => `${name}: ${formatCount(value)}`).join(', ')
  return (
    <Card className="dashboard-chart-card">
      <CardHeader title="Priority distribution" description="Incidents grouped by operational severity." />
      {stats.totalIncidents === 0 ? <ChartEmpty /> : (
        <>
          <div className="dashboard-priority-chart" role="img" aria-label={`Incidents by priority in Low, Medium, High, Critical order. ${summary}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 0 }}>
                <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="3 4" />
                <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 10 }} />
                <YAxis type="category" dataKey="name" width={63} axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 10 }} />
                <Tooltip content={<DashboardChartTooltip />} cursor={{ fill: 'var(--surface-subtle)' }} />
                <Bar dataKey="value" name="Incidents" radius={[0, 5, 5, 0]} maxBarSize={23} isAnimationActive={!reduceMotion}>
                  {PRIORITIES.map(({ name, color }) => <Cell key={name} fill={color} />)}
                  <LabelList dataKey="value" position="right" formatter={formatCount} fill="var(--ink-muted)" fontSize={9} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ChartLegend entries={PRIORITIES} counts={stats.priorityCounts} />
        </>
      )}
      <p className="dashboard-sr-only">Priority counts, ordered by severity: {summary}</p>
    </Card>
  )
}

function CategoryChart({ stats, reduceMotion }) {
  const data = CATEGORIES.map(({ name }) => ({ name, value: stats.categoryCounts[name] }))
  const summary = data.map(({ name, value }) => `${name}: ${formatCount(value)}`).join(', ')
  return (
    <Card className="dashboard-chart-card dashboard-chart-card--category">
      <CardHeader title="Incidents by category" description="Volume across the supported incident categories." />
      {stats.totalIncidents === 0 ? <ChartEmpty /> : (
        <div className="dashboard-category-chart" role="img" aria-label={`Incidents by category. ${summary}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 26, bottom: 0, left: 2 }}>
              <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="3 4" />
              <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 10 }} />
              <YAxis type="category" dataKey="name" width={105} axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 9 }} />
              <Tooltip content={<DashboardChartTooltip />} cursor={{ fill: 'var(--surface-subtle)' }} />
              <Bar dataKey="value" name="Incidents" radius={[0, 5, 5, 0]} maxBarSize={19} isAnimationActive={!reduceMotion}>
                {CATEGORIES.map(({ name, color }) => <Cell key={name} fill={color} />)}
                <LabelList dataKey="value" position="right" formatter={formatCount} fill="var(--ink-muted)" fontSize={9} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <p className="dashboard-sr-only">Category counts: {summary}</p>
    </Card>
  )
}

export default function DashboardCharts({ stats, reduceMotion }) {
  return (
    <div className="dashboard-chart-grid">
      <StatusChart stats={stats} reduceMotion={reduceMotion} />
      <PriorityChart stats={stats} reduceMotion={reduceMotion} />
      <CategoryChart stats={stats} reduceMotion={reduceMotion} />
    </div>
  )
}
