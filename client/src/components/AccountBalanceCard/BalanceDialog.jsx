import { useEffect, useRef, useState } from 'react'
import { MdCheck, MdClose, MdDelete, MdEdit } from 'react-icons/md'
import useAppData from '../../DataContext/useAppData'
import { deltaClass, formatCurrency, formatDate, formatDelta } from './balanceRows'

const todayIso = () => {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-')
}

const parseAmount = (value) => {
  const amount = parseFloat(value)
  return isNaN(amount) ? null : amount
}

// Full create/read/update/delete for one account's balances. Date and amount are editable;
// delta is derived from the neighboring balance and only displayed.
export default function BalanceDialog({ accountId, title, rows, transitionName, onClose }) {
  const { accountBalances: { upsertBalances, updateBalance, deleteBalance } } = useAppData()
  const [newDate, setNewDate] = useState(todayIso)
  const [newAmount, setNewAmount] = useState('')
  const [editing, setEditing] = useState(null) // { id, date, amount } while a row is being edited
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const closeButtonRef = useRef(null)

  useEffect(() => closeButtonRef.current?.focus(), [])

  // Escape backs out of an edit first, then closes the dialog
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return
      if (editing) setEditing(null)
      else onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [editing, onClose])

  const run = async (action) => {
    setBusy(true)
    setError('')
    try {
      await action()
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const newDateTaken = rows.some((row) => row.date === newDate)
  const parsedNewAmount = parseAmount(newAmount)
  const canAdd = newDate && parsedNewAmount !== null && !newDateTaken && !busy

  const handleAdd = async (event) => {
    event.preventDefault()
    if (!canAdd) return
    const saved = await run(() => upsertBalances([{ accountId, date: newDate, amount: parsedNewAmount }]))
    if (saved) setNewAmount('')
  }

  const parsedEditAmount = editing ? parseAmount(editing.amount) : null
  const canSaveEdit = editing && editing.date && parsedEditAmount !== null && !busy

  const handleSaveEdit = async (event) => {
    event.preventDefault()
    if (!canSaveEdit) return
    const saved = await run(() => updateBalance({ id: editing.id, date: editing.date, amount: parsedEditAmount }))
    if (saved) setEditing(null)
  }

  return (
    <div className='dialog-backdrop' onClick={onClose}>
      <div
        className='dialog balance-dialog'
        role='dialog'
        aria-modal='true'
        aria-labelledby={`${transitionName}-title`}
        style={{ viewTransitionName: transitionName }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className='balance-dialog-header'>
          <h2 id={`${transitionName}-title`}>{title}</h2>
          <button ref={closeButtonRef} className='btn-gray' aria-label='Close' onClick={onClose}>
            <MdClose />
          </button>
        </div>

        <form className='balance-dialog-add' onSubmit={handleAdd}>
          <input
            type='date'
            value={newDate}
            onChange={({ target }) => setNewDate(target.value)}
            aria-label='New balance date'
          />
          <input
            type='number'
            step='0.01'
            value={newAmount}
            placeholder='Balance'
            onChange={({ target }) => setNewAmount(target.value)}
            aria-label='New balance amount'
          />
          <button type='submit' className='btn-green' disabled={!canAdd}>Add Balance</button>
          {newDateTaken && <span className='balance-dialog-hint'>That date already has a balance. Edit it below.</span>}
        </form>

        {error && <p className='balance-dialog-error' role='alert'>{error}</p>}

        {rows.length === 0 ? (
          <p className='account-balance-card-empty'>No balances in this date range.</p>
        ) : (
          <div className='balance-dialog-table'>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Balance</th>
                  <th>Delta</th>
                  <th><span className='visually-hidden'>Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const label = formatDate(row.date)
                  const isEditing = editing?.id === row.id

                  return (
                    <tr key={row.id} className={index === 0 ? 'account-balance-latest' : ''}>
                      {isEditing ? (
                        <>
                          <td>
                            <input
                              type='date'
                              value={editing.date}
                              onChange={({ target }) => setEditing({ ...editing, date: target.value })}
                              aria-label='Date'
                              form={`balance-edit-${row.id}`}
                            />
                          </td>
                          <td>
                            <input
                              type='number'
                              step='0.01'
                              value={editing.amount}
                              onChange={({ target }) => setEditing({ ...editing, amount: target.value })}
                              aria-label='Balance'
                              form={`balance-edit-${row.id}`}
                            />
                          </td>
                        </>
                      ) : (
                        <>
                          <td>{label}</td>
                          <td>{formatCurrency(row.amount)}</td>
                        </>
                      )}
                      <td className={deltaClass(row.delta)}>{row.delta === null ? '—' : formatDelta(row.delta)}</td>
                      <td className='balance-dialog-actions'>
                        {isEditing ? (
                          <form id={`balance-edit-${row.id}`} onSubmit={handleSaveEdit}>
                            <button type='submit' className='btn-green' disabled={!canSaveEdit} aria-label={`Save ${label} balance`}>
                              <MdCheck />
                            </button>
                            <button type='button' className='btn-gray' onClick={() => setEditing(null)} aria-label={`Cancel editing ${label} balance`}>
                              <MdClose />
                            </button>
                          </form>
                        ) : (
                          <>
                            <button
                              className='btn-gray'
                              disabled={busy}
                              onClick={() => setEditing({ id: row.id, date: row.date, amount: String(row.amount) })}
                              aria-label={`Edit ${label} balance`}
                            >
                              <MdEdit />
                            </button>
                            <button
                              className='btn-red'
                              disabled={busy}
                              onClick={() => run(() => deleteBalance(row.id))}
                              aria-label={`Delete ${label} balance`}
                            >
                              <MdDelete />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
