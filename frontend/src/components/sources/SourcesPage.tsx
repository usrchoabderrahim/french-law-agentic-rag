import { useState } from 'react'
import {
  Library,
  Search,
  FileSearch,
  BookOpen,
} from 'lucide-react'

import type { Conversation } from '../../types/chat'

interface SourcesPageProps {
  conversations: Conversation[]
  onOpenSource: (
    conversationId: string,
    sourceId: number
  ) => void
}

export default function SourcesPage({
  conversations,
  onOpenSource,
}: SourcesPageProps) {
  const [search, setSearch] = useState('')

  const allSources = conversations.flatMap(
    (conversation) =>
      conversation.sources.map((source) => ({
        ...source,
        conversationId: conversation.id,
        conversationTitle: conversation.title,
      }))
  )

  const query = search.trim().toLowerCase()

  const filteredSources = allSources.filter(
    (source) =>
      [
        source.document,
        source.article,
        source.excerpt,
        source.conversationTitle,
        source.corpus,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query)
  )

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-workspace">

      <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8">

        {/* Page header */}
        <div className="mb-6">

          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-sidebar">

            <Library
              size={23}
              className="text-primary"
            />

          </div>

          <h1 className="font-serif text-3xl text-primary">
            Sources juridiques
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-muted">
            Consultez les références documentaires
            issues de vos recherches juridiques.
          </p>

          <p className="mt-2 text-xs text-muted">
            Mode démonstration — sources simulées.
          </p>

        </div>

        {/* Search field */}
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-line px-4 py-3 focus-within:border-primary">

          <Search
            size={18}
            className="shrink-0 text-muted"
          />

          <input
            type="search"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Rechercher une source..."
            aria-label="Rechercher une source juridique"
            className="w-full bg-transparent text-sm text-primary outline-none placeholder:text-muted"
          />

        </div>

        {/* Results count */}
        <div className="mb-4 flex items-center justify-between">

          <h2 className="text-sm font-medium text-primary">
            Références disponibles
          </h2>

          <span className="text-xs text-muted">
            {filteredSources.length} référence(s)
          </span>

        </div>

        {/* Sources list */}
        {filteredSources.length === 0 ? (

          <div className="rounded-xl border border-dashed border-line px-5 py-12 text-center">

            <FileSearch
              size={36}
              strokeWidth={1.4}
              className="mx-auto mb-4 text-muted"
            />

            <h3 className="font-serif text-xl text-primary">
              {allSources.length === 0
                ? 'Aucune source disponible'
                : 'Aucun résultat'}
            </h3>

            <p className="mt-2 text-sm text-muted">
              {allSources.length === 0
                ? 'Vos références apparaîtront après une recherche juridique.'
                : 'Essayez une autre recherche.'}
            </p>

          </div>

        ) : (

          <div className="space-y-3">

            {filteredSources.map((source) => (

              <button
                key={`${source.conversationId}-${source.id}`}
                type="button"
                onClick={() =>
                  onOpenSource(
                    source.conversationId,
                    source.id
                  )
                }
                className="w-full cursor-pointer rounded-xl border border-line bg-workspace p-4 text-left transition hover:border-[#a5a89f] hover:bg-sidebar focus-visible:outline-2 focus-visible:outline-primary"
              >

                <div className="mb-3 flex items-start gap-3">

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sidebar">

                    <BookOpen
                      size={19}
                      className="text-primary"
                    />

                  </div>

                  <div className="min-w-0 flex-1">

                    <h3 className="text-sm font-semibold text-primary">
                      {source.document}
                    </h3>

                    <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">

                      {source.article && (
                        <span>{source.article}</span>
                      )}

                      {source.page !== undefined && (
                        <span>
                          Page {source.page}
                        </span>
                      )}

                      {source.corpus && (
                        <span>
                          {source.corpus.toUpperCase()}
                        </span>
                      )}

                    </div>

                  </div>

                </div>

                <p className="line-clamp-3 text-sm leading-relaxed text-muted">
                  {source.excerpt}
                </p>

                <div className="mt-3 border-t border-line pt-3 text-xs text-muted">

                  Discussion : {source.conversationTitle}

                </div>

              </button>

            ))}

          </div>

        )}

      </div>

    </div>
  )
}