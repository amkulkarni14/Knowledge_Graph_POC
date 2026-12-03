import { api, get } from "../../api/client";
import type { JsonObject, Page } from "../../types/common.types";

export type AuditFilters = Record<string, string | number>;
export type AuditEvent = {
  event_id: string;
  timestamp_utc: string;
  category: string;
  event_type: string;
  severity: string;
  status: string;
  message: string;
  actor_id?: string | null;
  workspace_id?: string | null;
  workspace_name?: string | null;
  project_id?: string | null;
  graph_version_id?: string | null;
  build_run_id?: string | null;
  stage_id?: number | null;
  stage_name?: string | null;
  correlation_id: string;
  duration_ms?: number | null;
  metadata: JsonObject;
  before_state?: JsonObject | null;
  after_state?: JsonObject | null;
  error_code?: string | null;
};
export type AuditRun = AuditEvent & { finished_at?: string | null; results: JsonObject };
type Option = { id: string; name?: string; exists?: boolean; current_version?: string };
type Choices = { workspaces: Option[]; projects: Option[]; stages: { id: number; name: string }[] };

export const auditApi = {
  events: (filters: AuditFilters, signal: AbortSignal) => get<Page<AuditEvent>>("/audit/events", filters, signal),
  detail: (id: string, signal: AbortSignal) =>
    get<AuditEvent>(`/audit/events/${encodeURIComponent(id)}`, undefined, signal),
  runs: (filters: AuditFilters, signal: AbortSignal) => get<Page<AuditRun>>("/audit/build-runs", filters, signal),
  summary: (filters: AuditFilters, signal: AbortSignal) =>
    get<Record<string, number>>("/audit/summary", filters, signal),
  options: (signal: AbortSignal) => get<Choices>("/audit/options", undefined, signal),
  export: (format: "csv" | "json", filters: AuditFilters) =>
    api.get<Blob>(`/audit/export/${format}`, { params: filters, responseType: "blob" }),
};
