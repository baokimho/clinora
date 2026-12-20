import { useEffect, useRef, useState } from 'react'
import { lessonCatalogue } from '../content/lesson-catalogue'
import type { useAuth } from './useAuth'

const completionKey = (id: string) => 'clinora:completed:' + id
type Load = { owner: string; ids: string[]; status: 'loading' | 'ready' | 'error' }
type Pending = { id: string; owner?: string; state: 'saving' | 'error' }

export function useProgress(auth: ReturnType<typeof useAuth>) {
  const [guest, setGuest] = useState(() => {
    try {
      return lessonCatalogue.filter(({ id }) => {
        const key = completionKey(id)
        const legacyKey = 'sano-vaan:completed:' + id
        if (localStorage.getItem(legacyKey) !== '1') return localStorage.getItem(key) === '1'
        try {
          if (localStorage.getItem(key) !== '1') localStorage.setItem(key, '1')
          localStorage.removeItem(legacyKey)
        } catch {
          // Keep showing the legacy completion and retry the copy on reload.
        }
        return true
      }).map(lesson => lesson.id)
    } catch {
      return []
    }
  })
  const [load, setLoad] = useState<Load | null>(null)
  const [pending, setPending] = useState<Pending[]>([])
  const [request, setRequest] = useState(0)
  const deferred = useRef<string[]>([])
  const writes = useRef(new Set<string>())
  const owner = auth.user?.id
  const { expire, isCurrent } = auth

  useEffect(() => {
    if (!owner) {
      setLoad(null)
      return
    }
    const controller = new AbortController()
    let active = true
    const timeout = window.setTimeout(() => controller.abort(), 8000)
    setLoad({ owner, ids: [], status: 'loading' })
    async function read(accountId: string) {
      try {
        const response = await fetch('/api/progress', {
          headers: { 'X-Progress-Account': accountId }, signal: controller.signal,
        })
        if (controller.signal.aborted || !isCurrent(accountId)) return
        if (response.status === 401 || response.status === 409) { expire(accountId); return }
        if (!response.ok) throw new Error('Progress unavailable')
        const { completions }: { completions: { lessonId: string }[] } = await response.json()
        if (controller.signal.aborted || !isCurrent(accountId)) return
        setLoad(previous => ({
          owner: accountId, status: 'ready',
          ids: [...new Set([...(previous?.owner === accountId ? previous.ids : []), ...completions.map(item => item.lessonId)])],
        }))
      } catch {
        if (active && isCurrent(accountId)) {
          setLoad(previous => ({ owner: accountId, status: 'error', ids: previous?.owner === accountId ? previous.ids : [] }))
        }
      } finally {
        window.clearTimeout(timeout)
      }
    }
    void read(owner)
    return () => {
      active = false
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [owner, request, expire, isCurrent])

  function update(item: Pending, next: Pending['state'] | null) {
    setPending(items => [
      ...items.filter(other => other.id !== item.id || other.owner !== item.owner),
      ...(next ? [{ ...item, state: next }] : []),
    ])
  }

  async function save(id: string, accountId: string) {
    const item: Pending = { id, owner: accountId, state: 'saving' }
    const key = accountId + ':' + id
    if (!isCurrent(accountId) || writes.current.has(key) || (load?.owner === accountId && load.ids.includes(id))) return
    writes.current.add(key)
    update(item, 'saving')
    try {
      const response = await fetch('/api/progress/' + encodeURIComponent(id), {
        method: 'PUT', headers: { 'X-Progress-Account': accountId }, signal: AbortSignal.timeout(8000),
        referrerPolicy: 'strict-origin',
      })
      if (response.status === 401 || response.status === 409) expire(accountId)
      if (!response.ok) throw new Error('Completion unavailable')
      update(item, null)
      if (!isCurrent(accountId)) return
      setLoad(previous => ({
        owner: accountId, status: previous?.owner === accountId ? previous.status : 'loading',
        ids: [...new Set([...(previous?.owner === accountId ? previous.ids : []), id])],
      }))
    } catch {
      update(item, 'error')
    } finally {
      writes.current.delete(key)
    }
  }

  function complete(id: string) {
    if (auth.status === 'checking') {
      deferred.current.push(id)
    } else if (owner) {
      void save(id, owner)
    } else {
      setGuest(ids => ids.includes(id) ? ids : [...ids, id])
      const item: Pending = { id, state: 'error' }
      try {
        localStorage.setItem(completionKey(id), '1')
        update(item, null)
      } catch {
        update(item, 'error')
      }
    }
  }

  useEffect(() => {
    if (auth.status === 'checking') return
    const lessons = deferred.current.splice(0)
    lessons.forEach(complete)
  })

  return {
    ids: owner ? (load?.owner === owner ? load.ids : []) : guest,
    status: owner ? (load?.owner === owner ? load.status : 'loading') : auth.status === 'checking' ? 'loading' : 'ready',
    pending: pending.filter(item => item.owner === owner),
    complete,
    retryLoad: () => setRequest(value => value + 1),
    retrySave: complete,
  }
}
