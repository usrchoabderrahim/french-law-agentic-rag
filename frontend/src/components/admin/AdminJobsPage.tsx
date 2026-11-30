import { useState, useEffect } from 'react'

import {
  ArrowLeft,
  Activity,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  ChevronRight,
} from 'lucide-react'

import {
  getAdminJobs,
  USE_MOCK,
} from '../../lib/api'

import type { AdminJob } from '../../lib/api'
import type { JobState } from '../../lib/api-types'

interface AdminJobsPageProps {
  onBack: () => void
  onOpenTrace: (jobId: string) => void
}

const STATE_LABELS: Record<JobState, string> = {
  queued: 'En attente',
  running: 'En cours',
  done: 'Terminé',
  failed: 'Échec',
}

const STATE_COLORS: Record<JobState, string> = {
  queued: 'bg-hover text-muted',
  running: 'bg-amber-50 text-amber-700',
  done: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-red-50 text-red-700',
}

const STATUS_LABELS: Record<string, string> = {
  reponse: 'Réponse disponible',
  partielle: 'Réponse partielle',
  je_ne_sais_pas: 'Information introuvable',
  refus: 'Question non traitée',
}

export default function AdminJobsPage({
  onBack,
  onOpenTrace,
}: AdminJobsPageProps) {

  const [jobs, setJobs] = useState<AdminJob[]>([])

  const [filter, setFilter] =
    useState<JobState | 'all'>('all')

  const [revision, setRevision] = useState(0)

  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  useEffect(() => {

    let cancelled = false

    getAdminJobs(undefined, 50)
      .then((data) => {

        if (cancelled) return

        setJobs(data)
        setError(null)

      })
      .catch(() => {

        if (cancelled) return

        setJobs([])

        setError(
          'Impossible de charger les traitements. Vérifiez votre session administrateur.'
        )

      })
      .finally(() => {

        if (!cancelled) {
          setLoading(false)
        }

      })

    return () => {
      cancelled = true
    }

  }, [revision])

  const refreshJobs = () => {

    setLoading(true)
    setError(null)
    setRevision((previous) => previous + 1)

  }

  const visibleJobs =
    filter === 'all'
      ? jobs
      : jobs.filter((job) => job.state === filter)

  const runningJobs = jobs.filter(
    (job) =>
      job.state === 'queued' ||
      job.state === 'running'
  ).length

  const completedJobs = jobs.filter(
    (job) => job.state === 'done'
  ).length

  const failedJobs = jobs.filter(
    (job) => job.state === 'failed'
  ).length

  return (
    <div className="h-dvh w-full overflow-y-auto bg-workspace text-primary">

      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8">

        {/* Navigation */}
        <button
          type="button"
          onClick={onBack}
          className="mb-6 flex cursor-pointer items-center gap-2 text-sm text-muted hover:text-primary"
        >

          <ArrowLeft size={17} />

          Retour à l'assistant

        </button>

        {/* Header */}
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">

          <div>

            <p className="mb-2 text-xs font-medium text-muted">
              Administration / Traitements
            </p>

            <h1 className="text-2xl font-semibold sm:text-3xl">
              Tableau de bord
            </h1>

            <p className="mt-2 text-sm text-muted">
              Suivi des traitements Agentic RAG
            </p>

            {USE_MOCK && (

              <p className="mt-2 text-xs text-amber-600">
                Mode démonstration — données simulées
              </p>

            )}

          </div>

          <button
            type="button"
            onClick={refreshJobs}
            disabled={loading}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-sidebar px-4 py-2.5 text-sm hover:bg-hover disabled:opacity-50"
          >

            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />

            Actualiser

          </button>

        </div>

        {/* Statistics */}
        <div className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-4">

          {[
            {
              label: 'Traitements récents',
              value: jobs.length,
              Icon: Activity,
            },
            {
              label: 'En cours / attente',
              value: runningJobs,
              Icon: Clock,
            },
            {
              label: 'Terminés',
              value: completedJobs,
              Icon: CheckCircle2,
            },
            {
              label: 'Échecs',
              value: failedJobs,
              Icon: AlertCircle,
            },
          ].map(({ label, value, Icon }) => (

            <div
              key={label}
              className="rounded-2xl border border-line bg-sidebar p-4"
            >

              <Icon
                size={19}
                className="mb-3 text-muted"
              />

              <p className="text-xs text-muted">
                {label}
              </p>

              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {value}
              </p>

            </div>

          ))}

        </div>

        {/* Job list */}
        <section className="overflow-hidden rounded-2xl border border-line bg-sidebar">

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">

            <div>

              <h2 className="text-sm font-semibold">
                Historique des traitements
              </h2>

              <p className="mt-1 text-xs text-muted">
                {visibleJobs.length} résultat(s) — 50 derniers traitements maximum
              </p>

            </div>

            <select
              value={filter}
              aria-label="Filtrer les traitements"
              onChange={(event) =>
                setFilter(
                  event.target.value as JobState | 'all'
                )
              }
              className="rounded-lg border border-line bg-workspace px-3 py-2 text-xs text-primary"
            >

              <option value="all">Tous les états</option>
              <option value="queued">En attente</option>
              <option value="running">En cours</option>
              <option value="done">Terminés</option>
              <option value="failed">Échecs</option>

            </select>

          </div>

          {loading ? (

            <div
              role="status"
              className="flex items-center justify-center gap-2 p-12 text-sm text-muted"
            >

              <LoaderCircle
                size={18}
                className="animate-spin"
              />

              Chargement des traitements...

            </div>

          ) : error ? (

            <div
              role="alert"
              className="p-8 text-center"
            >

              <AlertCircle
                size={24}
                className="mx-auto mb-3 text-red-600"
              />

              <p className="text-sm text-red-600">
                {error}
              </p>

              <button
                type="button"
                onClick={refreshJobs}
                className="mt-4 rounded-lg border border-line px-4 py-2 text-sm hover:bg-hover"
              >
                Réessayer
              </button>

            </div>

          ) : visibleJobs.length === 0 ? (

            <div className="p-12 text-center text-sm text-muted">

              Aucun traitement disponible.

            </div>

          ) : (

            <div className="overflow-x-auto">

              <table className="w-full min-w-[760px] text-left text-sm">

                <thead className="border-b border-line bg-workspace text-xs text-muted">

                  <tr>

                    <th className="px-4 py-3 font-medium">
                      Question
                    </th>

                    <th className="px-4 py-3 font-medium">
                      État
                    </th>

                    <th className="px-4 py-3 font-medium">
                      Résultat
                    </th>

                    <th className="px-4 py-3 font-medium">
                      Durée
                    </th>

                    <th className="px-4 py-3 font-medium">
                      Date
                    </th>

                    <th className="px-4 py-3 font-medium">
                      Action
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {visibleJobs.map((job) => (

                    <tr
                      key={job.job_id}
                      className="border-b border-line last:border-0 hover:bg-hover"
                    >

                      <td className="max-w-[320px] px-4 py-4">

                        <p className="line-clamp-2 text-xs font-medium">
                          {job.question}
                        </p>

                        <p className="mt-1 text-[10px] text-muted">
                          ID : {job.job_id.slice(0, 8)}
                        </p>

                      </td>

                      <td className="px-4 py-4">

                        <span
                          className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ${STATE_COLORS[job.state]}`}
                        >

                          {STATE_LABELS[job.state]}

                        </span>

                      </td>

                      <td className="px-4 py-4 text-xs text-muted">

                        {job.status
                          ? STATUS_LABELS[job.status] ?? job.status
                          : '—'}

                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-xs tabular-nums">

                        {job.latency_ms !== null
                          ? `${(job.latency_ms / 1000).toFixed(1)} s`
                          : '—'}

                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-xs text-muted">

                        {new Date(
                          job.created_at
                        ).toLocaleString('fr-FR')}

                      </td>

                      <td className="px-4 py-4">

                        <button
                          type="button"
                          onClick={() =>
                            onOpenTrace(job.job_id)
                          }
                          className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-workspace"
                        >

                          Voir la trace

                          <ChevronRight size={13} />

                        </button>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          )}

        </section>

      </div>

    </div>
  )
}