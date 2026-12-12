import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DashboardPage } from '@/pages/DashboardPage.jsx'
import { AuthContext } from '@/features/auth/AuthContext.js'
import { getDashboardStats } from '@/features/dashboard/dashboardApi.js'

vi.mock('@/features/dashboard/dashboardApi.js', () => ({ getDashboardStats: vi.fn() }))

const sampleStats = (overrides = {}) => ({
  totalIncidents: 12,
  statusCounts: { Open: 5, 'In Progress': 3, Resolved: 4 },
  priorityCounts: { Low: 2, Medium: 3, High: 4, Critical: 3 },
  categoryCounts: { Infrastructure: 2, Network: 2, Database: 2, Security: 2, Application: 2, Other: 2 },
  criticalUnresolved: 2,
  resolutionRate: 33.33,
  averageTimeToStartHours: 2.25,
  meanTimeToResolutionHours: 11.45,
  recentIncidents: Array.from({ length: 5 }, (_, index) => ({
    id: `incident-${index + 1}`,
    referenceId: `INC-2026121${index}-A1B2C3D4`,
    title: `Cloud service alert ${index + 1}`,
    category: 'Infrastructure',
    priority: ['Critical', 'High', 'Medium', 'Low', 'Critical'][index],
    status: ['Open', 'In Progress', 'Resolved', 'Open', 'Resolved'][index],
    createdAt: `2026-12-${String(11 - index).padStart(2, '0')}T10:00:00.000Z`,
    updatedAt: `2026-12-${String(11 - index).padStart(2, '0')}T10:00:00.000Z`,
  })),
  ...overrides,
})

function DashboardHarness({ userId = 'owner-a' }) {
  return (
    <AuthContext.Provider value={{
      user: { id: userId, name: `User ${userId}`, email: `${userId}@example.com` },
      status: 'authenticated',
    }}>
      <MemoryRouter><DashboardPage /></MemoryRouter>
    </AuthContext.Provider>
  )
}

beforeEach(() => vi.clearAllMocks())

describe('live dashboard', () => {
  it('renders real response values, accessible chart summaries and recent incidents', async () => {
    getDashboardStats.mockResolvedValue(sampleStats())
    render(<DashboardHarness />)

    expect(await screen.findByText('Operations overview')).toBeInTheDocument()
    expect(await screen.findByText('Total incidents')).toBeInTheDocument()
    expect(screen.getByText('2', { selector: '.dashboard-metric__value' })).toBeInTheDocument()
    expect(screen.getByText('33.33%')).toBeInTheDocument()
    expect(screen.getByText('11.45 h')).toBeInTheDocument()
    expect(screen.getByText('2.25 h')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: /Incident status distribution.*Open: 5/ }, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /priority.*Low, Medium, High, Critical order/i })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Incidents by category.*Infrastructure: 2/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View all incidents/ })).toHaveAttribute('href', '/incidents')
    expect(screen.getByRole('link', { name: 'INC-20261210-A1B2C3D4' })).toHaveAttribute('href', '/incidents/incident-1')
    expect(screen.getAllByText(/Cloud service alert/)).toHaveLength(5)
    expect(getDashboardStats).toHaveBeenCalledWith(expect.objectContaining({ signal: expect.any(AbortSignal) }))
  })

  it('shows zero counts and labels null duration metrics as unavailable', async () => {
    getDashboardStats.mockResolvedValue(sampleStats({
      totalIncidents: 0,
      statusCounts: { Open: 0, 'In Progress': 0, Resolved: 0 },
      priorityCounts: { Low: 0, Medium: 0, High: 0, Critical: 0 },
      categoryCounts: { Infrastructure: 0, Network: 0, Database: 0, Security: 0, Application: 0, Other: 0 },
      criticalUnresolved: 0,
      resolutionRate: 0,
      averageTimeToStartHours: null,
      meanTimeToResolutionHours: null,
      recentIncidents: [],
    }))
    render(<DashboardHarness />)

    expect(await screen.findByText('0%')).toBeInTheDocument()
    expect(screen.getAllByText('Not available')).toHaveLength(2)
    expect(await screen.findAllByText('No incidents to chart yet.', {}, { timeout: 5000 })).toHaveLength(3)
    expect(screen.getByText('No incidents yet')).toBeInTheDocument()
  })

  it('shows initial skeletons and recovers from an initial error with retry', async () => {
    const client = userEvent.setup()
    getDashboardStats.mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce(sampleStats())
    render(<DashboardHarness />)

    expect(screen.getByRole('status', { name: 'Loading dashboard analytics' })).toBeInTheDocument()
    await client.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Total incidents')).toBeInTheDocument()
    expect(getDashboardStats).toHaveBeenCalledTimes(2)
  })

  it('keeps the last successful dashboard visible and marks it stale after refresh failure', async () => {
    const client = userEvent.setup()
    getDashboardStats.mockResolvedValueOnce(sampleStats())
      .mockRejectedValueOnce(new Error('service unavailable'))
    render(<DashboardHarness />)
    expect(await screen.findByText('Total incidents')).toBeInTheDocument()
    const totalBeforeRefresh = screen.getByText('12', { selector: '.dashboard-metric__value' })
    await client.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(await screen.findByText(/Refresh failed. Showing the last successfully loaded/)).toBeInTheDocument()
    expect(screen.getByText('12', { selector: '.dashboard-metric__value' })).toBe(totalBeforeRefresh)
    expect(screen.getByText(/latest refresh did not complete/)).toBeInTheDocument()
  })

  it('does not render a previous account response after an owner changes', async () => {
    let resolveFirst
    getDashboardStats.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve }))
      .mockResolvedValueOnce(sampleStats({
        totalIncidents: 3,
        criticalUnresolved: 0,
        resolutionRate: 0,
        averageTimeToStartHours: null,
        meanTimeToResolutionHours: null,
        recentIncidents: [],
      }))
    const view = render(<DashboardHarness userId="owner-a" />)
    await waitFor(() => expect(getDashboardStats).toHaveBeenCalledTimes(1))
    const firstSignal = getDashboardStats.mock.calls[0][0].signal
    view.rerender(<DashboardHarness userId="owner-b" />)
    expect(await screen.findByText('3', { selector: '.dashboard-metric__value' })).toBeInTheDocument()
    expect(firstSignal.aborted).toBe(true)

    resolveFirst(sampleStats({ totalIncidents: 99 }))
    await waitFor(() => expect(screen.queryByText('99', { selector: '.dashboard-metric__value' })).not.toBeInTheDocument())
    expect(screen.getByText('3', { selector: '.dashboard-metric__value' })).toBeInTheDocument()
  })

  it('shows a last successful refresh time and indicates an in-progress refresh', async () => {
    let finishRefresh
    getDashboardStats.mockResolvedValueOnce(sampleStats())
      .mockImplementationOnce(() => new Promise((resolve) => { finishRefresh = resolve }))
    render(<DashboardHarness />)
    expect(await screen.findByText('Total incidents')).toBeInTheDocument()
    expect(screen.getByText(/^Updated /)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(await screen.findByRole('button', { name: 'Refreshing' })).toBeDisabled()
    finishRefresh(sampleStats({ totalIncidents: 13 }))
    expect(await screen.findByText('13', { selector: '.dashboard-metric__value' })).toBeInTheDocument()
  })
})
