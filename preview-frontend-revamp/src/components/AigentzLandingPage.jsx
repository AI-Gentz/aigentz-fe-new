import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  ArrowDown,
  ArrowUp,
  Check,
  CircleAlert,
  Layers,
  Copy,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MessageSquarePlus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
} from 'lucide-react'
import BrandLogo from './BrandLogo'
import ComposerMenu from './ComposerMenu'
import ThreadItem from './ThreadItem'
import { useAuth } from '../context/AuthContext'
import { usePageTitle } from '../hooks/usePageTitle'
import { useExplanationPreferences } from '../hooks/useExplanationPreferences'
import { API_ORIGIN, analyticsAPI, conversationAPI, redirectToLogin, refreshAccessToken } from '../services/api'
import { getActiveAccountId, getChatPlatform, setActiveAccountId, setChatPlatform } from '../services/session'
import './AigentzLandingPage.css'

const STARTERS = [
  'Why is ROAS dropping on my retargeting campaigns, and where should budget move?',
  'Which campaigns are wasting the most spend this week?',
  'Which creatives are showing signs of fatigue?',
]
const RECOMMENDATION_POLL_MS = 2000
const RECOMMENDATION_POLL_TRIES = 5

const timeLabel = (value) => {
  const date = value ? new Date(value) : new Date()
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date)
}

const dayLabel = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const days = Math.round((new Date(date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000)
  if (days === 0) return `Today ${timeLabel(value)}`
  if (days >= -6) return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(days, 'day')
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date)
}

const toolLabel = (name) => String(name || 'analysis').replaceAll('_', ' ')

const META_BLUE = '#0866ff'
const GOOGLE_DOT = 'conic-gradient(#4285f4 0 25%, #ea4335 0 50%, #fbbc04 0 75%, #34a853 0)'

const PLATFORM_OPTIONS = [
  {
    value: 'all',
    label: 'All platforms',
    hint: 'Every connected ad platform together',
    icon: Layers,
  },
  { value: 'meta', label: 'Meta', hint: 'Facebook and Instagram ads only', dot: META_BLUE },
  { value: 'google', label: 'Google Ads', hint: 'Search, Shopping and Performance Max only', dot: GOOGLE_DOT },
]

const STYLE_OPTIONS = [
  { value: 'simple', label: 'Simple', hint: 'Short answers in plain language' },
  { value: 'technical', label: 'Detailed', hint: 'Full analysis with the numbers' },
]

const PLACEHOLDERS = {
  all: 'Ask about all your ad platforms…',
  meta: 'Ask about your Meta campaigns…',
  google: 'Ask about your Google Ads campaigns…',
}

/** An error that says whether retrying can help and, when it can't, what to do instead. */
class ChatError extends Error {
  constructor(message, { retryable = true, action = null } = {}) {
    super(message)
    this.retryable = retryable
    this.action = action
  }
}

/** Turns a refused chat into plain words and a next step. Known account problems are not retryable. */
const chatError = async (response, platform) => {
  if (response.status === 429)
    return new ChatError('Too many requests right now. Wait a moment, then send your question again.')
  let code = ''
  let message = ''
  try {
    const detail = (await response.json())?.detail
    code = typeof detail === 'object' && detail ? detail.code || '' : ''
    message = typeof detail === 'string' ? detail : detail?.message || ''
  } catch {
    // Not JSON: fall through to the generic message.
  }
  if (code === 'META_CONNECTION_REQUIRED')
    return new ChatError(
      'There is no Meta ad account linked to your login yet. Ask your admin to connect one' +
        (platform === 'google' ? '.' : ', or ask about Google Ads for now.'),
      {
        retryable: false,
        action: platform === 'google' ? null : { label: 'Ask Google Ads instead', platform: 'google' },
      },
    )
  if (code === 'ACCOUNT_ACCESS_DENIED')
    return new ChatError('You do not have access to this ad account. Pick another account at the top of the page.', {
      retryable: false,
    })
  if (code === 'ACCOUNT_SELECTION_REQUIRED')
    return new ChatError('Choose an ad account at the top of the page, then send your question again.')
  if (message) return new ChatError(message, { retryable: response.status >= 500 })
  return new ChatError(`The assistant could not answer (error ${response.status}). Please try again.`)
}

