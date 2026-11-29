import type { LegalSource } from '../components/sources/SourceCard'
import type { AgentStatus } from './agent'

// User feedback on assistant responses
export type MessageFeedback = 'positive' | 'negative' | null

export interface Message {
  id: number
  role: 'user' | 'assistant'
  content: string

  // Legal references
  sources?: number[]

  // Existing verification fields
  verified?: boolean
  insufficientEvidence?: boolean

  // Agentic RAG metadata
  status?: AgentStatus
  confidence?: number | null
  latencyMs?: number

  // User feedback
  feedback?: MessageFeedback
}

export interface Conversation {
  id: string
  title: string
  messages: Message[]
  sources: LegalSource[]
  createdAt: string
  updatedAt: string
}