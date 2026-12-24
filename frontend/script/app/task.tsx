"use client";
import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { IconBoard, IconList, IconPlus, IconSearch } from "@/components/Icons";
import { TaskListView } from "@/components/task/TaskListView";
import { TaskBoardView } from "@/components/task/TaskBoardView";
import { TaskDetailModal } from "@/components/task/TaskDetailModal";
import { TaskEditorModal } from "@/components/task/TaskEditorModal";
import { ConfirmModal } from "@/components/UI/ConfirmModal";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/UI/ToastProvider";
import { api } from "@/lib/api";
import { PRIORITY_META, STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { Task, TaskPriority, TaskStatus, Team } from "@/types";
function TasksPageInner() {
  const searchParams = useSearchParams();
  const { isAdmin, orgUsers, refreshOrgUsers, refreshNotifications, refreshTrigger } = useAuth();
  const { showToast } = useToast();
  const [mode, setMode] = useState<"list" | "board">(
    searchParams.get("mode") === "board" ? "board" : "list"
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");

   const [tasks, setTasks] = useState<Task[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(
    searchParams.get("openTask") || null
  );
  const [assignOpen, setAssignOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  useEffect(() => {
    const openTaskParam = searchParams.get("openTask");
    if (openTaskParam) setDetailTaskId(openTaskParam);
  }, [searchParams]);
  const loadTasks = useCallback(async () => {
    try {
      const [taskRes, teamRes] = await Promise.all([
        api.getTasks({
          search,
          status: statusFilter,
          priority: priorityFilter,
          teamId: teamFilter,
        }),
        api.getTeams(),
      ]);
      setTasks(taskRes.tasks);
      setTeams(teamRes.teams);
    } catch (err) {
      showToast("Error", err instanceof Error ? err.message : "Could not load tasks.", "error");
    } finally {
      setLoading(false);
    }
     }, [search, statusFilter, priorityFilter, teamFilter, showToast]);
  useEffect(() => {
    const t = setTimeout(loadTasks, search ? 180 : 0);
    return () => clearTimeout(t);
  }, [loadTasks, refreshTrigger, search]);
  const handleStatusChange = async (taskId: string, nextStatus: TaskStatus) => {
    try {
      const res = await api.updateTaskStatus(taskId, nextStatus);
      showToast("Status Updated", res.message, "success");
      loadTasks();
      refreshNotifications();
    } catch (err) {
      showToast("Update Failed", err instanceof Error ? err.message : "Error", "error");
    }
  };
  return (
    <div className="page-stack animate-fade-slide">
      <div className="page-head">
        <div>
          <h2 className="page-title">{isAdmin ? "All Organization Tasks" : "My Tasks"}</h2>
          <p className="page-subtitle">
            {isAdmin
              ? "Assign new tasks to team members, upload reference files, filter progress, and monitor due dates."
              : "Review your assigned work and update statuses as you make progress."}
          </p>
        </div>

        <div className="row-wrap">
          <div className="mode-toggle">
            <button
              type="button"
              className={`mode-btn ${mode === "list" ? "active" : ""}`}
              onClick={() => setMode("list")}
            >
              <IconList className="icon-xs" /> List
            </button>
            <button
              type="button"
              className={`mode-btn ${mode === "board" ? "active" : ""}`}
              onClick={() => setMode("board")}
            >
              <IconBoard className="icon-xs" /> Board
            </button>
          </div>
          {isAdmin && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                refreshOrgUsers();
                setAssignOpen(true);
              }}
            >
              <IconPlus /> Assign Task
            </button>
          )}
        </div>
      </div>

       {/* Filters */}
      <div className="card filter-bar">
        <div className="input-with-icon">
          <span className="input-icon-left"><IconSearch /></span>
          <input
            type="text"
            className="input input-sm"
            style={{ paddingLeft: 36 }}
            placeholder="Search tasks by title, description, or assignee..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="select select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="active">In Progress / Review</option>
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>{STATUS_META[s].label}</option>
          ))}
        </select>
        <select className="select select-sm" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="all">All Priorities</option>
          {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
            <option key={p} value={p}>{PRIORITY_META[p].label}</option>
          ))}
        </select>
        <select className="select select-sm" value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
          <option value="all">All Teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
          </select>
      </div>
      {loading ? (
        <div className="empty-state" style={{ padding: "60px 0" }}>
          <div className="spinner" />
        </div>
      ) : mode === "list" ? (
        <TaskListView
          tasks={tasks}
          isAdmin={isAdmin}
          onOpenTask={(id) => setDetailTaskId(id)}
          onStatusChange={handleStatusChange}
          onEditTask={(task) => setEditingTask(task)}
          onDeleteTask={(task) => setDeleteTarget(task)}
        />
      ) : (
        <TaskBoardView
          tasks={tasks}
          isAdmin={isAdmin}
          onOpenTask={(id) => setDetailTaskId(id)}
          onStatusChange={handleStatusChange}
          onEditTask={(task) => setEditingTask(task)}
        />
      )}

       <TaskEditorModal
        open={assignOpen || !!editingTask}
        mode={editingTask ? "edit" : "create"}
        task={editingTask}
        users={orgUsers}
        teams={teams}
        onClose={() => {
          setAssignOpen(false);
          setEditingTask(null);
        }}
        onSaved={() => {
          loadTasks();
          refreshNotifications();
        }}
      />
      <TaskDetailModal
        taskId={detailTaskId}
        isAdmin={isAdmin}
        onClose={() => setDetailTaskId(null)}
        onStatusChanged={() => {
          loadTasks();
          refreshNotifications();
        }}
        onEdit={(task) => {
          setDetailTaskId(null);
          setEditingTask(task);
        }}
        onDelete={(task) => setDeleteTarget(task)}
      />

       <ConfirmModal
        open={!!deleteTarget}
        title="Delete Task"
        message={deleteTarget ? `Are you sure you want to delete "${deleteTarget.title}"? This action cannot be undone.` : ""}
        confirmLabel="Delete Task"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            const res = await api.deleteTask(deleteTarget.id);
            showToast("Task Deleted", res.message, "info");
            setDeleteTarget(null);
            setDetailTaskId(null);
            loadTasks();
          } catch (err) {
            showToast("Delete Failed", err instanceof Error ? err.message : "Error", "error");
          }
        }}
      />
    </div>
  );
}
export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="empty-state" style={{ padding: "80px 0" }}>
          <div className="spinner" />
        </div>
      }
      >
      <TasksPageInner />
    </Suspense>
  );
}