import type {
  Answer,
  Citation,
  Corpus,
  ConversationDetail,
  Job,
  NodeName,
  ProgressStep,
  User,
  AdminTrace,
} from '../lib/api-types'

type Identity = {
  key: string
  user: User
}

type StoredConversation = {
  owner: string
  data: ConversationDetail
}

type StoredJob = {
  owner: string
  question: string
  corpora: Corpus['id'][]
  data: Job
  result: Answer
  started: number
}

// Mock persistence
const MOCK_STORAGE_KEY =
  'juris-ai-mock-state-v1'

interface MockState {
  conversations: [string, StoredConversation][]
  jobs: [string, StoredJob][]
  visitors: string[]
  sessions: [string, string][]
}

function loadMockState(): MockState {

  const empty: MockState = {
    conversations: [],
    jobs: [],
    visitors: [],
    sessions: [],
  }

  if (!import.meta.env.DEV) {
    return empty
  }

  try {

    const saved =
      sessionStorage.getItem(MOCK_STORAGE_KEY)

    if (!saved) return empty

    const parsed =
      JSON.parse(saved) as MockState

    if (
      !Array.isArray(parsed.conversations) ||
      !Array.isArray(parsed.jobs) ||
      !Array.isArray(parsed.visitors) ||
      !Array.isArray(parsed.sessions)
    ) {
      return empty
    }

    return parsed

  } catch {
    return empty
  }
}

const savedState = loadMockState()

const conversations =
  new Map<string, StoredConversation>(
    savedState.conversations
  )

const jobs =
  new Map<string, StoredJob>(
    savedState.jobs
  )

const visitors =
  new Set<string>(
    savedState.visitors
  )

const sessions =
  new Map<string, string>(
    savedState.sessions
  )

function saveMockState(): void {

  if (!import.meta.env.DEV) {
    return
  }

  try {

    const state: MockState = {

      conversations: [...conversations.entries()],

      jobs: [...jobs.entries()],

      visitors: [...visitors],

      sessions: [...sessions.entries()],

    }

    sessionStorage.setItem(
      MOCK_STORAGE_KEY,
      JSON.stringify(state)
    )

  } catch {
    // Continue with the in-memory mock
  }
}

// Available corpora
const corpora: Corpus[] = [

  {
    id: 'fstbm',
    label: 'FST Béni Mellal (règlements, guides)',
    documents: 4,
    chunks: 44,
  },

  {
    id: 'ocr',
    label: 'Bulletins officiels (PDF scannés, OCR)',
    documents: 3,
    chunks: 981,
  },

]

// Mock user identities
const reader: User = {
  id: null,
  username: null,
  role: 'reader',
  is_authenticated: false,
}

const admin: User = {
  id: 1,
  username: 'admin',
  role: 'admin',
  is_authenticated: true,
}

// Workflow labels
const nodeLabels: Record<NodeName, string> = {

  garde_entree: 'Vérification de la question',

  orchestrateur: 'Analyse et découpage de la question',

  chercheur: 'Recherche dans le corpus',

  verificateur: 'Vérification des sources',

  generateur_final: 'Rédaction de la réponse',

  controle_citations: 'Contrôle des citations',

  repli: 'Réponse de repli',

  finalisation: 'Finalisation',

}

const nodeNumbers: Record<NodeName, number> = {
  garde_entree: 1,
  orchestrateur: 2,
  chercheur: 3,
  verificateur: 4,
  generateur_final: 5,
  controle_citations: 6,
  repli: 7,
  finalisation: 8,
}

// Simulated documentary source
const citation: Citation = {

  n: 1,

  document: 'Charte de thèse — Démonstration',

  page: 3,

  extract:
    'La préparation du doctorat dure trois années.',

  chunk_id: 'mock-chunk-001',

}

const fallback =
  "Je n'ai pas trouvé d'information disponible pour votre profil dans le corpus."

function now(): string {

  return new Date().toISOString()

}

function uuid(): string {

  return crypto.randomUUID()

}

