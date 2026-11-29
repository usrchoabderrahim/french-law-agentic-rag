import {
  CheckCircle,
  AlertTriangle,
  FileSearch,
  ShieldX,
} from 'lucide-react'

import type { AgentStatus } from '../../types/agent'

interface ResponseStatusProps {
  status: AgentStatus
}

const statusConfig = {
  reponse: {
    icon: CheckCircle,
    title: 'Réponse disponible',
    description:
      'Le système a fourni une réponse. Consultez les sources disponibles.',
    style:
      'border-emerald-200 bg-emerald-50 text-emerald-800',
  },

  partielle: {
    icon: AlertTriangle,
    title: 'Réponse partielle',
    description:
      'Certains aspects de la question restent non confirmés.',
    style:
      'border-amber-200 bg-amber-50 text-amber-800',
  },

  je_ne_sais_pas: {
    icon: FileSearch,
    title: 'Réponse indisponible',
    description:
      'Le système ne peut pas fournir une réponse juridique fiable.',
    style:
      'border-line bg-sidebar text-muted',
  },

  refus: {
    icon: ShieldX,
    title: 'Requête refusée',
    description:
      'La requête ne peut pas être traitée.',
    style:
      'border-red-200 bg-red-50 text-red-800',
  },
}

export default function ResponseStatus({
  status,
}: ResponseStatusProps) {
  const config = statusConfig[status]
  const Icon = config.icon

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-lg border p-3 ${config.style}`}
    >
      <Icon
        size={18}
        className="mt-0.5 shrink-0"
      />

      <div>
        <p className="text-xs font-semibold">
          {config.title}
        </p>

        <p className="mt-1 text-xs leading-relaxed">
          {config.description}
        </p>
      </div>
    </div>
  )
}