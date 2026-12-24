
"use client";

import React from "react";
import { IconEdit, IconTrash } from "@/components/Icons";
import { PRIORITY_META, STATUS_META, STATUS_ORDER } from "@/lib/constants";
import {
  formatDate,
  getInitials,
  getTeamColor,
  isOverdue,
} from "@/lib/utils";
import { Task, TaskStatus } from "@/types";
import { TaskAttachmentBadges } from "./TaskAttachmentBadges";

interface TaskListViewProps {
  tasks: Task[];
  isAdmin: boolean;
  onOpenTask: (taskId: string) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

export function TaskListView({
  tasks,
  isAdmin,
  onOpenTask,
  onStatusChange,
  onEditTask,
  onDeleteTask,
}: TaskListViewProps) {
  if (tasks.length === 0) {
    return (
      <div className="card-dashed empty-state">
        <p style={{ margin: 0, fontWeight: 700, fontSize: 14 }}>
          No tasks match your filters.
        </p>
        <p
          style={{
            margin: 0,
            fontSize: 12.5,
            color: "var(--text-muted)",
          }}
        >
          {isAdmin
            ? "Try clearing filters or assign a new task."
            : "New tasks assigned by your admin will appear here."}
        </p>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="table-responsive">
        <table>
          <thead>
            <tr>
              <th>Task</th>
              <th>Assignee</th>
              <th>Team</th>
              <th>Priority</th>
              <th>Due Date</th>
              <th>Status</th>
              {isAdmin && <th className="text-right">Action</th>}
            </tr>
          </thead>

          <tbody>
            {tasks.map((task) => {
              const pMeta =
                PRIORITY_META[task.priority] || PRIORITY_META.medium;
              const overdue = isOverdue(task);

              return (
                <tr key={task.id}>
                  <td
                    style={{ maxWidth: 300, cursor: "pointer" }}
                    onClick={() => onOpenTask(task.id)}
                  >
                    <p
                      className="truncate"
                      style={{
                        margin: 0,
                        fontWeight: 700,
                        textDecoration:
                          task.status === "completed"
                            ? "line-through"
                            : undefined,
                        opacity: task.status === "completed" ? 0.6 : 1,
                      }}
                    >
                      {task.title}
                    </p>

                    <p
                      className="truncate"
                      style={{
                        margin: "2px 0 0",
                        fontSize: 12,
                        color: "var(--text-muted)",
                      }}
                    >
                      {task.description}
                    </p>

                    <TaskAttachmentBadges task={task} />
                  </td>

                  <td>
                    <div className="row">
                      <span
                        className={`avatar avatar-md ${
                          task.assigneeAvatarColor || "avatar-slate"
                        }`}
                      >
                        {getInitials(task.assigneeName)}
                      </span>

                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {task.assigneeName || "Unassigned"}
                      </span>
                    </div>
                  </td>

                  <td>
                    {task.teamName ? (
                      <span
                        className={`badge ${
                          getTeamColor(task.teamColor).badgeClass
                        }`}
                      >
                        {task.teamName}
                      </span>
                    ) : (
                      <span style={{ color: "var(--text-faint)" }}>
                        &mdash;
                      </span>
                    )}
                  </td>

                  <td>
                    <span className={`badge ${pMeta.badgeClass}`}>
                      {pMeta.label}
                    </span>
                  </td>

                  <td
                    style={{
                      fontSize: 12,
                      whiteSpace: "nowrap",
                      color: overdue ? "#e11d48" : "var(--text-secondary)",
                      fontWeight: overdue ? 700 : 500,
                    }}
                  >
                    {formatDate(task.dueDate)}
                  </td>

                  <td>
                    <select
                      className="select select-sm"
                      style={{ fontWeight: 600, minWidth: 130 }}
                      value={task.status}
                      onChange={(e) =>
                        onStatusChange(
                          task.id,
                          e.target.value as TaskStatus
                        )
                      }
                      aria-label={`Change status for ${task.title}`}
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_META[s].label}
                        </option>
                      ))}
                    </select>
                  </td>

                  {isAdmin && (
                    <td
                      className="text-right"
                      style={{ whiteSpace: "nowrap" }}
                    >
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm icon-btn-brand"
                        onClick={() => onEditTask(task)}
                        title="Edit Task"
                        aria-label="Edit task"
                      >
                        <IconEdit />
                      </button>

                      <button
                        type="button"
                        className="icon-btn icon-btn-sm icon-btn-danger"
                        onClick={() => onDeleteTask(task)}
                        title="Delete Task"
                        aria-label="Delete task"
                      >
                        <IconTrash />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
