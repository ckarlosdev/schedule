import type { ReactNode } from 'react'

export interface AppShellProps {
  /** The page header (the AppHeader organism), kept on screen while the page scrolls. */
  header: ReactNode
  /** The page content, rendered inside the app's only `<main>`. */
  children: ReactNode
}

/**
 * Page frame (prototype `.app`): a sticky header slot (prototype `.app-header`, sticky at top 0,
 * z-index 20) above the `<main>` content area (prototype `.main`).
 *
 * Phone safe areas (the page sets `viewport-fit=cover`):
 * - top: an opaque strip in the background color sits above the header, so scrolled content never
 *   shows behind the status bar. The header keeps its own translucent background below it;
 * - left and right: the shell is inset for landscape phones with a notch;
 * - bottom: `<main>` keeps 24px clear of the home indicator. The prototype's 90px only made room
 *   for its floating inspector.
 */
export function AppShell({ header, children }: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <div className="sticky top-0 z-20">
        <div aria-hidden="true" className="h-[env(safe-area-inset-top)] bg-bg" />
        {header}
      </div>
      <main className="flex-1 px-3 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] md:px-5 md:pt-4">
        {children}
      </main>
    </div>
  )
}
