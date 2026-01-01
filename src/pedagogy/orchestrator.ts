// src/pedagogy/orchestrator.ts
// SOCRAT – Étape 3 : orchestrateur + "port" IA (non activé)
// - Comportement IDENTIQUE à l’étape 2 (parking, tentative, guidage)
// - Ajout : structures IARequest/IAResponse + point d’entrée callIA() (désactivé)
//   => aucun appel réseau, aucune IA réelle.

import { IA_ENABLED, callIA } from "../ai/callIA";
import type { IARequest, IAResponse } from "../ai/types";

export type ModeHS = "strict" | "parking";
export type PedagoState = "WAIT_QUESTION" | "WAIT_ATTEMPT";

export type Parked = { id: string; text: string; atISO: string };

export type Context = {
  courseText: string;
  modeHS: ModeHS;
  pedagoState: PedagoState;
  lastInCourseQuestion: string;
};

export type Action =
  | { type: "PARK"; text: string }
  | { type: "SET_STATE"; state: PedagoState }
  | { type: "SET_LAST_Q"; text: string };

export type TurnResult = {
  assistantText: string;
  actions: Action[];
};

function uid() {
  return Math.random().toString(16).slice(2) + "-" + Date.now().toString(16);
}

export function parkItem(text: string): Parked {
  return { id: uid(), text, atISO: new Date().toISOString() };
}

function hasVarNotation(s: string) {
  // Variables comme NOTATION (pas lettre au milieu d’un mot)
  return (
    /\bU\b\s*=|\bI\b\s*=|\bR\b\s*=/i.test(s) ||
    /\bU\b|\bI\b|\bR\b/.test(s)
  );
}

/**
 * Détection "dans le cours" — sans IA (stable).
 * Étape 4 (plus tard) : on pourra remplacer uniquement cette fonction par une IA "classifier"
 * MAIS le contrat (parking/strict + tentative) restera le même.
 */
export function isLikelyInCourse(courseText: string, studentText: string): boolean {
  const sRaw = studentText || "";
  const s = sRaw.toLowerCase();
  const c = (courseText || "").toLowerCase();

  const conceptHit =
    s.includes("tension") ||
    s.includes("intensit") ||
    s.includes("résistan") ||
    s.includes("resistan") ||
    s.includes("loi d") ||
    s.includes("ohm") ||
    s.includes("volt") ||
    s.includes("amp") ||
    s.includes("ω") ||
    /\b(v|a)\b/.test(s);

  const varHit = hasVarNotation(sRaw);

  const courseTokens = Array.from(
    new Set(
      c
        .replace(/[^a-zàâäéèêëîïôöùûüç0-9\s]/gi, " ")
        .split(/\s+/)
        .filter((t) => t.length >= 5)
    )
  ).slice(0, 180);

  const tokenHit = courseTokens.some((t) => s.includes(t));

  return conceptHit || varHit || tokenHit;
}

/* ---------------------------
   IA hooks (désactivés)
---------------------------- */

function buildIARequest(ctx: Context, task: IARequest["task"], studentText?: string): IARequest {
  return {
    task,
    courseText: ctx.courseText,
    studentText,
    lastInCourseQuestion: ctx.lastInCourseQuestion || undefined,
    rules: {
      noDirectAnswer: true,
      attemptRequired: true,
      onlyUseCourse: true,
      handleOffTopic: ctx.modeHS,
    },
    expectedOutputSchema: "SOCRAT_V1",
  };
}

/**
 * IMPORTANT : Cette fonction est prête, mais NON utilisée tant que IA_ENABLED=false.
 * Quand tu activeras l’IA, tu remplaceras callIA() côté serveur (API route)
 * et tu décideras à quel moment tu appelles maybeIA().
 */
async function maybeIA(ctx: Context, task: IARequest["task"], studentText: string): Promise<IAResponse | null> {
  if (!IA_ENABLED) return null;
  const req = buildIARequest(ctx, task, studentText);
  return await callIA(req);
}

/* ---------------------------
   Règles pédagogiques (actives)
---------------------------- */

