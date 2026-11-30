import useAccountBalances from '../hooks/useAccountBalances'
import useAccounts from '../hooks/useAccounts'
import useCategories from '../hooks/useCategories'
import useMonthlyBudget from '../hooks/useMonthlyBudget'
import useProjectedExpenses from '../hooks/useProjectedExpenses'
import useTransactions from '../hooks/useTransactions'
import DataContext from './context'

export function DataProvider({ startDate, endDate, children }) {
	const categories = useCategories()
	const accounts = useAccounts()
	const accountBalances = useAccountBalances(startDate, endDate)
	const transactions = useTransactions()
	const monthlyBudgets = useMonthlyBudget(startDate, endDate)
	const projectedExpenses = useProjectedExpenses()

	return (
		<DataContext.Provider value={{
			categories,
			accounts,
			accountBalances,
			transactions,
			monthlyBudgets,
			projectedExpenses,
			dateRange: { startDate, endDate }
		}}>
			{children}
		</DataContext.Provider>
	)
}
