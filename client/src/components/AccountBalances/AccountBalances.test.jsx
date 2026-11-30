import { test, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import DataContext from '../../DataContext/context'
import AccountBalances from './AccountBalances'

function setup({ accounts, balances }) {
  render(
    <DataContext.Provider value={{
      accounts: { accounts },
      accountBalances: { balances, upsertBalances: vi.fn(), updateBalance: vi.fn(), deleteBalance: vi.fn() }
    }}>
      <AccountBalances />
    </DataContext.Provider>
  )
}

const cardFor = (name) => screen.getByRole('heading', { name }).closest('.account-balance-card')

test('gives every account a card holding only its own balances', () => {
  setup({
    accounts: [
      { id: 1, name: 'Everyday Checking' },
      { id: 2, name: 'Rainy Day Savings' },
      { id: 3, name: 'Travel Card' }
    ],
    balances: [
      { id: 11, accountId: 1, date: '2026-11-03', amount: 742.18 },
      { id: 12, accountId: 1, date: '2026-11-17', amount: 588.64 },
      { id: 13, accountId: 3, date: '2026-11-17', amount: -1093.27 }
    ]
  })

  // Each card lists its own account's balances, newest first
  const balancesIn = (card) => within(card).getAllByRole('row').slice(1).map((row) => row.cells[1].textContent)
  expect(balancesIn(cardFor('Everyday Checking'))).toEqual(['$588.64', '$742.18'])
  expect(balancesIn(cardFor('Travel Card'))).toEqual(['-$1,093.27'])

  // An account with nothing in range still gets a card, so a balance can be added to it
  expect(within(cardFor('Rainy Day Savings')).queryByRole('table')).not.toBeInTheDocument()
  expect(within(cardFor('Rainy Day Savings')).getByRole('button', { name: 'Manage Rainy Day Savings balances' }))
    .toBeInTheDocument()
  expect(screen.queryByText(/no accounts yet/i)).not.toBeInTheDocument()
})

test('points to account setup when there are no accounts', () => {
  setup({ accounts: [], balances: [] })

  expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument()
  expect(screen.getByText(/no accounts yet/i)).toBeInTheDocument()
})
