import {
  CheckCircle,
  AlertTriangle,
  FileSearch,
  ShieldX,
} from 'lucide-react'

import type { AgentStatus } from '../../types/agent'

interface ResponseStatusProps {
  status: AgentStatus
  verified?: boolean
  degraded?: boolean
}

const statusConfig = {
  reponse: {
    icon: CheckCircle,
    title: 'Réponse disponible',
    description:
      'Consultez les informations et les sources disponibles.',
    style:
      'border-line bg-sidebar text-primary',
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
    title: 'Information introuvable',
    description: '',
    style:
      'border-line bg-sidebar text-muted',
  },

  refus: {
    icon: ShieldX,
    title: 'Question non traitée',
    description: '',
    style:
      'border-line bg-sidebar text-muted',
  },
}

export default function ResponseStatus({
  status,
  verified = false,
  degraded = false,
}: ResponseStatusProps) {

  const config = degraded
    ? {
        icon: AlertTriangle,
        title: 'Service momentanément saturé',
        description:
          'Veuillez réessayer plus tard.',
        style:
          'border-red-200 bg-red-50 text-red-700',
      }
    : status === 'reponse' && verified
      ? {
          icon: CheckCircle,
          title: 'Réponse vérifiée',
          description:
            'Consultez les sources pour vérifier le contexte.',
          style:
            'border-emerald-200 bg-emerald-50 text-emerald-800',
        }
      : statusConfig[status]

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

        {config.description && (

          <p className="mt-1 text-xs leading-relaxed">

            {config.description}

          </p>

        )}

      </div>

    </div>
  )
}