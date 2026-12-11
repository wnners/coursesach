const base = import.meta.env.VITE_API_BASE_URL || ''

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `Ошибка ${response.status}`)
  return data
}

export async function uploadFiles(files, folder = 'products') {
  const form = new FormData()
  for (const file of files) form.append('file', file)
  const response = await fetch(`${base}/api/admin/uploads?folder=${folder}`, {
    method: 'POST',
    credentials: 'include',
    body: form,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `Ошибка ${response.status}`)
  return data.images
}
