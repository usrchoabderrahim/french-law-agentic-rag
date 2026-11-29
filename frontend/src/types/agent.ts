export type AgentStatus =
  | 'reponse'
  | 'partielle'
  | 'je_ne_sais_pas'
  | 'refus'

export type UserRole =
  | 'admin'
  | 'reader'

export type LegalCorpus =
  | 'fstbm'
  | 'ocr'

export interface AgentHistoryMessage {
  role: 'user' | 'assistant'
  content: string
  citations?: AgentCitation[]
}

export interface AgentRequest {
  question: string
  user_role: UserRole
  history: AgentHistoryMessage[]
  corpora: LegalCorpus[]
}

export interface AgentTraceEvent {
  node: string
  t: number
  [key: string]: unknown
}

export interface AgentTrace {
  events: AgentTraceEvent[]
  started_at?: number
  llm_calls?: number
  tokens?: number
  latency_ms?: number
  closed?: boolean
}

export interface AgentCitation {
  [key: string]: unknown
}

export interface AgentResponse {
  final_answer: string
  citations: AgentCitation[]
  status: AgentStatus
  confidence: number | null
  repli_cause?: string | null
  trace?: AgentTrace
}