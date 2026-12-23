import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, TextField, MenuItem, Tabs, Tab, Alert, Chip } from "@mui/material";
import { Maximize2 } from "lucide-react";
import { graphsApi, ontologyApi, snapshotsApi, investigationsApi } from "../../api/workflowApi";
import { get, sessionPath } from "../../api/client";
import { useData, useWorkspace } from "../../shared/hooks/useWorkspace";
import { useGraphStore } from "../../app/store";
import {
  DataTable,
  Feedback,
  PageHeader,
  Panel,
  Report,
} from "../../shared/ui/WorkspaceUi";
import type { JsonObject, GraphSelection, Schema } from "../../types/common.types";
import { colorForLabel } from "../../constants/stages.constants";
import GraphCanvas from "./GraphCanvas";
import GraphQuestions from "./GraphQuestions";
import EntityExplorer from "./EntityExplorer";
const relationshipType = (edge: Schema<"GraphView">["edges"][number]) =>
  String(edge.properties.type ?? edge.properties.label ?? edge.key);

export default function ExplorerPage() {
  const { id, done, session } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const { selected, layout, select, setLayout } = useGraphStore();
  const [snapshotPreference, setSnapshot] = useState<boolean>();
  const snapshot = snapshotPreference ?? (searchParams.get("recovered") === "1" ||
    (!done.includes(14) && Boolean(session.data?.snapshot)));
  const [ontology, setOntology] = useState("");
  const [build, setBuild] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [label, setLabel] = useState("");
  const [focus, setFocus] = useState("");
  const [hops, setHops] = useState(1);
  const [limit, setLimit] = useState(150);
  const [offset, setOffset] = useState(0);
  const [fit, setFit] = useState(0);
  const [entitySearchRevision, setEntitySearchRevision] = useState(0);
  const [relationship, setRelationship] = useState("");
  const [evidence, setEvidence] = useState<{ scope: string; graph: Schema<"GraphView"> }>();
  const view = searchParams.get("view");
  const tab = view === "path" ? 1 : view === "metrics" ? 2 : 0;
  const [edge, setEdge] = useState<JsonObject | null>(null);
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [maxHops, setMaxHops] = useState(20);
  const [pathInput, setPathInput] = useState<{
    source: string;
    target: string;
    max_hops: number;
    direction?: "in" | "out" | "both";
  } | null>(null);
  const [direction, setDirection] = useState<"in" | "out" | "both">("both");
  const [asOf, setAsOf] = useState("");
  const [recordedAsOf, setRecordedAsOf] = useState("");
  const [detailTab, setDetailTab] = useState<"properties" | "timeline" | "lineage" | "evidence" | "conflicts">("properties");
  const [investigationSearch, setInvestigationSearch] = useState("");
  const [investigationNotice, setInvestigationNotice] = useState("");
  const [investigationMode, setInvestigationMode] = useState<"explore" | "dependencies" | "impact" | "root-cause" | "analytics">("explore");
  const [dependencyMode, setDependencyMode] = useState<"upstream" | "downstream" | "both">("both");
  const [seedInput, setSeedInput] = useState("");
  const [scenario, setScenario] = useState(false);
  const [problemInput, setProblemInput] = useState("");
  const [observedProblemAt, setObservedProblemAt] = useState("");
  const [analyticsAlgorithm, setAnalyticsAlgorithm] = useState("pagerank");
  const [analyticsDirected, setAnalyticsDirected] = useState(true);
  const [analyticsTopK, setAnalyticsTopK] = useState(25);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const draft = useData(
    ["ontology", "draft"],
    (signal) => ontologyApi.draft(id, signal),
    done.includes(5),
  );
  const recovery = session.data?.snapshot;
  const oid = ontology || (snapshot && recovery?.ontology_id) || draft.data?.ontology_id || "";
  const selection: GraphSelection = snapshot
    ? { ontology_id: oid, build_id: build || (oid === recovery?.ontology_id ? recovery?.build_id : undefined) }
    : {};
  const enabled = snapshot ? !!oid : done.includes(14);
  const questionScope = JSON.stringify([id, session.data?.source_version, selection]);
  const snapshots = useData(
    ["snapshots", oid],
    (signal) => snapshotsApi.list(id, oid, signal),
    snapshot && !!oid,
  );
  const graph = useData(
    ["graph", "data", selection, label, focus, hops, limit, asOf, recordedAsOf],
    (signal) =>
      graphsApi.data(
        id,
        {
          ...selection,
          labels: label ? [label] : undefined,
          focus: focus || undefined,
          hops,
          limit,
          edge_limit: 1000,
          as_of: asOf || undefined,
          recorded_as_of: recordedAsOf || undefined,
        },
        signal,
      ),
    enabled,
  );
  const nodes = useData(
    ["graph", "nodes", selection, debounced, label, offset],
    (signal) =>
      graphsApi.nodes(
        id,
        {
          ...selection,
          search: debounced,
          label: label || undefined,
          offset,
          limit: 25,
        },
        signal,
      ),
    enabled,
  );
  const detail = useData(
    ["graph", "node", selection, selected],
    (signal) =>
      graphsApi.node(id, { ...selection, node_id: selected! }, signal),
    enabled && !!selected,
  );
  const explanation = useData(
    ["graph", "explain", selection, selected, edge, detailTab, asOf, recordedAsOf],
    (signal) => edge
      ? graphsApi.explainRelationship(id, { ...selection, source: String(edge.source), target: String(edge.target), key: String(edge.key), as_of: asOf || undefined, recorded_as_of: recordedAsOf || undefined }, signal)
      : graphsApi.explainEntity(id, { ...selection, node_id: selected!, as_of: asOf || undefined, recorded_as_of: recordedAsOf || undefined }, signal),
    enabled && (!!selected || !!edge) && detailTab !== "properties",
  );
  const nodeProperties = detail.data?.properties as JsonObject | undefined;
  const edgeProperties = (edge?.properties ?? edge) as JsonObject | null;
  const evidenceId = (edge ? edgeProperties : nodeProperties)?.evidence_id;
  const documentReference = typeof evidenceId === "string" && /^[0-9a-f]{64}:\d+$/.test(evidenceId)
    ? evidenceId : "";
  const documentEvidence = useData(
    ["document-evidence", documentReference],
    (signal) => get<{ text: string; locator: Record<string, string | number> }>(
      sessionPath(id, "/documents/" + documentReference.replace(":", "/evidence/")), undefined, signal,
    ),
    !!documentReference,
  );
  const metrics = useData(
    ["graph", "metrics", selection],
    (signal) => graphsApi.metrics(id, selection, signal),
    enabled,
  );
  const path = useData(
    ["graph", "path", selection, pathInput],
    (signal) => graphsApi.path(id, { ...selection, ...pathInput! }, signal),
    enabled && !!pathInput,
  );
  const dependencies = useData(
    ["graph", "dependencies", selection, selected, dependencyMode, hops, relationship, label, asOf, recordedAsOf],
    (signal) => graphsApi.dependencyTraversal(id, { ...selection, node_id: selected!, mode: dependencyMode,
      max_hops: hops, relationship_type: relationship || undefined, entity_type: label || undefined,
      as_of: asOf || undefined, recorded_as_of: recordedAsOf || undefined, limit: 200 }, signal),
    enabled && investigationMode === "dependencies" && !!selected,
  );
  const seeds = useMemo(() => [...new Set(seedInput.split(",").map((value) => value.trim()).filter(Boolean))], [seedInput]);
  const impactBody = useMemo(() => ({ ...selection, seeds, max_hops: hops, limit: 200,
    entity_type: label || undefined, relationship_type: relationship || undefined,
    as_of: asOf || undefined, recorded_as_of: recordedAsOf || undefined }),
    [selection, seeds, hops, label, relationship, asOf, recordedAsOf]);
  const impact = useData(
    ["graph", scenario ? "what-if" : "impact", impactBody],
    (signal) => scenario ? graphsApi.whatIf(id, impactBody, signal) : graphsApi.impactAnalysis(id, impactBody, signal),
    enabled && investigationMode === "impact" && seeds.length > 0,
  );
  const problems = useMemo(() => [...new Set(problemInput.split(",").map((value) => value.trim()).filter(Boolean))], [problemInput]);
  const rootCauseBody = useMemo(() => ({ ...selection, problems, max_hops: hops, limit: 200,
    entity_type: label || undefined, relationship_type: relationship || undefined,
    as_of: asOf || undefined, recorded_as_of: recordedAsOf || undefined,
    observed_problem_at: observedProblemAt || undefined }),
    [selection, problems, hops, label, relationship, asOf, recordedAsOf, observedProblemAt]);
  const rootCause = useData(
    ["graph", "root-cause", rootCauseBody],
    (signal) => graphsApi.rootCause(id, rootCauseBody, signal),
    enabled && investigationMode === "root-cause" && problems.length > 0,
  );
  const analyticsBody = useMemo(() => ({ ...selection, algorithm: analyticsAlgorithm, directed: analyticsDirected,
    top_k: analyticsTopK, entity_type: label || undefined, relationship_type: relationship || undefined,
    as_of: asOf || undefined, recorded_as_of: recordedAsOf || undefined }),
    [selection, analyticsAlgorithm, analyticsDirected, analyticsTopK, label, relationship, asOf, recordedAsOf]);
  const analytics = useData(["graph", "analytics", analyticsBody],
    () => graphsApi.analytics(id, analyticsBody), enabled && investigationMode === "analytics");
  const analyticsScores = useMemo(() => {
    const payload = analytics.data as JsonObject | undefined;
    const results = payload?.results as JsonObject | undefined;
    const rows = results?.[analyticsAlgorithm];
    return Array.isArray(rows) ? Object.fromEntries(rows.map((row: JsonObject) => [String(row.node_id), Number(row.score) || 0])) : {};
  }, [analytics.data, analyticsAlgorithm]);
  const evidenceGraph = evidence?.scope === questionScope ? evidence.graph : undefined;
  const displayed = evidenceGraph ?? graph.data;
  const types = useMemo(() => [...new Set((displayed?.edges ?? []).map(relationshipType))].sort(), [displayed]);
  const visibleGraph = useMemo(() => {
    if (!displayed || !relationship || !types.includes(relationship)) return displayed;
    const edges = displayed.edges.filter((edge) => relationshipType(edge) === relationship);
    const endpoints = new Set(edges.flatMap(({ source, target }) => [source, target]));
    return { ...displayed, edges, nodes: displayed.nodes.filter(({ id }) => endpoints.has(id)) };
  }, [displayed, relationship, types]);
  const highlightedPath = useMemo(() =>
    tab === 1 && Array.isArray(path.data?.nodes) ? path.data.nodes.map(String) :
    investigationMode === "root-cause" && Array.isArray(rootCause.data?.candidates) && Array.isArray(rootCause.data.candidates[0]?.path)
      ? (rootCause.data.candidates[0].path as unknown[]).map(String) : undefined, [tab, path.data, investigationMode, rootCause.data]);
  const labels = Array.from(
    new Set([
      ...(draft.data?.classes?.map((c) => c.name) ?? []),
      ...(graph.data?.nodes.map((n) =>
        String(n.properties.label ?? "Entity"),
      ) ?? []),
    ]),
  );
  const savedInvestigations = useData(["investigations", investigationSearch],
    (signal) => investigationsApi.list(id, { search: investigationSearch || undefined, limit: 50 }, signal), !!id);
  const investigationState = useMemo(() => ({ mode: investigationMode, selected_entities: [...new Set([selected, ...seeds, ...problems].filter(Boolean))],
    snapshot: selection.ontology_id ? selection : undefined, filters: { entity_type: label || undefined, relationship_type: relationship || undefined,
      as_of: asOf || undefined, recorded_as_of: recordedAsOf || undefined, direction, depth: hops },
    parameters: { dependencyMode, scenario, analyticsAlgorithm, analyticsDirected, analyticsTopK, observedProblemAt },
    visualization: { layout } }), [investigationMode, selected, seeds, problems, selection, label, relationship, asOf, recordedAsOf, direction, hops, dependencyMode, scenario, analyticsAlgorithm, analyticsDirected, analyticsTopK, observedProblemAt, layout]);
  async function saveInvestigation() {
    const name = window.prompt("Investigation name");
    if (!name?.trim()) return;
    try {
      await investigationsApi.create(id, { name: name.trim(), description: window.prompt("Description (optional)") ?? "", state: investigationState });
      setInvestigationNotice("Investigation saved.");
      void savedInvestigations.refetch();
    } catch (error) { setInvestigationNotice(error instanceof Error ? error.message : "Unable to save investigation."); }
  }
  async function restoreInvestigation(item: JsonObject) {
    try {
      const restored = await investigationsApi.restore(id, String(item.id));
      const recovery = restored.restore as JsonObject | undefined;
      if (Array.isArray(recovery?.stale_entities) && recovery.stale_entities.length) {
        setInvestigationNotice("Restored with stale entities requiring revalidation.");
      } else setInvestigationNotice("Investigation restored.");
      const state = restored.state as JsonObject | undefined;
      const mode = state?.mode;
      if (["explore", "dependencies", "impact", "root-cause", "analytics"].includes(String(mode))) setInvestigationMode(mode as typeof investigationMode);
      const entities = state?.selected_entities;
      if (Array.isArray(entities) && entities[0]) select(String(entities[0]));
      const filters = state?.filters as JsonObject | undefined;
      if (filters) { setLabel(String(filters.entity_type ?? "")); setRelationship(String(filters.relationship_type ?? "")); setAsOf(String(filters.as_of ?? "")); setRecordedAsOf(String(filters.recorded_as_of ?? "")); }
      const parameters = state?.parameters as JsonObject | undefined;
      if (parameters) { setDependencyMode(parameters.dependencyMode as typeof dependencyMode || "both"); setScenario(Boolean(parameters.scenario)); setAnalyticsAlgorithm(String(parameters.analyticsAlgorithm ?? "pagerank")); setAnalyticsDirected(parameters.analyticsDirected !== false); setAnalyticsTopK(Number(parameters.analyticsTopK ?? 25)); setObservedProblemAt(String(parameters.observedProblemAt ?? "")); }
    } catch (error) { setInvestigationNotice(error instanceof Error ? error.message : "Unable to restore investigation."); }
  }
  const onNode = useCallback(
    (node: string) => {
      select(node);
      setEdge(null);
    },
    [select],
  );
  const onEdge = useCallback(
    (e: JsonObject) => {
      setEdge(e);
      select(null);
    },
    [select],
  );
  function resetSelection() {
    select(null);
    setEdge(null);
    setFocus("");
    setOffset(0);
    setPathInput(null);
  }
  return (
    <>
      <PageHeader
        eyebrow="GRAPH EXPLORATION"
        title="Explore your knowledge graph"
        description="Search entities, inspect relationships, and trace connections in a bounded view of the current graph or a saved snapshot."
        action={
          <>
          <Button
            variant="outlined"
            onClick={() => setFit(fit + 1)}
            startIcon={<Maximize2 size={15} />}
          >
            Fit graph
          </Button>
          <Button variant="contained" onClick={() => void saveInvestigation()}>Save investigation</Button>
          </>
        }
      />
      <Panel title="Saved investigations">
        <div className="toolbar mb-3">
          <TextField size="small" label="Search investigations" value={investigationSearch} onChange={(event) => setInvestigationSearch(event.target.value)} />
          {investigationNotice && <Alert severity="info">{investigationNotice}</Alert>}
        </div>
        <Feedback pending={savedInvestigations.isFetching} error={savedInvestigations.error} onRetry={() => void savedInvestigations.refetch()} />
        {Array.isArray(savedInvestigations.data?.items) && savedInvestigations.data.items.length === 0 && <p className="muted">No saved investigations.</p>}
        {Array.isArray(savedInvestigations.data?.items) && (savedInvestigations.data.items as JsonObject[]).map((item) => (
          <div className="flex items-center justify-between border-b py-2" key={String(item.id)}>
            <div><strong>{String(item.name)}</strong><div className="muted text-xs">Updated {String(item.updated_at ?? "")}</div></div>
            <div className="toolbar">
              <Button size="small" onClick={() => void restoreInvestigation(item)}>Open</Button>
              <Button size="small" onClick={async () => { const name = window.prompt("New name", String(item.name)); if (name) { try { await investigationsApi.update(id, String(item.id), { name, fingerprint: item.fingerprint }); void savedInvestigations.refetch(); setInvestigationNotice("Investigation renamed."); } catch (error) { setInvestigationNotice(error instanceof Error ? error.message : "Unable to update investigation."); } } }}>Rename</Button>
              <Button size="small" color="error" onClick={async () => { if (window.confirm("Delete this investigation?")) { await investigationsApi.remove(id, String(item.id)); void savedInvestigations.refetch(); setInvestigationNotice("Investigation deleted."); } }}>Delete</Button>
            </div>
          </div>
        ))}
      </Panel>
      <Panel title="Graph source and filters">
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <TextField
            select
            label="Graph source"
            value={snapshot ? "snapshot" : "memory"}
            onChange={(e) => {
              setSnapshot(e.target.value === "snapshot");
              resetSelection();
            }}
          >
            <MenuItem value="memory">Current session graph</MenuItem>
            <MenuItem value="snapshot">Saved snapshot</MenuItem>
          </TextField>
          {snapshot && (
            <>
              <TextField
                label="Ontology ID"
                value={oid}
                onChange={(e) => {
                  setOntology(e.target.value);
                  setBuild("");
                  resetSelection();
                }}
              />
              <TextField
                select
                label="Snapshot"
                value={snapshots.data?.some(s=>String(s.build_id)===build)?build:""}
                onChange={(e) => {
                  setBuild(e.target.value);
                  resetSelection();
                }}
              >
                <MenuItem value="">CURRENT</MenuItem>
                {snapshots.data?.map((s) => (
                  <MenuItem key={String(s.build_id)} value={String(s.build_id)}>
                    {String(s.build_id)}
                  </MenuItem>
                ))}
              </TextField>
            </>
          )}
          <TextField
            select
            label="Entity label"
            value={label}
            helperText={label ? "Choose All labels to see links to other entity types." : undefined}
            onChange={(e) => {
              setLabel(e.target.value);
              setOffset(0);
            }}
          >
            <MenuItem value="">All labels</MenuItem>
            {labels.map((l) => (
              <MenuItem value={l} key={l}>
                {l}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Layout"
            value={layout}
            onChange={(e) => setLayout(e.target.value)}
          >
            {[
              ["cose", "Force-directed"],
              ["circle", "Circle"],
              ["grid", "Grid"],
              ["label-grid", "Grid grouped by label"],
              ["breadthfirst", "Hierarchy"],
            ].map(([v, l]) => (
              <MenuItem key={v} value={v}>
                {l}
              </MenuItem>
            ))}
          </TextField>
          <TextField select label="Traversal direction" value={direction} onChange={(e) => setDirection(e.target.value as "in" | "out" | "both")}>
            <MenuItem value="both">Both directions</MenuItem>
            <MenuItem value="in">Incoming</MenuItem>
            <MenuItem value="out">Outgoing</MenuItem>
          </TextField>
          <TextField
            label="Node limit"
            type="number"
            value={limit}
            onChange={(e) =>
              setLimit(Math.max(1, Math.min(500, Number(e.target.value) || 1)))
            }
            slotProps={{ htmlInput: { min: 1, max: 500 } }}
          />
          <TextField label="Effective time" type="datetime-local" value={asOf}
            onChange={(e) => setAsOf(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Recorded as of" type="datetime-local" value={recordedAsOf}
            onChange={(e) => setRecordedAsOf(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        </div>
        <Feedback error={snapshots.error} />
      </Panel>
      <Panel title="Investigation mode">
        <Tabs value={investigationMode} onChange={(_, value) => setInvestigationMode(value)}>
          <Tab value="explore" label="Explore" />
          <Tab value="dependencies" label="Dependencies" />
          <Tab value="impact" label="Impact Analysis" />
          <Tab value="root-cause" label="Root Cause" />
          <Tab value="analytics" label="Analytics" />
        </Tabs>
        {investigationMode === "dependencies" && (
          <div className="toolbar mt-4">
            <TextField select size="small" label="Semantic direction" value={dependencyMode}
              onChange={(event) => setDependencyMode(event.target.value as "upstream" | "downstream" | "both")}>
              <MenuItem value="both">Both</MenuItem><MenuItem value="upstream">Upstream</MenuItem><MenuItem value="downstream">Downstream</MenuItem>
            </TextField>
            <Chip label={selected ? `Selected: ${selected}` : "Select an entity in the graph"} variant="outlined" />
            {dependencies.data && <Chip label={`${Array.isArray(dependencies.data.items) ? (dependencies.data.items as unknown[]).length : 0} dependency paths`} color="primary" variant="outlined" />}
          </div>
        )}
        {investigationMode === "impact" && (
          <div className="toolbar mt-4">
            <TextField label="Seed entities (comma-separated)" value={seedInput}
              onChange={(event) => setSeedInput(event.target.value)} placeholder={selected ?? "Entity IDs"} />
            <TextField select size="small" label="Scenario" value={scenario ? "what-if" : "impact"}
              onChange={(event) => setScenario(event.target.value === "what-if")}>
              <MenuItem value="impact">Impact analysis</MenuItem><MenuItem value="what-if">Read-only what-if</MenuItem>
            </TextField>
            {selected && !seeds.includes(selected) && <Button onClick={() => setSeedInput([...seeds, selected].join(", "))}>Add selected</Button>}
            <Chip label={`${seeds.length} seed${seeds.length === 1 ? "" : "s"}`} variant="outlined" />
          </div>
        )}
        {investigationMode === "root-cause" && (
          <div className="toolbar mt-4">
            <TextField label="Problem entities (comma-separated)" value={problemInput}
              onChange={(event) => setProblemInput(event.target.value)} placeholder={selected ?? "Entity IDs"} />
            <TextField label="Observed problem time" type="datetime-local" value={observedProblemAt}
              onChange={(event) => setObservedProblemAt(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
            {selected && !problems.includes(selected) && <Button onClick={() => setProblemInput([...problems, selected].join(", "))}>Add selected</Button>}
            <Chip label={`${problems.length} problem${problems.length === 1 ? "" : "s"}`} variant="outlined" />
          </div>
        )}
      </Panel>
      {investigationMode === "dependencies" && (
        <Panel title="Semantic dependency results">
          <Feedback pending={dependencies.isFetching} error={dependencies.error} onRetry={() => void dependencies.refetch()} />
          {!selected && <Alert severity="info">Select an entity to inspect semantic dependencies.</Alert>}
          {selected && !dependencies.isFetching && !dependencies.error && (!dependencies.data?.items || (dependencies.data.items as unknown[]).length === 0) &&
            <Alert severity="info">No explicit propagating dependency relationships matched these filters.</Alert>}
          {Array.isArray(dependencies.data?.items) && dependencies.data.items.length > 0 && (
            <DataTable rows={dependencies.data.items as JsonObject[]} />
          )}
          {Boolean(dependencies.data?.truncated) && <Alert severity="warning" className="mt-3">Results were truncated by the traversal limit.</Alert>}
          {Array.isArray(dependencies.data?.items) && (dependencies.data.items as JsonObject[]).some((item) => item.classification === "unclassified") &&
            <Alert severity="info" className="mt-3">Unclassified relationships are excluded from semantic dependency traversal.</Alert>}
        </Panel>
      )}
      {investigationMode === "impact" && (
        <Panel title={scenario ? "Read-only disruption scenario" : "Impact analysis results"}>
          <Feedback pending={impact.isFetching} error={impact.error} onRetry={() => void impact.refetch()} />
          {!seeds.length && <Alert severity="info">Select or enter at least one seed entity.</Alert>}
          {seeds.length > 0 && !impact.isFetching && !impact.error && !impact.data?.affected_entities &&
            <Alert severity="info">No propagating dependencies matched the selected seeds and filters.</Alert>}
          {impact.data && (
            <>
              <div className="toolbar mb-3">
                <Chip label={`Affected: ${String(impact.data.affected_count ?? 0)}`} color="primary" variant="outlined" />
                <Chip label={`Direct: ${String(impact.data.direct_count ?? 0)}`} variant="outlined" />
                <Chip label={`Indirect: ${String(impact.data.indirect_count ?? 0)}`} variant="outlined" />
                <Chip label={`Confirmed: ${String(impact.data.confirmed_count ?? 0)}`} variant="outlined" />
              </div>
              <Alert severity="info" className="mb-3">Potential exposure is not confirmed impact. No severity, probability or financial loss is inferred.</Alert>
              {Array.isArray(impact.data.affected_entities) && <DataTable rows={impact.data.affected_entities as JsonObject[]} />}
              {Boolean(impact.data.truncated) && <Alert severity="warning" className="mt-3">Results were truncated by the configured traversal limit.</Alert>}
            </>
          )}
        </Panel>
      )}
      {investigationMode === "root-cause" && (
        <Panel title="Root cause investigation">
          <Feedback pending={rootCause.isFetching} error={rootCause.error} onRetry={() => void rootCause.refetch()} />
          {!problems.length && <Alert severity="info">Select or enter at least one problem entity.</Alert>}
          {problems.length > 0 && !rootCause.isFetching && !rootCause.error && (!Array.isArray(rootCause.data?.candidates) || rootCause.data.candidates.length === 0) &&
            <Alert severity="info">No explicit dependency or causal relationships matched these problems.</Alert>}
          {Array.isArray(rootCause.data?.candidates) && rootCause.data.candidates.length > 0 && (
            <>
              <Alert severity="info" className="mb-3">Connectivity and temporal relevance identify potential contributors only; causality requires recorded evidence.</Alert>
              <DataTable rows={rootCause.data.candidates as JsonObject[]} />
              {(rootCause.data.candidates as JsonObject[]).map((candidate, index) => (
                <details className="mt-3" key={`${String(candidate.candidate)}-${index}`}>
                  <summary className="cursor-pointer">{String(candidate.candidate)} — {String(candidate.classification)}</summary>
                  <div className="mt-2 muted">{String(candidate.temporal_relevance ?? "unknown validity")} · {candidate.missing_evidence ? "Missing evidence" : "Evidence available"}</div>
                  <pre className="text-xs mt-2 whitespace-pre-wrap">{JSON.stringify({ evidence: candidate.evidence, supporting_evidence: candidate.supporting_evidence, contradictory_evidence: candidate.contradictory_evidence, lineage: candidate.lineage, uncertainty: candidate.uncertainty, path: candidate.path }, null, 2)}</pre>
                </details>
              ))}
            </>
          )}
          {Boolean(rootCause.data?.truncated) && <Alert severity="warning" className="mt-3">Results were truncated by the investigation limit.</Alert>}
        </Panel>
      )}
      {investigationMode === "analytics" && (
        <Panel title="Graph analytics">
          <div className="toolbar mb-4">
            <TextField select size="small" label="Algorithm" value={analyticsAlgorithm} onChange={(event) => setAnalyticsAlgorithm(event.target.value)}>
              <MenuItem value="degree">Degree centrality — structural connectivity</MenuItem>
              <MenuItem value="betweenness">Betweenness — bridge position</MenuItem>
              <MenuItem value="closeness">Closeness — graph proximity</MenuItem>
              <MenuItem value="pagerank">PageRank — linked importance</MenuItem>
              <MenuItem value="communities">Communities — structural groups</MenuItem>
              <MenuItem value="weak_components">Weak components — connectivity</MenuItem>
              <MenuItem value="strong_components">Strong components — directed cycles</MenuItem>
              <MenuItem value="density">Density — edge concentration</MenuItem>
            </TextField>
            <TextField select size="small" label="Graph mode" value={analyticsDirected ? "directed" : "undirected"} onChange={(event) => setAnalyticsDirected(event.target.value === "directed")}>
              <MenuItem value="directed">Directed</MenuItem><MenuItem value="undirected">Undirected</MenuItem>
            </TextField>
            <TextField label="Top results" type="number" size="small" value={analyticsTopK} onChange={(event) => setAnalyticsTopK(Math.max(1, Math.min(500, Number(event.target.value) || 1)))} />
          </div>
          <Feedback pending={analytics.isFetching} error={analytics.error} onRetry={() => void analytics.refetch()} />
          {analytics.data && <Alert severity="info" className="mb-3">Structural importance is not confirmed business risk. Qualified edges are handled according to the analytics scope.</Alert>}
          {analytics.data && (() => { const payload = analytics.data as JsonObject; const results = payload.results as JsonObject | undefined; const rows = results?.[analyticsAlgorithm]; const summary = payload.scope && typeof payload.scope === "object" ? payload.scope as JsonObject : { density: String(payload.density ?? "") }; return <DataTable rows={(Array.isArray(rows) ? rows : [summary]) as JsonObject[]} />; })()}
          {Boolean((analytics.data as JsonObject | undefined)?.truncated) && <Alert severity="warning" className="mt-3">Analytics results were truncated.</Alert>}
          {Boolean((analytics.data as JsonObject | undefined)?.limitations) && <p className="muted mt-3">{String((analytics.data as JsonObject).limitations)}</p>}
        </Panel>
      )}
      <GraphQuestions key={questionScope} id={id} selection={selection} scope={questionScope}
        enabled={enabled} asOf={asOf} recordedAsOf={recordedAsOf} showGraph={(result) => {
          setEvidence({ scope: questionScope, graph: result });
          setRelationship("");
          setEntitySearchRevision((revision) => revision + 1);
        }} />
      {!enabled && (
        <Alert severity="info" className="mt-5">
          Complete graph construction or choose a saved snapshot.
        </Alert>
      )}
      <EntityExplorer key={questionScope + "/" + entitySearchRevision}
        enabled={enabled && tab === 0 && !!id} path={id ? sessionPath(id, "/graphs") : ""} selection={selection} fitKey={fit} direction={direction}>
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_330px] gap-5 mt-5">
        <Panel
          title="Graph workspace"
          action={
            <span className="muted">
              {visibleGraph?.nodes.length ?? 0} visible /{" "}
              {visibleGraph?.total_nodes ?? 0} total nodes
            </span>
          }
        >
          <Feedback
            pending={graph.isFetching}
            error={graph.error}
            onRetry={() => void graph.refetch()}
          />
          <div className="graph-frame">
            {visibleGraph && (
              <GraphCanvas
                graph={visibleGraph}
                layout={layout}
                onSelect={onNode}
                onEdge={onEdge}
                fitKey={fit}
                path={highlightedPath}
                analyticsScores={investigationMode === "analytics" ? analyticsScores : undefined}
              />
            )}
          </div>
          <div className="toolbar mt-4">
            {types.length > 0 && <TextField select size="small" label="Relationship type"
              value={types.includes(relationship) ? relationship : ""}
              onChange={(event) => setRelationship(event.target.value)}>
              <MenuItem value="">All visible types</MenuItem>
              {types.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
            </TextField>}
            {evidenceGraph && <Button onClick={() => { setEvidence(undefined); setRelationship(""); }}>Clear query evidence</Button>}
            <Button onClick={() => {
              resetSelection();
              setEvidence(undefined);
              setLabel("");
              setRelationship("");
              setSearch("");
              setHops(1);
              setLimit(150);
              setLayout("cose");
              setFit((value) => value + 1);
            }}>Reset graph filters</Button>
            {labels.map((l) => (
              <span className="text-[11px] flex items-center gap-1.5" key={l}>
                <span
                  className="inline-block w-2 h-2 rounded-full"
                  style={{ background: colorForLabel(l) }}
                />
                {l}
              </span>
            ))}
          </div>
          {visibleGraph?.truncated && (
            <p className="muted mt-3">
              This is a bounded graph view. Use filters or neighborhood
              exploration to inspect other entities.
            </p>
          )}
        </Panel>
        <Panel title="Property inspector">
          <Feedback pending={detail.isFetching} error={detail.error} />
          {documentReference && <>
            <h3>Source evidence</h3>
            <Feedback pending={documentEvidence.isFetching} error={documentEvidence.error} />
            {documentEvidence.data && <>
              <small>{Object.entries(documentEvidence.data.locator).map(([key, value]) => `${key} ${value}`).join(", ")}</small>
              <p className="whitespace-pre-wrap break-words">{documentEvidence.data.text}</p>
            </>}
          </>}
          {edge ? (
            <>
              <Tabs value={detailTab} onChange={(_, value) => setDetailTab(value)}>
                <Tab value="properties" label="Properties" /><Tab value="timeline" label="Timeline" />
                <Tab value="lineage" label="Lineage" /><Tab value="evidence" label="Evidence" /><Tab value="conflicts" label="Conflicts" />
              </Tabs>
              {detailTab === "properties" && <Alert severity="info" className="mt-3">Semantic category: {String(edgeProperties?.semantic_category ?? "unknown")} · Dependency direction: {String(edgeProperties?.dependency_direction ?? "none")} · Propagation: {String(edgeProperties?.propagation ?? "none")}</Alert>}
              <Report value={detailTab === "properties" ? edge : explanation.data} />
              <Feedback pending={explanation.isFetching} error={explanation.error} />
            </>
          ) : selected ? (
            <>
              <Tabs value={detailTab} onChange={(_, value) => setDetailTab(value)}>
                <Tab value="properties" label="Properties" /><Tab value="timeline" label="Timeline" />
                <Tab value="lineage" label="Lineage" /><Tab value="evidence" label="Evidence" /><Tab value="conflicts" label="Conflicts" />
              </Tabs>
              <Report value={detailTab === "properties" ? detail.data : explanation.data} />
              <Feedback pending={explanation.isFetching} error={explanation.error} />
              <Button
                className="mt-4"
                variant="outlined"
                onClick={() => {
                  if (focus === selected) setHops(Math.min(3, hops + 1));
                  else setFocus(selected);
                }}
                disabled={focus === selected && hops === 3}
              >
                Explore neighborhood
              </Button>
              <Button onClick={() => setSource(selected)}>
                Use as path source
              </Button>
              <Button onClick={() => setTarget(selected)}>
                Use as path target
              </Button>
            </>
          ) : (
            <p className="muted">
              Select a node or relationship, or inspect an entity from the table
              below.
            </p>
          )}
          <div className="form-stack mt-6">
            <TextField
              label="Neighborhood focus node"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
            />
            <TextField
              select
              label="Neighborhood hops"
              value={hops}
              onChange={(e) => setHops(Number(e.target.value))}
            >
              {[1, 2, 3].map((n) => (
                <MenuItem value={n} key={n}>
                  {n}
                </MenuItem>
              ))}
            </TextField>
            {focus && (
              <div className="toolbar">
                <Button disabled={hops === 1} onClick={() => setHops(hops - 1)}>Collapse one hop</Button>
                <Button onClick={() => setFocus("")}>Clear neighborhood</Button>
              </div>
            )}
          </div>
        </Panel>
      </div>
      <div className="section-gap">
        <Panel title="Graph analysis">
          <Tabs
            value={tab}
            onChange={(_, v: number) => {
              const next = new URLSearchParams(searchParams);
              if (v === 1) next.set("view", "path");
              else if (v === 2) next.set("view", "metrics");
              else next.delete("view");
              setSearchParams(next, { replace: true });
            }}
            className="mb-5"
          >
            <Tab label="Entities" />
            <Tab label="Path analysis" />
            <Tab label="Metrics" />
          </Tabs>
          {tab === 0 && (
            <>
              <TextField
                label="Search node IDs or names"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setOffset(0);
                }}
              />
              <Feedback error={nodes.error} />
              <div className="mt-4">
                <DataTable rows={nodes.data?.items ?? []} />
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {nodes.data?.items.map((n) => (
                  <Button
                    key={String(n.id)}
                    size="small"
                    onClick={() => onNode(String(n.id))}
                  >
                    Inspect {String(n.id)}
                  </Button>
                ))}
              </div>
              <div className="toolbar mt-3">
                <Button
                  disabled={!offset}
                  onClick={() => setOffset(Math.max(0, offset - 25))}
                >
                  Previous
                </Button>
                <span className="muted">
                  {offset}–{offset + (nodes.data?.items.length ?? 0)} of{" "}
                  {nodes.data?.total ?? 0}
                </span>
                <Button
                  disabled={offset + 25 >= (nodes.data?.total ?? 0)}
                  onClick={() => setOffset(offset + 25)}
                >
                  Next
                </Button>
              </div>
            </>
          )}
          {tab === 1 && (
            <div className="form-stack">
              <p className="muted">
                Pathfinding ignores relationship direction. A path may include
                entities outside the visible canvas.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <TextField
                  label="Source node ID"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                />
                <TextField
                  label="Target node ID"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
                <TextField
                  label="Maximum hops"
                  type="number"
                  value={maxHops}
                  onChange={(e) => setMaxHops(Number(e.target.value))}
                  slotProps={{ htmlInput: { min: 1, max: 100 } }}
                />
              </div>
              <Button
                variant="outlined"
                disabled={
                  !source ||
                  !target ||
                  !Number.isInteger(maxHops) ||
                  maxHops < 1 ||
                  maxHops > 100
                }
                onClick={() =>
                    setPathInput({ source, target, max_hops: maxHops, direction })
                }
              >
                Find connection
              </Button>
              <Feedback pending={path.isFetching} error={path.error} />
              <Report value={path.data} />
            </div>
          )}
          {tab === 2 && (
            <>
              <Feedback pending={metrics.isFetching} error={metrics.error} />
              <Report value={metrics.data} />
            </>
          )}
        </Panel>
      </div>
      </EntityExplorer>
    </>
  );
}
