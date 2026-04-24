import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * SOCRAT – UI + Étape 4 (patch) : indicateur Backend /api/health
 * - Aucun changement de logique pédagogique
 * - Ajoute un check de santé backend (localhost:8787) pour afficher :
 *   - backend OK / KO
 *   - IA_ENABLED (côté serveur)
 *   - MODEL
 *
 * ✅ Utile même sans clé OpenAI : on voit que le serveur tourne.
 */

import {
  nextTurn,
  parkItem,
  type Context as PedagoContext,
  type ModeHS,
  type PedagoState,
  type Parked,
} from "./pedagogy/orchestrator";
import { generateStudentTools } from "./ai/callIA";

type Role = "user" | "assistant";
type GenStatus = "idle" | "generating" | "ready";
type Msg = { role: Role; text: string };

type BackendHealth =
  | { status: "unknown" }
  | { status: "ok"; IA_ENABLED: boolean; MODEL: string }
  | { status: "error"; message: string };

const APP_NAME = "SOCRAT";
const APP_TAGLINE =
  "Socratic Orchestrator for Cognitive Regulation and Active Thinking";

const DEFAULT_COURSE_TITLE = "Loi d'Ohm – notions essentielles";
const DEFAULT_COURSE = `Notions clés :
- Tension (U) en volt (V)
- Intensité (I) en ampère (A)
- Résistance (R) en ohm (Ω)

Relation :
U = R × I

Exemples :
- Si R = 10 Ω et I = 0,5 A alors U = 5 V.
- Si U = 12 V et R = 6 Ω alors I = 2 A.

Méthode :
1) Identifier les grandeurs connues.
2) Choisir la formule (U=R×I, I=U/R, R=U/I).
3) Calculer et vérifier l’unité.
`;

function makeTargetedSummary(topic: string) {
  return `Résumé ciblé (${topic}) :
- La loi d’Ohm relie tension U, résistance R et intensité I : U = R × I.
- On peut isoler : I = U / R et R = U / I.
- Étapes : repérer les grandeurs connues → choisir la formule → calculer → vérifier l’unité.`;
}

function makePartialMindmap(topic: string) {
  return {
    title: `Carte mentale (partielle) – ${topic}`,
    nodes: [
      { k: "Grandeurs", v: ["Tension (U)", "Intensité (I)", "Résistance (R)"] },
      { k: "Formules", v: ["U = R × I", "I = U / R", "R = U / I"] },
      { k: "Méthode", v: ["Identifier", "Choisir", "Calculer", "Vérifier"] },
    ],
    blanks: ["Complète : U = ___ × ___", "Unité de R : ___"],
  };
}

