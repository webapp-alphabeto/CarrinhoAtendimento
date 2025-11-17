// src/App.jsx
import { useEffect, useMemo, useRef, useState } from "react";

/* ---------- Helpers (mantidos) ---------- */
function formatPhoneDisplay(row) {
  if (row?.TelefoneLimpo) return row.TelefoneLimpo;
  return row?.Phone || row?.HomePhone || row?.BusinessPhone || "";
}

function normalizePhoneForWa(raw) {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  if (digits.length === 11 || digits.length === 10) return `55${digits}`;
  return `55${digits}`;
}

function buildWhatsappLink(row, cartUrl) {
  const raw = row?.TelefoneLimpo || row?.Phone || row?.HomePhone || row?.BusinessPhone || "";
  const numero = normalizePhoneForWa(raw);
  if (!numero) return null;

  const firstName = row?.FirstName || "";
  const cart = cartUrl || row?.CartUrl || "https://www.alphabeto.com";

  // 🔥 NOVO: valor formatado
  const cartValue = row?.RCLastCartValue
    ? Number(row.RCLastCartValue).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
      })
    : null;

  const msg = `Oi ${firstName}

Valor Carrinho:${
    cartValue ? ` no valor de *${cartValue}*` : ""
  }

Recupere seu carrinho aqui: ${cart}`;

  return `https://wa.me/${numero}?text=${encodeURIComponent(msg)}`;
}

