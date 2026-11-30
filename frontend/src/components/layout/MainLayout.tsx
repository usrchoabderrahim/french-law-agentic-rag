import { useState, useEffect } from 'react'
import type { ReactNode } from 'react'

import {
  Menu,
  BookOpen,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react'

interface MainLayoutProps {
  sidebar: ReactNode
  chat: ReactNode
  sources: ReactNode
}

export default function MainLayout({
  sidebar,
  chat,
  sources,
}: MainLayoutProps) {

  // Desktop panel visibility
  const [sidebarVisible, setSidebarVisible] =
    useState(true)

  const [sourcesVisible, setSourcesVisible] =
    useState(true)

  // Mobile panel visibility
  const [openPanel, setOpenPanel] =
    useState<'sidebar' | 'sources' | null>(null)

  // Close mobile panels using Escape
  useEffect(() => {

    const handleKeyDown = (event: KeyboardEvent) => {

      if (event.key === 'Escape') {
        setOpenPanel(null)
      }

    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener(
        'keydown',
        handleKeyDown
      )
    }

  }, [])

  // Close mobile panels when switching screen sizes
  useEffect(() => {

    const handleResize = () => {
      setOpenPanel(null)
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener(
        'resize',
        handleResize
      )
    }

  }, [])

  return (
    <div className="flex h-dvh min-h-0 w-full overflow-hidden bg-workspace text-primary">

      {/* Mobile overlay */}
      {openPanel && (

        <button
          type="button"
          aria-label="Fermer le panneau"
          onClick={() => setOpenPanel(null)}
          className={`fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] ${
            openPanel === 'sidebar'
              ? 'md:hidden'
              : 'xl:hidden'
          }`}
        />

      )}

      {/* ========================================
          LEFT SIDEBAR
          ======================================== */}

      <aside
        id="main-sidebar"
        className={`
          fixed inset-y-0 left-0 z-50
          flex h-full min-h-0 w-[250px]
          max-w-[85vw] shrink-0 flex-col
          overflow-hidden border-r border-line
          bg-sidebar
          transition-[width,transform]
          duration-200 ease-in-out
          md:static md:z-auto md:max-w-none
          md:translate-x-0

          ${
            openPanel === 'sidebar'
              ? 'visible translate-x-0'
              : 'invisible -translate-x-full'
          }

          ${
            sidebarVisible
              ? 'md:visible md:w-[250px]'
              : 'md:invisible md:w-0 md:border-r-0'
          }
        `}
      >

        {/* Fixed-width sidebar content */}
        <div className="relative flex h-full min-h-0 w-[250px] max-w-[85vw] flex-col md:max-w-none">

          {/* Mobile close button */}
          <button
            type="button"
            onClick={() => setOpenPanel(null)}
            aria-label="Fermer le menu"
            title="Fermer le menu"
            className="absolute right-2 top-2 z-10 cursor-pointer rounded-lg p-1.5 text-muted transition hover:bg-hover hover:text-primary md:hidden"
          >

            <X size={18} />

          </button>

          {sidebar}

        </div>

      </aside>

      {/* ========================================
          CENTRAL WORKSPACE
          ======================================== */}

      <main className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-workspace">

        {/* Navigation toolbar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-workspace px-3 py-1.5 sm:px-4">

          {/* Left panel controls */}
          <div className="flex items-center gap-2">

            {/* Mobile sidebar button */}
            <button
              type="button"
              onClick={() => setOpenPanel('sidebar')}
              aria-label="Ouvrir le menu"
              aria-controls="main-sidebar"
              aria-expanded={openPanel === 'sidebar'}
              title="Ouvrir le menu"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-hover hover:text-primary md:hidden"
            >

              <Menu
                size={19}
                strokeWidth={1.7}
              />

            </button>

            {/* Desktop sidebar toggle */}
            <button
              type="button"
              onClick={() =>
                setSidebarVisible((previous) => !previous)
              }
              aria-controls="main-sidebar"
              aria-expanded={sidebarVisible}
              aria-label={
                sidebarVisible
                  ? 'Masquer le menu'
                  : 'Afficher le menu'
              }
              title={
                sidebarVisible
                  ? 'Masquer le menu'
                  : 'Afficher le menu'
              }
              className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-hover hover:text-primary focus-visible:outline-2 focus-visible:outline-primary md:flex"
            >

              {sidebarVisible ? (

                <PanelLeftClose
                  size={19}
                  strokeWidth={1.7}
                />

              ) : (

                <PanelLeftOpen
                  size={19}
                  strokeWidth={1.7}
                />

              )}

            </button>

            <span className="hidden text-[11px] font-medium text-muted sm:inline">

              Juris AI

            </span>

          </div>

          {/* Right panel controls */}
          <div className="flex items-center gap-2">

            {/* Mobile and tablet sources button */}
            <button
              type="button"
              onClick={() => setOpenPanel('sources')}
              aria-label="Afficher les sources"
              aria-controls="legal-sources-panel"
              aria-expanded={openPanel === 'sources'}
              title="Afficher les sources"
              className="flex h-8 cursor-pointer items-center justify-center gap-2 rounded-lg px-2 text-muted transition hover:bg-hover hover:text-primary xl:hidden"
            >

              <BookOpen
                size={17}
                strokeWidth={1.7}
              />

              <span className="text-xs">
                Sources
              </span>

            </button>

            {/* Desktop sources toggle */}
            <button
              type="button"
              onClick={() =>
                setSourcesVisible((previous) => !previous)
              }
              aria-controls="legal-sources-panel"
              aria-expanded={sourcesVisible}
              aria-label={
                sourcesVisible
                  ? 'Masquer les sources'
                  : 'Afficher les sources'
              }
              title={
                sourcesVisible
                  ? 'Masquer les sources'
                  : 'Afficher les sources'
              }
              className="hidden h-8 cursor-pointer items-center justify-center gap-2 rounded-lg px-2 text-muted transition hover:bg-hover hover:text-primary focus-visible:outline-2 focus-visible:outline-primary xl:flex"
            >

              {sourcesVisible ? (

                <PanelRightClose
                  size={19}
                  strokeWidth={1.7}
                />

              ) : (

                <PanelRightOpen
                  size={19}
                  strokeWidth={1.7}
                />

              )}

              <span className="text-xs">
                Sources
              </span>

            </button>

          </div>

        </div>

        {/* Application workspace */}
        {chat}

      </main>

      {/* ========================================
          RIGHT LEGAL SOURCES PANEL
          ======================================== */}

      <aside
        id="legal-sources-panel"
        className={`
          fixed inset-y-0 right-0 z-50
          flex h-full min-h-0 w-[320px]
          max-w-full shrink-0 flex-col
          overflow-hidden border-l border-line
          bg-sidebar
          transition-[width,transform]
          duration-200 ease-in-out
          xl:static xl:z-auto xl:max-w-none
          xl:translate-x-0

          ${
            openPanel === 'sources'
              ? 'visible translate-x-0'
              : 'invisible translate-x-full'
          }

          ${
            sourcesVisible
              ? 'xl:visible xl:w-[320px]'
              : 'xl:invisible xl:w-0 xl:border-l-0'
          }
        `}
      >

        {/* Fixed-width source content */}
        <div className="relative flex h-full min-h-0 w-[320px] max-w-[100vw] flex-col xl:max-w-none">

          {/* Mobile close sources button */}
          <button
            type="button"
            onClick={() => setOpenPanel(null)}
            aria-label="Fermer les sources"
            title="Fermer les sources"
            className="absolute right-2 top-2 z-10 cursor-pointer rounded-lg p-1.5 text-muted transition hover:bg-hover hover:text-primary xl:hidden"
          >

            <X size={17} />

          </button>

          {sources}

        </div>

      </aside>

    </div>
  )
}