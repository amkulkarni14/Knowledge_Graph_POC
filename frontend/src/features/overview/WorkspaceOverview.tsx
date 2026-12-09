import { useEffect } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Button, Chip, LinearProgress } from "@mui/material";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import type { ReactNode } from "react";
import { sessionsApi } from "../../api/sessionsApi";
import { graphsApi, sourcesApi } from "../../api/workflowApi";
import { useSavedOntologies } from "../../api/libraryApi";
import { useSessionStore } from "../../app/store";
import { stageNavigation } from "../../constants/stageNavigation";
import { stageRoutes } from "../../constants/stages.constants";
import { useData, useWorkspace } from "../../shared/hooks/useWorkspace";
import { Feedback, PageHeader, Panel } from "../../shared/ui/WorkspaceUi";
import { labels, type ConnectorId } from "../sources/guidedSources";
import { activeJobs, activateWorkspace, lastStage, progress, RecentActivity, workspaceDate, workspaceStatus } from "./workspacePresentation";

const descriptions: Record<number, string> = {
  1: "Define the business questions and data in scope.",
  2: "Connect a source and confirm its assets.",
  3: "Extract metadata and review candidate relationships.",
  5: "Map source tables to entities and relationships.",
  6: "Generate ontology suggestions.", 7: "Review ontology mappings.",
  8: "Check ontology structure and mappings.", 9: "Manage ontology versions.",
  10: "Configure and run the graph build.",
  11: "Inspect extracted records.", 12: "Review data quality findings.",
  13: "Review standardized records and merged entities.",
  14: "Inspect the constructed graph.", 15: "Review graph validation.",
  16: "Save a snapshot or publish a validated graph.",
};

export default function WorkspaceOverviewRoute() {
  const { workspaceId = "" } = useParams();
  return <RestoreWorkspace key={workspaceId} requested={workspaceId}><WorkspaceOverview /></RestoreWorkspace>;
}

export function RestoreWorkspace({ requested, children }: { requested: string; children: ReactNode }) {
  const active = useSessionStore((state) => state.id);
  const client = useQueryClient();
  const restored = useQuery({
    queryKey: ["workspace-reopen", requested], queryFn: () => sessionsApi.reopen(requested),
    enabled: active !== requested, staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (active !== requested && restored.data?.id === requested) activateWorkspace(client, restored.data);
  }, [active, requested, client, restored.data]);
  if (active === requested) return children;
  return <Panel title="Workspace Overview">
    <Feedback pending={restored.isPending || restored.isFetching} error={restored.error} />
    {restored.isError && <Button component={Link} to="/">Back to Home</Button>}
  </Panel>;
}

