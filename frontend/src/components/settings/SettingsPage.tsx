import { useState } from 'react'
import { createPortal } from 'react-dom'

import {
  Settings,
  Palette,
  Sun,
  Moon,
  Monitor,
  Check,
  SlidersHorizontal,
  ShieldCheck,
  Download,
  Trash2,
  Info,
  RotateCcw,
  Database,
  Scale,
} from 'lucide-react'

import {
  DEFAULT_SETTINGS,
} from '../../types/settings'

import type {
  AppSettings,
  ThemeMode,
} from '../../types/settings'

interface SettingsPageProps {
  settings: AppSettings
  conversationCount: number
  isLoading?: boolean
  onSettingsChange: (settings: AppSettings) => void
  onExportAll: () => void
  onClearHistory: () => void
}

const themeOptions = [
  {
    value: 'light' as ThemeMode,
    label: 'Clair',
    icon: Sun,
  },
  {
    value: 'dark' as ThemeMode,
    label: 'Sombre',
    icon: Moon,
  },
  {
    value: 'system' as ThemeMode,
    label: 'Système',
    icon: Monitor,
  },
]

interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

function Toggle({
  checked,
  onChange,
  label,
}: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
        checked
          ? 'bg-primary'
          : 'bg-line'
      }`}
    >
      <span
        className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
          checked
            ? 'translate-x-5'
            : 'translate-x-0'
        }`}
      />
    </button>
  )
}

