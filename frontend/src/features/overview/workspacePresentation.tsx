import type { QueryClient } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import { Button, Chip } from "@mui/material";
import { Link } from "react-router-dom";
import type { WorkspaceDirectoryItem } from "../../api/sessionsApi";
import { useGraphStore, useSessionStore } from "../../app/store";
import { stageNavigation } from "../../constants/stageNavigation";
import { Feedback, Panel } from "../../shared/ui/WorkspaceUi";
import type { Schema } from "../../types/common.types";
import { auditApi } from "../audit/auditApi";

export const workspacePath = (id: string) => `/workspaces/${encodeURIComponent(id)}/overview`;
export const workspaceDate = (value?: string | null) => value ? new Date(value).toLocaleString() : "—";
export const activeJobs = ["queued", "running", "cancelling", "publishing"];

export function activateWorkspace(client: QueryClient, workspace: Schema<"SessionView">) {
  client.setQueryData(["workspace", workspace.id, "session"], workspace);
  if (useSessionStore.getState().id !== workspace.id) {
    useGraphStore.getState().reset();
    useSessionStore.getState().setSession(workspace.id);
  }
}

export function progress(workspace: Schema<"SessionView">, order: number[], includeHistorical = false) {
  const done = new Set([...workspace.completed_stages, ...(includeHistorical ? workspace.historical_stages ?? [] : [])]);
  return order.length ? Math.round(order.filter((stage) => done.has(stage)).length * 100 / order.length) : 0;
}

export function lastStage(workspace: Schema<"SessionView">, order: number[]) {
  const completed = new Set([...workspace.completed_stages, ...(workspace.historical_stages ?? [])]);
  const stage = order.filter((number) => completed.has(number)).at(-1);
  return stage ? stageNavigation[stage]?.title ?? "—" : "—";
}

export function workspaceStatus(workspace: WorkspaceDirectoryItem) {
  const job = String(workspace.job?.status ?? "");
  if (job === "interrupted" || !workspace.active && activeJobs.includes(job)) return "Interrupted";
  if (job === "failed" || job === "blocked") return "Failed";
  if (workspace.graph_source) return workspace.graph_source === "memory" && job === "completed" ? "Build Completed" : "Graph Available";
  if (workspace.reconnect_required) return "Source Reconnection Required";
  return workspace.completed_stages.length || workspace.historical_stages?.length || activeJobs.includes(job)
    ? "In Progress" : "Not Started";
}

export function RecentActivity({ id }: { id?: string }) {
  const path = id ? `/audit-log?workspace_id=${encodeURIComponent(id)}` : "/audit-log";
  const activity = useQuery({ queryKey: ["audit", "recent", id],
    queryFn: ({ signal }) => auditApi.events({ limit: 6, activity: "true", ...(id ? { workspace_id: id } : {}) }, signal),
    retry: false });
  return <Panel title="Recent Activity" action={<Button component={Link} to={path}>
    {id ? "View Workspace Audit Logs" : "View All Activity"}
  </Button>}>
    <Feedback pending={activity.isLoading} />
    {activity.isError && <p className="muted">Recent activity is unavailable.</p>}
    {activity.isSuccess && !activity.data.items.length && <p className="muted">No recorded activity yet.</p>}
    {activity.data?.items.map((event) => <div key={event.event_id} className="report-row">
      <span>{event.message}{!id && event.workspace_name ? ` · ${event.workspace_name}` : ""}</span>
      <span className="flex flex-wrap justify-end gap-2 items-center">
        <small className="muted">{workspaceDate(event.timestamp_utc)}</small>
        <Chip size="small" variant="outlined" label={event.status}
          color={event.severity === "error" ? "error" : event.severity === "warning" ? "warning" : "default"} />
      </span>
    </div>)}
  </Panel>;
}
