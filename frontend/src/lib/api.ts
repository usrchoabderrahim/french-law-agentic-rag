import { mockFetch } from '../mocks/djangoMock'

import type {
  Corpus,
  User,
  Conversation,
  ConversationDetail,
  Job,
  AdminTrace,
  ApiError,
} from './api-types'

// API configuration
const BASE_URL = (
  import.meta.env.VITE_API_URL ||
  'http://localhost:8000/api/v1'
).replace(/\/+$/, '')

// Mock mode is available only in development
export const USE_MOCK =
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_MOCK === 'true'

const apiFetch = USE_MOCK
  ? mockFetch
  : globalThis.fetch.bind(globalThis)

// Separate mock and real authentication storage
const ACCESS_KEY = USE_MOCK
  ? 'mock_access'
  : 'access'

const REFRESH_KEY = USE_MOCK
  ? 'mock_refresh'
  : 'refresh'

const VISITOR_KEY = USE_MOCK
  ? 'mock_visitorId'
  : 'visitorId'

const authStorage = USE_MOCK
  ? sessionStorage
  : localStorage

type CorpusId = Corpus['id']

interface LoginResponse {
  access: string
  refresh: string
  user: User
}

interface QuestionResponse {
  job_id: string
  message_id: string
  state: 'queued'
}

interface HealthResponse {
  status: string
  rag_ready: boolean
  llm_backend: string
  search_mode: 'hybrid' | 'bm25'
}

export interface AdminJob {
  job_id: string
  question: string
  state: Job['state']
  status: string | null
  created_at: string
  latency_ms: number | null
}

// Authentication storage
export function clearAuthentication() {

  authStorage.removeItem(ACCESS_KEY)
  authStorage.removeItem(REFRESH_KEY)

}

export function isAuthenticated(): boolean {

  return Boolean(
    authStorage.getItem(ACCESS_KEY)
  )
}

// Standard API error
function createApiError(
  code: string,
  message: string
): ApiError {

  return {
    error: {
      code,
      message,
      details: {},
    },
  }
}

// Return to visitor mode after session expiration
let redirectingSession = false

function expireSession(): void {

  clearAuthentication()

  if (redirectingSession) return

  redirectingSession = true

  window.location.replace('/')
}

// Build request headers
function buildHeaders(
  customHeaders?: HeadersInit,
  includeIdentity = true
): Headers {

  const headers = new Headers(customHeaders)

  headers.set(
    'Content-Type',
    'application/json'
  )

  headers.delete('Authorization')
  headers.delete('X-Visitor-Id')

  if (!includeIdentity) {
    return headers
  }

  const access =
    authStorage.getItem(ACCESS_KEY)

  const visitorId =
    authStorage.getItem(VISITOR_KEY)

  if (access) {

    headers.set(
      'Authorization',
      `Bearer ${access}`
    )

  } else if (visitorId) {

    headers.set(
      'X-Visitor-Id',
      visitorId
    )
  }

  return headers
}

// Prevent duplicate visitor creation
let visitorRequest: Promise<string> | null = null

export async function ensureVisitor(): Promise<string> {

  const existing =
    authStorage.getItem(VISITOR_KEY)

  if (existing) return existing

  if (!visitorRequest) {

    visitorRequest = apiFetch(
      `${BASE_URL}/visitor`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    )
      .then(async (response) => {

        if (!response.ok) {
          throw new Error(
            "Impossible d'initialiser le visiteur."
          )
        }

        const data = await response.json() as {
          visitor_id: string
        }

        if (
          typeof data.visitor_id !== 'string' ||
          !data.visitor_id
        ) {
          throw new Error(
            'Identifiant visiteur invalide.'
          )
        }

        authStorage.setItem(
          VISITOR_KEY,
          data.visitor_id
        )

        return data.visitor_id

      })
      .finally(() => {

        visitorRequest = null

      })
  }

  return visitorRequest
}

// Refresh expired JWT
let refreshRequest: Promise<boolean> | null = null

