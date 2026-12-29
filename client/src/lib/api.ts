const configuredApiUrl = (import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '')

// In production, an empty API_URL means same-origin `/api` calls. This is the
// preferred setup because authentication cookies stay first-party, which is
// required for reliable sessions on mobile Safari and Chrome.
export const API_URL =
  configuredApiUrl || (import.meta.env.DEV ? 'http://localhost:5000' : '')

export function apiUrl(path: string) {
  return `${API_URL}${path.startsWith('/') ? path : `/${path}`}`
}

export async function apiFetch(path: string, init: RequestInit = {}) {
  const response = await fetch(apiUrl(path), {
    credentials: 'include',
    ...init,
  })

  if (response.status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('aegis:unauthorized'))
  }

  return response
}
