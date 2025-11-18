import React from "react";
import { formatCurrency } from "../utils/helpers";
import { theme, Icons } from "../styles/theme";

export default function StatsCards({ stats }) {
  const s = {
    // ADICIONADO: width: "100%" para forçar a largura total
    grid: { 
        width: "100%", 
        display: "grid", 
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", // Aumentei um pouco o minmax para ficarem mais bonitos
        gap: 16, 
        marginBottom: 24 
    },
    card: { 
      background: theme.colors.surface, 
      padding: "20px 24px", 
      borderRadius: 12, 
      boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 1px 2px rgba(0,0,0,0.1)",
      display: "flex", alignItems: "flex-start", justifyContent: "space-between",
      border: `1px solid ${theme.colors.border}`
    },
    label: { fontSize: 13, color: theme.colors.subtext, fontWeight: 500, marginBottom: 4 },
    value: { fontSize: 24, fontWeight: 700, color: theme.colors.primary, letterSpacing: "-0.5px" },
    iconBox: { 
      width: 40, height: 40, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center"
    }
  };

  const StatItem = ({ label, value, icon, color }) => (
    <div style={s.card} className="animate-fade">
      <div>
        <div style={s.label}>{label}</div>
        <div style={s.value}>{value}</div>
      </div>
      <div style={{ ...s.iconBox, color: color, background: `${color}15` }}>{icon}</div>
    </div>
  );

  return (
    <div style={s.grid}>
      <StatItem label="Total Recuperável" value={formatCurrency(stats.totalRevenuePotential)} icon={<Icons.Cart />} color={theme.colors.success} />
      <StatItem label="Carrinhos Ativos" value={stats.withCart} icon={<Icons.Search />} color={theme.colors.accent} />
      <StatItem label="Com WhatsApp" value={stats.withWhats} icon={<Icons.Whatsapp />} color="#25D366" />
      <StatItem label="Já Comunicados" value={stats.contacted} icon={<Icons.Check />} color={theme.colors.warning} />
    </div>
  );
}