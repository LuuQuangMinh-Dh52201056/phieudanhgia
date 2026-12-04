export function takeAdminAccessToken(): string | null {
  const url = new URL(window.location.href)
  const fragment = new URLSearchParams(url.hash.slice(1))
  const token = fragment.get('admin-access')
  if (token === null) return null

  fragment.delete('admin-access')
  url.hash = fragment.toString()
  window.history.replaceState(window.history.state, '', url)
  return token
}