async function refreshAccessToken(): Promise<boolean> {

  if (refreshRequest) {
    return refreshRequest
  }

  const refresh =
    authStorage.getItem(REFRESH_KEY)

  if (!refresh) return false

  refreshRequest = (async () => {

    try {

      const response = await apiFetch(
        `${BASE_URL}/auth/refresh`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            refresh,
          }),
        }
      )

      if (!response.ok) return false

      const data = await response.json() as {
        access: string
      }

      if (
        typeof data.access !== 'string' ||
        !data.access
      ) {
        return false
      }

      // Prevent restoring a session after logout
      if (
        authStorage.getItem(REFRESH_KEY) !==
        refresh
      ) {
        return false
      }

      authStorage.setItem(
        ACCESS_KEY,
        data.access
      )

      return true

    } catch {

      return false

    }

  })().finally(() => {

    refreshRequest = null

  })

  return refreshRequest
}

// Generic API client
export async function api<T>(
  path: string,
  init: RequestInit = {},
  allowRefresh = true
): Promise<T> {

  let response: Response

  const isAuthEndpoint =
    path.startsWith('/auth/')

  const isPublicEndpoint =
    path === '/health' ||
    path === '/visitor' ||
    path === '/corpora' ||
    isAuthEndpoint

  const isAdminEndpoint =
    path.startsWith('/admin/')

  // Never send anonymous administrator requests
  if (
    isAdminEndpoint &&
    !isAuthenticated()
  ) {
    throw createApiError(
      'forbidden',
      'Accès réservé aux administrateurs.'
    )
  }

  // Remember the identity used for this request
  let requestAccess: string | null
  let requestRefresh: string | null
  let requestVisitor: string | null

  try {

    if (
      !isPublicEndpoint &&
      !isAuthenticated()
    ) {
      await ensureVisitor()
    }

    if (init.signal?.aborted) {
      throw new DOMException(
        'Aborted',
        'AbortError'
      )
    }

    requestAccess =
      authStorage.getItem(ACCESS_KEY)

    requestRefresh =
      authStorage.getItem(REFRESH_KEY)

    requestVisitor =
      authStorage.getItem(VISITOR_KEY)

    response = await apiFetch(
      `${BASE_URL}${path}`,
      {
        ...init,
        headers: buildHeaders(
          init.headers,
          !isPublicEndpoint
        ),
      }
    )

  } catch (cause) {

    if (init.signal?.aborted) {
      throw cause
    }

    throw createApiError(
      'network_error',
      'Impossible de contacter le serveur.'
    )
  }

  // Recover an expired authenticated session
  if (
    response.status === 401 &&
    requestAccess &&
    !isPublicEndpoint
  ) {

    const currentRefresh =
      authStorage.getItem(REFRESH_KEY)

    // Ignore responses belonging to an old session
    if (currentRefresh !== requestRefresh) {
      throw createApiError(
        'unauthorized',
        'La session a changé.'
      )
    }

    if (allowRefresh) {

      const currentAccess =
        authStorage.getItem(ACCESS_KEY)

      const refreshed =
        Boolean(
          currentAccess &&
          currentAccess !== requestAccess
        ) ||
        await refreshAccessToken()

      if (init.signal?.aborted) {
        throw new DOMException(
          'Aborted',
          'AbortError'
        )
      }

      if (
        refreshed &&
        authStorage.getItem(REFRESH_KEY) ===
          requestRefresh
      ) {
        return api<T>(
          path,
          init,
          false
        )
      }
    }

    // Do not clear a newer session
    if (
      authStorage.getItem(REFRESH_KEY) ===
      requestRefresh
    ) {
      expireSession()
    }

    throw createApiError(
      'unauthorized',
      'Votre session a expiré.'
    )
  }

  // Recover an invalid anonymous visitor
  if (
    response.status === 401 &&
    !requestAccess &&
    requestVisitor &&
    !isPublicEndpoint &&
    !isAdminEndpoint
  ) {

    if (
      !isAuthenticated() &&
      authStorage.getItem(VISITOR_KEY) ===
        requestVisitor
    ) {

      authStorage.removeItem(VISITOR_KEY)

      // Reload instead of replaying a mutating request
      window.location.replace('/')

    }

    throw createApiError(
      'unauthorized',
      'Votre session visiteur a expiré.'
    )
  }

  // DELETE endpoints
  if (response.status === 204) {
    return undefined as T
  }

  const body = await response
    .json()
    .catch(() => null)

  if (!response.ok) {

    const error: ApiError =
      body?.error
        ? body
        : createApiError(
            `http_${response.status}`,
            response.status === 403
              ? 'Accès non autorisé.'
              : 'Une erreur est survenue.'
          )

    throw error
  }

  if (body === null) {

    throw createApiError(
      'invalid_response',
      'La réponse du serveur est invalide.'
    )
  }

  return body as T
}

