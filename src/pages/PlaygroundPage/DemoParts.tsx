import type { ReactNode } from 'react'

/** A labelled row of component instances inside a demo (one variant or state per row). */
export function Variant({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="font-mono text-xs text-faint">{label}</span>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

/** Small read-out of demo state (e.g. the value a Command selected). */
export function Readout({ children }: { children: ReactNode }) {
  return <p className="m-0 font-mono text-xs text-muted">{children}</p>
}

/** Placeholder paragraphs for overlay demos, long enough to scroll on a phone. */
export function PlaceholderText({ paragraphs = 3 }: { paragraphs?: number }) {
  return (
    <div className="flex flex-col gap-3 text-sm text-muted">
      {Array.from({ length: paragraphs }, (_, index) => (
        <p key={index} className="m-0">
          Placeholder paragraph {index + 1}. Lorem ipsum dolor sit amet, consectetur adipiscing
          elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim
          veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
        </p>
      ))}
    </div>
  )
}
