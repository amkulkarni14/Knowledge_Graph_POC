import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, FormControlLabel,
  IconButton, MenuItem, Tab, Tabs, TextField, Typography,
} from "@mui/material";
import { CheckCircle2, Circle, CircleAlert, FileText, TriangleAlert, Upload, X } from "lucide-react";
import { get, send, sessionPath } from "../../api/client";
import { useAction } from "../../shared/hooks/useWorkspace";
import { Feedback, Panel } from "../../shared/ui/WorkspaceUi";

type Document = { id: string; name: string; format: string; state: string; error: string | null; duplicate?: boolean;
  extraction_counts?: { entities: number; relationships: number; claims: number } };
type Claim = { asset: string; team: string; evidence: string };
type Block = { text: string; locator: Record<string, string | number> };
type Page<T> = { items: T[]; total: number; knowledge_json?: unknown; entities?: unknown[]; relationships?: unknown[] };
type Manifest = Record<string, number[]>;

const pageSize = 20;
// Mirrors the multipart and parser constraints on the documents endpoint.
const maxFiles = 100;
const maxBytes = 20 * 1024 * 1024;
const formats = [".pdf", ".docx", ".txt", ".md", ".json", ".zip"];
const documentSources = [{ id: "local", label: "Local File Upload" }];
const statusLabels: Record<string, string> = {
  queued: "Queued", processing: "Processing", ready: "Completed",
  failed: "Failed", needs_ocr: "Needs OCR", cancelled: "Cancelled",
};
const processingErrors: Record<string, string> = {
  needs_ocr: "No extractable text was found. This PDF requires OCR, which is currently unavailable.",
  format_mismatch: "The content does not match the file format or supported text encoding.",
  encrypted_document: "Upload an unlocked copy of the document.",
  invalid_json: "The file does not contain valid JSON.",
  parse_timeout: "Document parsing timed out. Try a smaller document.",
  parser_unavailable: "The document parser is unavailable.",
  content_limit: "The extracted content exceeded the processing limit.",
  page_limit: "PDFs can contain up to 100 pages.",
  archive_limit: "The DOCX archive exceeded the processing limit.",
  nesting_limit: "The JSON exceeded the supported nesting depth.",
};
const documentKey = (id: string) => ["documents", id];
const isProcessing = (state: string) => state === "queued" || state === "processing";
const extension = (file: File) => /\.[^.]+$/.exec(file.name)?.[0].toLowerCase() ?? "";

export function useDocuments(id: string) {
  return useQuery({
    queryKey: documentKey(id),
    queryFn: ({ signal }) => get<Document[]>(sessionPath(id, "/documents"), undefined, signal),
    enabled: !!id,
    retry: false,
    refetchInterval: (query) => query.state.data?.some(({ state }) => isProcessing(state)) ? 1000 : false,
  });
}

function DocumentStatus({ state }: { state: string }) {
  const Icon = state === "ready" ? CheckCircle2 : state === "failed" ? CircleAlert
    : state === "needs_ocr" ? TriangleAlert : Circle;
  return (
    <Chip size="small" variant="outlined" label={statusLabels[state] ?? "Unknown status"}
      color={state === "ready" ? "success" : state === "failed" ? "error" : state === "needs_ocr" ? "warning" : "default"}
      icon={state === "processing" ? <CircularProgress size={13} /> : <Icon size={14} aria-hidden="true" />} />
  );
}

