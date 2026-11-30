import { useState, useRef, useEffect } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'

import {
  ArrowUp,
  LoaderCircle,
  AlertCircle,
  Database,
  ChevronDown,
  Check,
} from 'lucide-react'

import { getCorpora } from '../../lib/api'
import type { Corpus } from '../../lib/api-types'

const MAX_QUESTION_LENGTH = 2000

type CorpusId = Corpus['id']

const DEFAULT_CORPORA: Corpus[] = [
  {
    id: 'fstbm',
    label: 'FST Béni Mellal',
    documents: 4,
    chunks: 44,
  },
  {
    id: 'ocr',
    label: 'Bulletins officiels',
    documents: 3,
    chunks: 981,
  },
]

interface ChatInputProps {
  onSend: (
    question: string,
    corpora: CorpusId[]
  ) => void

  isLoading?: boolean
}

export default function ChatInput({
  onSend,
  isLoading = false,
}: ChatInputProps) {

  const [question, setQuestion] =
    useState('')

  const [corpora, setCorpora] =
    useState<Corpus[]>(DEFAULT_CORPORA)

  const [selectedCorpora, setSelectedCorpora] =
    useState<CorpusId[]>(['fstbm', 'ocr'])

  const [corporaError, setCorporaError] =
    useState(false)

  const [isCorpusOpen, setIsCorpusOpen] =
    useState(false)

  const textareaRef =
    useRef<HTMLTextAreaElement>(null)

  const corpusMenuRef =
    useRef<HTMLDivElement>(null)

  const corpusButtonRef =
    useRef<HTMLButtonElement>(null)

  // Load corpora from Django
  useEffect(() => {

    let cancelled = false

    getCorpora()
      .then((data) => {

        if (cancelled) return

        setCorpora(data)

        setSelectedCorpora((previous) =>
          previous.filter((id) =>
            data.some(
              (corpus) => corpus.id === id
            )
          )
        )

        setCorporaError(false)

      })
      .catch(() => {

        if (!cancelled) {
          setCorporaError(true)
        }

      })

    return () => {
      cancelled = true
    }

  }, [])

  // Close the corpus menu on outside click
  useEffect(() => {

    if (!isCorpusOpen) return

    const handleOutsideClick = (
      event: MouseEvent
    ) => {

      if (
        event.target instanceof Node &&
        !corpusMenuRef.current?.contains(
          event.target
        )
      ) {
        setIsCorpusOpen(false)
      }
    }

    const handleEscape = (
      event: globalThis.KeyboardEvent
    ) => {

      if (event.key === 'Escape') {

        setIsCorpusOpen(false)

        corpusButtonRef.current?.focus()
      }
    }

    document.addEventListener(
      'mousedown',
      handleOutsideClick
    )

    document.addEventListener(
      'keydown',
      handleEscape
    )

    return () => {

      document.removeEventListener(
        'mousedown',
        handleOutsideClick
      )

      document.removeEventListener(
        'keydown',
        handleEscape
      )
    }

  }, [isCorpusOpen])

  // Corpus selection
  const toggleCorpus = (
    id: CorpusId
  ) => {

    if (isLoading) return

    setSelectedCorpora((previous) =>
      previous.includes(id)
        ? previous.filter(
            (item) => item !== id
          )
        : [...previous, id]
    )
  }

  // Question validation
  const characterCount = question.length

  const isTooLong =
    characterCount > MAX_QUESTION_LENGTH

  const isNearLimit =
    characterCount >= 1800 &&
    !isTooLong

  const hasSelectedCorpora =
    selectedCorpora.length > 0

  const canSubmit =
    question.trim().length > 0 &&
    !isTooLong &&
    hasSelectedCorpora &&
    !isLoading

  // Compact corpus label
  const corpusLabel =
    selectedCorpora.length === 0
      ? 'Choisir un corpus'
      : selectedCorpora.length === corpora.length
        ? 'Tous les corpus'
        : selectedCorpora[0] === 'fstbm'
          ? 'FST Béni Mellal'
          : 'Bulletins officiels'

  // Automatically resize textarea
  useEffect(() => {

    const textarea = textareaRef.current

    if (!textarea) return

    textarea.style.height = 'auto'

    textarea.style.height = `${Math.min(
      textarea.scrollHeight,
      128
    )}px`

  }, [question])

  // Submit the question
  const submitQuestion = () => {

    if (!canSubmit) return

    onSend(
      question.trim(),
      [...selectedCorpora]
    )

    setQuestion('')

    setIsCorpusOpen(false)
  }

  const handleSubmit = (
    event: FormEvent<HTMLFormElement>
  ) => {

    event.preventDefault()

    submitQuestion()
  }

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

        {/* Compact question composer */}
        <form

          onSubmit={handleSubmit}

          className={`relative rounded-2xl border bg-sidebar shadow-sm transition-colors ${
            isTooLong || !hasSelectedCorpora
              ? 'border-red-400'
              : 'border-line focus-within:border-muted'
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

            maxLength={MAX_QUESTION_LENGTH}

            placeholder="Posez votre question juridique..."

            aria-label="Votre question juridique"

            aria-invalid={isTooLong}

            aria-describedby="question-counter"

            rows={1}

            className="block min-h-12 max-h-32 w-full resize-none overflow-y-auto rounded-t-2xl border-0 bg-transparent px-4 pb-2 pt-3 text-sm leading-6 text-primary outline-none placeholder:text-muted focus:outline-none"

          />

          {/* Composer toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1">

            {/* Compact corpus selector */}
            <div
              ref={corpusMenuRef}
              className="relative min-w-0"
            >

              <button

                ref={corpusButtonRef}

                type="button"

                disabled={isLoading}

                aria-expanded={
                  isCorpusOpen && !isLoading
                }

                aria-controls="corpus-selector"

                onClick={() =>
                  setIsCorpusOpen(
                    (previous) => !previous
                  )
                }

                title="Sélectionner les corpus de recherche"

                className={`flex max-w-full cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                  isCorpusOpen
                    ? 'border-muted bg-hover text-primary'
                    : 'border-line text-muted hover:bg-hover hover:text-primary'
                }`}

              >

                <Database
                  size={14}
                  strokeWidth={1.7}
                  className="shrink-0"
                />

                <span className="truncate">

                  {corpusLabel}

                </span>

                <span className="shrink-0 rounded-md bg-hover px-1.5 py-0.5 text-[10px] tabular-nums">

                  {selectedCorpora.length}/{corpora.length}

                </span>

                <ChevronDown

                  size={13}

                  className={`shrink-0 transition-transform ${
                    isCorpusOpen
                      ? 'rotate-180'
                      : ''
                  }`}

                />

              </button>

              {/* Expandable corpus menu */}
              {isCorpusOpen && !isLoading && (

                <div

                  id="corpus-selector"

                  className="absolute bottom-full left-0 z-50 mb-2 w-64 max-w-[calc(100vw-4rem)] rounded-xl border border-line bg-sidebar p-2 shadow-xl sm:w-72"

                >

                  <div className="border-b border-line px-2 pb-2 pt-1">

                    <p className="text-xs font-semibold text-primary">

                      Corpus de recherche

                    </p>

                    <p className="mt-1 text-[11px] text-muted">

                      Sélectionnez les documents à consulter.

                    </p>

                  </div>

                  <fieldset className="mt-1 space-y-1">

                    <legend className="sr-only">

                      Corpus disponibles

                    </legend>

                    {corpora.map((corpus) => {

                      const selected =
                        selectedCorpora.includes(
                          corpus.id
                        )

                      return (

                        <label

                          key={corpus.id}

                          title={corpus.label}

                          className={`flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2.5 transition-colors focus-within:outline-2 focus-within:outline-primary ${
                            selected
                              ? 'bg-hover'
                              : 'hover:bg-hover'
                          }`}

                        >

                          <input

                            type="checkbox"

                            checked={selected}

                            onChange={() =>
                              toggleCorpus(corpus.id)
                            }

                            className="sr-only"

                          />

                          <span

                            aria-hidden="true"

                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              selected
                                ? 'border-accent bg-accent text-accent-foreground'
                                : 'border-muted bg-transparent'
                            }`}

                          >

                            {selected && (

                              <Check
                                size={12}
                                strokeWidth={2.5}
                              />

                            )}

                          </span>

                          <div className="min-w-0 flex-1">

                            <p className="text-xs font-medium text-primary">

                              {corpus.id === 'fstbm'
                                ? 'FST Béni Mellal'
                                : 'Bulletins officiels (OCR)'}

                            </p>

                            <p className="mt-1 text-[10px] text-muted">

                              {corpus.documents} documents

                            </p>

                          </div>

                        </label>

                      )
                    })}

                  </fieldset>

                  {corporaError && (

                    <p

                      role="status"

                      className="mt-2 px-2 text-[10px] leading-relaxed text-muted"

                    >

                      Liste locale utilisée :
                      serveur momentanément inaccessible.

                    </p>

                  )}

                  <div className="mt-2 flex items-center justify-between border-t border-line px-2 pt-2">

                    <span className="text-[10px] text-muted">

                      {selectedCorpora.length} sélectionné(s)

                    </span>

                    <button

                      type="button"

                      onClick={() => {

                        setIsCorpusOpen(false)

                        corpusButtonRef.current?.focus()

                      }}

                      className="cursor-pointer rounded-md bg-hover px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-workspace"

                    >

                      Terminer

                    </button>

                  </div>

                </div>

              )}

            </div>

            {/* Right toolbar controls */}
            <div className="ml-auto flex shrink-0 items-center gap-3">

              {/* Character counter */}
              <span

                id="question-counter"

                className={`whitespace-nowrap text-[10px] tabular-nums transition-colors ${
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

                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-hover disabled:text-muted"

              >

                {isLoading ? (

                  <LoaderCircle

                    size={17}

                    className="animate-spin"

                  />

                ) : (

                  <ArrowUp

                    size={20}

                    strokeWidth={2}

                  />

                )}

              </button>

            </div>

          </div>

        </form>

        {/* Corpus validation */}
        {!hasSelectedCorpora && (

          <p

            role="alert"

            className="mt-1.5 flex items-center gap-1.5 px-1 text-[11px] text-red-600"

          >

            <AlertCircle size={13} />

            Choisissez au moins un corpus.

          </p>

        )}

        {/* Corpus availability */}
        {corporaError && !isCorpusOpen && (

          <p

            role="status"

            className="mt-1.5 px-1 text-[10px] text-muted"

          >

            Liste locale utilisée : serveur momentanément inaccessible.

          </p>

        )}

        {/* Question validation */}
        {isTooLong && (

          <p

            role="alert"

            className="mt-1.5 flex items-center gap-1.5 px-1 text-[11px] text-red-600"

          >

            <AlertCircle size={13} />

            La question ne doit pas dépasser 2000 caractères.

          </p>

        )}

        {/* Legal disclaimer */}
        <p className="mx-auto mt-1.5 text-center text-[10px] leading-relaxed text-muted">

          Outil d'aide à la recherche d'information juridique
          — ne remplace pas un conseil juridique professionnel.

        </p>

      </div>

    </div>

  )
}