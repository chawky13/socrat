// src/ai/callIA.ts
// SOCRAT – Étape 4 : point d'entrée IA côté front = appel vers le backend (pas de clé ici)
// Important : le serveur a le dernier mot (SOCRAT_IA_ENABLED).

import type { IARequest, IAResponse, StudentTools } from "./types";

export const IA_ENABLED = false;
export const IA_ENABLED_UI_DEFAULT = false;

const BACKEND_URL = "http://localhost:8787";

/**
 * Appel générique du backend.
 * - POST http://localhost:8787/api/socrat
 * Le backend route la réponse selon `task` (SOCRATIC_FEEDBACK / TOOLS_FROM_COURSE / ...).
 */
export async function callIA(req: IARequest): Promise<IAResponse> {
  const r = await fetch(`${BACKEND_URL}/api/socrat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });

  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err?.error || `Erreur IA (HTTP ${r.status})`);
  }

  return (await r.json()) as IAResponse;
}

/**
 * Génère les outils élève (résumé ciblé + carte mentale) à partir du cours.
 * Le serveur utilise un schéma JSON strict : {summary, mindmap:{title,nodes[]}}.
 * Lance une erreur si le backend est KO ou si l'IA est désactivée (HTTP 403).
 */
export async function generateStudentTools(courseText: string): Promise<StudentTools> {
  const req: IARequest = {
    task: "TOOLS_FROM_COURSE",
    courseText,
    rules: {
      noDirectAnswer: true,
      attemptRequired: true,
      onlyUseCourse: true,
      handleOffTopic: "strict",
    },
    expectedOutputSchema: "SOCRAT_V1",
  };

  const r = await fetch(`${BACKEND_URL}/api/socrat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });

  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err?.error || `Erreur IA outils (HTTP ${r.status})`);
  }

  const data = (await r.json()) as StudentTools;

  // Garde-fou minimal : on vérifie la forme attendue avant de la propager au front.
  if (
    !data ||
    typeof data.summary !== "string" ||
    !data.mindmap ||
    typeof data.mindmap.title !== "string" ||
    !Array.isArray(data.mindmap.nodes)
  ) {
    throw new Error("Réponse IA outils invalide (forme inattendue).");
  }

  return data;
}