function WorkspaceOverview() {
  const { id, session, workflow, done, can } = useWorkspace();
  const workspace = session.data;
  const summary = workspace?.summary;
  const busy = activeJobs.includes(String(workspace?.job?.status));
  const readiness = useData(["overview", "readiness", workspace?.source_version,
    workspace?.completed_stages, workspace?.job?.id, workspace?.job?.status, workspace?.snapshot],
  (signal) => graphsApi.readiness(id, signal), !!workspace && !busy && (done.includes(15) || !!workspace.snapshot));
  const sources = useData(["sources"], (signal) => sourcesApi.read(id, signal), !!workspace);
  const health = useData(["overview", "source-health", workspace?.source_version],
    (signal) => sourcesApi.health(id, signal), done.includes(2) && !workspace?.reconnect_required && !busy);
  const ontologies = useSavedOntologies(id);
  if (!workspace) return <Feedback pending={session.isPending} error={session.error} />;
  const graph = busy || readiness.isFetching || readiness.isError ? undefined : readiness.data?.source;
  const explorePath = graph === "snapshot" ? "/explorer?recovered=1" : "/explorer";
  const started = !!(done.length || workspace.historical_stages?.length);
  const nextStage = workspace.reconnect_required ? 2 : workflow.order.find((stage) => !done.includes(stage) && can(stage));
  const percent = progress(workspace, workflow.order);
  const state = workspaceStatus({ ...workspace, graph_source: graph });
  const assets = Array.isArray(sources.data?.assets) ? sources.data.assets.filter((item): item is string => typeof item === "string") : [];
  const source = summary?.source_type;
  const sourceType = typeof source === "string" ? source : sources.data?.mode;
  const sourceLabel = typeof sourceType === "string" && Object.hasOwn(labels, sourceType)
    ? labels[sourceType as ConnectorId] : summary?.source_name ?? "Not configured";
  const hasHistorical = !!workspace.historical_stages?.length;
  const jobSteps = Array.isArray(workspace.job?.steps) ? workspace.job.steps as { stage: number; status: string }[] : [];
  const activeStage = busy ? jobSteps.find((step) => step.status === "running")?.stage : undefined;
  const saved = ontologies.data?.filter((item) => item.workspace_id === id) ?? [];
  const liveOntology = summary?.ontology;
  return <>
    <PageHeader title={workspace.name} eyebrow="KNOWLEDGE WORKSPACE"
      description={`${state} · Last completed: ${lastStage(workspace, workflow.order)} · Updated: ${workspaceDate(workspace.updated_at)} · ${sourceLabel}`}
      action={<div className="toolbar">
        {graph && <Button variant="contained" component={Link} to={explorePath}>Explore Knowledge Graph</Button>}
        {nextStage && !busy && <Button variant={graph ? "outlined" : "contained"} component={Link}
          to={nextStage === 4 ? "/metadata?section=analysis" : stageRoutes[nextStage]}>
          {started ? "Continue Workflow" : "Start Workflow"}
        </Button>}
      </div>} />
    {workspace.reconnect_required && <Alert severity="warning" className="mb-4">
      Reconnect the source before running steps that need live data. Verified snapshots remain available for exploration.
    </Alert>}
    {String(workspace.job?.status) === "interrupted" && <Alert severity="warning" className="mb-4">
      The previous build was interrupted. Review its results before starting another build.
    </Alert>}
    {workspace.recovery_issues?.map((issue) => <Alert key={issue} severity="info" className="mb-3">{issue}</Alert>)}
    <Feedback error={readiness.error} />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
      <Panel title="Workflow Progress">
        <strong>{percent}%</strong>
        <LinearProgress variant="determinate" value={percent} aria-label="Workspace workflow progress" className="mt-2" />
        {hasHistorical && <p className="muted">Current progress · {progress(workspace, workflow.order, true)}% recorded</p>}
      </Panel>
      <Panel title="Graph Nodes"><strong>{graph ? readiness.data?.nodes ?? "—" : "—"}</strong>
        {!graph && summary?.nodes != null && hasHistorical && <p className="muted">Historical: {summary.nodes}</p>}
      </Panel>
      <Panel title="Graph Relationships"><strong>{graph ? readiness.data?.edges ?? "—" : "—"}</strong>
        {!graph && summary?.edges != null && hasHistorical && <p className="muted">Historical: {summary.edges}</p>}
      </Panel>
      <Panel title="Source Tables or Assets"><strong>{assets.length || (summary?.tables ?? (summary?.source_files || "—"))}</strong></Panel>
    </div>
    {graph === "snapshot" && <p className="muted mb-4">Graph counts are from the verified workspace snapshot.</p>}
    {graph === "memory" && readiness.data?.previous && <p className="muted mb-4">
      Graph counts are from the previous validated build.
    </p>}
    <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-5">
      <div className="flex flex-col gap-5">
        <Panel title="Workflow Stages">
          {workflow.groups.map(({ title, numbers }) => <Accordion key={title} disableGutters defaultExpanded={numbers.includes(nextStage ?? activeStage ?? 0)}>
            <AccordionSummary expandIcon={<ChevronDown size={16} />}>
              <strong>{title}</strong><small className="muted ml-2">{numbers.filter((stage) => done.includes(stage)).length} of {numbers.length} complete</small>
            </AccordionSummary>
            <AccordionDetails>
              <div className="workflow-list">
                {numbers.filter((stage) => stage !== 4).map((stage) => {
                  const item = stageNavigation[stage];
                  if (!item) return null;
                  const complete = done.includes(stage) && (stage !== 3 || done.includes(4));
                  const permitted = complete || can(stage) || (stage === 3 && done.includes(3));
                  const outcome = jobSteps.find((step) => step.stage === stage)?.status;
                  const stageState = stage === activeStage ? "Running" : outcome === "failed" ? "Failed" :
                    outcome === "interrupted" ? "Interrupted" : complete ? "Completed" : permitted ? "Pending" : "Waiting";
                  const Icon = item.icon;
                  const content = <>
                    <span className={`stage-icon ${complete ? "done" : ""}`}>{complete ? <Check size={14} /> : <Icon size={14} />}</span>
                    <span className="stage-label">{item.title}<small className="muted block">{descriptions[stage]}</small></span>
                    <Chip size="small" variant="outlined" color={complete ? "success" : "default"} label={stageState} />
                    {permitted && <ArrowRight size={14} aria-hidden />}
                  </>;
                  return permitted ? <Link key={stage} className="stage-item" to={stageRoutes[stage]}>{content}</Link>
                    : <div key={stage} className="stage-item" aria-disabled="true">{content}</div>;
                })}
              </div>
            </AccordionDetails>
          </Accordion>)}
        </Panel>
        <RecentActivity id={id} />
      </div>
      <div className="flex flex-col gap-5">
        <Panel title="Connections" action={<Button component={Link} to="/sources">Manage Source</Button>}>
          <div className="report-row"><span>Source type</span><strong>{sourceLabel}</strong></div>
          <div className="report-row"><span>Connection</span><strong>{workspace.reconnect_required ? "Reconnect required" :
            health.data?.status === "available" ? "Connected" : health.data?.status === "unavailable" ? "Unavailable" :
              done.includes(2) ? "Configured" : "Not connected"}</strong></div>
          {summary?.source_files ? <div className="report-row"><span>Uploaded files</span><strong>{summary.source_files}</strong></div> : null}
          {!!assets.length && <details><summary>Confirmed assets ({assets.length})</summary><ul className="max-h-40 overflow-auto">
            {assets.map((asset) => <li key={asset} className="break-all">{asset}</li>)}</ul></details>}
        </Panel>
        <Panel title="Data Analysis">
          {summary?.tables == null ? <p className="muted">Extract and analyze the schema to see table statistics.</p> :
            <div className="report-row"><span>Catalog tables</span><strong>{summary.tables}</strong></div>}
          {summary?.columns != null && <div className="report-row"><span>Catalog columns</span><strong>{summary.columns}</strong></div>}
          {summary?.foreign_keys != null && <div className="report-row"><span>Foreign keys</span><strong>{summary.foreign_keys}</strong></div>}
          {Object.entries(summary?.table_types ?? {}).map(([type, count]) =>
            <div key={type} className="report-row capitalize"><span>{type} tables</span><strong>{count}</strong></div>)}
          {graph && <><div className="report-row"><span>Graph nodes</span><strong>{readiness.data?.nodes}</strong></div>
            <div className="report-row"><span>Graph relationships</span><strong>{readiness.data?.edges}</strong></div></>}
          <div className="report-row"><span>Data quality</span><strong>{done.includes(12) ? "Completed" :
            jobSteps.some((step) => step.stage === 12 && step.status === "failed") ? "Failed" : "No current result"}</strong></div>
          {(can(3) || done.includes(3)) && <Button component={Link}
            to={done.includes(4) ? "/metadata?section=analysis" : "/metadata"}>Open Schema Extraction &amp; Analysis</Button>}
        </Panel>
        <Panel title="Created Ontologies" action={(can(5) || done.includes(5)) && <Button component={Link} to="/ontology">Open Ontology Studio</Button>}>
          <Feedback pending={ontologies.isLoading} error={ontologies.error} />
          {saved.map((item) => <details key={item.ontology_id} className="mb-2">
            <summary className="font-semibold cursor-pointer">{item.name} · {item.ontology_id}</summary>
            <p className="muted">Modified {workspaceDate(item.updated_at)}</p>
            {liveOntology?.id === item.ontology_id && <p className="muted">Workspace status: {liveOntology.status}</p>}
            {item.versions.map((version) => <div className="report-row" key={version.version ?? "draft"}>
              <span>{version.version == null ? "Working draft" : `Version ${version.version}`} · {version.status}</span>
              <span>{version.classes} classes · {version.relationships} relationships</span>
            </div>)}
          </details>)}
          {liveOntology && !saved.some((item) => item.ontology_id === liveOntology.id) && <div>
            <strong>{liveOntology.name} · {liveOntology.id}</strong>
            <p className="muted">Version {liveOntology.version} · {liveOntology.status} · {liveOntology.classes} classes · {liveOntology.relationships} relationships</p>
          </div>}
          {!saved.length && !liveOntology && !ontologies.isLoading && <p className="muted">No ontology models in this workspace.</p>}
        </Panel>
        <Panel title="Quick Actions">
          <div className="toolbar">
            {graph && <Button component={Link} to={explorePath + (graph === "snapshot" ? "&view=path" : "?view=path")}>Path Analysis</Button>}
            {graph && <Button component={Link} to={explorePath + (graph === "snapshot" ? "&view=metrics" : "?view=metrics")}>Graph Metrics</Button>}
            {done.includes(14) && !busy && <Button component={Link} to="/business-insights">View Business Insights</Button>}
            {(done.includes(15) || graph === "snapshot") && !busy && <Button component={Link} to="/storage">Storage &amp; Snapshots</Button>}
            {done.includes(12) && !busy && <Button component={Link} to="/build/12">View Quality Report</Button>}
            <Button component={Link} to={`/audit-log?workspace_id=${encodeURIComponent(id)}`}>View Audit Logs</Button>
          </div>
        </Panel>
      </div>
    </div>
  </>;
}
