import type { ReactNode } from 'react'

/** Page frame for the standalone pages (login, settings, forms) beside the rail. */
export function Layout({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-4xl p-4 sm:p-8">{children}</div>
}
