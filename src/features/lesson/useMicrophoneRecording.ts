import { useEffect, useRef, useState } from 'react'

type Recording =
  | { phase: 'idle' | 'requesting' | 'recording' | 'stopping' }
  | { phase: 'ready'; url: string; blob: Blob }
  | { phase: 'error'; message: string; canSkip: boolean }

type Capture = {
  stream?: MediaStream
  recorder?: MediaRecorder
  recordTimer?: number
  stopTimer?: number
}

const recordingTypes = ['audio/webm;codecs=opus', 'audio/mp4']
const recordingFailure = 'Could not finish the recording. Try recording again.'

function microphoneMessage(error: unknown) {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Microphone access was denied.'
  if (name === 'NotFoundError') return 'No microphone was found.'
  if (name === 'NotReadableError' || name === 'AbortError') return 'The microphone could not start. It may be in use.'
  return 'Could not access the microphone.'
}

export function useMicrophoneRecording(maxDurationMs?: number) {
  const [state, setState] = useState<Recording>({ phase: 'idle' })
  const capture = useRef<Capture | null>(null)
  const objectUrl = useRef<string | null>(null)

  function releaseCapture() {
    const current = capture.current
    capture.current = null
    if (!current) return
    window.clearTimeout(current.recordTimer)
    window.clearTimeout(current.stopTimer)
    if (current.recorder) {
      const { recorder } = current
      recorder.ondataavailable = null
      recorder.onstop = null
      recorder.onerror = null
      if (recorder.state !== 'inactive') recorder.stop()
    }
    current.stream?.getTracks().forEach(track => track.stop())
  }

  function revokeRecording() {
    if (!objectUrl.current) return
    URL.revokeObjectURL(objectUrl.current)
    objectUrl.current = null
  }

  useEffect(() => () => {
    releaseCapture()
    revokeRecording()
  }, [])

  function fail(message: string, canSkip = false) {
    releaseCapture()
    setState({ phase: 'error', message, canSkip })
  }

  async function start() {
    if (capture.current) return
    revokeRecording()
    if (!window.isSecureContext) {
      fail('Microphone access requires a secure connection.', true)
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      fail('This browser does not support microphone recording.', true)
      return
    }

    const current: Capture = {}
    capture.current = current
    setState({ phase: 'requesting' })

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (error) {
      if (capture.current === current) fail(microphoneMessage(error), true)
      return
    }
    if (capture.current !== current) {
      stream.getTracks().forEach(track => track.stop())
      return
    }
    current.stream = stream

    try {
      const mimeType = recordingTypes.find(type => MediaRecorder.isTypeSupported?.(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      current.recorder = recorder
      const chunks: Blob[] = []
      recorder.ondataavailable = event => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onerror = () => fail(recordingFailure)
      recorder.onstop = () => {
        releaseCapture()
        if (!chunks.length) {
          setState({ phase: 'error', message: 'The recording was empty. Try recording again.', canSkip: false })
          return
        }
        const type = chunks.find(chunk => chunk.type)?.type || recorder.mimeType
        const blob = new Blob(chunks, { type })
        const url = URL.createObjectURL(blob)
        objectUrl.current = url
        setState({ phase: 'ready', url, blob })
      }
      recorder.start()
      if (maxDurationMs) current.recordTimer = window.setTimeout(stop, maxDurationMs)
      setState({ phase: 'recording' })
    } catch {
      fail('This browser could not start recording with the microphone.', true)
    }
  }

  function stop() {
    const current = capture.current
    if (!current?.recorder || current.recorder.state !== 'recording') return
    setState({ phase: 'stopping' })
    // Release the microphone even if the browser never delivers the final stop event.
    current.stopTimer = window.setTimeout(() => fail(recordingFailure), 5000)
    current.recorder.stop()
  }

  function clear() {
    releaseCapture()
    revokeRecording()
    setState({ phase: 'idle' })
  }

  return { state, start, stop, clear }
}