// Health check
export const getHealth = () =>
  api<HealthResponse>('/health')

// Available legal corpora
export const getCorpora = () =>
  api<Corpus[]>('/corpora')

// Current user
export const getCurrentUser = () =>
  api<User>('/me')

// Administrator login
export async function login(
  username: string,
  password: string
): Promise<User> {

  const response = await api<LoginResponse>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({
        username,
        password,
      }),
    },
    false
  )

  if (
    typeof response.access !== 'string' ||
    !response.access ||
    typeof response.refresh !== 'string' ||
    !response.refresh
  ) {

    throw createApiError(
      'invalid_response',
      'La réponse d’authentification est invalide.'
    )
  }

  authStorage.setItem(
    ACCESS_KEY,
    response.access
  )

  authStorage.setItem(
    REFRESH_KEY,
    response.refresh
  )

  try {

    const user = await getCurrentUser()

    if (
      user.role !== 'admin' ||
      !user.is_authenticated
    ) {

      throw createApiError(
        'forbidden',
        'Accès réservé aux administrateurs.'
      )
    }

    return user

  } catch (error) {

    clearAuthentication()

    throw error

  }
}

// Administrator logout
export async function logout(): Promise<void> {

  clearAuthentication()

  await ensureVisitor()

}

// List conversations
export const getConversations = () =>
  api<Conversation[]>('/conversations')

// Create conversation
export const createConversation = (
  title?: string
) =>
  api<Conversation>(
    '/conversations',
    {
      method: 'POST',
      body: JSON.stringify(
        title ? { title } : {}
      ),
    }
  )

// Get conversation details
export const getConversation = (
  id: string
) =>
  api<ConversationDetail>(
    `/conversations/${encodeURIComponent(id)}`
  )

// Delete conversation
export const deleteConversation = (
  id: string
) =>
  api<void>(
    `/conversations/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    }
  )

// Submit legal question
export const askQuestion = (
  conversationId: string,
  question: string,
  corpora: CorpusId[] = [
    'fstbm',
    'ocr',
  ]
) =>
  api<QuestionResponse>(
    `/conversations/${encodeURIComponent(conversationId)}/questions`,
    {
      method: 'POST',
      body: JSON.stringify({
        question: question.trim(),
        corpora,
      }),
    }
  )

// Get job status and progress
export const getJob = (
  jobId: string,
  signal?: AbortSignal
) =>
  api<Job>(
    `/jobs/${encodeURIComponent(jobId)}`,
    { signal }
  )

// Administrator: detailed execution trace
export const getAdminTrace = (
  jobId: string
) =>
  api<AdminTrace>(
    `/admin/jobs/${encodeURIComponent(jobId)}/trace`
  )

// Administrator: recent jobs
export const getAdminJobs = (
  state?: Job['state'],
  limit = 50
) => {

  const params = new URLSearchParams({
    limit: String(limit),
  })

  if (state) {

    params.set(
      'state',
      state
    )
  }

  return api<AdminJob[]>(
    `/admin/jobs?${params.toString()}`
  )
}