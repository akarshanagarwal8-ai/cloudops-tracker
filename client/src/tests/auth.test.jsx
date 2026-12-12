import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiRequestError } from '@/services/apiClient.js'
import { AuthProvider } from '@/features/auth/AuthProvider.jsx'
import { LoginPage, RegistrationPage } from '@/features/auth/AuthPages.jsx'
import { useAuth } from '@/features/auth/useAuth.js'
import { getCurrentUser, loginAccount, registerAccount } from '@/features/auth/authApi.js'
import { clearSession, getSession, saveSession } from '@/features/auth/sessionStore.js'
import { GuestOnlyRoute, NotFoundPage, ProtectedRoute, RootRedirect } from '@/components/layout/RouteGuards.jsx'

vi.mock('@/features/auth/authApi.js', () => ({
  getCurrentUser: vi.fn(),
  loginAccount: vi.fn(),
  registerAccount: vi.fn(),
}))

const user = { id: 'user-123', name: 'Ada Lovelace', email: 'ada@example.com' }
const session = { user, accessToken: 'isolated-test-token' }

function ProtectedContent() {
  const { logout, user: currentUser } = useAuth()
  return (
    <main>
      <h1>Protected workspace</h1>
      <p>{currentUser?.name}</p>
      <button type="button" onClick={logout}>Sign out</button>
    </main>
  )
}

function AuthHarness({ initialEntry = '/login' }) {
  return (
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route element={<GuestOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegistrationPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<ProtectedContent />} />
            <Route path="/target" element={<h1>Requested destination</h1>} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  )
}

beforeEach(() => {
  clearSession()
  vi.clearAllMocks()
  getCurrentUser.mockResolvedValue(user)
})

