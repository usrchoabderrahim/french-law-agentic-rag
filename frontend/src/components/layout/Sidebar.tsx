import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import {
  Scale,
  Plus,
  MessageSquare,
  MessagesSquare,
  Library,
  Settings,
  MoreHorizontal,
  Pencil,
  Trash2,
  Search,
  X,
  SearchX,
  Download,
} from 'lucide-react'

import type { Conversation } from '../../types/chat'

export type WorkspaceView =
  | 'assistant'
  | 'sources'
  | 'settings'

interface SidebarProps {
  conversations?: Conversation[]
  activeConversationId?: string | null
  activeView?: WorkspaceView
  onViewChange?: (view: WorkspaceView) => void
  onNewConversation?: () => void
  onSelectConversation?: (id: string) => void
  onRenameConversation?: (
    id: string,
    title: string
  ) => void
  onDeleteConversation?: (id: string) => void
  onExportConversation?: (id: string) => void
}

interface FloatingMenu {
  conversationId: string
  top: number
  left: number
  openAbove: boolean
}

type HistoryGroup =
  | 'today'
  | 'yesterday'
  | 'last7Days'
  | 'last30Days'
  | 'older'

interface ConversationGroup {
  id: HistoryGroup
  label: string
  conversations: Conversation[]
}

// Normalize text for case-insensitive and accent-insensitive search
function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr')
    .trim()
}

// Get the last valid conversation activity date
function getConversationTimestamp(
  conversation: Conversation
): number {
  const updatedAt = new Date(
    conversation.updatedAt
  ).getTime()

  if (Number.isFinite(updatedAt)) {
    return updatedAt
  }

  const createdAt = new Date(
    conversation.createdAt
  ).getTime()

  return Number.isFinite(createdAt)
    ? createdAt
    : 0
}

// Compare calendar dates independently of daylight saving changes
function getCalendarDay(date: Date): number {
  return Math.floor(
    Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    ) / 86400000
  )
}

// Group conversations by their latest activity
function groupConversations(
  conversations: Conversation[],
  now: Date
): ConversationGroup[] {
  const groups: ConversationGroup[] = [
    {
      id: 'today',
      label: 'Aujourd’hui',
      conversations: [],
    },
    {
      id: 'yesterday',
      label: 'Hier',
      conversations: [],
    },
    {
      id: 'last7Days',
      label: '7 derniers jours',
      conversations: [],
    },
    {
      id: 'last30Days',
      label: '30 derniers jours',
      conversations: [],
    },
    {
      id: 'older',
      label: 'Plus ancien',
      conversations: [],
    },
  ]

  // Sort a copy without mutating the original state
  const sortedConversations = [...conversations].sort(
    (a, b) =>
      getConversationTimestamp(b) -
      getConversationTimestamp(a)
  )

  const currentDay = getCalendarDay(now)

  for (const conversation of sortedConversations) {
    const timestamp =
      getConversationTimestamp(conversation)

    const conversationDay = getCalendarDay(
      new Date(timestamp)
    )

    const daysAgo = Math.max(
      0,
      currentDay - conversationDay
    )

    let groupId: HistoryGroup

    if (daysAgo === 0) {
      groupId = 'today'
    } else if (daysAgo === 1) {
      groupId = 'yesterday'
    } else if (daysAgo < 7) {
      groupId = 'last7Days'
    } else if (daysAgo < 30) {
      groupId = 'last30Days'
    } else {
      groupId = 'older'
    }

    const group = groups.find(
      (item) => item.id === groupId
    )

    group?.conversations.push(conversation)
  }

  // Only display groups containing conversations
  return groups.filter(
    (group) => group.conversations.length > 0
  )
}

