import React from "react";

export default function TeacherPanel(props: any) {
  const {
    courseTitle,
    setCourseTitle,
    courseText,
    setCourseText,
    modeHS,
    setModeHS,
    isCourseDeposited,
    genStatus,
    contractValidated,
    setContractValidated,
    assistantOn,
    parkedQuestions,
    parkingRef,
    onGenerate,
    onActivate,
    onDemo,
    onReset,
  } = props;

  return (
    <div className="grid teacherLayout">
      <div className="card">
        <div className="cardTitle">Dépôt du cours</div>

        <label>Nom du cours</label>
        <input value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} />

        <label>Hors-sujet</label>
        <select value={modeHS} onChange={(e) => setModeHS(e.target.value)}>
          <option value="parking">Parking</option>
          <option value="strict">Strict</option>
        </select>

        <label>Contenu du cours</label>
        <textarea value={courseText} onChange={(e) => setCourseText(e.target.value)} />

        <label>
          <input
            type="checkbox"
            checked={contractValidated}
            onChange={(e) => setContractValidated(e.target.checked)}
          />{" "}
          Je valide le contrat pédagogique
        </label>

        <div className="actionsRow">
          <button className="btn" onClick={onGenerate} disabled={!isCourseDeposited || genStatus === "generating"}>
            Générer les outils
          </button>
          <button className="btn primary" onClick={onActivate} disabled={!contractValidated}>
            Ouvrir l’espace élève
          </button>
          <button className="btn" onClick={onDemo}>
            Démo en 1 clic
          </button>
          <button className="btn ghost" onClick={onReset}>
            Réinitialiser
          </button>
        </div>

        <div className="hint">
          Statut : {assistantOn ? "assistant actif" : "assistant inactif"}
        </div>
      </div>

      <div className="card" ref={parkingRef}>
        <div className="cardTitle">Parking pédagogique</div>
        {parkedQuestions.length === 0 && <div className="empty">Aucune question hors-sujet.</div>}
        <ul className="parkingList">
          {parkedQuestions.map((p: any) => (
            <li key={p.id} className="parkingItem">
              <div className="parkingMeta">{p.atISO}</div>
              {p.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
