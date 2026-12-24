import React from "react";
import { evaluatePasswordStrength } from "@/lib/utils";
export function PasswordStrength({ password }: { password: string }) {
  const res = evaluatePasswordStrength(password);
  return (
    <div className="pw-meter">
      <div className="pw-track">
        <div
          className={`pw-fill ${res.colorClass}`}
          style={{ width: `${res.pct}%` }}
        />
      </div>
      <span className={`pw-label ${res.colorClass}`}>{res.label}</span>
    </div>
  );
}