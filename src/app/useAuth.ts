import { useCallback, useEffect, useRef, useState } from 'react'

export type Account = { id: string; email: string; createdAt: string }
type Status = 'checking' | 'ready' | 'expired' | 'error'
const marker = 'sano-vaan:signed-in'

export function useAuth() {
  const [user, setUser] = useState<Account | null>(null)
  const [status, setStatus] = useState<Status>('checking')
  const [request, setRequest] = useState(0)
  const owner = useRef<string | null>(null)

  const setAccount = useCallback((account: Account | null) => {
    owner.current = account?.id ?? null
    setUser(account)
    setStatus('ready')
    try {
      if (account) localStorage.setItem(marker, '1')
      else localStorage.removeItem(marker)
    } catch {
      // Session cookies work independently of browser storage.
    }
  }, [])

  const isCurrent = useCallback((id: string) => owner.current === id, [])
  const expire = useCallback((id: string) => {
    if (!isCurrent(id)) return
    owner.current = null
    setUser(null)
    setStatus('expired')
  }, [isCurrent])

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 5000)
    let active = true
    async function restore() {
      setStatus('checking')
      try {
        const response = await fetch('/api/auth/me', { signal: controller.signal })
        if (response.status === 401) {
          const data: { expired?: boolean } = await response.json().catch(() => ({}))
          let remembered = false
          try { remembered = localStorage.getItem(marker) === '1' } catch { /* Storage is optional. */ }
          if (active) setStatus(remembered || data.expired ? 'expired' : 'ready')
          return
        }
        if (!response.ok) throw new Error('Account unavailable')
        const { user: account }: { user: Account } = await response.json()
        if (active) setAccount(account)
      } catch {
        if (active) setStatus('error')
      } finally {
        window.clearTimeout(timeout)
      }
    }
    void restore()
    return () => {
      active = false
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [request, setAccount])

  return { user, status, setAccount, expire, isCurrent, retry: () => setRequest(value => value + 1) }
}
