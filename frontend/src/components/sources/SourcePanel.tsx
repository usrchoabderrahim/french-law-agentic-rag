import {
  Library,
  FileSearch,
  FileText,
  ArrowLeft,
  ExternalLink,
  BookOpen,
  Info,
} from 'lucide-react'

import SourceCard from './SourceCard'
import type { LegalSource } from './SourceCard'

interface SourcePanelProps {
  sources: LegalSource[]
  selectedSource: LegalSource | null
  onSelectSource: (source: LegalSource) => void
  onCloseSource: () => void
}

export default function SourcePanel({
  sources,
  selectedSource,
  onSelectSource,
  onCloseSource,
}: SourcePanelProps) {

  // Only allow safe web document links
  const getSafeUrl = (url?: string) => {
    if (!url) return null

    try {
      const parsedUrl = new URL(url)

      if (
        parsedUrl.protocol === 'https:' ||
        parsedUrl.protocol === 'http:'
      ) {
        return parsedUrl.href
      }

      return null
    } catch {
      return null
    }
  }

  const documentUrl = getSafeUrl(selectedSource?.url)

  return (
    <section className="flex h-full min-h-0 flex-col bg-sidebar text-primary">

      {/* Panel header */}
      <header className="shrink-0 border-b border-line px-5 py-5">

        <div className="flex items-center gap-2.5">

          <Library
            size={20}
            strokeWidth={1.6}
            className="text-primary"
          />

          <h2 className="font-serif text-xl font-medium text-primary">
            Sources juridiques
          </h2>

        </div>

        <p className="mt-2 text-xs leading-relaxed text-muted">
          Documents associés à votre recherche juridique.
        </p>

      </header>

      {/* Selected source details */}
      {selectedSource ? (

        <div className="min-h-0 flex-1 overflow-y-auto p-5">

          <button
            type="button"
            onClick={onCloseSource}
            className="mb-5 flex cursor-pointer items-center gap-2 rounded-md py-1 text-xs font-medium text-muted transition hover:text-primary"
          >
            <ArrowLeft size={15} />
            Toutes les sources
          </button>

          {/* Document icon */}
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-xl border border-line bg-workspace">

            <FileText
              size={32}
              strokeWidth={1.4}
              className="text-primary"
            />

          </div>

          <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">
            Source {selectedSource.id}
          </p>

          <h3 className="break-words font-serif text-xl leading-relaxed text-primary">
            {selectedSource.document}
          </h3>

          {/* Document metadata */}
          <div className="mt-4 flex flex-wrap gap-2">

            {selectedSource.article && (
              <span className="rounded-md border border-line bg-workspace px-2.5 py-1.5 text-xs text-muted">
                {selectedSource.article}
              </span>
            )}

            {selectedSource.page !== undefined && (
              <span className="rounded-md border border-line bg-workspace px-2.5 py-1.5 text-xs text-muted">
                Page {selectedSource.page}
              </span>
            )}

          </div>

          <div className="my-5 border-t border-line" />

          {/* Retrieved passage */}
          <div className="mb-3 flex items-center gap-2">

            <BookOpen
              size={15}
              className="text-muted"
            />

            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Passage récupéré
            </h4>

          </div>

          <div className="rounded-xl border border-line bg-workspace p-4">

            <p className="whitespace-pre-wrap break-words text-sm leading-7 text-primary">
              {selectedSource.excerpt}
            </p>

          </div>

          {/* Original document link */}
          {documentUrl && (

            <a
              href={documentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-3 text-xs font-medium text-accent-foreground transition hover:bg-accent-hover"
            >

              <ExternalLink size={15} />

              Consulter le document original

            </a>

          )}

          {/* Source notice */}
          <div className="mt-5 flex items-start gap-2 rounded-lg bg-hover p-3">

            <Info
              size={15}
              className="mt-0.5 shrink-0 text-muted"
            />

            <p className="text-[11px] leading-relaxed text-muted">
              Consultez le document original pour vérifier
              le contexte complet du passage.
            </p>

          </div>

        </div>

      ) : (

        <div className="min-h-0 flex-1 overflow-y-auto p-4">

          {/* Empty state */}
          {sources.length === 0 ? (

            <div className="flex h-full flex-col items-center justify-center px-4 text-center">

              <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-line bg-workspace">

                <FileSearch
                  size={30}
                  strokeWidth={1.4}
                  className="text-muted"
                />

              </div>

              <h3 className="font-serif text-lg text-primary">
                Aucune source disponible
              </h3>

              <p className="mt-3 text-xs leading-relaxed text-muted">
                Les documents associés à vos recherches
                apparaîtront dans cet espace.
              </p>

            </div>

          ) : (

            <>
              {/* Source counter */}
              <div className="mb-4 flex items-center justify-between px-1">

                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Références documentaires
                </h3>

                <span className="rounded-md bg-hover px-2 py-1 text-[11px] font-medium text-primary">
                  {sources.length}
                </span>

              </div>

              {/* Source cards */}
              <div className="space-y-3">

                {sources.map((source) => (

                  <SourceCard
                    key={source.id}
                    source={source}
                    onClick={() => onSelectSource(source)}
                  />

                ))}

              </div>
            </>

          )}

        </div>

      )}

      {/* Panel footer */}
      <footer className="shrink-0 border-t border-line bg-sidebar px-4 py-4">

        <div className="flex items-center justify-center gap-2">

          <BookOpen
            size={13}
            className="text-muted"
          />

          <span className="text-[10px] text-muted">
            Traçabilité des sources juridiques
          </span>

        </div>

      </footer>

    </section>
  )
}