function StatusBar({
  tab,
  isCourseDeposited,
  genStatus,
  contractValidated,
  assistantOn,
  modeHS,
  pedagoState,
  backend,
}: {
  tab: "teacher" | "student";
  isCourseDeposited: boolean;
  genStatus: GenStatus;
  contractValidated: boolean;
  assistantOn: boolean;
  modeHS: ModeHS;
  pedagoState: PedagoState;
  backend: BackendHealth;
}) {
  const genLabel =
    genStatus === "ready"
      ? "Outils : prêts"
      : genStatus === "generating"
      ? "Outils : génération…"
      : "Outils : non prêts";

  const backendLabel =
    backend.status === "unknown"
      ? "Backend : ?"
      : backend.status === "error"
      ? "Backend : KO"
      : `Backend : OK (${backend.MODEL})`;

  const backendState =
    backend.status === "ok" ? "good" : backend.status === "error" ? "bad" : "neutral";

  const iaLabel =
    backend.status === "ok"
      ? backend.IA_ENABLED
        ? "IA serveur : ON"
        : "IA serveur : OFF"
      : "IA serveur : —";

  const iaState =
    backend.status === "ok"
      ? backend.IA_ENABLED
        ? "warn"
        : "neutral"
      : "neutral";

  const Pill = ({
    label,
    state = "neutral",
  }: {
    label: string;
    state?: "neutral" | "good" | "warn" | "bad" | "info";
  }) => <span className={"sbPill sb-" + state}>{label}</span>;

  return (
    <div className="statusBar" role="status" aria-live="polite">
      <div className="statusLeft">
        <Pill label={tab === "teacher" ? "Mode : Prof" : "Mode : Élève"} state="info" />
        <Pill
          label={isCourseDeposited ? "Cours : déposé" : "Cours : manquant"}
          state={isCourseDeposited ? "good" : "bad"}
        />
        <Pill
          label={genLabel}
          state={genStatus === "ready" ? "good" : genStatus === "generating" ? "warn" : "neutral"}
        />
        <Pill
          label={contractValidated ? "Contrat : validé" : "Contrat : à valider"}
          state={contractValidated ? "good" : "warn"}
        />
        <Pill
          label={assistantOn ? "Orchestrateur : actif" : "Orchestrateur : inactif"}
          state={assistantOn ? "good" : "neutral"}
        />
        <Pill
          label={modeHS === "parking" ? "Hors-sujet : parking" : "Hors-sujet : strict"}
          state={modeHS === "parking" ? "neutral" : "warn"}
        />
        {tab === "student" && (
          <Pill
            label={pedagoState === "WAIT_ATTEMPT" ? "État : tentative attendue" : "État : question"}
            state={pedagoState === "WAIT_ATTEMPT" ? "warn" : "neutral"}
          />
        )}

        <Pill label={backendLabel} state={backendState as any} />
        <Pill label={iaLabel} state={iaState as any} />
      </div>

      {backend.status === "error" && (
        <div style={{ marginTop: 8, color: "var(--muted)", fontSize: 12 }}>
          Détail : {backend.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState<"teacher" | "student">("teacher");

  // Prof
  const [courseTitle, setCourseTitle] = useState(DEFAULT_COURSE_TITLE);
  const [courseText, setCourseText] = useState(DEFAULT_COURSE);
  const [assistantOn, setAssistantOn] = useState(false);
  const [modeHS, setModeHS] = useState<ModeHS>("parking");

  // Contrat pédagogique
  const [contractValidated, setContractValidated] = useState(false);

  // Génération (IA si dispo, sinon fallback déterministe)
  const [genStatus, setGenStatus] = useState<GenStatus>("idle");
  const [generatedCourse, setGeneratedCourse] = useState("");
  const [toolsSource, setToolsSource] = useState<"ai" | "sim" | null>(null);
  const [toolsError, setToolsError] = useState<string | null>(null);

  // Outils élève
  const [studentSummary, setStudentSummary] = useState("");
  const [studentMindmap, setStudentMindmap] = useState<any>(null);

  // Parking
  const [parkedQuestions, setParkedQuestions] = useState<Parked[]>([]);
  const parkingRef = useRef<HTMLDivElement | null>(null);

  // Chat
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      text: "Bienvenue. Je t'aide à raisonner à partir du cours validé par le professeur.",
    },
  ]);

  // Contexte pédagogique (source de vérité)
  const [pedagoState, setPedagoState] = useState<PedagoState>("WAIT_QUESTION");
  const [lastInCourseQuestion, setLastInCourseQuestion] = useState<string>("");

  // Split view tools (élève)
  const [toolOpen, setToolOpen] = useState<null | "summary" | "mindmap">(null);
  const [toolContent, setToolContent] = useState("");
  const [toolMindmap, setToolMindmap] = useState<any>(null);

  const lastMsgRef = useRef<HTMLDivElement | null>(null);

  const isCourseDeposited = useMemo(
    () => (courseText || "").trim().length > 0,
    [courseText]
  );

  const pedagoCtx: PedagoContext = useMemo(
    () => ({
      courseText,
      modeHS,
      pedagoState,
      lastInCourseQuestion,
    }),
    [courseText, modeHS, pedagoState, lastInCourseQuestion]
  );

  // Backend health indicator
  const [backend, setBackend] = useState<BackendHealth>({ status: "unknown" });

  async function checkBackend() {
    try {
      const r = await fetch("http://localhost:8787/api/health");
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      setBackend({
        status: "ok",
        IA_ENABLED: Boolean(j.IA_ENABLED),
        MODEL: String(j.MODEL || "unknown"),
      });
    } catch (e: any) {
      setBackend({
        status: "error",
        message:
          e?.message ||
          "Impossible de joindre le backend. Lance-le dans /server : node index.js",
      });
    }
  }

  // Check backend on mount + every 10s
  useEffect(() => {
    checkBackend();
    const t = window.setInterval(checkBackend, 10_000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetStudent() {
    setMessages([
      {
        role: "assistant",
        text: "Bienvenue. Je t'aide à raisonner à partir du cours validé par le professeur.",
      },
    ]);
    setInput("");
    setToolOpen(null);
    setToolContent("");
    setToolMindmap(null);
    setPedagoState("WAIT_QUESTION");
    setLastInCourseQuestion("");
  }

  function applyFallbackTools() {
    const topic = "loi d'Ohm";
    setStudentSummary(makeTargetedSummary(topic));
    setStudentMindmap(makePartialMindmap(topic));
    setToolsSource("sim");
    setGenStatus("ready");
  }

  async function generateFromCourse() {
    if (!isCourseDeposited) return;
    setGenStatus("generating");
    setToolsError(null);

    const cleaned = (courseText || "").replace(/\r/g, "").trim();
    const structured = cleaned.length > 0 ? cleaned : DEFAULT_COURSE;
    setGeneratedCourse(structured);

    const canUseIA = backend.status === "ok" && backend.IA_ENABLED;

    if (canUseIA) {
      try {
        const tools = await generateStudentTools(structured);
        setStudentSummary(tools.summary);
        setStudentMindmap({ title: tools.mindmap.title, nodes: tools.mindmap.nodes });
        setToolsSource("ai");
        setGenStatus("ready");
        return;
      } catch (e: any) {
        setToolsError(e?.message || "Erreur IA");
        // Fallback déterministe : l'invariant pédagogique ne dépend pas de l'IA.
      }
    }

    window.setTimeout(applyFallbackTools, 300);
  }

  function activateCourse() {
    if (!contractValidated) return;
    const finalCourse =
      genStatus === "ready" && generatedCourse ? generatedCourse : courseText;
    setCourseText(finalCourse);
    setAssistantOn(true);

    if (!studentSummary) setStudentSummary(makeTargetedSummary("loi d'Ohm"));
    if (!studentMindmap) setStudentMindmap(makePartialMindmap("loi d'Ohm"));

    resetStudent();
    setTab("student");
  }

  function applyPedagoActions(actions: any[]) {
    for (const act of actions) {
      if (act.type === "PARK") {
        const item = parkItem(act.text);
        setParkedQuestions((prev) => [item, ...prev]);
        window.setTimeout(
          () =>
            parkingRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            }),
          200
        );
      }
      if (act.type === "SET_STATE") {
        setPedagoState(act.state);
      }
      if (act.type === "SET_LAST_Q") {
        setLastInCourseQuestion(act.text);
      }
    }
  }

  function onSend() {
    const q = input.trim();
    if (!q) return;

    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setInput("");

    const res = nextTurn(pedagoCtx, q);
    applyPedagoActions(res.actions);

    window.setTimeout(
      () =>
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: res.assistantText },
        ]),
      220
    );
  }

  function openSummary() {
    const s = studentSummary || makeTargetedSummary("loi d'Ohm");
    setToolOpen("summary");
    setToolContent(s);
    setToolMindmap(null);
  }

  function openMindmap() {
    const m = studentMindmap || makePartialMindmap("loi d'Ohm");
    setToolOpen("mindmap");
    setToolMindmap(m);
    setToolContent("");
  }

  useEffect(() => {
    lastMsgRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const demoInstructions = (
    <div className="demoBox">
      <div className="demoTitle">Consignes de démonstration (3 minutes)</div>
      <div className="demoLine">• Le professeur dépose son cours (ci-dessus).</div>
      <div className="demoLine">
        • Il configure et applique un contrat pédagogique : tentative obligatoire, pas de réponse directe, gestion du hors-sujet.
      </div>
      <div className="demoSub">Tester :</div>
      <div className="demoLine">
        ① Cliquer sur <b>« Générer les outils d’accompagnement »</b>
      </div>
      <div className="demoLine" style={{ marginLeft: 14 }}>
        → le résumé ciblé et la carte mentale sont générés pour l’élève (simulation).
      </div>
      <div className="demoLine" style={{ marginTop: 6 }}>
        ② Cocher <b>« Contrat validé »</b>
      </div>
      <div className="demoLine" style={{ marginLeft: 14 }}>
        → le contrat pédagogique devient actif.
      </div>
      <div className="demoLine" style={{ marginTop: 6 }}>
        ③ Cliquer sur <b>« Ouvrir l’espace élève »</b>
      </div>
      <div className="demoLine" style={{ marginLeft: 14 }}>
        → l’espace élève devient accessible.
      </div>
      <div className="demoBullet" style={{ marginTop: 6 }}>
        • Passer sur <b>Interface Élève</b> → simulation libre (questions, hors-sujet, outils).
      </div>
    </div>
  );

  return (
    <div className="appShell">
      <style>{`
        :root { --bg:#0b1020; --panel:#101936; --card:#0f172a; --muted:#94a3b8; --text:#e5e7eb; --line:rgba(255,255,255,.10); --accent:#ef4444; }
        * { box-sizing:border-box; }
        body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial; background:linear-gradient(180deg,#070a12,#0b1020); color:var(--text); }
        .appShell { padding:18px; max-width:1200px; margin:0 auto; }
        .topBar { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; margin-bottom:10px; }
        .brandName { font-weight:800; letter-spacing:.08em; }
        .brandTag { color:var(--muted); font-size:12px; margin-top:2px; }
        .tabs { display:flex; gap:8px; }
        .tab { background:transparent; color:var(--text); border:1px solid var(--line); padding:8px 10px; border-radius:10px; cursor:pointer; }
        .tab.active { border-color:rgba(239,68,68,.7); box-shadow:0 0 0 3px rgba(239,68,68,.15) inset; }

        .statusBar { margin: 10px 0 14px; padding: 10px 12px; border:1px solid var(--line); border-radius: 14px; background: rgba(2,6,23,.35); }
        .statusLeft { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
        .sbPill { font-size:12px; padding:6px 10px; border-radius:999px; border:1px solid var(--line); background: rgba(255,255,255,.06); }
        .sb-info { border-color: rgba(59,130,246,.45); background: rgba(59,130,246,.10); }
        .sb-good { border-color: rgba(34,197,94,.45); background: rgba(34,197,94,.10); }
        .sb-warn { border-color: rgba(245,158,11,.45); background: rgba(245,158,11,.10); }
        .sb-bad  { border-color: rgba(239,68,68,.55); background: rgba(239,68,68,.12); }
        .sb-neutral { opacity:.95; }

        .grid { display:grid; gap:12px; }
        .teacherLayout { grid-template-columns: 1.25fr .75fr; }
        .studentLayoutPro { grid-template-columns: 1.1fr .9fr; align-items:start; }
        .studentLayoutSingle { grid-template-columns: 1fr; }
        .card { background:rgba(15,23,42,.9); border:1px solid var(--line); border-radius:16px; padding:14px; box-shadow: 0 10px 30px rgba(0,0,0,.25); }
        .cardTitle { font-weight:700; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; gap:10px; }
        label { display:block; color:var(--muted); font-size:12px; margin:10px 0 6px; }
        .fieldRow { display:grid; grid-template-columns: 1.2fr .8fr; gap:10px; }
        input, select, textarea { width:100%; background:rgba(2,6,23,.6); color:var(--text); border:1px solid var(--line); border-radius:12px; padding:10px; outline:none; }
        textarea { resize:vertical; min-height:160px; }
        .actionsRow { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
        .btn { background:rgba(255,255,255,.06); color:var(--text); border:1px solid var(--line); padding:9px 12px; border-radius:12px; cursor:pointer; }
        .btn:disabled { opacity:.5; cursor:not-allowed; }
        .btn.primary { background:rgba(239,68,68,.12); border-color:rgba(239,68,68,.55); }
        .btn.ghost { background:transparent; }
        .btn.small { padding:7px 10px; border-radius:10px; }
        .btn.active { border-color:rgba(239,68,68,.7); }
        .hint { color:var(--muted); font-size:12px; margin-top:10px; }
        .empty { color:var(--muted); font-size:13px; padding:10px 0; }
        .notice { background:rgba(148,163,184,.08); border:1px solid rgba(148,163,184,.18); border-radius:12px; padding:10px; color:var(--text); margin:10px 0; }
        .parkingList { list-style:none; padding:0; margin:10px 0 0; display:flex; flex-direction:column; gap:10px; }
        .parkingItem { border:1px dashed rgba(255,255,255,.18); border-radius:12px; padding:10px; }
        .parkingMeta { color:var(--muted); font-size:11px; margin-bottom:6px; }

        .chat { display:flex; flex-direction:column; gap:10px; height:520px; overflow:auto; padding:10px; border:1px solid var(--line); border-radius:14px; background:rgba(2,6,23,.35); }
        .bubbleRow { display:flex; }
        .bubbleRow.right { justify-content:flex-end; }
        .bubble { max-width: 82%; padding:10px 12px; border-radius:14px; border:1px solid var(--line); background:rgba(255,255,255,.06); }
        .bubble.user { background:rgba(239,68,68,.10); border-color:rgba(239,68,68,.25); }
        .bubbleRole { color:var(--muted); font-size:11px; margin-bottom:6px; text-transform:uppercase; letter-spacing:.06em; }
        .bubbleText { margin:0; white-space:pre-wrap; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; font-size:12.5px; line-height:1.35; }
        .inputRow { display:flex; gap:8px; margin-top:10px; }
        .toolsRow { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
        .toolPanel { border:1px solid var(--line); border-radius:14px; padding:12px; background:rgba(2,6,23,.35); }
        .toolText { margin:0; white-space:pre-wrap; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; font-size:12.5px; }
        .splitSticky { position: sticky; top: 12px; }
        .mini { color:var(--muted); font-size:12px; }

        .demoBox { margin-top:10px; padding:12px; border-radius:14px; border-left:4px solid rgba(148,163,184,.7); background:rgba(148,163,184,.07); color:#d1d5db; font-style:italic; line-height:1.45; }
        .demoTitle { font-weight:700; margin-bottom:6px; font-style:italic; }
        .demoSub { margin-top:8px; font-weight:700; }
        .demoLine, .demoBullet { font-size:13px; margin-top:4px; }

        @media (max-width: 980px) {
          .teacherLayout { grid-template-columns: 1fr; }
          .studentLayoutPro { grid-template-columns: 1fr; }
          .fieldRow { grid-template-columns: 1fr; }
          .chat { height:420px; }
          .splitSticky { position: relative; top:auto; }
        }
      `}</style>

      <div className="topBar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div>
            <div className="brandName">{APP_NAME}</div>
            <div className="brandTag">{APP_TAGLINE}</div>
            <div className="brandTag" style={{ opacity: 0.85 }}>
              Démonstration institutionnelle
            </div>
          </div>
        </div>

        <div className="tabs">
          <button
            className={"tab " + (tab === "teacher" ? "active" : "")}
            onClick={() => setTab("teacher")}
          >
            Prof
          </button>
          <button
            className={"tab " + (tab === "student" ? "active" : "")}
            onClick={() => setTab("student")}
          >
            Élève
          </button>
        </div>
      </div>

      <StatusBar
        tab={tab}
        isCourseDeposited={isCourseDeposited}
        genStatus={genStatus}
        contractValidated={contractValidated}
        assistantOn={assistantOn}
        modeHS={modeHS}
        pedagoState={pedagoState}
        backend={backend}
      />

      {tab === "teacher" ? (
        <div className="grid teacherLayout">
          <div className="card">
            <div className="cardTitle">
              <span>1) Dépôt du cours</span>
              <button className="btn small" onClick={checkBackend}>
                Rafraîchir backend
              </button>
            </div>

            <div className="fieldRow">
              <div>
                <label>Nom du cours</label>
                <input
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                />
              </div>

              <div>
                <label>Hors-sujet</label>
                <select
                  value={modeHS}
                  onChange={(e) => setModeHS(e.target.value as ModeHS)}
                >
                  <option value="parking">Parking</option>
                  <option value="strict">Strict</option>
                </select>
              </div>
            </div>

            <label>Contenu du cours</label>
            <textarea
              value={courseText}
              onChange={(e) => setCourseText(e.target.value)}
              rows={12}
            />

            <div className="notice">
              <label
                style={{
                  margin: 0,
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <input
                  type="checkbox"
                  checked={contractValidated}
                  onChange={(e) => setContractValidated(e.target.checked)}
                />
                <span>
                  <b>Contrat validé</b> — le cours devient l’unique source,
                  tentative obligatoire, pas de réponse directe.
                </span>
              </label>
            </div>

            {demoInstructions}

            <div className="actionsRow">
              <button
                className="btn"
                onClick={generateFromCourse}
                disabled={!isCourseDeposited || genStatus === "generating"}
              >
                {genStatus === "generating"
                  ? "Génération…"
                  : genStatus === "ready"
                  ? `Outils générés ✓ (${toolsSource === "ai" ? "IA" : "simulation"})`
                  : "3) Générer les outils d’accompagnement"}
              </button>

              <button
                className="btn primary"
                onClick={activateCourse}
                disabled={
                  !isCourseDeposited ||
                  genStatus !== "ready" ||
                  !contractValidated
                }
              >
                4) Ouvrir l’espace élève
              </button>

              <button
                className="btn ghost"
                onClick={() => {
                  setAssistantOn(false);
                  setGenStatus("idle");
                  setGeneratedCourse("");
                  setStudentSummary("");
                  setStudentMindmap(null);
                  setToolsSource(null);
                  setToolsError(null);
                  setParkedQuestions([]);
                  setContractValidated(false);
                  resetStudent();
                  setTab("teacher");
                }}
              >
                Réinitialiser
              </button>
            </div>

            <div className="hint">
              Backend :{" "}
              {backend.status === "ok"
                ? `OK (IA=${backend.IA_ENABLED ? "ON" : "OFF"}, modèle=${backend.MODEL})`
                : backend.status === "error"
                ? "KO (lance server/index.js)"
                : "?"
              }
            </div>

            {toolsError && toolsSource === "sim" && (
              <div className="hint" style={{ color: "rgba(245,158,11,.9)" }}>
                IA indisponible ({toolsError}) — outils générés par simulation déterministe.
              </div>
            )}
          </div>

          <div className="card" ref={parkingRef}>
            <div className="cardTitle">
              <span>Parking pédagogique</span>
              <span className="mini">{parkedQuestions.length} item(s)</span>
            </div>
            {parkedQuestions.length === 0 ? (
              <div className="empty">Aucune question hors-sujet.</div>
            ) : (
              <ul className="parkingList">
                {parkedQuestions.map((p) => (
                  <li key={p.id} className="parkingItem">
                    <div className="parkingMeta">
                      {new Date(p.atISO).toLocaleString()}
                    </div>
                    {p.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <div className={"grid " + (assistantOn ? "studentLayoutPro" : "studentLayoutSingle")}>
          <div className="card">
            <div className="cardTitle">
              <span>Dialogue pédagogique</span>
              <span className="mini">{assistantOn ? "contrat actif" : "en attente d’activation"}</span>
            </div>

            {!assistantOn ? (
              <div className="notice">
                L’espace élève n’est pas encore activé. Va côté <b>Prof</b>,
                génère les outils, valide le contrat, puis clique « Ouvrir
                l’espace élève ».
              </div>
            ) : (
              <>
                <div className="chat">
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={"bubbleRow " + (m.role === "user" ? "right" : "")}
                      ref={i === messages.length - 1 ? lastMsgRef : null}
                    >
                      <div className={"bubble " + (m.role === "user" ? "user" : "")}>
                        <div className="bubbleRole">{m.role === "user" ? "Élève" : "SOCRAT"}</div>
                        <pre className="bubbleText">{m.text}</pre>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="inputRow">
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      pedagoState === "WAIT_ATTEMPT"
                        ? "Écris ta tentative (grandeurs, formule, calcul)…"
                        : "Pose une question liée au cours…"
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        onSend();
                      }
                    }}
                  />
                  <button className="btn primary" onClick={onSend}>
                    Envoyer
                  </button>
                  <button className="btn" onClick={resetStudent}>
                    Reset
                  </button>
                </div>

                <div className="toolsRow">
                  <button className={"btn " + (toolOpen === "summary" ? "active" : "")} onClick={openSummary}>
                    Résumé ciblé
                  </button>
                  <button className={"btn " + (toolOpen === "mindmap" ? "active" : "")} onClick={openMindmap}>
                    Carte mentale
                  </button>
                  <button className="btn ghost" onClick={() => setTab("teacher")}>
                    Voir parking (Prof)
                  </button>
                </div>
              </>
            )}
          </div>

          {assistantOn && (
            <div className="card splitSticky">
              <div className="cardTitle">
                <span>Outils d’accompagnement</span>
                <span className="mini">{toolOpen ? "ouvert" : "choisis un outil"}</span>
              </div>

              {!toolOpen && (
                <div className="notice">
                  Ouvre un outil pour t’aider à structurer ton raisonnement. Ensuite,
                  reviens proposer ta <b>tentative</b>.
                </div>
              )}

              {toolOpen === "summary" && (
                <div className="toolPanel">
                  <pre className="toolText">{toolContent}</pre>
                </div>
              )}

              {toolOpen === "mindmap" && toolMindmap && (
                <div className="toolPanel">
                  <div style={{ fontWeight: 700, marginBottom: 8 }}>{toolMindmap.title}</div>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {toolMindmap.nodes.map((n: any, idx: number) => (
                      <li key={idx}>
                        <b>{n.k}</b> : {Array.isArray(n.v) ? n.v.join(", ") : String(n.v)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
