import { useState, useEffect, useRef } from 'react'

import AgenticProgress from './components/chat/AgenticProgress'

import MainLayout from './components/layout/MainLayout'
import Sidebar from './components/layout/Sidebar'
import type { WorkspaceView } from './components/layout/Sidebar'

import ChatHeader from './components/chat/ChatHeader'
import ChatWelcome from './components/chat/ChatWelcome'
import ChatInput from './components/chat/ChatInput'
import ChatMessage from './components/chat/ChatMessage'

import SourcesPage from './components/sources/SourcesPage'
import SourcePanel from './components/sources/SourcePanel'
import type { LegalSource } from './components/sources/SourceCard'

import SettingsPage from './components/settings/SettingsPage'

import type {
  Conversation,
  Message,
  MessageFeedback,
} from './types/chat'

import { DEFAULT_SETTINGS } from './types/settings'
import type { AppSettings } from './types/settings'

import { askLegalQuestion } from './services/chatService'
import { prepareConversationHistory } from './utils/conversationHistory'
import { exportConversation } from './utils/exportConversation'

// Application theme hook
import { useTheme } from './hooks/useTheme'

const STORAGE_KEY = 'legal-assistant-conversations'
const SETTINGS_STORAGE_KEY = 'legal-assistant-settings'
const MAX_QUESTION_LENGTH = 2000

// Load saved conversations
function loadConversations(): Conversation[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)

    if (!saved) return []

    const parsed = JSON.parse(saved)

    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// Load saved application settings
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

// Generate the next message ID
function getNextMessageId(messages: Message[]): number {
  return messages.reduce(
    (maxId, message) => Math.max(maxId, message.id),
    0
  ) + 1
}

// Generate the next legal source ID
function getNextSourceId(sources: LegalSource[]): number {
  return sources.reduce(
    (maxId, source) => Math.max(maxId, source.id),
    0
  ) + 1
}

// Keep only sources referenced by retained messages
function getRetainedSources(
  messages: Message[],
  sources: LegalSource[]
): LegalSource[] {
  const referencedIds = new Set(
    messages.flatMap((message) => message.sources ?? [])
  )

  return sources.filter((source) =>
    referencedIds.has(source.id)
  )
}

// Generate a title from the first question
function createConversationTitle(question: string): string {
  return question.length > 45
    ? question.slice(0, 45) + '...'
    : question
}

// Validate a legal question
function isValidQuestion(question: string): boolean {
  const trimmedQuestion = question.trim()

  return (
    trimmedQuestion.length > 0 &&
    trimmedQuestion.length <= MAX_QUESTION_LENGTH
  )
}

