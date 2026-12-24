"use client";
import React, { useState } from "react";
import { IconChevronLeft, IconChevronRight, IconEdit, IconGrip } from "@/components/Icons";
import { PRIORITY_META, STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { formatDate, getInitials, isOverdue } from "@/lib/utils";
import { Task, TaskStatus } from "@/types";
import { TaskAttachmentBadges } from "./TaskAttachmentBadges";
interface TaskBoardViewProps {
  tasks: Task[];
  isAdmin: boolean;
  onOpenTask: (taskId: string) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onEditTask: (task: Task) => void;
}
export function TaskBoardView({
  tasks,
  isAdmin,
  onOpenTask,
  onStatusChange,
  onEditTask,
}: TaskBoardViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<TaskStatus | null>(null);
  return (
    <div className="stack-md">
      <div className="row" style={{ fontSize: 12.5, color: "var(--text-muted)", padding: "0 4px" }}>
        <IconGrip className="icon-sm" />
        <span>
          Drag &amp; drop task cards between columns, or use the <strong>&larr; / &rarr;</strong> column buttons and status menu.
        </span>
      </div>

      <div className="kanban-grid">
        {STATUS_ORDER.map((statusKey, colIdx) => {
          const meta = STATUS_META[statusKey];
          const colTasks = tasks.filter((t) => t.status === statusKey);
          const prevStatus = colIdx > 0 ? STATUS_ORDER[colIdx - 1] : null;
          const nextStatus = colIdx < STATUS_ORDER.length - 1 ? STATUS_ORDER[colIdx + 1] : null;
          return (
            <div
              key={statusKey}
              className={`kanban-col ${overCol === statusKey ? "kanban-col-over" : ""}`}
              onDragOver={(e) => {
                if (!draggingId) return;
                e.preventDefault();
                if (overCol !== statusKey) setOverCol(statusKey);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setOverCol(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId = e.dataTransfer.getData("text/plain") || draggingId;
                setOverCol(null);
                setDraggingId(null);
                if (droppedId) {
                  onStatusChange(droppedId, statusKey);
                }
              }}
            >
              <div className="kanban-col-head">
                <span className="kanban-col-title">
                  <span className={`dot ${meta.dotClass}`} />
                  {meta.label}
                </span>
                <span className="kanban-count tabular-nums">{colTasks.length}</span>
              </div>

               <div className="kanban-cards">
                {colTasks.length === 0 ? (
                  <div className="kanban-empty">Drop task here</div>
                ) : (
                  colTasks.map((task) => {
                    const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
                    const overdue = isOverdue(task);
                    return (
                      <div
                        key={task.id}
                        draggable
                        className={`kanban-card ${draggingId === task.id ? "dragging" : ""}`}
                        onDragStart={(e) => {
                          setDraggingId(task.id);
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", task.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setOverCol(null);
                        }}
                      >
                        <div className="kanban-card-top">
                          <div className="row" style={{ gap: 6, minWidth: 0 }}>
                            <IconGrip className="icon-xs" />
                            <span className={`badge ${pMeta.badgeClass}`}>{pMeta.label}</span>
                          </div>
                          <div className="row" style={{ gap: 4, flexShrink: 0 }}>
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: overdue ? 700 : 500,
                                color: overdue ? "#e11d48" : "var(--text-faint)",
                              }}
                            >
                                {overdue ? "Overdue" : formatDate(task.dueDate)}
                            </span>
                            {isAdmin && (
                              <button
                                type="button"
                                className="icon-btn icon-btn-sm icon-btn-brand"
                                style={{ padding: 4 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEditTask(task);
                                }}
                                aria-label="Edit task"
                              >
                                <IconEdit className="icon-xs" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div style={{ cursor: "pointer" }} onClick={() => onOpenTask(task.id)}>
                          <p className={`kanban-card-title ${task.status === "completed" ? "done" : ""}`}>
                            {task.title}
                          </p>
                          <p className="kanban-card-desc line-clamp-2">{task.description}</p>
                          <TaskAttachmentBadges task={task} />
                        </div>
                        <div className="kanban-card-foot">
                          <div className="row-between">
                            <div className="row" style={{ gap: 6, minWidth: 0 }}>
                              <span className={`avatar avatar-sm ${task.assigneeAvatarColor || "avatar-slate"}`}>
                                {getInitials(task.assigneeName)}
                              </span>
                              <span className="truncate" style={{ fontSize: 11.5, color: "var(--text-muted)", fontWeight: 600 }}>
                                {task.assigneeName?.split(" ")[0] || "—"}
                              </span>
                            </div>
                            <select
                              className="select select-sm"
                              style={{ width: "auto", padding: "4px 7px", fontSize: 11, fontWeight: 600 }}
                              value={task.status}
                               onChange={(e) => onStatusChange(task.id, e.target.value as TaskStatus)}
                              aria-label="Change task status"
                            >
                              {STATUS_ORDER.map((s) => (
                                <option key={s} value={s}>
                                  {STATUS_META[s].label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="kanban-move-row">
                            <button
                              type="button"
                              className="kanban-move-btn"
                              disabled={!prevStatus}
                              onClick={() => prevStatus && onStatusChange(task.id, prevStatus)}
                            >
                              <IconChevronLeft className="icon-xs" />
                              <span className="truncate">{prevStatus ? STATUS_META[prevStatus].label : "Start"}</span>
                            </button>
                            <button
                              type="button"
                              className="kanban-move-btn"
                              disabled={!nextStatus}
                              onClick={() => nextStatus && onStatusChange(task.id, nextStatus)}
                            >
                              <span className="truncate">{nextStatus ? STATUS_META[nextStatus].label : "Done"}</span>
                              <IconChevronRight className="icon-xs" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}