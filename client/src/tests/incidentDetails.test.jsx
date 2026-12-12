import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProtectedRoute } from '@/components/layout/RouteGuards.jsx'
import { AuthContext } from '@/features/auth/AuthContext.js'
import { IncidentDetailsPage } from '@/pages/IncidentDetailsPage.jsx'
import { getIncidentById, updateIncidentStatus } from '@/features/incidents/incidentApi.js'

vi.mock('@/features/incidents/incidentApi.js', async (importOriginal) => {
  const original = await importOriginal()
  return {
    ...original,
    getIncidentById: vi.fn(),
    updateIncidentStatus: vi.fn(),
  }
})

const INCIDENT_ID = '64a000000000000000000001'
const ACTOR_ID = '64a000000000000000000002'

function record(status = 'Open', overrides = {}) {
  const history = [
    { fromStatus: null, toStatus: 'Open', changedBy: ACTOR_ID, changedAt: '2026-12-01T09:00:00.000Z' },
  ]
  if (['In Progress', 'Resolved'].includes(status)) {
    history.push({ fromStatus: 'Open', toStatus: 'In Progress', changedBy: ACTOR_ID, changedAt: '2026-12-01T10:00:00.000Z' })
  }
  if (status === 'Resolved') {
    history.push({ fromStatus: 'In Progress', toStatus: 'Resolved', changedBy: ACTOR_ID, changedAt: '2026-12-01T12:00:00.000Z' })
  }
  return {
    id: INCIDENT_ID,
    referenceId: 'INC-20261201-A1B2C3D4',
    title: 'Database connection pool exhausted',
    description: 'Production requests failed while database connections remained saturated.',
    category: 'Database',
    priority: 'Critical',
    status,
    resolutionNotes: status === 'Resolved' ? 'Scaled pool capacity and confirmed requests recovered.' : '',
    startedAt: status === 'Open' ? null : '2026-12-01T10:00:00.000Z',
    resolvedAt: status === 'Resolved' ? '2026-12-01T12:00:00.000Z' : null,
    statusHistory: history,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: status === 'Resolved' ? '2026-12-01T12:00:00.000Z' : status === 'In Progress' ? '2026-12-01T10:00:00.000Z' : '2026-12-01T09:00:00.000Z',
    ...overrides,
  }
}

function Harness({ userId = 'owner-a', authStatus = 'authenticated', initialPath = `/incidents/${INCIDENT_ID}` }) {
  return (
    <AuthContext.Provider value={{ user: userId ? { id: userId } : null, status: authStatus }}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/login" element={<h1>Sign in</h1>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  getIncidentById.mockResolvedValue(record())
  updateIncidentStatus.mockResolvedValue(record('In Progress'))
})

