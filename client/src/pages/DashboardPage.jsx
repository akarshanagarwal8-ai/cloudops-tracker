import { lazy, Suspense, useMemo } from 'react'
import { useReducedMotion } from 'framer-motion'
import {
  AlertTriangle,
  CircleCheck,
  Clock3,
  Layers3,
  Timer,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge.jsx'
import { Button } from '@/components/ui/Button.jsx'
import { Card, CardHeader } from '@/components/ui/Card.jsx'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback.jsx'
import { PageHeader } from '@/components/ui/PageHeader.jsx'
import { useDashboardStats } from '@/features/dashboard/useDashboardStats.js'

const priorityTones = { Low: 'low', Medium: 'medium', High: 'high', Critical: 'critical' }
const statusTones = { Open: 'open', 'In Progress': 'progress', Resolved: 'resolved' }
const DashboardCharts = lazy(() => import('@/features/dashboard/DashboardCharts.jsx'))

const numberFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
const countFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })

function formatCount(value) {
  return countFormatter.format(value)
}

function formatRate(value) {
  return `${numberFormatter.format(value)}%`
}

function formatHours(value) {
  return value === null ? 'Not available' : `${numberFormatter.format(value)} h`
}

function formatRefreshTime(value) {
  if (!value) return 'Not refreshed yet'
  return `Updated ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(value)}`
}

function formatIncidentDate(value) {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

function MetricCard({ icon: Icon, label, value, caption, tone = 'indigo' }) {
  return (
    <Card className={`dashboard-metric dashboard-metric--${tone}`}>
      <div className="dashboard-metric__top">
        <span className="dashboard-metric__icon"><Icon size={17} strokeWidth={1.8} aria-hidden="true" /></span>
        <span className="dashboard-metric__label">{label}</span>
      </div>
      <strong className="dashboard-metric__value">{value}</strong>
      <span className="dashboard-metric__caption">{caption}</span>
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="dashboard-loading" role="status" aria-label="Loading dashboard analytics">
      <div className="dashboard-metric-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <Card className="dashboard-metric dashboard-metric--skeleton" key={index}>
            <Skeleton width="106px" height={11} />
            <Skeleton width="78px" height={28} />
            <Skeleton width="135px" height={10} />
          </Card>
        ))}
      </div>
      <div className="dashboard-chart-grid">
        {['status', 'priority', 'category'].map((chart) => (
          <Card className={`dashboard-chart-card dashboard-chart-card--${chart}`} key={chart}>
            <Skeleton width="150px" height={13} />
            <Skeleton className="dashboard-chart-skeleton" height={208} />
          </Card>
        ))}
      </div>
      <Card className="dashboard-recent">
        <Skeleton width="185px" height={14} />
        {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} width="100%" height={38} />)}
      </Card>
    </div>
  )
}

function RecentIncidents({ incidents }) {
  return (
    <Card className="dashboard-recent">
      <CardHeader
        eyebrow="Latest activity"
        title="Recent incidents"
        description="The five most recently created incidents."
        action={<Link className="dashboard-view-all" to="/incidents">View all incidents <span aria-hidden="true">→</span></Link>}
      />
      {incidents.length === 0 ? (
        <EmptyState title="No incidents yet" description="Your recent incidents will appear here when they are created." className="dashboard-recent__empty" />
      ) : (
        <ul className="dashboard-recent__list">
          {incidents.map((incident) => (
            <li className="dashboard-recent__row" key={incident.id}>
              <div className="dashboard-recent__incident">
                <Link className="dashboard-recent__reference" to={`/incidents/${incident.id}`}>{incident.referenceId}</Link>
                <strong><Link to={`/incidents/${incident.id}`}>{incident.title}</Link></strong>
                <span className="dashboard-recent__category">{incident.category}</span>
              </div>
              <Badge tone={priorityTones[incident.priority]}>{incident.priority}</Badge>
              <Badge tone={statusTones[incident.status]} dot>{incident.status}</Badge>
              <time className="dashboard-recent__date" dateTime={incident.createdAt}>{formatIncidentDate(incident.createdAt)}</time>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function DashboardLoading() {
  return <DashboardSkeleton />
}

function DashboardContent({ stats, reduceMotion }) {
  const metrics = useMemo(() => ([
    { label: 'Total incidents', value: formatCount(stats.totalIncidents), caption: 'In your workspace', icon: Layers3, tone: 'indigo' },
    { label: 'Critical unresolved', value: formatCount(stats.criticalUnresolved), caption: 'Requires attention', icon: AlertTriangle, tone: 'critical' },
    { label: 'Resolution rate', value: formatRate(stats.resolutionRate), caption: 'Resolved / all incidents', icon: CircleCheck, tone: 'success' },
    { label: 'Mean time to resolution', value: formatHours(stats.meanTimeToResolutionHours), caption: 'From creation to resolution', icon: Clock3, tone: 'info' },
  ]), [stats])

  return (
    <>
      <div className="dashboard-metric-grid">
        {metrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}
      </div>
      <Card className="dashboard-start-metric">
        <span className="dashboard-start-metric__icon"><Timer size={16} aria-hidden="true" /></span>
        <span>Average time to start work</span>
        <strong>{formatHours(stats.averageTimeToStartHours)}</strong>
        <small>For incidents with a recorded start time</small>
      </Card>
      <Suspense fallback={<div className="dashboard-chart-grid" role="status" aria-label="Loading dashboard charts">{['status', 'priority', 'category'].map((chart) => <Card className={`dashboard-chart-card dashboard-chart-card--${chart}`} key={chart}><Skeleton width="155px" height={13} /><Skeleton className="dashboard-chart-skeleton" height={170} /></Card>)}</div>}>
        <DashboardCharts stats={stats} reduceMotion={reduceMotion} />
      </Suspense>
      <RecentIncidents incidents={stats.recentIncidents} />
    </>
  )
}

export function DashboardPage() {
  const { data, isLoading, isRefreshing, error, lastUpdated, isStale, refresh } = useDashboardStats()
  const reduceMotion = useReducedMotion()

  const actions = (
    <div className="dashboard-header-actions">
      <span className="dashboard-last-updated" role="status">{formatRefreshTime(lastUpdated)}</span>
      <Button
        className="dashboard-refresh"
        variant="outline"
        size="sm"
        loading={isLoading || isRefreshing}
        disabled={isLoading || isRefreshing}
        onClick={() => void refresh()}
      >
        {isLoading ? 'Loading' : isRefreshing ? 'Refreshing' : 'Refresh'}
      </Button>
    </div>
  )

  return (
    <section className="dashboard-page" aria-label="Cloud operations dashboard">
      <PageHeader
        title="Operations overview"
        description="A live, owner-scoped view of your cloud incident workload."
        actions={actions}
      />
      {isStale && (
        <div className="dashboard-stale" role="status">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>Refresh failed. Showing the last successfully loaded dashboard data.</span>
        </div>
      )}
      {!data && isLoading && <DashboardLoading />}
      {!data && !isLoading && error && (
        <ErrorState
          className="dashboard-error"
          title="Dashboard could not be loaded"
          description="CloudOps Tracker could not retrieve your dashboard right now. Check your connection and retry."
          onRetry={() => void refresh()}
        />
      )}
      {data && <DashboardContent stats={data} reduceMotion={Boolean(reduceMotion)} />}
      {error && data && <p className="dashboard-refresh-error" role="status">The latest refresh did not complete. You can retry when the service is available.</p>}
    </section>
  )
}
