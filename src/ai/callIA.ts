// src/ai/callIA.ts
// SOCRAT – Étape 4 : callIA() côté front = appel vers TON backend (pas de clé ici)
// Important : le serveur a le dernier mot (SOCRAT_IA_ENABLED).

import type { IARequest, IAResponse } from "./types";
export const IA_ENABLED = false;

export const IA_ENABLED_UI_DEFAULT = false;

/**
 * Appelle ton backend local (Express) :
 * - GET http://localhost:8787/api/health
 * - POST http://localhost:8787/api/socrat
 */
export async function callIA(req: IARequest): Promise<IAResponse> {
  const r = await fetch("http://localhost:8787/api/socrat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });

  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err?.error || `Erreur IA (HTTP ${r.status})`);
  }

  return await r.json();
}
