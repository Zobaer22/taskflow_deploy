
"use client";

import React from "react";
import { useRouter } from "next/navigation";

interface TeamWorkloadItem {
  id: string;
  name: string;
  open: number;
  done: number;
}

export function TeamWorkloadBarChart({
  data,
}: {
  data: TeamWorkloadItem[];
}) {
  const router = useRouter();

  if (data.length === 0) {
    return (
      <div className="chart-wrap">
        <p
          style={{
            fontSize: 12.5,
            color: "var(--text-faint)",
            fontStyle: "italic",
          }}
        >
          Create teams to compare open vs completed tasks.
        </p>
      </div>
    );
  }

  const maxVal = Math.max(
    2,
    ...data.map((d) => Math.max(d.open, d.done))
  );

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        width: "100%",
      }}
    >
      {data.map((d) => (
        <button
          key={d.id}
          type="button"
          className="member-bar-btn"
          onClick={() => router.push(`/dashboard/teams/${d.id}`)}
        >
          <div
            className="row-between"
            style={{ fontSize: 12.5, fontWeight: 600 }}
          >
            <span style={{ color: "var(--text-primary)" }}>
              {d.name}
            </span>

            <span
              style={{
                color: "var(--text-muted)",
                fontSize: 12,
              }}
            >
              {d.open} open &bull; {d.done} done &rarr;
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            <div className="bar-track-chart" title={`Open: ${d.open}`}>
              <div
                className="bar-open"
                style={{
                  width: `${Math.round((d.open / maxVal) * 100)}%`,
                }}
              />
            </div>

            <div className="bar-track-chart" title={`Done: ${d.done}`}>
              <div
                className="bar-done"
                style={{
                  width: `${Math.round((d.done / maxVal) * 100)}%`,
                }}
              />
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
