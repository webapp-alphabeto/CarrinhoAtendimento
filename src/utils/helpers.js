import { useEffect, useState } from "react";

export function formatPhoneDisplay(row) {
  if (row?.TelefoneLimpo) return row.TelefoneLimpo;
  return row?.Phone || row?.HomePhone || row?.BusinessPhone || "";
}

export function normalizePhoneForWa(raw) {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  if (digits.length === 11 || digits.length === 10) return `55${digits}`;
  return `55${digits}`;
}

export function buildWhatsappLink(row, cartUrl) {
  const raw = row?.TelefoneLimpo || row?.Phone || row?.HomePhone || row?.BusinessPhone || "";
  const numero = normalizePhoneForWa(raw);
  if (!numero) return null;

  const firstName = row?.FirstName || "";
  const cart = cartUrl || row?.CartUrl || "https://www.alphabeto.com";

  const cartValue = row?.RCLastCartValue
    ? Number(row.RCLastCartValue).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
      })
    : null;

  const msg = `Oi ${firstName}

Valor Carrinho:${cartValue ? ` no valor de *${cartValue}*` : ""} 

Recupere seu carrinho aqui: ${cart}`;

  return `https://wa.me/${numero}?text=${encodeURIComponent(msg)}`;
}

export function formatCurrency(v) {
  if (v == null || v === "") return "-";
  const n = Number(v);
  if (Number.isNaN(n)) return v;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatDate(v) {
  if (!v) return "-";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function useDebounced(value, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export function playDing() {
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

// Helper simples para pegar data YYYY-MM-DD local
export function getLocalDate() {
  const d = new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return (new Date(d - offset)).toISOString().slice(0, 10);
}