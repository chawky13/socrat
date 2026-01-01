SOCRAT – Étape 4 (activation IA contrôlée)

Objectif
- Activer l'IA SANS exposer la clé (backend obligatoire).
- Conserver le contrat : jamais de réponse directe, tentative obligatoire, cours = seule source.

1) Backend (Express)
- Crée un dossier /server à la racine du projet
- Ajoute server/index.js (fichier fourni)
- Dans /server :
  npm i express cors dotenv openai
  cp .env.example .env
  (mets OPENAI_API_KEY)
  SOCRAT_IA_ENABLED=false (par défaut)
  node index.js
- Test :
  ouvre http://localhost:8787/api/health

2) Front
- Remplace src/ai/callIA.ts par le fichier fourni (appel vers backend)
- L'IA reste off tant que SOCRAT_IA_ENABLED=false côté serveur.

3) Brancher progressivement
Recommandé (safe + peu de tokens) :
- d’abord pour "TOOLS_FROM_COURSE" (résumé/carte mentale)
- puis pour "SOCRATIC_FEEDBACK" (réécriture du feedback méthodo),
  en gardant les règles déterministes comme garde-fous.
