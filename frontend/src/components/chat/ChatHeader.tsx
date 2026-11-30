import {
  BrainCircuit,
  LayoutDashboard,
  LogIn,
  LogOut,
} from 'lucide-react'

interface ChatHeaderProps {
  title: string
  initializing: boolean
  connected: boolean
  isMock: boolean
  isAdmin: boolean
  isLoading: boolean
  onLogin: () => void
  onLogout: () => void
  onAdministration: () => void
}

export default function ChatHeader({
  title,
  initializing,
  connected,
  isMock,
  isAdmin,
  isLoading,
  onLogin,
  onLogout,
  onAdministration,
}: ChatHeaderProps) {

  const statusLabel =
    initializing
      ? 'Connexion...'
      : !connected
        ? 'Serveur indisponible'
        : isMock
          ? 'Mode démonstration'
          : 'API connectée'

  return (
    <header className="flex min-h-12 min-w-0 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line bg-workspace px-4 py-2">

      {/* Workspace identity */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">

        <h2 className="truncate font-serif text-base font-medium tracking-tight text-primary sm:text-lg">

          {title}

        </h2>

        {/* API connection status */}
        <div
          role="status"
          className="flex shrink-0 items-center gap-1.5"
        >

          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              initializing
                ? 'bg-amber-500'
                : !connected
                  ? 'bg-red-500'
                  : isMock
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
            }`}
          />

          <span className="text-[11px] text-muted">

            {statusLabel}

          </span>

        </div>

      </div>

      {/* Workspace controls */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">

        <div
          title="Workflow Agentic RAG"
          className="hidden items-center gap-1.5 text-muted xl:flex"
        >

          <BrainCircuit
            size={15}
            strokeWidth={1.7}
          />

          <span className="text-[11px]">

            Agentic RAG

          </span>

        </div>

        {isAdmin ? (

          <>

            {/* Administrator dashboard */}
            <button
              type="button"
              disabled={isLoading}
              onClick={onAdministration}
              title="Administration"
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
            >

              <LayoutDashboard size={14} />

              <span>

                Administration

              </span>

            </button>

            {/* Administrator logout */}
            <button
              type="button"
              disabled={isLoading}
              onClick={onLogout}
              title="Se déconnecter"
              aria-label="Se déconnecter"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
            >

              <LogOut size={16} />

            </button>

          </>

        ) : (

          <button
            type="button"
            disabled={isLoading}
            onClick={onLogin}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          >

            <LogIn size={14} />

            Connexion

          </button>

        )}

      </div>

    </header>
  )
}