import type { HTMLAttributes, Ref } from 'react'
import { cx } from '../internal/cx'

export type TextVariant = 'title' | 'body' | 'caption' | 'muted'
export type TextElement = 'p' | 'span' | 'div' | 'h1' | 'h2' | 'h3'

export interface TextProps extends HTMLAttributes<HTMLElement> {
  variant?: TextVariant
  /** Element to render. Defaults to `h2` for `title` and `p` otherwise. */
  as?: TextElement
  /** The rendered element, e.g. to move focus to a heading. */
  ref?: Ref<HTMLElement>
}

const VARIANT_CLASS: Record<TextVariant, string> = {
  // Prototype `.agenda-title h2`.
  title: 'text-lg leading-tight font-bold text-text',
  body: 'text-sm text-text',
  // Prototype `.section-title` / `.sg-title`: small uppercase heading for groups of content.
  caption: 'text-[11px] leading-none font-bold tracking-[0.08em] text-faint uppercase',
  // Prototype secondary text (`.agenda-title p`, `.abs-comment`).
  muted: 'text-[13px] text-muted',
}

/** Typography atom with the prototype's text styles. */
export function Text({ variant = 'body', as, className, ref, ...rest }: TextProps) {
  const Element = as ?? (variant === 'title' ? 'h2' : 'p')
  // Every possible element is an HTMLElement; TypeScript cannot match a ref to the element union.
  const elementRef = ref as Ref<HTMLHeadingElement & HTMLParagraphElement & HTMLDivElement & HTMLSpanElement>
  return <Element ref={elementRef} className={cx('m-0', VARIANT_CLASS[variant], className)} {...rest} />
}
