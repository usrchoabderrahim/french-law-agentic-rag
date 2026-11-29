import { BrainCircuit } from 'lucide-react'

export default function ChatHeader() {
  return (
    <header className="flex min-h-[56px] shrink-0 items-center justify-between gap-3 border-b border-line bg-workspace px-4 py-2 sm:px-6">

      {/* Workspace title */}
      <div className="min-w-0">

        <h2 className="truncate font-serif text-lg font-medium tracking-tight text-primary sm:text-xl">
          Recherche juridique
        </h2>

      </div>

      {/* Agentic RAG label */}
      <div className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-sidebar px-3 py-1.5">

        <BrainCircuit
          size={15}
          className="text-muted"
        />

        <span className="text-xs font-medium text-primary">
          Agentic RAG
        </span>

      </div>

    </header>
  )
}