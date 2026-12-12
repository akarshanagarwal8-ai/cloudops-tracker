import { LaptopMinimal, Moon, Sun } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme.js'

const themeIcons = {
  system: LaptopMinimal,
  light: Sun,
  dark: Moon,
}

const nextTheme = {
  system: 'Light',
  light: 'Dark',
  dark: 'System',
}

export function ThemeToggle() {
  const { preference, cycleTheme } = useTheme()
  const Icon = themeIcons[preference]

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={cycleTheme}
      aria-label={`Current theme: ${preference}. Change to ${nextTheme[preference]} theme.`}
      title={`Theme: ${preference}`}
    >
      <Icon size={17} aria-hidden="true" />
      <span className="theme-toggle__label">{preference}</span>
    </button>
  )
}
