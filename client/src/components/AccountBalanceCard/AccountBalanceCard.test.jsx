import { test, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DataContext from '../../DataContext/context'
import AccountBalanceCard from './AccountBalanceCard'

const sixBalances = [
  // Deliberately out of order: the card sorts by date itself
  { id: 4, date: '2026-11-15', amount: 214.07 },
  { id: 6, date: '2026-11-30', amount: 862.41 },
  { id: 1, date: '2026-11-05', amount: 1937.55 },
  { id: 5, date: '2026-11-25', amount: 409.9 },
  { id: 2, date: '2026-11-10', amount: 1288.16 },
  { id: 3, date: '2026-11-20', amount: 409.9 }
]

function setup({ balances, updateBalance = vi.fn().mockResolvedValue({}) }) {
  const user = userEvent.setup()
  const upsertBalances = vi.fn().mockResolvedValue([])
  const deleteBalance = vi.fn().mockResolvedValue()

  render(
    <DataContext.Provider value={{ accountBalances: { upsertBalances, updateBalance, deleteBalance } }}>
      <AccountBalanceCard accountId={7} title='Savings Account' balances={balances} />
    </DataContext.Provider>
  )

  // Body rows of a table as [date, balance, delta] text, ignoring the dialog's action column
  const readRows = (container) => within(within(container).getAllByRole('rowgroup')[1]).getAllByRole('row')
    .map((row) => [...row.cells].slice(0, 3).map((cell) => cell.textContent))

  return { user, readRows, upsertBalances, updateBalance, deleteBalance }
}

test('shows the latest four balances on the card and opens and closes the full list in a dialog', async () => {
  const { user, readRows } = setup({ balances: sixBalances })
  const card = screen.getByRole('heading', { name: 'Savings Account' }).closest('.account-balance-card')

  // Collapsed: four newest, each delta against the next older balance, including the hidden fifth
  expect(readRows(card)).toEqual([
    ['Nov 30, 2026', '$862.41', '+$452.51'],
    ['Nov 25, 2026', '$409.90', '$0.00'],
    ['Nov 20, 2026', '$409.90', '+$195.83'],
    ['Nov 15, 2026', '$214.07', '-$1,074.09']
  ])

  // Latest row is the highlighted one
  expect(within(card).getByRole('row', { name: /Nov 30, 2026/ })).toHaveClass('account-balance-latest')
  expect(within(card).getByRole('row', { name: /Nov 25, 2026/ })).not.toHaveClass('account-balance-latest')

  // Expanding opens a dialog with every balance; the oldest has nothing to compare against
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Manage Savings Account balances' }))
  const dialog = screen.getByRole('dialog', { name: 'Savings Account' })
  expect(readRows(dialog)).toEqual([
    ['Nov 30, 2026', '$862.41', '+$452.51'],
    ['Nov 25, 2026', '$409.90', '$0.00'],
    ['Nov 20, 2026', '$409.90', '+$195.83'],
    ['Nov 15, 2026', '$214.07', '-$1,074.09'],
    ['Nov 10, 2026', '$1,288.16', '-$649.39'],
    ['Nov 5, 2026', '$1,937.55', '—']
  ])

  // Close button, Escape, and a backdrop click each close it
  await user.click(within(dialog).getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Manage Savings Account balances' }))
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Manage Savings Account balances' }))
  await user.click(screen.getByRole('dialog').parentElement)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  // Clicking inside the dialog does not close it
  await user.click(screen.getByRole('button', { name: 'Manage Savings Account balances' }))
  await user.click(screen.getByRole('heading', { name: 'Savings Account', level: 2 }))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

test('adds, edits and deletes balances from the dialog without making delta editable', async () => {
  const { user, upsertBalances, updateBalance, deleteBalance } = setup({ balances: sixBalances })
  await user.click(screen.getByRole('button', { name: 'Manage Savings Account balances' }))
  const dialog = screen.getByRole('dialog')

  // Create: a date that already has a balance can't be added again
  fireEvent.change(within(dialog).getByLabelText('New balance date'), { target: { value: '2026-11-25' } })
  await user.type(within(dialog).getByLabelText('New balance amount'), '512.33')
  expect(within(dialog).getByRole('button', { name: 'Add Balance' })).toBeDisabled()

  // Create: a free date sends the balance for this account, then clears the amount
  fireEvent.change(within(dialog).getByLabelText('New balance date'), { target: { value: '2026-11-27' } })
  await user.click(within(dialog).getByRole('button', { name: 'Add Balance' }))
  expect(upsertBalances).toHaveBeenCalledWith([{ accountId: 7, date: '2026-11-27', amount: 512.33 }])
  expect(within(dialog).getByLabelText('New balance amount')).toHaveValue(null)

  // Update: editing a row offers date and balance inputs only; delta stays read-only text
  await user.click(within(dialog).getByRole('button', { name: 'Edit Nov 20, 2026 balance' }))
  const editingRow = within(dialog).getByRole('button', { name: 'Save Nov 20, 2026 balance' }).closest('tr')
  expect(editingRow.querySelectorAll('input')).toHaveLength(2)
  expect(within(editingRow).getByLabelText('Date')).toHaveValue('2026-11-20')
  expect(within(editingRow).getByLabelText('Balance')).toHaveValue(409.9)
  expect(editingRow.cells[2]).toHaveTextContent('+$195.83')
  expect(editingRow.cells[2].querySelector('input')).toBeNull()

  fireEvent.change(within(editingRow).getByLabelText('Date'), { target: { value: '2026-11-21' } })
  await user.clear(within(editingRow).getByLabelText('Balance'))
  await user.type(within(editingRow).getByLabelText('Balance'), '455.02')
  await user.click(within(editingRow).getByRole('button', { name: 'Save Nov 20, 2026 balance' }))
  expect(updateBalance).toHaveBeenCalledWith({ id: 3, date: '2026-11-21', amount: 455.02 })

  // Saving returns the row to read-only
  expect(within(dialog).queryByLabelText('Balance')).not.toBeInTheDocument()
  expect(within(dialog).getByRole('button', { name: 'Edit Nov 20, 2026 balance' })).toBeInTheDocument()

  // Cancel discards an edit without saving
  await user.click(within(dialog).getByRole('button', { name: 'Edit Nov 10, 2026 balance' }))
  await user.click(within(dialog).getByRole('button', { name: 'Cancel editing Nov 10, 2026 balance' }))
  expect(within(dialog).queryByLabelText('Balance')).not.toBeInTheDocument()
  expect(updateBalance).toHaveBeenCalledTimes(1)

  // Delete
  await user.click(within(dialog).getByRole('button', { name: 'Delete Nov 5, 2026 balance' }))
  expect(deleteBalance).toHaveBeenCalledWith(1)
})

test('keeps the edit open and shows the server error when a balance fails to save', async () => {
  const { user } = setup({
    balances: sixBalances,
    updateBalance: vi.fn().mockRejectedValue(new Error('This account already has a balance on that date.'))
  })
  await user.click(screen.getByRole('button', { name: 'Manage Savings Account balances' }))
  const dialog = screen.getByRole('dialog')

  await user.click(within(dialog).getByRole('button', { name: 'Edit Nov 20, 2026 balance' }))
  fireEvent.change(within(dialog).getByLabelText('Date'), { target: { value: '2026-11-25' } })
  expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Save Nov 20, 2026 balance' }))

  // Error shown, the edit stays open with what the user typed
  expect(within(dialog).getByRole('alert')).toHaveTextContent('This account already has a balance on that date.')
  expect(within(dialog).getByLabelText('Date')).toHaveValue('2026-11-25')

  // Escape backs out of the edit first, and only a second Escape closes the dialog
  await user.keyboard('{Escape}')
  expect(within(dialog).queryByLabelText('Date')).not.toBeInTheDocument()
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('lets an account with no balances in range add its first one', async () => {
  const { user, upsertBalances } = setup({ balances: [] })

  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Manage Savings Account balances' }))

  const dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByRole('table')).not.toBeInTheDocument()
  fireEvent.change(within(dialog).getByLabelText('New balance date'), { target: { value: '2026-10-14' } })
  await user.type(within(dialog).getByLabelText('New balance amount'), '-318.24')
  await user.click(within(dialog).getByRole('button', { name: 'Add Balance' }))
  expect(upsertBalances).toHaveBeenCalledWith([{ accountId: 7, date: '2026-10-14', amount: -318.24 }])
})
