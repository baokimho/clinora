import { useEffect, useRef, useState } from 'react'
import type { AudioClip } from '../../content/scenario.types'

type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error'

export function useLessonAudio(onSettled?: (clip: AudioClip, outcome: 'ended' | 'error') => void) {
  const current = useRef<{ element: HTMLAudioElement; clip: AudioClip } | null>(null)
  const playRequest = useRef(0)
  const [status, setStatus] = useState<Status>('idle')
  const [clip, setClip] = useState<AudioClip | null>(null)

  useEffect(() => () => {
    const audio = current.current
    current.current = null
    audio?.element.pause()
  }, [])

  function stop() {
    const previous = current.current
    current.current = null
    previous?.element.pause()
    setClip(null)
    setStatus('idle')
  }

  function play(audio: HTMLAudioElement) {
    const request = ++playRequest.current
    setStatus('loading')
    void audio.play().catch(() => {
      if (playRequest.current === request) finish(audio, 'error')
    })
  }

  function finish(audio: HTMLAudioElement, nextStatus: 'ended' | 'error') {
    if (current.current?.element !== audio) return
    setStatus(nextStatus)
    onSettled?.(current.current.clip, nextStatus)
  }

  function replay(clip: AudioClip) {
    stop()
    const source = clip.path.startsWith('blob:') ? clip.path : import.meta.env.BASE_URL + clip.path
    const audio = new Audio(source)
    current.current = { element: audio, clip }
    setClip(clip)
    audio.onplaying = () => {
      if (current.current?.element === audio && !audio.paused) setStatus('playing')
    }
    audio.onended = () => finish(audio, 'ended')
    audio.onerror = () => finish(audio, 'error')
    play(audio)
  }

  function pause() {
    playRequest.current++
    current.current?.element.pause()
    setStatus('paused')
  }

  function resume() {
    if (current.current) play(current.current.element)
  }

  return { clip, status, replay, pause, resume, stop }
}
