import { useEffect, useState } from 'react'

import {
  BrainCircuit,
  Search,
  ListFilter,
  ShieldCheck,
  FileText,
  Check,
  LoaderCircle,
  Circle,
} from 'lucide-react'

const stages = [
  {
    icon: BrainCircuit,
    title: 'Analyse de la question',
    description: 'Identification du contexte juridique',
  },
  {
    icon: Search,
    title: 'Recherche hybride',
    description: 'Recherche sémantique et lexicale (BM25)',
  },
  {
    icon: ListFilter,
    title: 'Reclassement des passages',
    description: 'Sélection des documents pertinents',
  },
  {
    icon: ShieldCheck,
    title: 'Vérification des preuves',
    description: 'Analyse des références juridiques',
  },
  {
    icon: FileText,
    title: 'Génération de la réponse',
    description: 'Construction de la réponse structurée',
  },
]

export default function AgenticProgress() {
  const [activeStage, setActiveStage] = useState(0)

  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveStage((previous) =>
        Math.min(previous + 1, stages.length - 1)
      )
    }, 400)

    return () => window.clearInterval(interval)
  }, [])

  return (
    <section
      role="status"
      aria-label="Simulation de la recherche juridique"
      className="rounded-xl border border-line bg-workspace p-5"
    >

      {/* Header */}
      <div className="mb-5 flex items-center gap-3">

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-white">

          <BrainCircuit
            size={23}
            strokeWidth={1.5}
          />

        </div>

        <div>

          <h3 className="font-serif text-lg font-medium text-primary">
            Recherche juridique en cours
          </h3>

          <p className="mt-1 text-[11px] text-muted">
            Agentic RAG · Mode démonstration
          </p>

        </div>

      </div>

      <div className="mb-5 border-t border-line" />

      {/* Processing stages */}
      <div className="space-y-4">

        {stages.map((stage, index) => {

          const Icon = stage.icon

          const isCompleted = index < activeStage
          const isActive = index === activeStage

          return (
            <div
              key={stage.title}
              className="flex items-center gap-3"
            >

              {/* Stage icon */}
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
                  isCompleted
                    ? 'bg-emerald-50 text-emerald-700'
                    : isActive
                      ? 'bg-primary text-white'
                      : 'bg-sidebar text-muted'
                }`}
              >

                {isCompleted ? (

                  <Check size={17} />

                ) : isActive ? (

                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />

                ) : (

                  <Icon
                    size={17}
                    strokeWidth={1.5}
                  />

                )}

              </div>

              {/* Stage information */}
              <div className="min-w-0 flex-1">

                <p
                  className={`text-xs font-medium ${
                    isCompleted || isActive
                      ? 'text-primary'
                      : 'text-muted'
                  }`}
                >
                  {stage.title}
                </p>

                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  {stage.description}
                </p>

              </div>

              {/* Stage status */}
              <div className="hidden shrink-0 sm:block">

                {isCompleted ? (

                  <span className="text-[10px] font-medium text-emerald-700">
                    Terminé
                  </span>

                ) : isActive ? (

                  <span className="text-[10px] font-medium text-primary">
                    En cours
                  </span>

                ) : (

                  <Circle
                    size={12}
                    className="text-muted"
                  />

                )}

              </div>

            </div>
          )
        })}

      </div>

      {/* Simulated progress bar */}
      <div className="mt-6 border-t border-line pt-4">

        <div className="h-1.5 overflow-hidden rounded-full bg-hover">

          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{
              width: `${((activeStage + 1) / (stages.length + 1)) * 100}%`,
            }}
          />

        </div>

        <p className="mt-3 text-[10px] leading-relaxed text-muted">
          Simulation du processus de recherche juridique.
          Les étapes réelles dépendront du moteur Agentic RAG.
        </p>

      </div>

    </section>
  )
}