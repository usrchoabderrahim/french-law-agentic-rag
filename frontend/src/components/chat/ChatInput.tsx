import { useState, useRef, useEffect } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'

import {
  ArrowUp,
  LoaderCircle,
  Scale,
  AlertCircle,
} from 'lucide-react'

const MAX_QUESTION_LENGTH = 2000

interface ChatInputProps {
  onSend: (question: string) => void
  isLoading?: boolean
}

export default function ChatInput({
  onSend,
  isLoading = false,
}: ChatInputProps) {

  const [question, setQuestion] = useState('')

  const textareaRef =
    useRef<HTMLTextAreaElement>(null)

  // Question validation
  const characterCount = question.trim().length

  const isTooLong =
    characterCount > MAX_QUESTION_LENGTH

  const isNearLimit =
    characterCount >= 1800 && !isTooLong

  const canSubmit =
    characterCount > 0 &&
    !isTooLong &&
    !isLoading

  // Automatically resize the textarea
  useEffect(() => {
    const textarea = textareaRef.current

    if (!textarea) return

    textarea.style.height = 'auto'

    textarea.style.height = `${Math.min(
      textarea.scrollHeight,
      160
    )}px`

  }, [question])

  // Submit a valid question
  const submitQuestion = () => {
    if (!canSubmit) return

    onSend(question.trim())
    setQuestion('')
  }

  // Form submission
  const handleSubmit = (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()
    submitQuestion()
  }

  // Keyboard shortcuts
  const handleKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      submitQuestion()
    }
  }

  return (
    <div className="shrink-0 bg-workspace px-3 pb-2 pt-2 sm:px-6">

      <div className="mx-auto w-full max-w-3xl">

        {/* Premium message composer */}
        <form
          onSubmit={handleSubmit}
          className={`overflow-hidden rounded-[24px] border bg-workspace shadow-sm transition-all duration-200 ${
            isTooLong
              ? 'border-red-400'
              : 'border-line focus-within:border-muted focus-within:shadow-md'
          }`}
        >

          {/* Question input */}
          <textarea
            ref={textareaRef}
            value={question}
            onChange={(event) =>
              setQuestion(event.target.value)
            }
            onKeyDown={handleKeyDown}
            placeholder="Posez votre question juridique..."
            aria-label="Votre question juridique"
            aria-invalid={isTooLong}
            aria-describedby={
              isTooLong
                ? 'question-counter question-error'
                : 'question-counter'
            }
            rows={1}
            className="block min-h-[48px] max-h-[160px] w-full resize-none overflow-y-auto border-0 bg-transparent px-4 pb-2 pt-3 text-base leading-6 text-primary shadow-none outline-none ring-0 placeholder:text-muted focus:border-0 focus:shadow-none focus:outline-none focus:ring-0 sm:px-5 sm:text-[15px]"
          />

          {/* Composer toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1 sm:px-4">

            {/* Legal research mode */}
            <div className="flex min-w-0 items-center gap-2 rounded-full border border-line bg-sidebar px-3 py-1.5">

              <Scale
                size={15}
                strokeWidth={1.7}
                className="shrink-0 text-muted"
              />

              <span className="truncate text-[11px] font-medium text-muted sm:text-xs">
                Droit marocain
              </span>

            </div>

            {/* Right toolbar controls */}
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">

              {/* Character counter */}
              <span
                id="question-counter"
                className={`whitespace-nowrap text-[10px] tabular-nums transition-colors sm:text-[11px] ${
                  isTooLong
                    ? 'font-semibold text-red-600'
                    : isNearLimit
                      ? 'font-medium text-amber-600'
                      : 'text-muted'
                }`}
              >

                {characterCount}/{MAX_QUESTION_LENGTH}

              </span>

              {/* Send button */}
              <button
                type="submit"
                disabled={!canSubmit}
                title={
                  isLoading
                    ? 'Recherche en cours'
                    : 'Envoyer (Entrée)'
                }
                aria-label={
                  isLoading
                    ? 'Recherche en cours'
                    : 'Envoyer la question'
                }
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-accent-foreground transition-all duration-200 hover:bg-accent-hover active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-hover disabled:text-muted disabled:active:scale-100"
              >

                {isLoading ? (

                  <LoaderCircle
                    size={19}
                    className="animate-spin"
                  />

                ) : (

                  <ArrowUp
                    size={22}
                    strokeWidth={2}
                  />

                )}

              </button>

            </div>

          </div>

        </form>

        {/* Question validation warning */}
        {isTooLong && (

          <div
            id="question-error"
            role="alert"
            className="mt-2 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-3"
          >

            <AlertCircle
              size={16}
              className="mt-0.5 shrink-0 text-red-600"
            />

            <div>

              <p className="text-xs font-medium text-red-700">
                La question ne doit pas dépasser
                2000 caractères.
              </p>

              <p className="mt-1 text-[11px] text-red-600">

                Veuillez supprimer au moins{' '}

                {characterCount - MAX_QUESTION_LENGTH}{' '}

                caractère(s).

              </p>

            </div>

          </div>

        )}

        {/* Legal disclaimer */}
        <p className="mx-auto mt-2 text-center text-[10px] leading-relaxed text-muted sm:text-[11px]">

          Juris AI peut commettre des erreurs.
          Les réponses ne remplacent pas un conseil juridique professionnel.

        </p>

      </div>

    </div>
  )
}