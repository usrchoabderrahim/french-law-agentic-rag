import { useState, useEffect } from 'react'

import {
  ArrowLeft,
  Activity,
  Clock,
  Database,
  Cpu,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'

import {
  getAdminTrace,
  USE_MOCK,
} from '../../lib/api'

import type {
  AdminTrace,
  NodeName,
} from '../../lib/api-types'

interface AdminTracePageProps {
  jobId: string
  onBack: () => void
}

const NODE_LABELS: Record<NodeName, string> = {
  garde_entree: 'Vérification de la question',
  orchestrateur: 'Analyse et découpage',
  chercheur: 'Recherche documentaire',
  verificateur: 'Vérification des sources',
  generateur_final: 'Génération de la réponse',
  controle_citations: 'Contrôle des citations',
  repli: 'Réponse de repli',
  finalisation: 'Finalisation',
}

function displayValue(value: unknown): string {

  if (value === null || value === undefined) {
    return '—'
  }

  if (typeof value === 'object') {
    return JSON.stringify(value) ?? '—'
  }

  return String(value)
}

export default function AdminTracePage({
  jobId,
  onBack,
}: AdminTracePageProps) {

  const [trace, setTrace] =
    useState<AdminTrace | null>(null)

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState<string | null>(null)

  const [revision, setRevision] =
    useState(0)

  useEffect(() => {

    let cancelled = false

    getAdminTrace(jobId)
      .then((data) => {

        if (cancelled) return

        setTrace(data)
        setError(null)

      })
      .catch(() => {

        if (cancelled) return

        setTrace(null)

        setError(
          'Impossible de consulter cette trace. Vérifiez vos permissions.'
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

  }, [jobId, revision])

  const refreshTrace = () => {

    setLoading(true)
    setError(null)

    setRevision((previous) =>
      previous + 1
    )
  }

  return (
    <div className="h-dvh w-full overflow-y-auto bg-workspace text-primary">

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8">

        {/* Back */}
        <button
          type="button"
          onClick={onBack}
          className="mb-6 flex cursor-pointer items-center gap-2 text-sm text-muted hover:text-primary"
        >

          <ArrowLeft size={17} />

          Retour aux traitements

        </button>

        {/* Header */}
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">

          <div>

            <p className="mb-2 text-xs text-muted">
              Administration / Trace
            </p>

            <h1 className="text-2xl font-semibold sm:text-3xl">
              Trace d'exécution
            </h1>

            <p className="mt-2 break-all text-xs text-muted">
              Job : {jobId}
            </p>

            {USE_MOCK && (

              <p className="mt-2 text-xs text-amber-600">
                Mode démonstration — trace simulée
              </p>

            )}

          </div>

          <button
            type="button"
            onClick={refreshTrace}
            disabled={loading}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm hover:bg-hover disabled:opacity-50"
          >

            <RefreshCw
              size={15}
              className={loading ? 'animate-spin' : ''}
            />

            Actualiser

          </button>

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

            Chargement de la trace...

          </div>

        ) : error ? (

          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          >

            <div className="flex items-center gap-2">

              <AlertCircle size={17} />

              {error}

            </div>

            <button
              type="button"
              onClick={refreshTrace}
              className="mt-3 rounded-lg border border-red-200 px-3 py-2 text-xs"
            >

              Réessayer

            </button>

          </div>

        ) : trace ? (

          <>

            {/* Question details */}
            <section className="mb-6 rounded-2xl border border-line bg-sidebar p-5">

              <p className="mb-2 text-xs font-medium text-muted">
                Question analysée
              </p>

              <h2 className="break-words text-base font-semibold">
                {trace.question}
              </h2>

              <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">

                <div>

                  <p className="mb-1 text-muted">
                    Rôle
                  </p>

                  <p className="font-medium">
                    {trace.user_role === 'admin'
                      ? 'Administrateur'
                      : 'Visiteur'}
                  </p>

                </div>

                <div>

                  <p className="mb-1 text-muted">
                    Corpus
                  </p>

                  <p className="font-medium">

                    {trace.corpora.join(', ') || '—'}

                  </p>

                </div>

                <div>

                  <p className="mb-1 text-muted">
                    Cause de repli
                  </p>

                  <p className="break-words font-medium">

                    {trace.repli_cause ?? 'Aucune'}

                  </p>

                </div>

              </div>

            </section>

            {/* Metrics */}
            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">

              {[
                {
                  label: 'Appels LLM',
                  value: trace.llm_calls,
                  Icon: Cpu,
                },
                {
                  label: 'Tokens estimés',
                  value: trace.tokens,
                  Icon: Database,
                },
                {
                  label: 'Latence',
                  value: `${(
                    trace.latency_ms / 1000
                  ).toFixed(2)} s`,
                  Icon: Clock,
                },
                {
                  label: 'Événements',
                  value: trace.events.length,
                  Icon: Activity,
                },
              ].map(({ label, value, Icon }) => (

                <div
                  key={label}
                  className="rounded-2xl border border-line bg-sidebar p-4"
                >

                  <Icon
                    size={18}
                    className="mb-3 text-muted"
                  />

                  <p className="text-xs text-muted">
                    {label}
                  </p>

                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {value}
                  </p>

                </div>

              ))}

            </div>

            {/* Workflow timeline */}
            <section className="mb-6 rounded-2xl border border-line bg-sidebar p-5">

              <h2 className="mb-5 text-base font-semibold">
                Chronologie du workflow
              </h2>

              {trace.events.length === 0 ? (

                <p className="text-sm text-muted">
                  Aucun événement disponible.
                </p>

              ) : (

                <div className="space-y-4">

                  {trace.events.map((event, index) => {

                    const details = Object.entries(event)
                      .filter(([key]) =>
                        key !== 'node' && key !== 't'
                      )

                    return (

                      <div
                        key={`${event.node}-${index}`}
                        className="flex items-start gap-3"
                      >

                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-workspace text-xs font-medium">

                          {index + 1}

                        </div>

                        <div className="min-w-0 flex-1 rounded-xl border border-line bg-workspace p-3">

                          <div className="flex flex-wrap items-center justify-between gap-2">

                            <p className="text-sm font-medium">

                              {NODE_LABELS[event.node] ??
                                event.node}

                            </p>

                            <span className="text-xs tabular-nums text-muted">

                              {event.t.toFixed(2)} s

                            </span>

                          </div>

                          <p className="mt-1 text-[10px] text-muted">

                            {event.node}

                          </p>

                          {details.length > 0 && (

                            <details className="mt-3">

                              <summary className="cursor-pointer text-xs text-muted">

                                Détails techniques

                              </summary>

                              <dl className="mt-2 space-y-1.5">

                                {details.map(([key, value]) => (

                                  <div
                                    key={key}
                                    className="break-words text-xs"
                                  >

                                    <dt className="font-medium">

                                      {key}

                                    </dt>

                                    <dd className="text-muted">

                                      {displayValue(value)}

                                    </dd>

                                  </div>

                                ))}

                              </dl>

                            </details>

                          )}

                        </div>

                      </div>

                    )
                  })}

                </div>

              )}

            </section>

            {/* Sub-question analysis */}
            <section className="rounded-2xl border border-line bg-sidebar p-5">

              <h2 className="mb-5 text-base font-semibold">
                Analyse des sous-questions
              </h2>

              {Object.keys(trace.sub_results).length === 0 ? (

                <p className="text-sm text-muted">
                  Aucune sous-question disponible.
                </p>

              ) : (

                <div className="space-y-3">

                  {Object.entries(
                    trace.sub_results
                  ).map(([id, sub]) => (

                    <div
                      key={id}
                      className="rounded-xl border border-line bg-workspace p-4"
                    >

                      <div className="flex flex-wrap items-center justify-between gap-2">

                        <span className="text-xs font-medium text-muted">
                          {id.toUpperCase()}
                        </span>

                        <span className={`rounded-full px-2.5 py-1 text-xs ${
                          sub.status === 'valide'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}>

                          {sub.status}

                        </span>

                      </div>

                      <p className="mt-3 break-words text-sm font-medium">

                        {sub.text}

                      </p>

                      <p className="mt-2 text-xs text-muted">

                        Tentatives : {sub.attempts}

                      </p>

                      {sub.queries_tried?.length ? (

                        <div className="mt-4">

                          <p className="mb-2 text-xs font-medium">

                            Requêtes essayées

                          </p>

                          <ul className="list-inside list-disc space-y-1 break-words text-xs text-muted">

                            {sub.queries_tried.map(
                              (query, index) => (

                                <li key={index}>
                                  {query}
                                </li>

                              )
                            )}

                          </ul>

                        </div>

                      ) : null}

                      {sub.verdict && (

                        <div className="mt-4 border-t border-line pt-4">

                          <p className="mb-3 text-xs font-semibold">

                            Verdict de vérification

                          </p>

                          <div className="grid grid-cols-3 gap-2">

                            {[
                              {
                                label: 'Support',
                                value: sub.verdict.supported_ratio,
                              },
                              {
                                label: 'Pertinence',
                                value: sub.verdict.relevance,
                              },
                              {
                                label: 'Confiance',
                                value: sub.verdict.confidence,
                              },
                            ].map(({ label, value }) => (

                              <div
                                key={label}
                                className="rounded-lg bg-sidebar p-2 text-center"
                              >

                                <p className="text-[10px] text-muted">

                                  {label}

                                </p>

                                <p className="mt-1 text-sm font-semibold">

                                  {Math.round(value * 100)} %

                                </p>

                              </div>

                            ))}

                          </div>

                          <details className="mt-4">

                            <summary className="cursor-pointer text-xs font-medium">

                              Verdict complet

                            </summary>

                            <pre className="mt-3 whitespace-pre-wrap break-all rounded-lg bg-sidebar p-3 text-[11px] text-muted">

                              {JSON.stringify(
                                sub.verdict,
                                null,
                                2
                              )}

                            </pre>

                          </details>

                        </div>

                      )}

                    </div>

                  ))}

                </div>

              )}

            </section>

          </>

        ) : null}

      </div>

    </div>
  )
}