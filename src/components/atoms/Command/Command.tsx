import { Command as CommandPrimitive } from 'cmdk'
import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'

/*
 * cmdk wrappers with project styling. cmdk supplies the combobox/listbox roles, the arrow-key
 * navigation and the `data-selected` / `data-disabled` attributes styled below. No domain content.
 */

export type CommandProps = ComponentProps<typeof CommandPrimitive>

/**
 * Root. `label` names the search input (combobox) for assistive tech; the listbox is named by
 * `CommandList`'s own `label` (cmdk default "Suggestions"). `shouldFilter={false}` disables cmdk's filter.
 */
export function Command({ className, ...rest }: CommandProps) {
  return <CommandPrimitive className={cx('flex min-w-0 flex-col gap-1.5', className)} {...rest} />
}

export interface CommandInputProps extends ComponentProps<typeof CommandPrimitive.Input> {
  /** Transparent, borderless style for embedding in a field container (as the Input atom's `bare`). */
  bare?: boolean
}

/** Search input bound to the command list (boxed like the Input atom by default). */
export function CommandInput({ bare = false, className, ...rest }: CommandInputProps) {
  return (
    <CommandPrimitive.Input
      className={cx(
        'min-w-0 font-[inherit] text-text placeholder:text-faint',
        bare
          ? 'flex-1 border-0 bg-transparent outline-none focus-visible:outline-none'
          : 'min-h-11 w-full rounded-xl border border-border bg-surface px-3 focus:border-accent md:min-h-10',
        className,
      )}
      {...rest}
    />
  )
}

export type CommandListProps = ComponentProps<typeof CommandPrimitive.List>

/**
 * Scrollable result panel (prototype `.suggest`). It is not positioned: a dropdown consumer adds
 * `absolute` placement through `className`, an inline list (e.g. a picker) uses it as is.
 */
export function CommandList({ className, ...rest }: CommandListProps) {
  return (
    <CommandPrimitive.List
      className={cx(
        'max-h-[60vh] overflow-auto rounded-xl border border-border bg-surface-2 p-1.5',
        'shadow-[0_12px_32px_var(--color-shadow)]',
        className,
      )}
      {...rest}
    />
  )
}

export type CommandGroupProps = ComponentProps<typeof CommandPrimitive.Group>

/** Group of items under an optional `heading` (prototype `.sg-title`). */
export function CommandGroup({ className, ...rest }: CommandGroupProps) {
  return (
    <CommandPrimitive.Group
      className={cx(
        '[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1.5',
        '[&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:leading-none [&_[cmdk-group-heading]]:font-bold',
        '[&_[cmdk-group-heading]]:tracking-[0.08em] [&_[cmdk-group-heading]]:text-faint [&_[cmdk-group-heading]]:uppercase',
        className,
      )}
      {...rest}
    />
  )
}

export type CommandItemProps = ComponentProps<typeof CommandPrimitive.Item>

/** Selectable option (prototype `.sg-item`); the keyboard-selected item gets the surface-3 background. */
export function CommandItem({ className, ...rest }: CommandItemProps) {
  return (
    <CommandPrimitive.Item
      className={cx(
        'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg p-2.5 text-left md:min-h-10',
        'data-[selected=true]:bg-surface-3',
        'data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-40',
        className,
      )}
      {...rest}
    />
  )
}

export type CommandEmptyProps = ComponentProps<typeof CommandPrimitive.Empty>

/** Shown when no item matches (prototype `.sg-empty`). */
export function CommandEmpty({ className, ...rest }: CommandEmptyProps) {
  return <CommandPrimitive.Empty className={cx('px-2.5 py-3.5 text-faint', className)} {...rest} />
}
