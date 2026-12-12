import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '@/components/ui/Button.jsx'
import { Input } from '@/components/ui/FormField.jsx'
import { ThemeToggle } from '@/components/ui/ThemeToggle.jsx'
import { ThemeProvider } from '@/app/ThemeProvider.jsx'

function ThemeHarness() {
  const [count, setCount] = useState(0)
  return (
    <ThemeProvider>
      <ThemeToggle />
      <output>{count}</output>
      <Button onClick={() => setCount((value) => value + 1)}>Count</Button>
    </ThemeProvider>
  )
}

describe('Button', () => {
  it('fires its action and prevents clicks while disabled or loading', () => {
    const onClick = vi.fn()
    const { rerender } = render(<Button onClick={onClick}>Continue</Button>)

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(<Button onClick={onClick} loading>Saving</Button>)
    const loadingButton = screen.getByRole('button', { name: 'Saving' })
    expect(loadingButton).toBeDisabled()
    expect(loadingButton).toHaveAttribute('aria-busy', 'true')
    fireEvent.click(loadingButton)
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(<Button onClick={onClick} disabled>Unavailable</Button>)
    expect(screen.getByRole('button', { name: 'Unavailable' })).toBeDisabled()
  })
})

describe('Form fields', () => {
  it('associates labels, hints, and validation errors with the input', () => {
    render(
      <Input
        id="incident-title"
        label="Incident title"
        hint="Keep it concise."
        error="A title is required."
      />,
    )

    const input = screen.getByRole('textbox', { name: 'Incident title' })
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Keep it concise. A title is required.')
    expect(screen.getByRole('alert')).toHaveTextContent('A title is required.')
  })
})

describe('Theme preference', () => {
  it('starts with system preference, cycles themes, and persists the selection', async () => {
    const { unmount } = render(<ThemeHarness />)

    const themeButton = screen.getByRole('button', { name: /current theme: system/i })
    expect(themeButton).toBeInTheDocument()

    fireEvent.click(themeButton)
    expect(await screen.findByRole('button', { name: /current theme: light/i })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(window.localStorage.getItem('cloudops-theme')).toBe('light')

    fireEvent.click(screen.getByRole('button', { name: /current theme: light/i }))
    expect(await screen.findByRole('button', { name: /current theme: dark/i })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(window.localStorage.getItem('cloudops-theme')).toBe('dark')

    unmount()
    render(<ThemeHarness />)
    expect(screen.getByRole('button', { name: /current theme: dark/i })).toBeInTheDocument()
  })
})
