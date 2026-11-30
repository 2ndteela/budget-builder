import formatCurrency from '../../utilities/formateCurrency'

export { formatCurrency }

export const formatDelta = (amount) => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  signDisplay: 'exceptZero'
}).format(amount)

// Dates arrive as YYYY-MM-DD; build a local date so the label matches the stored day
export const formatDate = (isoDate) => {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export const deltaClass = (delta) => {
  if (!delta) return ''
  return delta > 0 ? 'income' : 'expense'
}

// Newest first, each with its change from the next older balance (null for the oldest).
// Deltas are derived here and never stored, which is why they can't be edited.
export const buildRows = (balances) => [...balances]
  .sort((left, right) => right.date.localeCompare(left.date))
  .map((balance, index, sorted) => ({
    ...balance,
    delta: index < sorted.length - 1 ? balance.amount - sorted[index + 1].amount : null
  }))
