"use client";
import React from "react";
import { STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { TaskStatus } from "@/types";
interface StatusDonutChartProps {
  breakdown: Record<TaskStatus, number>;
}
export function StatusDonutChart({ breakdown }: StatusDonutChartProps) {
  const total = STATUS_ORDER.reduce((sum, key) => sum + (breakdown[key] || 0), 0);
  const size = 200;
  const stroke = 26;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const segments = STATUS_ORDER.map((key) => ({
    key,
    label: STATUS_META[key].label,
    value: breakdown[key] || 0,
    color: STATUS_META[key].hex,
  })).filter((s) => s.value > 0);
  let cumulativeOffset = 0;
  return (
    <div className="chart-wrap">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Tasks by status donut chart, ${total} total tasks`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth={stroke}
        />
        {total > 0 &&
          segments.map((seg) => {
            const frac = seg.value / total;
            const dash = frac * circumference;
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += dash;
            return (
              <circle
                key={seg.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={stroke}
                strokeDasharray={`${Math.max(0, dash - 2)} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              >
                <title>{`${seg.label}: ${seg.value}`}</title>
              </circle>
            );
          })}
        <text
          x="50%"
          y="46%"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="30"
          fontWeight="800"
          fill="var(--text-primary)"
        >
            {total}
        </text>
        <text
          x="50%"
          y="59%"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="11"
          fontWeight="700"
          letterSpacing="0.06em"
          fill="var(--text-muted)"
        >
          {total === 1 ? "TASK" : "TASKS"}
        </text>
      </svg>
    </div>
  );
}