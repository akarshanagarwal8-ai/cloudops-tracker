import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ClipboardList, FilterX, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge.jsx'
import { Button } from '@/components/ui/Button.jsx'
import { Card } from '@/components/ui/Card.jsx'
import { Dialog } from '@/components/ui/Dialog.jsx'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback.jsx'
import { Input, Select } from '@/components/ui/FormField.jsx'
import { PageHeader } from '@/components/ui/PageHeader.jsx'
import { Toast } from '@/components/ui/Toast.jsx'
import { IncidentFormDialog } from '@/features/incidents/IncidentFormDialog.jsx'
import { useAuth } from '@/features/auth/useAuth.js'
import {
  INCIDENT_CATEGORIES,
  INCIDENT_PRIORITIES,
  INCIDENT_SORT_FIELDS,
  INCIDENT_STATUSES,
  createIncident,
  deleteIncident,
  getIncidentById,
  updateIncidentMetadata,
} from '@/features/incidents/incidentApi.js'
import { useIncidents } from '@/features/incidents/useIncidents.js'

const priorityTone = { Low: 'low', Medium: 'medium', High: 'high', Critical: 'critical' }
const statusTone = { Open: 'open', 'In Progress': 'progress', Resolved: 'resolved' }
const numberFormat = new Intl.NumberFormat()

function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timeout)
  }, [value, delay])
  return debounced
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

function IncidentSkeleton() {
  return (
    <div className="incident-skeleton" role="status" aria-label="Loading incidents">
      {Array.from({ length: 6 }, (_, index) => (
        <div className="incident-skeleton__row" key={index}>
          <Skeleton width="118px" height={11} />
          <Skeleton width="78%" height={13} />
          <Skeleton width="86px" height={21} />
          <Skeleton width="90px" height={21} />
          <Skeleton width="90px" height={11} />
        </div>
      ))}
    </div>
  )
}

function IncidentRow({ incident, incidentListState, onEdit, onDelete }) {
  return (
    <tr>
      <td><Link className="incident-reference" to={`/incidents/${incident.id}`} state={{ incidentListState }}>{incident.referenceId}</Link></td>
      <td><Link className="incident-title" title={incident.title} to={`/incidents/${incident.id}`} state={{ incidentListState }}>{incident.title}</Link><span className="incident-mobile-category">{incident.category}</span></td>
      <td className="incident-category">{incident.category}</td>
      <td><Badge tone={priorityTone[incident.priority]}>{incident.priority}</Badge></td>
      <td><Badge tone={statusTone[incident.status]} dot>{incident.status}</Badge></td>
      <td><time dateTime={incident.createdAt}>{formatDate(incident.createdAt)}</time></td>
      <td className="incident-updated"><time dateTime={incident.updatedAt}>{formatDate(incident.updatedAt)}</time></td>
      <td className="incident-row-actions">
        <Button variant="ghost" size="sm" aria-label={`Edit ${incident.title}`} onClick={() => onEdit(incident)}><Pencil size={14} aria-hidden="true" /></Button>
        <Button variant="ghost" size="sm" className="incident-delete-action" aria-label={`Delete ${incident.title}`} onClick={() => onDelete(incident)}><Trash2 size={14} aria-hidden="true" /></Button>
      </td>
    </tr>
  )
}

function IncidentMobileCard({ incident, incidentListState, onEdit, onDelete }) {
  return (
    <article className="incident-mobile-card">
      <div className="incident-mobile-card__top">
        <Link className="incident-reference" to={`/incidents/${incident.id}`} state={{ incidentListState }}>{incident.referenceId}</Link>
        <Badge tone={priorityTone[incident.priority]}>{incident.priority}</Badge>
      </div>
      <h3><Link to={`/incidents/${incident.id}`} state={{ incidentListState }}>{incident.title}</Link></h3>
      <div className="incident-mobile-card__meta">
        <span>{incident.category}</span>
        <Badge tone={statusTone[incident.status]} dot>{incident.status}</Badge>
      </div>
      <div className="incident-mobile-card__dates">
        <span>Created <time dateTime={incident.createdAt}>{formatDate(incident.createdAt)}</time></span>
        <span>Updated <time dateTime={incident.updatedAt}>{formatDate(incident.updatedAt)}</time></span>
      </div>
      <div className="incident-mobile-card__actions">
        <Button variant="outline" size="sm" onClick={() => onEdit(incident)}><Pencil size={13} aria-hidden="true" /> Edit</Button>
        <Button variant="outline" size="sm" className="incident-delete-action" onClick={() => onDelete(incident)}><Trash2 size={13} aria-hidden="true" /> Delete</Button>
      </div>
    </article>
  )
}

