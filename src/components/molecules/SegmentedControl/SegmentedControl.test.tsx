import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { SegmentedControl } from './SegmentedControl'

type Mode = 'all' | 'mine' | 'grid'

const OPTIONS: { value: Mode; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'mine', label: 'Mine' },
  { value: 'grid', label: 'Grid' },
]

function renderControl(value: Mode = 'all') {
  const onChange = vi.fn()
  render(<SegmentedControl label="Schedule mode" options={OPTIONS} value={value} onChange={onChange} />)
  return { onChange, user: userEvent.setup() }
}

/** Stateful wrapper, so the checked option follows onChange as it does in a page. */
function Controlled({ initial, onChange }: { initial: Mode; onChange: (value: Mode) => void }) {
  const [value, setValue] = useState<Mode>(initial)
  return (
    <SegmentedControl
      label="Schedule mode"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        onChange(next)
        setValue(next)
      }}
    />
  )
}

function radio(name: string) {
  return screen.getByRole('radio', { name })
}

describe('SegmentedControl', () => {
  it('is a radiogroup named by its label with one radio per option', () => {
    renderControl()
    expect(screen.getByRole('radiogroup', { name: 'Schedule mode' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['All', 'Mine', 'Grid'])
  })

  it('exposes the selected option to assistive tech with aria-checked', () => {
    renderControl('mine')
    expect(radio('All')).toHaveAttribute('aria-checked', 'false')
    expect(radio('Mine')).toHaveAttribute('aria-checked', 'true')
    expect(radio('Grid')).toHaveAttribute('aria-checked', 'false')
    expect(radio('Mine')).toBeChecked()
    expect(radio('All')).not.toBeChecked()
  })

  it('uses a roving tabindex: only the checked radio is tabbable', async () => {
    const { user } = renderControl('grid')
    expect(radio('Grid')).toHaveAttribute('tabindex', '0')
    expect(radio('All')).toHaveAttribute('tabindex', '-1')
    expect(radio('Mine')).toHaveAttribute('tabindex', '-1')

    await user.tab()
    expect(radio('Grid')).toHaveFocus()
    await user.tab()
    expect(document.body).toHaveFocus()
  })

  it('a click calls onChange with the option value', async () => {
    const { user, onChange } = renderControl('all')
    await user.click(radio('Grid'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('grid')
  })

  it('a click on the already checked option still calls onChange', async () => {
    const { user, onChange } = renderControl('all')
    await user.click(radio('All'))
    expect(onChange).toHaveBeenCalledWith('all')
  })

  it.each([
    ['ArrowRight', 'all', 'mine'],
    ['ArrowDown', 'all', 'mine'],
    ['ArrowRight', 'grid', 'all'], // wraps to the first
    ['ArrowDown', 'grid', 'all'],
    ['ArrowLeft', 'mine', 'all'],
    ['ArrowUp', 'mine', 'all'],
    ['ArrowLeft', 'all', 'grid'], // wraps to the last
    ['ArrowUp', 'all', 'grid'],
    ['Home', 'grid', 'all'],
    ['End', 'all', 'grid'],
  ] as const)('%s from "%s" selects and focuses "%s"', async (key, from, to) => {
    const { user, onChange } = renderControl(from)
    await user.tab()
    expect(radio(OPTIONS.find((o) => o.value === from)!.label)).toHaveFocus()

    await user.keyboard(`{${key}}`)

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(to)
    expect(radio(OPTIONS.find((o) => o.value === to)!.label)).toHaveFocus()
  })

  it('other keys do not change the selection', async () => {
    const { user, onChange } = renderControl('all')
    await user.tab()
    await user.keyboard('a')
    expect(onChange).not.toHaveBeenCalled()
    expect(radio('All')).toHaveFocus()
  })

  it('when controlled, the checked state and tab stop follow the keyboard', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Controlled initial="all" onChange={onChange} />)

    await user.tab()
    await user.keyboard('{ArrowRight}')

    expect(radio('Mine')).toHaveAttribute('aria-checked', 'true')
    expect(radio('All')).toHaveAttribute('aria-checked', 'false')
    expect(radio('Mine')).toHaveAttribute('tabindex', '0')
    expect(radio('All')).toHaveAttribute('tabindex', '-1')
    expect(radio('Mine')).toHaveFocus()

    await user.keyboard('{End}')
    expect(radio('Grid')).toHaveAttribute('aria-checked', 'true')
    expect(radio('Grid')).toHaveFocus()
    expect(onChange.mock.calls).toEqual([['mine'], ['grid']])
  })

  it('keeps the first option tabbable when the value matches no option', () => {
    render(
      <SegmentedControl
        label="Schedule mode"
        options={OPTIONS}
        value={'other' as Mode}
        onChange={() => {}}
      />,
    )
    expect(radio('All')).toHaveAttribute('tabindex', '0')
    expect(screen.getAllByRole('radio').every((r) => r.getAttribute('aria-checked') === 'false')).toBe(true)
  })
})
