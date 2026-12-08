import { useFetchers, useRouteLoaderData } from 'react-router'
import type { loader as rootLoader } from '~/root'
import { defaultPrefs, densityInput, themeInput, type Prefs } from '~/utils/prefs'

/**
 * The display preferences for this render: the cookie values from the root
 * loader, overlaid with any change still posting to /prefs so the UI flips at once.
 */
export function usePrefs(): Prefs {
  const root = useRouteLoaderData<typeof rootLoader>('root')
  const pending = useFetchers().filter(f => f.formAction === '/prefs' && f.formData)
  let { theme, density } = root?.prefs ?? defaultPrefs
  for (const { formData } of pending) {
    theme = themeInput(formData?.get('theme')) ?? theme
    density = densityInput(formData?.get('density')) ?? density
  }
  return { theme, density }
}
