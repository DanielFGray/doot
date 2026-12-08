import { describe, expect, it } from 'vitest'
import {
  DENSITY_COOKIE,
  THEME_COOKIE,
  densityInput,
  nextTheme,
  parsePrefs,
  prefCookie,
  themeInput,
} from './prefs'

describe('parsePrefs', () => {
  it('defaults to following the system with compact rows', () => {
    expect(parsePrefs(null)).toEqual({ theme: null, density: 'compact' })
  })

  it('reads both cookies among others', () => {
    const header = `a=1; ${THEME_COOKIE}=dark; ${DENSITY_COOKIE}=cards; b=2`
    expect(parsePrefs(header)).toEqual({ theme: 'dark', density: 'cards' })
  })

  it('ignores unknown values and malformed encoding', () => {
    expect(parsePrefs(`${THEME_COOKIE}=purple; ${DENSITY_COOKIE}=%E0%A4%A`)).toEqual({
      theme: null,
      density: 'compact',
    })
  })

  it('uses the first cookie when a name repeats', () => {
    expect(parsePrefs(`${THEME_COOKIE}=light; ${THEME_COOKIE}=dark`).theme).toBe('light')
  })
})

describe('prefCookie', () => {
  it('sets a year-long cookie scoped to the whole site', () => {
    expect(prefCookie(THEME_COOKIE, 'dark')).toBe(
      `${THEME_COOKIE}=dark; Path=/; SameSite=Lax; Max-Age=31536000`,
    )
  })

  it('expires the cookie for a null value', () => {
    expect(prefCookie(THEME_COOKIE, null)).toContain('Max-Age=0')
  })
})

describe('nextTheme', () => {
  it('cycles light, dark, system', () => {
    expect(nextTheme(null)).toBe('light')
    expect(nextTheme('light')).toBe('dark')
    expect(nextTheme('dark')).toBeNull()
  })
})

describe('form input', () => {
  it('maps "system" to a cleared override and rejects junk', () => {
    expect(themeInput('system')).toBeNull()
    expect(themeInput('dark')).toBe('dark')
    expect(themeInput('x')).toBeUndefined()
    expect(themeInput(null)).toBeUndefined()
    expect(densityInput('cards')).toBe('cards')
    expect(densityInput('x')).toBeUndefined()
  })
})