function App() {
  const [conversations, setConversations] =
    useState<Conversation[]>(loadConversations)

  // Application settings
  const [settings, setSettings] =
    useState<AppSettings>(loadSettings)

  // Apply the selected application theme
  useTheme(settings.theme)

  const [activeView, setActiveView] =
    useState<WorkspaceView>('assistant')

  const [activeConversationId, setActiveConversationId] =
    useState<string | null>(
      () => conversations[0]?.id ?? null
    )

  const [selectedSource, setSelectedSource] =
    useState<LegalSource | null>(null)

  const [loadingConversationId, setLoadingConversationId] =
    useState<string | null>(null)

  const requestInProgress = useRef(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Current conversation
  const activeConversation = conversations.find(
    (conversation) =>
      conversation.id === activeConversationId
  )

  const messages = activeConversation?.messages ?? []

  const sources = activeConversation?.sources ?? []

  const isLoading = loadingConversationId !== null

  // Save conversations locally
  // This also saves response feedback
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(conversations)
      )
    } catch (error) {
      console.error(
        'Conversation storage failed:',
        error
      )
    }
  }, [conversations])

  // Save application settings locally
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

  // Automatically scroll to the latest message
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

  // Update application settings
  const handleSettingsChange = (
    updatedSettings: AppSettings
  ) => {
    setSettings(updatedSettings)
  }

  // Change the active workspace
  const handleViewChange = (view: WorkspaceView) => {
    setActiveView(view)
    setSelectedSource(null)
  }

  // Start a new conversation
  const handleNewConversation = () => {
    setActiveView('assistant')
    setActiveConversationId(null)
    setSelectedSource(null)
  }

  // Select an existing conversation
  const handleSelectConversation = (id: string) => {
    setActiveView('assistant')
    setActiveConversationId(id)
    setSelectedSource(null)
  }

  // Rename a conversation
  const handleRenameConversation = (
    id: string,
    title: string
  ) => {
    const trimmedTitle = title.trim()

    if (!trimmedTitle) return

    const now = new Date().toISOString()

    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === id
          ? {
              ...conversation,
              title: trimmedTitle,
              updatedAt: now,
            }
          : conversation
      )
    )
  }

  // Delete a conversation and its associated sources
  const handleDeleteConversation = (id: string) => {
    setConversations((previous) =>
      previous.filter(
        (conversation) => conversation.id !== id
      )
    )

    if (activeConversationId === id) {
      setActiveConversationId(null)
      setSelectedSource(null)
    }
  }

  // Save positive or negative response feedback
  const handleMessageFeedback = (
    conversationId: string,
    messageId: number,
    feedback: MessageFeedback
  ) => {
    setConversations((previous) =>
      previous.map((conversation) => {
        if (conversation.id !== conversationId) {
          return conversation
        }

        return {
          ...conversation,
          messages: conversation.messages.map(
            (message) =>
              message.id === messageId &&
              message.role === 'assistant'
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

  // Export an individual conversation as Markdown
  const handleExportConversation = (id: string) => {
    const conversation = conversations.find(
      (item) => item.id === id
    )

    if (!conversation) return

    try {
      exportConversation(conversation)
    } catch (error) {
      console.error(
        'Conversation export failed:',
        error
      )

      window.alert(
        "Impossible d'exporter cette discussion. Veuillez réessayer."
      )
    }
  }

  // Export all conversations as a JSON file
  const handleExportAllConversations = () => {
    if (
      conversations.length === 0 ||
      requestInProgress.current
    ) {
      return
    }

    try {
      const exportDate = new Date()

      const exportData = {
        application: 'Juris AI',
        version: '1.0',
        schemaVersion: 1,
        mode: 'demonstration',

        disclaimer:
          'Les réponses sont simulées et ne constituent pas un avis juridique professionnel.',

        exportedAt: exportDate.toISOString(),

        conversationCount: conversations.length,

        conversations,
      }

      const json = JSON.stringify(
        exportData,
        null,
        2
      )

      const blob = new Blob(
        [json],
        {
          type: 'application/json;charset=utf-8',
        }
      )

      const url = URL.createObjectURL(blob)

      const link = document.createElement('a')

      try {
        link.href = url

        link.download =
          `juris-ai-historique-${exportDate
            .toISOString()
            .slice(0, 10)}.json`

        document.body.appendChild(link)

        link.click()
      } finally {
        link.remove()

        window.setTimeout(() => {
          URL.revokeObjectURL(url)
        }, 1000)
      }
    } catch (error) {
      console.error(
        'History export failed:',
        error
      )

      window.alert(
        "Impossible d'exporter l'historique. Veuillez réessayer."
      )
    }
  }

  // Clear all locally saved conversations
  const handleClearHistory = () => {
    if (requestInProgress.current) return

    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch (error) {
      console.error(
        'History removal failed:',
        error
      )

      window.alert(
        "Impossible de supprimer l'historique local."
      )

      return
    }

    setConversations([])

    setActiveConversationId(null)

    setSelectedSource(null)
  }

  // Shared request function for sending, editing
  // and regenerating legal questions
  const executeQuestion = async (
    question: string,
    conversation: Conversation | undefined,
    previousMessages: Message[],
    existingUserMessage?: Message
  ) => {
    const trimmedQuestion = question.trim()

    // Validate the question and prevent concurrent requests
    if (
      !isValidQuestion(trimmedQuestion) ||
      requestInProgress.current
    ) {
      return
    }

    requestInProgress.current = true

    const conversationId =
      conversation?.id ?? crypto.randomUUID()

    const allExistingMessages =
      conversation?.messages ?? []

    const allExistingSources =
      conversation?.sources ?? []

    // Preserve sources associated with previous messages
    const retainedSources = getRetainedSources(
      previousMessages,
      allExistingSources
    )

    // Prepare the relevant conversation history
    const history =
      prepareConversationHistory(previousMessages)

    const now = new Date().toISOString()

    // Create or reuse the user message
    const userMessage: Message = existingUserMessage
      ? {
          ...existingUserMessage,
          content: trimmedQuestion,
        }
      : {
          id: getNextMessageId(allExistingMessages),
          role: 'user',
          content: trimmedQuestion,
        }

    // Avoid reusing currently existing message IDs
    const assistantMessageId = Math.max(
      getNextMessageId(allExistingMessages),
      userMessage.id + 1
    )

    const nextMessages = [
      ...previousMessages,
      userMessage,
    ]

    // Create a new conversation if necessary
    if (!conversation) {
      const newConversation: Conversation = {
        id: conversationId,
        title: createConversationTitle(trimmedQuestion),
        messages: nextMessages,
        sources: retainedSources,
        createdAt: now,
        updatedAt: now,
      }

      setConversations((previous) => [
        newConversation,
        ...previous,
      ])

      setActiveConversationId(conversationId)
    } else {
      // Update the existing conversation
      setConversations((previous) =>
        previous.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                messages: nextMessages,
                sources: retainedSources,
                updatedAt: now,
              }
            : item
        )
      )
    }

    setLoadingConversationId(conversationId)
    setSelectedSource(null)

    try {
      // Request an answer through the API service
      const response = await askLegalQuestion(
        trimmedQuestion,
        history
      )

      const nextSourceId =
        getNextSourceId(retainedSources)

      // Assign unique IDs to the new legal references
      const responseSources = response.sources.map(
        (source, index) => ({
          ...source,
          id: nextSourceId + index,
        })
      )

      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: response.answer,

        // Legal references
        sources: responseSources.map(
          (source) => source.id
        ),

        // Evidence verification
        verified: response.verified,
        insufficientEvidence:
          response.insufficientEvidence,

        // Agentic RAG metadata
        status: response.status,
        confidence: response.confidence,
        latencyMs: response.latencyMs,

        // New responses have no previous feedback
        feedback: null,
      }

      const responseTime = new Date().toISOString()

      // Save the new answer and its sources
      setConversations((previous) =>
        previous.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                messages: [
                  ...item.messages,
                  assistantMessage,
                ],

                sources: [
                  ...item.sources,
                  ...responseSources,
                ],

                updatedAt: responseTime,
              }
            : item
        )
      )
    } catch (error) {
      console.error(
        'Legal request failed:',
        error
      )

      const errorTime = new Date().toISOString()

      const errorMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content:
          'Une erreur est survenue. Veuillez réessayer.',
        feedback: null,
      }

      setConversations((previous) =>
        previous.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                messages: [
                  ...item.messages,
                  errorMessage,
                ],
                updatedAt: errorTime,
              }
            : item
        )
      )
    } finally {
      setLoadingConversationId(null)
      requestInProgress.current = false
    }
  }

  // Submit a new legal question
  const handleSend = async (question: string) => {
    if (
      !isValidQuestion(question) ||
      requestInProgress.current
    ) {
      return
    }

    await executeQuestion(
      question,
      activeConversation,
      activeConversation?.messages ?? []
    )
  }

  // Edit a previously submitted question
  const handleEditMessage = async (
    messageId: number,
    newContent: string
  ) => {
    const trimmedContent = newContent.trim()

    if (
      !activeConversation ||
      requestInProgress.current ||
      !isValidQuestion(trimmedContent)
    ) {
      return
    }

    // Find the user message to edit
    const messageIndex =
      activeConversation.messages.findIndex(
        (message) =>
          message.id === messageId &&
          message.role === 'user'
      )

    if (messageIndex === -1) return

    const originalMessage =
      activeConversation.messages[messageIndex]

    // Avoid regenerating an unchanged question
    if (
      originalMessage.content.trim() === trimmedContent
    ) {
      return
    }

    // Keep only messages before the edited question
    const previousMessages =
      activeConversation.messages.slice(
        0,
        messageIndex
      )

    // Submit the modified question
    await executeQuestion(
      trimmedContent,
      activeConversation,
      previousMessages
    )
  }

  // Regenerate a previously generated response
  const handleRegenerateResponse = async (
    messageId: number
  ) => {
    if (
      !activeConversation ||
      requestInProgress.current
    ) {
      return
    }

    const conversationMessages =
      activeConversation.messages

    // Find the assistant response
    const assistantIndex =
      conversationMessages.findIndex(
        (message) =>
          message.id === messageId &&
          message.role === 'assistant'
      )

    if (assistantIndex <= 0) return

    // Find the corresponding user question
    let userMessageIndex = assistantIndex - 1

    while (
      userMessageIndex >= 0 &&
      conversationMessages[userMessageIndex].role !==
        'user'
    ) {
      userMessageIndex--
    }

    if (userMessageIndex < 0) return

    const originalQuestion =
      conversationMessages[userMessageIndex]

    if (!isValidQuestion(originalQuestion.content)) {
      return
    }

    // Keep the context preceding the original question
    const previousMessages =
      conversationMessages.slice(
        0,
        userMessageIndex
      )

    // Regenerate using the original question
    await executeQuestion(
      originalQuestion.content,
      activeConversation,
      previousMessages,
      originalQuestion
    )
  }

  // Select a legal citation in the current conversation
  const handleSourceClick = (sourceId: number) => {
    const source = sources.find(
      (item) => item.id === sourceId
    )

    if (source) {
      setSelectedSource(source)
    }
  }

  // Open a source from the legal sources workspace
  const handleOpenSource = (
    conversationId: string,
    sourceId: number
  ) => {
    const conversation = conversations.find(
      (item) => item.id === conversationId
    )

    const source = conversation?.sources.find(
      (item) => item.id === sourceId
    )

    if (!conversation || !source) return

    setActiveConversationId(conversationId)
    setSelectedSource(source)
    setActiveView('assistant')
  }

  return (
    <MainLayout
      sidebar={
        <Sidebar
          conversations={conversations}
          activeConversationId={activeConversationId}
          activeView={activeView}
          onViewChange={handleViewChange}
          onNewConversation={handleNewConversation}
          onSelectConversation={handleSelectConversation}
          onRenameConversation={handleRenameConversation}
          onDeleteConversation={handleDeleteConversation}
          onExportConversation={handleExportConversation}
        />
      }

      chat={
        <>

          {/* Assistant workspace */}
          {activeView === 'assistant' && (
            <>

              <ChatHeader />

              {messages.length === 0 ? (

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

                        verified={message.verified}

                        insufficientEvidence={
                          message.insufficientEvidence
                        }

                        status={message.status}

                        confidence={message.confidence}

                        latencyMs={message.latencyMs}

                        isLoading={isLoading}

                        showMetadata={settings.showMetadata}

                        showReferences={settings.showReferences}

                        feedback={message.feedback ?? null}

                        onSourceClick={handleSourceClick}

                        onEdit={
                          message.role === 'user'
                            ? (newContent) => {
                                void handleEditMessage(
                                  message.id,
                                  newContent
                                )
                              }
                            : undefined
                        }

                        onRegenerate={
                          message.role === 'assistant'
                            ? () => {
                                void handleRegenerateResponse(
                                  message.id
                                )
                              }
                            : undefined
                        }

                        onFeedback={
                          message.role === 'assistant' &&
                          activeConversationId !== null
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

                    {/* Agentic RAG processing indicator */}
                    {loadingConversationId ===
                      activeConversationId &&
                      isLoading && (
                        <AgenticProgress />
                      )}

                    <div ref={messagesEndRef} />

                  </div>

                </div>

              )}

              <ChatInput
                key={activeConversationId ?? 'new'}
                onSend={handleSend}
                isLoading={isLoading}
              />

            </>
          )}

          {/* Legal sources workspace */}
          {activeView === 'sources' && (

            <SourcesPage
              conversations={conversations}
              onOpenSource={handleOpenSource}
            />

          )}

          {/* Functional settings workspace */}
          {activeView === 'settings' && (

            <SettingsPage
              settings={settings}
              conversationCount={conversations.length}
              isLoading={isLoading}
              onSettingsChange={handleSettingsChange}
              onExportAll={handleExportAllConversations}
              onClearHistory={handleClearHistory}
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