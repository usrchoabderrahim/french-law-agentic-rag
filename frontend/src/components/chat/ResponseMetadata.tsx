import {
  ShieldCheck,
  Clock,
} from 'lucide-react'

interface ResponseMetadataProps {
  confidence?: number | null
  latencyMs?: number
}

export default function ResponseMetadata({
  confidence,
  latencyMs,
}: ResponseMetadataProps) {

  const hasConfidence =
    typeof confidence === 'number' &&
    Number.isFinite(confidence) &&
    confidence >= 0 &&
    confidence <= 1

  const hasLatency =
    typeof latencyMs === 'number' &&
    Number.isFinite(latencyMs) &&
    latencyMs >= 0

  if (!hasConfidence && !hasLatency) {
    return null
  }

  const confidencePercent =
    hasConfidence
      ? Math.round(confidence * 1000) / 10
      : null

  const confidenceLabel =
    hasConfidence
      ? confidence >= 0.8
        ? 'Élevée'
        : confidence >= 0.6
          ? 'Moyenne'
          : 'Faible'
      : null

  const confidenceColor =
    hasConfidence
      ? confidence >= 0.8
        ? 'bg-emerald-500'
        : confidence >= 0.6
          ? 'bg-amber-500'
          : 'bg-red-400'
      : ''

  const processingTime =
    hasLatency
      ? (latencyMs / 1000).toFixed(2)
      : null

  return (
    <div className="space-y-3 rounded-xl border border-line bg-sidebar p-4">

      {confidencePercent !== null && (

        <div>

          <div className="mb-3 flex items-center justify-between gap-3">

            <div className="flex items-center gap-2">

              <ShieldCheck
                size={16}
                className="text-muted"
              />

              <span className="text-xs font-medium text-primary">

                Confiance globale

              </span>

            </div>

            <span className="text-xs font-semibold text-primary">

              {confidencePercent} % — {confidenceLabel}

            </span>

          </div>

          <div
            role="progressbar"
            aria-label="Confiance globale"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={confidencePercent}
            aria-valuetext={`${confidencePercent} %, ${confidenceLabel}`}
            className="h-1.5 overflow-hidden rounded-full bg-active"
          >

            <div
              className={`h-full rounded-full transition-all duration-500 ${confidenceColor}`}
              style={{
                width: `${confidencePercent}%`,
              }}
            />

          </div>

          <p className="mt-2 text-[10px] leading-relaxed text-muted">

            Score d’évaluation des preuves documentaires.
            Il ne garantit pas l’exactitude juridique
            de la réponse.

          </p>

        </div>

      )}

      {hasConfidence && hasLatency && (

        <div className="border-t border-line" />

      )}

      {processingTime !== null && (

        <div className="flex items-center justify-between gap-3">

          <div className="flex items-center gap-2">

            <Clock
              size={15}
              className="text-muted"
            />

            <span className="text-xs text-muted">

              Temps de traitement

            </span>

          </div>

          <span className="text-xs font-medium text-primary">

            {processingTime} s

          </span>

        </div>

      )}

    </div>
  )
}