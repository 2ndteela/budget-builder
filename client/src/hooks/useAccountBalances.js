import {
  useMutation,
  useQuery,
  useQueryClient
} from '@tanstack/react-query'

const baseURL = 'http://localhost:5102/account-balances'

export default function useAccountBalances(startDate, endDate) {
  const queryClient = useQueryClient()
  const queryKey = ['account-balances', startDate, endDate]

  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams()
      if (startDate) params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)

      const resp = await fetch(params.size > 0 ? `${baseURL}?${params}` : baseURL)
      if (!resp.ok) throw new Error('Failed to fetch account balances')
      return await resp.json()
    }
  })

  const upsertBalancesMutation = useMutation({
    mutationFn: async (balances) => {
      const resp = await fetch(`${baseURL}/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(balances)
      })

      if (!resp.ok) throw new Error('Failed to save account balances')
      return await resp.json()
    },
    // A snapshot can land in any cached range, so refetch them all
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['account-balances'] })
  })

  const updateBalanceMutation = useMutation({
    mutationFn: async ({ id, date, amount }) => {
      const resp = await fetch(`${baseURL}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, date, amount })
      })

      if (resp.status === 409) throw new Error('This account already has a balance on that date.')
      if (!resp.ok) throw new Error('Failed to update account balance')
      return await resp.json()
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['account-balances'] })
  })

  const deleteBalanceMutation = useMutation({
    mutationFn: async (id) => {
      const resp = await fetch(`${baseURL}/${id}`, { method: 'DELETE' })
      if (!resp.ok) throw new Error('Failed to delete account balance')
      return id
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['account-balances'] })
  })

  return {
    loading: isLoading,
    error,
    balances: data || [],
    upsertBalances: upsertBalancesMutation.mutateAsync,
    updateBalance: updateBalanceMutation.mutateAsync,
    deleteBalance: deleteBalanceMutation.mutateAsync
  }
}
