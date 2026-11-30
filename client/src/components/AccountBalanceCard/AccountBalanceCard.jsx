import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { MdLaunch } from 'react-icons/md'
import BalanceDialog from './BalanceDialog'
import { buildRows, deltaClass, formatCurrency, formatDate, formatDelta } from './balanceRows'
import './accountBalanceCard.css'

const COLLAPSED_COUNT = 4

export default function AccountBalanceCard({ accountId, title, balances }) {
  const [expanded, setExpanded] = useState(false)
  // While morphing, the card and the dialog share a view-transition-name so the browser animates
  // one into the other. Named elements are lifted into their own layers painted in page order,
  // so the card holds the name only while it morphs; otherwise later siblings would cover it.
  const [morphing, setMorphing] = useState(false)
  const expandButtonRef = useRef(null)
  const transitionName = `account-balance-${accountId}`

  const rows = buildRows(balances)
  const visibleRows = rows.slice(0, COLLAPSED_COUNT)

  const morph = (nextExpanded) => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduceMotion) {
      setExpanded(nextExpanded)
      return
    }

    // Opening: the card needs the name before the browser snapshots the old state.
    // Closing: it needs the name in the new state, set inside the update below.
    if (nextExpanded) flushSync(() => setMorphing(true))
    document.startViewTransition(() => flushSync(() => {
      setMorphing(true)
      setExpanded(nextExpanded)
    })).finished.finally(() => setMorphing(false))
  }

  const open = () => morph(true)
  const close = () => {
    morph(false)
    expandButtonRef.current?.focus()
  }

  return (
    <>
      <div
        className='account-balance-card'
        style={{ viewTransitionName: morphing && !expanded ? transitionName : 'none' }}
      >
        <div className='account-balance-card-header'>
          <h3>{title}</h3>
          <button
            ref={expandButtonRef}
            className='btn-gray'
            aria-haspopup='dialog'
            aria-label={`Manage ${title} balances`}
            onClick={open}
          >
            <MdLaunch />
          </button>
        </div>
        {rows.length === 0 ? (
          <p className='account-balance-card-empty'>No balances in this date range.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Balance</th>
                <th>Delta</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, index) => (
                <tr key={row.id ?? row.date} className={index === 0 ? 'account-balance-latest' : ''}>
                  <td>{formatDate(row.date)}</td>
                  <td>{formatCurrency(row.amount)}</td>
                  <td className={deltaClass(row.delta)}>{row.delta === null ? '—' : formatDelta(row.delta)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {expanded && (
        <BalanceDialog
          accountId={accountId}
          title={title}
          rows={rows}
          transitionName={transitionName}
          onClose={close}
        />
      )}
    </>
  )
}