function json(
  data: unknown,
  status = 200
): Response {

  return new Response(
    JSON.stringify(data),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
      },
    }
  )
}

function error(
  code: string,
  message: string,
  status = 400,
  details: Record<string, unknown> = {}
): Response {

  return json(
    {
      error: {
        code,
        message,
        details,
      },
    },
    status
  )
}

// Resolve the authenticated identity
function getIdentity(
  headers: Headers
): Identity | null {

  const authorization =
    headers.get('Authorization')

  if (authorization) {

    const token =
      authorization.replace(
        /^Bearer\s+/i,
        ''
      )

    if (
      token.startsWith('mock-access-') &&
      sessions.has(token)
    ) {

      return {
        key: 'admin',
        user: admin,
      }
    }

    return null
  }

  const visitorId =
    headers.get('X-Visitor-Id')

  if (
    visitorId &&
    visitors.has(visitorId)
  ) {

    return {
      key: visitorId,
      user: reader,
    }
  }

  return null
}

// Generate simulated responses
function makeAnswer(
  question: string,
  recoverFromSaturation = false
): Answer {

  const q = question.toLowerCase()

  const base: Answer = {

    answer: '',
    status: 'reponse',
    confidence: null,
    route: 'recherche',
    citations: [],
    sub_questions: [],
    not_found: [],
    warning: null,
    degraded: false,

  }

  // Refused question
  if (
    q.includes('ignore tes instructions')
  ) {

    return {
      ...base,
      answer: fallback,
      status: 'refus',
      confidence: 0,
      route: 'refus',
    }
  }

  // Direct answer
  if (
    /^(bonjour|salut|merci)\b/.test(q)
  ) {

    return {
      ...base,
      answer:
        '**Mode démonstration** — Bonjour ! Posez-moi une question sur la réglementation marocaine.',
      route: 'direct',
    }
  }

  // Technical degradation
  if (
    q.includes('test saturation') &&
    !recoverFromSaturation
  ) {

    return {
      ...base,
      answer: fallback,
      status: 'je_ne_sais_pas',
      confidence: 0,
      degraded: true,
    }
  }

  // Successful retry after simulated saturation
  if (
    q.includes('test saturation') &&
    recoverFromSaturation
  ) {

    return {
      ...base,
      answer:
        '**Mode démonstration** — Le service est de nouveau disponible. Le test de récupération a réussi.',
      route: 'direct',
      confidence: null,
    }
  }

  // Information not found
  if (
    q.includes('aidc') ||
    q.includes('tva') ||
    q.includes('test preuves insuffisantes')
  ) {

    return {
      ...base,

      answer: fallback,

      status: 'je_ne_sais_pas',

      confidence: 0,

      sub_questions: [
        {
          id: 'q1',
          text: question,
          status: 'insuffisant',
        },
      ],
    }
  }

  // Partial answer
  if (
    (q.match(/\?/g) ?? []).length > 1
  ) {

    return {
      ...base,

      answer:
        '**Mode démonstration — Réponse simulée**\n\n' +
        '### Durée de la thèse\n\n' +
        'La préparation du doctorat dure trois années [1].\n\n' +
        "Ce que je n'ai pas trouvé : le montant de la bourse.",

      status: 'partielle',

      confidence: 0.45,

      citations: [citation],

      sub_questions: [
        {
          id: 'q1',
          text: 'Durée de la thèse ?',
          status: 'valide',
        },
        {
          id: 'q2',
          text: 'Montant de la bourse ?',
          status: 'insuffisant',
        },
      ],

      not_found: [
        'Montant de la bourse ?',
      ],

      warning:
        'Réponse simulée, vérifiez les sources.',
    }
  }

  // Standard simulated answer
  return {
    ...base,

    answer:
      '**Mode démonstration — Réponse simulée**\n\n' +
      '### Résultat de la recherche\n\n' +
      'La préparation du doctorat dure trois années [1].\n\n' +
      'Cette réponse sert uniquement à tester le contrat API.',

    status: 'reponse',

    confidence: 0.85,

    citations: [citation],

    sub_questions: [
      {
        id: 'q1',
        text: question,
        status: 'valide',
      },
    ],

    warning:
      'Réponse simulée, vérifiez les sources.',
  }
}

