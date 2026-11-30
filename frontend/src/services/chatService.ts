import {
  askLegalQuestion as mockAskLegalQuestion,
} from '../mocks/mockApi'

import type { LegalSource } from '../components/sources/SourceCard'

import type {
  AgentStatus,
  AgentHistoryMessage,
  LegalCorpus,
} from '../types/agent'

// Frontend request
export interface ChatRequest {
  question: string
  history?: AgentHistoryMessage[]
  corpora?: LegalCorpus[]
}

// Frontend response
export interface ChatResponse {
  answer: string
  sources: LegalSource[]

  // Existing verification fields
  verified: boolean
  insufficientEvidence: boolean

  // Agentic RAG metadata
  status?: AgentStatus
  confidence?: number | null
  latencyMs?: number
}

// Submit a legal question
export async function askLegalQuestion(
  question: string,
  history: AgentHistoryMessage[] = [],
  corpora: LegalCorpus[] = ['fstbm', 'ocr']
): Promise<ChatResponse> {

  const request: ChatRequest = {
    question: question.trim(),
    history,
    corpora,
  }

  // Validate the question
  if (!request.question) {
    throw new Error(
      'La question ne peut pas être vide.'
    )
  }

  if (request.question.length > 2000) {
    throw new Error(
      'La question ne doit pas dépasser 2000 caractères.'
    )
  }

  // Validate corpus selection
  if (corpora.length === 0) {
    throw new Error(
      'Veuillez sélectionner au moins un corpus.'
    )
  }

  // Measure the simulated processing time
  const startTime = performance.now()

  // Temporary Mock API
  const response = await mockAskLegalQuestion(
    request.question
  )

  const latencyMs = Math.round(
    performance.now() - startTime
  )

  return {
    ...response,

    // Map simulated response statuses
    status: response.insufficientEvidence
      ? 'je_ne_sais_pas'
      : undefined,

    // No genuine confidence calculation in mock mode
    confidence: null,

    latencyMs,
  }
}