import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '@/features/auth/AuthContext.js'
import { IncidentsPage } from '@/pages/IncidentsPage.jsx'
import { createIncident, deleteIncident, getIncidentById, getIncidents, updateIncidentMetadata } from '@/features/incidents/incidentApi.js'

vi.mock('@/features/incidents/incidentApi.js', async (importOriginal) => {
  const original = await importOriginal()
  return {
    ...original,
    createIncident: vi.fn(),
    deleteIncident: vi.fn(),
    getIncidentById: vi.fn(),
    getIncidents: vi.fn(),
    updateIncidentMetadata: vi.fn(),
  }
})

const item = (overrides = {}) => ({
  id: '64a000000000000000000001',
  referenceId: 'INC-20261211-A1B2C3D4',
  title: 'API gateway latency in eu-west',
  category: 'Network',
  priority: 'Critical',
  status: 'In Progress',
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T11:00:00.000Z',
  ...overrides,
})

const result = (incidents = [item()], pagination = {}) => ({
  incidents,
  pagination: {
    page: 1,
    limit: 20,
    totalItems: incidents.length,
    totalPages: incidents.length ? 1 : 0,
    hasNextPage: false,
    hasPreviousPage: false,
    ...pagination,
  },
})

const dialogField = (label) => within(screen.getByRole('dialog')).getByLabelText(new RegExp(`^${label}`))

function Harness({ userId = 'owner-a' }) {
  return (
    <AuthContext.Provider value={{ user: { id: userId }, status: 'authenticated' }}>
      <MemoryRouter><IncidentsPage /></MemoryRouter>
    </AuthContext.Provider>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  getIncidents.mockResolvedValue(result())
  createIncident.mockResolvedValue(item())
  getIncidentById.mockResolvedValue({ ...item(), description: 'Requests to the gateway have become unusually slow.' })
  updateIncidentMetadata.mockResolvedValue(item())
  deleteIncident.mockResolvedValue(true)
})

