import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { deliveryLessons, lessonCatalogue, scriptedLessons, type LessonSummary } from '../content/lesson-catalogue'
import { deliveryTopic } from '../content/delivery-topic'
import { LessonRoom } from './LessonRoom'
import { AuthControls } from './AuthControls'
import { Help, Privacy, ResetPassword } from './AccountPages'
import { useAuth } from './useAuth'
import { useProgress } from './useProgress'
import './shell.css'

const modes = [
  { id: 'vocabulary', label: 'Vocabulary', start: 'Start vocabulary' },
  { id: 'listen-and-speak', label: 'Listen & Speak', start: 'Start listening and speaking' },
  { id: 'conversation', label: 'Conversation', start: 'Start conversation' },
] as const

function plainClick(event: MouseEvent<HTMLAnchorElement>) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
}

function resetLinkToken(hash: string) {
  const [path, search] = hash.split('?')
  return path === '#/reset-password' ? new URLSearchParams(search).get('token') : null
}

function LessonCards({ lessons, onOpen }: {
  lessons: readonly LessonSummary[]
  onOpen: (event: MouseEvent<HTMLAnchorElement>) => void
}) {
  return (
    <ul className="lesson-list shell-cards" role="list">
      {lessons.map(lesson => (
        <li key={lesson.id}>
          <a className="lesson-choice" id={`launch-${lesson.id}`} href={`#/lesson/${lesson.id}`}
            aria-label={lesson.title} aria-describedby={`goal-${lesson.id}`} onClick={onOpen}>
            <span>
              <strong>{lesson.title}</strong>
              <span className="choice-goal" id={`goal-${lesson.id}`}>{lesson.goal}</span>
            </span>
            <span className="choice-arrow" aria-hidden="true">›</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

export function App() {
  const [hash, setHash] = useState(() => window.location.hash.split('?')[0])
  const [resetToken, setResetToken] = useState(() => resetLinkToken(window.location.hash))
  const [signInIntent, setSignInIntent] = useState(0)
  const auth = useAuth()
  const progress = useProgress(auth)
  const heading = useRef<HTMLHeadingElement>(null)
  const previous = useRef<{ hash: string; lessonId?: string } | null>(null)
  const lesson = lessonCatalogue.find(item => hash === `#/lesson/${item.id}`)
  const missingLesson = !lesson && hash.startsWith('#/lesson/')
  const isReset = hash === '#/reset-password'
  const isPrivacy = hash === '#/privacy'
  const isHelp = hash === '#/help'
  const mode = modes.find(item => hash === `#/${item.id}`) ?? modes[0]
  const destination = hash === '#/progress' ? 'progress'
    : hash === '#/library' || missingLesson ? 'library' : hash === '#/home' ? 'home' : mode.id
  const showMode = !isReset && !isPrivacy && !isHelp && destination === mode.id && !lesson
  const origin = window.history.state?.lessonOrigin
  const lessonKind = deliveryLessons.find(activity => activity.id === lesson?.id)?.kind
  const lessonMode = modes.find(item => item.id === lessonKind)
  const modeLesson = deliveryLessons.find(activity => activity.kind === mode.id)
  const exit = origin === 'home' ? { href: '#/home', label: 'Back to Home' }
    : origin === 'progress' ? { href: '#/progress', label: 'Back to Progress' }
    : lessonMode ? { href: `#/${lessonMode.id}`, label: `Back to ${lessonMode.label}` }
    : { href: '#/library', label: 'Back to lessons' }
  const featured = scriptedLessons[0]
  const title = lesson?.title ?? (missingLesson ? 'Lesson unavailable' : isReset ? 'Reset password'
    : isPrivacy ? 'Privacy' : isHelp ? 'Help' : showMode ? mode.label
    : destination === 'progress' ? 'Progress' : destination === 'library' ? 'Library' : 'Home')
  const completedCalls = scriptedLessons.filter(item => progress.ids.includes(item.id))
  const completedActivities = deliveryLessons.filter(activity => progress.ids.includes(activity.id))

  useEffect(() => {
    function sync() {
      const incoming = window.location.hash
      const path = incoming.split('?')[0]
      if (path === '#/reset-password' && incoming !== path) {
        setResetToken(resetLinkToken(incoming))
        window.history.replaceState(null, '', path)
      } else if (path !== '#/reset-password') {
        setResetToken(null)
      }
      setHash(path)
    }
    sync()
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  useEffect(() => {
    const prior = previous.current
    previous.current = { hash, lessonId: lesson?.id }
    document.title = `${title} · Sano Vaan`
    if (prior?.hash === hash || (!prior && !hash)) return

    const opener = !lesson && prior?.lessonId ? document.getElementById(`launch-${prior.lessonId}`) : null
    const focusTarget = opener ?? heading.current
    focusTarget?.focus()
  }, [hash, lesson, title])

  function openLesson(event: MouseEvent<HTMLAnchorElement>) {
    if (!plainClick(event)) return
    event.preventDefault()
    const nextHash = event.currentTarget.hash
    window.history.pushState({ lessonOrigin: destination }, '', nextHash)
    setHash(nextHash)
  }

  function exitLesson(event: MouseEvent<HTMLAnchorElement>) {
    if (!plainClick(event)) return
    event.preventDefault()
    if (origin === 'home' || origin === 'library' || origin === 'progress' || (lessonMode && origin === lessonMode.id)) window.history.back()
    else window.location.replace(exit.href)
  }

  const signIn = () => setSignInIntent(value => value + 1)
  const pendingProgress = progress.pending.filter(item => !lesson || item.id === lesson.id)
  const saveNotices = pendingProgress.map(item => (
    <div className="progress-empty" key={item.id}>
      {item.state === 'saving' ? <p role="status">Saving completion…</p> : (
        <>
          <p role="alert">Could not save completion. Retry to add this lesson to your progress.</p>
          <button type="button" className="secondary" onClick={() => progress.retrySave(item.id)}>Retry save</button>
        </>
      )}
    </div>
  ))

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          {lesson
            ? <span className="wordmark">Sano <span>Vaan</span></span>
            : <a className="wordmark" href="#/home">Sano <span>Vaan</span></a>}
          {!lesson && (
            <>
              <nav className="app-nav" aria-label="Learning modes">
                {modes.map(item => (
                  <a key={item.id} href={`#/${item.id}`}
                    aria-current={showMode && mode.id === item.id ? 'page' : undefined}>{item.label}</a>
                ))}
              </nav>
              <div className="header-links">
                <a href="#/library" aria-current={hash === '#/library' ? 'page' : undefined}>Library</a>
                <a href="#/progress" aria-current={hash === '#/progress' ? 'page' : undefined}>Progress</a>
              </div>
            </>
          )}
          <AuthControls visible={!lesson && !isReset} auth={auth} locationKey={hash} signInIntent={signInIntent} />
        </div>
      </header>
      <main className={lesson ? 'shell-main shell-room' : 'shell-main'}>
        {auth.status === 'expired' && !isReset && (
          <div className="progress-empty account-notice">
            <p role="status">Your session expired. Sign in to sync your progress.</p>
            <button type="button" className="primary app-action" onClick={signIn}>Sign in to continue</button>
          </div>
        )}
        {lesson ? (
          <>
            <LessonRoom key={lesson.id} lesson={lesson} headingRef={heading} exit={exit} onExit={exitLesson}
              onComplete={() => progress.complete(lesson.id)} />
            {saveNotices}
          </>
        ) : missingLesson ? (
          <section className="shell-page">
            <h1 ref={heading} tabIndex={-1}>Lesson unavailable</h1>
            <p>This lesson isn’t in the current catalogue.</p>
            <a className="primary app-action" href="#/library">Back to Library</a>
          </section>
        ) : isPrivacy ? <Privacy headingRef={heading} />
          : isHelp ? <Help headingRef={heading} />
          : isReset ? <ResetPassword key={resetToken ?? ''} token={resetToken} headingRef={heading} onSignIn={() => {
            window.history.replaceState(null, '', '#/home')
            setResetToken(null)
            setHash('#/home')
            signIn()
          }} />
          : destination === 'library' ? (
          <section className="shell-page" aria-labelledby="page-title">
            <h1 id="page-title" ref={heading} tabIndex={-1}>Library</h1>
            <p className="page-intro">Choose an everyday situation to practise.</p>
            <LessonCards lessons={scriptedLessons} onOpen={openLesson} />
          </section>
        ) : destination === 'progress' ? (
          <section className="shell-page" aria-labelledby="page-title">
            <h1 id="page-title" ref={heading} tabIndex={-1}>Progress</h1>
            {saveNotices}
            {progress.status === 'loading' ? <p role="status">Loading progress…</p>
              : progress.status === 'error' ? (
                <div className="progress-empty">
                  <p role="alert">Could not load your progress.</p>
                  <button type="button" className="secondary" onClick={progress.retryLoad}>Retry progress</button>
                </div>
              ) : <>
            <section className="progress-summary" aria-labelledby="topic-progress">
              <h2 id="topic-progress">{deliveryTopic.title}</h2>
              <p>{completedActivities.length} of {modes.length} activities completed</p>
              <ol className="topic-progress" role="list">
                {modes.map(item => (
                  <li key={item.id}>
                    <a href={`#/${item.id}`}>{item.label}</a>
                    <span>{completedActivities.some(activity => activity.kind === item.id) ? 'Completed'
                      : 'Not completed'}</span>
                  </li>
                ))}
              </ol>
            </section>
            <div className="progress-summary">
              <h2>Scripted calls</h2>
              <p><strong>{completedCalls.length}</strong> of {scriptedLessons.length} lessons completed</p>
              <progress aria-label="Scripted calls completed" max={scriptedLessons.length} value={completedCalls.length} />
            </div>
            {completedCalls.length ? (
              <LessonCards lessons={completedCalls} onOpen={openLesson} />
            ) : (
              <div className="progress-empty">
                <h2>Complete your first lesson</h2>
                <p>Finish a conversation and reach its review to see it here.</p>
                <a className="primary app-action" href="#/library">Browse lessons</a>
              </div>
            )}</>}
          </section>
        ) : showMode ? (
          <section className="shell-page" aria-labelledby="page-title">
            <h1 id="page-title" ref={heading} tabIndex={-1}>{mode.label}</h1>
            <div className="featured-lesson">
              <div className="featured-content">
                <h2>{deliveryTopic.title}</h2>
                <p>{deliveryTopic.goal}</p>
                {modeLesson && (
                  <a className="primary app-action" id={`launch-${modeLesson.id}`}
                    href={`#/lesson/${modeLesson.id}`} onClick={openLesson}>{mode.start}</a>
                )}
              </div>
            </div>
          </section>
        ) : (
          <section className="shell-page home-page" aria-labelledby="page-title">
            <h1 id="page-title" ref={heading} tabIndex={-1}>Practise Finnish for everyday situations.</h1>
            <p className="page-intro">Listen to everyday Finnish and decide what to do next.</p>
            <div className="featured-lesson">
              <div className="featured-content">
                <h2>{featured.title}</h2>
                <p>{featured.goal}</p>
                <a className="primary app-action" id={`launch-${featured.id}`} href={`#/lesson/${featured.id}`}
                  onClick={openLesson}>Start lesson</a>
              </div>
              <div className="practice-art" aria-hidden="true">
                <div className="audio-wave"><i /><i /><i /><i /><i /></div>
              </div>
            </div>
          </section>
        )}
      </main>
      {!lesson && <footer className="shell-footer"><a href="#/home">Home</a><a href="#/privacy">Privacy</a><a href="#/help">Help</a></footer>}
    </>
  )
}
