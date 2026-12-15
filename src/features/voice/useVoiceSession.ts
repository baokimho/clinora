import { useEffect, useRef, useState } from 'react'

type Status = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended'

type Call = {
  abort: AbortController
  audio: HTMLAudioElement
  timer?: number
  mic?: MediaStream
  peer?: RTCPeerConnection
  channel?: RTCDataChannel
  ready: boolean
  speechItem?: string
  waitingForResponse?: boolean
  responseId?: string
  playAttempt?: number
}

type RealtimeEvent = {
  type?: string
  item_id?: string
  response_id?: string
  response?: { id?: string; status?: string; output?: unknown[] }
}

function release(call: Call) {
  window.clearTimeout(call.timer)
  call.abort.abort()
  call.mic?.getTracks().forEach(track => track.stop())
  call.audio.pause()
  call.audio.srcObject = null
  call.channel?.close()
  call.peer?.close()
}

function microphoneError(error: unknown) {
  switch (error instanceof Error ? error.name : '') {
    case 'PermissionDeniedError':
    case 'NotAllowedError': return 'Microphone access was denied. Allow it in your browser settings and retry.'
    case 'NotFoundError': return 'No microphone was found. Connect a microphone and retry.'
    case 'NotReadableError': return 'The microphone is unavailable. Check your device or close other apps and retry.'
    default: return 'Could not access the microphone. Check your device and retry.'
  }
}

export function useVoiceSession() {
  const audioRef = useRef<HTMLAudioElement>(null)
  const active = useRef<Call | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [muted, setMuted] = useState(false)
  const [audioBlocked, setAudioBlocked] = useState(false)

  function close() {
    const call = active.current
    active.current = null
    if (call) release(call)
  }

  function end() {
    close()
    setStatus('ended')
    setError('')
    setMuted(false)
    setAudioBlocked(false)
  }

  useEffect(() => {
    const leave = () => end()
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      close()
    }
  }, [])

  function fail(call: Call, message: string) {
    if (active.current !== call) return
    end()
    setError(message)
  }

  async function playAudio(call = active.current) {
    if (!call || !call.audio.srcObject) return
    const attempt = call.playAttempt = (call.playAttempt ?? 0) + 1
    try {
      await call.audio.play()
      if (active.current === call && call.playAttempt === attempt) setAudioBlocked(false)
    } catch {
      if (active.current === call && call.playAttempt === attempt) setAudioBlocked(true)
    }
  }

  function onEvent(call: Call, data: unknown) {
    if (active.current !== call || typeof data !== 'string') return
    let event: RealtimeEvent | null
    try {
      event = JSON.parse(data)
    } catch {
      return
    }
    switch (event?.type) {
      case 'input_audio_buffer.speech_started':
        call.speechItem = event.item_id
        call.waitingForResponse = false
        call.responseId = undefined
        setStatus('listening')
        break
      case 'input_audio_buffer.speech_stopped':
        if (!call.speechItem || event.item_id !== call.speechItem) break
        call.speechItem = undefined
        call.waitingForResponse = true
        setStatus('thinking')
        break
      case 'response.created':
        if (!call.waitingForResponse || !event.response?.id) break
        call.waitingForResponse = false
        call.responseId = event.response.id
        break
      case 'output_audio_buffer.started':
        if (call.responseId && event.response_id === call.responseId) setStatus('speaking')
        break
      case 'output_audio_buffer.stopped':
      case 'output_audio_buffer.cleared':
        if (call.responseId && event.response_id === call.responseId) {
          call.responseId = undefined
          setStatus('listening')
        }
        break
      case 'response.done':
        if (!call.responseId || event.response?.id !== call.responseId) break
        if (event.response.status === 'failed' || event.response.status === 'incomplete') {
          fail(call, 'The AI could not finish its reply. Retry to start a new call.')
        } else if (event.response.status === 'cancelled' || event.response.output?.length === 0) {
          call.responseId = undefined
          setStatus('listening')
        }
        break
      case 'error':
        fail(call, 'The voice service reported an error. Retry to start a new call.')
        break
    }
  }

  async function start() {
    if (active.current || !audioRef.current) return
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection !== 'function') {
      setError('Live calls need microphone and WebRTC support. Open this site over HTTPS in a supported browser.')
      return
    }

    const call: Call = { abort: new AbortController(), audio: audioRef.current, ready: false }
    active.current = call
    setStatus('connecting')
    setError('')
    let mic: MediaStream
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (error) {
      fail(call, microphoneError(error))
      return
    }
    if (active.current !== call) {
      mic.getTracks().forEach(track => track.stop())
      return
    }
    call.mic = mic

    try {
      call.timer = window.setTimeout(() => fail(call, 'Connecting took too long. Try again.'), 20000)
      const peer = call.peer = new RTCPeerConnection()
      const channel = call.channel = peer.createDataChannel('oai-events')
      const lost = () => fail(call, 'The call connection was lost. Retry to start a new call.')
      function ready() {
        if (active.current !== call || call.ready || peer.connectionState !== 'connected' || channel.readyState !== 'open') return
        call.ready = true
        window.clearTimeout(call.timer)
        setStatus('listening')
      }
      peer.onconnectionstatechange = () => {
        if (['disconnected', 'failed', 'closed'].includes(peer.connectionState)) lost()
        else ready()
      }
      channel.onopen = ready
      channel.onclose = lost
      channel.onerror = lost
      channel.onmessage = event => onEvent(call, event.data)
      peer.ontrack = event => {
        if (active.current !== call || event.track.kind !== 'audio') return
        call.audio.srcObject = event.streams[0] ?? new MediaStream([event.track])
        void playAudio(call)
      }
      mic.getAudioTracks().forEach(track => {
        track.onended = () => fail(call, 'The microphone stopped. Check your device and retry.')
        peer.addTrack(track, mic)
      })

      const offer = await peer.createOffer()
      if (active.current !== call) return
      await peer.setLocalDescription(offer)
      if (active.current !== call) return
      const answer = await fetch('/api/voice/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/sdp' },
        body: peer.localDescription?.sdp ?? offer.sdp,
        signal: call.abort.signal,
      })
      if (active.current !== call) return
      if (!answer.ok) {
        const data: { error?: string } = await answer.json()
        fail(call, data.error || 'The voice service could not start the call. Try again.')
        return
      }
      const sdp = await answer.text()
      if (active.current !== call) return
      await peer.setRemoteDescription({ type: 'answer', sdp })
    } catch {
      fail(call, 'Could not connect to the voice service. Check your connection and retry.')
    }
  }

  function toggleMute() {
    const call = active.current
    if (!call?.ready || !call.mic) return
    call.mic.getAudioTracks().forEach(track => { track.enabled = muted })
    setMuted(!muted)
  }

  return { audioRef, status, error, muted, audioBlocked, start, end, toggleMute, playAudio }
}