export default function SettingsPage({
  settings,
  conversationCount,
  isLoading = false,
  onSettingsChange,
  onExportAll,
  onClearHistory,
}: SettingsPageProps) {
  const [showDeleteDialog, setShowDeleteDialog] =
    useState(false)

  // Update theme preference
  const handleThemeChange = (theme: ThemeMode) => {
    onSettingsChange({
      ...settings,
      theme,
    })
  }

  // Update display preferences
  const handleMetadataChange = (showMetadata: boolean) => {
    onSettingsChange({
      ...settings,
      showMetadata,
    })
  }

  const handleReferencesChange = (
    showReferences: boolean
  ) => {
    onSettingsChange({
      ...settings,
      showReferences,
    })
  }

  // Restore default settings
  const handleResetSettings = () => {
    onSettingsChange({
      ...DEFAULT_SETTINGS,
    })
  }

  // Delete local conversation history
  const handleClearHistory = () => {
    if (isLoading) return

    onClearHistory()
    setShowDeleteDialog(false)
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-workspace">

      <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8">

        {/* Page heading */}
        <div className="mb-8 flex items-start gap-4">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-sidebar">

            <Settings
              size={23}
              strokeWidth={1.6}
              className="text-primary"
            />

          </div>

          <div>

            <h1 className="font-serif text-3xl text-primary">
              Paramètres
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-muted">
              Personnalisez votre espace de recherche
              juridique et gérez vos préférences.
            </p>

          </div>

        </div>

        <div className="space-y-5">

          {/* Appearance */}
          <section className="rounded-xl border border-line bg-workspace p-5 sm:p-6">

            <div className="flex items-center gap-3">

              <Palette
                size={20}
                className="text-primary"
              />

              <h2 className="text-sm font-semibold text-primary">
                Apparence
              </h2>

            </div>

            <p className="mt-2 text-xs leading-relaxed text-muted">
              Choisissez le thème de votre interface.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">

              {themeOptions.map((option) => {
                const Icon = option.icon

                const isSelected =
                  settings.theme === option.value

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      handleThemeChange(option.value)
                    }
                    className={`relative flex cursor-pointer flex-col items-center gap-3 rounded-xl border px-2 py-5 transition ${
                      isSelected
                        ? 'border-primary bg-hover'
                        : 'border-line bg-sidebar hover:bg-hover'
                    }`}
                  >

                    {isSelected && (

                      <Check
                        size={13}
                        className="absolute right-2 top-2 text-primary"
                      />

                    )}

                    <Icon
                      size={25}
                      strokeWidth={1.5}
                      className="text-primary"
                    />

                    <span className="text-xs font-medium text-primary">
                      {option.label}
                    </span>

                  </button>
                )
              })}

            </div>

            <p className="mt-4 text-[11px] leading-relaxed text-muted">
              Le mode système suit les préférences
              d’apparence de votre appareil.
            </p>

          </section>

          {/* Display preferences */}
          <section className="rounded-xl border border-line bg-workspace p-5 sm:p-6">

            <div className="flex items-center gap-3">

              <SlidersHorizontal
                size={20}
                className="text-primary"
              />

              <h2 className="text-sm font-semibold text-primary">
                Préférences d’affichage
              </h2>

            </div>

            <div className="mt-5 divide-y divide-line">

              {/* Metadata preference */}
              <div className="flex items-center justify-between gap-4 pb-5">

                <div className="min-w-0">

                  <h3 className="text-sm font-medium text-primary">
                    Métadonnées des réponses
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Afficher le score de confiance et
                    le temps de traitement disponibles.
                  </p>

                </div>

                <Toggle
                  checked={settings.showMetadata}
                  onChange={handleMetadataChange}
                  label="Afficher les métadonnées"
                />

              </div>

              {/* References preference */}
              <div className="flex items-center justify-between gap-4 pt-5">

                <div className="min-w-0">

                  <h3 className="text-sm font-medium text-primary">
                    Références juridiques
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Afficher les références sous
                    les réponses de l’assistant.
                  </p>

                </div>

                <Toggle
                  checked={settings.showReferences}
                  onChange={handleReferencesChange}
                  label="Afficher les références"
                />

              </div>

            </div>

          </section>

          {/* Privacy and data management */}
          <section className="rounded-xl border border-line bg-workspace p-5 sm:p-6">

            <div className="flex items-center gap-3">

              <ShieldCheck
                size={20}
                className="text-primary"
              />

              <h2 className="text-sm font-semibold text-primary">
                Confidentialité et données
              </h2>

            </div>

            <p className="mt-2 text-xs leading-relaxed text-muted">
              Dans le mode démonstration, vos discussions
              et préférences sont enregistrées localement
              dans votre navigateur.
            </p>

            {/* Conversation count */}
            <div className="mt-5 flex items-center gap-3 rounded-lg border border-line bg-sidebar p-4">

              <Database
                size={20}
                className="shrink-0 text-muted"
              />

              <div className="flex-1">

                <p className="text-xs font-medium text-primary">
                  Discussions enregistrées
                </p>

                <p className="mt-1 text-[11px] text-muted">
                  Historique local
                </p>

              </div>

              <span className="text-xl font-medium tabular-nums text-primary">
                {conversationCount}
              </span>

            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Le stockage local n’est pas chiffré par
              l’application. Évitez de saisir des
              informations juridiques confidentielles.
            </p>

            {/* Export all conversations */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">

              <div>

                <h3 className="text-sm font-medium text-primary">
                  Exporter l’historique
                </h3>

                <p className="mt-1 text-xs text-muted">
                  Télécharger vos discussions enregistrées.
                </p>

              </div>

              <button
                type="button"
                disabled={
                  conversationCount === 0 || isLoading
                }
                onClick={onExportAll}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-sidebar px-4 py-2.5 text-xs font-medium text-primary transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
              >

                <Download size={15} />

                Exporter

              </button>

            </div>

            {/* Clear conversation history */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">

              <div>

                <h3 className="text-sm font-medium text-primary">
                  Supprimer l’historique
                </h3>

                <p className="mt-1 text-xs text-muted">
                  Effacer toutes les discussions locales.
                </p>

              </div>

              <button
                type="button"
                disabled={
                  conversationCount === 0 || isLoading
                }
                onClick={() => setShowDeleteDialog(true)}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >

                <Trash2 size={15} />

                Tout supprimer

              </button>

            </div>

          </section>

          {/* About application */}
          <section className="rounded-xl border border-line bg-workspace p-5 sm:p-6">

            <div className="flex items-center gap-3">

              <Info
                size={20}
                className="text-primary"
              />

              <h2 className="text-sm font-semibold text-primary">
                À propos
              </h2>

            </div>

            <div className="mt-5 flex items-center gap-3">

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-white">

                <Scale
                  size={25}
                  strokeWidth={1.6}
                />

              </div>

              <div>

                <h3 className="font-serif text-xl text-primary">
                  Juris AI
                </h3>

                <p className="mt-1 text-xs text-muted">
                  Version 1.0 · Agentic RAG
                </p>

              </div>

            </div>

            <p className="mt-4 text-xs leading-relaxed text-muted">
              Assistant intelligent de recherche juridique
              conçu pour faciliter l’accès aux informations
              et références du droit marocain.
            </p>

            <div className="mt-4 rounded-lg border border-line bg-sidebar p-3">

              <p className="text-[11px] font-medium text-primary">
                Mode démonstration
              </p>

              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Les réponses sont actuellement simulées.
                Elles ne constituent pas un avis juridique
                professionnel.
              </p>

            </div>

          </section>

          {/* Reset preferences */}
          <div className="flex justify-end pb-6">

            <button
              type="button"
              onClick={handleResetSettings}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted transition hover:bg-hover hover:text-primary"
            >

              <RotateCcw size={14} />

              Restaurer les paramètres par défaut

            </button>

          </div>

        </div>

      </div>

      {/* Clear history confirmation */}
      {showDeleteDialog &&
        createPortal(

          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]">

            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="clear-history-title"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setShowDeleteDialog(false)
                }
              }}
              className="w-full max-w-sm rounded-2xl border border-line bg-workspace p-6 shadow-xl"
            >

              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">

                <Trash2 size={21} />

              </div>

              <h2
                id="clear-history-title"
                className="font-serif text-xl text-primary"
              >
                Supprimer tout l’historique ?
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-muted">
                Toutes vos discussions, réponses,
                évaluations et références enregistrées
                localement seront supprimées.
              </p>

              <p className="mt-2 text-xs font-medium text-red-600">
                Cette action est irréversible dans
                l’application.
              </p>

              <div className="mt-6 flex justify-end gap-2">

                <button
                  autoFocus
                  type="button"
                  onClick={() => setShowDeleteDialog(false)}
                  className="cursor-pointer rounded-lg border border-line px-4 py-2.5 text-xs text-primary hover:bg-hover"
                >

                  Annuler

                </button>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleClearHistory}
                  className="cursor-pointer rounded-lg bg-red-600 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-red-700 disabled:opacity-40"
                >

                  Tout supprimer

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