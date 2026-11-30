<div align="center">

# ⚖️ Agentic RAG — Assistant juridique

### Composant francophone · Droit et réglementation marocains

![Langue](https://img.shields.io/badge/langue-fran%C3%A7ais-1F6FEB?style=for-the-badge)
![Backend](https://img.shields.io/badge/backend-Django%20%2B%20DRF-0A7E5A?style=for-the-badge)
![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20TypeScript-1F6FEB?style=for-the-badge)
![Approche](https://img.shields.io/badge/approche-Agentic%20RAG-6F42C1?style=for-the-badge)

</div>

Assistant de recherche qui répond en français à des questions sur des textes juridiques et
réglementaires marocains. Il cherche des passages dans un corpus, évalue s'ils soutiennent la
réponse, cite ses sources, et le dit quand il ne trouve pas.

> [!IMPORTANT]
> Le corpus concerne le **droit et la réglementation du Maroc rédigés en français**, pas le droit
> national français.

> [!CAUTION]
> C'est un **outil d'aide à la recherche d'information**. Il ne remplace **pas** un conseil
> juridique professionnel. Vérifiez toujours les sources citées.

## Sommaire

- [Architecture](#architecture)
- [Le workflow agentique](#le-workflow-agentique)
- [Recherche et corpus](#recherche-et-corpus)
- [Modèles de langage](#modèles-de-langage)
- [Démarrage rapide](#démarrage-rapide)
- [Tests](#tests)
- [Structure du dépôt](#structure-du-dépôt)
- [État du projet et limites](#état-du-projet-et-limites)
- [Relation avec le composant arabe](#relation-avec-le-composant-arabe)
- [Contribuer](#contribuer)

## Architecture

```mermaid
flowchart LR
    U([Utilisateur]) --> F["Frontend Juris AI<br/>React + TypeScript + Vite"]
    F -- "HTTP /api/v1" --> B["API Django + DRF"]
    B <--> DB[("SQLite<br/>ou PostgreSQL")]
    B -- "job : thread ou Celery" --> A["Workflow agentique<br/>src/agent"]
    A -- search_corpus --> R["Recherche<br/>src/retrieval"]
    R --> C[("Corpus<br/>data/embeddings")]
    A <--> L["LLM<br/>Ollama, OpenRouter ou heuristique"]
```

| Couche | Dossier | Rôle |
|---|---|---|
| Interface | [`frontend/`](frontend/) | Conversations, choix des corpus, réponses avec sources, progression du traitement, pages administrateur |
| API | [`backend/`](backend/) | Visiteurs, connexion JWT des administrateurs, conversations, exécution des questions, limite de débit |
| Agent | [`src/agent/`](src/agent/) | Graphe de 8 nœuds, de la question à la réponse contrôlée |
| Recherche | [`src/retrieval/`](src/retrieval/) | BM25, recherche vectorielle, fusion, filtrage par rôle |
| Ingestion | [`src/ingestion/`](src/ingestion/) | Extraction du texte (dont OCR) et découpage des documents |

### Parcours d'une question

1. Le frontend envoie la question et les corpus choisis à l'API.
2. L'API détermine le rôle (`reader` ou `admin`) côté serveur, crée un **job** et répond `202`.
3. Le job exécute l'agent (dans un thread en développement, ou dans un worker Celery avec Redis).
4. Le frontend interroge le job toutes les 2 secondes et affiche la progression.
5. La réponse arrive avec son statut, ses citations et son niveau de confiance. La trace
   détaillée n'est accessible qu'aux administrateurs.

| Statut de la réponse | Signification |
|---|---|
| `reponse` | Réponse complète, ou réponse directe (salutation, question sur le système) |
| `partielle` | Une partie des sous-questions n'a pas trouvé de source suffisante |
| `je_ne_sais_pas` | Aucune réponse ne peut être donnée à partir des sources |
| `refus` | Question refusée à l'entrée ou hors du périmètre |

## Le workflow agentique

```mermaid
flowchart TD
    S([question]) --> G[garde_entree]
    G -- ok --> O[orchestrateur]
    G -. refus .-> R[repli]
    O -. direct .-> F[finalisation]
    O -. refus .-> R
    O -- recherche --> C[chercheur]
    C <-.-> T[("search_corpus")]
    C --> V[verificateur]
    V -. "à réessayer ou sous-question suivante" .-> C
    V -. "au moins 1 valide" .-> GF[generateur_final]
    V -. "aucune valide" .-> R
    GF --> CC[controle_citations]
    CC -. "invalide, nouvel essai" .-> GF
    CC -. ok .-> F
    CC -. échec .-> R
    R --> F
    F --> E([réponse])
```

| # | Nœud | Type | Ce qu'il fait |
|---|---|---|---|
| 1 | `garde_entree` | code | Refuse un rôle absent ou inconnu, une question vide ou trop longue, une tentative d'injection de prompt |
| 2 | `orchestrateur` | LLM | Choisit la route (`direct`, `recherche`, `refus`) et découpe en 1 à 4 sous-questions |
| 3 | `chercheur` | LLM + outil | Formule les requêtes et appelle `search_corpus` |
| 4 | `verificateur` | LLM + code | Évalue si les passages soutiennent la sous-question ; le code prend la décision |
| 5 | `generateur_final` | LLM | Rédige la réponse à partir des sous-questions validées, avec des citations numérotées |
| 6 | `controle_citations` | code | Vérifie que chaque citation renvoie à un passage trouvé, avec ses champs, et que l'extrait figure dans la source |
| 7 | `repli` | code | Donne un message de repli unique ; la cause reste dans la trace |
| 8 | `finalisation` | code | Fixe le statut, calcule la confiance, ajoute l'avertissement |

Les nœuds « code » sont déterministes. Une citation n'exige un numéro de page que si le passage
source en a un (les pages web n'en ont pas).

**Principaux réglages** ([`src/agent/config.py`](src/agent/config.py)) :

| Réglage | Valeur |
|---|---|
| Tentatives de recherche par sous-question | 3 |
| Générations de la réponse | 2 (1 + 1 nouvel essai) |
| Passages retenus par recherche (`TOP_K`) | 5 |
| Seuils de validation | part soutenue ≥ 0,8 et pertinence ≥ 0,6 |
| Budget par question | 40 appels au LLM, 600 s |

Détails et règles de la spécification : [docs/AGENTIC_RAG.md](docs/AGENTIC_RAG.md).

## Recherche et corpus

L'agent dispose d'un seul outil, `search_corpus`. Le rôle de l'utilisateur est ajouté par le code
(le LLM ne peut pas le modifier) et le filtrage par rôle est appliqué **avant** le classement.

- **Mode `hybrid`** : vecteurs [`BAAI/bge-m3`](https://huggingface.co/BAAI/bge-m3) + BM25, fusionnés
  par *Reciprocal Rank Fusion* (RRF). Utilisé quand `sentence-transformers` est installé.
- **Mode `bm25`** : recherche par mots uniquement, sans modèle à télécharger. Utilisé si
  `sentence-transformers` est absent ; `RAG_SEARCH_MODE=bm25` le force.
- Quand les deux corpus sont choisis, leurs résultats sont fusionnés par RRF.
- L'agent **n'applique pas de re-ranking**.

| Corpus | Contenu | Passages (*chunks*) |
|---|---|---|
| `fstbm` | FST Béni Mellal : normes de licence, charte de thèse, pages « Futurs étudiants » et guide E-Scolarité | 44 |
| `ocr` | Trois Bulletins officiels scannés, traités par OCR | 981 |

> [!WARNING]
> L'OCR des scans, en particulier des tableaux, contient des erreurs. Vérifiez les chiffres sur le
> PDF d'origine.

Les corpus se placent dans `data/embeddings/` (dossier `data/` ignoré par Git). Chaque corpus
attend trois fichiers :

```text
data/embeddings/
├── embeddings_fstbm/   all_chunks.jsonl, embeddings.npy, embedding_ids.jsonl
└── embeddings_ocr/     all_chunks.jsonl, embeddings.npy, embedding_ids.jsonl
```

### Préparation des données

```mermaid
flowchart LR
    S["Sources publiques<br/>PDF, pages web"] --> I["src/ingestion<br/>extraction, OCR, découpage"]
    I --> X["Export<br/>all_chunks.jsonl"]
    X --> N["Notebook Colab<br/>bge-m3"]
    N --> D[("embeddings.npy<br/>+ identifiants")]
```

Guides : [OCR et découpage](docs/OCR_FSTBM.md) et
[génération des embeddings](docs/EMBEDDING_HANDOFF.md).

## Modèles de langage

Le backend LLM se choisit avec la variable `RAG_LLM` :

| `RAG_LLM` | Description | Réglages |
|---|---|---|
| `ollama` | Modèle local avec [Ollama](https://ollama.com) | `OLLAMA_MODEL` (défaut `qwen2.5:7b`), `OLLAMA_URL` |
| `openrouter` | API OpenRouter (modèles gratuits par défaut) | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` (liste séparée par des virgules) |
| `heuristic` | Moteur hors-ligne déterministe qui recopie des extraits. Pour les tests et les démonstrations : **ce n'est pas un LLM** | aucun |
| `auto` (défaut) | Ollama s'il répond, sinon OpenRouter si une clé existe, sinon `heuristic` | aucun |

Ne committez jamais de clé : elle va dans un fichier `.env` local, ignoré par Git.

## Démarrage rapide

Les commandes sont pour **Windows / PowerShell**. Prérequis : Git, Python 3.11 ou plus récent,
Node.js et npm.

```powershell
git clone https://github.com/usrchoabderrahim/french-law-agentic-rag.git
cd french-law-agentic-rag
python -m venv .venv
.venv\Scripts\activate
pip install -r backend\requirements.txt
```

### 1. Démonstration (sans corpus ni clé)

**Terminal 1** : l'API avec un faux agent.

```powershell
cd backend
python manage.py migrate
$env:RAG_FAKE="1"; python manage.py runserver 8000
```

**Terminal 2** : l'interface, depuis la racine du dépôt.

```powershell
cd frontend
npm install
npm run dev
```

Ouvrir <http://localhost:5173>. Sans fichier `frontend/.env`, l'interface appelle l'API locale sur
le port 8000. Les réponses de ce mode sont **simulées**.

> [!NOTE]
> `frontend/env.example` active le mode simulé (`VITE_USE_MOCK=true`), qui n'appelle pas l'API.
> Si vous le copiez en `frontend/.env` pour travailler avec l'API, mettez `VITE_USE_MOCK=false`.

### 2. Avec le vrai agent

1. Placer les deux corpus dans `data/embeddings/` (voir
   [Recherche et corpus](#recherche-et-corpus)). Les archives `embeddings_fstbm.zip` et
   `embeddings_ocr.zip` sont à demander au responsable du dépôt.
2. Copier [`backend/env.example`](backend/env.example) vers un fichier `.env` à la **racine** du
   dépôt, puis régler au minimum ces lignes :

   ```ini
   RAG_FAKE=0
   RAG_LLM=openrouter
   OPENROUTER_API_KEY=<votre clé>
   RAG_SEARCH_MODE=bm25
   ```

   Pour un essai hors ligne, mettre `RAG_LLM=heuristic` (aucune clé nécessaire).
3. Facultatif, pour la recherche hybride : exécuter `pip install -e ".[retrieval]"` depuis la
   racine et retirer la ligne `RAG_SEARCH_MODE=bm25`. Le premier lancement télécharge le modèle
   `bge-m3`.
4. Lancer l'API. Si `RAG_FAKE` a été défini dans ce terminal, le retirer d'abord avec
   `Remove-Item Env:RAG_FAKE`, car la variable du terminal est prioritaire sur le fichier `.env`.

   ```powershell
   cd backend
   python manage.py migrate
   python manage.py runserver 8000
   ```

L'agent se charge au démarrage : `GET /api/v1/health` indique `rag_ready: true` quand il est prêt.

### 3. En ligne de commande, sans interface

Depuis la racine du dépôt, avec les corpus en place :

```powershell
$env:RAG_SEARCH_MODE="bm25"; python -m scripts.ask_agent "Quelle est la durée de la thèse ?" --role reader --llm heuristic
```

Ajouter `--trace` pour voir le détail de l'exécution.

### Compte administrateur

Depuis `backend/` :

```powershell
python manage.py createsuperuser
```

```powershell
python manage.py create_admin <nom_utilisateur>
```

Plus de détails : [API et backend](backend/README.md) (endpoints, Celery, sécurité) et
[frontend](frontend/README.md) (configuration, mode simulé).

> [!WARNING]
> La configuration par défaut est prévue pour le **développement**. Avant toute mise en ligne :
> au minimum `DJANGO_DEBUG=0`, une vraie `DJANGO_SECRET_KEY` et une revue de sécurité.

## Tests

Depuis la racine du dépôt, tests de l'agent :

```powershell
python -m pytest tests/agent -q
```

Tests de l'API :

```powershell
cd backend; python -m pytest -q; cd ..
```

Vérification et compilation du frontend :

```powershell
cd frontend; npm run lint; npm run build; cd ..
```

Les tests de l'agent et de l'API qui ont besoin des vrais corpus sont ignorés quand
`data/embeddings` est absent. La CI GitHub vérifie seulement la présence des fichiers obligatoires
et l'absence de fichier `.env` versionné : **elle ne lance pas ces tests**. Lancez-les avant
d'ouvrir une Pull Request.

## Structure du dépôt

```text
french-law-agentic-rag/
├── frontend/          Interface React « Juris AI »
├── backend/           API Django (config/, api/)
├── src/
│   ├── agent/         Workflow agentique (graph.py, nodes/, tools.py, llm.py)
│   ├── retrieval/     BM25, vecteurs, fusion, re-ranking
│   └── ingestion/     Extraction, OCR, découpage
├── scripts/           CLI de l'agent, préparation des données, essais de la recherche
├── tests/             Tests de l'agent, de la recherche et de l'ingestion
├── notebooks/         Génération des embeddings (Colab), développement de la recherche
├── docs/              Documentation technique
└── config.yaml        Réglages de la collecte et de l'ingestion
```

## État du projet et limites

**En place :** ingestion et OCR, recherche BM25 et hybride, workflow agentique à 8 nœuds, API
Django, interface web.

**Présent dans le dépôt, mais hors du parcours de l'agent :**

- Le re-ranking (`src/retrieval/reranker.py`) sert à des scripts de recherche, pas à l'agent.
- Les fichiers de recherche avancée à la racine (`advanced_search.py`, `query_expansion.py`,
  `graph_rag.py`, `evaluation.py`, etc.) sont conçus pour des modules `src.retrieval.*` qui ne
  sont pas à cet emplacement, et les scripts et tests associés les importent de là : **cet ensemble
  ne fonctionne pas tel quel**.
- `config.yaml` et `pyproject.toml` mentionnent des outils (Qdrant, FastAPI) que le code actuel
  n'utilise pas.

**Limites :**

- La qualité des réponses dépend du corpus, qui reste petit. L'assistant ne peut pas sourcer une
  information qui n'y figure pas.
- La qualité des réponses avec un vrai LLM n'est pas évaluée ici : aucune métrique n'est publiée.
- Le contrôle des citations vérifie qu'un extrait vient bien d'un passage trouvé ; il ne garantit
  pas que l'interprétation juridique est correcte.
- Le niveau de confiance est un score interne, pas la probabilité que la réponse soit juste.

## Relation avec le composant arabe

Le projet global comprend deux composants développés **indépendamment** : ce dépôt
(**francophone**) et un composant **arabophone**, dans un dépôt séparé et par une autre équipe.
Aucune intégration n'est aujourd'hui revendiquée.

## Contribuer

La branche `production` est protégée : les modifications passent par une Pull Request approuvée.
Voir [CONTRIBUTING.md](CONTRIBUTING.md).

**Responsable du dépôt :** [@usrchoabderrahim](https://github.com/usrchoabderrahim)

---

<div align="center">
<sub>⚖️ Outil d'aide à la recherche d'information juridique — ne constitue pas un conseil juridique.</sub>
</div>
