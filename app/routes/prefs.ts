import { data } from 'react-router'
import { DENSITY_COOKIE, THEME_COOKIE, densityInput, prefCookie, themeInput } from '~/utils/prefs'
import type { Route } from './+types/prefs'

/** Resource route: stores the theme override and density in cookies. Posted by the rail and list pane. */
export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  const headers = new Headers()
  const theme = themeInput(form.get('theme'))
  if (theme !== undefined) headers.append('Set-Cookie', prefCookie(THEME_COOKIE, theme))
  const density = densityInput(form.get('density'))
  if (density !== undefined) headers.append('Set-Cookie', prefCookie(DENSITY_COOKIE, density))
  return data(null, { headers })
}
