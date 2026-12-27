import { useState } from "react";
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Autocomplete,
  Button,
  Box,
  MenuItem,
  Radio,
  TextField,
  Typography,
} from "@mui/material";
import { Cloud, Database, Files, FlaskConical, Upload } from "lucide-react";
import { ChevronDown } from "lucide-react";
import { sourcesApi } from "../../api/workflowApi";
import { useSessionStore } from "../../app/store";
import {
  useAction,
  useData,
  useWorkspace,
} from "../../shared/hooks/useWorkspace";
import {
  Confirm,
  Feedback,
  PageHeader,
  Panel,
  Report,
} from "../../shared/ui/WorkspaceUi";
import {
  guidedSources,
  labels,
  type ConnectorId,
  type ConnectionRequest,
} from "./guidedSources";
import {
  clearSecrets,
  ConnectionFields,
  defaultFields,
  UploadFields,
} from "./ConnectionFields";
import { SourceAssets } from "./SourceAssets";
import DocumentSources, { useDocuments } from "./DocumentSources";

const sourceTypes = [
  {
    id: "structured",
    title: "Structured Data",
    description: "Connect databases, CSV files and tabular datasets.",
    details: "Relational databases, cloud storage and structured files.",
    icon: Database,
  },
  {
    id: "unstructured",
    title: "Unstructured Data",
    description: "Upload documents, reports and text files to extract knowledge.",
    details: "PDF, DOCX, TXT, Markdown and JSON.",
    icon: Files,
  },
] as const;
type SourceType = (typeof sourceTypes)[number]["id"];

const options = [
  {
    id: "sample",
    title: labels.sample,
    group: "Sample Data",
    icon: FlaskConical,
  },
  { id: "csv", title: labels.csv, group: "Local File Sources", icon: Upload },
  {
    id: "postgres",
    title: labels.postgres,
    group: "Relational Databases",
    icon: Database,
  },
  {
    id: "mssql",
    title: labels.mssql,
    group: "Relational Databases",
    icon: Database,
  },
  {
    id: "oracle",
    title: labels.oracle,
    group: "Relational Databases",
    icon: Database,
  },
  {
    id: "aws",
    title: "Amazon Web Services",
    group: "Cloud Data Sources",
    icon: Cloud,
  },
  {
    id: "azure",
    title: "Microsoft Azure",
    group: "Cloud Data Sources",
    icon: Cloud,
  },
  {
    id: "gcp",
    title: "Google Cloud Platform",
    group: "Cloud Data Sources",
    icon: Cloud,
  },
] as const;
const services = {
  aws: [
    ["s3", labels.s3],
    ["postgres", "Amazon RDS PostgreSQL"],
    ["mssql", "Amazon RDS SQL Server"],
    ["oracle", "Amazon RDS Oracle"],
  ],
  azure: [
    ["azure_blob", labels.azure_blob],
    ["azure_adls", labels.azure_adls],
    ["mssql", "Azure SQL Database"],
    ["postgres", "Azure Database for PostgreSQL"],
  ],
  gcp: [
    ["gcs", labels.gcs],
    ["bigquery", labels.bigquery],
    ["postgres", "Cloud SQL for PostgreSQL"],
    ["mssql", "Cloud SQL for SQL Server"],
  ],
} as const;

type SourceFamily = (typeof options)[number]["id"];
type Selection = { family: SourceFamily; kind: ConnectorId };

function isCloudFamily(family: SourceFamily): family is keyof typeof services {
  return Object.hasOwn(services, family);
}

function savedSelection(value: unknown): Selection | undefined {
  if (typeof value !== "string" || !Object.hasOwn(labels, value)) return;
  const kind = value as ConnectorId;
  const family = options.find(({ id }) => id === kind)?.id
    ?? options.find(({ id }) => isCloudFamily(id) && services[id].some(([key]) => key === kind))?.id;
  if (family) return { family, kind };
}

export default function SourcesPage() {
  const epoch = useSessionStore((state) => state.epoch);
  return <SourceConnectionPage key={epoch} />;
}

