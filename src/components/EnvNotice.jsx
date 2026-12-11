import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

export default function EnvNotice() {
  const { data, isError } = useQuery({
    queryKey: ['health'],
    queryFn: () => api('/api/health'),
    refetchInterval: 30000,
    retry: 0,
  })

  let message = ''
  if (isError) {
    message = 'Backend недоступен. Запустите Flask на порту 5000.'
  } else if (data?.firebase === false) {
    message = 'Backend не подключён к Firestore. Проверьте backend/.env и serviceAccountKey.json.'
  }

  if (!message) return null
  return <div className="env-banner">{message}</div>
}
