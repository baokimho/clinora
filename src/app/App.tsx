import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { deliveryLessons, lessonCatalogue, practiceTopics } from '../content/lesson-catalogue'
import { VoiceChat } from '../features/voice/VoiceChat'
import { LessonRoom } from './LessonRoom'
import { AuthControls } from './AuthControls'
import { Help, Privacy, ResetPassword } from './AccountPages'
import { LessonCards, PracticeCatalogue, lessonCataloguePath, practiceLocation, practicePath } from './PracticeCatalogue'
import { useAuth } from './useAuth'
import { useProgress } from './useProgress'
import './shell.css'

function plainClick(event: MouseEvent<HTMLAnchorElement>) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
}

function canonicalPath(hash: string) {
  if (hash === '#/home' || hash === '#/library') return practicePath
  if (hash === '#/vocabulary' || hash === '#/listen-and-speak' || hash === '#/conversation') {
    return lessonCataloguePath('delivery-practice')
  }
  return hash
}

function resetLinkToken(hash: string) {
  const [path, search] = hash.split('?')
  return path === '#/reset-password' ? new URLSearchParams(search).get('token') : null
}

export function App() {
  const [hash, setHash] = useState(() => canonicalPath(window.location.hash.split('?')[0]))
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
  const isSettings = hash === '#/settings'
  const isProgress = hash === '#/progress'
  const isVoice = hash === '#/voice'
  const catalogue = !lesson && !missingLesson && !isReset && !isPrivacy && !isHelp && !isSettings && !isProgress && !isVoice
  const { topic, level } = practiceLocation(hash)
  const title = lesson?.title ?? (missingLesson ? 'Lesson unavailable' : isReset ? 'Reset password'
    : isPrivacy ? 'Privacy' : isHelp ? 'Help' : isSettings ? 'Settings' : isProgress ? 'Progress' : isVoice ? 'Talk with AI'
    : level?.title ?? topic?.title ?? 'Conversation practice')
  const savedOrigin: unknown = window.history.state?.lessonOrigin
  const origin = typeof savedOrigin === 'string' ? savedOrigin : undefined
  const fromCatalogue = origin === practicePath || origin?.startsWith(practicePath + '/')
  const exit = origin === '#/progress' ? { href: origin, label: 'Back to Progress' }
    : { href: fromCatalogue && origin ? origin : lessonCataloguePath(lesson?.id ?? 'delivery-practice'), label: 'Back to conversations' }
  const conversations = practiceTopics.flatMap(item => item.levels.flatMap(entry => entry.lessons))
  const completed = conversations.filter(item => progress.ids.includes(item.id))
  const previouslyCompleted = deliveryLessons.filter(item => progress.ids.includes(item.id))

  useEffect(() => {
    function sync() {
      const incoming = window.location.hash
      const path = incoming.split('?')[0]
      const canonical = canonicalPath(path)
      if (path === '#/reset-password' && incoming !== path) {
        setResetToken(resetLinkToken(incoming))
        window.history.replaceState(null, '', path)
      } else if (path !== '#/reset-password') {
        setResetToken(null)
        if (canonical !== path) window.history.replaceState(null, '', canonical)
      }
      setHash(canonical)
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
    const parentLink = catalogue && prior?.hash.startsWith((hash || practicePath) + '/')
      ? Array.from(document.querySelectorAll<HTMLAnchorElement>('main a')).find(link => link.hash === prior.hash)
      : null
    const focusTarget = opener ?? parentLink ?? heading.current
    focusTarget?.focus()
  }, [catalogue, hash, lesson, title])

  function openLesson(event: MouseEvent<HTMLAnchorElement>) {
    if (!plainClick(event)) return
    event.preventDefault()
    const nextHash = event.currentTarget.hash
    window.history.pushState({ lessonOrigin: hash || practicePath }, '', nextHash)
    setHash(nextHash)
  }

  function exitLesson(event: MouseEvent<HTMLAnchorElement>) {
    if (!plainClick(event)) return
    event.preventDefault()
    if (fromCatalogue || origin === '#/progress') window.history.back()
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
    <div className="app-shell">
      <header className="app-header">
        <div className="sidebar-inner">
          <a className="wordmark" href={practicePath}>Sano <span>Vaan</span></a>
          {!lesson && (
            <>
              <nav className="app-nav" aria-label="Main navigation">
                <a href={practicePath} aria-label="Conversation practice" aria-current={catalogue ? 'page' : undefined}>
                  <NavIcon name="conversation" /><span>Conversation practice</span>
                </a>
                <a href="#/voice" aria-current={isVoice ? 'page' : undefined}>
                  <NavIcon name="voice" /><span>Talk with AI</span>
                </a>
              </nav>
              <div className="sidebar-bottom">
                <a className="settings-link" href="#/progress" aria-label="Progress" aria-current={isProgress ? 'page' : undefined}>
                  <NavIcon name="progress" /><span>Progress</span>
                </a>
                <a className="settings-link" href="#/settings" aria-label="Settings" aria-current={isSettings ? 'page' : undefined}>
                  <NavIcon name="settings" /><span>Settings</span>
                </a>
              </div>
            </>
          )}
          <AuthControls visible={!lesson && !isReset} auth={auth} locationKey={hash} signInIntent={signInIntent} />
        </div>
      </header>
      <div className="app-content">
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
              <a className="primary app-action" href={practicePath}>Back to topics</a>
            </section>
          ) : isVoice ? <VoiceChat headingRef={heading} />
            : isPrivacy ? <Privacy headingRef={heading} />
            : isHelp ? <Help headingRef={heading} />
            : isSettings ? (
              <section className="shell-page account-page" aria-labelledby="page-title">
                <h1 id="page-title" ref={heading} tabIndex={-1}>Settings</h1>
                <section className="settings-panel" aria-labelledby="account-settings">
                  <h2 id="account-settings">Account</h2>
                  {auth.user
                    ? <p>Signed in as <strong>{auth.user.email}</strong>. Your lesson progress syncs to your account.</p>
                    : <p>Guest progress stays in this browser. Use the account menu to sign in or create an account.</p>}
                </section>
                <nav className="settings-links" aria-label="Support and privacy">
                  <a href="#/privacy">Privacy</a>
                  <a href="#/help">Help</a>
                </nav>
              </section>
            ) : isReset ? <ResetPassword key={resetToken ?? ''} token={resetToken} headingRef={heading} onSignIn={() => {
              window.history.replaceState(null, '', practicePath)
              setResetToken(null)
              setHash(practicePath)
              signIn()
            }} /> : isProgress ? (
              <section className="shell-page" aria-labelledby="page-title">
                <h1 id="page-title" ref={heading} tabIndex={-1}>Progress</h1>
                {saveNotices}
                {progress.status === 'loading' ? <p role="status">Loading progress…</p>
                  : progress.status === 'error' ? (
                    <div className="progress-empty">
                      <p role="alert">Could not load your progress.</p>
                      <button type="button" className="secondary" onClick={progress.retryLoad}>Retry progress</button>
                    </div>
                  ) : (
                    <>
                      <div className="progress-summary">
                        <p><strong>{completed.length}</strong> of {conversations.length} conversations completed</p>
                        <progress aria-label="Conversations completed" max={conversations.length} value={completed.length} />
                      </div>
                      {completed.length > 0 && <LessonCards lessons={completed} completedIds={[]} onOpen={openLesson} />}
                      {previouslyCompleted.length > 0 && (
                        <section className="progress-summary" aria-labelledby="earlier-practice">
                          <h2 id="earlier-practice">Earlier delivery practice</h2>
                          <ul className="lesson-list">
                            {previouslyCompleted.map(activity => (
                              <li key={activity.id}>{activity.kind === 'vocabulary' ? 'Vocabulary'
                                : activity.kind === 'listen-and-speak' ? 'Listen & Speak' : 'Conversation'} · Completed</li>
                            ))}
                          </ul>
                        </section>
                      )}
                      <a className="primary app-action" href={practicePath}>Browse conversations</a>
                    </>
                  )}
              </section>
            ) : <PracticeCatalogue hash={hash} headingRef={heading} onOpen={openLesson} completedIds={progress.ids} />}
        </main>
      </div>
    </div>
  )
}

function NavIcon({ name }: { name: 'conversation' | 'voice' | 'progress' | 'settings' }) {
  const paths = {
    conversation: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z',
    voice: 'M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z M5 10v1a7 7 0 0 0 14 0v-1 M12 18v4 M9 22h6',
    progress: 'M3 3v18h18 M18 17V9 M13 17V5 M8 17v-3',
    settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.6 2.8-.2-.1a1.7 1.7 0 0 0-1.9.3l-.1.1h-3.2l-.1-.2a1.7 1.7 0 0 0-1.6-1l-.2.1-2.8-1.6.1-.2a1.7 1.7 0 0 0-.3-1.9l-.1-.1v-3.2l.2-.1a1.7 1.7 0 0 0 1-1.6l-.1-.2 1.6-2.8.2.1a1.7 1.7 0 0 0 1.9-.3l.1-.1h3.2l.1.2a1.7 1.7 0 0 0 1.6 1l.2-.1 2.8 1.6-.1.2a1.7 1.7 0 0 0 .3 1.9l.1.1v3.2z',
  }

  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}
