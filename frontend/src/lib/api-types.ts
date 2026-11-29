export type Status =
  | 'reponse'
  | 'partielle'
  | 'je_ne_sais_pas'
  | 'refus'

export type Route =
  | 'direct'
  | 'recherche'
  | 'refus'
  | null

export type JobState =
  | 'queued'
  | 'running'
  | 'done'
  | 'failed'

export type NodeName =
  | 'garde_entree'
  | 'orchestrateur'
  | 'chercheur'
  | 'verificateur'
  | 'generateur_final'
  | 'controle_citations'
  | 'repli'
  | 'finalisation'

export interface Corpus {
  id: 'fstbm' | 'ocr'
  label: string
  documents: number
  chunks: number
}

export interface Citation {
  n: number
  document: string
  page: number | null
  extract: string
  chunk_id: string
}

export interface SubQuestion {
  id: string
  text: string
  status: 'valide' | 'insuffisant'
}

export interface Answer {
  answer: string
  status: Status
  confidence: number | null
  route: Route
  citations: Citation[]
  sub_questions: SubQuestion[]
  not_found: string[]
  warning: string | null
  degraded: boolean
}

export interface ProgressStep {
  node: NodeName
  step: number
  label: string
  t: number
}

export interface Job {
  job_id: string
  conversation_id: string
  state: JobState
  current_node: NodeName | null
  progress: ProgressStep[]
  answer: Answer | null
  error: {
    code: string
    message: string
  } | null
  created_at: string
  started_at: string | null
  finished_at: string | null
}

export interface Message {
  id: string
  author: 'user' | 'assistant'
  content: string
  created_at: string
  job_id: string | null
  answer: Answer | null
}

export interface Conversation {
  id: string
  title: string
  created_at: string
  updated_at: string
  message_count: number
}

export interface ConversationDetail
  extends Conversation {
  messages: Message[]
}

export interface User {
  id: number | null
  username: string | null
  role: 'reader' | 'admin'
  is_authenticated: boolean
}

export interface ApiError {
  error: {
    code: string
    message: string
    details: Record<string, unknown>
  }
}

// Administrator only
export interface AdminTrace {
  job_id: string
  question: string
  user_role: 'reader' | 'admin'
  corpora: string[]
  repli_cause: string | null
  llm_calls: number
  tokens: number
  latency_ms: number

  events: Array<{
    node: NodeName
    t: number
    [detail: string]: unknown
  }>

  sub_results: Record<
    string,
    {
      text: string
      status: string
      attempts: number
      queries_tried?: string[]
      cited_chunk_ids?: string[]

      verdict?: {
        supported_ratio: number
        relevance: number
        confidence: number
        unsupported_claims: string[]
        missing_aspects: string[]
        feedback: string
      }
    }
  >
}