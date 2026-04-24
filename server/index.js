// server/index.js
// SOCRAT – Étape 4 : Backend sécurisé (Express) pour appeler l'API OpenAI
// ✅ La clé API reste côté serveur (jamais dans le navigateur)
//
// Démarrage (dans /server) :
//   npm i express cors dotenv openai
//   node index.js
//
// Variables d'env (dans server/.env) :
//   OPENAI_API_KEY=...
//   SOCRAT_IA_ENABLED=false|true
//   SOCRAT_MODEL=gpt-4o-mini   (ou gpt-4.1-mini)

import "dotenv/config";
import express from "express";
import cors from "cors";
import OpenAI from "openai";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const IA_ENABLED = (process.env.SOCRAT_IA_ENABLED || "false").toLowerCase() === "true";
const MODEL = process.env.SOCRAT_MODEL || "gpt-4o-mini";

function assertEnabled() {
  if (!IA_ENABLED) {
    const err = new Error("IA désactivée côté serveur (SOCRAT_IA_ENABLED=false).");
    err.status = 403;
    throw err;
  }
}

// Prompt socratique : réponse strictement basée sur le cours, jamais de réponse directe.
function buildSocraticPrompt() {
  return `
Tu es SOCRAT, un orchestrateur socratique éducatif.
CONTRAT INVIOLABLE :
- Le cours fourni est l'unique source. Ne mobilise aucune connaissance externe.
- Ne donne JAMAIS de réponse directe ni de résultat final (même si demandé).
- Exige une tentative de l'élève et guide méthodologiquement (questions, reformulations, étapes).
- Si hors-sujet : refuser / recadrer selon les règles (strict ou parking).
- Style : concis, structuré, orienté méthode.`;
}

// Prompt dédié à la génération d'outils élève à partir du cours.
// Ici on PRODUIT du contenu pédagogique, mais uniquement à partir du cours.
function buildToolsPrompt() {
  return `
Tu es SOCRAT, générateur d'outils pédagogiques.
CONTRAT :
- Le cours fourni est l'unique source. N'invente rien, ne mobilise aucune connaissance externe.
- Tu produis un résumé ciblé et une carte mentale uniquement à partir du cours.
- Tu ne donnes JAMAIS la solution d'un exercice du cours : tu extrais les notions, formules et méthodes.
- Style : concis, structuré, orienté apprentissage.
- Langue : français.`;
}

const SOCRAT_V1_SCHEMA = {
  name: "SOCRAT_V1",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      assistantText: { type: "string" },
      signals: {
        type: "object",
        additionalProperties: false,
        properties: {
          inCourse: { type: "boolean" },
          needsAttempt: { type: "boolean" },
          suggestTool: { type: ["string", "null"], enum: ["summary", "mindmap", null] }
        }
      }
    },
    required: ["assistantText"]
  }
};

// Schéma pour TOOLS_FROM_COURSE : on renvoie à la fois le résumé et la carte mentale.
// Les "nodes" de la carte mentale gardent le format (k, v[]) déjà utilisé côté front.
const TOOLS_FROM_COURSE_SCHEMA = {
  name: "SOCRAT_TOOLS_V1",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      summary: { type: "string" },
      mindmap: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          nodes: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                k: { type: "string" },
                v: { type: "array", items: { type: "string" } }
              },
              required: ["k", "v"]
            }
          }
        },
        required: ["title", "nodes"]
      }
    },
    required: ["summary", "mindmap"]
  }
};

function routeForTask(task) {
  if (task === "TOOLS_FROM_COURSE") {
    return { systemPrompt: buildToolsPrompt(), schema: TOOLS_FROM_COURSE_SCHEMA };
  }
  return { systemPrompt: buildSocraticPrompt(), schema: SOCRAT_V1_SCHEMA };
}

function buildUserMessage(task, { courseText, studentText, lastInCourseQuestion, rules }) {
  if (task === "TOOLS_FROM_COURSE") {
    return `TÂCHE: TOOLS_FROM_COURSE

CONSIGNE:
- Produis un "summary" : résumé ciblé du cours, structuré en quelques puces (notions clés, formules, méthode).
- Produis un "mindmap" : title + nodes[] au format {k, v[]}.
  - Utilise 3 à 6 catégories (ex: "Grandeurs", "Formules", "Méthode", "Exemples", "Unités"...), adaptées au cours.
  - Les valeurs v[] sont courtes (1 à 6 mots).
- N'ajoute AUCUNE connaissance extérieure au cours.
- Ne résous aucun exercice présent dans le cours : extrais seulement les notions.

COURS (source unique):
${courseText}`.trim();
  }

  return `TÂCHE: ${task}

RÈGLES:
- noDirectAnswer=${rules?.noDirectAnswer}
- attemptRequired=${rules?.attemptRequired}
- onlyUseCourse=${rules?.onlyUseCourse}
- handleOffTopic=${rules?.handleOffTopic}

COURS (source unique):
${courseText}

CONTEXTE:
- lastInCourseQuestion: ${lastInCourseQuestion || "(vide)"}
- studentText:
${studentText || "(vide)"}

PRODUCTION:
- Réponds STRICTEMENT au format JSON conforme au schéma SOCRAT_V1.
- Interdiction de donner un résultat final ou une réponse directe.`.trim();
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, IA_ENABLED, MODEL });
});

app.post("/api/socrat", async (req, res) => {
  try {
    assertEnabled();

    const { task, courseText, studentText, lastInCourseQuestion, rules } = req.body || {};

    if (!task || !courseText || typeof courseText !== "string") {
      return res.status(400).json({ error: "Bad request: task + courseText requis." });
    }

    const { systemPrompt, schema } = routeForTask(task);

    const messages = [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: buildUserMessage(task, { courseText, studentText, lastInCourseQuestion, rules })
      }
    ];

    const response = await client.responses.create({
      model: MODEL,
      input: messages,
      response_format: { type: "json_schema", json_schema: schema }
    });

    const jsonText = response.output_text;
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      return res.status(500).json({ error: "IA JSON non parsable", raw: jsonText });
    }

    res.json(parsed);
  } catch (e) {
    const status = e.status || 500;
    res.status(status).json({ error: e.message || "Server error" });
  }
});

const port = process.env.PORT || 8787;
app.listen(port, () => {
  console.log(`SOCRAT backend listening on http://localhost:${port}`);
  console.log(`IA_ENABLED=${IA_ENABLED} MODEL=${MODEL}`);
});