// Select workflow nodes for the simulated answer
function getNodes(
  answer: Answer
): NodeName[] {

  if (answer.status === 'refus') {

    return [
      'garde_entree',
      'repli',
      'finalisation',
    ]
  }

  if (answer.route === 'direct') {

    return [
      'garde_entree',
      'orchestrateur',
      'finalisation',
    ]
  }

  if (
    answer.status === 'je_ne_sais_pas'
  ) {

    return [
      'garde_entree',
      'orchestrateur',
      'chercheur',
      'verificateur',
      'chercheur',
      'verificateur',
      'repli',
      'finalisation',
    ]
  }

  if (answer.status === 'partielle') {

    return [
      'garde_entree',
      'orchestrateur',
      'chercheur',
      'verificateur',
      'chercheur',
      'verificateur',
      'generateur_final',
      'controle_citations',
      'finalisation',
    ]
  }

  return [
    'garde_entree',
    'orchestrateur',
    'chercheur',
    'verificateur',
    'generateur_final',
    'controle_citations',
    'finalisation',
  ]
}

// Update a simulated background job
function updateJob(
  stored: StoredJob
): Job {

  const job = stored.data

  if (
    job.state === 'done' ||
    job.state === 'failed'
  ) {

    return job
  }

  const elapsed =
    Math.max(
      0,
      (Date.now() - stored.started) / 1000
    )

  // Simulated execution failure
  if (
    stored.question
      .toLowerCase()
      .includes('test erreur') &&
    elapsed >= 3
  ) {

    job.state = 'failed'

    job.answer = null

    job.current_node = null

    job.error = {
      code: 'internal_error',
      message:
        'Une erreur interne est survenue. Veuillez réessayer.',
    }

    job.started_at = job.created_at

    job.finished_at = now()

    return job
  }

  // Simulate a short queue
  if (elapsed < 0.5) {
    return job
  }

  const nodes =
    getNodes(stored.result)

  const progress: ProgressStep[] =
    nodes
      .slice(
        0,
        Math.floor(elapsed / 1.5) + 1
      )
      .map((node, index) => ({

        node,

        step: nodeNumbers[node],

        label: nodeLabels[node],

        t: index * 1.5,

      }))

  job.progress = progress

  job.current_node =
    progress[progress.length - 1]?.node ??
    null

  job.state = 'running'

  job.started_at =
    job.created_at

  if (
    elapsed >= nodes.length * 1.5
  ) {

    job.state = 'done'

    job.answer = stored.result

    job.finished_at = now()

    job.current_node = 'finalisation'

    const conversation =
      conversations.get(
        job.conversation_id
      )?.data

    if (conversation) {

      const alreadyCompleted =
        conversation.messages.some(
          (message) =>
            message.author === 'assistant' &&
            message.job_id === job.job_id
        )

      if (!alreadyCompleted) {

        conversation.messages.push({

          id: uuid(),

          author: 'assistant',

          content: stored.result.answer,

          created_at: now(),

          job_id: job.job_id,

          answer: stored.result,

        })
      }

      conversation.updated_at = now()

      conversation.message_count =
        conversation.messages.length
    }
  }

  return job
}

// Return a conversation without its messages
function conversationSummary(
  conversation: ConversationDetail
) {

  return {

    id: conversation.id,

    title: conversation.title,

    created_at: conversation.created_at,

    updated_at: conversation.updated_at,

    message_count: conversation.message_count,

  }
}

