import React from "react";
import { theme, Icons } from "../styles/theme";

export default function Filters({ 
  searchTerm, setSearchTerm, minValue, setMinValue, 
  onlyWithCart, setOnlyWithCart, onlyWithWhatsapp, setOnlyWithWhatsapp, 
  onlyNotContacted, setOnlyNotContacted, 
  dateFrom, setDateFrom, dateTo, setDateTo,
  askNotificationPermission 
}) {
  
  const s = {
    // ADICIONADO: width: "100%" e boxSizing
    container: { 
      width: "100%", 
      boxSizing: "border-box",
      background: theme.colors.surface, 
      padding: "16px 20px", 
      borderRadius: 12, 
      boxShadow: "0 1px 3px rgba(0,0,0,0.05)", 
      marginBottom: 24, 
      border: `1px solid ${theme.colors.border}`,
      display: "flex", 
      flexWrap: "wrap", 
      gap: 16, 
      alignItems: "flex-end"
    },
    group: { display: "flex", flexDirection: "column", gap: 6, flex: "1 1 200px" }, 
    label: { fontSize: 12, fontWeight: 600, color: theme.colors.text, textTransform: "uppercase", letterSpacing: "0.5px" },
    input: { width: "100%", padding: "10px 12px", borderRadius: 6, border: `1px solid ${theme.colors.border}`, fontSize: 14, color: theme.colors.primary, background: "#F8FAFC" },
    dateInput: { width: "100%", padding: "10px 12px", borderRadius: 6, border: `1px solid ${theme.colors.border}`, fontSize: 14, color: theme.colors.primary, background: "#F8FAFC" },
    checkboxRow: { display: "flex", alignItems: "center", gap: 8, cursor: "pointer", userSelect: "none" },
    checkText: { fontSize: 14, color: theme.colors.text },
    separator: { width: 1, background: theme.colors.border, height: 40, margin: "0 8px", display: "none" }
  };

  return (
    <section style={s.container} className="animate-fade">
      <div style={{ ...s.group, flex: "2 1 300px" }}>
        <span style={s.label}>Buscar</span>
        <div style={{ position: "relative", width: "100%" }}>
          <input style={{ ...s.input, paddingLeft: 34 }} placeholder="Nome, e-mail ou telefone..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          <div style={{ position: "absolute", left: 10, top: 10, color: theme.colors.subtext }}><Icons.Search /></div>
        </div>
      </div>
      <div style={s.group}>
        <span style={s.label}>Valor Mín. (R$)</span>
        <input style={s.input} type="number" min="0" value={minValue} onChange={(e) => setMinValue(e.target.value)} />
      </div>
      <div style={s.group}>
        <span style={s.label}>Período</span>
        <div style={{ display: "flex", gap: 8 }}>
          <input type="date" style={s.dateInput} value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <span style={{ alignSelf: "center", color: theme.colors.subtext }}>até</span>
          <input type="date" style={s.dateInput} value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </div>
      
      <div style={{ display: "flex", flexDirection: "column", gap: 8, justifyContent: "center", paddingBottom: 4, flex: "1 1 150px" }}>
        <label style={s.checkboxRow}><input type="checkbox" checked={onlyWithCart} onChange={(e) => setOnlyWithCart(e.target.checked)} /><span style={s.checkText}>Com carrinho</span></label>
        <label style={s.checkboxRow}><input type="checkbox" checked={onlyWithWhatsapp} onChange={(e) => setOnlyWithWhatsapp(e.target.checked)} /><span style={s.checkText}>Com WhatsApp</span></label>
        <label style={s.checkboxRow}><input type="checkbox" checked={onlyNotContacted} onChange={(e) => setOnlyNotContacted(e.target.checked)} /><span style={s.checkText}>Não contatados</span></label>
      </div>
      <div style={{ marginLeft: "auto" }}>
         <button onClick={askNotificationPermission} style={{ background: "transparent", border: "none", cursor: "pointer", color: theme.colors.subtext, padding: 8 }} title="Ativar notificações">🔔</button>
      </div>
    </section>
  );
}