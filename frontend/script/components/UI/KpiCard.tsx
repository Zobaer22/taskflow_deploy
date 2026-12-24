import React from "react";
interface KpiCardProps {
  label: string;
  value: string | number;
  sub?: string;
  hint?: string;
  accentClass: string;
  icon: React.ReactNode;
  onClick?: () => void;
}
export function KpiCard({ label, value, sub, hint, accentClass, icon, onClick }: KpiCardProps) {
  const inner = (
    <>
      <span className="min-w-0" style={{ display: "block" }}>
        <span className="kpi-label" style={{ display: "block" }}>{label}</span>
        <span className="kpi-value tabular-nums" style={{ display: "block" }}>{value}</span>
        {sub && <span className="kpi-sub truncate" style={{ display: "block" }}>{sub}</span>}
        {hint && <span className="kpi-hint">{hint} &rarr;</span>}
      </span>
      <span className={`kpi-icon-box ${accentClass}`}>{icon}</span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className="kpi-card kpi-card-clickable" onClick={onClick}>
        {inner}
      </button>
    );
  }
  return <div className="kpi-card">{inner}</div>;
}