describe('authentication routes and session state', () => {
  it('submits normalized credentials and establishes a login session', async () => {
    const client = userEvent.setup()
    loginAccount.mockResolvedValue(session)
    render(<AuthHarness />)

    await screen.findByRole('heading', { name: 'Welcome back' })
    await client.type(screen.getByRole('textbox', { name: 'Work email' }), '  ADA@EXAMPLE.COM ')
    await client.type(screen.getByLabelText(/Password/), 'correct-horse')
    await client.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: 'Protected workspace' })).toBeInTheDocument()
    expect(loginAccount).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'correct-horse' })
    expect(getSession()).toEqual(session)
  })

  it('registers with normalized name and email, then signs the user in', async () => {
    const client = userEvent.setup()
    registerAccount.mockResolvedValue(session)
    render(<AuthHarness initialEntry="/register" />)

    await screen.findByRole('heading', { name: 'Create your account' })
    await client.type(screen.getByRole('textbox', { name: 'Full name' }), '  Ada Lovelace  ')
    await client.type(screen.getByRole('textbox', { name: 'Work email' }), ' ADA@EXAMPLE.COM ')
    await client.type(screen.getByLabelText(/Password/), 'correct-horse')
    await client.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { name: 'Protected workspace' })).toBeInTheDocument()
    expect(registerAccount).toHaveBeenCalledWith({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' })
  })

  it('shows client validation errors and enforces bcrypt UTF-8 byte limit', async () => {
    const client = userEvent.setup()
    render(<AuthHarness initialEntry="/register" />)
    await screen.findByRole('heading', { name: 'Create your account' })
    await client.type(screen.getByRole('textbox', { name: 'Full name' }), '   ')
    await client.type(screen.getByRole('textbox', { name: 'Work email' }), 'not-an-email')
    await client.type(screen.getByLabelText(/Password/), '😀'.repeat(19))
    await client.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Name is required.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Password must not exceed 72 UTF-8 bytes.')).toBeInTheDocument()
    expect(registerAccount).not.toHaveBeenCalled()
  })

  it('toggles password visibility with an accessible state', async () => {
    const client = userEvent.setup()
    render(<AuthHarness />)
    await screen.findByRole('heading', { name: 'Welcome back' })
    const password = screen.getByLabelText(/Password/)
    expect(password).toHaveAttribute('type', 'password')
    await client.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows an accessible invalid-credentials message and preserves fields after failure', async () => {
    const client = userEvent.setup()
    loginAccount.mockRejectedValue(new ApiRequestError({ status: 401, message: 'Invalid email or password' }))
    render(<AuthHarness />)
    await screen.findByRole('heading', { name: 'Welcome back' })
    const email = screen.getByRole('textbox', { name: 'Work email' })
    await client.type(email, 'ada@example.com')
    await client.type(screen.getByLabelText(/Password/), 'incorrect-password')
    await client.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
    expect(email).toHaveValue('ada@example.com')
    expect(getSession()).toBeNull()
    expect(window.sessionStorage.getItem('cloudops-session')).toBeNull()
  })

  it('ignores duplicate form submissions while a login request is pending', async () => {
    const client = userEvent.setup()
    let finishLogin
    loginAccount.mockImplementation(() => new Promise((resolve) => { finishLogin = resolve }))
    render(<AuthHarness />)
    await screen.findByRole('heading', { name: 'Welcome back' })
    await client.type(screen.getByRole('textbox', { name: 'Work email' }), 'ada@example.com')
    await client.type(screen.getByLabelText(/Password/), 'correct-horse')
    const form = screen.getByRole('button', { name: 'Sign in' }).closest('form')
    fireEvent.submit(form)
    const pendingButton = await screen.findByRole('button', { name: 'Signing in' })
    expect(pendingButton).toBeDisabled()
    fireEvent.submit(form)

    await waitFor(() => expect(loginAccount).toHaveBeenCalledOnce())
    finishLogin(session)
    expect(await screen.findByRole('heading', { name: 'Protected workspace' })).toBeInTheDocument()
  })

  it.each([
    [409, 'An account with this email already exists.'],
    [429, 'Too many attempts. Wait a moment before trying again.'],
    [503, 'CloudOps Tracker is temporarily unavailable. Try again shortly.'],
  ])('maps registration API status %s to a useful message', async (status, message) => {
    const client = userEvent.setup()
    registerAccount.mockRejectedValue(new ApiRequestError({ status, message: 'backend detail' }))
    render(<AuthHarness initialEntry="/register" />)
    await screen.findByRole('heading', { name: 'Create your account' })
    await client.type(screen.getByRole('textbox', { name: 'Full name' }), 'Ada Lovelace')
    await client.type(screen.getByRole('textbox', { name: 'Work email' }), 'ada@example.com')
    await client.type(screen.getByLabelText(/Password/), 'correct-horse')
    await client.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('explains missing API configuration without discarding form input', async () => {
    const client = userEvent.setup()
    loginAccount.mockRejectedValue(new ApiRequestError({
      code: 'CLIENT_CONFIGURATION',
      message: 'VITE_API_BASE_URL is missing. Set it in client/.env.local.',
    }))
    render(<AuthHarness />)
    await screen.findByRole('heading', { name: 'Welcome back' })
    const email = screen.getByRole('textbox', { name: 'Work email' })
    await client.type(email, 'ada@example.com')
    await client.type(screen.getByLabelText(/Password/), 'correct-horse')
    await client.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('VITE_API_BASE_URL is missing')
    expect(email).toHaveValue('ada@example.com')
    expect(getSession()).toBeNull()
  })

  it('redirects protected routes to login and safely returns after login', async () => {
    const client = userEvent.setup()
    loginAccount.mockResolvedValue(session)
    render(<AuthHarness initialEntry="/target?tab=recent" />)
    await screen.findByRole('heading', { name: 'Welcome back' })
    await client.type(screen.getByRole('textbox', { name: 'Work email' }), 'ada@example.com')
    await client.type(screen.getByLabelText(/Password/), 'correct-horse')
    await client.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { name: 'Requested destination' })).toBeInTheDocument()
  })

  it('redirects the root route to the guest entry page', async () => {
    render(<AuthHarness initialEntry="/" />)
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })

  it('renders a useful page for unknown routes', async () => {
    render(<AuthHarness initialEntry="/not-a-route" />)
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('restores a saved session only after verifying identity with /me', async () => {
    saveSession(session)
    render(<AuthHarness initialEntry="/dashboard" />)
    expect(await screen.findByRole('heading', { name: 'Protected workspace' })).toBeInTheDocument()
    expect(getCurrentUser).toHaveBeenCalledOnce()
  })

  it('clears an expired session and redirects to login', async () => {
    saveSession(session)
    getCurrentUser.mockRejectedValue(new ApiRequestError({ status: 401, message: 'Authentication required' }))
    render(<AuthHarness initialEntry="/dashboard" />)
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(getSession()).toBeNull()
  })

  it.each([
    ['network failure', new ApiRequestError({ message: 'network unavailable' })],
    ['server failure', new ApiRequestError({ status: 503, message: 'service unavailable' })],
  ])('blocks protected content during %s and permits recovery on retry', async (_label, verificationError) => {
    const client = userEvent.setup()
    saveSession(session)
    getCurrentUser.mockRejectedValueOnce(verificationError)
      .mockResolvedValueOnce(user)
    render(<AuthHarness initialEntry="/dashboard" />)
    expect(await screen.findByRole('heading', { name: 'We could not reach the service.' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Protected workspace' })).not.toBeInTheDocument()
    expect(getSession()).toEqual(session)
    await client.click(screen.getByRole('button', { name: 'Retry verification' }))
    expect(await screen.findByRole('heading', { name: 'Protected workspace' })).toBeInTheDocument()
    expect(getCurrentUser).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['access is denied', () => Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get() { throw new DOMException('Storage access denied', 'SecurityError') },
    })],
    ['writes fail', () => {
      const storage = window.sessionStorage
      Object.defineProperty(window, 'sessionStorage', {
        configurable: true,
        value: {
          getItem: storage.getItem.bind(storage),
          setItem() { throw new DOMException('Storage writes denied', 'SecurityError') },
          removeItem: storage.removeItem.bind(storage),
        },
      })
    }],
  ])('keeps login and logout functional when sessionStorage %s', async (_failure, denyStorage) => {
    const client = userEvent.setup()
    const storageDescriptor = Object.getOwnPropertyDescriptor(window, 'sessionStorage')
    loginAccount.mockResolvedValue(session)
    denyStorage()

    try {
      render(<AuthHarness />)
      await screen.findByRole('heading', { name: 'Welcome back' })
      await client.type(screen.getByRole('textbox', { name: 'Work email' }), 'ada@example.com')
      await client.type(screen.getByLabelText(/Password/), 'correct-horse')
      await client.click(screen.getByRole('button', { name: 'Sign in' }))

      expect(await screen.findByRole('heading', { name: 'Protected workspace' })).toBeInTheDocument()
      expect(await screen.findByRole('status')).toHaveTextContent('Refreshing this page may end your session.')
      expect(getSession()).toEqual(session)
      expect(window.localStorage.getItem('cloudops-session')).toBeNull()

      await client.click(screen.getByRole('button', { name: 'Sign out' }))
      expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
      expect(getSession()).toBeNull()
    } finally {
      Object.defineProperty(window, 'sessionStorage', storageDescriptor)
    }
  })

  it('logs out and clears the tab session', async () => {
    const client = userEvent.setup()
    saveSession(session)
    render(<AuthHarness initialEntry="/dashboard" />)
    await screen.findByRole('heading', { name: 'Protected workspace' })
    await client.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    await waitFor(() => expect(getSession()).toBeNull())
  })

  it('does not restore a stale verification response after logout', async () => {
    let resolveProfile
    getCurrentUser.mockImplementation(() => new Promise((resolve) => { resolveProfile = resolve }))
    saveSession(session)
    const { rerender } = render(<AuthHarness initialEntry="/dashboard" />)
    await waitFor(() => expect(getCurrentUser).toHaveBeenCalled())
    clearSession()
    resolveProfile(user)
    rerender(<AuthHarness initialEntry="/dashboard" />)
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(getSession()).toBeNull()
  })
})