export function respondToQuestion(ctx: Context, question: string): TurnResult {
  const inCourse = isLikelyInCourse(ctx.courseText, question);

  if (!inCourse) {
    if (ctx.modeHS === "strict") {
      return {
        assistantText: `Je ne peux répondre qu'à partir du cours déposé.
Reformule ta question avec les mots du cours (tension, intensité, résistance, loi d'Ohm, formule).`,
        actions: [],
      };
    }

    // MODE PARKING => on ENREGISTRE la question HS
    return {
      assistantText: `Ta question est hors du cours. Je la place dans le parking pédagogique.
→ Maintenant, reformule en utilisant les notions du cours (U, I, R, loi d’Ohm, tension, intensité, résistance).`,
      actions: [{ type: "PARK", text: question }],
    };
  }

  return {
    assistantText: `D'accord. Avant de répondre, indique ta tentative :
1) Quelles grandeurs sont données ?
2) Quelle formule vas-tu utiliser ?
3) Quel calcul proposes-tu ?`,
    actions: [
      { type: "SET_LAST_Q", text: question },
      { type: "SET_STATE", state: "WAIT_ATTEMPT" },
    ],
  };
}

export function respondToAttempt(ctx: Context, attempt: string): TurnResult {
  const a = (attempt || "").toLowerCase();

  const hasKnowns =
    a.includes("donné") ||
    a.includes("connue") ||
    a.includes("r=") ||
    a.includes("u=") ||
    a.includes("i=");
  const hasFormula =
    a.includes("u = r") ||
    a.includes("u=r") ||
    a.includes("i = u") ||
    a.includes("r = u") ||
    a.includes("formule");
  const hasCalc = a.includes("calcul") || a.includes("=");

  if (!(hasKnowns && hasFormula && hasCalc)) {
    return {
      assistantText: `Merci. Pour que je puisse t’aider, ta tentative doit être explicite.
Reprends en 3 lignes :
1) Grandeurs données : …
2) Formule choisie : …
3) Calcul : …

Si besoin, ouvre « Résumé ciblé » ou « Carte mentale », puis reviens écrire ton calcul.`,
      actions: [],
    };
  }

  const anchor = ctx.lastInCourseQuestion
    ? `Question de départ : « ${ctx.lastInCourseQuestion} »`
    : "Question de départ : (non enregistrée)";

  const looksAdditive = /u\s*=\s*\d+\s*\+\s*\d+/i.test(attempt);
  const looksMultiplicative = /u\s*=\s*\d+\s*[x×\*]\s*\d+/i.test(attempt);

  let feedback = `${anchor}

Tu as bien une démarche. Maintenant, je te guide sur la méthode (sans donner la réponse) :

- Vérifie que tu as identifié les grandeurs connues et inconnues.
- Vérifie que la formule est bien isolée pour l’inconnue.
- Vérifie l’opération (×, ÷) et l’unité attendue.`;

  if (looksAdditive) {
    feedback += `

⚠️ Attention : si tu utilises U = R × I, l’opération est une multiplication (pas une addition).
Réécris la ligne “Calcul” avec l’opération correcte.`;
  } else if (looksMultiplicative) {
    feedback += `

✅ Tu sembles utiliser une multiplication : très bien si ton inconnue est U.
Dernière étape : explique en une phrase pourquoi c’est la bonne formule (d’après le cours), puis vérifie l’unité.`;
  } else {
    feedback += `

Astuce : écris d’abord la formule du cours, puis remplace par les valeurs (sans sauter d’étape).`;
  }

  feedback += `

➡️ Prochaine action : réécris ton calcul proprement (1 ligne), puis ajoute la vérification d’unité.`;

  const hasUnitCheck =
    a.includes("unité") ||
    a.includes(" v") ||
    a.endsWith("v") ||
    a.includes(" a") ||
    a.endsWith("a") ||
    a.includes("ω");

  const actions: Action[] = hasUnitCheck
    ? [{ type: "SET_STATE", state: "WAIT_QUESTION" }]
    : [];

  return { assistantText: feedback, actions };
}

export function nextTurn(ctx: Context, userText: string): TurnResult {
  if (ctx.pedagoState === "WAIT_ATTEMPT") return respondToAttempt(ctx, userText);
  return respondToQuestion(ctx, userText);
}
