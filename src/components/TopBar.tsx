import React from "react";

type Props = {
  tab: "teacher" | "student";
  setTab: (t: "teacher" | "student") => void;
};

export default function TopBar({ tab, setTab }: Props) {
  return (
    <div className="topBar">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <img src="/socrat-logo.png" alt="SOCRAT" style={{ height: 44 }} />
        <div>
          <div className="brandName">SOCRAT</div>
          <div className="brandTag">Socratic Orchestrator for Cognitive Regulation</div>
        </div>
      </div>

      <div className="tabs">
        <button className={"tab " + (tab === "teacher" ? "active" : "")} onClick={() => setTab("teacher")}>
          Prof
        </button>
        <button className={"tab " + (tab === "student" ? "active" : "")} onClick={() => setTab("student")}>
          Élève
        </button>
      </div>
    </div>
  );
}
