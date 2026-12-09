import { useRef, useState } from "react";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box,
  Button, Chip, CircularProgress, MenuItem, TextField, Typography,
} from "@mui/material";
import { useIsMutating } from "@tanstack/react-query";
import { CheckCircle2, ChevronDown, Circle, CircleAlert } from "lucide-react";
import { Navigate, useSearchParams } from "react-router-dom";
import type { ReactNode } from "react";
import { ApiError, get, sessionPath } from "../../api/client";
import { metadataApi, sourcesApi } from "../../api/workflowApi";
import { useSessionStore } from "../../app/store";
import { useAction, useData, useWorkspace } from "../../shared/hooks/useWorkspace";
import { DataTable, Feedback, PageHeader, Panel } from "../../shared/ui/WorkspaceUi";
import type { JsonObject } from "../../types/common.types";
import { RestoreWorkspace } from "../overview/WorkspaceOverview";

type Phase = "extraction" | "analysis";
type Status = "Pending" | "In progress" | "Completed" | "Failed";
type Failure = { phase: Phase; error: unknown };

export default function MetadataPage({ legacyAnalysis = false }: { legacyAnalysis?: boolean }) {
  const id = useSessionStore((state) => state.id);
  const epoch = useSessionStore((state) => state.epoch);
  const [params] = useSearchParams();
  const workspace = params.get("workspace") || id;
  if (!workspace) return <Navigate to="/" replace />;
  if (legacyAnalysis || !params.has("workspace")) {
    const next = new URLSearchParams(params);
    next.set("workspace", workspace);
    if (legacyAnalysis) next.set("section", "analysis");
    return <Navigate to={`/metadata?${next}`} replace />;
  }
  return (
    <RestoreWorkspace key={workspace} requested={workspace}>
      <CombinedMetadata key={epoch} openAnalysis={params.get("section") === "analysis"} />
    </RestoreWorkspace>
  );
}

function CombinedMetadata({ openAnalysis }: { openAnalysis: boolean }) {
  const { id, can, done, session } = useWorkspace();
  const [extractionOpen, setExtractionOpen] = useState(false);
  const [analysisOpen, setAnalysisOpen] = useState(openAnalysis);
  const [phase, setPhase] = useState<Phase>();
  const [failure, setFailure] = useState<Failure>();
  const submitting = useRef(false);
  const busy = useIsMutating({ mutationKey: ["workspace-mutation", id] }) > 0;
  const extracted = done.includes(3);
  const analyzed = done.includes(4);
  const complete = extracted && analyzed;
  const source = useData(["sources"], (signal) => sourcesApi.read(id, signal), extracted);
  const documentSource = (source.data?.mode ?? session.data?.summary?.source_type) === "documents";
  const manifest = source.data?.document_manifest as Record<string, number[]> | undefined;
  const run = useAction(async (workspace: string) => {
    let current: Phase = extracted ? "analysis" : "extraction";
    try {
      setPhase(current);
      if (!extracted) {
        await metadataApi.extract(workspace);
        current = "analysis";
        setPhase(current);
      }
      await metadataApi.analyze(workspace);
      return null;
    } catch (error) {
      if (error instanceof ApiError && error.code === "session_not_found") throw error;
      // Refresh the authoritative completion state even if only extraction succeeded.
      return { phase: current, error } satisfies Failure;
    }
  });
  const activePhase = run.isPending ? phase : undefined;
  const extractionStatus: Status = activePhase === "extraction" ? "In progress"
    : extracted || activePhase === "analysis" ? "Completed"
    : failure?.phase === "extraction" ? "Failed" : "Pending";
  const analysisStatus: Status = activePhase === "analysis" ? "In progress"
    : analyzed ? "Completed" : failure?.phase === "analysis" && extracted ? "Failed" : "Pending";
  const canRun = !busy && !complete && can(extracted ? 4 : 3) && (extracted || !session.data?.reconnect_required);

  return (
    <>
      <PageHeader
        eyebrow="Data & Metadata"
        title="Schema Extraction & Analysis"
        description="Extract source metadata, analyze schema relationships and prepare your data for ontology modelling."
        action={<Button variant="contained" disabled={!canRun} onClick={() => {
          if (submitting.current || !canRun) return;
          submitting.current = true;
          setFailure(undefined);
          setPhase(extracted ? "analysis" : "extraction");
          run.mutate(undefined, {
            onSuccess: ({ result }) => {
              if (result) {
                setFailure(result);
                if (result.phase === "extraction") setExtractionOpen(true);
                else setAnalysisOpen(true);
              }
            },
            onSettled: () => { submitting.current = false; },
          });
        }}>
          {activePhase === "extraction" ? "Extracting Metadata..."
            : activePhase === "analysis" ? "Analyzing Schema..."
            : extracted && !analyzed ? "Retry Schema Analysis"
            : failure?.phase === "extraction" && !extracted ? "Retry Metadata Extraction"
            : "Extract Metadata & Schema Analysis"}
        </Button>}
      />
      {session.data?.reconnect_required && !extracted && <Alert severity="warning" sx={{ mb: 2 }}>
        Reconnect the source before extracting metadata.
      </Alert>}
      <Feedback error={run.error} />
      <Panel title="Execution Progress">
        <ExecutionSection phase="extraction" title="Schema Extraction" status={extractionStatus}
          description="Inspect source metadata and its available details."
          expanded={extractionOpen} onChange={setExtractionOpen}>
          {failure?.phase === "extraction" && !extracted && <Feedback error={failure.error} />}
          {extracted && (documentSource
            ? <DocumentMetadata id={id} manifest={manifest} enabled={extractionOpen} sourceError={source.error} />
            : <TableMetadata id={id} enabled={extractionOpen} reconnect={!!session.data?.reconnect_required} />)}
          {!extracted && !run.isPending && !failure && <p className="muted">Run metadata extraction to view results.</p>}
        </ExecutionSection>
        <ExecutionSection phase="analysis" title="Schema Analysis" status={analysisStatus}
          description="Review classifications, key findings and relationship candidates."
          expanded={analysisOpen} onChange={setAnalysisOpen}>
          {failure?.phase === "analysis" && extracted && !analyzed && <Feedback error={failure.error} />}
          {analyzed && <AnalysisResults id={id} enabled={analysisOpen} documents={documentSource} />}
          {!analyzed && !run.isPending && !failure && <p className="muted">Analysis runs after metadata extraction.</p>}
        </ExecutionSection>
        {complete && !run.isPending && <Alert severity="success" sx={{ mt: 2 }}>
          Metadata extraction and schema analysis completed successfully.
        </Alert>}
      </Panel>
    </>
  );
}

