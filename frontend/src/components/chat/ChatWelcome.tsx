import {
  Scale,
  BriefcaseBusiness,
  Users,
  FileText,
  Building2,
  ArrowUpRight,
  BookOpen,
} from 'lucide-react'

interface ChatWelcomeProps {
  onSelectQuestion: (question: string) => void
}

const suggestions = [
  {
    icon: BriefcaseBusiness,
    title: 'Droit du travail',
    description: 'Droits et obligations des salariés',
    question: 'Quels sont les droits d’un salarié au Maroc ?',
  },
  {
    icon: Users,
    title: 'Droit de la famille',
    description: 'Mariage, divorce et succession',
    question: 'Quelles sont les conditions du mariage au Maroc ?',
  },
  {
    icon: FileText,
    title: 'Contrats et obligations',
    description: 'Responsabilités et engagements',
    question: 'Quelles sont les conditions de validité d’un contrat au Maroc ?',
  },
  {
    icon: Building2,
    title: 'Droit commercial',
    description: 'Entreprises et sociétés',
    question: 'Comment créer une société au Maroc ?',
  },
]

export default function ChatWelcome({
  onSelectQuestion,
}: ChatWelcomeProps) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-workspace">

      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center-safe px-4 py-3 sm:px-6">

        {/* Welcome section */}
        <div className="mb-5 text-center">

          {/* Application logo */}
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">

            <Scale
              size={24}
              strokeWidth={1.6}
            />

          </div>

          {/* Main heading */}
          <h1 className="font-serif text-2xl font-medium leading-tight tracking-tight text-primary sm:text-3xl">

            Comment puis-je vous aider ?

          </h1>

          {/* Welcome description */}
          <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-muted sm:text-sm">

            Votre assistant intelligent en droit marocain.

          </p>

        </div>

        {/* Legal question suggestions */}
        <section aria-label="Suggestions de questions juridiques">

          <h2 className="mb-2 px-1 text-[10px] font-medium uppercase tracking-wider text-muted">

            Explorer le droit marocain

          </h2>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">

            {suggestions.map((suggestion) => {

              const Icon = suggestion.icon

              return (

                <button
                  key={suggestion.title}
                  type="button"
                  title={suggestion.question}
                  onClick={() =>
                    onSelectQuestion(suggestion.question)
                  }
                  className="group flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-line bg-workspace px-3 py-3 text-left transition-colors duration-200 hover:border-muted hover:bg-sidebar focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >

                  {/* Category icon */}
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sidebar transition-colors group-hover:bg-hover">

                    <Icon
                      size={18}
                      strokeWidth={1.7}
                      className="text-primary"
                    />

                  </div>

                  {/* Category information */}
                  <div className="min-w-0 flex-1">

                    <h3 className="text-xs font-semibold leading-relaxed text-primary sm:text-sm">

                      {suggestion.title}

                    </h3>

                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">

                      {suggestion.description}

                    </p>

                  </div>

                  {/* Open suggestion */}
                  <ArrowUpRight
                    size={14}
                    strokeWidth={1.7}
                    className="shrink-0 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                  />

                </button>

              )
            })}

          </div>

        </section>

        {/* Research information */}
        <div className="mt-4 hidden items-center justify-center gap-2 text-[11px] text-muted sm:flex">

          <BookOpen
            size={13}
            strokeWidth={1.6}
            className="shrink-0"
          />

          <span>
            Recherche juridique fondée sur les sources
          </span>

        </div>

      </div>

    </div>
  )
}