export default function Sidebar({
  conversations = [],
  activeConversationId = null,
  activeView = 'assistant',
  onViewChange,
  onNewConversation,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onExportConversation,
}: SidebarProps) {

  const [floatingMenu, setFloatingMenu] =
    useState<FloatingMenu | null>(null)

  const [renamingId, setRenamingId] =
    useState<string | null>(null)

  const [newTitle, setNewTitle] = useState('')

  const [deletingId, setDeletingId] =
    useState<string | null>(null)

  // Conversation search
  const [searchQuery, setSearchQuery] = useState('')

  // Current date for chronological history
  const [currentDate, setCurrentDate] =
    useState(() => new Date())

  const menuRef = useRef<HTMLDivElement>(null)

  const triggerRef = useRef<HTMLButtonElement>(null)

  // Keep date groups updated when the day changes
  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentDate(new Date())
    }, 60000)

    return () => {
      window.clearInterval(interval)
    }
  }, [])

  const normalizedQuery =
    normalizeSearchText(searchQuery)

  // Filter conversations by title and message content
  const filteredConversations = conversations.filter(
    (conversation) => {
      if (!normalizedQuery) return true

      const titleMatches = normalizeSearchText(
        conversation.title
      ).includes(normalizedQuery)

      const messageMatches = conversation.messages.some(
        (message) =>
          normalizeSearchText(message.content).includes(
            normalizedQuery
          )
      )

      return titleMatches || messageMatches
    }
  )

  // Organize filtered conversations by date
  const conversationGroups = groupConversations(
    filteredConversations,
    currentDate
  )

  const navigationClass = (view: WorkspaceView) =>
    `flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
      activeView === view
        ? 'bg-hover font-medium text-primary'
        : 'text-muted hover:bg-hover hover:text-primary'
    }`

  // Close floating menu
  const closeMenu = () => {
    setFloatingMenu(null)
  }

  // Clear conversation search
  const clearSearch = () => {
    setSearchQuery('')
    closeMenu()
  }

  // Automatically close the menu when necessary
  useEffect(() => {
    if (!floatingMenu) return

    const handleOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node

      if (
        !menuRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        setFloatingMenu(null)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFloatingMenu(null)
        triggerRef.current?.focus()
      }
    }

    const handleLayoutChange = () => {
      setFloatingMenu(null)
    }

    document.addEventListener(
      'pointerdown',
      handleOutsideClick
    )

    document.addEventListener(
      'keydown',
      handleKeyDown
    )

    window.addEventListener(
      'resize',
      handleLayoutChange
    )

    window.addEventListener(
      'scroll',
      handleLayoutChange,
      true
    )

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleOutsideClick
      )

      document.removeEventListener(
        'keydown',
        handleKeyDown
      )

      window.removeEventListener(
        'resize',
        handleLayoutChange
      )

      window.removeEventListener(
        'scroll',
        handleLayoutChange,
        true
      )
    }
  }, [floatingMenu])

  // Open the floating conversation menu
  const handleOpenMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    conversationId: string
  ) => {
    if (
      floatingMenu?.conversationId === conversationId
    ) {
      closeMenu()
      return
    }

    triggerRef.current = event.currentTarget

    const rect =
      event.currentTarget.getBoundingClientRect()

    const menuWidth = 180
    const menuHeight = 140
    const gap = 6

    const spaceBelow =
      window.innerHeight - rect.bottom

    const spaceAbove = rect.top

    const openAbove =
      spaceBelow < menuHeight + gap &&
      spaceAbove > spaceBelow

    const top = openAbove
      ? Math.max(
          gap,
          rect.top - menuHeight - gap
        )
      : Math.max(
          gap,
          Math.min(
            rect.bottom + gap,
            window.innerHeight - menuHeight - gap
          )
        )

    const left = Math.max(
      gap,
      Math.min(
        rect.right - menuWidth,
        window.innerWidth - menuWidth - gap
      )
    )

    setFloatingMenu({
      conversationId,
      top,
      left,
      openAbove,
    })
  }

  // Rename conversation
  const handleRename = () => {
    const title = newTitle.trim()

    if (
      !renamingId ||
      !title ||
      !onRenameConversation
    ) return

    onRenameConversation(renamingId, title)

    setRenamingId(null)
    setNewTitle('')
  }

  // Delete conversation
  const handleDelete = () => {
    if (!deletingId || !onDeleteConversation) return

    onDeleteConversation(deletingId)
    setDeletingId(null)
  }

  // Export conversation
  const handleExport = (conversationId: string) => {
    if (!onExportConversation) return

    closeMenu()

    onExportConversation(conversationId)
  }

  const menuConversation = conversations.find(
    (conversation) =>
      conversation.id === floatingMenu?.conversationId
  )

  const conversationToDelete = conversations.find(
    (conversation) =>
      conversation.id === deletingId
  )

  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar px-3 py-5 text-primary">

      {/* Branding */}
      <div className="mb-6 flex shrink-0 items-center gap-3 px-2">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">

          <Scale
            size={23}
            strokeWidth={1.7}
          />

        </div>

        <div className="min-w-0">

          <h1 className="font-serif text-2xl font-medium tracking-tight text-primary">
            Juris AI
          </h1>

          <p className="text-[11px] text-muted">
            Intelligence juridique
          </p>

        </div>

      </div>

      {/* New conversation */}
      <button
        type="button"
        onClick={() => {
          clearSearch()
          onViewChange?.('assistant')
          onNewConversation?.()
        }}
        disabled={!onNewConversation}
        className="flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-3 py-3 text-sm font-medium text-accent-foreground transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
      >

        <Plus size={18} />

        Nouvelle discussion

      </button>

      {/* Main navigation */}
      <nav
        aria-label="Navigation principale"
        className="mt-4 shrink-0 space-y-1"
      >

        <button
          type="button"
          onClick={() => {
            closeMenu()
            onViewChange?.('assistant')
          }}
          aria-current={
            activeView === 'assistant'
              ? 'page'
              : undefined
          }
          disabled={!onViewChange}
          className={navigationClass('assistant')}
        >

          <MessagesSquare size={18} />

          Assistant

        </button>

        <button
          type="button"
          onClick={() => {
            closeMenu()
            onViewChange?.('sources')
          }}
          aria-current={
            activeView === 'sources'
              ? 'page'
              : undefined
          }
          disabled={!onViewChange}
          className={navigationClass('sources')}
        >

          <Library size={18} />

          Sources juridiques

        </button>

      </nav>

      <div className="my-4 shrink-0 border-t border-line" />

      {/* Conversation search */}
      <div className="mb-4 shrink-0">

        <div className="flex items-center gap-2 rounded-xl border border-line bg-workspace px-3 py-2.5 transition focus-within:border-muted">

          <Search
            size={16}
            className="shrink-0 text-muted"
          />

          <input
            type="text"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value)
              closeMenu()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                clearSearch()
              }
            }}
            placeholder="Rechercher..."
            aria-label="Rechercher une discussion"
            className="min-w-0 flex-1 bg-transparent text-xs text-primary outline-none placeholder:text-muted"
          />

          {searchQuery && (

            <button
              type="button"
              onClick={clearSearch}
              aria-label="Effacer la recherche"
              className="shrink-0 cursor-pointer rounded-md p-0.5 text-muted transition hover:bg-hover hover:text-primary"
            >

              <X size={14} />

            </button>

          )}

        </div>

        {normalizedQuery && (

          <p
            aria-live="polite"
            className="mt-2 px-1 text-[10px] text-muted"
          >

            {filteredConversations.length}{' '}
            discussion(s) trouvée(s)

          </p>

        )}

      </div>

      {/* History heading */}
      <div className="mb-3 flex shrink-0 items-center justify-between px-3">

        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">

          {normalizedQuery
            ? 'Résultats de recherche'
            : 'Historique'}

        </h2>

        {conversations.length > 0 && !normalizedQuery && (

          <span className="text-[10px] tabular-nums text-muted">

            {conversations.length}

          </span>

        )}

      </div>

      {/* Scrollable chronological conversation history */}
      <div className="min-h-0 flex-1 overflow-y-auto">

        {conversations.length === 0 ? (

          /* Empty conversation history */
          <div className="px-3 py-6 text-center">

            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-workspace">

              <MessageSquare
                size={21}
                strokeWidth={1.5}
                className="text-muted"
              />

            </div>

            <p className="text-xs font-medium text-primary">
              Aucune discussion
            </p>

            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Vos discussions apparaîtront ici.
            </p>

          </div>

        ) : filteredConversations.length === 0 ? (

          /* Empty search results */
          <div className="px-3 py-6 text-center">

            <SearchX
              size={26}
              strokeWidth={1.5}
              className="mx-auto mb-3 text-muted"
            />

            <p className="text-xs font-medium text-primary">
              Aucune discussion trouvée
            </p>

            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Essayez avec un autre mot-clé.
            </p>

            <button
              type="button"
              onClick={clearSearch}
              className="mt-3 cursor-pointer text-xs font-medium text-primary underline"
            >

              Effacer la recherche

            </button>

          </div>

        ) : (

          /* Grouped conversation history */
          <div className="space-y-5 pb-4">

            {conversationGroups.map((group) => (

              <section
                key={group.id}
                aria-labelledby={`history-group-${group.id}`}
              >

                {/* Date group heading */}
                <h3
                  id={`history-group-${group.id}`}
                  className="mb-2 px-3 text-[11px] font-medium text-muted"
                >

                  {group.label}

                </h3>

                {/* Conversations in this group */}
                <div className="space-y-0.5">

                  {group.conversations.map((conversation) => {

                    const isActive =
                      activeView === 'assistant' &&
                      activeConversationId === conversation.id

                    const isMenuOpen =
                      floatingMenu?.conversationId ===
                      conversation.id

                    return (

                      <div
                        key={conversation.id}
                        className={`group flex items-center rounded-lg transition ${
                          isActive || isMenuOpen
                            ? 'bg-active'
                            : 'hover:bg-hover'
                        }`}
                      >

                        {/* Open conversation */}
                        <button
                          type="button"
                          title={conversation.title}
                          onClick={() => {
                            closeMenu()
                            onViewChange?.('assistant')
                            onSelectConversation?.(
                              conversation.id
                            )
                          }}
                          aria-pressed={isActive}
                          className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left text-xs leading-relaxed ${
                            isActive
                              ? 'font-medium text-primary'
                              : 'text-primary'
                          }`}
                        >

                          <span className="truncate">

                            {conversation.title}

                          </span>

                        </button>

                        {/* Three-dot conversation menu */}
                        <button
                          type="button"
                          aria-label={`Options : ${conversation.title}`}
                          aria-expanded={isMenuOpen}
                          aria-controls={
                            isMenuOpen
                              ? 'conversation-options'
                              : undefined
                          }
                          onClick={(event) =>
                            handleOpenMenu(
                              event,
                              conversation.id
                            )
                          }
                          className={`mr-1 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted transition hover:bg-hover hover:text-primary ${
                            isActive || isMenuOpen
                              ? 'opacity-100'
                              : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100'
                          }`}
                        >

                          <MoreHorizontal size={16} />

                        </button>

                      </div>

                    )
                  })}

                </div>

              </section>

            ))}

          </div>

        )}

      </div>

      {/* Settings */}
      <div className="shrink-0 border-t border-line pt-3">

        <button
          type="button"
          onClick={() => {
            closeMenu()
            onViewChange?.('settings')
          }}
          aria-current={
            activeView === 'settings'
              ? 'page'
              : undefined
          }
          disabled={!onViewChange}
          className={navigationClass('settings')}
        >

          <Settings size={18} />

          Paramètres

        </button>

      </div>

      {/* Footer */}
      <div className="mt-3 flex shrink-0 items-center gap-3 border-t border-line px-2 pt-4">

        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-hover">

          <Scale
            size={18}
            className="text-primary"
          />

        </div>

        <div className="min-w-0">

          <p className="text-xs font-medium text-primary">
            Droit marocain
          </p>

          <p className="mt-1 text-[10px] text-muted">
            Agentic RAG · v1.0
          </p>

        </div>

      </div>

      {/* Floating conversation menu */}
      {floatingMenu && menuConversation &&
        createPortal(

          <div
            ref={menuRef}
            id="conversation-options"
            aria-label="Options de la discussion"
            role="group"
            style={{
              top: floatingMenu.top,
              left: floatingMenu.left,
              width: 180,
            }}
            className="fixed z-[100] space-y-1 rounded-xl border border-line bg-workspace p-1.5 shadow-xl"
          >

            {/* Rename conversation */}
            <button
              autoFocus
              type="button"
              disabled={!onRenameConversation}
              onClick={() => {
                setRenamingId(menuConversation.id)
                setNewTitle(menuConversation.title)
                closeMenu()
              }}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-primary transition hover:bg-hover disabled:opacity-50"
            >

              <Pencil size={15} />

              Renommer

            </button>

            {/* Export conversation */}
            <button
              type="button"
              disabled={!onExportConversation}
              onClick={() =>
                handleExport(menuConversation.id)
              }
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-primary transition hover:bg-hover disabled:opacity-50"
            >

              <Download size={15} />

              Exporter

            </button>

            <div className="mx-2 border-t border-line" />

            {/* Delete conversation */}
            <button
              type="button"
              disabled={!onDeleteConversation}
              onClick={() => {
                setDeletingId(menuConversation.id)
                closeMenu()
              }}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
            >

              <Trash2 size={15} />

              Supprimer

            </button>

          </div>,

          document.body
        )
      }

      {/* Rename dialog */}
      {renamingId !== null &&
        createPortal(

          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]">

            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="rename-title"
              className="w-full max-w-sm rounded-2xl border border-line bg-workspace p-6 shadow-xl"
            >

              <h2
                id="rename-title"
                className="font-serif text-xl text-primary"
              >

                Renommer la discussion

              </h2>

              <p className="mt-2 text-xs text-muted">
                Choisissez un nouveau titre
                pour cette discussion.
              </p>

              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  handleRename()
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setRenamingId(null)
                  }
                }}
              >

                <input
                  autoFocus
                  type="text"
                  aria-label="Nouveau titre"
                  value={newTitle}
                  maxLength={100}
                  onChange={(event) =>
                    setNewTitle(event.target.value)
                  }
                  className="mt-4 w-full rounded-lg border border-line bg-workspace px-3 py-3 text-sm text-primary outline-none focus:border-primary"
                />

                <div className="mt-5 flex justify-end gap-2">

                  <button
                    type="button"
                    onClick={() => setRenamingId(null)}
                    className="cursor-pointer rounded-lg border border-line px-4 py-2 text-xs text-primary transition hover:bg-hover"
                  >

                    Annuler

                  </button>

                  <button
                    type="submit"
                    disabled={!newTitle.trim()}
                    className="cursor-pointer rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-foreground transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >

                    Enregistrer

                  </button>

                </div>

              </form>

            </div>

          </div>,

          document.body
        )
      }

      {/* Delete confirmation dialog */}
      {deletingId !== null &&
        createPortal(

          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]">

            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-title"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setDeletingId(null)
                }
              }}
              className="w-full max-w-sm rounded-2xl border border-line bg-workspace p-6 shadow-xl"
            >

              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">

                <Trash2 size={21} />

              </div>

              <h2
                id="delete-title"
                className="font-serif text-xl text-primary"
              >

                Supprimer la discussion ?

              </h2>

              <p className="mt-3 break-words text-sm font-medium text-primary">

                {conversationToDelete?.title}

              </p>

              <p className="mt-3 text-sm leading-relaxed text-muted">

                Cette discussion et ses références
                associées seront supprimées de votre
                historique local. Cette action est
                irréversible dans l’application.

              </p>

              <div className="mt-6 flex justify-end gap-2">

                <button
                  autoFocus
                  type="button"
                  onClick={() => setDeletingId(null)}
                  className="cursor-pointer rounded-lg border border-line px-4 py-2.5 text-xs text-primary transition hover:bg-hover"
                >

                  Annuler

                </button>

                <button
                  type="button"
                  onClick={handleDelete}
                  className="cursor-pointer rounded-lg bg-red-600 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-red-700"
                >

                  Supprimer

                </button>

              </div>

            </div>

          </div>,

          document.body
        )
      }

    </div>
  )
}