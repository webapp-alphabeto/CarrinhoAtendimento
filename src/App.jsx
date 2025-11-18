import { useEffect, useMemo, useRef, useState } from "react";
// Importações de utilitários
import { normalizePhoneForWa, buildWhatsappLink, useDebounced, playDing, getLocalDate } from "./utils/helpers";

// Importações de componentes (mantendo a estrutura original)
import StatsCards from "./components/StatsCards";
import Filters from "./components/Filters";
import CartTable from "./components/CartTable";
import LoginModal from "./components/LoginModal";
import { theme, GlobalStyles, Icons } from "./styles/theme";

const OPERATOR_LOCAL_KEY = "painel_operador_v2";

function getStoredOperator() {
  try { return JSON.parse(localStorage.getItem(OPERATOR_LOCAL_KEY)); } catch { return null; }
}

// A função convertToCSV NÃO é mais necessária aqui, pois foi movida para CartTable.js
// A função handleExport NÃO é mais necessária aqui

export default function App() {
  // --- Estados ---
  const [carrinhos, setCarrinhos] = useState([]);
  const [loading, setLoading] = useState(false);
  const prevCountRef = useRef(0);
  const autoRefreshTimerRef = useRef(null);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounced(searchTerm, 300);
  const [minValue, setMinValue] = useState("");
  const [onlyWithCart, setOnlyWithCart] = useState(false);
  const [onlyWithWhatsapp, setOnlyWithWhatsapp] = useState(false);
  const [onlyNotContacted, setOnlyNotContacted] = useState(false);

  const [dateFrom, setDateFrom] = useState(getLocalDate());
  const [dateTo, setDateTo] = useState(getLocalDate());

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);

  const [operator, setOperator] = useState(getStoredOperator());
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [opDraftName, setOpDraftName] = useState(operator?.name || "");
  const [opDraftRole, setOpDraftRole] = useState(operator?.role || "");
  const [loginError, setLoginError] = useState("");

  const [contactingIds, setContactingIds] = useState(new Set());
  const [toast, setToast] = useState(null);
  const [sortBy, setSortBy] = useState({ key: null, dir: null });

  // --- Lógica ---
  async function carregarCarrinhos(showError = true) {
    try {
      setLoading(true);
      const url = `/.netlify/functions/carrinhos?from=${dateFrom}&to=${dateTo}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Erro ${res.status}: API indisponível.`);
      
      const data = await res.json();
      setCarrinhos(Array.isArray(data) ? data : []);
      
      const now = Array.isArray(data) ? data.length : 0;
      if (!loading && now > prevCountRef.current) {
        setToast({ id: Date.now(), text: "Novos carrinhos encontrados" });
        playDing();
      }
      prevCountRef.current = now;
    } catch (err) {
      console.error(err);
      if (showError) alert("Erro ao carregar: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregarCarrinhos();
    if(autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current); 
    autoRefreshTimerRef.current = setInterval(() => carregarCarrinhos(false), 300_000);
    return () => clearInterval(autoRefreshTimerRef.current);
  }, [dateFrom, dateTo]); 

  const filtrados = useMemo(() => {
    const termo = (debouncedSearch || "").trim().toLowerCase();
    let arr = (carrinhos || []).filter((r) => {
      if (termo) {
        const nome = `${r?.FirstName || ""} ${r?.LastName || ""}`.toLowerCase();
        const email = (r?.Email || "").toLowerCase();
        const doc = (r?.Document || "").toLowerCase(); 
        if (!nome.includes(termo) && !email.includes(termo) && !doc.includes(termo)) return false;
      }
      if (minValue && (Number(r?.RCLastCartValue || 0) < Number(minValue))) return false;
      if (onlyWithCart && !r?.CartUrl) return false;
      if (onlyWithWhatsapp && !normalizePhoneForWa(r?.TelefoneLimpo)) return false;
      if (onlyNotContacted && r?.ContactedAt) return false;
      return true;
    });

    if (sortBy.key) {
      const key = sortBy.key;
      const dir = sortBy.dir === "asc" ? 1 : -1;
      arr.sort((a, b) => {
        let va = a[key], vb = b[key];
        if(key === "Valor") { va = Number(a.RCLastCartValue||0); vb = Number(b.RCLastCartValue||0); }
        else if(key === "UltimaSessao") { va = new Date(a.RCLastSessionDate||a.CreatedIn).getTime(); vb = new Date(b.RCLastSessionDate||b.CreatedIn).getTime(); }
        else if(key === "Document") { va = (a.Document||"").toString().toLowerCase(); vb = (b.Document||"").toString().toLowerCase(); }
        else { va = (a[key]||"").toString().toLowerCase(); vb = (b[key]||"").toString().toLowerCase(); } 
        
        if (va < vb) return -1 * dir;
        if (va > vb) return 1 * dir;
        return 0;
      });
    }
    return arr;
  }, [carrinhos, debouncedSearch, minValue, onlyWithCart, onlyWithWhatsapp, onlyNotContacted, sortBy]);

  useEffect(() => setCurrentPage(1), [filtrados.length]);

  const handleCopy = (text) => { navigator.clipboard.writeText(text).then(() => setToast({id: Date.now(), text: "Copiado!"})); setTimeout(() => setToast(null), 2000); };
  const handleOpenWhatsApp = (row) => { const url = buildWhatsappLink(row, row.CartUrl); if(url) window.open(url, "_blank"); else alert("Telefone inválido"); };
  
  const markAsContacted = async (row) => {
     if(!operator) return setShowLoginModal(true);
     setContactingIds(s => new Set(s).add(row.MasterDataId));
     try {
        const res = await fetch("/.netlify/functions/mark-contacted", { method: "POST", body: JSON.stringify({ MasterDataId: row.MasterDataId, ContactedBy: operator.name }) });
        if(res.ok) {
           setCarrinhos(prev => prev.map(p => String(p.MasterDataId) === String(row.MasterDataId) ? {...p, ContactedAt: new Date().toISOString(), ContactedBy: operator.name} : p));
           setToast({id: Date.now(), text: "Salvo!"});
        } else { throw new Error(); }
     } catch { alert("Erro ao salvar."); }
     setContactingIds(s => { const n = new Set(s); n.delete(row.MasterDataId); return n; });
     setTimeout(() => setToast(null), 2000);
  };

  const saveOperator = () => { 
     const obj = {name: opDraftName, role: opDraftRole}; 
     localStorage.setItem(OPERATOR_LOCAL_KEY, JSON.stringify(obj)); 
     setOperator(obj); setShowLoginModal(false); 
  };
  const logout = () => { localStorage.removeItem(OPERATOR_LOCAL_KEY); setOperator(null); };
  const askPermission = () => { if("Notification" in window) Notification.requestPermission(); };
  
  const stats = useMemo(() => {
    const total = carrinhos.length;
    const withCart = carrinhos.filter(c => c?.CartUrl).length;
    const withWhats = carrinhos.filter(c => normalizePhoneForWa(c?.TelefoneLimpo)).length;
    const contacted = carrinhos.filter(c => c?.ContactedAt).length;
    const totalRevenuePotential = carrinhos.reduce((s, c) => s + (Number(c?.RCLastCartValue) || 0), 0);
    return { total, withCart, withWhats, contacted, totalRevenuePotential };
  }, [carrinhos]);

  // --- ESTILOS AJUSTADOS PARA OCUPAR A TELA TODA ---
  const s = {
    header: { 
      width: "100%",
      background: theme.colors.surface, 
      padding: "12px 24px", 
      borderBottom: `1px solid ${theme.colors.border}`, 
      display: "flex", 
      justifyContent: "space-between", 
      alignItems: "center", 
      flexWrap: "wrap",
      gap: "16px",
      position: "sticky", 
      top: 0, 
      zIndex: 100, 
      boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
      boxSizing: "border-box" 
    },
    brand: { fontSize: 18, fontWeight: 700, color: theme.colors.primary, display: "flex", alignItems: "center", gap: 10, whiteSpace: "nowrap" },
    
    container: { 
      width: "100%",
      minHeight: "calc(100vh - 70px)", 
      boxSizing: "border-box",
      padding: "20px", 
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch" 
    },
    userArea: { display: "flex", alignItems: "center", gap: 16, marginLeft: "auto" },
    primaryBtn: { background: theme.colors.primary, color: "white", border: "none", padding: "8px 16px", borderRadius: 8, cursor: "pointer", fontWeight: 600, fontSize: 14, display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap" },
    
    tableWrapper: {
      flex: 1, 
      width: "100%", 
      display: "flex", 
      flexDirection: "column",
      marginTop: 16
    },
    toast: { position: "fixed", bottom: 24, right: 24, background: theme.colors.primary, color: "white", padding: "12px 24px", borderRadius: 8, boxShadow: "0 10px 30px rgba(0,0,0,0.2)", zIndex: 9999, fontWeight: 500 }
  };

  return (
    <>
      <GlobalStyles />
      <style>{`
        html, body { width: 100%; margin: 0; padding: 0; overflow-x: hidden; }
        #root { width: 100%; min-height: 100vh; display: flex; flex-direction: column; }
        @media (max-width: 900px) {
            header { flex-direction: column; align-items: flex-start !important; }
            header > div { width: 100%; justify-content: space-between; }
            header > div:last-child { margin-left: 0 !important; }
        }
      `}</style>

      <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        <header style={s.header}>
          <div style={s.brand}>
             <div style={{width: 32, height: 32, background: theme.colors.accent, borderRadius: 6, display:"grid", placeItems:"center", color:"white"}}><Icons.Cart /></div>
             <span>Alphabeto Recovery</span>
          </div>
          <div style={s.userArea}>
            {/* O BOTÃO DE EXPORTAR TODOS OS DADOS FOI REMOVIDO DAQUI */}
            
            {operator ? (
              <div style={{textAlign: "right", lineHeight: 1.2}}>
                <div style={{fontSize: 13, fontWeight: 600, color: theme.colors.primary}}>{operator.name}</div>
                <div onClick={logout} style={{fontSize: 11, color: theme.colors.danger, cursor: "pointer", fontWeight: 500}}>Sair</div>
              </div>
            ) : (
              <button onClick={() => setShowLoginModal(true)} style={{background:"none", border:"none", color: theme.colors.accent, fontWeight: 600, cursor: "pointer"}}>Entrar</button>
            )}
            <button onClick={() => carregarCarrinhos()} style={s.primaryBtn} disabled={loading} className="btn-hover">
              <Icons.Refresh /> {loading ? "..." : "Atualizar"}
            </button>
          </div>
        </header>

        <main style={s.container}>
          <div style={{width: "100%"}}>
             <StatsCards stats={stats} />
          </div>
          
          <div style={{width: "100%"}}>
             <Filters 
               searchTerm={searchTerm} setSearchTerm={setSearchTerm} minValue={minValue} setMinValue={setMinValue}
               onlyWithCart={onlyWithCart} setOnlyWithCart={setOnlyWithCart} onlyWithWhatsapp={onlyWithWhatsapp} setOnlyWithWhatsapp={setOnlyWithWhatsapp}
               onlyNotContacted={onlyNotContacted} setOnlyNotContacted={setOnlyNotContacted}
               dateFrom={dateFrom} setDateFrom={setDateFrom} dateTo={dateTo} setDateTo={setDateTo}
               askNotificationPermission={askPermission}
             />
          </div>

          <div style={s.tableWrapper}>
             <CartTable 
                data={filtrados}
                sortBy={sortBy} toggleSort={(k) => setSortBy(s => s.key !== k ? {key: k, dir: 'asc'} : {key: k, dir: s.dir === 'asc' ? 'desc' : 'asc'})}
                contactingIds={contactingIds}
                handleCopy={handleCopy} handleOpenWhatsApp={handleOpenWhatsApp} markAsContacted={markAsContacted}
                operator={operator}
                currentPage={currentPage} setCurrentPage={setCurrentPage} itemsPerPage={itemsPerPage} setItemsPerPage={setItemsPerPage}
                setToast={setToast} // PASSANDO A FUNÇÃO setToast PARA O CARTTABLE
             />
          </div>
          
          <div style={{marginTop: 10, textAlign: "center", color: theme.colors.subtext, fontSize: 12}}>
             Exibindo {filtrados.length} registros de {stats.total} carregados
          </div>
        </main>

        <LoginModal 
          show={showLoginModal} onClose={() => setShowLoginModal(false)} onSave={saveOperator}
          operator={operator} opDraftName={opDraftName} setOpDraftName={setOpDraftName}
          opDraftRole={opDraftRole} setOpDraftRole={setOpDraftRole} loginError={loginError} setLoginError={setLoginError}
        />

        {toast && <div style={s.toast} className="animate-fade">{toast.text}</div>}
      </div>
    </>
  );
}