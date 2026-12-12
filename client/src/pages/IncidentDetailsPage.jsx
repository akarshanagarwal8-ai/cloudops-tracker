import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, CalendarClock, Check, Circle, Clock3, RefreshCw, Siren, Timer } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/useAuth.js'
import { Badge } from '@/components/ui/Badge.jsx'
import { Button } from '@/components/ui/Button.jsx'
import { Card, CardHeader } from '@/components/ui/Card.jsx'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback.jsx'
import { PageHeader } from '@/components/ui/PageHeader.jsx'
import { Toast } from '@/components/ui/Toast.jsx'
import { ResolutionDialog } from '@/features/incidents/ResolutionDialog.jsx'
import { updateIncidentStatus, INCIDENT_STATUSES } from '@/features/incidents/incidentApi.js'
import { useIncident } from '@/features/incidents/useIncident.js'

const priorityTone = { Low: 'low', Medium: 'medium', High: 'high', Critical: 'critical' }
const statusTone = { Open: 'open', 'In Progress': 'progress', Resolved: 'resolved' }
const formatDateTime = (value) => {
  if (!value || !Number.isFinite(new Date(value).getTime())) return null
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function IncidentDetailsSkeleton() {
  return (
    <div className="incident-details-loading" role="status" aria-label="Loading incident details">
      <Card><Skeleton width="150px" height={12} /><Skeleton width="48%" height={24} /><Skeleton width="92%" height={14} /></Card>
      <Card><Skeleton width="175px" height={13} /><Skeleton width="100%" height={58} /></Card>
      <Card><Skeleton width="165px" height={13} /><Skeleton width="100%" height={100} /></Card>
    </div>
  )
}

function DateField({ label, value, icon: Icon }) {
  const formatted = formatDateTime(value)
  return (
    <div className="incident-detail-date">
      <span className="incident-detail-date__icon"><Icon size={15} aria-hidden="true" /></span>
      <span><small>{label}</small>{formatted ? <time dateTime={value}>{formatted}</time> : <span className="incident-detail-date__unavailable">Not recorded</span>}</span>
    </div>
  )
}

function Lifecycle({ status }) {
  const currentIndex = INCIDENT_STATUSES.indexOf(status)
  return (
    <Card className="incident-lifecycle" aria-label="Incident lifecycle">
      <CardHeader title="Lifecycle" description="The supported incident progression." />
      <ol className="incident-lifecycle__steps" aria-label="Incident lifecycle steps">
        {INCIDENT_STATUSES.map((stage, index) => {
          const completed = index < currentIndex
          const current = index === currentIndex
          const className = [
            'incident-lifecycle__step',
            completed && 'incident-lifecycle__step--complete',
            current && 'incident-lifecycle__step--current',
            index > currentIndex && 'incident-lifecycle__step--upcoming',
          ].filter(Boolean).join(' ')
          return (
            <li key={stage} className={className} aria-current={current ? 'step' : undefined}>
              <span className="incident-lifecycle__marker" aria-hidden="true">
                {completed ? <Check size={15} /> : current ? <span /> : <Circle size={15} />}
              </span>
              <span className="incident-lifecycle__label">{stage}</span>
              <span className="incident-lifecycle__state">{completed ? 'Complete' : current ? 'Current' : 'Upcoming'}</span>
            </li>
          )
        })}
      </ol>
      <div className="incident-lifecycle__track" aria-hidden="true"><span style={{ '--lifecycle-progress': `${Math.max(0, currentIndex) * 50}%` }} /></div>
    </Card>
  )
}

function StatusHistory({ history }) {
  const chronologicalHistory = useMemo(() => history
    .map((entry, originalIndex) => ({ entry, originalIndex }))
    .sort((left, right) => new Date(left.entry.changedAt) - new Date(right.entry.changedAt) || left.originalIndex - right.originalIndex)
    .map(({ entry }) => entry), [history])

  return (
    <Card className="incident-history">
      <CardHeader title="Status history" description="Read-only events recorded by the service." />
      {chronologicalHistory.length === 0 ? (
        <EmptyState title="No history available" description="No status history was returned for this incident." className="incident-history__empty" />
      ) : (
        <ol className="incident-history__timeline" aria-label="Incident status history">
          {chronologicalHistory.map((entry, index) => {
            const initial = entry.fromStatus === null
            const resolution = entry.toStatus === 'Resolved'
            return (
              <li className="incident-history__event" key={`${entry.changedAt}-${entry.toStatus}-${index}`}>
                <span className={`incident-history__marker${resolution ? ' incident-history__marker--resolved' : ''}`} aria-hidden="true">
                  {initial ? <Siren size={14} /> : resolution ? <Check size={14} /> : <Circle size={11} />}
                </span>
                <div className="incident-history__copy">
                  <strong>{initial ? 'Incident created' : 'Status changed'}</strong>
                  <span>{initial ? `Created as ${entry.toStatus}` : `${entry.fromStatus} → ${entry.toStatus}`}</span>
                  <time dateTime={entry.changedAt}>{formatDateTime(entry.changedAt) ?? 'Timestamp unavailable'}</time>
                  {resolution && <small>Resolution details are shown in the resolution notes above.</small>}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}

function errorMessage(error, action = 'load') {
  if (error?.status === 400) return 'This incident link or request is invalid. Check the incident address and try again.'
  if (error?.status === 401) return 'Your session has expired. Sign in again to continue.'
  if (error?.status === 404) return action === 'load' ? 'This incident could not be found or is no longer available.' : 'This incident is no longer available. Refresh its details.'
  if (error?.status === 409) return 'The incident may have changed since it was displayed. Refresh the latest status before continuing.'
  if (error?.status === 429) return 'Too many requests. Wait a moment and try again.'
  if (error?.status >= 500) return 'CloudOps Tracker could not complete this request right now. Try again shortly.'
  return 'Unable to reach CloudOps Tracker. Check your connection and try again.'
}

function IncidentDetailsContent({ incidentId }) {
  const location = useLocation()
  const { data: incident, isLoading, isRefreshing, error, refresh } = useIncident(incidentId)
  const [transitionPending, setTransitionPending] = useState(false)
  const [transitionError, setTransitionError] = useState(null)
  const [resolutionDialogOpen, setResolutionDialogOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const operationLock = useRef(false)
  const operationSequence = useRef(0)
  const visibleError = transitionError ? errorMessage(transitionError, 'transition') : null
  const backState = location.state?.incidentListState
    ? { restoreIncidentList: location.state.incidentListState }
    : undefined

  useEffect(() => () => {
    operationSequence.current += 1
    operationLock.current = false
  }, [])

  const handleRefresh = () => {
    setTransitionError(null)
    void refresh()
  }

  const transition = async (status, resolutionNotes) => {
    if (!incident || operationLock.current) return
    operationLock.current = true
    const sequence = ++operationSequence.current
    setTransitionPending(true)
    setTransitionError(null)
    try {
      await updateIncidentStatus(incident.id, {
        status,
        ...(status === 'Resolved' ? { resolutionNotes } : {}),
      })
      if (sequence !== operationSequence.current) return
      setResolutionDialogOpen(false)
      setToastMessage(status === 'Resolved' ? 'Incident resolved successfully.' : 'Work started successfully.')
      await refresh()
    } catch (requestError) {
      if (sequence !== operationSequence.current) return
      setTransitionError(requestError)
    } finally {
      if (sequence === operationSequence.current) {
        operationLock.current = false
        setTransitionPending(false)
      }
    }
  }

  const action = incident?.status === 'Open'
    ? <Button onClick={() => void transition('In Progress')} loading={transitionPending} disabled={transitionPending}>Start work</Button>
    : incident?.status === 'In Progress'
      ? <Button onClick={() => { setTransitionError(null); setResolutionDialogOpen(true) }} disabled={transitionPending}>Resolve incident</Button>
      : null

  const headerActions = (
    <div className="incident-detail-header-actions">
      <Link to="/incidents" state={backState} className="button button--outline button--sm"><ArrowLeft size={14} aria-hidden="true" /> Back to incidents</Link>
      <Button variant="outline" size="sm" loading={isLoading || isRefreshing} disabled={isLoading || isRefreshing} onClick={handleRefresh}>
        <RefreshCw size={14} aria-hidden="true" /> {isRefreshing ? 'Refreshing' : 'Refresh'}
      </Button>
    </div>
  )

  return (
    <section className="incident-details-page" aria-label="Incident details">
      <PageHeader title={incident?.title ?? 'Incident details'} description={incident ? `Review the record, status history and current lifecycle for ${incident.referenceId}.` : 'View incident information and its recorded lifecycle.'} actions={headerActions} />
      {isLoading && <IncidentDetailsSkeleton />}
      {!incident && !isLoading && error && (
        <ErrorState
          className="incident-details-error"
          title={error.status === 404 ? 'Incident not found' : 'Incident details unavailable'}
          description={errorMessage(error)}
          onRetry={handleRefresh}
        />
      )}
      {incident && error && <div className="incident-details-stale" role="status">Could not refresh this incident. The displayed details may be out of date.</div>}
      {incident && (
        <>
          {visibleError && <div className="incident-transition-error" role="alert"><span>{visibleError}</span><Button variant="outline" size="sm" onClick={handleRefresh}>Refresh details</Button></div>}
          <div className="incident-detail-grid">
            <div className="incident-detail-main">
              <Card className="incident-detail-summary">
                <div className="incident-detail-summary__top">
                  <span className="incident-detail-reference">{incident.referenceId}</span>
                  <div className="incident-detail-badges">
                    <Badge tone={priorityTone[incident.priority]}>{incident.priority}</Badge>
                    <Badge tone={statusTone[incident.status]} dot>{incident.status}</Badge>
                  </div>
                </div>
                <h2>{incident.title}</h2>
                <p className="incident-detail-description">{incident.description}</p>
                <div className="incident-detail-categories"><span>Category</span><strong>{incident.category}</strong></div>
              </Card>

              <Lifecycle status={incident.status} />
              <StatusHistory history={incident.statusHistory} />
            </div>

            <aside className="incident-detail-side" aria-label="Incident lifecycle actions and timestamps">
              <Card className="incident-detail-action-card">
                <CardHeader title="Current status" description={incident.status === 'Resolved' ? 'This incident has completed its lifecycle.' : 'Advance the incident through its supported lifecycle.'} />
                {action ? <div className="incident-detail-action-card__action">{action}</div> : <p className="incident-detail-complete"><Check size={16} aria-hidden="true" /> Lifecycle complete</p>}
              </Card>

              <Card className="incident-detail-dates">
                <CardHeader title="Timestamps" description="Times returned by the incident service." />
                <div className="incident-detail-dates__list">
                  <DateField label="Created" value={incident.createdAt} icon={CalendarClock} />
                  <DateField label="Last updated" value={incident.updatedAt} icon={RefreshCw} />
                  <DateField label="Work started" value={incident.startedAt} icon={Timer} />
                  <DateField label="Resolved" value={incident.resolvedAt} icon={Clock3} />
                </div>
              </Card>

              {incident.resolutionNotes && (
                <Card className="incident-resolution-notes">
                  <CardHeader title="Resolution notes" description="The recorded recovery summary." />
                  <p>{incident.resolutionNotes}</p>
                </Card>
              )}
            </aside>
          </div>
        </>
      )}
      <Toast message={toastMessage} onDismiss={() => setToastMessage('')} />
      {resolutionDialogOpen && (
        <ResolutionDialog
          pending={transitionPending}
          error={transitionError ? errorMessage(transitionError, 'transition') : null}
          onClose={() => setResolutionDialogOpen(false)}
          onSubmit={({ resolutionNotes }) => transition('Resolved', resolutionNotes)}
        />
      )}
    </section>
  )
}

export function IncidentDetailsPage() {
  const { id } = useParams()
  const { user } = useAuth()
  if (!user?.id || !id) return null
  return <IncidentDetailsContent key={`${user.id}-${id}`} incidentId={id} />
}
