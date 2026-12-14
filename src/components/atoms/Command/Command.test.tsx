import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  type CommandProps,
} from './Command'

interface Fixture {
  value: string
  disabled?: boolean
}

const JOBS: Fixture[] = [{ value: 'Apple' }, { value: 'Banana' }, { value: 'Cherry' }]

function Picker({
  items = JOBS,
  onSelect = () => {},
  shouldFilter,
  heading = 'Jobs',
  bare,
}: {
  items?: Fixture[]
  onSelect?: (value: string) => void
  shouldFilter?: CommandProps['shouldFilter']
  heading?: string
  bare?: boolean
}) {
  return (
    <Command label="Search jobs" shouldFilter={shouldFilter}>
      <CommandInput placeholder="Type to search" bare={bare} />
      <CommandList>
        <CommandEmpty>No results</CommandEmpty>
        <CommandGroup heading={heading}>
          {items.map((item) => (
            <CommandItem
              key={item.value}
              value={item.value}
              disabled={item.disabled}
              onSelect={onSelect}
            >
              {item.value}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  )
}

const selectedOption = () =>
  screen.getAllByRole('option').find((option) => option.getAttribute('aria-selected') === 'true')

describe('Command', () => {
  it('renders a combobox named by the root `label`, a listbox and its options', () => {
    render(<Picker />)
    expect(screen.getByRole('combobox', { name: 'Search jobs' })).toBeInTheDocument()
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Apple',
      'Banana',
      'Cherry',
    ])
  })

  it('groups items under a `heading` that names the group', () => {
    render(<Picker heading="Employees" />)
    const group = screen.getByRole('group', { name: 'Employees' })
    expect(within(group).getAllByRole('option')).toHaveLength(3)
    expect(screen.getByText('Employees')).toBeInTheDocument()
  })

  it('selects the first item by default', () => {
    render(<Picker />)
    expect(selectedOption()).toHaveTextContent('Apple')
  })

  it('ArrowDown / ArrowUp move the selection', async () => {
    const user = userEvent.setup()
    render(<Picker />)
    await user.click(screen.getByRole('combobox'))

    await user.keyboard('{ArrowDown}')
    expect(selectedOption()).toHaveTextContent('Banana')
    await user.keyboard('{ArrowDown}')
    expect(selectedOption()).toHaveTextContent('Cherry')
    await user.keyboard('{ArrowUp}')
    expect(selectedOption()).toHaveTextContent('Banana')
  })

  it('exposes the keyboard-selected option as the combobox active descendant', async () => {
    const user = userEvent.setup()
    render(<Picker />)
    const input = screen.getByRole('combobox')
    await user.click(input)

    await user.keyboard('{ArrowDown}')

    const selected = selectedOption()
    expect(selected).toHaveAttribute('id')
    expect(input).toHaveAttribute('aria-activedescendant', selected?.id)
  })

  it('Enter calls onSelect with the keyboard-selected item value', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<Picker onSelect={onSelect} />)
    await user.click(screen.getByRole('combobox'))

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('Cherry')
  })

  it('Enter without moving selects the first item', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<Picker onSelect={onSelect} />)
    await user.click(screen.getByRole('combobox'))

    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('Apple')
  })

  it('keyboard navigation skips disabled items', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(
      <Picker
        onSelect={onSelect}
        items={[{ value: 'Apple' }, { value: 'Banana', disabled: true }, { value: 'Cherry' }]}
      />,
    )
    await user.click(screen.getByRole('combobox'))

    await user.keyboard('{ArrowDown}')
    expect(selectedOption()).toHaveTextContent('Cherry')
    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('Cherry')
  })

  it('a disabled first item is skipped by the default selection', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(
      <Picker onSelect={onSelect} items={[{ value: 'Apple', disabled: true }, { value: 'Banana' }]} />,
    )
    await user.click(screen.getByRole('combobox'))

    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('Banana')
  })

  it('marks disabled items as aria-disabled', () => {
    render(<Picker items={[{ value: 'Apple' }, { value: 'Banana', disabled: true }]} />)
    expect(screen.getByRole('option', { name: 'Banana' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('option', { name: 'Apple' })).toHaveAttribute('aria-disabled', 'false')
  })

  it('clicking an item calls onSelect with its value', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<Picker onSelect={onSelect} />)

    await user.click(screen.getByRole('option', { name: 'Banana' }))

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('Banana')
  })

  it('clicking a disabled item does not call onSelect', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<Picker onSelect={onSelect} items={[{ value: 'Apple' }, { value: 'Banana', disabled: true }]} />)

    await user.click(screen.getByRole('option', { name: 'Banana' }))

    expect(onSelect).not.toHaveBeenCalled()
  })

  it('typing filters the items', async () => {
    const user = userEvent.setup()
    render(<Picker />)

    await user.type(screen.getByRole('combobox'), 'ban')

    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Banana'])
    expect(screen.queryByText('No results')).not.toBeInTheDocument()
  })

  it('Enter after filtering selects the first matching item', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<Picker onSelect={onSelect} />)

    await user.type(screen.getByRole('combobox'), 'cher')
    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('Cherry')
  })

  it('shows the empty state only when nothing matches', async () => {
    const user = userEvent.setup()
    render(<Picker />)
    expect(screen.queryByText('No results')).not.toBeInTheDocument()

    await user.type(screen.getByRole('combobox'), 'zzz')

    expect(screen.getByText('No results')).toBeInTheDocument()
    expect(screen.queryAllByRole('option')).toHaveLength(0)
  })

  it('shows the empty state when there are no items at all', () => {
    render(<Picker items={[]} />)
    expect(screen.getByText('No results')).toBeInTheDocument()
  })

  it('`shouldFilter={false}` keeps every item while typing (the caller filters)', async () => {
    const user = userEvent.setup()
    render(<Picker shouldFilter={false} />)

    await user.type(screen.getByRole('combobox'), 'zzz')

    expect(screen.getAllByRole('option')).toHaveLength(3)
    expect(screen.queryByText('No results')).not.toBeInTheDocument()
  })

  it('the input is boxed by default and transparent when `bare`', () => {
    const { unmount } = render(<Picker />)
    expect(screen.getByRole('combobox')).toHaveClass('border', 'border-border')
    unmount()

    render(<Picker bare />)
    const input = screen.getByRole('combobox')
    expect(input).toHaveClass('bg-transparent', 'border-0')
    expect(input).not.toHaveClass('border-border')
    expect(input).not.toHaveAttribute('bare')
  })

  it('the input accepts native props such as placeholder', () => {
    render(<Picker />)
    expect(screen.getByRole('combobox')).toHaveAttribute('placeholder', 'Type to search')
  })
})