export default function DocumentSources({ id, documents, manifest, canActivate, configured, onDisconnect }: {
  id: string;
  documents: ReturnType<typeof useDocuments>;
  manifest?: Manifest;
  canActivate: boolean;
  configured: boolean;
  onDisconnect?: () => void;
}) {
  const client = useQueryClient();
  const base = sessionPath(id, "/documents");
  const input = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [source, setSource] = useState(documentSources[0].id);
  const [files, setFiles] = useState<File[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState("");
  const [previewOffset, setPreviewOffset] = useState(0);
  const [claimOffset, setClaimOffset] = useState(0);
  const [previewTab, setPreviewTab] = useState(0);
  const [accepted, setAccepted] = useState<Manifest>();
  const reviewed = manifest ?? accepted ?? {};
  const items = documents.data ?? [];
  const ready = items.some(({ id: key, state }) => key === selected && state === "ready");
  const preview = useQuery({
    queryKey: [...documentKey(id), selected, "preview", previewOffset],
    queryFn: ({ signal }) => get<Page<Block>>(`${base}/${selected}/preview`, { offset: previewOffset, limit: pageSize }, signal),
    enabled: ready,
  });
  const claims = useQuery({
    queryKey: [...documentKey(id), selected, "claims", claimOffset],
    queryFn: ({ signal }) => get<Page<Claim>>(`${base}/${selected}/claims`, { offset: claimOffset, limit: pageSize }, signal),
    enabled: ready,
  });
  const upload = useMutation({
    mutationKey: [...documentKey(id), "upload"],
    mutationFn: (batch: File[]) => {
      const form = new FormData();
      batch.forEach((file) => form.append("files", file));
      return send<Document[]>("POST", base, form);
    },
    onSuccess: async (uploaded) => {
      await client.cancelQueries({ queryKey: documentKey(id), exact: true });
      client.setQueryData<Document[]>(documentKey(id), (previous = []) => {
        const byId = new Map(previous.map((item) => [item.id, item]));
        uploaded.forEach((item) => byId.set(item.id, item));
        return [...byId.values()];
      });
      setFiles([]);
      await client.invalidateQueries({ queryKey: documentKey(id), exact: true });
    },
    onSettled: () => { submitting.current = false; },
  });
  const activate = useAction((session) =>
    send("POST", sessionPath(session, "/documents/activate"), { claims: reviewed }));
  const reprocess = useMutation({
    mutationFn: () => send("POST", `${base}/reprocess?force=false`),
    onSuccess: () => client.invalidateQueries({ queryKey: documentKey(id), exact: true }),
  });
  useEffect(() => {
    if (!manifest && !activate.isPending && canActivate && items.length > 0
      && items.every(({ state }) => state === "ready") && items.some(({ extraction_counts }) => (extraction_counts?.claims ?? 0) > 0)) {
      activate.mutate();
    }
  }, [canActivate, items, manifest]);
  const cancel = useMutation({
    mutationFn: (key: string) => send("POST", `${base}/${key}/cancel`),
    onSuccess: () => client.invalidateQueries({ queryKey: documentKey(id), exact: true }),
  });
  const selectedCount = Object.values(reviewed).reduce((total, indexes) => total + indexes.length, 0);
  const readyCount = items.filter(({ state }) => state === "ready").length;
  const failedCount = items.filter(({ state }) => state === "failed").length;
  const attentionCount = items.filter(({ state }) => state === "needs_ocr").length;
  const readiness = configured && manifest ? "Ready"
    : items.some(({ state }) => isProcessing(state)) ? "Processing documents"
    : readyCount && items.some(({ extraction_counts }) => (extraction_counts?.claims ?? 0) > 0) ? "Ready"
    : readyCount ? "No usable knowledge extracted" : "No completed documents";

  function chooseFiles(batch: File[]) {
    if (!batch.length || submitting.current) return;
    upload.reset();
    const errors = batch.flatMap((file) => {
      if (!formats.includes(extension(file))) return [`${file.name} has an unsupported format.`];
      if (file.size === 0 || file.size > maxBytes) return [`${file.name} must contain between 1 byte and 20 MiB.`];
      if (file.name.length > 180 || /[\\/]/.test(file.name)) return [`${file.name} needs a plain filename of at most 180 characters.`];
      return [];
    });
    if (batch.length > maxFiles) errors.unshift(`Choose up to ${maxFiles} files per upload.`);
    setIssues(errors);
    setFiles(errors.length ? [] : batch);
  }

  function openDocument(key: string) {
    setSelected(selected === key ? "" : key);
    setPreviewOffset(0);
    setClaimOffset(0);
  }

  return (
    <Box className="form-stack">
      <Panel title="Document Source">
        <div className="form-stack">
          <Button variant="outlined" disabled={reprocess.isPending || !items.length}
            onClick={() => reprocess.mutate()}>Reprocess with Gemini</Button>
          <TextField select label="Document source" value={source}
            onChange={(event) => setSource(event.target.value)} sx={{ maxWidth: 360 }}>
            {documentSources.map(({ id, label }) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
          </TextField>
          <Box
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = submitting.current ? "none" : "copy";
              if (!submitting.current) setDragging(true);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              chooseFiles(Array.from(event.dataTransfer.files));
            }}
            sx={{
              border: "1px dashed", borderColor: dragging ? "primary.main" : "divider",
              bgcolor: dragging ? "#eff6ff" : "background.default", borderRadius: 2,
              p: { xs: 2, sm: 3 }, display: "grid", gap: 1, justifyItems: "center", textAlign: "center",
            }}
          >
            <Box sx={{ color: "primary.main" }}><Upload size={24} aria-hidden="true" /></Box>
            <Typography component="h3" sx={{ fontWeight: 650 }}>Drag and drop your documents here</Typography>
            <Typography variant="body2" color="text.secondary">Or browse files from your computer</Typography>
            <input ref={input} hidden type="file" aria-label="Documents" multiple accept={formats.join(",")}
              {...({ webkitdirectory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
              disabled={upload.isPending} onChange={(event) => {
                chooseFiles(Array.from(event.currentTarget.files ?? []));
                event.currentTarget.value = "";
              }} />
            <Button variant="outlined" disabled={upload.isPending} onClick={() => input.current?.click()}>
              Choose Files
            </Button>
            <Typography variant="caption" color="text.secondary">
              PDF, DOCX, TXT, Markdown (.md), JSON · Up to {maxFiles} files per upload · 2 MiB per file
            </Typography>
          </Box>
          {!!issues.length && <Alert severity="error">
            <ul className="list-disc pl-4">{issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>
          </Alert>}
          {!!files.length && (
            <Box>
              <div className="toolbar">
                <Typography component="h3" sx={{ fontWeight: 650 }}>Selected Files</Typography>
                <Button disabled={upload.isPending} onClick={() => setFiles([])}>Clear selection</Button>
              </div>
              <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                {files.map((file, index) => (
                  <Box component="li" key={index} sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1, borderBottom: 1, borderColor: "divider" }}>
                    <FileText size={18} aria-hidden="true" />
                    <Box sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                      <Typography variant="body2">{file.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {extension(file).slice(1).toUpperCase()} · {file.size < 1024 ? `${file.size} B` : `${(file.size / 1024).toFixed(1)} KiB`}
                      </Typography>
                    </Box>
                    <Chip size="small" label={upload.isPending ? "Uploading" : "Selected"} />
                    <IconButton aria-label={`Remove ${file.name}`} disabled={upload.isPending}
                      onClick={() => setFiles((current) => current.filter((_, position) => position !== index))}>
                      <X size={16} />
                    </IconButton>
                  </Box>
                ))}
              </Box>
            </Box>
          )}
          <div className="toolbar">
            <Button variant="contained" startIcon={<Upload size={16} />}
              disabled={!files.length || upload.isPending}
              onClick={() => {
                if (submitting.current || !files.length) return;
                submitting.current = true;
                upload.mutate(files);
              }}>
              Upload and Process Documents
            </Button>
          </div>
          <Feedback pending={upload.isPending || documents.isLoading} error={upload.error ?? documents.error}
            onRetry={documents.error && !upload.error ? () => void documents.refetch() : undefined} />
          {upload.data?.some((item) => item.duplicate) && <Alert severity="info">Previously uploaded content was reused.</Alert>}
          <details>
            <summary>Supported extraction patterns</summary>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Local extraction recognizes asset-to-team statements such as “Asset A1 belongs to Team T1.” and JSON
              objects with exactly two string fields, asset and team. Other text can be previewed after processing.
            </Typography>
          </details>
        </div>
      </Panel>

      {!!items.length && (
        <Panel title="Document Processing">
          <div className="form-stack" aria-live="polite">
            {items.map((item) => (
              <Box key={item.id} sx={{ borderBottom: 1, borderColor: "divider", pb: 1 }}>
                <div className="toolbar">
                  <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{item.name}</Typography>
                  <DocumentStatus state={item.state} />
                  {isProcessing(item.state) && (
                    <Button size="small" disabled={cancel.isPending} onClick={() => cancel.mutate(item.id)}>
                      Cancel {item.name}
                    </Button>
                  )}
                </div>
                {item.error && <Typography variant="body2" color="text.secondary">
                  {processingErrors[item.error] ?? "The document could not be parsed. Check the file and upload a corrected copy."}
                </Typography>}
              </Box>
            ))}
            <Feedback error={cancel.error} />
          </div>
        </Panel>
      )}

      {readyCount > 0 && items.every(({ state }) => state === "ready")
        && items.every(({ extraction_counts }) => (extraction_counts?.claims ?? 0) === 0) && (
        <Alert severity="error">
          No entities or relationships were extracted from these documents. Add supported relationship statements or use a structured source before continuing.
        </Alert>
      )}

      {readyCount > 0 && (
        <Panel title="Uploaded Documents">
          <div className="form-stack">
            {items.filter(({ state }) => state === "ready").map((item) => (
              <Box key={item.id} sx={{ borderBottom: 1, borderColor: "divider", pb: 1 }}>
                <div className="toolbar">
                  <FileText size={18} aria-hidden="true" />
                  <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{item.name}</Typography>
                  <Chip size="small" label={item.format.toUpperCase()} />
                  <DocumentStatus state={item.state} />
                  <Button aria-expanded={selected === item.id} aria-controls={selected === item.id ? "document-preview" : undefined}
                    onClick={() => openDocument(item.id)}>
                    {selected === item.id ? "Close preview" : "Preview"} {item.name}
                  </Button>
                </div>
                {selected === item.id && (
                  <Box id="document-preview" sx={{ mt: 1.5 }}>
                    <Typography component="h3" sx={{ fontWeight: 650 }}>Document preview</Typography>
                    <Tabs value={previewTab} onChange={(_, value) => setPreviewTab(value)} aria-label="Document representations">
                      <Tab label="Raw Text" /><Tab label="Knowledge JSON" /><Tab label="Entities" /><Tab label="Relationships" />
                    </Tabs>
                    <Feedback pending={preview.isFetching} error={preview.error} />
                    {previewTab === 0 && preview.data?.total === 0 && <p>No readable text was extracted from this document.</p>}
                    {previewTab === 0 && preview.data?.items.map((block, index) => (
                      <Box key={index} sx={{ bgcolor: "background.default", p: 1, my: 1, borderRadius: 1 }}>
                        <small>{Object.entries(block.locator).map(([key, value]) => `${key} ${value}`).join(", ")}</small>
                        <p className="whitespace-pre-wrap break-words">{block.text}</p>
                      </Box>
                    ))}
                    {previewTab === 0 && <Pagination label="preview" offset={previewOffset} total={preview.data?.total} change={setPreviewOffset} />}
                    {previewTab > 0 && <pre className="max-h-96 overflow-auto whitespace-pre-wrap text-xs">
                      {JSON.stringify(previewTab === 1 ? preview.data?.knowledge_json : previewTab === 2 ? preview.data?.entities : preview.data?.relationships, null, 2)}
                    </pre>}
                    {previewTab > 0 && <Button size="small" onClick={() => {
                      const value = previewTab === 1 ? preview.data?.knowledge_json : previewTab === 2 ? preview.data?.entities : preview.data?.relationships;
                      const blob = new Blob([JSON.stringify(value ?? {}, null, 2)], { type: "application/json" });
                      const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `${item.name}.json`; link.click(); URL.revokeObjectURL(link.href);
                    }}>Export JSON</Button>}
                  </Box>
                )}
              </Box>
            ))}
          </div>
        </Panel>
      )}

      {(ready || selectedCount > 0) && (
        <Panel title="Extracted Knowledge and Claim Review">
          <div className="form-stack">
            {ready && <>
              <Feedback pending={claims.isFetching} error={claims.error} />
              {claims.data && <p>{claims.data.total} extracted claims in {items.find(({ id }) => id === selected)?.name}</p>}
              {claims.data?.total === 0 && <p>No claims matched the supported extraction patterns.</p>}
              {claims.data?.items.map((claim, index) => {
                const position = claimOffset + index;
                const checked = reviewed[selected]?.includes(position) ?? false;
                return (
                  <Box key={position} sx={{ borderBottom: 1, borderColor: "divider", pb: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                      Asset {claim.asset} belongs to Team {claim.team}
                    </Typography>
                    <FormControlLabel label={claim.evidence}
                      sx={{ alignItems: "flex-start", overflowWrap: "anywhere" }}
                      control={<Checkbox checked={checked} disabled={activate.isPending || !!manifest}
                        onChange={() => {
                          const next = { ...reviewed };
                          const values = next[selected] ?? [];
                          next[selected] = checked ? values.filter((value) => value !== position) : [...values, position];
                          if (!next[selected].length) delete next[selected];
                          setAccepted(next);
                        }} />} />
                  </Box>
                );
              })}
              <Pagination label="claims" offset={claimOffset} total={claims.data?.total} change={setClaimOffset} />
            </>}
            {selectedCount > 0 && (!manifest || !configured) && (
              <div className="toolbar">
                <Button variant="contained" onClick={() => activate.mutate()}
                  disabled={!canActivate || activate.isPending || upload.isPending}>
                  Use reviewed claims as source
                </Button>
              </div>
            )}
            <Feedback pending={activate.isPending} error={activate.error} />
            {configured && !!manifest && <Alert severity="success">Document source connected.</Alert>}
          </div>
        </Panel>
      )}

      {!!items.length && (
        <Panel title="Source Summary" action={onDisconnect && (
          <Button onClick={onDisconnect} disabled={upload.isPending || activate.isPending}>Disconnect</Button>
        )}>
          <Box component="dl" sx={{
            display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))", gap: 2, m: 0,
          }}>
            {[
              ["Source type", "Unstructured Data"],
              ["Document source", documentSources[0].label],
              ["Uploaded documents", items.length],
              ["Successfully processed", readyCount],
              ["Failed documents", failedCount],
              ["Requires attention", attentionCount],
              [manifest ? "Reviewed claims" : "Claims selected for review", selectedCount],
              ["Extracted entities", items.reduce((n, item) => n + (item.extraction_counts?.entities ?? 0), 0)],
              ["Extracted relationships", items.reduce((n, item) => n + (item.extraction_counts?.relationships ?? 0), 0)],
              ["Extracted claims", items.reduce((n, item) => n + (item.extraction_counts?.claims ?? 0), 0)],
              ["Source readiness", readiness],
            ].map(([label, value]) => (
              <div key={label}>
                <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 650 }}>{value}</Typography>
              </div>
            ))}
          </Box>
        </Panel>
      )}
    </Box>
  );
}

function Pagination({ label, offset, total, change }: {
  label: string; offset: number; total?: number; change: (offset: number) => void;
}) {
  if (!offset && (total ?? 0) <= pageSize) return null;
  return (
    <div className="toolbar">
      <Button disabled={!offset} onClick={() => change(offset - pageSize)}>Previous {label}</Button>
      <Button disabled={offset + pageSize >= (total ?? 0)} onClick={() => change(offset + pageSize)}>Next {label}</Button>
    </div>
  );
}
