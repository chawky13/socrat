import React from "react";

type GenStatus = "idle" | "generating" | "ready";
type ModeHS = "strict" | "parking";

type Props = {
  tab: "teacher" | "student";
  isCourseDeposited: boolean;
  genStatus: GenStatus;
  contractValidated: boolean;
  assistantOn: boolean;
  modeHS: ModeHS;
  attemptRequired?: boolean;
};

function Pill({
  label,
  state = "neutral",
}: {
  label: string;
  state?: "neutral" | "good" | "warn" | "bad" | "info";
}) {
  return (
    <span className={"sbPill sb-" + state}>
      {label}
    </span>
  );
}

export default function StatusBar({
  tab,
  isCourseDeposited,
  genStatus,
  contractValidated,
  assistantOn,
  modeHS,
  attemptRequired,
}: Props) {
  const genLabel =
    genStatus === "ready" ? "Outils : prêts" : genStatus === "generating" ? "Outils : génération…" : "Outils : non prêts";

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
        {tab === "student" && typeof attemptRequired === "boolean" && (
          <Pill
            label={attemptRequired ? "Attendu : tentative" : "Attendu : question / tentative"}
            state={attemptRequired ? "warn" : "neutral"}
          />
        )}
      </div>
    </div>
  );
}
