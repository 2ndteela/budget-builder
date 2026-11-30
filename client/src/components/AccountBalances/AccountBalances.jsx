import { useMemo } from 'react'
import useAppData from '../../DataContext/useAppData'
import AccountBalanceCard from '../AccountBalanceCard/AccountBalanceCard'
import './accountBalances.css'

export default function AccountBalances() {
  const { accounts: { accounts }, accountBalances: { balances } } = useAppData()

  // Every account gets a card, even without balances in range, so balances can be added to any of them
  const cards = useMemo(() => accounts.map((account) => ({
    account,
    balances: balances.filter(({ accountId }) => accountId === account.id)
  })), [accounts, balances])

  return (
    <div className='section'>
      <h2 className='section-title'>Account Balances</h2>
      {cards.length === 0 ? (
        <p className='account-balances-empty'>
          No accounts yet. Add one in Planning and Management to track its balance.
        </p>
      ) : (
        <div className='account-balances-grid'>
          {cards.map(({ account, balances: accountBalances }) => (
            <AccountBalanceCard key={account.id} accountId={account.id} title={account.name} balances={accountBalances} />
          ))}
        </div>
      )}
    </div>
  )
}
