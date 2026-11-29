import {
  FileText,
  ArrowUpRight,
  ChevronRight,
  BookOpen,
} from 'lucide-react'

export interface LegalSource {
  id: number
  document: string
  article?: string
  page?: number
  excerpt: string
  url?: string

  // Additional retrieval metadata
  chunkId?: string
  pageEnd?: number
  documentType?: string
  corpus?: 'fstbm' | 'ocr'
  score?: number
}

interface SourceCardProps {
  source: LegalSource
  onClick?: () => void
  isSelected?: boolean
}

export default function SourceCard({
  source,
  onClick,
  isSelected = false,
}: SourceCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={isSelected}
      className={`group w-full rounded-xl border p-4 text-left transition-all duration-200 ${
        isSelected
          ? 'border-[#73766e] bg-sidebar'
          : 'border-line bg-workspace hover:border-[#a5a89f] hover:bg-sidebar'
      } ${
        onClick
          ? 'cursor-pointer'
          : 'cursor-default'
      }`}
    >

      {/* Document identity */}
      <div className="flex items-start gap-3">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-hover">

          <FileText
            size={21}
            strokeWidth={1.5}
            className="text-primary"
          />

        </div>

        <div className="min-w-0 flex-1">

          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
            Source {source.id}
          </p>

          <h3 className="break-words text-sm font-semibold leading-relaxed text-primary">
            {source.document}
          </h3>

        </div>

        <ArrowUpRight
          size={16}
          className="shrink-0 text-muted transition group-hover:text-primary"
        />

      </div>

      {/* Legal metadata */}
      {(source.article || source.page !== undefined) && (

        <div className="mt-3 flex flex-wrap gap-2">

          {source.article && (
            <span className="rounded-md border border-line bg-sidebar px-2 py-1 text-[10px] font-medium text-muted">
              {source.article}
            </span>
          )}

          {source.page !== undefined && (
            <span className="rounded-md border border-line bg-sidebar px-2 py-1 text-[10px] font-medium text-muted">
              Page {source.page}
            </span>
          )}

        </div>

      )}

      {/* Document excerpt */}
      <p className="mt-3 line-clamp-3 break-words text-xs leading-relaxed text-muted">
        {source.excerpt}
      </p>

      {/* Consult source */}
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">

        <div className="flex items-center gap-2">

          <BookOpen
            size={13}
            strokeWidth={1.6}
            className="text-muted"
          />

          <span className="text-[11px] font-medium text-primary">
            Consulter le passage
          </span>

        </div>

        <ChevronRight
          size={14}
          className="text-muted transition group-hover:translate-x-0.5"
        />

      </div>

    </button>
  )
}