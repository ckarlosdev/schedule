/**
 * Dev-only component gallery at /__playground (design.md Decision 14). Each Atomic Design level is
 * a section with one anchored sub-section per component, showing its variants and states. Later
 * groups add their level in registry.ts. App.tsx registers the route only in development.
 */
import { LEVELS } from './registry'

const NAV_LINK_CLASS =
  'inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-[13px] whitespace-nowrap hover:bg-surface-2 md:min-h-8'

export default function PlaygroundPage() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-5xl flex-col gap-1 px-4 pt-6 pb-3 md:px-8">
        <h1 className="m-0 text-xl font-bold">Component playground</h1>
        <p className="m-0 text-[13px] text-muted">
          Development only. Compare each component against prototype/index.html.
        </p>
      </header>

      <nav
        aria-label="Playground sections"
        className="sticky top-0 z-10 border-y border-border bg-bg/90 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-2 md:px-8">
          {LEVELS.map((level) => (
            <div key={level.id} className="flex items-center gap-1 overflow-x-auto md:flex-wrap">
              <a href={`#${level.id}`} className={`${NAV_LINK_CLASS} font-bold text-text`}>
                {level.title}
              </a>
              {level.demos.map((demo) => (
                <a key={demo.id} href={`#${level.id}-${demo.id}`} className={`${NAV_LINK_CLASS} text-muted`}>
                  {demo.title}
                </a>
              ))}
            </div>
          ))}
        </div>
      </nav>

      <main className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-6 md:px-8">
        {LEVELS.map((level) => (
          <section
            key={level.id}
            id={level.id}
            aria-labelledby={`${level.id}-heading`}
            className="flex scroll-mt-32 flex-col gap-4"
          >
            <h2 id={`${level.id}-heading`} className="m-0 text-lg font-bold">
              {level.title}
            </h2>
            {level.demos.map(({ id, title, note, Component }) => (
              <section
                key={id}
                id={`${level.id}-${id}`}
                aria-labelledby={`${level.id}-${id}-heading`}
                className="flex scroll-mt-32 flex-col gap-4 rounded-card border border-border bg-surface p-4"
              >
                <div className="flex flex-col gap-0.5">
                  <h3 id={`${level.id}-${id}-heading`} className="m-0 text-base font-semibold">
                    {title}
                  </h3>
                  {note && <p className="m-0 text-xs text-faint">{note}</p>}
                </div>
                <Component />
              </section>
            ))}
          </section>
        ))}
      </main>
    </div>
  )
}
