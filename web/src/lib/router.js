import { useEffect, useState } from 'react'

/**
 * Minimal hash router (no dependency): #/step?key=value
 * Hash routing works with any static host and with deep links from the
 * standalone module apps (e.g. #/products?costume=vampire).
 */
function parse() {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [pathPart, queryPart = ''] = raw.split('?')
  const path = pathPart.replace(/\/+$/, '') || '/'
  return { path, query: Object.fromEntries(new URLSearchParams(queryPart)) }
}

export function useRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const onChange = () => setRoute(parse())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function navigate(path, query) {
  const qs = query ? `?${new URLSearchParams(query)}` : ''
  const next = `#${path}${qs}`
  if (window.location.hash === next) return
  window.location.hash = next
}

export function href(path) {
  return `#${path}`
}
