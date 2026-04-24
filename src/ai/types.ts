// src/ai/types.ts
// SOCRAT – Étape 3 : "port" IA (types) — IA désactivée
//
// Objectif : définir un contrat de données clair pour une IA contrainte,
// sans changer le comportement actuel (tout reste en simulation).

export type IATask =
  | "TOOLS_FROM_COURSE"        // générer résumé / carte mentale (à partir du cours)
  | "SOCRATIC_FEEDBACK"        // reformuler + questionner + guider (sans réponse)
  | "IN_COURSE_CLASSIFIER";    // classer : dans le cours / hors-sujet

export type IARequest = {
  task: IATask;

  // Source unique
  courseText: string;

  // Contexte élève (optionnel selon task)
  studentText?: string;
  lastInCourseQuestion?: string;

  // Contrat pédagogique (rappel explicite)
  rules: {
    noDirectAnswer: true;
    attemptRequired: true;
    onlyUseCourse: true;
    handleOffTopic: "strict" | "parking";
  };

  // Format de sortie attendu (JSON strict)
  // (à utiliser quand l’IA sera activée)
  expectedOutputSchema: "SOCRAT_V1";
};

export type IAResponse = {
  // Réponse de l’IA (qui doit rester socratique)
  assistantText: string;

  // Signaux optionnels (jamais obligatoires)
  signals?: {
    inCourse?: boolean;
    needsAttempt?: boolean;
    suggestTool?: "summary" | "mindmap" | null;
  };
};

// Forme renvoyée par le backend pour la tâche TOOLS_FROM_COURSE.
// Produit à partir du SEUL cours (aucune connaissance externe).
export type MindmapNode = { k: string; v: string[] };

export type Mindmap = {
  title: string;
  nodes: MindmapNode[];
};

export type StudentTools = {
  summary: string;
  mindmap: Mindmap;
};
