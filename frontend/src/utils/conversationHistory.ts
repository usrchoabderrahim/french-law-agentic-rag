import type { Message } from '../types/chat'
import type { AgentHistoryMessage } from '../types/agent'

const MAX_HISTORY_MESSAGES = 6

export function prepareConversationHistory(
  messages: Message[]
): AgentHistoryMessage[] {

  return messages
    .slice(-MAX_HISTORY_MESSAGES)
    .map((message) => ({
      role: message.role,
      content: message.content,
    }))
}