function Pagination({ pagination, onPageChange, onLimitChange, isBusy }) {
  return (
    <nav className="incident-pagination" aria-label="Incident pages">
      <div className="incident-pagination__summary">
        <span>{numberFormat.format(pagination.totalItems)} {pagination.totalItems === 1 ? 'result' : 'results'}</span>
        <label className="incident-page-size">
          <span>Rows</span>
          <select aria-label="Rows per page" value={pagination.limit} onChange={(event) => onLimitChange(Number(event.target.value))}>
            {[10, 20, 50, 100].map((size) => <option value={size} key={size}>{size}</option>)}
          </select>
        </label>
      </div>
      <div className="incident-pagination__controls">
        <span aria-live="polite">Page {pagination.page}{pagination.totalPages > 0 ? ` of ${pagination.totalPages}` : ''}</span>
        <Button variant="outline" size="sm" disabled={isBusy || !pagination.hasPreviousPage} onClick={() => onPageChange(pagination.page - 1)}>Previous</Button>
        <Button variant="outline" size="sm" disabled={isBusy || !pagination.hasNextPage} onClick={() => onPageChange(pagination.page + 1)}>Next</Button>
      </div>
    </nav>
  )
}

export function IncidentsPage() {
  const { user } = useAuth()
  const ownerId = user?.id ?? null
  if (!ownerId) return null
  return <IncidentsWorkspace key={ownerId} ownerId={ownerId} />
}

