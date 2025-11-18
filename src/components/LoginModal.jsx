import React from "react";
import { theme } from "../styles/theme";

export default function LoginModal({ 
  show, operator, opDraftName, setOpDraftName, opDraftRole, setOpDraftRole, loginError, setLoginError, onClose, onSave 
}) {
  if (!show) return null;

  const s = {
    overlay: { position: "fixed", inset: 0, background: "rgba(15,23,42,0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 },
    card: { width: "min(480px, 90%)", background: "#fff", borderRadius: 12, padding: 24, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" },
    title: { fontSize: 18, fontWeight: 700, color: theme.colors.primary, marginBottom: 8 },
    label: { fontSize: 13, fontWeight: 600, color: theme.colors.text, display: "block", marginBottom: 6 },
    input: { width: "100%", padding: "10px 12px", borderRadius: 6, border: `1px solid ${theme.colors.border}`, marginBottom: 16, fontSize: 14 },
    btn: { padding: "10px 16px", borderRadius: 6, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 14 },
    btnPrimary: { background: theme.colors.primary, color: "white" },
    btnSecondary: { background: "transparent", border: `1px solid ${theme.colors.border}`, marginRight: 10 }
  };

  return (
    <div style={s.overlay} onMouseDown={onClose} className="animate-fade">
      <div style={s.card} onMouseDown={(e) => e.stopPropagation()}>
        <h3 style={s.title}>{operator ? "Editar Perfil" : "Identifique-se"}</h3>
        <p style={{ fontSize: 13, color: theme.colors.subtext, marginBottom: 20 }}>Necessário para registrar quem realizou o contato.</p>

        <label style={s.label}>Nome</label>
        <input value={opDraftName} onChange={(e) => setOpDraftName(e.target.value)} style={s.input} />

        <label style={s.label}>Cargo / Sigla (Opcional)</label>
        <input value={opDraftRole} onChange={(e) => setOpDraftRole(e.target.value)} style={s.input} />

        {loginError && <div style={{ color: theme.colors.danger, fontSize: 13, marginBottom: 12 }}>{loginError}</div>}

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button onClick={onClose} style={{ ...s.btn, ...s.btnSecondary }}>Cancelar</button>
          <button onClick={onSave} style={{ ...s.btn, ...s.btnPrimary }}>Salvar</button>
        </div>
      </div>
    </div>
  );
}