function ExecutionSection({ phase, title, description, status, expanded, onChange, children }: {
  phase: Phase; title: string; description: string; status: Status; expanded: boolean;
  onChange: (value: boolean) => void; children: ReactNode;
}) {
  return (
    <Accordion disableGutters elevation={0} expanded={expanded} onChange={(_, next) => onChange(next)}
      sx={{ border: 1, borderColor: "divider", borderRadius: 1, mb: 1, "&::before": { display: "none" } }}>
      <AccordionSummary id={`${phase}-summary`} aria-controls={`${phase}-details`}
        expandIcon={<ChevronDown size={18} aria-hidden="true" />}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, width: "100%", pr: 1 }}>
          <Box sx={{ flex: "1 1 15rem" }}>
            <Typography sx={{ fontWeight: 650 }}>{title}</Typography>
            <Typography variant="body2" color="text.secondary">{description}</Typography>
          </Box>
          <Chip size="small" variant="outlined" label={status} aria-live="polite"
            color={status === "Completed" ? "success" : status === "Failed" ? "error" : "default"}
            icon={status === "In progress" ? <CircularProgress size={13} />
              : status === "Completed" ? <CheckCircle2 size={14} />
              : status === "Failed" ? <CircleAlert size={14} /> : <Circle size={13} />} />
        </Box>
      </AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </Accordion>
  );
}

