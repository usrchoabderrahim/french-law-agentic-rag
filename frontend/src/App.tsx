import {
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react'

import {
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'

import MainLayout from './components/layout/MainLayout'
import Sidebar from './components/layout/Sidebar'
import type { WorkspaceView } from './components/layout/Sidebar'

import AdminJobsPage from './components/admin/AdminJobsPage'
import AdminTracePage from './components/admin/AdminTracePage'

import ChatHeader from './components/chat/ChatHeader'
import ChatWelcome from './components/chat/ChatWelcome'
import ChatInput from './components/chat/ChatInput'
import ChatMessage from './components/chat/ChatMessage'
import LoginPage from './components/auth/LoginPage'

import SourcesPage from './components/sources/SourcesPage'
import SourcePanel from './components/sources/SourcePanel'
import type { LegalSource } from './components/sources/SourceCard'

import SettingsPage from './components/settings/SettingsPage'

import type {
  Conversation,
  Message,
  MessageFeedback,
} from './types/chat'

import type {
  Corpus,
  ConversationDetail,
  Job,
  User,
  ApiError,
} from './lib/api-types'

import {
  ensureVisitor,
  getCurrentUser,
  getConversations,
  getConversation,
  createConversation,
  deleteConversation,
  askQuestion,
  getJob,
  logout,
  USE_MOCK,
} from './lib/api'

import { DEFAULT_SETTINGS } from './types/settings'
import type { AppSettings } from './types/settings'

import { useTheme } from './hooks/useTheme'

const SETTINGS_STORAGE_KEY = 'legal-assistant-settings'
const MAX_QUESTION_LENGTH = 2000

type CorpusId = Corpus['id']

const DEFAULT_CORPORA: CorpusId[] = [
  'fstbm',
  'ocr',
]

// Load application settings
function loadSettings(): AppSettings {
  try {
    const saved = localStorage.getItem(
      SETTINGS_STORAGE_KEY
    )

    if (!saved) {
      return { ...DEFAULT_SETTINGS }
    }

    const parsed = JSON.parse(saved)

    return {
      theme:
        parsed.theme === 'light' ||
        parsed.theme === 'dark' ||
        parsed.theme === 'system'
          ? parsed.theme
          : DEFAULT_SETTINGS.theme,

      showMetadata:
        typeof parsed.showMetadata === 'boolean'
          ? parsed.showMetadata
          : DEFAULT_SETTINGS.showMetadata,

      showReferences:
        typeof parsed.showReferences === 'boolean'
          ? parsed.showReferences
          : DEFAULT_SETTINGS.showReferences,
    }

  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

// Validate legal questions
function isValidQuestion(question: string): boolean {
  const trimmed = question.trim()

  return (
    trimmed.length > 0 &&
    trimmed.length <= MAX_QUESTION_LENGTH
  )
}

// Convert API errors into French messages
function getErrorMessage(error: unknown): string {

  if (
    error &&
    typeof error === 'object' &&
    'error' in error
  ) {

    const apiError = error as ApiError

    switch (apiError.error?.code) {

      case 'question_empty':
        return 'Écrivez une question.'

      case 'question_too_long':
        return 'La question dépasse 2000 caractères.'

      case 'invalid_corpora':
        return 'Choisissez au moins un corpus.'

      case 'job_in_progress':
        return 'Une question est déjà en cours dans cette conversation.'

      case 'rate_limited': {

        const seconds = Number(
          apiError.error.details?.retry_after
        )

        if (
          Number.isFinite(seconds) &&
          seconds > 0
        ) {
          return `Trop de questions. Réessayez dans ${Math.ceil(
            seconds / 60
          )} minute(s).`
        }

        return 'Trop de questions. Réessayez plus tard.'
      }

      case 'rag_not_ready':
        return "L'assistant démarre. Veuillez réessayer."

      case 'http_401':
      case 'unauthorized':
      case 'invalid_token':
        return 'Votre session a expiré. Veuillez vous reconnecter.'

      case 'http_403':
      case 'forbidden':
        return 'Accès non autorisé.'

      case 'http_404':
      case 'not_found':
        return 'Conversation ou traitement introuvable.'

      case 'network_error':
        return 'Impossible de contacter le serveur.'

      case 'invalid_response':
        return 'La réponse du serveur est invalide.'

      default:
        return (
          apiError.error?.message ||
          'Une erreur est survenue.'
        )
    }
  }

  if (error instanceof Error) {
    return error.message
  }

  return 'Une erreur est survenue. Veuillez réessayer.'
}

// Convert the backend conversation into our existing UI format
function convertConversation(
  detail: ConversationDetail
): Conversation {

  const sources: LegalSource[] = []

  const messages: Message[] =
    detail.messages.map((message, index) => {

      if (
        message.author === 'user' ||
        !message.answer
      ) {

        return {
          id: index + 1,
          role: message.author,
          content: message.content,
          jobId: message.job_id ?? undefined,
        }
      }

      const answer = message.answer

      const citationMap =
        new Map<number, number>()

      const messageSources: number[] = []

      const canDisplaySources =
        !answer.degraded &&
        answer.status !== 'je_ne_sais_pas' &&
        answer.status !== 'refus'

      if (canDisplaySources) {

        for (const citation of answer.citations) {

          const sourceId = sources.length + 1

          citationMap.set(
            citation.n,
            sourceId
          )

          sources.push({
            id: sourceId,
            document: citation.document,
            page: citation.page ?? undefined,
            excerpt: citation.extract,
            chunkId: citation.chunk_id,
          })

          messageSources.push(sourceId)
        }
      }

      // Backend citation numbers restart for each answer.
      // Use unique source IDs across the conversation.
      let content = answer.answer.replace(
        /\[(\d+)\]/g,
        (match, number: string) => {

          const mappedId = citationMap.get(
            Number(number)
          )

          return mappedId === undefined
            ? match
            : `[${mappedId}]`
        }
      )

      if (answer.degraded) {

        content =
          'Le service est momentanément saturé. Veuillez réessayer plus tard.'
      }

      if (
        answer.warning &&
        !answer.degraded
      ) {

        content += `\n\n⚠️ ${answer.warning}`
      }

      if (
        answer.status === 'partielle' &&
        answer.not_found.length > 0 &&
        !content.includes(
          "Ce que je n'ai pas trouvé"
        )
      ) {

        content +=
          "\n\n### Ce que je n'ai pas trouvé\n\n" +
          answer.not_found
            .map((item) => `- ${item}`)
            .join('\n')
      }

      return {
        id: index + 1,
        role: 'assistant',

        content,
        sources: messageSources,

        verified:
          !USE_MOCK &&
          answer.status === 'reponse' &&
          answer.route === 'recherche' &&
          messageSources.length > 0 &&
          !answer.degraded,

        insufficientEvidence:
          answer.status === 'je_ne_sais_pas' &&
          !answer.degraded,

        status: answer.status,

        degraded: answer.degraded,

        jobId: message.job_id ?? undefined,

        confidence:
          answer.status === 'je_ne_sais_pas' ||
          answer.status === 'refus' ||
          answer.degraded ||
          answer.route === 'direct'
            ? null
            : answer.confidence,

        feedback: null,
      }
    })

  return {
    id: detail.id,
    title: detail.title || 'Nouvelle discussion',
    messages,
    sources,
    createdAt: detail.created_at,
    updatedAt: detail.updated_at,
  }
}

// Find the latest job that may need polling
function findPendingJob(
  detail: ConversationDetail
): string | null {

  const latestQuestion = [...detail.messages]
    .reverse()
    .find(
      (message) =>
        message.author === 'user' &&
        message.job_id
    )

  if (!latestQuestion?.job_id) {
    return null
  }

  const completed = detail.messages.some(
    (message) =>
      message.author === 'assistant' &&
      message.job_id === latestQuestion.job_id
  )

  return completed
    ? null
    : latestQuestion.job_id
}

// Download exported data
function downloadFile(
  content: string,
  filename: string,
  mimeType: string
) {

  const blob = new Blob(
    [content],
    { type: mimeType }
  )

  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')

  try {

    link.href = url
    link.download = filename

    document.body.appendChild(link)
    link.click()

  } finally {

    link.remove()

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }
}

// Cancellable delay between polling requests
function wait(
  milliseconds: number,
  signal: AbortSignal
): Promise<void> {

  return new Promise((resolve, reject) => {

    if (signal.aborted) {

      reject(
        new DOMException(
          'Aborted',
          'AbortError'
        )
      )

      return
    }

    const onAbort = () => {

      window.clearTimeout(timer)

      reject(
        new DOMException(
          'Aborted',
          'AbortError'
        )
      )
    }

    const timer = window.setTimeout(() => {

      signal.removeEventListener(
        'abort',
        onAbort
      )

      resolve()

    }, milliseconds)

    signal.addEventListener(
      'abort',
      onAbort,
      { once: true }
    )
  })
}

function App() {

  const [conversations, setConversations] =
    useState<Conversation[]>([])

  const [settings, setSettings] =
    useState<AppSettings>(loadSettings)

  useTheme(settings.theme)

  const [user, setUser] =
    useState<User | null>(null)

  const [showLogin, setShowLogin] = useState(
    () => window.location.pathname === '/login'
  )

  const [adminPage, setAdminPage] = useState<
    'jobs' | 'trace' | null
  >(() => {

    const path = window.location.pathname

    if (/^\/admin\/jobs\/?$/.test(path)) {
      return 'jobs'
    }

    if (/^\/admin\/traces\/[^/]+\/?$/.test(path)) {
      return 'trace'
    }

    return null
  })

  const [selectedJobId, setSelectedJobId] =
    useState<string | null>(() => {

      const match = window.location.pathname.match(
        /^\/admin\/traces\/([^/]+)\/?$/
      )

      return match ? match[1] : null
    })

  const [initializing, setInitializing] =
    useState(true)

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const [activeView, setActiveView] =
    useState<WorkspaceView>('assistant')

  const [
    activeConversationId,
    setActiveConversationId,
  ] = useState<string | null>(null)

  const [selectedSource, setSelectedSource] =
    useState<LegalSource | null>(null)

  const [
    loadingConversationId,
    setLoadingConversationId,
  ] = useState<string | null>(null)

  const [currentJob, setCurrentJob] =
    useState<Job | null>(null)

  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const requestInProgress = useRef(false)

  const pollingController =
    useRef<AbortController | null>(null)

  const failedJobs =
    useRef(new Set<string>())

  const messagesEndRef =
    useRef<HTMLDivElement>(null)

  const activeConversation =
    conversations.find(
      (conversation) =>
        conversation.id === activeConversationId
    )

  const messages =
    activeConversation?.messages ?? []

  const sources =
    activeConversation?.sources ?? []

  const isLoading =
    initializing ||
    isSubmitting ||
    loadingConversationId !== null

  // Save only application settings locally.
  // Conversations are managed by the backend.
  useEffect(() => {

    try {

      localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(settings)
      )

    } catch (error) {

      console.error(
        'Settings storage failed:',
        error
      )
    }

  }, [settings])

  // Insert or replace a server conversation
  const updateConversation = useCallback(
    (detail: ConversationDetail) => {

      const converted =
        convertConversation(detail)

      setConversations((previous) => [

        converted,

        ...previous.filter(
          (item) => item.id !== converted.id
        ),

      ].sort(
        (a, b) =>
          b.updatedAt.localeCompare(a.updatedAt)
      ))
    },
    []
  )

  // Poll the backend until the job finishes
  const pollJob = useCallback(
    async (
      jobId: string,
      conversationId: string,
      signal: AbortSignal
    ) => {

      while (!signal.aborted) {

        const job = await getJob(
          jobId,
          signal
        )

        if (signal.aborted) return

        setCurrentJob(job)

        if (job.state === 'done') {

          const detail =
            await getConversation(
              conversationId
            )

          if (signal.aborted) return

          updateConversation(detail)

          return
        }

        if (job.state === 'failed') {

          failedJobs.current.add(jobId)

          throw new Error(
            job.error?.message ||
            'Le traitement a échoué. Veuillez réessayer.'
          )
        }

        await wait(2000, signal)
      }
    },
    [updateConversation]
  )

  // Start or resume job polling
  const trackJob = useCallback(
    async (
      jobId: string,
      conversationId: string
    ) => {

      if (failedJobs.current.has(jobId)) {
        return
      }

      pollingController.current?.abort()

      const controller =
        new AbortController()

      pollingController.current =
        controller

      requestInProgress.current = true

      setLoadingConversationId(
        conversationId
      )

      setCurrentJob(null)

      try {

        await pollJob(
          jobId,
          conversationId,
          controller.signal
        )

      } catch (error) {

        if (!controller.signal.aborted) {

          setErrorMessage(
            getErrorMessage(error)
          )
        }

      } finally {

        if (
          pollingController.current ===
          controller
        ) {

          pollingController.current = null

          setLoadingConversationId(null)
          setCurrentJob(null)
          setIsSubmitting(false)

          requestInProgress.current = false
        }
      }
    },
    [pollJob]
  )

  // Initialize the visitor and load server conversations
  useEffect(() => {

    let cancelled = false

    const initialize = async () => {

      try {

        await ensureVisitor()

        const currentUser =
          await getCurrentUser()

        const summaries =
          await getConversations()

        const details = await Promise.all(
          summaries.map((item) =>
            getConversation(item.id)
          )
        )

        if (cancelled) return

        setUser(currentUser)

        const converted = details
          .map(convertConversation)
          .sort(
            (a, b) =>
              b.updatedAt.localeCompare(
                a.updatedAt
              )
          )

        setConversations(converted)

        // Support a direct conversation URL
        const routeMatch =
          window.location.pathname.match(
            /^\/c\/([^/]+)\/?$/
          )

        const requestedId =
          routeMatch
            ? routeMatch[1]
            : null

        const selected =
          details.find(
            (item) => item.id === requestedId
          ) ?? details[0]

        setActiveConversationId(
          selected?.id ?? null
        )

        setInitializing(false)

        // Resume the latest unfinished job
        if (selected) {

          const pendingJob =
            findPendingJob(selected)

          if (pendingJob) {

            void trackJob(
              pendingJob,
              selected.id
            )
          }
        }

      } catch (error) {

        if (!cancelled) {

          setErrorMessage(
            getErrorMessage(error)
          )

          setInitializing(false)
        }
      }
    }

    void initialize()

    return () => {

      cancelled = true

      pollingController.current?.abort()

      pollingController.current = null

      requestInProgress.current = false
    }

  }, [trackJob])

  // Scroll to the latest message
  useEffect(() => {

    if (activeView === 'assistant') {

      messagesEndRef.current?.scrollIntoView({
        behavior: 'smooth',
      })
    }

  }, [
    messages.length,
    activeConversationId,
    isLoading,
    activeView,
  ])

  // Open administrator login
  const handleOpenLogin = () => {

    if (
      requestInProgress.current ||
      initializing
    ) {
      return
    }

    setErrorMessage(null)
    setShowLogin(true)

    window.history.replaceState(
      {},
      '',
      '/login'
    )
  }

  // Return to the assistant
  const handleCloseLogin = () => {

    setShowLogin(false)

    window.history.replaceState(
      {},
      '',
      activeConversationId
        ? `/c/${encodeURIComponent(activeConversationId)}`
        : '/'
    )
  }

  // Administrator login successful
  const handleLoginSuccess = (
    authenticatedUser: User
  ) => {

    if (
      authenticatedUser.role !== 'admin' ||
      !authenticatedUser.is_authenticated
    ) {

      void logout().finally(() => {
        window.location.replace('/')
      })

      return
    }

    pollingController.current?.abort()

    // Reload using the authenticated identity.
    // Mock and real credentials now survive refresh.
    window.location.replace('/')
  }

  // Administrator logout
  const handleLogout = async () => {

    if (requestInProgress.current) return

    requestInProgress.current = true

    setIsSubmitting(true)

    pollingController.current?.abort()

    setUser(null)
    setConversations([])
    setActiveConversationId(null)
    setSelectedSource(null)
    setAdminPage(null)
    setSelectedJobId(null)

    try {

      await logout()

    } catch (error) {

      console.error(
        'Logout initialization failed:',
        error
      )

    } finally {

      window.location.replace('/')
    }
  }

  // Open administrator dashboard
  const handleOpenAdminJobs = () => {

    if (
      user?.role !== 'admin' ||
      !user.is_authenticated
    ) {
      return
    }

    setAdminPage('jobs')
    setSelectedJobId(null)

    window.history.replaceState(
      {},
      '',
      '/admin/jobs'
    )
  }

  // Open an execution trace
  const handleOpenAdminTrace = (
    jobId: string
  ) => {

    if (
      user?.role !== 'admin' ||
      !user.is_authenticated
    ) {
      return
    }

    setSelectedJobId(jobId)
    setAdminPage('trace')

    window.history.replaceState(
      {},
      '',
      `/admin/traces/${encodeURIComponent(jobId)}`
    )
  }

  // Return from administration
  const handleCloseAdmin = () => {

    setAdminPage(null)
    setSelectedJobId(null)
    setActiveView('assistant')

    window.history.replaceState(
      {},
      '',
      activeConversationId
        ? `/c/${encodeURIComponent(activeConversationId)}`
        : '/'
    )
  }

  // Change the active workspace
  const handleViewChange = (
    view: WorkspaceView
  ) => {

    setActiveView(view)
    setSelectedSource(null)
  }

  // Start a new conversation
  const handleNewConversation = () => {

    if (requestInProgress.current) return

    setActiveView('assistant')
    setActiveConversationId(null)
    setSelectedSource(null)
    setErrorMessage(null)

    window.history.replaceState(
      {},
      '',
      '/'
    )
  }

  // Open a server conversation
  const handleSelectConversation = async (
    id: string
  ) => {

    if (
      requestInProgress.current ||
      initializing
    ) {
      return
    }

    requestInProgress.current = true

    setIsSubmitting(true)
    setActiveView('assistant')
    setActiveConversationId(id)
    setSelectedSource(null)
    setErrorMessage(null)

    window.history.replaceState(
      {},
      '',
      `/c/${encodeURIComponent(id)}`
    )

    try {

      const detail =
        await getConversation(id)

      updateConversation(detail)

      const pendingJob =
        findPendingJob(detail)

      if (
        pendingJob &&
        !failedJobs.current.has(pendingJob)
      ) {

        await trackJob(
          pendingJob,
          id
        )
      }

    } catch (error) {

      setErrorMessage(
        getErrorMessage(error)
      )

    } finally {

      requestInProgress.current = false

      setIsSubmitting(false)
    }
  }

  // Rename is not supported by the current backend
  const handleRenameConversation = () => {

    setErrorMessage(
      "Le renommage n'est pas encore pris en charge par l'API."
    )
  }

  // Delete a conversation from the server
  const handleDeleteConversation = async (
    id: string
  ) => {

    if (
      requestInProgress.current ||
      initializing
    ) {
      return
    }

    requestInProgress.current = true

    setIsSubmitting(true)

    try {

      await deleteConversation(id)

      setConversations((previous) =>
        previous.filter(
          (item) => item.id !== id
        )
      )

      if (activeConversationId === id) {

        setActiveConversationId(null)
        setSelectedSource(null)

        window.history.replaceState(
          {},
          '',
          '/'
        )
      }

    } catch (error) {

      setErrorMessage(
        getErrorMessage(error)
      )

    } finally {

      requestInProgress.current = false

      setIsSubmitting(false)
    }
  }

  // Feedback remains local
  const handleMessageFeedback = (
    conversationId: string,
    messageId: number,
    feedback: MessageFeedback
  ) => {

    setConversations((previous) =>

      previous.map((conversation) => {

        if (
          conversation.id !== conversationId
        ) {
          return conversation
        }

        return {

          ...conversation,

          messages:
            conversation.messages.map(
              (message) =>
                message.id === messageId
                  ? {
                      ...message,
                      feedback,
                    }
                  : message
            ),
        }
      })
    )
  }

  // Export an individual conversation
  const handleExportConversation = (
    id: string
  ) => {

    const conversation =
      conversations.find(
        (item) => item.id === id
      )

    if (!conversation) return

    const content = [

      `# ${conversation.title}`,

      USE_MOCK
        ? 'Mode démonstration — données simulées.'
        : 'Outil de recherche juridique — ne remplace pas un conseil professionnel.',

      ...conversation.messages.map(
        (message) =>
          `## ${
            message.role === 'user'
              ? 'Utilisateur'
              : 'Juris AI'
          }\n\n${message.content}`
      ),

      '## Sources',

      ...conversation.sources.map(
        (source) =>
          `### [${source.id}] ${source.document}\n\n${source.excerpt ?? ''}`
      ),

    ].join('\n\n')

    downloadFile(
      content,
      `juris-ai-${id}.md`,
      'text/markdown;charset=utf-8'
    )
  }

  // Export all conversations
  const handleExportAllConversations = () => {

    if (
      conversations.length === 0 ||
      requestInProgress.current
    ) {
      return
    }

    const content = JSON.stringify(
      {
        application: 'Juris AI',

        mode:
          USE_MOCK
            ? 'demonstration'
            : 'backend',

        exportedAt:
          new Date().toISOString(),

        conversationCount:
          conversations.length,

        conversations,
      },
      null,
      2
    )

    downloadFile(
      content,
      `juris-ai-historique-${new Date()
        .toISOString()
        .slice(0, 10)}.json`,
      'application/json;charset=utf-8'
    )
  }

  // Delete all conversations
  const handleClearHistory = async () => {

    if (requestInProgress.current) return

    requestInProgress.current = true

    setIsSubmitting(true)

    const deletedIds: string[] = []

    try {

      for (const conversation of conversations) {

        await deleteConversation(
          conversation.id
        )

        deletedIds.push(
          conversation.id
        )
      }

    } catch (error) {

      setErrorMessage(
        getErrorMessage(error)
      )

    } finally {

      setConversations((previous) =>
        previous.filter(
          (item) =>
            !deletedIds.includes(item.id)
        )
      )

      if (
        activeConversationId &&
        deletedIds.includes(
          activeConversationId
        )
      ) {

        setActiveConversationId(null)
        setSelectedSource(null)

        window.history.replaceState(
          {},
          '',
          '/'
        )
      }

      requestInProgress.current = false

      setIsSubmitting(false)
    }
  }

  // Send a question to Django
  const handleSend = async (
    question: string,
    selectedCorpora: CorpusId[] =
      DEFAULT_CORPORA
  ) => {

    if (
      !isValidQuestion(question) ||
      selectedCorpora.length === 0 ||
      requestInProgress.current ||
      initializing ||
      !user
    ) {
      return
    }

    requestInProgress.current = true

    setIsSubmitting(true)
    setErrorMessage(null)
    setSelectedSource(null)

    try {

      await ensureVisitor()

      let conversationId =
        activeConversationId

      // Django creates the official conversation UUID
      if (!conversationId) {

        const created =
          await createConversation()

        conversationId = created.id

        updateConversation({
          ...created,
          messages: [],
        })

        setActiveConversationId(
          conversationId
        )
      }

      setActiveView('assistant')

      window.history.replaceState(
        {},
        '',
        `/c/${encodeURIComponent(
          conversationId
        )}`
      )

      // Django immediately returns a job ID
      const submitted =
        await askQuestion(
          conversationId,
          question.trim(),
          selectedCorpora
        )

      // Retrieve the user message created by Django
      try {

        const detail =
          await getConversation(
            conversationId
          )

        updateConversation(detail)

      } catch (error) {

        // The question has already been submitted.
        // Continue tracking the accepted job.
        setErrorMessage(
          getErrorMessage(error)
        )
      }

      // Start polling every two seconds
      await trackJob(
        submitted.job_id,
        conversationId
      )

    } catch (error) {

      setErrorMessage(
        getErrorMessage(error)
      )

    } finally {

      requestInProgress.current = false

      setIsSubmitting(false)
    }
  }

  // Retry a degraded assistant response
  const handleRetry = (
    message: Message
  ) => {

    if (
      !message.degraded ||
      requestInProgress.current ||
      isLoading
    ) {
      return
    }

    const index = messages.findIndex(
      (item) => item.id === message.id
    )

    const previousQuestion =
      messages
        .slice(0, index)
        .reverse()
        .find(
          (item) =>
            item.role === 'user' &&
            (
              !message.jobId ||
              item.jobId === message.jobId
            )
        )

    if (!previousQuestion) return

    const confirmed = window.confirm(
      'Réessayer cette question dans les deux corpus ?'
    )

    if (!confirmed) return

    void handleSend(
      previousQuestion.content,
      DEFAULT_CORPORA
    )
  }

  // Select a legal source
  const handleSourceClick = (
    sourceId: number
  ) => {

    const source = sources.find(
      (item) => item.id === sourceId
    )

    if (source) {

      setSelectedSource(source)
    }
  }

  // Open a source from the sources workspace
  const handleOpenSource = (
    conversationId: string,
    sourceId: number
  ) => {

    if (requestInProgress.current) return

    const conversation =
      conversations.find(
        (item) =>
          item.id === conversationId
      )

    const source =
      conversation?.sources.find(
        (item) => item.id === sourceId
      )

    if (!conversation || !source) return

    setActiveConversationId(
      conversationId
    )

    setSelectedSource(source)
    setActiveView('assistant')

    window.history.replaceState(
      {},
      '',
      `/c/${encodeURIComponent(
        conversationId
      )}`
    )
  }

  // Administrator login
  if (showLogin) {

    return (
      <LoginPage
        onLogin={handleLoginSuccess}
        onBack={handleCloseLogin}
      />
    )
  }

  // Administrator pages loading
  if (adminPage && initializing) {

    return (
      <div className="flex h-dvh items-center justify-center bg-workspace text-primary">

        <LoaderCircle
          size={22}
          className="animate-spin"
        />

      </div>
    )
  }

  // Prevent unauthorized administrator access
  if (
    adminPage &&
    (
      user?.role !== 'admin' ||
      !user.is_authenticated
    )
  ) {

    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-workspace px-5 text-center text-primary">

        <AlertCircle
          size={30}
          className="text-muted"
        />

        <h1 className="text-xl font-semibold">

          Accès réservé aux administrateurs

        </h1>

        <button
          type="button"
          onClick={handleCloseAdmin}
          className="rounded-xl border border-line px-4 py-2.5 text-sm hover:bg-hover"
        >

          Retour à l'assistant

        </button>

      </div>
    )
  }

  // Administrator jobs
  if (
    user?.role === 'admin' &&
    adminPage === 'jobs'
  ) {

    return (
      <AdminJobsPage
        onBack={handleCloseAdmin}
        onOpenTrace={handleOpenAdminTrace}
      />
    )
  }

  // Administrator execution trace
  if (
    user?.role === 'admin' &&
    adminPage === 'trace' &&
    selectedJobId
  ) {

    return (
      <AdminTracePage
        key={selectedJobId}
        jobId={selectedJobId}
        onBack={handleOpenAdminJobs}
      />
    )
  }

  return (
    <MainLayout

      sidebar={

        <Sidebar

          conversations={conversations}

          activeConversationId={
            activeConversationId
          }

          activeView={activeView}

          onViewChange={handleViewChange}

          onNewConversation={
            handleNewConversation
          }

          onSelectConversation={
            handleSelectConversation
          }

          onRenameConversation={
            handleRenameConversation
          }

          onDeleteConversation={
            handleDeleteConversation
          }

          onExportConversation={
            handleExportConversation
          }

        />
      }

      chat={

        <>

          {/* Unified workspace header */}
          <ChatHeader

            title={
              activeView === 'sources'
                ? 'Sources juridiques'
                : activeView === 'settings'
                  ? 'Paramètres'
                  : 'Recherche juridique'
            }

            initializing={initializing}

            connected={Boolean(user)}

            isMock={USE_MOCK}

            isAdmin={
              user?.role === 'admin' &&
              user.is_authenticated
            }

            isLoading={isLoading}

            onLogin={handleOpenLogin}

            onLogout={() => void handleLogout()}

            onAdministration={handleOpenAdminJobs}

          />

          {/* API error */}
          {errorMessage && (

            <div
              role="alert"
              className="m-3 flex shrink-0 items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3"
            >

              <AlertCircle
                size={16}
                className="mt-0.5 shrink-0 text-red-600"
              />

              <p className="flex-1 text-xs text-red-700">

                {errorMessage}

              </p>

              <button
                type="button"
                onClick={() =>
                  setErrorMessage(null)
                }
                className="text-xs font-medium text-red-700"
              >

                Fermer

              </button>

            </div>

          )}

          {/* Assistant workspace */}
          {activeView === 'assistant' && (

            <>



              {initializing ? (

                <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">


                    <div className="mx-auto w-full max-w-3xl space-y-4">

                    <LoaderCircle
                      size={18}
                      className="animate-spin"
                    />

                    Connexion au serveur...

                  </div>

                </div>

              ) : messages.length === 0 &&
                !isLoading ? (

                <ChatWelcome
                  onSelectQuestion={handleSend}
                />

              ) : (

                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">

                  <div className="mx-auto max-w-3xl space-y-6">

                    {messages.map((message) => (

                      <ChatMessage

                        key={`${activeConversationId}-${message.id}`}

                        role={message.role}

                        content={message.content}

                        sources={message.sources}

                        verified={
                          message.verified
                        }

                        insufficientEvidence={
                          message.insufficientEvidence
                        }

                        status={message.status}

                        degraded={
                          message.degraded
                        }

                        confidence={
                          message.confidence
                        }

                        latencyMs={
                          message.latencyMs
                        }

                        isLoading={isLoading}

                        showMetadata={
                          settings.showMetadata
                        }

                        showReferences={
                          settings.showReferences
                        }

                        feedback={
                          message.feedback ?? null
                        }

                        onSourceClick={
                          handleSourceClick
                        }

                        onRetry={
                          message.degraded
                            ? () => handleRetry(message)
                            : undefined
                        }

                        onOpenTrace={
                          user?.role === 'admin' &&
                          message.role === 'assistant' &&
                          message.jobId
                            ? () => {

                                if (message.jobId) {

                                  handleOpenAdminTrace(
                                    message.jobId
                                  )
                                }
                              }
                            : undefined
                        }

                        onFeedback={
                          message.role === 'assistant' &&
                          activeConversationId
                            ? (feedback) => {

                                handleMessageFeedback(
                                  activeConversationId,
                                  message.id,
                                  feedback
                                )
                              }
                            : undefined
                        }

                      />

                    ))}

                    {/* Backend-driven progression */}
                    {loadingConversationId !== null &&
                      loadingConversationId ===
                        activeConversationId &&
                      isLoading && (

                        <div
                          aria-live="polite"
                          className="rounded-2xl border border-line bg-sidebar p-4"
                        >

                          <div className="flex items-center gap-2">

                            <LoaderCircle
                              size={17}
                              className="animate-spin text-primary"
                            />

                            <p className="text-sm font-medium text-primary">

                              Analyse juridique en cours

                            </p>

                          </div>

                          <div className="mt-4 space-y-3">

                            {!currentJob?.progress.length && (

                              <p className="text-xs text-muted">

                                En attente du traitement...

                              </p>

                            )}

                            {currentJob?.progress.map(
                              (step, index) => {

                                const isCurrent =
                                  currentJob.state === 'running' &&
                                  step.node === currentJob.current_node &&
                                  index ===
                                    currentJob.progress.length - 1

                                const attempt =
                                  currentJob.progress
                                    .slice(0, index + 1)
                                    .filter(
                                      (item) =>
                                        item.node === 'chercheur'
                                    ).length

                                const stepLabel =
                                  step.node === 'chercheur' &&
                                  attempt > 1
                                    ? `Nouvelle tentative de recherche (${attempt})`
                                    : step.label

                                return (

                                  <div
                                    key={`${step.node}-${index}`}
                                    className="flex items-center gap-2"
                                  >

                                    {isCurrent ? (

                                      <LoaderCircle
                                        size={15}
                                        className="animate-spin text-primary"
                                      />

                                    ) : (

                                      <CheckCircle2
                                        size={15}
                                        className="text-emerald-600"
                                      />

                                    )}

                                    <span className="flex-1 text-xs text-primary">

                                      {stepLabel}

                                    </span>

                                    <span className="text-[10px] tabular-nums text-muted">

                                      {step.t.toFixed(1)} s

                                    </span>

                                  </div>

                                )
                              }
                            )}

                          </div>

                          {!USE_MOCK &&
                            (
                              currentJob?.progress.at(-1)?.t ?? 0
                            ) >= 30 && (

                              <p className="mt-4 text-xs font-medium text-primary">

                                La recherche se poursuit.
                                Merci de votre patience.

                              </p>

                            )}

                          <p className="mt-4 text-[11px] leading-relaxed text-muted">

                            {USE_MOCK
                              ? 'Simulation du workflow agentique.'
                              : 'Une réponse vérifiée peut prendre entre 1 et 4 minutes.'}

                          </p>

                        </div>

                      )}

                    <div ref={messagesEndRef} />

                  </div>

                </div>

              )}

              <ChatInput

                key={
                  activeConversationId ?? 'new'
                }

                onSend={handleSend}

                isLoading={
                  isLoading || !user
                }

              />

            </>

          )}

          {/* Sources workspace */}
          {activeView === 'sources' && (

            <SourcesPage

              conversations={conversations}

              onOpenSource={handleOpenSource}

            />

          )}

          {/* Settings workspace */}
          {activeView === 'settings' && (

            <SettingsPage

              settings={settings}

              conversationCount={
                conversations.length
              }

              isLoading={isLoading}

              onSettingsChange={setSettings}

              onExportAll={
                handleExportAllConversations
              }

              onClearHistory={
                handleClearHistory
              }

            />

          )}

        </>
      }

      sources={

        <SourcePanel

          sources={
            activeView === 'assistant'
              ? sources
              : []
          }

          selectedSource={
            activeView === 'assistant'
              ? selectedSource
              : null
          }

          onSelectSource={setSelectedSource}

          onCloseSource={() =>
            setSelectedSource(null)
          }

        />
      }

    />
  )
}

export default App