describe('protected incident details and lifecycle', () => {
  it('protects the detail route and avoids API access before authentication', async () => {
    render(<Harness userId={null} authStatus="unauthenticated" />)
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(getIncidentById).not.toHaveBeenCalled()
  })

  it('renders server incident fields, optional timestamps and chronological read-only history', async () => {
    const reversedHistory = record('Resolved').statusHistory.slice().reverse()
    getIncidentById.mockResolvedValueOnce(record('Resolved', { statusHistory: reversedHistory }))
    render(<Harness />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Database connection pool exhausted' })).toBeInTheDocument()
    expect(screen.getByText('INC-20261201-A1B2C3D4')).toBeInTheDocument()
    expect(screen.getByText('Production requests failed while database connections remained saturated.')).toBeInTheDocument()
    expect(screen.getByText('Scaled pool capacity and confirmed requests recovered.')).toBeInTheDocument()
    const history = within(screen.getByRole('list', { name: 'Incident status history' }))
    expect(history.getAllByText(/Incident created|Status changed/).map((node) => node.textContent)).toEqual([
      'Incident created', 'Status changed', 'Status changed',
    ])
    expect(history.getByText('Created as Open')).toBeInTheDocument()
    expect(history.getByText('Open → In Progress')).toBeInTheDocument()
    expect(history.getByText('In Progress → Resolved')).toBeInTheDocument()
    expect(screen.queryByText(ACTOR_ID)).not.toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Incident lifecycle steps' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start work' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Resolve incident' })).not.toBeInTheDocument()
  })

  it('starts work through the only valid Open transition and refreshes the detail', async () => {
    const user = userEvent.setup()
    getIncidentById.mockResolvedValueOnce(record('Open')).mockResolvedValueOnce(record('In Progress'))
    render(<Harness />)
    await screen.findByRole('heading', { level: 1, name: 'Database connection pool exhausted' })
    expect(screen.getAllByText('Not recorded')).toHaveLength(2)
    expect(screen.getAllByText('Not recorded')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Start work' }))
    expect(updateIncidentStatus).toHaveBeenCalledWith(INCIDENT_ID, { status: 'In Progress' })
    expect(await screen.findByText('Work started successfully.')).toBeInTheDocument()
    expect(getIncidentById).toHaveBeenCalledTimes(2)
  })

  it('requires trimmed resolution notes and sends the exact Resolved payload', async () => {
    const user = userEvent.setup()
    getIncidentById.mockResolvedValueOnce(record('In Progress')).mockResolvedValueOnce(record('Resolved'))
    updateIncidentStatus.mockResolvedValueOnce(record('Resolved'))
    render(<Harness />)
    await screen.findByRole('heading', { level: 1, name: 'Database connection pool exhausted' })
    await user.click(screen.getByRole('button', { name: 'Resolve incident' }))
    const resolutionDialog = within(screen.getByRole('dialog'))
    await user.click(resolutionDialog.getByRole('button', { name: 'Resolve incident' }))
    expect(await screen.findByText('Resolution notes are required.')).toBeInTheDocument()
    const notes = within(screen.getByRole('dialog')).getByLabelText(/^Resolution notes/)
    await user.type(notes, '  Scaled pool capacity and verified recovery.  ')
    await user.click(resolutionDialog.getByRole('button', { name: 'Resolve incident' }))
    expect(updateIncidentStatus).toHaveBeenCalledWith(INCIDENT_ID, {
      status: 'Resolved',
      resolutionNotes: 'Scaled pool capacity and verified recovery.',
    })
    expect(await screen.findByText('Incident resolved successfully.')).toBeInTheDocument()
    expect(getIncidentById).toHaveBeenCalledTimes(2)
  })

  it('disables duplicate Start Work requests while a transition is pending', async () => {
    let finishTransition
    updateIncidentStatus.mockImplementation(() => new Promise((resolve) => { finishTransition = resolve }))
    const user = userEvent.setup()
    render(<Harness />)
    await screen.findByRole('heading', { level: 1, name: 'Database connection pool exhausted' })
    await user.click(screen.getByRole('button', { name: 'Start work' }))
    expect(screen.getByRole('button', { name: 'Start work' })).toBeDisabled()
    expect(updateIncidentStatus).toHaveBeenCalledTimes(1)
    await act(async () => finishTransition(record('In Progress')))
    expect(await screen.findByText('Work started successfully.')).toBeInTheDocument()
  })

  it('explains lifecycle conflicts and supports explicit refresh without retrying the mutation', async () => {
    const user = userEvent.setup()
    updateIncidentStatus.mockRejectedValueOnce({ status: 409 })
    render(<Harness />)
    await screen.findByRole('heading', { level: 1, name: 'Database connection pool exhausted' })
    await user.click(screen.getByRole('button', { name: 'Start work' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/incident may have changed/i)
    expect(updateIncidentStatus).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Refresh details' }))
    expect(getIncidentById).toHaveBeenCalledTimes(2)
    expect(updateIncidentStatus).toHaveBeenCalledTimes(1)
  })

  it('shows a temporary network failure and does not retry a transition automatically', async () => {
    const user = userEvent.setup()
    updateIncidentStatus.mockRejectedValueOnce(new Error('offline'))
    render(<Harness />)
    await screen.findByRole('heading', { level: 1, name: 'Database connection pool exhausted' })
    await user.click(screen.getByRole('button', { name: 'Start work' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to reach CloudOps Tracker')
    expect(updateIncidentStatus).toHaveBeenCalledTimes(1)
  })

  it('shows a recoverable not-found state', async () => {
    const user = userEvent.setup()
    getIncidentById.mockRejectedValueOnce({ status: 404 }).mockResolvedValueOnce(record())
    render(<Harness />)
    expect(await screen.findByRole('heading', { name: 'Incident not found' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Database connection pool exhausted' })).toBeInTheDocument()
  })

  it('does not display a pending account response after an account switch', async () => {
    let resolveOwnerA
    getIncidentById.mockImplementationOnce(() => new Promise((resolve) => { resolveOwnerA = resolve }))
      .mockResolvedValueOnce(record('In Progress', { title: 'Owner B incident' }))
    const view = render(<Harness userId="owner-a" />)
    await waitFor(() => expect(getIncidentById).toHaveBeenCalledTimes(1))
    const signal = getIncidentById.mock.calls[0][1].signal
    view.rerender(<Harness userId="owner-b" />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Owner B incident' })).toBeInTheDocument()
    expect(signal.aborted).toBe(true)
    await act(async () => resolveOwnerA(record('Open', { title: 'Owner A private incident' })))
    expect(screen.queryByText('Owner A private incident')).not.toBeInTheDocument()
  })
})
