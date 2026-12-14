import type { ReactNode } from 'react'
import { Icon } from '../../atoms/Icon'
import { Input, type InputProps } from '../../atoms/Input'
import { cx } from '../../atoms/internal/cx'

export interface SearchFieldProps extends Omit<InputProps, 'children' | 'bare' | 'aria-label'> {
  /** Accessible name of the default input (rendered as its `aria-label`). */
  label: string
  /**
   * Replaces the default input. Combobox organisms (ScheduleSearch, EmployeePicker) pass a
   * `<CommandInput bare />` here so the field drives a cmdk list; they set its accessible name
   * themselves. The remaining input props are ignored in that case.
   */
  children?: ReactNode
  /** Classes for the field container (the `<label>`). */
  className?: string
}

/**
 * Search box: a magnifier icon and a bare input inside a bordered field whose border turns accent
 * while the input has focus, plus a focus ring on keyboard focus (prototype `.search-field`). 44px
 * tall on phones, 40px from 768px.
 */
export function SearchField({ label, children, className, ...inputProps }: SearchFieldProps) {
  return (
    <label
      className={cx(
        'flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-faint focus-within:border-accent md:h-10',
        // The bare input has no outline of its own: ring the whole field, like every other control.
        'has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent',
        className,
      )}
    >
      <Icon name="search" />
      {children ?? <Input bare aria-label={label} {...inputProps} />}
    </label>
  )
}
