import React, { useMemo, useRef, useEffect } from "react";
import { formatPhoneDisplay, formatCurrency, formatDate } from "../utils/helpers";
import { theme, Icons } from "../styles/theme";

export default function CartTable({ 
  data, sortBy, toggleSort, contactingIds, 
  handleCopy, handleOpenWhatsApp, markAsContacted, operator,
  currentPage, setCurrentPage, itemsPerPage, setItemsPerPage
}) {
  const tableRef = useRef(null);
  const totalPages = Math.ceil(data.length / itemsPerPage);
  
  const currentTableData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return data.slice(start, start + itemsPerPage);
  }, [data, currentPage, itemsPerPage]);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      // Removemos o scrollIntoView daqui pois agora o scroll é interno na div,
      // mas se quiser resetar o scroll da tabela para o topo ao mudar de página:
      if(document.getElementById('table-scroll-container')) {
        document.getElementById('table-scroll-container').scrollTop = 0;
      }
    }
  };

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) setCurrentPage(1);
  }, [data.length, totalPages, currentPage, setCurrentPage]);

  const s = {
    wrapper: { 
      background: theme.colors.surface, 
      borderRadius: 12, 
      boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)", 
      overflow: "hidden", // Mantém o arredondamento
      border: `1px solid ${theme.colors.border}`,
      display: "flex",
      flexDirection: "column"
    },
    // --- NOVO CONTAINER DE SCROLL ---
    scrollContainer: {
      width: "100%",
      maxHeight: "calc(100vh - 320px)", // Ajusta altura dinamicamente (Tela total - cabeçalho/filtros)
      minHeight: "300px", // Garante um tamanho mínimo
      overflowY: "auto",  // Habilita scroll vertical
      overflowX: "auto"   // Habilita scroll horizontal se precisar
    },
    table: { width: "100%", borderCollapse: "collapse", fontSize: 14 },
    th: { 
      textAlign: "left", 
      padding: "16px 20px", 
      borderBottom: `1px solid ${theme.colors.border}`, 
      background: "#F8FAFC", // Cor de fundo sólida é importante para o sticky
      color: theme.colors.subtext, 
      fontSize: 11, 
      textTransform: "uppercase", 
      fontWeight: 700, 
      letterSpacing: "0.8px", 
      cursor: "pointer", 
      whiteSpace: "nowrap",
      // --- FIXA O CABEÇALHO ---
      position: "sticky",
      top: 0,
      zIndex: 10,
      boxShadow: "0 1px 2px rgba(0,0,0,0.05)" // Sombra suave embaixo do header fixo
    },
    td: { padding: "14px 20px", borderBottom: `1px solid ${theme.colors.border}`, color: theme.colors.text, verticalAlign: "middle", whiteSpace: "nowrap" },
    badge: { padding: "4px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 },
    btnIcon: { display: "inline-flex", padding: 8, borderRadius: 6, border: `1px solid ${theme.colors.border}`, background: "white", color: theme.colors.text, cursor: "pointer", marginRight: 6 },
    btnSuccess: { display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 6, background: "#25D366", color: "white", border: "none", fontWeight: 500, fontSize: 13, cursor: "pointer" },
    userMeta: { display: "flex", flexDirection: "column" },
    userName: { fontWeight: 600, color: theme.colors.primary },
    userId: { fontSize: 11, color: theme.colors.subtext, fontFamily: "monospace" }
  };

  if (data.length === 0) {
    return <div style={{ ...s.wrapper, padding: 40, textAlign: "center", color: theme.colors.subtext }}>Nenhum registro encontrado.</div>;
  }

  return (
    <div style={s.wrapper} className="animate-fade">
      {/* Envolvemos a tabela neste container de scroll */}
      <div id="table-scroll-container" style={s.scrollContainer}>
        <table ref={tableRef} style={s.table}>
          <thead>
            <tr>
              <th style={s.th} onClick={() => toggleSort("Cliente")}>Cliente</th>
              <th style={s.th} onClick={() => toggleSort("Email")}>Contato</th>
              <th style={{...s.th, textAlign: "right"}} onClick={() => toggleSort("Valor")}>Valor</th>
              <th style={s.th} onClick={() => toggleSort("UltimaSessao")}>Data</th>
              <th style={s.th} width="100">Carrinho</th>
              <th style={s.th} width="140">Status</th>
              <th style={{...s.th, textAlign: "center"}}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {currentTableData.map((row, idx) => {
              const isContacting = contactingIds.has(row?.MasterDataId);
              return (
                <tr key={row?.MasterDataId || idx} className="row-hover">
                  <td style={s.td}>
                    <div style={s.userMeta}>
                      <span style={s.userName}>{row?.FirstName || "Desconhecido"} {row?.LastName || ""}</span>
                      <span style={s.userId}>{(row?.MasterDataId || "").slice(0, 8)}...</span>
                    </div>
                  </td>
                  <td style={s.td}>
                     <div style={{display:"flex", flexDirection:"column", gap: 2}}>
                        <span style={{fontSize:13}}>{row?.Email || "-"}</span>
                        <span style={{fontSize:12, color: theme.colors.subtext}}>{formatPhoneDisplay(row)}</span>
                     </div>
                  </td>
                  <td style={{...s.td, textAlign: "right", fontFamily: "monospace", fontWeight: 600}}>{formatCurrency(row?.RCLastCartValue)}</td>
                  <td style={s.td}>{formatDate(row?.RCLastSessionDate || row?.CreatedIn).split(' ')[0]}</td>
                  <td style={s.td}>
                    {row?.CartUrl ? (
                      <div style={{ display: "flex" }}>
                        <button title="Copiar" style={s.btnIcon} onClick={() => handleCopy(row.CartUrl)} className="btn-hover"><Icons.Copy /></button>
                        <a href={row.CartUrl} target="_blank" rel="noreferrer" style={{...s.btnIcon, color: theme.colors.accent}} className="btn-hover"><Icons.Cart /></a>
                      </div>
                    ) : "—"}
                  </td>
                  <td style={s.td}>
                    {row?.ContactedAt ? (
                      <span style={{...s.badge, background: theme.colors.successBg, color: theme.colors.success}}><Icons.Check /> Comunicado</span>
                    ) : (
                       <span style={{...s.badge, background: "#FEF3C7", color: "#D97706"}}>Pendente</span>
                    )}
                  </td>
                  <td style={{...s.td, textAlign: "center"}}>
                     <div style={{display: "flex", gap: 8, justifyContent: "center"}}>
                        {!row?.ContactedAt && (
                          <button onClick={() => markAsContacted(row)} disabled={isContacting} style={{...s.btnIcon, background: isContacting ? "#eee" : "white", border: `1px solid ${theme.colors.primary}`}} className="btn-hover"><Icons.Check /></button>
                        )}
                        <button style={s.btnSuccess} onClick={() => handleOpenWhatsApp(row)} className="btn-hover"><Icons.Whatsapp /></button>
                     </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 24px", background: "#fff", borderTop: `1px solid ${theme.colors.border}` }}>
         <div style={{ fontSize: 13, color: theme.colors.subtext }}>Página <b>{currentPage}</b> de <b>{totalPages}</b></div>
         <div style={{ display: "flex", gap: 8 }}>
            <button disabled={currentPage===1} onClick={() => handlePageChange(currentPage-1)} style={s.btnIcon} className="btn-hover">←</button>
            <button disabled={currentPage>=totalPages} onClick={() => handlePageChange(currentPage+1)} style={s.btnIcon} className="btn-hover">→</button>
         </div>
      </div>
    </div>
  );
}