function TableMetadata({ id, enabled, reconnect }: { id: string; enabled: boolean; reconnect: boolean }) {
  const [table, setTable] = useState("");
  const [offset, setOffset] = useState(0);
  const catalog = useData(["catalog"], (signal) => metadataApi.catalog(id, signal), enabled);
  const tables = useData(["tables", offset], (signal) => metadataApi.tables(id, offset, signal), enabled);
  const names = Object.keys(catalog.data?.tables ?? {});
  const selected = names.includes(table) ? table : names[0] ?? "";
  const columns = useData(["columns", selected],
    (signal) => metadataApi.columns(id, selected, signal), enabled && !!selected);
  const preview = useData(["preview", selected],
    (signal) => metadataApi.preview(id, selected, signal), enabled && !!selected && !reconnect);
  return (
    <div className="flex flex-col gap-5">
      <Panel title="Source tables">
        {catalog.data && <p className="muted">{catalog.data.source_name} · {names.length} tables</p>}
        <Feedback pending={tables.isFetching || catalog.isFetching} error={tables.error ?? catalog.error}
          onRetry={() => { void tables.refetch(); void catalog.refetch(); }} />
        <DataTable rows={tables.data?.items ?? []} offset={offset} total={tables.data?.total} onPage={setOffset} />
      </Panel>
      <Panel title="Table inspector">
        <Autocomplete options={names} value={selected || null} disabled={!names.length}
          onChange={(_, value) => setTable(value ?? "")}
          renderInput={(params) => <TextField {...params} label="Qualified table" />} />
        <div className="section-gap">
          <h3 className="mb-3">Columns and types</h3>
          <Feedback pending={columns.isFetching} error={columns.error} />
          <DataTable rows={columns.data ?? []} />
        </div>
        <div className="section-gap">
          <h3 className="mb-3">Row preview</h3>
          <p className="muted mb-3">{reconnect ? "Reconnect the source to preview rows."
            : "Up to 20 rows. Configured sensitive columns are omitted by the backend."}</p>
          {!reconnect && <>
            <Feedback pending={preview.isFetching} error={preview.error} />
            <DataTable rows={preview.data ?? []} />
          </>}
        </div>
      </Panel>
    </div>
  );
}

function DocumentMetadata({ id, manifest, enabled, sourceError }: {
  id: string; manifest?: Record<string, number[]>; enabled: boolean; sourceError: unknown;
}) {
  const [document, setDocument] = useState("");
  const [offset, setOffset] = useState(0);
  const base = sessionPath(id, "/documents");
  const documents = useData(["metadata-documents"],
    (signal) => get<{ id: string; name: string; format: string }[]>(base, undefined, signal),
    enabled && !!manifest);
  const reviewed = documents.data?.filter((item) => manifest?.[item.id]?.length) ?? [];
  const selected = reviewed.find((item) => item.id === document) ?? reviewed[0];
  const indexes = (selected ? manifest?.[selected.id] ?? [] : []).slice(offset, offset + 10);
  const evidence = useData(["metadata-evidence", selected?.id, indexes],
    async (signal) => Promise.all(indexes.map(async (index) => {
      const item = await get<{ asset: string; team: string; text: string; locator: JsonObject }>(
        `${base}/${selected!.id}/evidence/${index}`, undefined, signal);
      return { asset: item.asset, team: item.team, evidence: item.text, location: item.locator };
    })), enabled && !!indexes.length);
  return (
    <div className="flex flex-col gap-5">
      <Panel title="Reviewed documents">
        <Feedback pending={documents.isFetching} error={sourceError ?? documents.error} />
        <DataTable rows={reviewed.map((item) => ({
          document: item.name, format: item.format.toUpperCase(), reviewed_claims: manifest?.[item.id]?.length,
        }))} />
      </Panel>
      {selected && <Panel title="Reviewed claims and evidence">
        <TextField select label="Document" value={selected.id} onChange={(event) => {
          setDocument(event.target.value);
          setOffset(0);
        }}>
          {reviewed.map((item) => <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>)}
        </TextField>
        <Feedback pending={evidence.isFetching} error={evidence.error} />
        <DataTable rows={evidence.data ?? []} />
        <div className="toolbar">
          <Button disabled={offset === 0} onClick={() => setOffset(offset - 10)}>Previous claims</Button>
          <Button disabled={offset + 10 >= (manifest?.[selected.id]?.length ?? 0)}
            onClick={() => setOffset(offset + 10)}>Next claims</Button>
        </div>
      </Panel>}
    </div>
  );
}

function AnalysisResults({ id, enabled, documents }: { id: string; enabled: boolean; documents: boolean }) {
  const classifications = useData(["analysis"], (signal) => metadataApi.analysis(id, signal), enabled);
  const relationships = useData(["analysis-relationships"], (signal) => metadataApi.relationships(id, signal), enabled);
  return (
    <div className="flex flex-col gap-5">
      <Panel title={documents ? "Document-derived entity and link classifications" : "Table classifications"}>
        <Feedback pending={classifications.isFetching} error={classifications.error} />
        <DataTable rows={classifications.data ?? []} />
      </Panel>
      <Panel title="Relationship candidates">
        <Feedback pending={relationships.isFetching} error={relationships.error} />
        <DataTable rows={relationships.data ?? []} />
      </Panel>
    </div>
  );
}
