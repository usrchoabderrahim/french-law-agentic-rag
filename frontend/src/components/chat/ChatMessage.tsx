import { useState } from 'react'
import ReactMarkdown from 'react-markdown'

import ResponseMetadata from './ResponseMetadata'
import ResponseStatus from './ResponseStatus'

import type { AgentStatus } from '../../types/agent'
import type { MessageFeedback } from '../../types/chat'

import {
  Scale,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  BookOpen,
  Info,
  Pencil,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react'

const MAX_QUESTION_LENGTH = 2000

interface ChatMessageProps {
  role: 'user' | 'assistant'
  content: string
  sources?: number[]
  verified?: boolean
  insufficientEvidence?: boolean
  status?: AgentStatus
  confidence?: number | null
  latencyMs?: number
  degraded?: boolean
  isLoading?: boolean

  // Display preferences
  showMetadata?: boolean
  showReferences?: boolean

  // Response feedback
  feedback?: MessageFeedback

  // Message actions
  onSourceClick?: (sourceId: number) => void
  onEdit?: (content: string) => void
  onRegenerate?: () => void
  onFeedback?: (feedback: MessageFeedback) => void
  onRetry?: () => void
  onOpenTrace?: () => void
}

// Markdown citation transformation
interface MarkdownNode {
  type: string
  value?: string
  url?: string
  children?: MarkdownNode[]
}

function citationPlugin(sourceIds: number[]) {

  const allowed = new Set(sourceIds)

  return function plugin() {

    return function transform(tree: MarkdownNode) {

      function visit(node: MarkdownNode): void {

        if (
          !node.children ||
          [
            'link',
            'linkReference',
            'image',
            'imageReference',
            'code',
            'inlineCode',
            'html',
          ].includes(node.type)
        ) {
          return
        }

        node.children = node.children.flatMap(
          (child): MarkdownNode[] => {

            if (
              child.type !== 'text' ||
              typeof child.value !== 'string'
            ) {
              visit(child)
              return [child]
            }

            const parts = child.value.split(
              /(\[\d+\])/g
            )

            return parts
              .filter(Boolean)
              .map((part): MarkdownNode => {

                const match =
                  part.match(/^\[(\d+)\]$/)

                const id = match
                  ? Number(match[1])
                  : null

                if (
                  id !== null &&
                  allowed.has(id)
                ) {
                  return {
                    type: 'link',
                    url: `#citation-${id}`,
                    children: [
                      {
                        type: 'text',
                        value: part,
                      },
                    ],
                  }
                }

                return {
                  type: 'text',
                  value: part,
                }
              })
          }
        )
      }

      visit(tree)
    }
  }
}

export default function ChatMessage({
  role,
  content,
  sources = [],
  verified,
  insufficientEvidence = false,
  status,
  confidence,
  latencyMs,
  degraded = false,
  isLoading = false,

  // Display preferences
  showMetadata = true,
  showReferences = true,

  feedback = null,
  onSourceClick,
  onEdit,
  onRegenerate,
  onFeedback,
  onRetry,
  onOpenTrace,
}: ChatMessageProps) {

  const [copied, setCopied] = useState(false)

  const [copyError, setCopyError] = useState(false)

  // Message editing
  const [isEditing, setIsEditing] = useState(false)

  const [editedContent, setEditedContent] =
    useState(content)

  const characterCount = editedContent.trim().length

  const isTooLong =
    characterCount > MAX_QUESTION_LENGTH

  const canSaveEdit =
    characterCount > 0 &&
    !isTooLong &&
    editedContent.trim() !== content.trim() &&
    !isLoading &&
    Boolean(onEdit)

  // Hide documentary references for unsupported responses
  const visibleSources =
    degraded ||
    status === 'je_ne_sais_pas' ||
    status === 'refus'
      ? []
      : sources

  // Copy message
  const handleCopy = async () => {

    try {

      await navigator.clipboard.writeText(content)

      setCopied(true)
      setCopyError(false)

      window.setTimeout(() => {
        setCopied(false)
      }, 2000)

    } catch {
      setCopyError(true)
    }
  }

  // Start editing a user question
  const handleStartEditing = () => {

    if (isLoading || !onEdit) return

    setEditedContent(content)
    setIsEditing(true)
  }

  // Cancel editing
  const handleCancelEditing = () => {

    setEditedContent(content)
    setIsEditing(false)
  }

  // Save the modified question
  const handleSaveEditing = () => {

    if (!canSaveEdit || !onEdit) return

    const confirmed = window.confirm(
      'La modification de cette question remplacera les réponses et messages qui la suivent. Voulez-vous continuer ?'
    )

    if (!confirmed) return

    onEdit(editedContent.trim())
    setIsEditing(false)
  }

  // Regenerate an assistant response
  const handleRegenerate = () => {

    if (isLoading || !onRegenerate) return

    const confirmed = window.confirm(
      'La régénération remplacera cette réponse et les messages suivants. Voulez-vous continuer ?'
    )

    if (!confirmed) return

    onRegenerate()
  }

  // Handle positive or negative feedback
  const handleFeedback = (
    value: 'positive' | 'negative'
  ) => {

    if (!onFeedback) return

    onFeedback(
      feedback === value ? null : value
    )
  }

  // User message
  if (role === 'user') {

    return (
      <div className="group flex justify-end">

        {isEditing ? (

          /* Question editing interface */
          <div className="w-full max-w-[90%] rounded-2xl border border-line bg-sidebar p-4">

            <div className="mb-3 flex items-center gap-2">

              <Pencil
                size={15}
                className="text-muted"
              />

              <span className="text-xs font-medium text-primary">

                Modifier la question

              </span>

            </div>

            <textarea
              autoFocus
              value={editedContent}
              onChange={(event) =>
                setEditedContent(event.target.value)
              }
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  handleCancelEditing()
                }
              }}
              aria-label="Modifier votre question juridique"
              aria-invalid={isTooLong}
              disabled={isLoading}
              rows={4}
              className={`min-h-[100px] w-full resize-y rounded-lg border bg-workspace p-3 text-sm leading-relaxed text-primary outline-none transition ${
                isTooLong
                  ? 'border-red-400'
                  : 'border-line focus:border-primary'
              }`}
            />

            {/* Character counter */}
            <div className="mt-2 flex justify-end">

              <span
                className={`text-[11px] tabular-nums ${
                  isTooLong
                    ? 'font-medium text-red-600'
                    : 'text-muted'
                }`}
              >

                {characterCount} / {MAX_QUESTION_LENGTH}

              </span>

            </div>

            {/* Validation warning */}
            {isTooLong && (

              <p
                role="alert"
                className="mt-2 text-xs text-red-600"
              >

                La question ne doit pas dépasser
                2000 caractères.

              </p>

            )}

            {/* Editing actions */}
            <div className="mt-4 flex justify-end gap-2">

              <button
                type="button"
                onClick={handleCancelEditing}
                className="cursor-pointer rounded-lg border border-line bg-workspace px-4 py-2 text-xs font-medium text-primary transition hover:bg-hover"
              >

                Annuler

              </button>

              <button
                type="button"
                disabled={!canSaveEdit}
                onClick={handleSaveEditing}
                className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-medium text-white transition hover:bg-[#3b4038] disabled:cursor-not-allowed disabled:opacity-50"
              >

                Envoyer

              </button>

            </div>

          </div>

        ) : (

          /* Normal user message */
          <div className="flex max-w-[90%] flex-col items-end gap-1">

            <div className="rounded-2xl bg-hover px-5 py-3">

              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-primary">

                {content}

              </p>

            </div>

            {/* User message actions */}
            <div className="flex items-center gap-1">

              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copier la question"
                title={
                  copied
                    ? 'Question copiée'
                    : 'Copier la question'
                }
                className="cursor-pointer rounded-md p-2 text-muted transition hover:bg-hover hover:text-primary"
              >

                {copied ? (

                  <Check
                    size={14}
                    className="text-emerald-600"
                  />

                ) : (

                  <Copy size={14} />

                )}

              </button>

              {onEdit && (

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleStartEditing}
                  aria-label="Modifier la question"
                  title="Modifier la question"
                  className="cursor-pointer rounded-md p-2 text-muted transition hover:bg-hover hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                >

                  <Pencil size={14} />

                </button>

              )}

            </div>

            {copyError && (

              <span
                role="status"
                className="text-xs text-red-700"
              >

                Impossible de copier la question.

              </span>

            )}

          </div>

        )}

      </div>
    )
  }

  // Assistant message
  return (
    <article className="min-w-0 space-y-4 bg-workspace text-primary">

      {/* Assistant identity */}
      <div className="flex items-center gap-3">

        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white">

          <Scale size={20} strokeWidth={1.6} />

        </div>

        <div>

          <h3 className="text-sm font-semibold text-primary">

            Juris AI

          </h3>

          <p className="text-xs text-muted">

            Assistant de recherche juridique

          </p>

        </div>

      </div>

      {/* Backend response status */}
      {/* Always visible regardless of display preferences */}
      {status ? (

        <ResponseStatus
          status={status}
          verified={verified}
          degraded={degraded}
        />

      ) : insufficientEvidence ? (

        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">

          <AlertTriangle
            size={18}
            className="shrink-0 text-amber-700"
          />

          <div>

            <p className="text-xs font-semibold text-amber-800">

              Preuves insuffisantes

            </p>

            <p className="mt-1 text-xs leading-relaxed text-amber-700">

              Les informations disponibles ne permettent
              pas de confirmer une réponse juridique fiable.

            </p>

          </div>

        </div>

      ) : verified === true ? (

        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3">

          <ShieldCheck
            size={16}
            className="text-emerald-700"
          />

          <span className="text-xs font-medium text-emerald-700">

            Réponse vérifiée

          </span>

        </div>

      ) : verified === false ? (

        <div className="flex items-center gap-2 rounded-lg border border-line bg-sidebar p-3">

          <Info
            size={16}
            className="text-muted"
          />

          <span className="text-xs text-muted">

            Réponse non vérifiée

          </span>

        </div>

      ) : null}

      {/* Agentic RAG response metadata */}
      {showMetadata &&
        !degraded &&
        status !== 'je_ne_sais_pas' &&
        status !== 'refus' && (

          <ResponseMetadata
            confidence={confidence}
            latencyMs={latencyMs}
          />

        )}

      {/* Assistant response */}
      <div className="
        bg-workspace
        break-words
        text-sm
        leading-7
        text-primary

        [&_h1]:mb-4
        [&_h1]:mt-5
        [&_h1]:font-serif
        [&_h1]:text-2xl

        [&_h2]:mb-3
        [&_h2]:mt-5
        [&_h2]:font-serif
        [&_h2]:text-xl

        [&_h3]:mb-2
        [&_h3]:mt-4
        [&_h3]:font-semibold

        [&_p]:mb-3

        [&_ul]:mb-4
        [&_ul]:list-disc
        [&_ul]:pl-5

        [&_ol]:mb-4
        [&_ol]:list-decimal
        [&_ol]:pl-5

        [&_li]:mb-1.5
        [&_strong]:font-semibold

        [&_blockquote]:my-4
        [&_blockquote]:border-l-2
        [&_blockquote]:border-line
        [&_blockquote]:bg-sidebar
        [&_blockquote]:p-3

        [&_a]:underline

        [&_pre]:overflow-x-auto
        [&_pre]:rounded-lg
        [&_pre]:bg-sidebar
        [&_pre]:p-3

        [&_hr]:my-4
        [&_hr]:border-line
      ">

        <ReactMarkdown
          skipHtml
          remarkPlugins={
            showReferences
              ? [citationPlugin(visibleSources)]
              : []
          }
          components={{

            a: ({ href, children }) => {

              const match = href?.match(
                /^#citation-(\d+)$/
              )

              const sourceId = match
                ? Number(match[1])
                : null

              if (
                showReferences &&
                sourceId !== null &&
                visibleSources.includes(sourceId)
              ) {

                return (
                  <button
                    type="button"
                    disabled={!onSourceClick}
                    onClick={() =>
                      onSourceClick?.(sourceId)
                    }
                    aria-label={`Consulter la source ${sourceId}`}
                    title={`Consulter la source ${sourceId}`}
                    className="mx-0.5 inline-flex cursor-pointer rounded-md border border-line bg-sidebar px-1.5 py-0.5 text-xs font-medium text-primary transition hover:bg-hover disabled:cursor-default"
                  >

                    {children}

                  </button>
                )
              }

              return (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >

                  {children}

                </a>
              )
            },
          }}
        >

          {content}

        </ReactMarkdown>

      </div>

      {/* Legal references */}
      {showReferences &&
        visibleSources.length > 0 && (

          <div className="border-t border-line pt-4">

            <div className="mb-3 flex items-center gap-2">

              <BookOpen
                size={15}
                className="text-muted"
              />

              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted">

                Références juridiques

              </h4>

            </div>

            <div className="flex flex-wrap gap-2">

              {visibleSources.map((sourceId) => (

                <button
                  key={sourceId}
                  type="button"
                  disabled={!onSourceClick}
                  onClick={() =>
                    onSourceClick?.(sourceId)
                  }
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-line bg-sidebar px-3 py-2 text-xs font-medium text-primary transition hover:bg-hover disabled:cursor-default"
                >

                  <BookOpen size={13} />

                  Source [{sourceId}]

                </button>

              ))}

            </div>

          </div>

        )}

      {/* Retry a degraded response */}
      {degraded && onRetry && (

        <button
          type="button"
          disabled={isLoading}
          onClick={onRetry}
          className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-sidebar px-3 py-2 text-xs font-medium text-primary transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
        >

          <RefreshCw size={14} />

          Réessayer

        </button>

      )}

      {/* Administrator execution trace */}
      {onOpenTrace && (

        <button
          type="button"
          onClick={onOpenTrace}
          disabled={isLoading}
          className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-sidebar px-3 py-2 text-xs font-medium text-primary transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
        >

          <BookOpen size={14} />

          Voir la trace d'exécution

        </button>

      )}

      {/* Assistant response actions */}
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">

        {/* Copy response */}
        <button
          type="button"
          onClick={handleCopy}
          title="Copier la réponse"
          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted transition hover:bg-hover hover:text-primary"
        >

          {copied ? (

            <Check
              size={15}
              className="text-emerald-600"
            />

          ) : (

            <Copy size={15} />

          )}

          {copied
            ? 'Réponse copiée'
            : 'Copier la réponse'}

        </button>

        {/* Regenerate response */}
        {onRegenerate && !degraded && (

          <button
            type="button"
            disabled={isLoading}
            onClick={handleRegenerate}
            title="Régénérer la réponse"
            className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted transition hover:bg-hover hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >

            <RefreshCw size={15} />

            Régénérer

          </button>

        )}

        {/* Response feedback */}
        {onFeedback && !degraded && (

          <div className="flex items-center gap-1 border-l border-line pl-3">

            {/* Positive feedback */}
            <button
              type="button"
              aria-label="Réponse utile"
              aria-pressed={feedback === 'positive'}
              title={
                feedback === 'positive'
                  ? 'Retirer votre évaluation'
                  : 'Réponse utile'
              }
              onClick={() =>
                handleFeedback('positive')
              }
              className={`flex cursor-pointer items-center justify-center rounded-md p-2 transition ${
                feedback === 'positive'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-muted hover:bg-hover hover:text-primary'
              }`}
            >

              <ThumbsUp size={16} />

            </button>

            {/* Negative feedback */}
            <button
              type="button"
              aria-label="Réponse peu utile"
              aria-pressed={feedback === 'negative'}
              title={
                feedback === 'negative'
                  ? 'Retirer votre évaluation'
                  : 'Réponse peu utile'
              }
              onClick={() =>
                handleFeedback('negative')
              }
              className={`flex cursor-pointer items-center justify-center rounded-md p-2 transition ${
                feedback === 'negative'
                  ? 'bg-red-50 text-red-600'
                  : 'text-muted hover:bg-hover hover:text-primary'
              }`}
            >

              <ThumbsDown size={16} />

            </button>

          </div>

        )}

        {/* Feedback confirmation */}
        {feedback && onFeedback && !degraded && (

          <span
            role="status"
            className="text-[11px] text-muted"
          >

            Merci pour votre retour.

          </span>

        )}

        {/* Copy error */}
        {copyError && (

          <span
            role="status"
            className="text-xs text-red-700"
          >

            Impossible de copier la réponse.

          </span>

        )}

      </div>

    </article>
  )
}