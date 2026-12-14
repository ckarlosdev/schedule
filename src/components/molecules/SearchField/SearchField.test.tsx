import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SearchField } from './SearchField'

describe('SearchField', () => {
  it('renders a textbox named by its label', () => {
    render(<SearchField label="Search jobs or employees" placeholder="Search" />)
    const input = screen.getByRole('textbox', { name: 'Search jobs or employees' })
    expect(input).toHaveAttribute('placeholder', 'Search')
  })

  it('accepts typing and calls onChange', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SearchField label="Search" onChange={onChange} />)
    const input = screen.getByRole('textbox', { name: 'Search' })

    await user.type(input, '2402')

    expect(input).toHaveValue('2402')
    expect(onChange).toHaveBeenCalledTimes(4)
  })

  it('works as a controlled input', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SearchField label="Search" value="Ana" onChange={onChange} />)
    const input = screen.getByRole('textbox', { name: 'Search' })
    expect(input).toHaveValue('Ana')

    await user.type(input, 'x')
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('clicking the field focuses the input', async () => {
    const user = userEvent.setup()
    const { container } = render(<SearchField label="Search" />)
    await user.click(container.querySelector('svg')!)
    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus()
  })

  it('children replace the default input', () => {
    render(
      <SearchField label="Search">
        <input aria-label="Custom search" />
      </SearchField>,
    )
    expect(screen.getByRole('textbox', { name: 'Custom search' })).toBeInTheDocument()
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(screen.queryByRole('textbox', { name: 'Search' })).not.toBeInTheDocument()
  })
})
