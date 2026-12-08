// Display preferences kept in cookies so the server can render the right theme
// and density on the first byte. Pure functions only; the cookie I/O lives in
// routes/prefs.ts and root.tsx.

export const themes = ['light', 'dark'] as const
export const densities = ['compact', 'cards'] as const

/** `null` means no override: the page follows `prefers-color-scheme`. */
export type Theme = (typeof themes)[number] | null
export type Density = (typeof densities)[number]
export type Prefs = { theme: Theme; density: Density }

export const THEME_COOKIE = 'doot_theme'
export const DENSITY_COOKIE = 'doot_density'
export const defaultPrefs: Prefs = { theme: null, density: 'compact' }

const ONE_YEAR = 60 * 60 * 24 * 365

export function parsePrefs(cookieHeader: string | null): Prefs {
  const jar = parseCookies(cookieHeader)
  return {
    theme: oneOf(themes, jar.get(THEME_COOKIE)) ?? defaultPrefs.theme,
    density: oneOf(densities, jar.get(DENSITY_COOKIE)) ?? defaultPrefs.density,
  }
}

/** A theme from form input: `null` for "system" (clear the override), `undefined` if invalid. */
export function themeInput(value: unknown): Theme | undefined {
  return value === 'system' ? null : (oneOf(themes, value) ?? undefined)
}

export function densityInput(value: unknown): Density | undefined {
  return oneOf(densities, value) ?? undefined
}

/** A `Set-Cookie` value for one preference. A null theme clears its cookie. */
export function prefCookie(name: string, value: string | null): string {
  const attrs = 'Path=/; SameSite=Lax'
  return value === null
    ? `${name}=; ${attrs}; Max-Age=0`
    : `${name}=${encodeURIComponent(value)}; ${attrs}; Max-Age=${ONE_YEAR}`
}

/** The next theme override when the toggle is pressed: light, dark, then back to following the system. */
export function nextTheme(theme: Theme): Theme {
  return theme === null ? 'light' : theme === 'light' ? 'dark' : null
}

function parseCookies(header: string | null): Map<string, string> {
  const jar = new Map<string, string>()
  for (const part of (header ?? '').split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    const name = part.slice(0, eq).trim()
    if (!name || jar.has(name)) continue
    try {
      jar.set(name, decodeURIComponent(part.slice(eq + 1).trim()))
    } catch {
      // A malformed value is treated as absent.
    }
  }
  return jar
}

function oneOf<const T extends string>(allowed: readonly T[], value: unknown): T | null {
  return allowed.find(a => a === value) ?? null
}
