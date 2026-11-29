# Juris AI — Frontend

Interface web d'un assistant de recherche juridique basé
sur une architecture Agentic RAG.

Ce frontend permet aux utilisateurs d'interroger des corpus
documentaires, de consulter des réponses accompagnées de
références et de suivre le traitement de leurs questions.

## 1. Technologies utilisées

- React
- TypeScript
- Vite
- Tailwind CSS
- Lucide React
- React Markdown
- Oxlint
- API REST Django / Django REST Framework
- Authentification JWT

## 2. Fonctionnalités

### Espace utilisateur

- Interface conversationnelle de recherche juridique.
- Création et suppression des conversations.
- Historique des conversations.
- Sélection des corpus documentaires.
- Affichage des références et des extraits documentaires.
- Affichage du niveau de confiance des réponses.
- Suivi de la progression du workflow agentique.
- Gestion des réponses partielles.
- Gestion des preuves insuffisantes.
- Gestion des erreurs et des réponses dégradées.
- Export des conversations.
- Mode clair et mode sombre.
- Interface responsive.

### Espace administrateur

- Authentification sécurisée par JWT.
- Tableau de bord des traitements.
- Consultation des traces d'exécution.
- Consultation des étapes du workflow agentique.
- Affichage des informations relatives aux traitements.

## 3. Architecture du frontend

```text
frontend/
├── public/
├── src/
│   ├── components/
│   │   ├── admin/
│   │   ├── auth/
│   │   ├── chat/
│   │   ├── layout/
│   │   ├── settings/
│   │   └── sources/
│   ├── hooks/
│   ├── lib/
│   │   ├── api.ts
│   │   └── api-types.ts
│   ├── types/
│   ├── App.tsx
│   └── main.tsx
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

Les composants sont organisés par domaine fonctionnel.
La communication avec le backend est centralisée dans
le client API.

## 4. Prérequis

- Node.js compatible avec la version de Vite utilisée.
- npm.
- Git.
- Backend Django pour le fonctionnement connecté.

## 5. Installation

Cloner le dépôt :

```bash
git clone https://github.com/usrchoabderrahim/french-law-agentic-rag.git
```

Accéder au dossier frontend :

```bash
cd french-law-agentic-rag/frontend
```

Installer les dépendances :

```bash
npm install
```

## 6. Configuration

Créer un fichier `.env` dans le dossier `frontend/`
à partir du fichier `.env.example`.

### Mode connecté au backend

```env
VITE_API_URL=http://localhost:8000/api/v1
VITE_USE_MOCK=false
```

Le backend Django doit être démarré sur le port 8000.

La configuration CORS du backend doit autoriser
l'origine suivante :

```text
http://localhost:5173
```

### Mode démonstration frontend

Pour utiliser l'interface sans serveur Django :

```env
VITE_API_URL=http://localhost:8000/api/v1
VITE_USE_MOCK=true
```

Ce mode utilise des données simulées et est réservé
au développement.

Ne pas enregistrer de secrets dans les variables VITE,
car elles sont accessibles depuis le navigateur.

## 7. Démarrage

```bash
npm run dev
```

L'application est accessible à l'adresse :

```text
http://localhost:5173
```

## 8. Communication avec le backend

Le frontend communique avec une API REST Django
ayant pour préfixe :

```text
/api/v1
```

Les principales fonctionnalités intégrées sont :

| Fonctionnalité | Méthode HTTP |
|---|---|
| Initialisation du visiteur | POST |
| Authentification | POST |
| Renouvellement du jeton JWT | POST |
| Identification de l'utilisateur | GET |
| Consultation des corpus | GET |
| Création d'une conversation | POST |
| Consultation des conversations | GET |
| Suppression d'une conversation | DELETE |
| Soumission d'une question | POST |
| Consultation d'un traitement | GET |
| Consultation des traitements administrateur | GET |
| Consultation d'une trace d'exécution | GET |

### Cycle de traitement d'une question

1. L'utilisateur sélectionne les corpus documentaires.
2. L'utilisateur soumet une question.
3. Le frontend transmet la question au backend.
4. Le backend retourne un identifiant de traitement.
5. Le frontend interroge périodiquement l'API.
6. La progression du traitement est affichée.
7. La réponse finale et ses références sont récupérées.
8. Les résultats sont affichés dans la conversation.

Le polling est effectué toutes les deux secondes
pendant le traitement.

## 9. Workflow agentique

Le frontend affiche les étapes communiquées
par le backend :

1. Garde d'entrée.
2. Orchestrateur.
3. Chercheur.
4. Vérificateur.
5. Générateur final.
6. Contrôle des citations.
7. Repli.
8. Finalisation.

Le chemin d'exécution dépend de la question
et des décisions prises par le backend.

## 10. Corpus documentaires

Deux corpus sont disponibles par défaut :

- FST Béni Mellal.
- Bulletins officiels (OCR).

L'utilisateur peut sélectionner un ou plusieurs
corpus avant de soumettre sa question.

La liste des corpus est récupérée depuis l'API.

## 11. Routes principales

| Route | Description |
|---|---|
| `/` | Assistant juridique |
| `/c/:id` | Conversation |
| `/login` | Connexion administrateur |
| `/admin/jobs` | Tableau de bord administrateur |
| `/admin/traces/:id` | Trace d'exécution |

L'accès aux ressources administrateur est contrôlé
par le backend.

## 12. Vérification et compilation

Vérifier la qualité du code :

```bash
npm run lint
```

Générer la version de production :

```bash
npm run build
```

Prévisualiser la version compilée :

```bash
npm run preview
```

Les fichiers compilés sont générés dans le dossier
`dist/`.

## 13. État de validation

Les tests manuels réalisés portent principalement sur :

- La communication avec l'API Django.
- L'authentification administrateur.
- La soumission des questions.
- La récupération des réponses.
- L'affichage des références documentaires.
- L'affichage des niveaux de confiance.
- La gestion des réponses partielles.
- La gestion des preuves insuffisantes.
- L'adaptation de l'interface aux tailles d'écran.
- La compilation du frontend.
- La vérification du code avec le linter.

## 14. Limites actuelles

Les tests d'intégration ont été réalisés avec le
backend Django utilisant FakeAgenticRAG (RAG_FAKE=1).

La communication HTTP réelle avec Django a été testée,
mais les réponses générées pendant ces tests sont simulées.

La validation du moteur RAG réel, des embeddings,
de la recherche documentaire et du LLM nécessite
la configuration complète du backend.

L'indicateur de réponse vérifiée ne distingue pas encore
le moteur FakeAgenticRAG du moteur RAG réel lorsque
le frontend est connecté à Django.

Le renommage des conversations n'est pas pris en charge
par l'API actuelle.

Les évaluations des réponses sont conservées localement
dans l'état de l'interface et ne sont pas persistées
par le backend.

La validation exhaustive des endpoints, des permissions
et des scénarios d'expiration de session reste à compléter.

## 15. Avertissement

Juris AI est un outil d'aide à la recherche
d'information juridique.

Les réponses fournies ne remplacent pas un conseil
juridique professionnel.