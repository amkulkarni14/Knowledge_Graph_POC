import { useState } from "react";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Button, Chip, Drawer,
  MenuItem, Tab, Tabs, Table, TableBody, TableCell, TableHead, TablePagination, TableRow, TextField,
} from "@mui/material";
import { ChevronDown, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { activateWorkspace, RecentActivity, workspacePath } from "../overview/workspacePresentation";
import { sessionsApi } from "../../api/sessionsApi";
import { stageRoutes } from "../../constants/stages.constants";
import { stageNavigation } from "../../constants/stageNavigation";
import { useWorkflowStages } from "../../shared/hooks/useWorkflowStages";
import { Feedback, PageHeader, Panel, Report } from "../../shared/ui/WorkspaceUi";
import { auditApi, type AuditEvent, type AuditFilters, type AuditRun } from "./auditApi";

const tabs = [
  ["", "All Events"], ["pipeline", "Pipeline Executions"], ["change", "Change History"],
  ["user", "User Activity"], ["system", "System Events"], ["issues", "Errors & Warnings"],
] as const;
const fields = ["workspace_id", "project_id", "graph_version_id", "build_run_id",
  "category", "severity", "status", "event_type", "actor", "stage_id", "start", "end", "q", "sort"] as const;
const summaryCards = [
  ["total", "Total Events"], ["successful", "Successful Events"], ["failed", "Failed Events"],
  ["warnings", "Warnings"], ["active_executions", "Active Executions"],
];
const timestamp = (value?: string | null) => value ? new Date(value).toLocaleString(undefined, {
  year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  second: "2-digit", timeZoneName: "short",
}) : "—";
const duration = (value?: number | null) => value == null ? "—" : value < 1000 ? `${value} ms` : `${(value / 1000).toFixed(2)} s`;
const eventName = (event: AuditEvent) => event.event_type.replace(/[._]/g, " ");
const stageName = (event: AuditEvent) => event.stage_id === 10 ? event.stage_name :
  (event.stage_id && stageNavigation[event.stage_id]?.title) || event.stage_name;

function Status({ event }: { event: AuditEvent }) {
  const color = event.severity === "error" ? "error" : event.severity === "warning" ? "warning"
    : event.severity === "success" ? "success" : event.status === "running" ? "info" : "default";
  return <Chip size="small" label={event.status} color={color} variant="outlined" />;
}

function Changes({ event }: { event: AuditEvent }) {
  const before = event.before_state ?? {};
  const after = event.after_state ?? {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return <Panel title="Configuration changes">
    {keys.map((key) => {
      const status = before[key] == null ? "Added" : after[key] == null ? "Removed" : "Modified";
      return <div key={key} className="border-b border-slate-200 py-2">
        <div className="toolbar"><strong>{key.replaceAll("_", " ")}</strong>
          <Chip size="small" variant="outlined" label={status}
            color={status === "Added" ? "success" : status === "Removed" ? "warning" : "info"} /></div>
        <Report value={{ before: before[key] ?? null, after: after[key] ?? null }} />
      </div>;
    })}
  </Panel>;
}

function RunHistory({ runs, current, choose }: {
  runs: AuditRun[]; current: string; choose: (value: string) => void;
}) {
  const [compare, setCompare] = useState("");
  const selected = runs.find((run) => run.build_run_id === current);
  const other = runs.find((run) => run.build_run_id === compare && compare !== current);
  return <Panel title="Build runs">
    <div className="toolbar">
      <TextField size="small" select label="Historical run" value={current} onChange={(e) => choose(e.target.value)}>
        <MenuItem value="">All runs</MenuItem>
        {current && !selected && <MenuItem value={current}>{current}</MenuItem>}
        {runs.map((run) => <MenuItem key={run.event_id} value={run.build_run_id ?? ""}>
          {run.workspace_name ?? "Workspace"} · {timestamp(run.timestamp_utc)} · {run.status}
        </MenuItem>)}
      </TextField>
      {selected && runs.length > 1 && <TextField size="small" select label="Compare with" value={other?.build_run_id ?? ""}
        onChange={(e) => setCompare(e.target.value)}>
        <MenuItem value="">Choose another run</MenuItem>
        {runs.filter((run) => run.build_run_id !== current).map((run) => <MenuItem key={run.event_id} value={run.build_run_id ?? ""}>
          {run.workspace_name ?? "Workspace"} · {timestamp(run.timestamp_utc)}
        </MenuItem>)}
      </TextField>}
    </div>
    {selected ? <div className={other ? "grid grid-cols-1 md:grid-cols-2 gap-4 mt-3" : "mt-3"}>
      {[selected, ...(other ? [other] : [])].map((run) => <Report key={run.event_id} value={{
        workspace: run.workspace_name, run: run.build_run_id, started: timestamp(run.timestamp_utc),
        finished: timestamp(run.finished_at), duration: duration(run.duration_ms), status: run.status,
        ...run.metadata, ...run.results,
      }} />)}
    </div> : !runs.length && <p className="muted mt-2">No recorded build runs match this workspace or date range.</p>}
  </Panel>;
}

export default function AuditLogPage() {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [exportStatus, setExportStatus] = useState("");
  const navigate = useNavigate();
  const workflow = useWorkflowStages();
  const offset = Math.min(100000, Math.max(0, Number(params.get("offset")) || 0));
  const pageSize = 25;
  const tab = tabs.some(([key]) => key === params.get("category")) ? params.get("category") ?? "" : "";
  const runId = params.get("build_run_id") ?? "";
  const filters: AuditFilters = { limit: pageSize, offset };
  for (const field of fields) {
    const value = params.get(field);
    if (value && (field !== "category" || tab)) filters[field] = value;
  }
  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "offset") next.delete("offset");
    setParams(next, { replace: key !== "category" });
  }
  const options = useQuery({ queryKey: ["audit", "options"], queryFn: ({ signal }) => auditApi.options(signal), retry: false });
  const rows = useQuery({ queryKey: ["audit", "events", filters], queryFn: ({ signal }) => auditApi.events(filters, signal), retry: false });
  const summaryFilters = { ...filters, offset: 0 };
  const totals = useQuery({ queryKey: ["audit", "summary", summaryFilters], queryFn: ({ signal }) => auditApi.summary(summaryFilters, signal), retry: false });
  const runFilters: AuditFilters = { category: "pipeline", limit: 100 };
  for (const field of ["workspace_id", "start", "end"]) if (filters[field]) runFilters[field] = filters[field];
  const runs = useQuery({ queryKey: ["audit", "runs", runFilters], queryFn: ({ signal }) => auditApi.runs(runFilters, signal),
    enabled: tab === "pipeline", retry: false });
  const selectedRunFilters = { ...runFilters, build_run_id: runId };
  const selectedRun = useQuery({
    queryKey: ["audit", "runs", selectedRunFilters],
    queryFn: ({ signal }) => auditApi.runs(selectedRunFilters, signal),
    enabled: tab === "pipeline" && !!runId && runs.isFetched &&
      !runs.data?.items.some((item) => item.build_run_id === runId),
    retry: false,
  });
  const runItems = [...new Map([...(selectedRun.data?.items ?? []), ...(runs.data?.items ?? [])]
    .map((item) => [item.event_id, item])).values()];
  const event = useQuery({ queryKey: ["audit", "detail", selected], queryFn: ({ signal }) => auditApi.detail(selected, signal),
    enabled: !!selected, retry: false });
  const queryClient = useQueryClient();
  const reopen = useMutation({
    mutationFn: ({ id }: { id: string; path: string }) => sessionsApi.reopen(id),
    onSuccess: (workspace, { path }) => {
      activateWorkspace(queryClient, workspace);
      navigate(path);
    },
  });
  const exportFile = useMutation({
    mutationFn: (format: "csv" | "json") => auditApi.export(format, filters),
    onSuccess: (response, format) => {
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `audit-log.${format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportStatus(rows.data && rows.data.total > 2000 ? "Export limited to the first 2,000 matching events." : "Audit export downloaded.");
    },
  });
  const data = event.data;
  const workspace = options.data?.workspaces.find(({ id }) => id === data?.workspace_id && data.workspace_id);
  const project = options.data?.projects.find(({ id }) => id === data?.project_id && data.project_id);
  const eventRows = rows.data?.items ?? [];
  const stageGroups = new Map<string, AuditEvent[]>();
  for (const item of [...eventRows].sort((a, b) => a.timestamp_utc.localeCompare(b.timestamp_utc))) {
    const stage = stageName(item) ?? "Build";
    const group = stageGroups.get(stage);
    if (group) group.push(item);
    else stageGroups.set(stage, [item]);
  }
  const select = (key: string, label: string, choices: [string, string][]) => {
    const value = params.get(key) ?? "";
    return <TextField select size="small" label={label} value={value} onChange={(e) => setFilter(key, e.target.value)}>
      <MenuItem value="">Any</MenuItem>
      {value && !choices.some(([id]) => id === value) && <MenuItem value={value}>{value}</MenuItem>}
      {choices.map(([id, name]) => <MenuItem key={id} value={id}>{name}</MenuItem>)}
    </TextField>;
  };
  const textField = (key: string, label: string, maxLength: number) =>
    <TextField size="small" label={label} value={params.get(key) ?? ""} slotProps={{ htmlInput: { maxLength } }}
      onChange={(e) => setFilter(key, e.target.value)} />;

  function showRun(value: string) {
    const next = new URLSearchParams(params);
    next.set("category", "pipeline");
    if (value) next.set("build_run_id", value); else next.delete("build_run_id");
    next.set("sort", value ? "oldest" : "newest");
    next.delete("offset");
    setParams(next);
    setSelected("");
  }

  return <>
    <PageHeader title="Audit Log" description="Monitor workflow activities, configuration changes, pipeline execution history, and system events." />
    <div className="grid grid-cols-2 gap-3 mb-3 md:grid-cols-5 dashboard-metrics">
      {summaryCards.map(([key, label]) => <Panel key={key} title={label}>
        <strong className="text-xl">{totals.data?.[key] ?? "—"}</strong>
      </Panel>)}
    </div>
    <p className="muted mb-4">Totals reflect authorized events matching the current filters. Active executions count matching runs without a recorded outcome.</p>
    <Feedback error={totals.error ?? options.error} />
    <div className="section-gap">
      <RecentActivity />
    </div>
    <Tabs value={tab} onChange={(_, value) => setFilter("category", value)} variant="scrollable" scrollButtons="auto" aria-label="Audit categories">
      {tabs.map(([value, label]) => <Tab key={value} value={value} label={label} />)}
    </Tabs>
    <div className="section-gap">
      <Panel title="Filters">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {textField("q", "Search audit events", 150)}
          {select("workspace_id", "Workspace", (options.data?.workspaces ?? []).map(({ id, name, exists }) =>
            [id, `${name ?? id}${exists ? "" : " (unavailable)"}`]))}
          {select("project_id", "Published project", (options.data?.projects ?? []).map(({ id, name }) => [id, name ?? id]))}
          {select("stage_id", "Workflow stage", (options.data?.stages ?? []).map(({ id, name }) => [String(id), name]))}
          {select("severity", "Severity", ["info", "success", "warning", "error"].map((key) => [key, key.toUpperCase()]))}
          {select("status", "Status", ["success", "failed", "blocked", "interrupted", "running", "started", "queued", "skipped", "cancelled", "warning"].map((key) => [key, key]))}
          {textField("actor", "Performed by", 100)}
          {textField("event_type", "Event type", 80)}
          {textField("graph_version_id", "Graph version ID", 36)}
          {textField("build_run_id", "Build run ID", 80)}
          {(["start", "end"] as const).map((key) => <TextField key={key} type="date" size="small"
            label={key === "start" ? "From date" : "Through date"}
            slotProps={{ inputLabel: { shrink: true } }}
            value={params.get(key + "_day") ?? ""}
            onChange={(e) => {
              const day = e.target.value;
              const next = new URLSearchParams(params);
              if (day) {
                next.set(key + "_day", day);
                next.set(key, new Date(day + (key === "start" ? "T00:00:00" : "T23:59:59.999")).toISOString());
              } else { next.delete(key); next.delete(key + "_day"); }
              next.delete("offset");
              setParams(next, { replace: true });
            }} />)}
        </div>
        <div className="toolbar mt-3">
          <Button onClick={() => setParams({})}>Clear filters</Button>
          <Button onClick={() => { void rows.refetch(); void totals.refetch(); void options.refetch(); if (tab === "pipeline") void runs.refetch(); }}>Refresh</Button>
          <Button disabled={exportFile.isPending} onClick={() => exportFile.mutate("csv")}>Export CSV</Button>
          <Button disabled={exportFile.isPending} onClick={() => exportFile.mutate("json")}>Export JSON</Button>
          {exportStatus && <span role="status" className="muted">{exportStatus}</span>}
        </div>
        <Feedback error={exportFile.error} />
      </Panel>
      {tab === "pipeline" && <>
        <Feedback pending={runs.isLoading || selectedRun.isLoading} error={runs.error ?? selectedRun.error} />
        <RunHistory runs={runItems} current={runId} choose={showRun} />
        {runId && stageGroups.size > 0 && <Panel title="Execution timeline">
          {[...stageGroups].map(([stage, events]) => <Accordion key={stage} disableGutters>
            <AccordionSummary expandIcon={<ChevronDown size={16} />}>{stage} · {events.length} events</AccordionSummary>
            <AccordionDetails>
              {[...events].sort((a, b) => a.timestamp_utc.localeCompare(b.timestamp_utc)).map((item) => (
                <div className="report-row" key={item.event_id}>
                  <span>{timestamp(item.timestamp_utc)} · {item.message} · {duration(item.duration_ms)}</span>
                  <Status event={item} />
                  <Button onClick={() => setSelected(item.event_id)}>View details</Button>
                </div>
              ))}
            </AccordionDetails>
          </Accordion>)}
        </Panel>}
      </>}
      <Panel title="Audit events" action={<TextField size="small" select label="Sort events"
        value={params.get("sort") ?? "newest"} onChange={(e) => setFilter("sort", e.target.value)}>
        <MenuItem value="newest">Newest first</MenuItem><MenuItem value="oldest">Oldest first</MenuItem>
      </TextField>}>
        <Feedback pending={rows.isFetching} error={rows.error} />
        {!rows.isPending && !eventRows.length && <Alert severity="info">No audit events match the selected filters.</Alert>}
        {!!eventRows.length && <div className="overflow-x-auto">
          <Table size="small" aria-label="Audit events">
            <TableHead><TableRow>{["Timestamp", "Event", "Category", "Workflow stage", "Workspace", "Performed by", "Status", "Duration",
              ...(tab === "issues" ? ["Correlation"] : []), "Details"]
              .map((label) => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
            <TableBody>{eventRows.map((item) => <TableRow key={item.event_id} hover>
              <TableCell>{timestamp(item.timestamp_utc)}</TableCell>
              <TableCell>{eventName(item)}</TableCell>
              <TableCell>{item.category}</TableCell>
              <TableCell>{stageName(item) ?? "—"}</TableCell>
              <TableCell>{item.workspace_name ?? "—"}</TableCell>
              <TableCell>{item.actor_id ?? "System"}</TableCell>
              <TableCell><Status event={item} /></TableCell>
              <TableCell>{duration(item.duration_ms)}</TableCell>
              {tab === "issues" && <TableCell><Button size="small" title={item.correlation_id}
                onClick={() => setFilter("q", item.correlation_id)}>{item.correlation_id.slice(0, 8)}</Button></TableCell>}
              <TableCell><Button size="small" onClick={() => { setSelected(item.event_id); setCopyStatus(""); }}>View details</Button></TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </div>}
        <TablePagination component="div" count={rows.data?.total ?? 0} rowsPerPage={pageSize} rowsPerPageOptions={[pageSize]}
          page={rows.data ? Math.min(Math.floor(offset / pageSize), Math.max(0, Math.ceil(rows.data.total / pageSize) - 1)) : 0}
          onPageChange={(_, page) => setFilter("offset", String(page * pageSize))} />
      </Panel>
    </div>
    <Drawer anchor="right" open={!!selected} onClose={() => setSelected("")}
      slotProps={{ paper: { sx: { width: { xs: "100%", sm: 510 }, padding: 3 }, "aria-label": "Audit event details" } }}>
      <div className="toolbar justify-between mb-4">
        <h2>Audit event details</h2><Button aria-label="Close event details" onClick={() => setSelected("")}><X size={18} /></Button>
      </div>
      <Feedback pending={event.isFetching} error={event.error ?? reopen.error} />
      {data && <>
        <div className="toolbar mb-3">
          <Status event={data} />
          <Button onClick={() => {
            if (!navigator.clipboard) { setCopyStatus("Clipboard unavailable."); return; }
            void navigator.clipboard.writeText(data.event_id).then(() => setCopyStatus("Event ID copied."),
              () => setCopyStatus("Event ID could not be copied."));
          }}>Copy event ID</Button>
          {copyStatus && <span role="status">{copyStatus}</span>}
        </div>
        <Report value={{
          event_id: data.event_id, timestamp: timestamp(data.timestamp_utc), event: eventName(data),
          category: data.category, severity: data.severity, performed_by: data.actor_id ?? "System",
          workspace: data.workspace_name, workflow_stage: stageName(data), build_run: data.build_run_id,
          graph_version: data.graph_version_id, duration: duration(data.duration_ms), description: data.message,
          correlation_id: data.correlation_id, error_code: data.error_code, metadata: data.metadata,
        }} />
        {(data.before_state || data.after_state) && <div className="mt-4"><Changes event={data} /></div>}
        <div className="toolbar mt-4">
          {data.workspace_id && <Button disabled={!workspace?.exists || reopen.isPending}
            onClick={() => reopen.mutate({ id: data.workspace_id!, path: workspacePath(data.workspace_id!) })}>Open workspace</Button>}
          {data.workspace_id && data.stage_id && stageRoutes[data.stage_id] && <Button
            disabled={!workspace?.exists || reopen.isPending || !workflow.enabled(data.stage_id)}
            onClick={() => reopen.mutate({ id: data.workspace_id!, path: stageRoutes[data.stage_id!] })}>Open workflow stage</Button>}
          {data.workspace_id && data.build_run_id && <Button disabled={!workspace?.exists || reopen.isPending}
            onClick={() => reopen.mutate({ id: data.workspace_id!, path: "/build/10" })}>Open Graph Build Manager</Button>}
          {data.build_run_id && <Button onClick={() => showRun(data.build_run_id!)}>View related execution events</Button>}
          {(data.severity === "warning" || data.severity === "error") && <Button onClick={() => {
            setFilter("q", data.correlation_id); setSelected("");
          }}>Filter by correlation ID</Button>}
          {project?.current_version && project.current_version === data.graph_version_id && <Button component={Link}
            to={`/published-graphs?${new URLSearchParams({ project: project.id, version: project.current_version, view: "explorer" })}`}>
            Open published graph
          </Button>}
        </div>
      </>}
    </Drawer>
  </>;
}
