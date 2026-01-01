import React from "react";

export default function StudentPanel(props: any) {
  const {
    assistantOn,
    messages,
    input,
    setInput,
    onSend,
    toolOpen,
    toolContent,
    toolMindmap,
    onOpenSummary,
    onOpenMindmap,
  } = props;

  if (!assistantOn) {
    return <div className="card">L’espace élève n’est pas encore activé.</div>;
  }

  return (
    <div className="grid studentLayout">
      <div className="card">
        <div className="cardTitle">Dialogue pédagogique</div>

        <div className="chat">
          {messages.map((m: any, i: number) => (
            <div key={i} className={"bubbleRow " + (m.role === "user" ? "right" : "")}>
              <div className={"bubble " + m.role}>
                <div className="bubbleRole">{m.role}</div>
                <pre className="bubbleText">{m.text}</pre>
              </div>
            </div>
          ))}
        </div>

        <div className="inputRow">
          <input value={input} onChange={(e) => setInput(e.target.value)} />
          <button className="btn primary" onClick={onSend}>
            Envoyer
          </button>
        </div>

        <div className="toolsRow">
          <button className={"btn " + (toolOpen === "summary" ? "active" : "")} onClick={onOpenSummary}>
            Résumé ciblé
          </button>
          <button className={"btn " + (toolOpen === "mindmap" ? "active" : "")} onClick={onOpenMindmap}>
            Carte mentale
          </button>
        </div>

        {toolOpen === "summary" && (
          <div className="toolPanel">
            <pre className="toolText">{toolContent}</pre>
          </div>
        )}

        {toolOpen === "mindmap" && toolMindmap && (
          <div className="toolPanel">
            <div><b>{toolMindmap.title}</b></div>
            <ul>
              {toolMindmap.nodes.map((n: any, i: number) => (
                <li key={i}>
                  {n.k} : {n.v.join(", ")}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