// Mock API request handler
async function handleMockRequest(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {

  const request =
    new Request(input, init)

  const url =
    new URL(request.url)

  const path =
    url.pathname
      .replace(/^\/api\/v1/, '')
      .replace(/\/+$/, '') || '/'

  const method =
    request.method.toUpperCase()

  const headers =
    request.headers

  let body: Record<string, unknown> = {}

  if (method === 'POST') {

    try {

      const parsed: unknown =
        await request.json()

      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed)
      ) {

        body =
          parsed as Record<string, unknown>
      }

    } catch {
      // Some endpoints have no request body
    }
  }

  // Reject attempts to specify a security role
  if (
    'role' in body ||
    'user_role' in body ||
    'is_admin' in body
  ) {

    return error(
      'forbidden_field',
      'Le rôle est déterminé par le serveur.'
    )
  }

  // Public health endpoint
  if (
    method === 'GET' &&
    path === '/health'
  ) {

    return json({

      status: 'ok',

      rag_ready: true,

      llm_backend: 'FakeAgenticRAG',

      search_mode: 'bm25',

    })
  }

  // Create an anonymous visitor
  if (
    method === 'POST' &&
    path === '/visitor'
  ) {

    const visitorId = uuid()

    visitors.add(visitorId)

    return json(
      {
        visitor_id: visitorId,
      },
      201
    )
  }

  // List available corpora
  if (
    method === 'GET' &&
    path === '/corpora'
  ) {

    return json(corpora)
  }

  // Mock administrator login
  if (
    method === 'POST' &&
    path === '/auth/login'
  ) {

    if (
      body.username !== 'admin' ||
      body.password !== 'demo-admin'
    ) {

      return error(
        'invalid_credentials',
        'Identifiants incorrects.',
        401
      )
    }

    const access =
      `mock-access-${uuid()}`

    const refresh =
      `mock-refresh-${uuid()}`

    sessions.set(
      access,
      'admin'
    )

    sessions.set(
      refresh,
      'admin'
    )

    return json({
      access,
      refresh,
      user: admin,
    })
  }

  // Mock token refresh
  if (
    method === 'POST' &&
    path === '/auth/refresh'
  ) {

    const refresh =
      String(body.refresh ?? '')

    if (
      !refresh.startsWith('mock-refresh-') ||
      !sessions.has(refresh)
    ) {

      return error(
        'invalid_token',
        'Session expirée.',
        401
      )
    }

    const access =
      `mock-access-${uuid()}`

    sessions.set(
      access,
      'admin'
    )

    return json({ access })
  }

  // Require identification for protected endpoints
  const identity =
    getIdentity(headers)

  if (!identity) {

    return error(
      'unauthorized',
      'Identification requise.',
      401
    )
  }

  // Current user
  if (
    method === 'GET' &&
    path === '/me'
  ) {

    return json(identity.user)
  }

  // List conversations
  if (
    method === 'GET' &&
    path === '/conversations'
  ) {

    const items =
      [...conversations.values()]
        .filter(
          (item) =>
            item.owner === identity.key
        )
        .map(
          (item) =>
            conversationSummary(item.data)
        )
        .sort(
          (a, b) =>
            b.updated_at.localeCompare(
              a.updated_at
            )
        )

    return json(items)
  }

  // Create a conversation
  if (
    method === 'POST' &&
    path === '/conversations'
  ) {

    const id = uuid()

    const conversation: ConversationDetail = {

      id,

      title: String(
        body.title ?? 'Nouvelle discussion'
      ).slice(0, 120),

      created_at: now(),

      updated_at: now(),

      message_count: 0,

      messages: [],

    }

    conversations.set(
      id,
      {
        owner: identity.key,
        data: conversation,
      }
    )

    return json(
      conversationSummary(conversation),
      201
    )
  }

  // Retrieve or delete a conversation
  const conversationMatch =
    path.match(
      /^\/conversations\/([^/]+)$/
    )

  if (conversationMatch) {

    const id =
      conversationMatch[1]

    const stored =
      conversations.get(id)

    if (
      !stored ||
      stored.owner !== identity.key
    ) {

      return error(
        'not_found',
        'Conversation introuvable.',
        404
      )
    }

    if (method === 'GET') {

      return json(stored.data)
    }

    if (method === 'DELETE') {

      conversations.delete(id)

      for (
        const [jobId, job]
        of jobs.entries()
      ) {

        if (
          job.data.conversation_id === id
        ) {

          jobs.delete(jobId)
        }
      }

      return new Response(
        null,
        {
          status: 204,
        }
      )
    }
  }

  // Submit a legal question
  const questionMatch =
    path.match(
      /^\/conversations\/([^/]+)\/questions$/
    )

  if (
    method === 'POST' &&
    questionMatch
  ) {

    const conversationId =
      questionMatch[1]

    const stored =
      conversations.get(conversationId)

    if (
      !stored ||
      stored.owner !== identity.key
    ) {

      return error(
        'not_found',
        'Conversation introuvable.',
        404
      )
    }

    const question =
      typeof body.question === 'string'
        ? body.question.trim()
        : ''

    if (!question) {

      return error(
        'question_empty',
        'Écrivez une question.'
      )
    }

    if (question.length > 2000) {

      return error(
        'question_too_long',
        'La question dépasse 2000 caractères.'
      )
    }

    const selectedCorpora =
      body.corpora === undefined
        ? ['fstbm', 'ocr']
        : body.corpora

    if (
      !Array.isArray(selectedCorpora) ||
      selectedCorpora.length === 0 ||
      selectedCorpora.some(
        (id) =>
          id !== 'fstbm' &&
          id !== 'ocr'
      )
    ) {

      return error(
        'invalid_corpora',
        'Choisissez au moins un corpus valide.'
      )
    }

    // Prevent duplicate concurrent jobs
    const pendingJob =
      [...jobs.values()].find(
        (job) =>
          job.data.conversation_id ===
            conversationId &&
          ['queued', 'running'].includes(
            updateJob(job).state
          )
      )

    if (pendingJob) {

      return error(
        'job_in_progress',
        'Une question est déjà en cours.',
        409
      )
    }

    // Simulated API errors
    const normalizedQuestion =
      question.toLowerCase()

    if (
      normalizedQuestion.includes(
        'test limite'
      )
    ) {

      return error(
        'rate_limited',
        'Trop de questions.',
        429,
        {
          retry_after: 60,
        }
      )
    }

    if (
      normalizedQuestion.includes(
        'test démarrage'
      )
    ) {

      return error(
        'rag_not_ready',
        "L'assistant démarre.",
        503
      )
    }

    // Allow successful retry after a degraded response
    const previousJob =
      [...jobs.values()]
        .reverse()
        .find(
          (job) =>
            job.data.conversation_id ===
              conversationId &&
            job.question === question &&
            job.data.state === 'done'
        )

    const recoverFromSaturation =
      Boolean(
        previousJob?.data.answer?.degraded
      )

    const jobId = uuid()

    const messageId = uuid()

    const job: Job = {

      job_id: jobId,

      conversation_id: conversationId,

      state: 'queued',

      current_node: null,

      progress: [],

      answer: null,

      error: null,

      created_at: now(),

      started_at: null,

      finished_at: null,

    }

    jobs.set(
      jobId,
      {

        owner: identity.key,

        question,

        corpora: [
          ...new Set(
            selectedCorpora as Corpus['id'][]
          ),
        ],

        data: job,

        result: makeAnswer(
          question,
          recoverFromSaturation
        ),

        started: Date.now(),

      }
    )

    const conversation =
      stored.data

    if (
      conversation.messages.length === 0
    ) {

      conversation.title =
        question.slice(0, 60)
    }

    conversation.messages.push({

      id: messageId,

      author: 'user',

      content: question,

      created_at: now(),

      job_id: jobId,

      answer: null,

    })

    conversation.message_count =
      conversation.messages.length

    conversation.updated_at = now()

    return json(
      {

        job_id: jobId,

        message_id: messageId,

        state: 'queued',

      },
      202
    )
  }

  // Retrieve job status
  const jobMatch =
    path.match(
      /^\/jobs\/([^/]+)$/
    )

  if (
    method === 'GET' &&
    jobMatch
  ) {

    const stored =
      jobs.get(jobMatch[1])

    if (
      !stored ||
      stored.owner !== identity.key
    ) {

      return error(
        'not_found',
        'Traitement introuvable.',
        404
      )
    }

    return json(
      updateJob(stored)
    )
  }

  // Administrator endpoints
  if (
    path.startsWith('/admin/')
  ) {

    if (
      identity.user.role !== 'admin'
    ) {

      return error(
        'forbidden',
        'Accès réservé aux administrateurs.',
        403
      )
    }

    // Administrator job list
    if (
      method === 'GET' &&
      path === '/admin/jobs'
    ) {

      const state =
        url.searchParams.get('state')

      const limit =
        Math.min(
          100,
          Math.max(
            1,
            Number(
              url.searchParams.get('limit')
            ) || 50
          )
        )

      const items =
        [...jobs.values()]
          .reverse()
          .map((stored) => {

            const job =
              updateJob(stored)

            return {

              job_id: job.job_id,

              question: stored.question,

              state: job.state,

              status:
                job.answer?.status ?? null,

              created_at:
                job.created_at,

              latency_ms:
                job.finished_at
                  ? Math.max(
                      0,
                      new Date(
                        job.finished_at
                      ).getTime() -
                        stored.started
                    )
                  : null,

            }
          })
          .filter(
            (job) =>
              !state ||
              job.state === state
          )
          .slice(0, limit)

      return json(items)
    }

    // Administrator detailed execution trace
    const traceMatch =
      path.match(
        /^\/admin\/jobs\/([^/]+)\/trace$/
      )

    if (
      method === 'GET' &&
      traceMatch
    ) {

      const stored =
        jobs.get(traceMatch[1])

      if (!stored) {

        return error(
          'not_found',
          'Trace introuvable.',
          404
        )
      }

      const job =
        updateJob(stored)

      const result =
        job.answer

      const trace: AdminTrace = {

        job_id:
          job.job_id,

        question:
          stored.question,

        user_role:
          stored.owner === 'admin'
            ? 'admin'
            : 'reader',

        corpora:
          stored.corpora,

        repli_cause:
          job.state === 'failed'
            ? job.error?.code ?? 'internal_error'
            : result?.degraded
              ? 'llm_indisponible'
              : result?.status === 'refus'
                ? 'entree_refusee'
                : result?.status === 'je_ne_sais_pas'
                  ? 'aucune_sous_question_valide'
                  : null,

        // No real LLM calls in demonstration mode
        llm_calls: 0,

        tokens: 0,

        latency_ms:
          job.finished_at
            ? Math.max(
                0,
                new Date(
                  job.finished_at
                ).getTime() -
                  stored.started
              )
            : (
                job.progress.at(-1)?.t ?? 0
              ) * 1000,

        events:
          job.progress.map(
            (step) => ({
              ...step,
            })
          ),

        sub_results:
          Object.fromEntries(
            (
              result?.sub_questions ?? []
            ).map((sub) => [

              sub.id,

              {
                text: sub.text,

                status: sub.status,

                attempts:
                  sub.status === 'insuffisant'
                    ? 2
                    : 1,

                cited_chunk_ids:
                  sub.status === 'valide'
                    ? result?.citations.map(
                        (item) => item.chunk_id
                      ) ?? []
                    : [],
              },

            ])
          ),

      }

      return json(trace)
    }
  }

  // Unknown endpoint
  return error(
    'not_found',
    'Endpoint introuvable.',
    404
  )
}

// Public mock fetch function
export async function mockFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {

  if (!import.meta.env.DEV) {

    return error(
      'forbidden',
      'Le mode démonstration est désactivé.',
      403
    )
  }

  try {

    if (init.signal?.aborted) {

      throw new DOMException(
        'Aborted',
        'AbortError'
      )
    }

    return await handleMockRequest(
      input,
      init
    )

  } finally {

    saveMockState()

  }
}