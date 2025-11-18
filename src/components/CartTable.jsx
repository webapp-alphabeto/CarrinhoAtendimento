import React, { useMemo, useRef, useEffect } from "react";
// Importamos formatCurrency e formatDate para usar na exportação CSV
import { formatPhoneDisplay, formatCurrency, formatDate } from "../utils/helpers"; 
import { theme, Icons } from "../styles/theme";

// Função auxiliar para converter array de objetos para CSV (Permanecerá aqui)
function convertToCSV(objArray) {
    const array = typeof objArray !== 'object' ? JSON.parse(objArray) : objArray;
    let str = '';
    
    // Header
    const headers = ["MasterDataId", "Nome", "Sobrenome", "Documento", "Email", "TelefoneLimpo", "Valor", "DataUltimaSessao", "DataCriacao", "ContactadoEm", "ContactadoPor", "CartUrl"];
    str += headers.join(';') + '\r\n';

    // Rows
    for (let i = 0; i < array.length; i++) {
        let line = '';
        const row = array[i];
        
        // Formata e coleta os valores
        const values = [
          row.MasterDataId || '',
          row.FirstName || '',
          row.LastName || '',
          row.Document || '',
          row.Email || '',
          row.TelefoneLimpo || '',
          // Formato de moeda para Excel: 1.234,56
          formatCurrency(row.RCLastCartValue).replace("R$", "").trim().replace(/\./g, '#').replace(",", ".").replace("#", ",").trim() || '0,00', 
          formatDate(row.RCLastSessionDate).replace(" ", "T") || '',
          formatDate(row.CreatedIn).replace(" ", "T") || '',
          row.ContactedAt ? formatDate(row.ContactedAt).replace(" ", "T") : '',
          row.ContactedBy || '',
          row.CartUrl || ''
        ];
        
        // Junta os valores com ';' e trata aspas
        line += values.map(val => `"${String(val).replace(/"/g, '""')}"`).join(';');

        str += line + '\r\n';
    }
    return str;
}


export default function CartTable({ 
  data, sortBy, toggleSort, contactingIds, 
  handleCopy, handleOpenWhatsApp, markAsContacted, operator,
  currentPage, setCurrentPage, itemsPerPage, setItemsPerPage,
  setToast 
}) {
  const tableRef = useRef(null);
  const totalPages = Math.ceil(data.length / itemsPerPage);
  
  const currentTableData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return data.slice(start, start + itemsPerPage);
  }, [data, currentPage, itemsPerPage]);
  
  // FUNÇÃO PARA EXPORTAR TODOS OS DADOS FILTRADOS (usando 'data')
  const handleExportAllFiltered = () => {
    if (data.length === 0) { // Verifica se há dados filtrados (total)
        if(setToast) setToast({ id: Date.now(), text: "Nenhum dado para exportar." });
        return;
    }
    
    // USAMOS O ARRAY 'data' (todos os registros filtrados)
    const csvData = convertToCSV(data); 
    
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvData], { type: 'text/csv;charset=utf-8;' }); 
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    const today = new Date().toISOString().split('T')[0];
    a.setAttribute('href', url);
    // Nome do arquivo reflete o total de dados filtrados
    a.setAttribute('download', `carrinhos_export_total_${data.length}_${today}.csv`); 
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    if(setToast) setToast({ id: Date.now(), text: `Exportado ${data.length} registros!` });
  };


  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      if(document.getElementById('table-scroll-container')) {
        document.getElementById('table-scroll-container').scrollTop = 0;
      }
    }
  };
  