function IncidentsWorkspace({ ownerId }) {
  const location = useLocation()
  const navigate = useNavigate()
  const ownerRef = useRef(ownerId)
  const [filters, setFilters] = useState(() => ({
    search: '', status: '', priority: '', category: '', page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc',
    ...location.state?.restoreIncidentList,
  }))
  const [dialog, setDialog] = useState(null)
  const [mutationPending, setMutationPending] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [dialogError, setDialogError] = useState('')
  const mutationLock = useRef(false)
  const operationSequence = useRef(0)
  const editRequest = useRef({ sequence: 0, controller: null })
  const debouncedSearch = useDebouncedValue(filters.search)
  const query = useMemo(() => ({
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.priority ? { priority: filters.priority } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    page: filters.page,
    limit: filters.limit,
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
  }), [debouncedSearch, filters.category, filters.limit, filters.page, filters.priority, filters.sortBy, filters.sortOrder, filters.status])
  const { data, isLoading, isRefreshing, error, isStale, refresh } = useIncidents(query)
  const pagination = data?.pagination
  const hasFilters = Boolean(filters.search.trim() || filters.status || filters.priority || filters.category)

  useEffect(() => {
    if (location.state?.restoreIncidentList) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])

  const updateFilter = (field, value) => setFilters((current) => ({ ...current, [field]: value, page: 1 }))
  const clearFilters = () => setFilters((current) => ({ ...current, search: '', status: '', priority: '', category: '', page: 1 }))
  const toggleSort = () => setFilters((current) => ({
    ...current,
    page: 1,
    sortOrder: current.sortOrder === 'desc' ? 'asc' : 'desc',
  }))

  const presentError = (error, action) => {
    if (error?.status === 400) return 'Some incident details are invalid. Review the highlighted fields and try again.'
    if (error?.status === 401) return 'Your session has expired. Sign in again to continue.'
    if (error?.status === 404) return action === 'load' ? 'This incident is no longer available.' : 'This incident could not be found. Refresh the list and try again.'
    if (error?.status === 409) return 'This incident changed while you were working. Refresh the list before trying again.'
    if (error?.status === 429) return 'Too many requests. Wait a moment and try again.'
    if (error?.status >= 500) return 'CloudOps Tracker could not complete this request right now. Try again shortly.'
    return 'Unable to reach CloudOps Tracker. Check your connection and try again.'
  }

  useEffect(() => () => {
    editRequest.current.sequence += 1
    editRequest.current.controller?.abort()
    operationSequence.current += 1
    mutationLock.current = false
  }, [])

  const openCreateDialog = () => {
    setDialogError('')
    setDialog({ type: 'create', ownerId })
  }

  const openEditDialog = async (incident) => {
    editRequest.current.controller?.abort()
    const controller = new AbortController()
    const sequence = ++editRequest.current.sequence
    editRequest.current.controller = controller
    setDialogError('')
    setDialog({ type: 'edit', status: 'loading', ownerId, id: incident.id, incident: null })
    try {
      const current = await getIncidentById(incident.id, { signal: controller.signal })
      if (controller.signal.aborted || sequence !== editRequest.current.sequence || ownerRef.current !== ownerId) return
      setDialog({ type: 'edit', status: 'ready', ownerId, id: incident.id, incident: current })
    } catch (requestError) {
      if (controller.signal.aborted || sequence !== editRequest.current.sequence || ownerRef.current !== ownerId) return
      setDialog({ type: 'edit', status: 'error', ownerId, id: incident.id, incident: null })
      setDialogError(presentError(requestError, 'load'))
    }
  }

  const closeDialog = () => {
    if (mutationLock.current) return
    editRequest.current.controller?.abort()
    editRequest.current.sequence += 1
    setDialog(null)
    setDialogError('')
  }

  const saveIncident = async (values) => {
    const activeDialog = dialog
    if (!activeDialog || mutationLock.current || activeDialog.ownerId !== ownerRef.current) return
    mutationLock.current = true
    const sequence = ++operationSequence.current
    const mutationOwner = activeDialog.ownerId
    setMutationPending(true)
    setDialogError('')
    try {
      if (activeDialog.type === 'create') await createIncident(values)
      else await updateIncidentMetadata(activeDialog.id, values)

      if (sequence !== operationSequence.current || ownerRef.current !== mutationOwner) return
      setDialog(null)
      setToastMessage(activeDialog.type === 'create' ? 'Incident created successfully.' : 'Incident details updated successfully.')
      await refresh()
    } catch (requestError) {
      if (sequence !== operationSequence.current || ownerRef.current !== mutationOwner) return
      setDialogError(presentError(requestError, activeDialog.type))
    } finally {
      if (sequence === operationSequence.current && ownerRef.current === mutationOwner) {
        mutationLock.current = false
        setMutationPending(false)
      }
    }
  }

  const confirmDelete = async () => {
    const activeDialog = dialog
    if (activeDialog?.type !== 'delete' || mutationLock.current || activeDialog.ownerId !== ownerRef.current) return
    mutationLock.current = true
    const sequence = ++operationSequence.current
    const mutationOwner = activeDialog.ownerId
    setMutationPending(true)
    setDialogError('')
    try {
      await deleteIncident(activeDialog.incident.id)
      if (sequence !== operationSequence.current || ownerRef.current !== mutationOwner) return
      setDialog(null)
      setToastMessage('Incident deleted permanently.')
      const refreshed = await refresh()
      if (
        refreshed
        && refreshed.pagination.page > Math.max(1, refreshed.pagination.totalPages)
      ) {
        setFilters((current) => ({ ...current, page: Math.max(1, refreshed.pagination.totalPages) }))
      }
    } catch (requestError) {
      if (sequence !== operationSequence.current || ownerRef.current !== mutationOwner) return
      setDialogError(presentError(requestError, 'delete'))
    } finally {
      if (sequence === operationSequence.current && ownerRef.current === mutationOwner) {
        mutationLock.current = false
        setMutationPending(false)
      }
    }
  }

  const requestDelete = (incident) => {
    setDialogError('')
    setDialog({ type: 'delete', ownerId, incident })
  }

  const dismissToast = useCallback(() => setToastMessage(''), [])

  const actions = (
    <div className="incident-page-actions">
      <Button size="sm" onClick={openCreateDialog}><Plus size={15} aria-hidden="true" /> New Incident</Button>
      <Button variant="outline" size="sm" loading={isLoading || isRefreshing} disabled={isLoading || isRefreshing} onClick={() => void refresh()}>
        <RefreshCw size={14} aria-hidden="true" /> {isLoading ? 'Loading' : isRefreshing ? 'Refreshing' : 'Refresh'}
      </Button>
    </div>
  )

  return (
    <section className="incidents-page" aria-label="Incident management">
      <PageHeader title="Incidents" description="Search and review incidents in your workspace." actions={actions} />
      {isStale && <p className="incidents-stale" role="status">Could not refresh the latest results. Showing previously loaded incidents.</p>}
      {error && !data && (
        <ErrorState className="incidents-error" title="Incidents could not be loaded" description="CloudOps Tracker could not retrieve your incidents. Check your connection and retry." onRetry={() => void refresh()} />
      )}
      {error && data && <p className="incidents-refresh-error" role="status">The latest refresh failed. Your displayed results may be out of date.</p>}

      {(!error || data) && (
        <>
          <Card className="incident-filters" as="form" onSubmit={(event) => event.preventDefault()} aria-label="Incident filters">
            <div className="incident-search-wrap">
              <Search size={16} aria-hidden="true" />
              <Input label="Search incidents" id="incident-search" type="search" placeholder="Search title, description or reference" value={filters.search} onChange={(event) => updateFilter('search', event.target.value)} />
            </div>
            <Select label="Status" id="incident-status" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
              <option value="">All statuses</option>{INCIDENT_STATUSES.map((item) => <option key={item}>{item}</option>)}
            </Select>
            <Select label="Priority" id="incident-priority" value={filters.priority} onChange={(event) => updateFilter('priority', event.target.value)}>
              <option value="">All priorities</option>{INCIDENT_PRIORITIES.map((item) => <option key={item}>{item}</option>)}
            </Select>
            <Select label="Category" id="incident-category" value={filters.category} onChange={(event) => updateFilter('category', event.target.value)}>
              <option value="">All categories</option>{INCIDENT_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
            </Select>
            <Button variant="ghost" size="sm" className="incident-clear" disabled={!hasFilters} onClick={clearFilters}>
              <FilterX size={14} aria-hidden="true" /> Clear
            </Button>
          </Card>

          <div className="incident-results-toolbar">
            <p>{pagination ? `${numberFormat.format(pagination.totalItems)} ${pagination.totalItems === 1 ? 'incident' : 'incidents'}` : 'Your incident records'}</p>
            <div className="incident-sort-controls">
              <Select label="Sort by" id="incident-sort" value={filters.sortBy} onChange={(event) => setFilters((current) => ({ ...current, sortBy: event.target.value, page: 1 }))}>
                {INCIDENT_SORT_FIELDS.map((field) => <option value={field} key={field}>{field === 'createdAt' ? 'Created date' : field === 'updatedAt' ? 'Updated date' : field === 'title' ? 'Title' : 'Priority'}</option>)}
              </Select>
              <Button variant="outline" size="sm" className="incident-sort-direction" onClick={toggleSort} aria-label={`Sort ${filters.sortOrder === 'desc' ? 'ascending' : 'descending'}`}>
                {filters.sortOrder === 'desc' ? <ArrowDown size={14} aria-hidden="true" /> : <ArrowUp size={14} aria-hidden="true" />}
                {filters.sortOrder === 'desc' ? 'Descending' : 'Ascending'}
              </Button>
            </div>
          </div>

          {isLoading && !data ? <IncidentSkeleton /> : null}
          {data && data.incidents.length > 0 && (
            <Card className="incident-table-card">
              <div className="incident-table-scroll">
                <table className="incident-table">
                  <thead><tr>
                    <th scope="col">Reference</th><th scope="col">Incident</th><th scope="col">Category</th><th scope="col">Priority</th><th scope="col">Status</th>
                    <th scope="col" aria-sort={filters.sortBy === 'createdAt' ? (filters.sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button type="button" className="incident-table__sort" onClick={() => setFilters((current) => ({ ...current, page: 1, sortBy: 'createdAt', sortOrder: current.sortBy === 'createdAt' && current.sortOrder === 'desc' ? 'asc' : 'desc' }))}>
                        Created {filters.sortBy === 'createdAt' ? (filters.sortOrder === 'desc' ? <ArrowDown size={13} /> : <ArrowUp size={13} />) : <ArrowUpDown size={13} />}
                      </button>
                    </th>
                    <th scope="col">Updated</th>
                  </tr></thead>
                  <tbody>{data.incidents.map((incident) => <IncidentRow key={incident.id} incident={incident} incidentListState={filters} onEdit={openEditDialog} onDelete={requestDelete} />)}</tbody>
                </table>
                <div className="incident-mobile-list">{data.incidents.map((incident) => <IncidentMobileCard key={incident.id} incident={incident} incidentListState={filters} onEdit={openEditDialog} onDelete={requestDelete} />)}</div>
              </div>
            </Card>
          )}
          {data && data.incidents.length === 0 && data.pagination.totalItems > 0 && (
            <EmptyState title="No incidents on this page" description="The requested page is outside the current result range." icon={ClipboardList} action={<Button variant="outline" onClick={() => setFilters((current) => ({ ...current, page: Math.max(1, data.pagination.totalPages) }))}>Go to last page</Button>} className="incident-empty" />
          )}
          {data && data.incidents.length === 0 && data.pagination.totalItems === 0 && hasFilters && (
            <EmptyState title="No matching incidents" description="Try adjusting your search or filters." icon={Search} action={<Button variant="outline" onClick={clearFilters}>Clear filters</Button>} className="incident-empty" />
          )}
          {data && data.incidents.length === 0 && data.pagination.totalItems === 0 && !hasFilters && (
            <EmptyState title="No incidents yet" description="Incidents created in your workspace will appear here." icon={ClipboardList} className="incident-empty" />
          )}
          {pagination && <Pagination pagination={pagination} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} onLimitChange={(limit) => setFilters((current) => ({ ...current, limit, page: 1 }))} isBusy={isLoading || isRefreshing} />}
        </>
      )}
      <Toast message={toastMessage} onDismiss={dismissToast} />
      {dialog?.ownerId === ownerId && (dialog.type === 'create' || dialog.type === 'edit') && (
        <IncidentFormDialog
          key={`${dialog.type}-${dialog.id ?? 'new'}-${dialog.status ?? ''}`}
          mode={dialog.type}
          incident={dialog.incident}
          loadingIncident={dialog.status === 'loading'}
          loadError={dialog.status === 'error' ? dialogError : null}
          error={dialogError}
          pending={mutationPending}
          onClose={closeDialog}
          onSubmit={saveIncident}
          onRetryLoad={() => {
            const staleRow = data?.incidents.find((incident) => incident.id === dialog.id)
            if (staleRow) void openEditDialog(staleRow)
          }}
        />
      )}
      {dialog?.ownerId === ownerId && dialog.type === 'delete' && (
        <Dialog
          title="Delete incident?"
          description={`${dialog.incident.referenceId} · ${dialog.incident.title}`}
          onClose={closeDialog}
          closeDisabled={mutationPending}
          initialFocus
          className="incident-confirm-dialog"
        >
          <div className="incident-delete-warning" role="note">
            <Trash2 size={18} aria-hidden="true" />
            <p>This permanently deletes the incident and its status history. This action cannot be undone.</p>
          </div>
          {dialogError && <p className="incident-form__error" role="alert">{dialogError}</p>}
          <footer className="incident-dialog-actions">
            <Button variant="outline" data-dialog-autofocus disabled={mutationPending} onClick={closeDialog}>Cancel</Button>
            <Button variant="danger" loading={mutationPending} disabled={mutationPending} onClick={() => void confirmDelete()}>
              {mutationPending ? 'Deleting incident' : 'Delete permanently'}
            </Button>
          </footer>
        </Dialog>
      )}
    </section>
  )
}
