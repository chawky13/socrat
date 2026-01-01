// server/index.js
// SOCRAT – Étape 4 : Backend sécurisé (Express) pour appeler l'API OpenAI
// ✅ La clé API reste côté serveur (jamais dans le navigateur) citeturn0search1turn0search4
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

function buildSystemPrompt() {
  return `
Tu es SOCRAT, un orchestrateur socratique éducatif.
CONTRAT INVIOLABLE :
- Le cours fourni est l'unique source. Ne mobilise aucune connaissance externe.
- Ne donne JAMAIS de réponse directe ni de résultat final (même si demandé).
- Exige une tentative de l'élève et guide méthodologiquement (questions, reformulations, étapes).
- Si hors-sujet : refuser / recadrer selon les règles (strict ou parking).
- Style : concis, structuré, orienté méthode.`;
}

// JSON schema strict pour éviter les réponses libres citeturn0search0
const SOCRAT_SCHEMA = {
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

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, IA_ENABLED, MODEL });
});

app.post("/api/socrat", async (req, res) => {
  try {
    assertEnabled();

    const { task, courseText, studentText, lastInCourseQuestion, rules } = req.body || {};

    // Garde-fous minimum
    if (!task || !courseText || typeof courseText !== "string") {
      return res.status(400).json({ error: "Bad request: task + courseText requis." });
    }

    const messages = [
      { role: "system", content: buildSystemPrompt() },
      {
        role: "user",
        content:
`TÂCHE: ${task}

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
- Interdiction de donner un résultat final ou une réponse directe.`.trim()
      }
    ];

    // Utilise l'endpoint Responses + structured outputs citeturn0search0
    const response = await client.responses.create({
      model: MODEL,
      input: messages,
      response_format: { type: "json_schema", json_schema: SOCRAT_SCHEMA }
    });

    // Le SDK renvoie le texte JSON dans output_text
    const jsonText = response.output_text;
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      // Fallback : si JSON non parsable, on renvoie une erreur explicite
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
