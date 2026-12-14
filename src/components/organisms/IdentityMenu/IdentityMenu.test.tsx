import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { IdentityMenu, type IdentityMenuProps } from './IdentityMenu'

function renderMenu(props: Partial<IdentityMenuProps> = {}) {
  const onChange = vi.fn()
  const onClear = vi.fn()
  const user = userEvent.setup()
  render(
    <>
      <IdentityMenu employeeName="Austin Brandt" onChange={onChange} onClear={onClear} {...props} />
      <button type="button">Outside button</button>
      <p>Outside text</p>
    </>,
  )
  return { user, onChange, onClear }
}

function trigger(name: string) {
  return screen.getByRole('button', { name })
}

function queryAction(name: 'Change' | 'Clear') {
  return screen.queryByRole('button', { name })
}

describe('IdentityMenu', () => {
  describe('an employee is chosen', () => {
    it('the trigger is named "Identity: <full name>" and shows the first name', () => {
      renderMenu()
      const button = trigger('Identity: Austin Brandt')
      expect(button).toHaveTextContent('Austin')
      expect(button).not.toHaveTextContent('Brandt')
      expect(screen.getByText('Austin')).toBeVisible()
    })

    it('opening it offers "Change" and "Clear"', async () => {
      const { user } = renderMenu()

      await user.click(trigger('Identity: Austin Brandt'))

      expect(queryAction('Change')).toBeVisible()
      expect(queryAction('Clear')).toBeVisible()
    })
  })

  describe('no employee is chosen', () => {
    it('the trigger is named "Identity: Not set" and shows "Not set"', () => {
      renderMenu({ employeeName: null })
      const button = trigger('Identity: Not set')
      expect(button).toHaveTextContent('Not set')
    })

    it('treats a blank name as not set', () => {
      renderMenu({ employeeName: '   ' })
      expect(trigger('Identity: Not set')).toHaveTextContent('Not set')
    })

    it('opening it offers only "Change" (no "Clear")', async () => {
      const { user } = renderMenu({ employeeName: null })

      await user.click(trigger('Identity: Not set'))

      expect(queryAction('Change')).toBeVisible()
      expect(queryAction('Clear')).not.toBeInTheDocument()
    })

    it('"Change" calls onChange', async () => {
      const { user, onChange, onClear } = renderMenu({ employeeName: null })

      await user.click(trigger('Identity: Not set'))
      await user.click(screen.getByRole('button', { name: 'Change' }))

      expect(onChange).toHaveBeenCalledOnce()
      expect(onClear).not.toHaveBeenCalled()
    })
  })

  describe('disclosure', () => {
    it('is closed at first: the actions are hidden and aria-expanded is false', () => {
      renderMenu()
      expect(trigger('Identity: Austin Brandt')).toHaveAttribute('aria-expanded', 'false')
      expect(queryAction('Change')).not.toBeInTheDocument()
      expect(queryAction('Clear')).not.toBeInTheDocument()
    })

    it('the trigger toggles aria-expanded and the panel it controls', async () => {
      const { user } = renderMenu()
      const button = trigger('Identity: Austin Brandt')
      const panelId = button.getAttribute('aria-controls')
      expect(panelId).toBeTruthy()

      await user.click(button)
      expect(button).toHaveAttribute('aria-expanded', 'true')
      const panel = document.getElementById(panelId as string)
      expect(panel).toBeVisible()
      expect(panel).toContainElement(queryAction('Change'))

      await user.click(button)
      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(panel).not.toBeVisible()
      expect(queryAction('Change')).not.toBeInTheDocument()
    })

    it('"Change" calls onChange, closes the panel and focuses the trigger', async () => {
      const { user, onChange, onClear } = renderMenu()
      const button = trigger('Identity: Austin Brandt')
      await user.click(button)

      await user.click(screen.getByRole('button', { name: 'Change' }))

      expect(onChange).toHaveBeenCalledOnce()
      expect(onClear).not.toHaveBeenCalled()
      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(queryAction('Change')).not.toBeInTheDocument()
      expect(button).toHaveFocus()
    })

    it('"Clear" calls onClear, closes the panel and focuses the trigger', async () => {
      const { user, onChange, onClear } = renderMenu()
      const button = trigger('Identity: Austin Brandt')
      await user.click(button)

      await user.click(screen.getByRole('button', { name: 'Clear' }))

      expect(onClear).toHaveBeenCalledOnce()
      expect(onChange).not.toHaveBeenCalled()
      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(queryAction('Clear')).not.toBeInTheDocument()
      expect(button).toHaveFocus()
    })

    it('focus is on the trigger when the callback runs (so a dialog it opens returns focus there)', async () => {
      const user = userEvent.setup()
      let focusedDuringCallback: Element | null = null
      render(
        <IdentityMenu
          employeeName="Austin Brandt"
          onChange={() => {
            focusedDuringCallback = document.activeElement
          }}
          onClear={() => {}}
        />,
      )
      const button = trigger('Identity: Austin Brandt')
      await user.click(button)

      await user.click(screen.getByRole('button', { name: 'Change' }))

      expect(focusedDuringCallback).toBe(button)
    })

    it('the actions are reachable with the keyboard', async () => {
      const { user, onClear } = renderMenu()
      trigger('Identity: Austin Brandt').focus()

      await user.keyboard('{Enter}')
      await user.tab()
      expect(screen.getByRole('button', { name: 'Change' })).toHaveFocus()
      await user.tab()
      expect(screen.getByRole('button', { name: 'Clear' })).toHaveFocus()
      await user.keyboard('{Enter}')

      expect(onClear).toHaveBeenCalledOnce()
    })

    it('Escape closes the panel and returns focus to the trigger', async () => {
      const { user, onChange, onClear } = renderMenu()
      const button = trigger('Identity: Austin Brandt')
      await user.click(button)
      await user.tab()
      expect(screen.getByRole('button', { name: 'Change' })).toHaveFocus()

      await user.keyboard('{Escape}')

      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(queryAction('Change')).not.toBeInTheDocument()
      expect(button).toHaveFocus()
      expect(onChange).not.toHaveBeenCalled()
      expect(onClear).not.toHaveBeenCalled()
    })

    it('a click outside on non-focusable content closes the panel', async () => {
      const { user, onChange, onClear } = renderMenu()
      const button = trigger('Identity: Austin Brandt')
      await user.click(button)

      await user.click(screen.getByText('Outside text'))

      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(queryAction('Change')).not.toBeInTheDocument()
      expect(onChange).not.toHaveBeenCalled()
      expect(onClear).not.toHaveBeenCalled()
    })

    it('a click outside on another button closes the panel', async () => {
      const { user } = renderMenu()
      const button = trigger('Identity: Austin Brandt')
      await user.click(button)

      await user.click(screen.getByRole('button', { name: 'Outside button' }))

      expect(button).toHaveAttribute('aria-expanded', 'false')
    })

    it('moving focus outside with Tab closes the panel', async () => {
      const { user } = renderMenu()
      const button = trigger('Identity: Austin Brandt')
      await user.click(button)

      await user.tab() // Change
      await user.tab() // Clear
      await user.tab() // Outside button

      expect(screen.getByRole('button', { name: 'Outside button' })).toHaveFocus()
      expect(button).toHaveAttribute('aria-expanded', 'false')
    })
  })
})