function SourceConnectionPage() {
  const { id, can, done, session } = useWorkspace();
  const client = useQueryClient();
  const manifest = useQuery({
    queryKey: ["source-types"],
    queryFn: ({ signal }) => guidedSources.types(signal),
    staleTime: Infinity,
  });
  const active = useData(["sources"], (signal) => sourcesApi.read(id, signal));
  const sourceManifest = useData(["source-manifest"], (signal) => sourcesApi.manifest(id, signal));
  const activateManifest = useAction(sourcesApi.activateManifest);
  const removeManifest = useMutation({ mutationFn: (namespace: string) => sourcesApi.removeManifestSource(id, namespace) });
  const pendingKey = ["source-candidate"];
  const pending = useData(pendingKey, (signal) =>
    guidedSources.candidate(id, signal),
  );
  const candidate = pending.data;
  const documents = useDocuments(id);
  const uploadingDocuments = useIsMutating({ mutationKey: ["documents", id, "upload"] }) > 0;
  const changingSource = useIsMutating({ mutationKey: ["workspace-mutation", id] }) > 0;
  const [sourceType, setSourceType] = useState<SourceType>();
  const [selection, setSelection] = useState<Selection | null>();
  const [name, setName] = useState("");
  const [configOverride, setConfig] = useState<Record<string, string>>();
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState(0);
  const [tested, setTested] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [connectionDetailsOpen, setConnectionDetailsOpen] = useState(false);
  const restored = savedSelection(active.data?.mode)
    ?? savedSelection(session.data?.summary?.source_type);
  const pendingSelection = savedSelection(candidate?.source);
  const current = pendingSelection && selection?.kind !== pendingSelection.kind
    ? pendingSelection
    : selection === undefined ? restored : selection;
  const family = options.find(({ id }) => id === current?.family) ?? null;
  const kind = current?.kind;
  const group = family && isCloudFamily(family.id) ? services[family.id] : undefined;
  const spec = kind ? manifest.data?.[kind] : undefined;
  const config = configOverride ?? (kind ? defaultFields(kind, spec) : {});
  const method = config.authentication ?? "";
  const authFields = spec?.authentication[method] ?? [];
  const requiredFields = [...(spec?.required ?? []), ...authFields];
  const location = spec?.location;
  const cloud = !!location;
  const validFiles =
    files.length > 0 && files.every((file) => /\.csv$/i.test(file.name));
  const valid =
    !!spec &&
    (kind === "sample" ||
      (kind === "csv"
        ? validFiles
        : name.trim() &&
          requiredFields.every((field) => config[field]?.trim())));
  function request(): ConnectionRequest {
    if (!kind) throw new Error("Select a data source first.");
    const fields = new Set([...requiredFields, ...(spec?.optional ?? [])]);
    return {
      source: kind,
      name: name.trim() || labels[kind],
      configuration: {
        ...Object.fromEntries(
          Object.entries(config).filter(
            ([key, value]) => fields.has(key) && value !== "",
          ),
        ),
        ...(method && kind !== "postgres" ? { authentication: method } : {}),
      },
    };
  }
  const test = useAction((session) => guidedSources.test(session, request()), {
    invalidate: false,
  });
  const locate = useAction(
    (session) => guidedSources.locations(session, request()),
    { invalidate: false },
  );
  const connect = useAction(
    (session) =>
      kind === "csv"
        ? guidedSources.upload(session, files, setProgress)
        : guidedSources.connect(session, request()),
    { invalidate: false },
  );
  const disconnect = useAction(guidedSources.disconnect);
  const cancelPending = useAction(
    (session) => guidedSources.cancel(session, candidate!.id),
    { invalidate: false },
  );
  const busy =
    test.isPending ||
    locate.isPending ||
    connect.isPending ||
    disconnect.isPending;
  const configured = done.includes(2);
  const savedMode = active.data?.mode ?? session.data?.summary?.source_type;
  const lockedType = savedMode === "documents" ? "unstructured"
    : restored || candidate ? "structured" : undefined;
  const selectedType = lockedType ?? sourceType
    ?? (documents.data?.length ? "unstructured" : "structured");
  const loadingSource = session.isPending || active.isPending || pending.isPending
    || (!lockedType && documents.isLoading);
  const refreshCandidate = () =>
    void client.invalidateQueries({
      queryKey: ["workspace", id, ...pendingKey],
    });
  function resetFeedback() {
    setTested(false);
    test.reset();
    locate.reset();
    connect.reset();
  }
  function choose(next: Selection | null) {
    setSelection(next);
    setConfig(undefined);
    setName("");
    setFiles([]);
    setProgress(0);
    resetFeedback();
  }

  return (
    <>
      <PageHeader
        eyebrow="Data & Metadata"
        title="Data Sources"
        description="Connect, discover and prepare your data for knowledge graph construction."
      />
      <Panel title="Select Data Source Type">
        <Box role="radiogroup" aria-label="Select Data Source Type"
          sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
          {sourceTypes.map(({ id, title, description, details, icon: Icon }) => {
            const checked = selectedType === id;
            return (
              <Box key={id} component="label" sx={{
                display: "flex", gap: 1.5, alignItems: "flex-start", p: 2, border: 1,
                borderRadius: 2, borderColor: checked ? "primary.light" : "divider",
                bgcolor: checked ? "#eff6ff" : "background.paper",
                "&:hover": { borderColor: "primary.light" },
                "&:focus-within": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
              }}>
                <Box sx={{ color: "primary.main", mt: 0.25 }}><Icon size={20} aria-hidden="true" /></Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 650 }}>{title}</Typography>
                  <Typography variant="body2">{description}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{details}</Typography>
                </Box>
                <Radio name="data-source-type" value={id} checked={checked}
                  slotProps={{ input: { "aria-label": title } }}
                  disabled={loadingSource || changingSource || uploadingDocuments || (!!lockedType && !checked)}
                  onChange={() => setSourceType(id)} sx={{ p: 0.25 }} />
              </Box>
            );
          })}
        </Box>
        {lockedType && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            {lockedType === "unstructured"
              ? "This workspace uses reviewed document claims. Use a new workspace to keep this source and its downstream results."
              : candidate
                ? "Confirm or cancel the pending connection before changing source types."
                : "Disconnect the active source before changing source types. This clears downstream results."}
          </Typography>
        )}
        {lockedType === "unstructured" && candidate && (
          <Alert severity="info" sx={{ mt: 1.5 }} action={
            <Button color="inherit" size="small" disabled={changingSource}
              onClick={() => cancelPending.mutate(undefined, { onSuccess: refreshCandidate })}>
              Cancel pending connection
            </Button>
          }>
            A structured connection is awaiting asset selection.
          </Alert>
        )}
        <Feedback pending={loadingSource} error={session.error ?? active.error ?? pending.error} />
        <Feedback error={cancelPending.error} />
      </Panel>
      <div className="section-gap">
      {!loadingSource && selectedType === "unstructured" && (
        <DocumentSources id={id} documents={documents} canActivate={can(2)} configured={configured}
          onDisconnect={configured && !candidate ? () => setConfirmDisconnect(true) : undefined}
          manifest={active.data?.document_manifest as Record<string, number[]> | undefined} />
      )}
      {!loadingSource && selectedType === "structured" && <>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Panel title="Source Connection">
          <Feedback
            pending={manifest.isPending || pending.isLoading}
            error={manifest.error ?? pending.error}
          />
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (!valid || busy || candidate || !can(2)) return;
              connect.mutate(undefined, {
                onSuccess: ({ result }) => {
                  client.setQueryData(["workspace", id, ...pendingKey], result);
                  setFiles([]);
                },
                onSettled: () => setConfig((currentConfig) => currentConfig && clearSecrets(currentConfig)),
              });
            }}
          >
            <Autocomplete
              options={options}
              groupBy={(option) => option.group}
              value={family}
              getOptionLabel={(option) =>
                option.id === family?.id && group && kind ? labels[kind] : option.title}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              disabled={busy || !!candidate || manifest.isPending}
              onChange={(_, option) => {
                choose(option ? {
                  family: option.id,
                  kind: isCloudFamily(option.id) ? services[option.id][0][0] : option.id,
                } : null);
              }}
              renderInput={(params) => (
                <TextField {...params} label="Select data source" />
              )}
              renderOption={(props, option) => {
                const { key, ...attributes } = props;
                return (
                  <li key={key} {...attributes}>
                    <option.icon size={16} aria-hidden="true" />
                    &nbsp;{option.title}
                  </li>
                );
              }}
            />
            {group && family && (
              <TextField
                select
                label="Cloud service"
                value={kind}
                disabled={busy || !!candidate}
                onChange={(event) => {
                  const service = group.find(([key]) => key === event.target.value);
                  if (service) choose({ family: family.id, kind: service[0] });
                }}
              >
                {group.map(([key, title]) => (
                  <MenuItem key={key} value={key}>
                    {title}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {kind === "sample" && (
              <p className="muted">
                Explore the built-in retail sample with customers, orders and
                products.
              </p>
            )}
            {kind === "csv" && (
              <UploadFields
                files={files}
                setFiles={setFiles}
                valid={validFiles}
                busy={busy || !!candidate}
                progress={connect.isPending ? progress : null}
              />
            )}
            {spec && kind !== "sample" && kind !== "csv" && (
              <fieldset
                className="form-stack min-w-0"
                disabled={busy || !!candidate}
              >
                <TextField
                  label="Connection name"
                  required
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    resetFeedback();
                  }}
                />
                <ConnectionFields
                  spec={spec}
                  values={config}
                  onChange={(next) => {
                    setConfig(next);
                    resetFeedback();
                  }}
                />
                {cloud && (
                  <Button
                    disabled={
                      !requiredFields
                        .filter((field) => field !== location)
                        .every((field) => config[field]?.trim())
                    }
                    onClick={() => locate.mutate()}
                  >
                    List accessible locations
                  </Button>
                )}
                {!!locate.data?.result.length && location && (
                  <TextField
                    select
                    label="Discovered locations"
                    value=""
                    onChange={(event) => {
                      setConfig({ ...config, [location]: event.target.value });
                      resetFeedback();
                    }}
                  >
                    {locate.data.result.map((location) => (
                      <MenuItem value={location} key={location}>
                        {location}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              </fieldset>
            )}
            <div className="toolbar">
              {kind && kind !== "sample" && kind !== "csv" && (
                <Button
                  disabled={!valid || busy || !!candidate || !can(2)}
                  onClick={() =>
                    test.mutate(undefined, { onSuccess: () => setTested(true) })
                  }
                >
                  Test connection
                </Button>
              )}
              <Button
                variant="contained"
                type="submit"
                disabled={!valid || busy || !!candidate || !can(2)}
              >
                {kind === "sample"
                  ? "Connect retail sample"
                  : kind === "csv"
                    ? "Analyze and connect files"
                    : "Connect"}
              </Button>
            </div>
            {tested && (
              <Alert severity="success">Connection test succeeded.</Alert>
            )}
            <Feedback
              pending={busy}
              error={test.error ?? locate.error ?? connect.error}
            />
          </form>
        </Panel>
        <Accordion expanded={connectionDetailsOpen} onChange={(_, value) => setConnectionDetailsOpen(value)} disableGutters>
          <AccordionSummary expandIcon={<ChevronDown size={18} />}>
            <strong>Connection Details</strong>
            <span className="muted ml-2">{configured ? "Connected" : candidate ? "Awaiting asset selection" : "Not connected"}</span>
          </AccordionSummary>
          <AccordionDetails>
          <Feedback
            pending={active.isFetching}
            error={active.error ?? disconnect.error}
          />
          {candidate && (
            <Report
              value={{ ...candidate, status: "Awaiting asset selection" }}
            />
          )}
          {configured ? (
            <Report value={{ ...active.data, status: "Active" }} />
          ) : (
            !candidate && <p className="muted">No active source.</p>
          )}
          {configured && (
            <Button
              disabled={busy || !!candidate}
              onClick={() => setConfirmDisconnect(true)}
            >
              Disconnect
            </Button>
          )}
          </AccordionDetails>
        </Accordion>
      </div>
      {candidate && (
        <div className="section-gap">
          <SourceAssets
            key={candidate.id}
            candidate={candidate}
            active={configured}
            composite={true}
            changed={refreshCandidate}
          />
        </div>
      )}
      <Panel title="Workspace Sources">
        <Feedback pending={sourceManifest.isLoading} error={sourceManifest.error} />
        {sourceManifest.data?.length ? <div className="source-manifest-list">
          {sourceManifest.data.map((item) => <div className="source-manifest-item" key={`${item.namespace}:${item.source_id}`}>
            <strong>{String(item.name || item.source_id)}</strong><span>{String(item.namespace)}</span><span>{String(item.mode)}</span>
            <span>{Array.isArray(item.assets) ? `${item.assets.length} assets` : "Assets unavailable"}</span>
            <span className={item.ready ? "status-pill success" : "status-pill blocked"}>{item.ready ? "Ready" : "Not ready"}</span>
            <Button size="small" onClick={() => removeManifest.mutate(String(item.namespace), { onSuccess: () => client.invalidateQueries({ queryKey: ["workspace", id, "source-manifest"] }) })}>Remove</Button>
          </div>)}
        </div> : <p className="muted">No composite source manifest has been configured.</p>}
        {!!sourceManifest.data?.length && <Button variant="contained" disabled={activateManifest.isPending || sourceManifest.data.some((item) => !item.ready)}
          onClick={() => activateManifest.mutate(undefined, { onSuccess: () => client.invalidateQueries({ queryKey: ["workspace", id] }) })}>
          Confirm &amp; Continue with selected sources
        </Button>}
        <Feedback pending={activateManifest.isPending} error={activateManifest.error ?? removeManifest.error} />
      </Panel>
      </>}
      </div>
      <Confirm
        open={confirmDisconnect}
        title="Disconnect the active source?"
        pending={disconnect.isPending}
        onClose={() => setConfirmDisconnect(false)}
        onConfirm={() =>
          disconnect.mutate(undefined, {
            onSuccess: () => setConfirmDisconnect(false),
          })
        }
      >
        <p>This clears downstream results for the current source.</p>
        <Feedback error={disconnect.error} />
      </Confirm>
    </>
  );
}