function formatCurrency(v) {
  if (v == null || v === "") return "-";
  const n = Number(v);
  if (Number.isNaN(n)) return v;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(v) {
  if (!v) return "-";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function useDebounced(value, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

/* ---------- Auth storage (object {name, role}) ---------- */
const OPERATOR_LOCAL_KEY = "painel_operador_v2";
function getStoredOperator() {
  try {
    const raw = localStorage.getItem(OPERATOR_LOCAL_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function setStoredOperator(obj) {
  try {
    if (!obj) localStorage.removeItem(OPERATOR_LOCAL_KEY);
    else localStorage.setItem(OPERATOR_LOCAL_KEY, JSON.stringify(obj));
  } catch {}
}

/* ---------- Small UI utilities ---------- */
function playDing() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = 880;
    g.gain.value = 0.0015;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    setTimeout(() => {
      o.stop();
      ctx.close();
    }, 120);
  } catch {}
}

/* ---------- App ---------- */
export default function App() {
  const [carrinhos, setCarrinhos] = useState([]);
  const [loading, setLoading] = useState(false);

  // filtros / busca
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounced(searchTerm, 300);
  const [minValue, setMinValue] = useState("");
  const [onlyWithCart, setOnlyWithCart] = useState(false);
  const [onlyWithWhatsapp, setOnlyWithWhatsapp] = useState(false);
  const [onlyNotContacted, setOnlyNotContacted] = useState(false);
  const [dateFrom, setDateFrom] = useState(""); // YYYY-MM-DD
  const [dateTo, setDateTo] = useState(""); // YYYY-MM-DD

  // UI state
  const tableRef = useRef(null);
  const prevCountRef = useRef(0);
  const autoRefreshTimerRef = useRef(null);

  // contacting state
  const [contactingIds, setContactingIds] = useState(new Set());

  // operator modal/login
  const storedOperator = getStoredOperator();
  const [operator, setOperator] = useState(storedOperator); // {name, role} or null
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [opDraftName, setOpDraftName] = useState(storedOperator?.name || "");
  const [opDraftRole, setOpDraftRole] = useState(storedOperator?.role || "");
  const [loginError, setLoginError] = useState("");

  // notification / toast
  const [toast, setToast] = useState(null);

  // sorting: {key, dir} dir: 'asc' | 'desc' | null
  const [sortBy, setSortBy] = useState({ key: null, dir: null });

  // ------------- data fetch -------------
  async function carregarCarrinhos(showError = true) {
    try {
      setLoading(true);
      const res = await fetch("/api/carrinhos");
      if (!res.ok) throw new Error("Erro ao carregar");
      const data = await res.json();
      setCarrinhos(Array.isArray(data) ? data : []);

      // notify new items
      const prev = prevCountRef.current || 0;
      const now = Array.isArray(data) ? data.length : 0;
      if (now > prev) {
        const diff = now - prev;
        const msg = `+${diff} novo(s) carrinho(s)`;
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("Novos carrinhos", { body: `${diff} novo(s) carrinho(s) disponível(is)`, icon: "/favicon.ico" });
          } catch {}
        } else {
          setToast({ id: Date.now(), text: msg });
          playDing();
          setTimeout(() => setToast(null), 1800);
        }
      }
      prevCountRef.current = now;
    } catch (err) {
      console.error(err);
      if (showError) alert("Erro ao carregar carrinhos (ver console).");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregarCarrinhos();
  }, []);

  useEffect(() => {
    if (autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current);
    autoRefreshTimerRef.current = setInterval(() => {
      carregarCarrinhos(false);
    }, 300_000); // 5 minutos
    return () => {
      if (autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current);
    };
  }, []);

  // ------------- filtering + sorting -------------
  const filtrados = useMemo(() => {
    const termo = (debouncedSearch || "").trim().toLowerCase();
    let arr = (carrinhos || []).filter((r) => {
      if (termo) {
        const nome = `${r?.FirstName || ""} ${r?.LastName || ""}`.toLowerCase();
        const email = (r?.Email || "").toLowerCase();
        if (!nome.includes(termo) && !email.includes(termo)) return false;
      }
      if (minValue) {
        const v = Number(r?.RCLastCartValue || 0);
        if (Number.isNaN(v) || v < Number(minValue)) return false;
      }
      if (onlyWithCart && !r?.CartUrl) return false;
      if (onlyWithWhatsapp) {
        const raw = r?.TelefoneLimpo || r?.Phone || r?.HomePhone || r?.BusinessPhone || "";
        if (!normalizePhoneForWa(raw)) return false;
      }
      if (onlyNotContacted) {
        if (r?.ContactedAt) return false;
      }
      // date filter: use RCLastSessionDate if present else CreatedIn
      if (dateFrom || dateTo) {
        const dateField = r?.RCLastSessionDate || r?.CreatedIn || null;
        if (!dateField) return false;
        const d = new Date(dateField);
        if (dateFrom) {
          const from = new Date(dateFrom + "T00:00:00");
          if (d < from) return false;
        }
        if (dateTo) {
          const to = new Date(dateTo + "T23:59:59");
          if (d > to) return false;
        }
      }
      return true;
    });

    // sorting
    if (sortBy.key) {
      const key = sortBy.key;
      const dir = sortBy.dir === "asc" ? 1 : -1;
      arr = arr.slice().sort((a, b) => {
        const va = (key === "Valor" ? Number(a?.RCLastCartValue || 0) : key === "UltimaSessao" ? new Date(a?.RCLastSessionDate || a?.CreatedIn || 0).getTime() : ((a?.[key] ?? a?.[key.toLowerCase?.()] ?? "") || "").toString().toLowerCase());
        const vb = (key === "Valor" ? Number(b?.RCLastCartValue || 0) : key === "UltimaSessao" ? new Date(b?.RCLastSessionDate || b?.CreatedIn || 0).getTime() : ((b?.[key] ?? b?.[key.toLowerCase?.()] ?? "") || "").toString().toLowerCase());
        if (va < vb) return -1 * dir;
        if (va > vb) return 1 * dir;
        return 0;
      });
    }

    return arr;
  }, [carrinhos, debouncedSearch, minValue, onlyWithCart, onlyWithWhatsapp, onlyNotContacted, dateFrom, dateTo, sortBy]);

  // ------------- actions -------------
  const handleCopy = (text) => {
    if (!text) return alert("Nenhum link disponível");
    navigator.clipboard.writeText(text).then(() => {
      setToast({ id: Date.now(), text: "Copiado para a área de transferência" });
      setTimeout(() => setToast(null), 1400);
    });
  };

  async function handleOpenWhatsApp(row) {
    const long = row?.CartUrl || "";
    if (!long) {
      const wa = buildWhatsappLink(row, null);
      if (!wa) return alert("Telefone inválido ou ausente para esse cliente.");
      window.open(wa, "_blank");
      return;
    }
    const wa = buildWhatsappLink(row, long);
    if (!wa) return alert("Telefone inválido ou ausente para esse cliente.");
    window.open(wa, "_blank");
  }

  async function markAsContacted(row) {
    if (!row?.MasterDataId) return alert("Registro sem MasterDataId.");

    const op = operator || getStoredOperator();
    if (!op || !op.name) {
      setShowLoginModal(true);
      setToast({ id: Date.now(), text: "Faça login para registrar o contato" });
      setTimeout(() => setToast(null), 2000);
      return;
    }

    setContactingIds((s) => {
      const copy = new Set(s);
      copy.add(row.MasterDataId);
      return copy;
    });

    try {
      const res = await fetch("/.netlify/functions/mark-contacted", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ MasterDataId: row.MasterDataId, ContactedBy: `${op.name}${op.role ? " — " + op.role : ""}` }),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        console.warn("mark-contacted failed", res.status, txt);
        throw new Error("Falha ao marcar como comunicado.");
      }

      const data = await res.json();
      const updated = data.record || null;
      if (updated) {
        setCarrinhos((prev) => prev.map((p) => (String(p.MasterDataId) === String(updated.MasterDataId) ? { ...p, ...updated } : p)));
      } else {
        setCarrinhos((prev) =>
          prev.map((p) =>
            String(p.MasterDataId) === String(row.MasterDataId)
              ? { ...p, ContactedAt: new Date().toISOString(), ContactedBy: `${op.name}${op.role ? " — " + op.role : ""}` }
              : p
          )
        );
      }
      setToast({ id: Date.now(), text: "Marcado como comunicado" });
      setTimeout(() => setToast(null), 1800);
    } catch (err) {
      console.error("Erro ao marcar como comunicado:", err);
      alert("Erro ao marcar como comunicado (ver console).");
    } finally {
      setContactingIds((s) => {
        const copy = new Set(s);
        copy.delete(row.MasterDataId);
        return copy;
      });
    }
  }

  // ------------- operator modal -------------
  function saveOperatorFromModal() {
    setLoginError("");
    const name = (opDraftName || "").trim();
    const role = (opDraftRole || "").trim();
    if (name.length < 2) {
      setLoginError("Nome deve ter pelo menos 2 caracteres.");
      return;
    }
    const obj = { name, role };
    setStoredOperator(obj);
    setOperator(obj);
    setShowLoginModal(false);
    setToast({ id: Date.now(), text: `Bem-vindo(a), ${name}` });
    setTimeout(() => setToast(null), 1600);
  }
  function logoutOperator() {
    setStoredOperator(null);
    setOperator(null);
    setOpDraftName("");
    setOpDraftRole("");
    setToast({ id: Date.now(), text: "Logout efetuado" });
    setTimeout(() => setToast(null), 1200);
  }

  async function askNotificationPermission() {
    if (!("Notification" in window)) {
      setToast({ id: Date.now(), text: "Notificações não suportadas neste navegador" });
      setTimeout(() => setToast(null), 1600);
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        setToast({ id: Date.now(), text: "Notificações ativadas" });
      } else {
        setToast({ id: Date.now(), text: "Notificações não autorizadas" });
      }
      setTimeout(() => setToast(null), 1600);
    } catch {
      setToast({ id: Date.now(), text: "Erro ao pedir permissão" });
      setTimeout(() => setToast(null), 1600);
    }
  }

  // ------------- sorting UI helper -------------
  function toggleSort(key) {
    setSortBy((s) => {
      if (s.key !== key) return { key, dir: "asc" };
      if (s.dir === "asc") return { key, dir: "desc" };
      return { key: null, dir: null };
    });
  }

  // ------------- stats -------------
  const stats = useMemo(() => {
    const total = carrinhos.length;
    const withCart = carrinhos.filter((c) => c?.CartUrl).length;
    const withWhats = carrinhos.filter((c) => {
      const raw = c?.TelefoneLimpo || c?.Phone || c?.HomePhone || c?.BusinessPhone || "";
      return !!normalizePhoneForWa(raw);
    }).length;
    const contacted = carrinhos.filter((c) => c?.ContactedAt).length;
    const values = carrinhos.map((c) => Number(c?.RCLastCartValue || 0));
    const totalRevenuePotential = values.reduce((s, v) => s + (Number.isNaN(v) ? 0 : v), 0);
    const avg = total ? totalRevenuePotential / total : 0;
    return {
      total,
      withCart,
      withWhats,
      contacted,
      totalRevenuePotential,
      avg,
    };
  }, [carrinhos]);

  const total = carrinhos.length;
  const shown = filtrados.length;

  /* ---------- Styles (kept concise) ---------- */
  const styles = {
    page: { minHeight: "100vh", margin: 0, padding: 24, fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial", background: "#f5f7fb", color: "#222" },
    container: { maxWidth: 1280, margin: "0 auto" },
    header: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 18 },
    title: { margin: 0, fontSize: 22, fontWeight: 700, color: "#0b2545" },
    subtitle: { margin: "6px 0 0", color: "#6b7280", fontSize: 13 },
    controls: { display: "flex", gap: 8, alignItems: "center" },
    btnPrimary: { background: "#ff7a00", color: "#fff", border: "none", padding: "10px 14px", borderRadius: 10, cursor: "pointer", fontWeight: 700 },
    infoBadge: { background: "#fff", borderRadius: 8, padding: "6px 10px", boxShadow: "0 2px 8px rgba(0,0,0,0.06)", fontSize: 13, color: "#333" },

    modalOverlay: { position: "fixed", inset: 0, background: "rgba(11,18,35,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 },
    modalCard: { width: "min(640px, 96%)", background: "#fff", borderRadius: 12, padding: 20, boxShadow: "0 20px 50px rgba(11,18,35,0.25)" },
    modalTitle: { margin: 0, fontSize: 18, color: "#0b2545", marginBottom: 8 },
    modalDesc: { margin: 0, fontSize: 13, color: "#6b7280", marginBottom: 12 },

    miniDashWrap: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 14 },
    statCard: { background: "#fff", padding: 12, borderRadius: 10, boxShadow: "0 6px 18px rgba(12,18,26,0.04)", display: "flex", flexDirection: "column", gap: 6 },
    statLabel: { fontSize: 12, color: "#6b7280" },
    statValue: { fontSize: 18, fontWeight: 800, color: "#111" },

    filters: { display: "flex", gap: 12, alignItems: "center", padding: 14, background: "#fff", borderRadius: 10, boxShadow: "0 4px 14px rgba(0,0,0,0.04)", marginBottom: 14, flexWrap: "wrap" },
    input: { padding: "8px 10px", borderRadius: 8, border: "1px solid #e6e9ee", minWidth: 220 },
    smallInput: { padding: "8px 10px", borderRadius: 8, border: "1px solid #e6e9ee", width: 140 },

    tableWrap: { background: "#fff", borderRadius: 10, boxShadow: "0 6px 20px rgba(12,18,26,0.06)", overflow: "hidden" },
    table: { width: "100%", borderCollapse: "collapse", fontSize: 14 },
    th: { textAlign: "left", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.6, padding: "12px 14px", color: "#6b7280", borderBottom: "1px solid #eef2f6", cursor: "pointer", userSelect: "none" },
    td: { padding: "12px 14px", borderBottom: "1px solid #f3f4f6", verticalAlign: "middle", color: "#222" },
    rowEven: { background: "#fff" },
    rowOdd: { background: "#fbfcfd" },
    namePrimary: { fontWeight: 700, color: "#111", fontSize: 15 },
    metaSmall: { fontSize: 12, color: "#8b9099", marginTop: 6 },
    btnCart: { background: "#ff7a00", color: "#fff", borderRadius: 8, padding: "6px 10px", border: "none", cursor: "pointer", fontWeight: 700 },
    btnCopy: { background: "#6b7280", color: "#fff", borderRadius: 8, padding: "6px 10px", border: "none", cursor: "pointer" },
    btnWa: { background: "#25D366", color: "#fff", borderRadius: 8, padding: "6px 10px", border: "none", cursor: "pointer", fontWeight: 700 },
    smallTxt: { fontSize: 12, color: "#6b7280" },
    footer: { marginTop: 12, color: "#6b7280", fontSize: 13, display: "flex", justifyContent: "space-between" },
    badgeContacted: { display: "inline-block", background: "#e6ffef", color: "#04653a", padding: "6px 10px", borderRadius: 8, fontWeight: 700, fontSize: 12 },

    toast: { position: "fixed", right: 20, bottom: 20, background: "#111", color: "#fff", padding: "10px 14px", borderRadius: 10, boxShadow: "0 8px 30px rgba(0,0,0,0.2)", zIndex: 99999, fontSize: 14 }
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* Header */}
        <header style={styles.header}>
          <div>
            <h1 style={styles.title}>Painel de Carrinhos Abandonados</h1>
            <div style={styles.subtitle}>Envie mensagens via WhatsApp e registre contato.</div>
          </div>

          <div style={styles.controls}>
            <div style={styles.infoBadge}>
              <strong>{shown}</strong> / {total} registros
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {operator ? (
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 700 }}>{operator.name}{operator.role ? ` • ${operator.role}` : ""}</div>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>Identificado localmente</div>
                </div>
              ) : (
                <div style={{ fontSize: 13, color: "#6b7280" }}>Não identificado</div>
              )}

              <button onClick={() => setShowLoginModal(true)} style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e6e9ee", background: "#fff", cursor: "pointer" }}>
                {operator ? "Editar perfil" : "Fazer login"}
              </button>

              {operator && (
                <button onClick={logoutOperator} style={{ padding: "8px 10px", borderRadius: 8, border: "none", background: "#fff", cursor: "pointer" }}>
                  Sair
                </button>
              )}

              <button style={{ ...styles.btnPrimary, marginLeft: 8 }} onClick={carregarCarrinhos} disabled={loading}>
                {loading ? "Atualizando..." : "Atualizar"}
              </button>
            </div>
          </div>
        </header>

        {/* Mini-dashboard */}
        <div style={styles.miniDashWrap}>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Total</div>
            <div style={styles.statValue}>{stats.total}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Com carrinho</div>
            <div style={styles.statValue}>{stats.withCart}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Com WhatsApp</div>
            <div style={styles.statValue}>{stats.withWhats}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Comunicados</div>
            <div style={styles.statValue}>{stats.contacted}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Potencial receita</div>
            <div style={styles.statValue}>{formatCurrency(stats.totalRevenuePotential)}</div>
          </div>
        </div>

        {/* Filters */}
        <section style={styles.filters}>
          <input style={styles.input} placeholder="Buscar por nome ou e-mail..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          <input style={styles.smallInput} type="number" min="0" placeholder="Valor mínimo (R$)" value={minValue} onChange={(e) => setMinValue(e.target.value)} />

          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" checked={onlyWithCart} onChange={(e) => setOnlyWithCart(e.target.checked)} />
            <span style={{ color: "#444", fontSize: 13 }}>Somente com carrinho</span>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" checked={onlyWithWhatsapp} onChange={(e) => setOnlyWithWhatsapp(e.target.checked)} />
            <span style={{ color: "#444", fontSize: 13 }}>Somente com WhatsApp</span>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" checked={onlyNotContacted} onChange={(e) => setOnlyNotContacted(e.target.checked)} />
            <span style={{ color: "#444", fontSize: 13 }}>Somente não comunicados</span>
          </label>

          <div style={{ display: "flex", gap: 8, alignItems: "center", marginLeft: 8 }}>
            <div style={{ fontSize: 13, color: "#444" }}>De</div>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e6e9ee" }} />
            <div style={{ fontSize: 13, color: "#444" }}>Até</div>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e6e9ee" }} />
          </div>

          <div style={{ marginLeft: "auto", fontSize: 13, color: "#777" }}>
            Dica: filtre por data da última sessão. Permita notificações para alertas.
            <button onClick={askNotificationPermission} style={{ marginLeft: 8, padding: "6px 8px", borderRadius: 8, border: "1px solid #e6e9ee" }}>
              Ativar notificações
            </button>
          </div>
        </section>

        {/* Table */}
        <div style={{ marginTop: 8 }}>
          {filtrados.length === 0 && !loading ? (
            <div style={{ padding: 22, background: "#fff", borderRadius: 10, textAlign: "center", color: "#6b7280" }}>Nenhum registro encontrado com os filtros atuais.</div>
          ) : (
            <div style={styles.tableWrap}>
              <table ref={tableRef} style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th} onClick={() => toggleSort("Cliente")}>
                      Cliente {sortBy.key === "Cliente" ? (sortBy.dir === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th style={styles.th} onClick={() => toggleSort("Email")}>
                      E-mail {sortBy.key === "Email" ? (sortBy.dir === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th style={styles.th}>Telefone</th>
                    <th style={{ ...styles.th, textAlign: "right" }} onClick={() => toggleSort("Valor")}>
                      Valor {sortBy.key === "Valor" ? (sortBy.dir === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th style={styles.th} onClick={() => toggleSort("UltimaSessao")}>
                      Última sessão {sortBy.key === "UltimaSessao" ? (sortBy.dir === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th style={styles.th}>Carrinho</th>
                    <th style={styles.th} onClick={() => toggleSort("Document")}>
                      Documento {sortBy.key === "Document" ? (sortBy.dir === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th style={styles.th}>Comunicado</th>
                    <th style={styles.th}>Ações</th>
                  </tr>
                </thead>

                <tbody>
                  {filtrados.map((row, idx) => {
                    const even = idx % 2 === 0;
                    const phoneDisplay = formatPhoneDisplay(row);
                    const long = row?.CartUrl || "";
                    const isContacting = contactingIds.has(row?.MasterDataId);
                    const documentValue = row?.Document || row?.document || "";

                    return (
                      <tr key={row?.MasterDataId || idx} style={even ? styles.rowEven : styles.rowOdd}>
                        <td style={styles.td}>
                          <div style={styles.namePrimary}>{row?.FirstName || "-"} {row?.LastName || ""}</div>
                          <div style={styles.metaSmall}>{(row?.MasterDataId || "").slice(0, 36)}</div>
                        </td>

                        <td style={styles.td}>{row?.Email || "-"}</td>

                        <td style={styles.td}>{phoneDisplay || <span style={{ color: "#9aa0a6" }}>—</span>}</td>

                        <td style={{ ...styles.td, textAlign: "right", fontWeight: 700 }}>{formatCurrency(row?.RCLastCartValue)}</td>

                        <td style={styles.td}>{formatDate(row?.RCLastSessionDate || row?.CreatedIn)}</td>

                        <td style={{ ...styles.td, textAlign: "center" }}>
                          {long ? (
                            <div style={{ display: "flex", gap: 8, justifyContent: "center", alignItems: "center" }}>
                              <a style={styles.btnCart} href={long} target="_blank" rel="noreferrer">Ver carrinho</a>
                              <button style={styles.btnCopy} onClick={() => handleCopy(long)}>Copiar</button>
                            </div>
                          ) : (
                            <span style={styles.smallTxt}>Sem carrinho</span>
                          )}
                        </td>

                        <td style={styles.td}>{documentValue || <span style={{ color: "#9aa0a6" }}>—</span>}</td>

                        <td style={{ ...styles.td, textAlign: "center" }}>
                          {row?.ContactedAt ? (
                            <div>
                              <span style={styles.badgeContacted}>Comunicado</span>
                              <div style={{ fontSize: 12, color: "#6b7280", marginTop: 6 }}>{row?.ContactedBy || "-"}</div>
                              <div style={{ fontSize: 11, color: "#9aa0a6" }}>{formatDate(row?.ContactedAt)}</div>
                            </div>
                          ) : (
                            <div>
                              <button style={{ ...styles.btnCart, background: "#0ea5a4" }} onClick={() => markAsContacted(row)} disabled={isContacting} title={operator ? `Marcar comunicado como ${operator.name}` : "Você precisa fazer login primeiro"}>
                                {isContacting ? "Registrando..." : "Marcar comunicado"}
                              </button>
                            </div>
                          )}
                        </td>

                        <td style={{ ...styles.td, textAlign: "center" }}>
                          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                            <button style={styles.btnWa} onClick={() => handleOpenWhatsApp(row)}>Abrir WhatsApp</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={styles.footer}>
          <div>Painel Alphabeto • {new Date().toLocaleString("pt-BR")}</div>
          <div style={{ color: "#9aa0a6" }}>Total: {total} • Exibidos: {shown}</div>
        </div>
      </div>

      {/* Login Modal */}
      {showLoginModal && (
        <div style={styles.modalOverlay} onMouseDown={() => setShowLoginModal(false)}>
          <div style={styles.modalCard} onMouseDown={(e) => e.stopPropagation()}>
            <h3 style={styles.modalTitle}>{operator ? "Editar perfil" : "Identifique-se"}</h3>
            <p style={styles.modalDesc}>Coloque seu nome (ex.: João) e, opcionalmente, uma sigla/cargo (ex.: LEO-OMNI). Isso será gravado ao marcar "Comunicado".</p>

            <div style={{ display: "grid", gap: 10 }}>
              <label style={{ fontSize: 13, color: "#374151" }}>
                Nome
                <input value={opDraftName} onChange={(e) => setOpDraftName(e.target.value)} style={{ width: "100%", padding: 10, marginTop: 6, borderRadius: 8, border: "1px solid #e6e9ee" }} />
              </label>

              <label style={{ fontSize: 13, color: "#374151" }}>
                Cargo / Sigla (opcional)
                <input value={opDraftRole} onChange={(e) => setOpDraftRole(e.target.value)} style={{ width: "100%", padding: 10, marginTop: 6, borderRadius: 8, border: "1px solid #e6e9ee" }} />
              </label>

              {loginError && <div style={{ color: "#b91c1c", fontSize: 13 }}>{loginError}</div>}

              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 6 }}>
                <button onClick={() => { setShowLoginModal(false); setLoginError(""); }} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e6e9ee", background: "#fff" }}>
                  Cancelar
                </button>

                <button onClick={saveOperatorFromModal} style={{ padding: "8px 12px", borderRadius: 8, background: "#10b981", color: "#fff", border: "none" }}>
                  Salvar e identificar
                </button>

                <button onClick={askNotificationPermission} style={{ padding: "8px 12px", borderRadius: 8, background: "#f3f4f6", border: "1px solid #e6e9ee" }}>
                  Ativar notificações
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && <div style={styles.toast}>{toast.text}</div>}
    </div>
  );
}