const confidenceTone = (value) => {
  const level = String(value || '').toLowerCase()
  return level === 'high' ? 'positive' : level === 'low' ? 'risk' : 'neutral'
}

/** Splits a streamed chunk into complete SSE events; keeps the unfinished tail in buffer. */
function parseSse(chunk, buffer) {
  buffer.current += chunk
  const parts = buffer.current.split('\n\n')
  buffer.current = parts.pop()
  const events = []
  for (const part of parts) {
    for (const line of part.split('\n')) {
      if (!line.startsWith('data: ')) continue
      const raw = line.slice(6).trim()
      if (raw === '[DONE]') {
        events.push({ type: '__done__' })
        continue
      }
      try {
        events.push(JSON.parse(raw))
      } catch {
        /* skip malformed event */
      }
    }
  }
  return events
}

const fromServerMessage = (message) => ({
  id: message.id,
  role: message.role === 'user' ? 'user' : 'ai',
  text: message.content || '',
  time: message.created_at,
  tables: [],
  done: true,
})

function DataTable({ rows }) {
  const headers = Object.keys(rows[0] || {})
  if (!headers.length) return null
  return (
    <div className="ax-markdown">
      <table>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header}>{header.replaceAll('_', ' ')}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {headers.map((header) => (
                <td key={header}>{String(row[header] ?? '—')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CopyAnswer({ text }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      // Clipboard can be blocked (insecure origin, permissions); the text stays selectable.
    }
  }

  return (
    <button type="button" className={`ax-answer-tool${copied ? ' is-done' : ''}`} onClick={copy}>
      <span className="ax-swap" aria-hidden="true">
        <Copy size={13} className={copied ? '' : 'is-shown'} />
        <Check size={13} className={copied ? 'is-shown' : ''} />
      </span>
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  )
}

function Answer({ message, onRetry, onAction }) {
  const finished = message.done && !message.status
  return (
    <div className={`ax-answer${message.live ? ' is-live' : ''}`}>
      <span className="ax-answer-icon">
        <Sparkles size={15} />
      </span>
      <div className="ax-answer-body">
        {message.status && !message.done && (
          <p className="ax-answer-status" role="status">
            <LoaderCircle className="ax-spin" size={13} aria-hidden="true" />
            {message.status}
          </p>
        )}
        {message.text && (
          <div className="ax-markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.text}</ReactMarkdown>
          </div>
        )}
        {message.tables.map((rows, index) => (
          <DataTable key={index} rows={rows} />
        ))}
        {message.error && (
          <p className="ax-answer-error" role="alert">
            <CircleAlert size={15} aria-hidden="true" />
            <span>{message.error}</span>
          </p>
        )}
        {finished && (message.text || message.error || message.stopped) && (
          <div className="ax-answer-tools">
            {message.stopped && <span className="ax-answer-stopped">Stopped</span>}
            {message.text && <CopyAnswer text={message.text} />}
            {message.error && message.errorAction && message.query && onAction && (
              <button type="button" className="ax-answer-tool is-primary" onClick={() => onAction(message)}>
                <span>{message.errorAction.label}</span>
              </button>
            )}
            {(message.stopped || (message.error && message.retryable !== false)) && message.query && onRetry && (
              <button type="button" className="ax-answer-tool" onClick={() => onRetry(message.query)}>
                <RotateCcw size={13} aria-hidden="true" />
                <span>Try again</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function AssistantChat() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const routeConversationId = pathname.startsWith('/chat/') ? decodeURIComponent(pathname.slice(6)) || null : null

  const [accounts, setAccounts] = useState([])
  const [accountId, setAccountId] = useState(() => getActiveAccountId())
  const [chatPlatform, setChatPlatformState] = useState(() => getChatPlatform())
  const [conversations, setConversations] = useState([])
  const [conversationsState, setConversationsState] = useState('loading')
  const [messages, setMessages] = useState([])
  const [loadingConversation, setLoadingConversation] = useState(false)
  const [conversationError, setConversationError] = useState('')
  const [recommendations, setRecommendations] = useState([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [tab, setTab] = useState('chat')
  const [showJump, setShowJump] = useState(false)

  const conversationIdRef = useRef(routeConversationId)
  const threadIdRef = useRef(null)
  const createdIdRef = useRef(null)
  const busyRef = useRef(false)
  const streamControllerRef = useRef(null)
  const pollTimerRef = useRef(null)
  const scrollRef = useRef(null)
  const nearBottomRef = useRef(true)
  const inputRef = useRef(null)
  const messageCounterRef = useRef(0)

  const preferences = useExplanationPreferences({ userId: user?.id, conversationId: routeConversationId })
  const { getRequestFields, adoptConversation, applyPresentationEvent, changeStyle } = preferences
  const simpleStyle = preferences.style === 'simple'

  const stopStream = useCallback(() => {
    streamControllerRef.current?.abort()
    streamControllerRef.current = null
  }, [])

  useEffect(
    () => () => {
      stopStream()
      clearTimeout(pollTimerRef.current)
    },
    [stopStream],
  )

  // Ad accounts for the picker; keep the stored account if it is still available
  useEffect(() => {
    const controller = new AbortController()
    analyticsAPI
      .getMcpAccounts(controller.signal)
      .then((response) => {
        const list = Array.isArray(response) ? response : Array.isArray(response?.data) ? response.data : []
        setAccounts(list)
        if (list.length && !list.some((account) => account.id === getActiveAccountId())) {
          setActiveAccountId(list[0].id)
          setAccountId(list[0].id)
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  const loadConversations = useCallback(
    async (signal) => {
      try {
        const data = await conversationAPI.list(accountId, 1, 50)
        if (signal?.aborted) return
        setConversations(data.items || [])
        setConversationsState('ready')
      } catch {
        if (!signal?.aborted) setConversationsState('error')
      }
    },
    [accountId],
  )

  useEffect(() => {
    const controller = new AbortController()
    // State is only set after the request resolves, not synchronously
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadConversations(controller.signal)
    return () => controller.abort()
  }, [loadConversations])

  const loadRecommendations = useCallback(
    async (conversationId) => {
      try {
        const data = await conversationAPI.getRecommendations(conversationId, accountId)
        const list = Array.isArray(data) ? data : []
        if (conversationIdRef.current === conversationId) setRecommendations(list)
        return list
      } catch {
        return null
      }
    },
    [accountId],
  )

  // Extraction runs in the background after a reply, so check a few times for new actions
  const pollRecommendations = useCallback(
    (conversationId, knownCount) => {
      clearTimeout(pollTimerRef.current)
      const check = async (attempt) => {
        const list = await loadRecommendations(conversationId)
        if (conversationIdRef.current !== conversationId) return
        if ((list?.length ?? 0) <= knownCount && attempt + 1 < RECOMMENDATION_POLL_TRIES) {
          pollTimerRef.current = setTimeout(() => check(attempt + 1), RECOMMENDATION_POLL_MS)
        }
      }
      pollTimerRef.current = setTimeout(() => check(0), RECOMMENDATION_POLL_MS)
    },
    [loadRecommendations],
  )

  // Open the conversation named in the URL (or start fresh on "/").
  // Resetting the chat state here is intentional: the page stays mounted across URL changes.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (routeConversationId && createdIdRef.current === routeConversationId) {
      createdIdRef.current = null // created by this page; its reply is already streaming in
      return undefined
    }
    stopStream()
    clearTimeout(pollTimerRef.current)
    conversationIdRef.current = routeConversationId
    threadIdRef.current = null
    setConversationError('')
    setRecommendations([])
    if (!routeConversationId) {
      setMessages([])
      setLoadingConversation(false)
      return undefined
    }
    const controller = new AbortController()
    setLoadingConversation(true)
    setMessages([])
    conversationAPI
      .get(routeConversationId, accountId, controller.signal)
      .then((data) => {
        threadIdRef.current = data.thread_id || null
        setMessages((data.messages || []).map(fromServerMessage))
        setLoadingConversation(false)
        nearBottomRef.current = true
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setConversationError('This conversation could not be opened. Pick another one or start a new chat.')
        setLoadingConversation(false)
      })
    loadRecommendations(routeConversationId)
    return () => controller.abort()
  }, [routeConversationId, accountId, stopStream, loadRecommendations])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Keep the newest message in view while the user is reading the bottom
  useEffect(() => {
    const element = scrollRef.current
    if (element && nearBottomRef.current) element.scrollTop = element.scrollHeight
  }, [messages])

  const handleScroll = () => {
    const element = scrollRef.current
    if (!element) return
    nearBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
    setShowJump(!nearBottomRef.current)
  }

  const jumpToLatest = () => {
    const element = scrollRef.current
    if (!element) return
    nearBottomRef.current = true
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    element.scrollTo({ top: element.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
  }

  // Stop the answer that is streaming now; keeps what has arrived so far.
  const stopGenerating = () => {
    const controller = streamControllerRef.current
    if (!controller) return
    controller.userStopped = true
    stopStream()
    inputRef.current?.focus()
  }

  const startNewChat = () => {
    stopStream()
    clearTimeout(pollTimerRef.current)
    conversationIdRef.current = null
    threadIdRef.current = null
    setMessages([])
    setRecommendations([])
    setConversationError('')
    setTab('chat')
    if (pathname !== '/') navigate('/')
    inputRef.current?.focus()
  }

  const [threadQuery, setThreadQuery] = useState('')
  const visibleConversations = threadQuery.trim()
    ? conversations.filter((conversation) =>
        (conversation.title || '').toLowerCase().includes(threadQuery.trim().toLowerCase()),
      )
    : conversations

  // Rename shows at once; if the server refuses, the list is reloaded to the saved names.
  const renameConversation = async (conversation, title) => {
    setConversations((current) => current.map((item) => (item.id === conversation.id ? { ...item, title } : item)))
    try {
      await conversationAPI.rename(conversation.id, accountId, title)
    } catch {
      loadConversations()
    }
  }

  const deleteConversation = async (conversation) => {
    setConversations((current) => current.filter((item) => item.id !== conversation.id))
    if (conversation.id === routeConversationId) startNewChat()
    try {
      await conversationAPI.delete(conversation.id, accountId)
    } catch {
      loadConversations()
    }
  }

  const changeAccount = (event) => {
    setActiveAccountId(event.target.value)
    setAccountId(event.target.value)
    startNewChat()
  }

  // The assistant keeps one working session per set of accounts, so a new scope starts a new chat.
  const changePlatform = (platform) => {
    if (platform === chatPlatform) return
    setChatPlatform(platform)
    setChatPlatformState(platform)
    // Stay in the same chat. The assistant keeps a separate memory per platform choice, so mark
    // the switch: answers after this line don't recall what was said under the previous platform.
    if (messages.length) {
      messageCounterRef.current += 1
      const label = PLATFORM_OPTIONS.find((option) => option.value === platform)?.label || platform
      setMessages((current) => [
        ...current,
        { id: `switch-${messageCounterRef.current}`, role: 'notice', text: `Switched to ${label}` },
      ])
    }
  }

  // An error's suggested next step, e.g. switch to Google Ads and ask the same question there.
  const runErrorAction = (message) => {
    const { platform } = message.errorAction || {}
    if (!platform) return
    changePlatform(platform)
    send(message.query, platform)
  }

  const handleLogout = async () => {
    stopStream()
    await logout()
    navigate('/login')
  }

  const send = async (text, platform = chatPlatform) => {
    const query = text.trim()
    if (!query || busyRef.current || loadingConversation) return
    busyRef.current = true
    setStreaming(true)
    setInput('')
    setTab('chat')
    setConversationError('')
    nearBottomRef.current = true

    messageCounterRef.current += 1
    const answerId = `answer-${messageCounterRef.current}`
    setMessages((current) => [
      ...current,
      {
        id: `question-${messageCounterRef.current}`,
        role: 'user',
        text: query,
        time: new Date().toISOString(),
        tables: [],
        done: true,
        live: true,
      },
      { id: answerId, role: 'ai', text: '', status: 'Thinking…', tables: [], done: false, live: true, query },
    ])

    const live = { text: '', status: 'Thinking…', tables: [], error: '', done: false }
    let frame = null
    const render = () => {
      frame = null
      setMessages((current) =>
        current.map((message) =>
          message.id === answerId ? { ...message, ...live, tables: [...live.tables] } : message,
        ),
      )
    }
    const scheduleRender = () => {
      if (frame === null) frame = requestAnimationFrame(render)
    }

    const controller = new AbortController()
    streamControllerRef.current = controller
    let conversationId = conversationIdRef.current
    const knownRecommendations = recommendations.length
    try {
      const preferenceFields = getRequestFields()
      if (!conversationId) {
        const conversation = await conversationAPI.create(
          accountId,
          query.slice(0, 100),
          crypto.randomUUID(),
          preferenceFields.explanation_style,
        )
        if (controller.signal.aborted) return
        adoptConversation(conversation)
        conversationId = conversation.id
        conversationIdRef.current = conversation.id
        threadIdRef.current = conversation.thread_id || null
        createdIdRef.current = conversation.id
        setConversations((current) => [conversation, ...current.filter((item) => item.id !== conversation.id)])
        navigate(`/chat/${encodeURIComponent(conversation.id)}`, { replace: true })
      }

      // account_id is a Meta account, so it is sent only for Meta or All platforms, and only when it is one of
      // the user's accounts (the stored default may belong to nobody); otherwise the server picks.
      const metaAccount =
        platform !== 'google' && accounts.some((account) => account.id === accountId) ? accountId : undefined
      const requestChat = () => {
        const token = sessionStorage.getItem('access_token')
        return fetch(`${API_ORIGIN}/api/agent/chat`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({
            query,
            session_id: threadIdRef.current || conversationId,
            platform,
            ...(metaAccount ? { account_id: metaAccount } : {}),
            ...preferenceFields,
          }),
          signal: controller.signal,
        })
      }
      let response = await requestChat()
      if (response.status === 401) {
        try {
          await refreshAccessToken()
        } catch {
          redirectToLogin()
          throw new Error('Your session has expired. Please sign in again.')
        }
        response = await requestChat()
      }
      if (!response.ok) throw await chatError(response, platform)

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      const buffer = { current: '' }
      let finished = false
      while (!finished) {
        const { value, done } = await reader.read()
        if (done) break
        for (const event of parseSse(decoder.decode(value, { stream: true }), buffer)) {
          if (event.type === '__done__') {
            finished = true
            break
          }
          if (event.type === 'presentation_preference') applyPresentationEvent(event, conversationId)
          else if (event.type === 'thinking') live.status = live.text ? live.status : 'Thinking…'
          else if (event.type === 'text') {
            live.text += event.content || ''
            live.status = ''
          } else if (event.type === 'tool_call') live.status = `Running ${toolLabel(event.tool || event.name)}…`
          else if (event.type === 'tool_output') live.status = 'Reviewing the results…'
          else if (event.type === 'command_start') live.status = `Running /${event.command}…`
          else if (event.type === 'data' && Array.isArray(event.content) && event.content.length)
            live.tables.push(event.content)
          else if (event.type === 'error' || event.error)
            live.error = event.content || event.error || 'Something went wrong while answering.'
        }
        scheduleRender()
      }
      if (!live.text && !live.tables.length && !live.error) live.error = 'No answer came back. Please try again.'
    } catch (error) {
      if (controller.userStopped) live.stopped = true
      else if (error.name !== 'AbortError') {
        live.error = error.message || 'The assistant could not be reached. Please try again.'
        live.retryable = error.retryable !== false
        live.errorAction = error.action || null
      }
    } finally {
      if (controller.userStopped) {
        live.stopped = true
        live.error = ''
      }
      if (frame !== null) cancelAnimationFrame(frame)
      live.done = true
      live.status = ''
      render()
      if (streamControllerRef.current === controller) streamControllerRef.current = null
      busyRef.current = false
      setStreaming(false)
      if (conversationId && !controller.signal.aborted) {
        loadConversations()
        pollRecommendations(conversationId, knownRecommendations)
      } else if (conversationId && controller.userStopped) {
        loadConversations()
      }
    }
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send(input)
    }
  }

  const accountName = accounts.find((account) => account.id === accountId)?.name
  const showStarters = !routeConversationId && !messages.length && !loadingConversation

  return (
    <section className="ax-preview-section" aria-label="AIGENTZ assistant">
      <div className="ax-container">
        <main className="ax-preview is-fullscreen" aria-label="AIGENTZ chat">
          <h1 className="ax-visually-hidden">AIGENTZ chat</h1>
          <div className="ax-topline">
            <Link to="/" className="ax-brand-box" aria-label="AIGENTZ chat home">
              <BrandLogo className="ax-logo" variant="wordmark" />
            </Link>
            <div className="ax-preview-toolbar">
              <div className="ax-preview-identity">
                {accounts.length > 1 ? (
                  <select
                    className="ax-account ax-account-select"
                    value={accountId}
                    onChange={changeAccount}
                    disabled={streaming}
                    aria-label="Ad account"
                  >
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name || account.id}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="ax-account">{accountName || accountId}</span>
                )}
                <span className="ax-scope-platform">
                  · {PLATFORM_OPTIONS.find((option) => option.value === chatPlatform)?.label}
                </span>
                {streaming && <span className="ax-sync">Analyzing…</span>}
              </div>
              <div className="ax-preview-tools">
                <Link to="/dashboard" className="ax-expand" aria-label="Dashboard">
                  <LayoutDashboard size={15} />
                  <span>Dashboard</span>
                </Link>
                <button type="button" className="ax-expand" aria-label="Log out" onClick={handleLogout}>
                  <LogOut size={15} />
                  <span>Log out</span>
                </button>
              </div>
            </div>
          </div>
          <div className="ax-mobile-tabs" role="tablist" aria-label="Chat panels">
            {[
              ['chat', 'Chat'],
              ['history', 'History'],
              ['actions', `Actions (${recommendations.length})`],
            ].map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
          <div className="ax-preview-grid">
            <aside className={`ax-preview-history${tab === 'history' ? ' is-active' : ''}`} aria-label="Conversations">
              <div className="ax-new-chat-card">
                <button type="button" className="ax-new-chat" onClick={startNewChat}>
                  <MessageSquarePlus size={15} />
                  New chat
                </button>
              </div>
              <div className="ax-history-card">
                <div className="ax-small-label">Recent threads</div>
                {conversationsState === 'loading' && <p className="ax-history-note">Loading conversations…</p>}
                {conversationsState === 'error' && (
                  <p className="ax-history-note">
                    Conversations could not be loaded.{' '}
                    <button type="button" className="ax-link-button" onClick={() => loadConversations()}>
                      Try again
                    </button>
                  </p>
                )}
                {conversationsState === 'ready' && !conversations.length && (
                  <p className="ax-history-note">Your conversations will appear here.</p>
                )}
                {conversations.length > 4 && (
                  <input
                    type="search"
                    className="ax-thread-search"
                    placeholder="Search chats"
                    aria-label="Search chats"
                    value={threadQuery}
                    onChange={(event) => setThreadQuery(event.target.value)}
                  />
                )}
                {visibleConversations.map((conversation) => (
                  <ThreadItem
                    key={conversation.id}
                    conversation={conversation}
                    selected={conversation.id === routeConversationId}
                    meta={`${
                      conversation.message_count ? `${conversation.message_count} messages` : 'New conversation'
                    } · ${dayLabel(conversation.updated_at || conversation.created_at)}`}
                    onOpen={() => setTab('chat')}
                    onRename={renameConversation}
                    onDelete={deleteConversation}
                  />
                ))}
                {threadQuery && !visibleConversations.length && (
                  <p className="ax-history-note">No chats match “{threadQuery}”.</p>
                )}
              </div>
            </aside>

            <div className={`ax-preview-chat${tab === 'chat' ? ' is-active' : ''}`}>
              <div className="ax-preview-messages" ref={scrollRef} onScroll={handleScroll} aria-busy={streaming}>
                {loadingConversation && (
                  <p className="ax-answer-status" role="status">
                    <LoaderCircle className="ax-spin" size={13} aria-hidden="true" />
                    Opening conversation…
                  </p>
                )}
                {conversationError && (
                  <p className="ax-answer-error" role="alert">
                    {conversationError}
                  </p>
                )}
                {showStarters && (
                  <div className="ax-answer">
                    <span className="ax-answer-icon">
                      <Sparkles size={15} />
                    </span>
                    <div className="ax-answer-body">
                      <div className="ax-markdown">
                        <p>
                          Ask anything about your ad account — performance, wasted spend, budgets, audiences, or
                          creatives.
                        </p>
                      </div>
                      <div className="ax-starters">
                        {STARTERS.map((starter) => (
                          <button key={starter} type="button" className="ax-starter" onClick={() => send(starter)}>
                            {starter}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                {messages.map((message) =>
                  message.role === 'notice' ? (
                    <div className="ax-switch-note" role="note" key={message.id}>
                      <span>{message.text}</span>
                    </div>
                  ) : message.role === 'user' ? (
                    <div className={`ax-question${message.live ? ' is-live' : ''}`} key={message.id}>
                      <div>{message.text}</div>
                      <small>{timeLabel(message.time)}&nbsp; · &nbsp;You</small>
                    </div>
                  ) : (
                    <Answer
                      key={message.id}
                      message={message}
                      onRetry={streaming ? null : (query) => send(query)}
                      onAction={streaming ? null : runErrorAction}
                    />
                  ),
                )}
              </div>
              <button
                type="button"
                className={`ax-jump${showJump && messages.length ? ' is-shown' : ''}`}
                onClick={jumpToLatest}
                aria-hidden={!(showJump && messages.length)}
                tabIndex={showJump && messages.length ? 0 : -1}
              >
                <ArrowDown size={14} aria-hidden="true" /> Latest
              </button>
              <form
                className="ax-preview-input"
                onClick={(event) => {
                  // The whole box acts as the text field, except its buttons and menus.
                  if (!event.target.closest('button, [role="menu"]')) inputRef.current?.focus()
                }}
                onSubmit={(event) => {
                  event.preventDefault()
                  send(input)
                }}
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={PLACEHOLDERS[chatPlatform]}
                  aria-label="Message the assistant"
                  disabled={loadingConversation}
                />
                <div className="ax-composer-bar">
                  <div className="ax-composer-options">
                    <ComposerMenu
                      label="Ad platform"
                      value={chatPlatform}
                      options={PLATFORM_OPTIONS}
                      onChange={changePlatform}
                      disabled={streaming}
                    />
                    <ComposerMenu
                      label="Answer style"
                      icon={SlidersHorizontal}
                      value={simpleStyle ? 'simple' : 'technical'}
                      options={STYLE_OPTIONS}
                      onChange={changeStyle}
                      disabled={preferences.saving}
                    />
                  </div>
                  {streaming ? (
                    <button
                      type="button"
                      className="ax-input-send is-stop"
                      aria-label="Stop generating"
                      onClick={stopGenerating}
                    >
                      <Square size={11} fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className="ax-input-send"
                      aria-label="Send message"
                      disabled={!input.trim() || loadingConversation}
                    >
                      <ArrowUp size={16} />
                    </button>
                  )}
                </div>
              </form>
              <p className="ax-composer-hint">
                <kbd>Enter</kbd> to send · <kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line
              </p>
            </div>

            <aside
              className={`ax-preview-actions${tab === 'actions' ? ' is-active' : ''}`}
              aria-label="Suggested actions"
            >
              <div className="ax-actions-head">
                <div>
                  <ShieldCheck size={16} />
                  <strong>Suggested actions</strong>
                </div>
                {recommendations.length > 0 && (
                  <span>
                    {recommendations.length} {recommendations.length === 1 ? 'idea' : 'ideas'}
                  </span>
                )}
              </div>
              {!recommendations.length && (
                <p className="ax-actions-empty">
                  Actions the assistant recommends in this conversation will appear here.
                </p>
              )}
              {recommendations.map((recommendation) => (
                <article className="ax-action-card" key={recommendation.id}>
                  <div className="ax-action-meta">
                    <span className={confidenceTone(recommendation.confidence)}>
                      {String(recommendation.category || 'Action').replaceAll('_', ' ')}
                    </span>
                    <small>
                      {recommendation.expected_impact ||
                        recommendation.campaign_name ||
                        `${recommendation.confidence} confidence`}
                    </small>
                  </div>
                  <h3>{recommendation.title}</h3>
                  <p>{recommendation.description}</p>
                </article>
              ))}
              <div className="ax-actions-foot">
                <LockKeyhole size={14} /> You approve any change
              </div>
            </aside>
          </div>
        </main>
      </div>
    </section>
  )
}

export default function AigentzLandingPage() {
  usePageTitle('Chat')
  return (
    <div className="ax-page">
      <AssistantChat />
    </div>
  )
}
