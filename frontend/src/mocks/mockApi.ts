import type { LegalSource } from '../components/sources/SourceCard'

export interface MockResponse {
  answer: string
  sources: LegalSource[]
  verified: boolean
  insufficientEvidence: boolean
}

export async function askLegalQuestion(
  question: string
): Promise<MockResponse> {

  // Simulate API response time
  await new Promise((resolve) =>
    setTimeout(resolve, 2000)
  )

  // Explicit test scenario for insufficient evidence
  const insufficientEvidence = question
    .toLowerCase()
    .includes('test preuves insuffisantes')

  if (insufficientEvidence) {
    return {
      answer: `
**Mode démonstration — Réponse simulée**

### Impossible de fournir une réponse fiable

Les documents juridiques disponibles ne permettent
pas de répondre à cette question avec suffisamment
de preuves.

Veuillez reformuler votre question ou préciser
votre contexte juridique.

Cette situation est simulée pour tester
le mécanisme de gestion des preuves insuffisantes.
      `,
      sources: [],
      verified: false,
      insufficientEvidence: true,
    }
  }

  // Normal simulated response
  return {
    answer: `
**Mode démonstration — Réponse simulée**

### Analyse de votre question

Votre question est :

> ${question}

### Réponse

Le système Agentic RAG analysera votre question
et recherchera les passages pertinents dans
les documents juridiques marocains.

### Méthodologie prévue

1. Analyse de la question juridique.
2. Recherche hybride BM25 et embeddings.
3. Re-ranking des passages pertinents.
4. Génération de la réponse.
5. Vérification des références juridiques.

### Avertissement

Cette réponse est simulée pour tester
l'interface frontend. Elle ne constitue
pas une réponse juridique réelle.
    `,

    sources: [
      {
        id: 1,
        document: 'Document de démonstration 1',
        excerpt:
          'Exemple de passage destiné à tester le système de citations. Ceci ne constitue pas un texte juridique réel.',
      },
      {
        id: 2,
        document: 'Document de démonstration 2',
        excerpt:
          'Exemple de passage destiné à tester la consultation des sources et la traçabilité des réponses.',
      },
    ],

    verified: false,
    insufficientEvidence: false,
  }
}