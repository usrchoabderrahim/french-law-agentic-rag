import type { Conversation } from '../types/chat'

// Format dates for French users
function formatDate(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleString('fr-FR')
}

// Generate a safe filename
function createFilename(title: string): string {
  const filename = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 80)

  return `juris-ai-${filename || 'discussion'}.md`
}

// Convert a conversation to Markdown
export function conversationToMarkdown(
  conversation: Conversation
): string {
  const lines: string[] = []

  lines.push('# Juris AI')
  lines.push('')
  lines.push('## ' + conversation.title)
  lines.push('')
  lines.push(
    `**Créée le :** ${formatDate(conversation.createdAt)}`
  )
  lines.push(
    `**Dernière modification :** ${formatDate(conversation.updatedAt)}`
  )
  lines.push(
    `**Exportée le :** ${formatDate(new Date().toISOString())}`
  )

  lines.push('')
  lines.push(
    '> Les réponses générées par Juris AI ne remplacent pas un avis juridique professionnel. Les réponses simulées et leurs références ne constituent pas des sources juridiques vérifiées.'
  )
  lines.push('')
  lines.push('---')
  lines.push('')

  // Export all conversation messages
  conversation.messages.forEach((message) => {
    lines.push(
      message.role === 'user'
        ? '## Utilisateur'
        : '## Juris AI'
    )

    lines.push('')
    lines.push(message.content)
    lines.push('')

    if (message.role === 'assistant') {
      // Response status
      if (message.status) {
        lines.push(
          `**Statut :** ${message.status}`
        )
      }

      // Verification
      if (typeof message.verified === 'boolean') {
        lines.push(
          `**Vérification :** ${
            message.verified
              ? 'Réponse vérifiée'
              : 'Réponse non vérifiée'
          }`
        )
      }

      if (message.insufficientEvidence) {
        lines.push(
          '**Attention :** Preuves insuffisantes'
        )
      }

      // Confidence score
      if (
        typeof message.confidence === 'number' &&
        Number.isFinite(message.confidence) &&
        message.confidence >= 0 &&
        message.confidence <= 1
      ) {
        lines.push(
          `**Score de confiance :** ${
            Math.round(message.confidence * 100)
          } %`
        )
      }

      // Processing time
      if (
        typeof message.latencyMs === 'number' &&
        Number.isFinite(message.latencyMs) &&
        message.latencyMs >= 0
      ) {
        lines.push(
          `**Temps de traitement :** ${
            (message.latencyMs / 1000).toFixed(2)
          } s`
        )
      }

      // User feedback
      if (message.feedback) {
        lines.push(
          `**Évaluation :** ${
            message.feedback === 'positive'
              ? 'Réponse utile'
              : 'Réponse peu utile'
          }`
        )
      }

      // Legal references
      if (message.sources?.length) {
        lines.push('')
        lines.push('### Références juridiques')
        lines.push('')

        message.sources.forEach((sourceId) => {
          const source = conversation.sources.find(
            (item) => item.id === sourceId
          )

          if (!source) {
            lines.push(
              `- Source [${sourceId}] : référence indisponible`
            )
            return
          }

          lines.push(
            `#### Source [${source.id}] — ${source.document}`
          )

          if (source.article) {
            lines.push(
              `- Article : ${source.article}`
            )
          }

          if (source.page != null) {
            lines.push(
              `- Page : ${source.page}`
            )
          }

          if (source.corpus) {
            lines.push(
              `- Corpus : ${source.corpus}`
            )
          }

          if (source.url) {
            lines.push(
              `- URL : ${source.url}`
            )
          }

          if (source.excerpt) {
            lines.push('')
            lines.push('**Extrait :**')
            lines.push('')
            lines.push(source.excerpt)
          }

          lines.push('')
        })
      }
    }

    lines.push('')
    lines.push('---')
    lines.push('')
  })

  lines.push(
    '*Document exporté depuis Juris AI — Agentic RAG.*'
  )

  return lines.join('\n')
}

// Download the conversation as a Markdown file
export function exportConversation(
  conversation: Conversation
): void {
  const markdown = conversationToMarkdown(
    conversation
  )

  const blob = new Blob(
    [markdown],
    {
      type: 'text/markdown;charset=utf-8',
    }
  )

  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')

  link.href = url
  link.download = createFilename(conversation.title)

  document.body.appendChild(link)

  try {
    link.click()
  } finally {
    link.remove()

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }
}