"use client";
import React, { useEffect, useState } from "react";
import { Modal } from "@/components/UI/Modal";
import { IconClose, IconFile, IconImage, IconLink, IconUpload } from "@/components/Icons";
import { PLACEHOLDER_TASK_IMAGE, PRIORITY_META, STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { formatFileSize, futureDateISO, getHostnameLabel, normalizeSafeUrl } from "@/lib/utils";
import { api } from "@/lib/api";
import { Task, TaskFile, TaskLink, TaskPriority, TaskStatus, Team, User } from "@/types";
import { useToast } from "@/components/UI/ToastProvider";
interface TaskEditorModalProps {
  open: boolean;
  mode: "create" | "edit";
  task?: Task | null;
  preselectedTeamId?: string;
  users: User[];
  teams: Team[];
  onClose: () => void;
  onSaved: (task: Task) => void;
}
export function TaskEditorModal({
  open,
  mode,
  task,
  preselectedTeamId = "",
  users,
  teams,
  onClose,
  onSaved,
}: TaskEditorModalProps) {
  const { showToast } = useToast();
  const isEdit = mode === "edit" && !!task;
  const members = users.filter((u) => u.role === "member");
  const assignableUsers = members.length > 0 ? members : users;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [dueDate, setDueDate] = useState("");
  const [links, setLinks] = useState<TaskLink[]>([]);
  const [images, setImages] = useState<TaskFile[]>([]);
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newImgCaption, setNewImgCaption] = useState("");
  const [newImgUrl, setNewImgUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    setError("");
    setNewLinkLabel("");
    setNewLinkUrl("");
    setNewImgCaption("");
    setNewImgUrl("");
    if (isEdit && task) {
      setTitle(task.title);
      setDescription(task.description);
      setAssigneeId(task.assigneeId || assignableUsers[0]?.id || "");
      setTeamId(task.teamId || "");
      setPriority(task.priority);
      setStatus(task.status);
      setDueDate(task.dueDate || "");
      setLinks(task.referenceLinks ? [...task.referenceLinks] : []);
      setImages(task.images ? [...task.images] : []);
    } else {
      setTitle("");
      setDescription("");
      setAssigneeId(assignableUsers[0]?.id || "");
      setTeamId(preselectedTeamId || "");
      setPriority("medium");
      setStatus("todo");
      setDueDate(futureDateISO(3));
      setLinks([]);
      setImages([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isEdit, task?.id, preselectedTeamId]);
  const addPendingLink = (): TaskLink[] | null => {
    if (!newLinkUrl.trim()) return links;
    const safe = normalizeSafeUrl(newLinkUrl);
    if (!safe || safe.startsWith("/uploads/")) {
      setError("Please enter a valid reference link URL (starting with http:// or https://).");
      return null;
    }
    const next = [...links, { label: newLinkLabel.trim() || getHostnameLabel(safe), url: safe }];
    setLinks(next);
    setNewLinkLabel("");
    setNewLinkUrl("");
    return next;
  };
  const addPendingImageUrl = (): TaskFile[] | null => {
    if (!newImgUrl.trim()) return images;
    const safe = normalizeSafeUrl(newImgUrl);
    if (!safe || safe.startsWith("/uploads/")) {
      setError("Please enter a valid image URL (starting with http:// or https://).");
      return null;
    }
    const next: TaskFile[] = [
      ...images,
      { url: safe, caption: newImgCaption.trim() || "Reference image", sourceType: "external" },
    ];
    setImages(next);
    setNewImgCaption("");
    setNewImgUrl("");
    return next;
  };
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const res = await api.uploadFile(file, {
        taskId: isEdit && task ? task.id : undefined,
        caption: file.name,
      });
      setImages((prev) => [...prev, res.file]);
      showToast("File Uploaded", `"${file.name}" saved to server.`, "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload file.");
    } finally {
      setUploading(false);
    }
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!title.trim()) {
      setError("Please enter a task title.");
      return;
    }
    if (!assigneeId) {
      setError("Please select a team member to assign this task to.");
      return;
    }
    const nextLinks = addPendingLink();
    if (!nextLinks) return;
    const nextImages = addPendingImageUrl();
    if (!nextImages) return;
    setSubmitting(true);
    try {
      if (isEdit && task) {
        const res = await api.updateTask(task.id, {
          title: title.trim(),
          description: description.trim(),
          assigneeId,
          teamId: teamId || null,
          priority,
          status,
          dueDate,
          referenceLinks: nextLinks,
          images: nextImages,
        });
        showToast("Task Updated", res.message, "success");
        onClose();
        onSaved(res.task);
      } else {
        const res = await api.createTask({
          title: title.trim(),
          description: description.trim(),
          assigneeId,
          teamId: teamId || null,
          priority,
          dueDate,
          referenceLinks: nextLinks,
          images: nextImages,
        });
        showToast("Task Assigned", res.message, "success");
        onClose();
        onSaved(res.task);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save task.");
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} size="xl">
      <div className="modal-head">
        <div>
          <h3 className="card-title">{isEdit ? "Edit Task & References" : "Assign New Task"}</h3>
          <p className="card-subtitle">
            Include clear instructions, reference links, and uploaded images or PDFs.
          </p>
        </div>
        <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
          <IconClose className="icon-sm" />
        </button>
      </div>
      <form onSubmit={handleSubmit} className="modal-body">
        {error && <div className="alert-error">{error}</div>}
        <div className="field">
          <label htmlFor="task-title-input" className="label">Task Title *</label>
          <input
            id="task-title-input"
            className="input"
            placeholder="e.g., Redesign onboarding checklist"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="task-desc-input" className="label">Description (What to do)</label>
          <textarea
            id="task-desc-input"
            rows={4}
            className="textarea"
            placeholder="Write step-by-step instructions, deliverables, or acceptance criteria..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="modal-grid-2">
          <div className="field">
            <label htmlFor="task-assignee-select" className="label">Assign To *</label>
            <select
              id="task-assignee-select"
              className="select"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
            >
              {assignableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role === "admin" ? "Admin" : "Member"})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="task-team-select" className="label">Team</label>
            <select
              id="task-team-select"
              className="select"
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
            >
              <option value="">No specific team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="task-priority-select" className="label">Priority</label>
            <select
              id="task-priority-select"
              className="select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="task-due-input" className="label">Due Date</label>
            <input
              id="task-due-input"
              type="date"
              className="input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        </div>

         {isEdit && (
          <div className="field">
            <label htmlFor="task-status-select" className="label">Status</label>
            <select
              id="task-status-select"
              className="select"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
            >
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </select>
          </div>
        )}
        {/* Reference Links */}
        <div className="stack-sm divider-top">
          <span className="label-upper row" style={{ gap: 6 }}>
            <IconLink className="icon-xs" /> Reference Links
          </span>
          {links.length === 0 ? (
            <p style={{ margin: 0, fontSize: 11.5, color: "var(--text-faint)", fontStyle: "italic" }}>
              No reference links attached yet.
            </p>
          ) : (
            <div className="stack-sm">
              {links.map((lnk, idx) => (
                <div key={`${lnk.url}_${idx}`} className="link-row-card">
                  <div className="min-w-0">
                    <p className="truncate" style={{ margin: 0, fontSize: 12.5, fontWeight: 700 }}>
                      {lnk.label || getHostnameLabel(lnk.url)}
                    </p>
                    <p className="truncate" style={{ margin: 0, fontSize: 11, color: "var(--brand-600)" }}>
                      {lnk.url}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm icon-btn-danger"
                    onClick={() => setLinks((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove link"
                  >
                    <IconClose className="icon-xs" />
                  </button>
                </div>
              ))}
              </div>
          )}
          <div className="inline-add-grid">
            <input
              type="text"
              className="input input-sm"
              placeholder="Label (optional)"
              value={newLinkLabel}
              onChange={(e) => setNewLinkLabel(e.target.value)}
            />
            <input
              type="text"
              className="input input-sm"
              placeholder="https://docs.example.com/..."
              value={newLinkUrl}
              onChange={(e) => setNewLinkUrl(e.target.value)}
            />
            <button type="button" className="btn btn-dark btn-sm" onClick={() => { setError(""); addPendingLink(); }}>
              + Add
            </button>
          </div>
        </div>
        {/* Reference Images & Uploaded Files */}
        <div className="stack-sm divider-top">
          <div className="row-between">
            <span className="label-upper row" style={{ gap: 6 }}>
              <IconImage className="icon-xs" /> Reference Images &amp; Files
            </span>
            <label className="btn btn-soft-emerald btn-xs" style={{ cursor: uploading ? "wait" : "pointer" }}>
              <IconUpload className="icon-xs" /> {uploading ? "Uploading..." : "Upload File"}
              <input
                type="file"
                accept="image/*,.pdf"
                className="sr-only"
                disabled={uploading}
                onChange={handleFileUpload}
              />
            </label>
          </div>
           {images.length === 0 ? (
            <p style={{ margin: 0, fontSize: 11.5, color: "var(--text-faint)", fontStyle: "italic" }}>
              No reference files attached yet. Upload PNG, JPG, GIF, WebP, SVG, or PDF (max 10 MB).
            </p>
          ) : (
            <div className="img-grid">
              {images.map((img, idx) => {
                const isPdf = img.mimeType === "application/pdf" || img.url.toLowerCase().endsWith(".pdf");
                return (
                  <div key={`${img.id || img.url}_${idx}`} className="img-card">
                    <div className="img-card-media">
                      {isPdf ? (
                        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, color: "var(--brand-600)" }}>
                          <IconFile className="icon" />
                          <span style={{ fontSize: 11, fontWeight: 700 }}>PDF Document</span>
                        </div>
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={img.url}
                          alt={img.caption || "Reference image"}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = PLACEHOLDER_TASK_IMAGE;
                          }}
                        />
                      )}
                      <button
                        type="button"
                        className="img-remove-btn"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove file"
                      >
                        <IconClose className="icon-xs" />
                      </button>
                    </div>
                    <div className="img-card-cap">
                      <span className="truncate">{img.caption || img.originalName || getHostnameLabel(img.url)}</span>
                      {img.sizeBytes ? <span style={{ color: "var(--text-faint)", flexShrink: 0 }}>{formatFileSize(img.sizeBytes)}</span> : null}
                    </div>
                     </div>
                );
              })}
            </div>
          )}
          <div className="inline-add-grid">
            <input
              type="text"
              className="input input-sm"
              placeholder="Caption (optional)"
              value={newImgCaption}
              onChange={(e) => setNewImgCaption(e.target.value)}
            />
            <input
              type="text"
              className="input input-sm"
              placeholder="https://.../screenshot.png"
              value={newImgUrl}
              onChange={(e) => setNewImgUrl(e.target.value)}
            />
            <button type="button" className="btn btn-dark btn-sm" onClick={() => { setError(""); addPendingImageUrl(); }}>
              + Add
            </button>
          </div>
        </div>
        <div className="modal-foot modal-foot-end" style={{ padding: "14px 0 0", borderTop: "1px solid var(--border-color)" }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting || uploading}>
            {submitting ? "Saving..." : isEdit ? "Save Changes" : "Assign Task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}