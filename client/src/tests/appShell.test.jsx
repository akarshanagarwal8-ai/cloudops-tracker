import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '@/components/layout/AppShell.jsx'
import { AuthContext } from '@/features/auth/AuthContext.js'
import { ThemeProvider } from '@/app/ThemeProvider.jsx'
import { PageHeader } from '@/components/ui/PageHeader.jsx'
import { COLLAPSE_KEY } from '@/components/layout/Sidebar.jsx'

const user = { id: 'user-456', name: 'Ada Lovelace', email: 'ada@example.com' }
const logout = vi.fn()

function ShellHarness({ initialEntry = '/dashboard' }) {
  return (
    <ThemeProvider>
      <AuthContext.Provider value={{ user, logout, status: 'authenticated' }}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<h2>Dashboard test content</h2>} />
              <Route path="/incidents" element={<h2>Incidents test content</h2>} />
              <Route path="/incidents/:id" element={<h2>Incident detail test content</h2>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>
  )
}

beforeEach(() => {
  window.localStorage.clear()
  vi.clearAllMocks()
})

describe('authenticated application shell', () => {
  it('collapses the desktop sidebar and restores its saved preference', async () => {
    const client = userEvent.setup()
    const first = render(<ShellHarness />)
    expect(screen.getByRole('complementary', { name: 'Primary navigation' })).toBeInTheDocument()
    await client.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute('aria-pressed', 'true')
    expect(window.localStorage.getItem(COLLAPSE_KEY)).toBe('true')
    first.unmount()

    render(<ShellHarness />)
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('title', 'Dashboard')
  })

  it('marks the active route and renders the matching title, description and breadcrumb', () => {
    render(<ShellHarness initialEntry="/incidents" />)
    expect(screen.getByRole('link', { name: 'Incidents' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: 'Incidents' })).toBeInTheDocument()
    expect(screen.getByText(/planned for Task 3.5/)).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('WorkspaceIncidents')
  })

  it('shows incident detail breadcrumbs that return to the incident console', () => {
    render(<ShellHarness initialEntry="/incidents/64a000000000000000000001" />)
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(breadcrumb).getByRole('link', { name: 'Incidents' })).toHaveAttribute('href', '/incidents')
    expect(within(breadcrumb).getByText('Incident details')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('Incident detail test content')).toBeInTheDocument()
  })

  it('supports PageHeader actions without coupling them to the shell', () => {
    render(<PageHeader title="Incident queue" description="Current work" actions={<button type="button">Export</button>} />)
    expect(screen.getByRole('heading', { name: 'Incident queue' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument()
  })

  it('opens the mobile navigation, navigates, and returns focus to its trigger', async () => {
    const client = userEvent.setup()
    render(<ShellHarness />)
    const opener = screen.getByRole('button', { name: 'Open navigation' })
    await client.click(opener)
    const dialog = screen.getByRole('dialog', { name: 'Primary navigation' })
    expect(opener).toHaveAttribute('aria-expanded', 'true')
    await client.click(within(dialog).getByRole('link', { name: 'Incidents' }))
    await screen.findByRole('heading', { level: 1, name: 'Incidents' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Primary navigation' })).not.toBeInTheDocument())
    expect(opener).toHaveAttribute('aria-expanded', 'false')
    expect(opener).toHaveFocus()
  })

  it('dismisses the mobile drawer with Escape and a click on the backdrop', async () => {
    const client = userEvent.setup()
    render(<ShellHarness />)
    const opener = screen.getByRole('button', { name: 'Open navigation' })
    await client.click(opener)
    const dialog = screen.getByRole('dialog', { name: 'Primary navigation' })
    const closeButton = within(dialog).getByRole('button', { name: 'Close navigation' })
    expect(closeButton).toHaveFocus()
    fireEvent.keyDown(closeButton, { key: 'Tab', shiftKey: true })
    const incidentsLink = within(dialog).getByRole('link', { name: 'Incidents' })
    expect(incidentsLink).toHaveFocus()
    fireEvent.keyDown(incidentsLink, { key: 'Tab' })
    expect(closeButton).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Primary navigation' })).not.toBeInTheDocument()

    await client.click(opener)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Primary navigation' })).not.toBeInTheDocument()
    expect(opener).toHaveFocus()

    await client.click(opener)
    fireEvent.mouseDown(document.querySelector('.mobile-nav__backdrop'))
    expect(screen.queryByRole('dialog', { name: 'Primary navigation' })).not.toBeInTheDocument()
  })

  it("shows the signed-in user's real name, initials and email in the profile menu", async () => {
    const client = userEvent.setup()
    render(<ShellHarness />)
    await client.click(screen.getByRole('button', { name: 'Open user menu for Ada Lovelace' }))
    const menu = screen.getByRole('menu')
    expect(menu).toHaveTextContent('Ada Lovelace')
    expect(menu).toHaveTextContent('ada@example.com')
    expect(screen.getByText('AL')).toBeInTheDocument()
  })

  it('supports menu keyboard navigation and Escape dismissal with focus restoration', async () => {
    const client = userEvent.setup()
    render(<ShellHarness />)
    const trigger = screen.getByRole('button', { name: 'Open user menu for Ada Lovelace' })
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    const signOut = await screen.findByRole('menuitem', { name: 'Sign out' })
    expect(signOut).toHaveFocus()
    fireEvent.keyDown(signOut, { key: 'Escape' })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()

    await client.click(trigger)
    await client.click(document.body)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('logs out from the user menu through AuthProvider', async () => {
    const client = userEvent.setup()
    render(<ShellHarness />)
    await client.click(screen.getByRole('button', { name: 'Open user menu for Ada Lovelace' }))
    await client.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    expect(logout).toHaveBeenCalledOnce()
  })
})
