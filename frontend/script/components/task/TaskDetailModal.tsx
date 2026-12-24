"use client";
import React, { useEffect, useState } from "react";
import { Modal } from "@/components/UI/Modal";
import { ImageLightbox } from "@/components/UI/ImageLightbox";
import {
  IconCheck,
  IconCheckCircle,
  IconClose,
  IconEdit,
  IconExternalLink,
  IconFile,
  IconImage,
  IconLink,
  IconTrash,
} from "@/components/Icons";
import { PLACEHOLDER_TASK_IMAGE, PRIORITY_META, STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { formatDate, formatFileSize, getHostnameLabel, getInitials, getTeamColor, isOverdue, normalizeSafeUrl } from "@/lib/utils";
import { api } from "@/lib/api";
import { Task, TaskStatus } from "@/types";
import { useToast } from "@/components/UI/ToastProvider";
interface TaskDetailModalProps {
  taskId: string | null;
  isAdmin: boolean;
  onClose: () => void;
  onStatusChanged: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}
export function TaskDetailModal({
  taskId,
  isAdmin,
  onClose,
  onStatusChanged,
  onEdit,
  onDelete,
  }: TaskDetailModalProps) {
  const { showToast } = useToast();
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<{ url: string; caption?: string } | null>(null);
  useEffect(() => {
    if (!taskId) {
      setTask(null);
      return;
    }
    let active = true;
    setLoading(true);
    api
      .getTask(taskId)
      .then((res) => {
        if (active) setTask(res.task);
      })
      .catch((err) => {
        if (active) {
          showToast("Could not load task", err instanceof Error ? err.message : "Error", "error");
          onClose();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [taskId, onClose, showToast]);
  const handleStatusChange = async (nextStatus: TaskStatus) => {
    if (!task || task.status === nextStatus) return;
    try {
      const res = await api.updateTaskStatus(task.id, nextStatus);
      setTask((prev) => (prev ? { ...prev, status: nextStatus } : null));
      showToast("Status Updated", res.message, "success");
      onStatusChanged();
    } catch (err) {
      showToast("Update Failed", err instanceof Error ? err.message : "Error", "error");
    }
  };

  if (!taskId) return null;
  const links = task?.referenceLinks || [];
  const images = task?.images || [];
  const pMeta = task ? PRIORITY_META[task.priority] : PRIORITY_META.medium;
  const overdue = task ? isOverdue(task) : false;
  return (
    <>
      <Modal open={!!taskId} onClose={onClose} size="xl">
        {loading || !task ? (
          <div className="empty-state">
            <div className="spinner" />
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>Loading task details...</p>
          </div>
        ) : (
          <>
            <div className="modal-head">
              <div className="min-w-0">
                <div className="row-wrap" style={{ marginBottom: 8 }}>
                  <span className={`badge badge-upper ${pMeta.badgeClass}`}>{pMeta.label} Priority</span>
                  {task.teamName && (
                    <span className={`badge ${getTeamColor(task.teamColor).badgeClass}`}>
                      {task.teamName}
                    </span>
                  )}
                  {overdue && <span className="badge badge-overdue">Overdue</span>}
                </div>
                <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800, lineHeight: 1.3 }}>
                  {task.title}
                </h3>
              </div>
              <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
                <IconClose className="icon-sm" />
              </button>
            </div>
            <div className="modal-body">
              <div
                className="modal-grid-2"
                style={{
                  padding: 15,
                  borderRadius: 14,
                  background: "var(--bg-subtle-2)",
                  border: "1px solid var(--border-color)",
                  fontSize: 12.5,
                  }}
              >
                <div className="row" style={{ gap: 10 }}>
                  <span className={`avatar avatar-lg ${task.assigneeAvatarColor || "avatar-slate"}`}>
                    {getInitials(task.assigneeName)}
                  </span>
                  <div className="min-w-0">
                    <div className="label-upper" style={{ fontSize: 10 }}>Assigned To</div>
                    <strong className="truncate" style={{ display: "block" }}>
                      {task.assigneeName || "Unassigned"}
                    </strong>
                  </div>
                </div>
                <div>
                  <div className="label-upper" style={{ fontSize: 10 }}>Due Date</div>
                  <strong style={{ display: "block", marginTop: 2, color: overdue ? "#e11d48" : undefined }}>
                    {formatDate(task.dueDate)}
                  </strong>
                </div>
                <div>
                  <div className="label-upper" style={{ fontSize: 10 }}>Assigned By</div>
                  <span style={{ display: "block", marginTop: 2, fontWeight: 600, color: "var(--text-secondary)" }}>
                    {task.assignedByName || "Organization Admin"}
                  </span>
                </div>
                <div className="field">
                  <label htmlFor="detail-status-select" className="label-upper" style={{ fontSize: 10 }}>
                    Task Status
                  </label>
                  <select
                    id="detail-status-select"
                    className="select select-sm"
                    style={{ fontWeight: 700 }}
                    value={task.status}
                    onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
                  >

                 {STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="stack-sm">
                <span className="label-upper">What to Do</span>
                <p className="task-desc-box">{task.description || "No description provided."}</p>
              </div>
              {links.length > 0 && (
                <div className="stack-sm">
                  <span className="label-upper row" style={{ gap: 6 }}>
                    <IconLink className="icon-xs" /> Reference Links ({links.length})
                  </span>
                  {links.map((lnk, i) => {
                    const safeHref = normalizeSafeUrl(lnk.url);
                    if (!safeHref) return null;
                    return (
                      <a
                        key={`${lnk.id || i}`}
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link-row-card"
                      >
                        <div className="min-w-0">
                          <p className="truncate" style={{ margin: 0, fontSize: 12.5, fontWeight: 700 }}>
                            {lnk.label || getHostnameLabel(safeHref)}
                          </p>
                          <p className="truncate" style={{ margin: 0, fontSize: 11, color: "var(--text-muted)" }}>
                            {safeHref}
                          </p>
                        </div>
                        <IconExternalLink className="icon-sm" />
                      </a>
                    );
                  })}
                   </div>
              )}
              {images.length > 0 && (
                <div className="stack-sm">
                  <span className="label-upper row" style={{ gap: 6 }}>
                    <IconImage className="icon-xs" /> Reference Images &amp; Files ({images.length})
                  </span>
                  <div className="img-grid">
                    {images.map((img, i) => {
                      const safeUrl = normalizeSafeUrl(img.url) || PLACEHOLDER_TASK_IMAGE;
                      const isPdf = img.mimeType === "application/pdf" || safeUrl.toLowerCase().endsWith(".pdf");
                      if (isPdf) {
                        return (
                          <a
                            key={`${img.id || i}`}
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link-row-card"
                          >
                            <div className="row min-w-0">
                              <IconFile className="icon-sm" />
                              <div className="min-w-0">
                                <p className="truncate" style={{ margin: 0, fontSize: 12, fontWeight: 700 }}>
                                  {img.caption || img.originalName || "PDF File"}
                                </p>
                                {img.sizeBytes ? (
                                  <p style={{ margin: 0, fontSize: 11, color: "var(--text-muted)" }}>
                                    {formatFileSize(img.sizeBytes)}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <IconExternalLink className="icon-xs" />
                          </a>
                        );
                      }
                      return(

                      <button
                          key={`${img.id || i}`}
                          type="button"
                          className="img-card"
                          style={{ cursor: "pointer", padding: 0, textAlign: "left" }}
                          onClick={() => setLightboxImg({ url: safeUrl, caption: img.caption })}
                        >
                          <div className="img-card-media">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={safeUrl}
                              alt={img.caption || "Reference image"}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = PLACEHOLDER_TASK_IMAGE;
                              }}
                            />
                          </div>
                          <div className="img-card-cap">
                            <span className="truncate">{img.caption || "Click to enlarge"}</span>
                            <span style={{ color: "var(--brand-600)", fontWeight: 700, flexShrink: 0 }}>Zoom</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="modal-foot">
              <div className="row-wrap">
                {isAdmin ? (
                  <>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => onEdit(task)}>
                      <IconEdit /> Edit Task
                    </button>
                    <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => onDelete(task)}>
                      <IconTrash /> Delete
                    </button>
                  </>
                   ) : task.status !== "completed" ? (
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    onClick={() => handleStatusChange("completed")}
                  >
                    <IconCheck /> Mark as Completed
                  </button>
                ) : (
                  <span className="badge badge-status-completed" style={{ padding: "7px 12px", fontSize: 12 }}>
                    <IconCheckCircle className="icon-sm" /> Completed
                  </span>
                )}
              </div>
              <button type="button" className="btn btn-dark btn-sm" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        )}
      </Modal>
      <ImageLightbox image={lightboxImg} onClose={() => setLightboxImg(null)} />
    </>
  );
}