describe('incident management list', () => {
  it('renders server incidents and sends authenticated default query parameters', async () => {
    render(<Harness />)
    expect(await screen.findAllByText('INC-20261211-A1B2C3D4')).toHaveLength(2)
    expect(screen.getAllByText('API gateway latency in eu-west')).toHaveLength(2)
    expect(document.querySelectorAll('.incident-table .badge')).toHaveLength(2)
    expect(getIncidents).toHaveBeenCalledWith({ page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' }, { signal: expect.any(AbortSignal) })
    expect(screen.getAllByRole('link', { name: 'INC-20261211-A1B2C3D4' }).every((link) => link.getAttribute('href') === '/incidents/64a000000000000000000001')).toBe(true)
  })

  it('debounces search and sends exact filter, sorting, and pagination query parameters', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')

    await user.type(screen.getByRole('searchbox', { name: 'Search incidents' }), 'gateway')
    await user.selectOptions(screen.getByLabelText('Status'), 'Open')
    await user.selectOptions(screen.getByLabelText('Priority'), 'Critical')
    await user.selectOptions(screen.getByLabelText('Category'), 'Network')
    await user.selectOptions(screen.getByLabelText('Sort by'), 'priority')
    await user.click(screen.getByRole('button', { name: 'Sort ascending' }))
    await waitFor(() => expect(getIncidents).toHaveBeenCalledWith({ search: 'gateway', status: 'Open', priority: 'Critical', category: 'Network', page: 1, limit: 20, sortBy: 'priority', sortOrder: 'asc' }, { signal: expect.any(AbortSignal) }), { timeout: 3000 })

    await user.selectOptions(screen.getByLabelText('Rows per page'), '10')
    await waitFor(() => expect(getIncidents).toHaveBeenLastCalledWith({ search: 'gateway', status: 'Open', priority: 'Critical', category: 'Network', page: 1, limit: 10, sortBy: 'priority', sortOrder: 'asc' }, { signal: expect.any(AbortSignal) }))
  })

  it('supports previous and next server pagination and disables unavailable directions', async () => {
    const user = userEvent.setup()
    getIncidents.mockResolvedValueOnce(result([item()], { totalItems: 31, totalPages: 2, hasNextPage: true }))
      .mockResolvedValueOnce(result([item({ id: '64a000000000000000000002', referenceId: 'INC-20261212-B1B2C3D4' })], { page: 2, totalItems: 31, totalPages: 2, hasNextPage: false, hasPreviousPage: true }))
    render(<Harness />)
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Incident pages' })).toHaveTextContent('Page 1 of 2'))
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Incident pages' })).toHaveTextContent('Page 2 of 2'))
    expect(getIncidents).toHaveBeenLastCalledWith({ page: 2, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' }, { signal: expect.any(AbortSignal) })
  })

  it('distinguishes an empty workspace from filters with no matching results', async () => {
    getIncidents.mockResolvedValue(result([]))
    const user = userEvent.setup()
    render(<Harness />)
    expect(await screen.findByText('No incidents yet')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Priority'), 'High')
    expect(await screen.findByText('No matching incidents')).toBeInTheDocument()
  })

  it('shows loading, recovers from API errors, and preserves retry behavior', async () => {
    const user = userEvent.setup()
    getIncidents.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValueOnce(result())
    render(<Harness />)
    expect(screen.getByRole('status', { name: 'Loading incidents' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findAllByText('API gateway latency in eu-west')).toHaveLength(2)
    expect(getIncidents).toHaveBeenCalledTimes(2)
  })

  it('refreshes existing results and marks them stale if refresh fails', async () => {
    const user = userEvent.setup()
    getIncidents.mockResolvedValueOnce(result()).mockRejectedValueOnce(new Error('temporary failure'))
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(await screen.findByText(/Could not refresh the latest results/)).toBeInTheDocument()
    expect(screen.getAllByText('API gateway latency in eu-west')).toHaveLength(2)
    expect(getIncidents).toHaveBeenCalledTimes(2)
  })

  it('does not display a late response after filters change', async () => {
    let resolveFirst
    getIncidents.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve }))
      .mockResolvedValueOnce(result([item({ title: 'Filtered server incident' })]))
    const user = userEvent.setup()
    render(<Harness />)
    await waitFor(() => expect(getIncidents).toHaveBeenCalledTimes(1))
    const oldSignal = getIncidents.mock.calls[0][1].signal
    await user.selectOptions(screen.getByLabelText('Status'), 'Open')
    expect(await screen.findAllByText('Filtered server incident')).toHaveLength(2)
    expect(oldSignal.aborted).toBe(true)
    resolveFirst(result([item({ title: 'Late stale incident' })]))
    await waitFor(() => expect(screen.queryByText('Late stale incident')).not.toBeInTheDocument())
  })

  it('clears prior-account records while loading after an account switch', async () => {
    const view = render(<Harness userId="owner-a" />)
    expect(await screen.findAllByText('API gateway latency in eu-west')).toHaveLength(2)
    getIncidents.mockResolvedValueOnce(result([item({ title: 'Owner B incident' })]))
    view.rerender(<Harness userId="owner-b" />)
    expect(await screen.findAllByText('Owner B incident')).toHaveLength(2)
    expect(screen.queryAllByText('API gateway latency in eu-west')).toHaveLength(0)
  })

  it('offers recovery for an out-of-range page', async () => {
    const user = userEvent.setup()
    getIncidents.mockResolvedValueOnce(result([item()], { page: 1, totalItems: 21, totalPages: 2, hasNextPage: true }))
      .mockResolvedValueOnce(result([], { page: 2, totalItems: 11, totalPages: 1, hasPreviousPage: true }))
      .mockResolvedValueOnce(result([item()], { page: 1, totalItems: 11, totalPages: 1 }))
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Incident pages' })).toHaveTextContent('Page 2 of 1'))
    expect(await screen.findByText('No incidents on this page')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Go to last page' }))
    await waitFor(() => expect(getIncidents).toHaveBeenLastCalledWith({ page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' }, { signal: expect.any(AbortSignal) }))
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Incident pages' })).toHaveTextContent('Page 1 of 1'))
  })

  it('validates and creates an incident with trimmed allowlisted fields, then refreshes the list', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'New Incident' }))
    expect(screen.getByRole('dialog', { name: /Create incident/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create incident' }))
    expect(await screen.findByText('Title must be at least 5 characters.')).toBeInTheDocument()
    expect(screen.getByText('Description must be at least 10 characters.')).toBeInTheDocument()

    await user.type(dialogField('Title'), '  API outage in region  ')
    await user.type(dialogField('Description'), '  Requests are timing out across the primary region.  ')
    await user.selectOptions(dialogField('Category'), 'Network')
    await user.selectOptions(dialogField('Priority'), 'High')
    await user.click(screen.getByRole('button', { name: 'Create incident' }))

    await screen.findByText('Incident created successfully.')
    expect(createIncident).toHaveBeenCalledWith({
      title: 'API outage in region',
      description: 'Requests are timing out across the primary region.',
      category: 'Network',
      priority: 'High',
    })
    expect(createIncident.mock.calls[0][0]).not.toHaveProperty('status')
    expect(getIncidents).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('prevents duplicate create submissions while the server request is pending', async () => {
    let finishCreate
    createIncident.mockImplementation(() => new Promise((resolve) => { finishCreate = resolve }))
    const user = userEvent.setup()
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'New Incident' }))
    await user.type(dialogField('Title'), 'API outage in region')
    await user.type(dialogField('Description'), 'Requests are timing out across the primary region.')
    await user.click(screen.getByRole('button', { name: 'Create incident' }))
    expect(screen.getByRole('button', { name: 'Creating incident' })).toBeDisabled()
    expect(createIncident).toHaveBeenCalledTimes(1)
    await act(async () => finishCreate(item()))
    expect(await screen.findByText('Incident created successfully.')).toBeInTheDocument()
  })

  it('loads current details before editing and submits only editable metadata', async () => {
    let resolveDetails
    getIncidentById.mockImplementationOnce(() => new Promise((resolve) => { resolveDetails = resolve }))
    const user = userEvent.setup()
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'Edit API gateway latency in eu-west' }))
    expect(await screen.findByRole('dialog', { name: /Edit incident/ })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Loading incident details')
    await act(async () => resolveDetails({ ...item(), description: 'Requests to the gateway have become unusually slow.' }))
    expect(getIncidentById).toHaveBeenCalledWith(item().id, { signal: expect.any(AbortSignal) })
    expect(dialogField('Description')).toHaveValue('Requests to the gateway have become unusually slow.')
    await user.clear(dialogField('Title'))
    await user.type(dialogField('Title'), 'Gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Incident details updated successfully.')).toBeInTheDocument()
    expect(updateIncidentMetadata).toHaveBeenCalledWith(item().id, {
      title: 'Gateway latency in eu-west',
      description: 'Requests to the gateway have become unusually slow.',
      category: 'Network',
      priority: 'Critical',
    })
    expect(updateIncidentMetadata.mock.calls[0][1]).not.toHaveProperty('createdBy')
    expect(getIncidents).toHaveBeenCalledTimes(2)
  })

  it('handles a missing edit record and allows retrying the detail request', async () => {
    const user = userEvent.setup()
    getIncidentById.mockRejectedValueOnce({ status: 404 })
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'Edit API gateway latency in eu-west' }))
    expect(await screen.findByText('This incident is no longer available.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText(/^Title/)).toHaveValue('API gateway latency in eu-west')
  })

  it('requires delete confirmation, keeps cancel safe, and deletes only after confirmation', async () => {
    let finishDelete
    deleteIncident.mockImplementation(() => new Promise((resolve) => { finishDelete = resolve }))
    const user = userEvent.setup()
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')
    const trigger = screen.getByRole('button', { name: 'Delete API gateway latency in eu-west' })
    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: /Delete incident/ })).toHaveTextContent('INC-20261211-A1B2C3D4')
    expect(screen.getByRole('dialog')).toHaveTextContent('permanently deletes')
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(deleteIncident).not.toHaveBeenCalled()

    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'Delete permanently' }))
    expect(screen.getByRole('button', { name: 'Deleting incident' })).toBeDisabled()
    expect(screen.getAllByText('API gateway latency in eu-west')).toHaveLength(2)
    expect(deleteIncident).toHaveBeenCalledTimes(1)
    await act(async () => finishDelete(true))
    expect(await screen.findByText('Incident deleted permanently.')).toBeInTheDocument()
    expect(deleteIncident).toHaveBeenCalledWith(item().id)
    expect(getIncidents).toHaveBeenCalledTimes(2)
  })

  it('shows safe recovery for mutation rate limiting', async () => {
    const user = userEvent.setup()
    createIncident.mockRejectedValueOnce({ status: 429 })
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'New Incident' }))
    await user.type(dialogField('Title'), 'API outage in region')
    await user.type(dialogField('Description'), 'Requests are timing out across the primary region.')
    await user.click(screen.getByRole('button', { name: 'Create incident' }))
    expect(await screen.findByText('Too many requests. Wait a moment and try again.')).toBeInTheDocument()
    expect(dialogField('Title')).toHaveValue('API outage in region')
  })

  it('corrects the page after deleting its final record', async () => {
    const user = userEvent.setup()
    getIncidents.mockResolvedValueOnce(result([item()], { page: 1, totalItems: 21, totalPages: 2, hasNextPage: true }))
      .mockResolvedValueOnce(result([item()], { page: 2, totalItems: 21, totalPages: 2, hasPreviousPage: true }))
      .mockResolvedValueOnce(result([], { page: 2, totalItems: 20, totalPages: 1, hasPreviousPage: true }))
      .mockResolvedValueOnce(result([item({ id: '64a000000000000000000002', referenceId: 'INC-20261212-B1B2C3D4' })], { page: 1, totalItems: 20, totalPages: 1 }))
    render(<Harness />)
    await screen.findAllByText('API gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Incident pages' })).toHaveTextContent('Page 2 of 2'))
    await user.click(screen.getByRole('button', { name: 'Delete API gateway latency in eu-west' }))
    await user.click(screen.getByRole('button', { name: 'Delete permanently' }))
    await waitFor(() => expect(getIncidents).toHaveBeenLastCalledWith({ page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' }, { signal: expect.any(AbortSignal) }))
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Incident pages' })).toHaveTextContent('Page 1 of 1'))
    expect(getIncidents).toHaveBeenCalledTimes(4)
  })

  it('ignores a mutation response after the authenticated account changes', async () => {
    let finishCreate
    createIncident.mockImplementation(() => new Promise((resolve) => { finishCreate = resolve }))
    const user = userEvent.setup()
    const view = render(<Harness userId="owner-a" />)
    await screen.findAllByText('API gateway latency in eu-west')
    await user.click(screen.getByRole('button', { name: 'New Incident' }))
    await user.type(dialogField('Title'), 'API outage in region')
    await user.type(dialogField('Description'), 'Requests are timing out across the primary region.')
    await user.click(screen.getByRole('button', { name: 'Create incident' }))
    expect(createIncident).toHaveBeenCalledTimes(1)
    view.rerender(<Harness userId="owner-b" />)
    await waitFor(() => expect(getIncidents).toHaveBeenCalledTimes(2))
    await act(async () => finishCreate(item()))
    expect(screen.queryByText('Incident created successfully.')).not.toBeInTheDocument()
    expect(getIncidents).toHaveBeenCalledTimes(2)
  })
})