// --- Resto do código ---

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) setCurrentPage(1);
  }, [data.length, totalPages, currentPage, setCurrentPage]);

  const s = {
    // ... (Estilos omitidos por brevidade)
    wrapper: { 
      background: theme.colors.surface, 
      borderRadius: 12, 
      boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)", 
      overflow: "hidden", 
      border: `1px solid ${theme.colors.border}`,
      display: "flex",
      flexDirection: "column"
    },
    scrollContainer: {
      width: "100%",
      maxHeight: "calc(100vh - 320px)", 
      minHeight: "300px", 
      overflowY: "auto",  
      overflowX: "auto"   
    },
    table: { width: "100%", borderCollapse: "collapse", fontSize: 14 },
    th: { 
      textAlign: "left", 
      padding: "16px 20px", 
      borderBottom: `1px solid ${theme.colors.border}`, 
      background: "#F8FAFC", 
      color: theme.colors.subtext, 
      fontSize: 11, 
      textTransform: "uppercase", 
      fontWeight: 700, 
      letterSpacing: "0.8px", 
      cursor: "pointer", 
      whiteSpace: "nowrap",
      position: "sticky",
      top: 0,
      zIndex: 10,
      boxShadow: "0 1px 2px rgba(0,0,0,0.05)" 
    },
    td: { padding: "14px 20px", borderBottom: `1px solid ${theme.colors.border}`, color: theme.colors.text, verticalAlign: "middle", whiteSpace: "nowrap" },
    badge: { padding: "4px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 },
    btnIcon: { display: "inline-flex", padding: 8, borderRadius: 6, border: `1px solid ${theme.colors.border}`, background: "white", color: theme.colors.text, cursor: "pointer", marginRight: 6 },
    btnSuccess: { display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 6, background: "#25D366", color: "white", border: "none", fontWeight: 500, fontSize: 13, cursor: "pointer" },
    userMeta: { display: "flex", flexDirection: "column" },
    userName: { fontWeight: 600, color: theme.colors.primary },
    userId: { fontSize: 11, color: theme.colors.subtext, fontFamily: "monospace" },
    exportBtn: {
        background: theme.colors.accent, 
        color: "white", 
        border: "none", 
        padding: "8px 16px", 
        borderRadius: 8, 
        cursor: "pointer", 
        fontWeight: 600, 
        fontSize: 13, 
        display: "flex", 
        alignItems: "center", 
        gap: 6
    }
  };

  if (data.length === 0) {
    return <div style={{ ...s.wrapper, padding: 40, textAlign: "center", color: theme.colors.subtext }}>Nenhum registro encontrado.</div>;
  }

  return (
    <div style={s.wrapper} className="animate-fade">
      <div id="table-scroll-container" style={s.scrollContainer}>
        <table ref={tableRef} style={s.table}>
          <thead>
            <tr>
              <th style={s.th} onClick={() => toggleSort("Cliente")}>Cliente</th>
              <th style={s.th} onClick={() => toggleSort("Document")}>Documento</th>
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
              // CORRIGINDO O WARNING: usando MasterDataId combinado com index como chave de fallback
              return (
                <tr key={`${row?.MasterDataId || 'no-id'}-${idx}`} className="row-hover">
                  <td style={s.td}>
                    <div style={s.userMeta}>
                      <span style={s.userName}>{row?.FirstName || "Desconhecido"} {row?.LastName || ""}</span>
                      <span style={s.userId}>{(row?.MasterDataId || "").slice(0, 8)}...</span>
                    </div>
                  </td>
                  <td style={s.td}>{row?.Document || "—"}</td>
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
         
         {/* BOTÃO AGORA EXPORTA TODOS OS REGISTROS FILTRADOS (data.length) */}
         <button onClick={handleExportAllFiltered} style={s.exportBtn} disabled={data.length === 0} className="btn-hover">
            <Icons.Download /> Exportar Todos ({data.length})
         </button>
         
         <div style={{ fontSize: 13, color: theme.colors.subtext }}>Página <b>{currentPage}</b> de <b>{totalPages}</b></div>
         
         <div style={{ display: "flex", gap: 8 }}>
            <button disabled={currentPage===1} onClick={() => handlePageChange(currentPage-1)} style={s.btnIcon} className="btn-hover">←</button>
            <button disabled={currentPage>=totalPages} onClick={() => handlePageChange(currentPage+1)} style={s.btnIcon} className="btn-hover">→</button>
         </div>
      </div>
    </div>
  );
}