import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from './auth-context'
import { api } from './api'

export function useFavoriteIds() {
  const { user } = useAuth()
  const { data } = useQuery({
    queryKey: ['favorite-ids', user?.uid],
    queryFn: () => api('/api/favorites/ids'),
    enabled: Boolean(user),
  })
  return new Set(data?.ids || [])
}

function toggleInIds(old, productId, liked) {
  const ids = new Set(old?.ids || [])
  if (liked) ids.add(productId)
  else ids.delete(productId)
  return { ids: [...ids] }
}

export function useToggleFavorite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (productId) =>
      api(`/api/favorites/${productId}/toggle`, { method: 'POST' }),
    onMutate: async (productId) => {
      await queryClient.cancelQueries({ queryKey: ['favorite-ids'] })
      const previous = queryClient.getQueriesData({ queryKey: ['favorite-ids'] })
      queryClient.setQueriesData({ queryKey: ['favorite-ids'] }, (old) => {
        const liked = !new Set(old?.ids || []).has(productId)
        return toggleInIds(old, productId, liked)
      })
      return { previous }
    },
    onError: (error, productId, context) => {
      for (const [key, data] of context?.previous || []) {
        queryClient.setQueryData(key, data)
      }
    },
    onSuccess: (result, productId) => {
      queryClient.setQueriesData({ queryKey: ['favorite-ids'] }, (old) =>
        toggleInIds(old, productId, result.liked),
      )
      queryClient.invalidateQueries({ queryKey: ['favorites'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['product'] })
    },
  })
}
