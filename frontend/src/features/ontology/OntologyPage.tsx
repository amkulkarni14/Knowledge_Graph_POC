import { Columns3, GripVertical, PanelLeft, PanelRight, Table2, MoreHorizontal, X } from "lucide-react";
import "./ontologyStudio.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Alert, Button, Dialog, DialogContent, DialogTitle, IconButton, Menu, MenuItem, TextField } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ElementDefinition, Position } from "cytoscape";
import { ApiError } from "../../api/client";
import { metadataApi, ontologyApi } from "../../api/workflowApi";
import { useUiStore } from "../../app/store";
import { useAction, useData, useWorkspace } from "../../shared/hooks/useWorkspace";
import { Confirm, DataTable, Feedback, PageHeader, Panel, Report } from "../../shared/ui/WorkspaceUi";
import type { Schema } from "../../types/common.types";
import { OntologyCanvas, nodeColor, sourceAssetType, type Positions } from "./OntologyCanvas";
import { edgeId, EntityInspector, keyOf, nodeId, RelationshipInspector,
  type Entity, type Model, type Relationship, type Tables } from "./OntologyInspectors";

type Snapshot = { model: Model; positions: Positions };
type Issue = { path: string; level: "error" | "warning"; code: string; message: string };
type Validation = { ok: boolean; issues: Issue[] };
const position = (index: number) => ({ x: 110 + (index % 4) * 175, y: 80 + Math.floor(index / 4) * 105 });
const identical = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
const schemaTypes: Record<string, NonNullable<Entity["attributes"]>[number]["data_type"]> = {
  smallint: "integer", integer: "integer", bigint: "integer", numeric: "decimal", decimal: "decimal",
  real: "float", "double precision": "float", boolean: "boolean", date: "date",
  "timestamp with time zone": "datetime", "timestamp without time zone": "datetime", json: "json", jsonb: "json",
};

function suggestEntity(asset: Pick<Tables[string], "name" | "columns"> & { primary_key?: string[] }, names: string[]): Entity {
  const raw = asset.name.split(".").at(-1) ?? "";
  const stem = raw.split(/[^A-Za-z0-9]+/).map((part) => part.slice(0, 1).toUpperCase() + part.slice(1)).join("");
  const valid = (/^[A-Z]/.test(stem) ? stem : "Entity" + stem).slice(0, 57);
  let name = valid;
  for (let i = 2; names.includes(name); i++) name = valid + i;
  const attributes = Object.values(asset.columns).flatMap((column) => {
    const property = column.name.toLowerCase().replace(/[^a-z0-9_]+/g, "_");
    return /^[a-z][a-z0-9_]{0,62}$/.test(property) ? [{
      name: property, data_type: schemaTypes[column.pg_type] ?? "string",
      source_column: column.name, required: column.nullable === false,
      pii: false, description: "", origin: "manual" as const,
    }] : [];
  });
  return { name, description: "", origin: "manual", attributes: attributes.filter((item, i) =>
    attributes.findIndex(({ name }) => name === item.name) === i),
    mapping: { source_table: asset.name, key_columns: asset.primary_key ?? [] } };
}

function relationshipDraft(name: string, source_class: string, target_class: string): Relationship {
  return { name, source_class, target_class, cardinality: "N:1", directed: true,
    required: false, allow_cycles: true, multi_edge: false, description: "", origin: "manual" };
}

function suggestions(model: Model, tables: Tables) {
  const result: Relationship[] = [];
  for (const source of model.classes ?? []) {
    if (!source.mapping?.key_columns.length) continue;
    const table = tables[source.mapping.source_table];
    for (const fk of table?.foreign_keys ?? []) {
      for (const target of model.classes ?? []) {
        if (target.mapping?.source_table !== fk.ref_table || !identical(target.mapping.key_columns, fk.ref_columns)) continue;
        const draft: Relationship = {
          ...relationshipDraft(`REFERENCES_${target.name.toUpperCase()}`.slice(0, 63), source.name, target.name),
          mapping: { kind: "foreign_key", table: table.name, source_key_columns: source.mapping.key_columns,
            target_key_columns: fk.columns } };
        if (![...(model.relationships ?? []), ...result].some((rel) =>
          keyOf(rel) === keyOf(draft) || (rel.source_class === source.name && rel.target_class === target.name &&
            rel.mapping?.table === table.name && identical(rel.mapping?.target_key_columns, fk.columns)))) result.push(draft);
      }
    }
  }
  return result;
}

export default function OntologyPage() {
  const { id, can } = useWorkspace();
  const eligible = can(5);
  const draft = useData(["ontology", "designer"], (signal) => ontologyApi.designer(id, signal), eligible);
  const catalog = useData(["catalog"], (signal) => metadataApi.catalog(id, signal), eligible);
  const missing = draft.error instanceof ApiError && draft.error.code === "no_editor";
  if (draft.data) return <Designer key={id + draft.data.ontology.ontology_id} initial={draft.data} tables={catalog.data?.tables ?? {}} />;
  return <>
    <PageHeader eyebrow="Ontology Engineering" title="Ontology studio" description="Create a draft to start designing your ontology." />
    <Feedback pending={eligible && (draft.isPending || draft.isFetching)} error={missing ? null : draft.error} />
    {!eligible && <Alert severity="info">Complete metadata extraction and analysis first.</Alert>}
    {missing && <Initialize />}
  </>;
}

function Initialize() {
  const [mode, setMode] = useState<Schema<"DraftRequest">["mode"]>("schema");
  const [ontologyId, setId] = useState("knowledge-graph");
  const [name, setName] = useState("Knowledge Graph");
  const [author, setAuthor] = useState("data.modeller");
  const create = useAction((id) => ontologyApi.create(id, {
    mode, ontology_id: ontologyId, namespace: "com.example." + ontologyId, name: name.trim(), author,
  }));
  return <Panel title="Initialize an ontology">
    <div className="form-stack">
      <TextField select label="Draft mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
        <MenuItem value="schema">Draft from schema</MenuItem><MenuItem value="new">Empty ontology</MenuItem>
      </TextField>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <TextField label="Ontology ID" value={ontologyId} onChange={(e) => setId(e.target.value)} />
        <TextField label="Ontology Name" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Author" value={author} onChange={(e) => setAuthor(e.target.value)} />
      </div>
      <Button variant="contained" disabled={create.isPending || !name.trim()} onClick={() => create.mutate()}>Create draft</Button>
      <Feedback pending={create.isPending} error={create.error} />
    </div>
  </Panel>;
}

const panelLimits = { assets: [200, 300], inspector: [250, 360] } as const;
type Side = keyof typeof panelLimits;

function panelWidth(side: Side, width: number) {
  const [min, max] = panelLimits[side];
  return Math.min(max, Math.max(min, width));
}

function storedNumber(key: string, fallback: number) {
  try {
    const value = localStorage.getItem("ontology-studio-" + key);
    return value !== null && Number.isFinite(Number(value)) ? Number(value) : fallback;
  } catch { return fallback; }
}

function usePanelPreference(key: string, fallback: number) {
  const [value, setValue] = useState(() => storedNumber(key, fallback));
  useEffect(() => {
    try { localStorage.setItem("ontology-studio-" + key, String(value)); } catch { /* Storage may be disabled. */ }
  }, [key, value]);
  return [value, setValue] as const;
}

function StudioSide({ side, title, detail, open, toggle, children }: {
  side: Side; title: string; detail?: string; open: boolean; toggle: () => void; children: ReactNode;
}) {
  const label = side === "assets" ? "source assets" : "inspector";
  const Icon = side === "assets" ? PanelLeft : PanelRight;
  return <section className={`ontology-side ontology-${side}`} data-open={open} aria-label={title}>
    <header className="ontology-side-header">
      {open && <div className="min-w-0"><h2>{title}</h2>{detail && <p className="ontology-side-detail">{detail}</p>}</div>}
      <IconButton size="small" title={`${open ? "Collapse" : "Expand"} ${label}`}
        aria-label={`${open ? "Collapse" : "Expand"} ${label}`} aria-expanded={open} onClick={toggle}>
        <Icon size={17} />
      </IconButton>
    </header>
    {open && <div className="ontology-side-body">{children}</div>}
  </section>;
}

function ResizeHandle({ side, width, change }: { side: Side; width: number; change: (width: number) => void }) {
  const origin = useRef<{ x: number; width: number }>(null);
  const direction = side === "assets" ? 1 : -1;
  return <div className="ontology-resize" data-side={side} tabIndex={0} role="separator" aria-orientation="vertical"
    aria-label={side === "assets" ? "Resize source assets" : "Resize inspector"}
    aria-valuenow={width} aria-valuemin={panelLimits[side][0]} aria-valuemax={panelLimits[side][1]}
    onKeyDown={(event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      change(panelWidth(side, width + direction * (event.key === "ArrowRight" ? 10 : -10)));
    }}
    onPointerDown={(event) => {
      if (event.button !== 0) return;
      origin.current = { x: event.clientX, width };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={(event) => {
      if (origin.current) change(panelWidth(side, origin.current.width + direction * (event.clientX - origin.current.x)));
    }}
    onLostPointerCapture={() => { origin.current = null; }} />;
}

function Designer({ initial, tables }: { initial: Schema<"DesignerState">; tables: Tables }) {
  const { id, done, can } = useWorkspace();
  const client = useQueryClient();
  const [baseline, setBaseline] = useState(initial);
  const [history, setHistory] = useState<{ current: Snapshot; before: Snapshot[]; after: Snapshot[] }>({
    current: { model: initial.ontology, positions: initial.positions ?? {} }, before: [], after: [],
  });
  const { model, positions } = history.current;
  const classes = model.classes ?? [];
  const relationships = model.relationships ?? [];
  const [selected, setSelected] = useState<string>();
  const [center, setCenter] = useState<{ id: string }>();
  const [connect, setConnect] = useState<string | null>();
  const [assetSearch, setAssetSearch] = useState("");
  const [modelSearch, setModelSearch] = useState("");
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [raw, setRaw] = useState("");
  const [rawError, setRawError] = useState(false);
  const [assetsPreferred, setAssetsPreferred] = usePanelPreference("assets-open", 1);
  const [inspectorPreferred, setInspectorPreferred] = usePanelPreference("inspector-open", 1);
  const [assetsWidth, setAssetsWidth] = usePanelPreference("assets-width", 244);
  const [inspectorWidth, setInspectorWidth] = usePanelPreference("inspector-width", 302);
  const [drawer, setDrawer] = useState<Side>();
  const [compact, setCompact] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [headerMenu, setHeaderMenu] = useState<HTMLElement | null>(null);
  const [validationOutdated, setValidationOutdated] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const workArea = useRef<HTMLDivElement>(null);
  const assetsOpen = !readOnly && (compact ? drawer === "assets" : !!assetsPreferred);
  const inspectorOpen = compact ? drawer === "inspector" : !!inspectorPreferred;
  useEffect(() => {
    if (!workArea.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width <= 840));
    observer.observe(workArea.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!fullScreen) return;
    workArea.current?.querySelector<HTMLElement>(".ontology-diagram")?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [fullScreen]);
  function openInspector() {
    if (compact) setDrawer("inspector");
    else setInspectorPreferred(1);
  }
  const [nameError, setNameError] = useState("");
  const semanticDirty = !identical(model, baseline.ontology);
  const layoutDirty = !identical(positions, baseline.positions ?? {});
  const setDirty = useUiStore((state) => state.setOntologyNameDirty);
  useLayoutEffect(() => {
    setDirty(semanticDirty || layoutDirty || !!raw);
    return () => setDirty(false);
  }, [semanticDirty, layoutDirty, raw, setDirty]);
  const validation = useData(["ontology", "designer-validation"], async (signal) => {
    try { return await ontologyApi.validation(id, signal) as unknown as Validation; }
    catch (error) { if (error instanceof ApiError && error.code === "no_validation") return null; throw error; }
  }, done.includes(5));
  const previewRows = useData(["metadata", "designer-preview", preview],
    (signal) => metadataApi.preview(id, preview, signal), !!preview && done.includes(2));
  const save = useMutation({ mutationFn: async () => {
    if (semanticDirty || !done.includes(5)) {
      const ontology = await ontologyApi.save(id, { name: model.name.trim(), ontology: model, expected_revision: baseline.revision });
      if (!identical({ ...model, name: baseline.ontology.name }, baseline.ontology)) {
        const queryKey = ["workspace", id, "ontology", "designer-validation"];
        await client.cancelQueries({ queryKey });
        if (validation.data) setValidationOutdated(true);
        client.setQueryData(queryKey, null);
      }
      const saved = await ontologyApi.designer(id);
      // Refresh semantic state before a separate presentation write can fail.
      setBaseline(saved);
      setHistory({ current: { model: ontology, positions }, before: [], after: [] });
      client.setQueryData(["workspace", id, "ontology", "designer"], saved);
      client.setQueryData(["workspace", id, "ontology", "draft"], ontology);
      void client.invalidateQueries({ queryKey: ["workspace", id, "session"] });
      void client.invalidateQueries({ queryKey: ["workspace", id, "ontology", "designer-validation"] });
      void client.invalidateQueries({ queryKey: ["saved-ontologies"] });
    }
    if (layoutDirty) {
      const result = await ontologyApi.saveLayout(id, { positions });
      setBaseline((saved) => ({ ...saved, positions: result.positions }));
      client.setQueryData<Schema<"DesignerState">>(["workspace", id, "ontology", "designer"], (cached) =>
        cached && { ...cached, positions: result.positions });
    }
  } });
  const revert = useMutation({ mutationFn: async () => {
    await ontologyApi.revert(id);
    const saved = await ontologyApi.designer(id);
    setBaseline(saved);
    setHistory({ current: { model: saved.ontology, positions: saved.positions ?? {} }, before: [], after: [] });
    client.setQueryData(["workspace", id, "ontology", "designer"], saved);
    setSelected(undefined); setConnect(undefined); setRaw("");
    await client.invalidateQueries({ queryKey: ["workspace", id] });
  } });
  const validate = useMutation({ mutationFn: () => ontologyApi.validate(id), onSuccess: (result) => {
    setValidationOutdated(false);
    client.setQueryData(["workspace", id, "ontology", "designer-validation"], result);
    void client.invalidateQueries({ queryKey: ["workspace", id, "session"] });
  } });
  const checkJson = useMutation({
    mutationFn: (parsed: Model) => ontologyApi.checkDesigner(id, { ontology: parsed }),
    onSuccess: (parsed) => {
      updateHistory({ model: parsed, positions: Object.fromEntries(Object.entries(positions).filter(([key]) =>
        parsed.classes?.some((item) => item.name === key))) });
      setRaw(""); setRawError(false);
    },
  });
  const busy = save.isPending || revert.isPending || validate.isPending || checkJson.isPending;
  const disabled = busy || readOnly;
  const report = !semanticDirty && done.includes(5) ? validation.data : undefined;
  const entity = classes.find((item) => nodeId(item.name) === selected);
  const relation = relationships.find((item) => edgeId(item) === selected);
  const draftSuggestions = useMemo(() => suggestions(model, tables), [model, tables]);
  function commit(next: Snapshot) {
    if (disabled) return;
    updateHistory(next);
  }
  function updateHistory(next: Snapshot) {
    save.reset();
    setHistory((state) => identical(state.current, next) ? state :
      { current: next, before: [...state.before, state.current].slice(-40), after: [] });
  }
  function moveHistory(redo: boolean) {
    if (disabled) return;
    setConnect(undefined);
    setHistory((state) => {
      const next = (redo ? state.after : state.before).at(-1);
      if (!next) return state;
      return { current: next, before: redo ? [...state.before, state.current] : state.before.slice(0, -1),
        after: redo ? state.after.slice(0, -1) : [...state.after, state.current] };
    });
  }
  function addEntity(asset?: string, drop?: Position) {
    if (disabled) return;
    const table = asset ? tables[asset] : undefined;
    if (asset && !table) return;
    const existing = table && classes.find((item) => item.mapping?.source_table === asset);
    if (existing) { openInspector(); setSelected(nodeId(existing.name)); return; }
    const names = classes.map(({ name }) => name);
    const next = table ? suggestEntity(table, names) : suggestEntity({ name: "Entity", columns: {} }, names);
    if (!table) next.mapping = null;
    commit({ model: { ...model, classes: [...classes, next] }, positions: { ...positions, [next.name]: drop ?? position(classes.length) } });
    openInspector();
    setSelected(nodeId(next.name));
  }
  function addRelationship(from: string, to: string, suggested?: Relationship) {
    if (disabled) return;
    let name = "RELATED_TO";
    for (let n = 2; relationships.some((rel) => rel.name === name && rel.source_class === from && rel.target_class === to); n++) name = "RELATED_TO_" + n;
    const rel = suggested ?? relationshipDraft(name, from, to);
    commit({ model: { ...model, relationships: [...relationships, rel] }, positions });
    openInspector();
    setSelected(edgeId(rel)); setConnect(undefined);
  }
  function select(key?: string) {
    if (connect !== undefined && key?.startsWith("entity:")) {
      const name = key.slice(7);
      if (connect === null) setConnect(name);
      else { addRelationship(connect, name); return; }
    }
    if (key) openInspector();
    setSelected(key);
  }
  function focusElement(key: string) {
    setConnect(undefined);
    setSelected(key);
    setCenter({ id: key });
    openInspector();
  }
  function duplicate() {
    if (entity) {
      const stem = entity.name.slice(0, 53) + "Copy";
      let name = stem;
      for (let i = 2; classes.some((item) => item.name === name); i++) name = stem + i;
      const anchor = positions[entity.name] ?? position(classes.indexOf(entity));
      commit({ model: { ...model, classes: [...classes, { ...entity, name }] },
        positions: { ...positions, [name]: { x: anchor.x + 28, y: anchor.y + 54 } } });
      setSelected(nodeId(name));
    } else if (relation) {
      const stem = relation.name.slice(0, 53) + "_COPY";
      let name = stem;
      for (let i = 2; relationships.some((item) => keyOf(item) === keyOf({ ...relation, name })); i++) name = stem + i;
      addRelationship(relation.source_class, relation.target_class, { ...relation, name });
    }
  }
  function issueMatches(issue: Issue, key: string) {
    return issue.path === key || issue.path.startsWith(key + ".");
  }
  function indicator(key: string, mapped: boolean) {
    const issues = report?.issues.filter((issue) => issueMatches(issue, key)) ?? [];
    if (issues.some((issue) => issue.level === "error")) return { marker: "× ", color: "#b42318" };
    if (issues.length || !mapped) return { marker: "! ", color: "#a35c13" };
    if (report?.ok) return { marker: "✓ ", color: "#287957" };
    return { marker: "", color: key.includes("-[") ? "#64748b" : nodeColor(key) };
  }
  const names = new Set(classes.map((item) => item.name));
  const elements: ElementDefinition[] = [
    ...classes.map((item, index) => {
      const state = indicator(item.name, !!item.mapping?.key_columns.length);
      return { data: { id: nodeId(item.name), title: state.marker + item.name, color: state.color, fill: nodeColor(item.name) },
        position: positions[item.name] ?? position(index) };
    }),
    ...relationships.filter((rel) => names.has(rel.source_class) && names.has(rel.target_class)).map((rel) => {
      const state = indicator(keyOf(rel), !!rel.mapping?.source_key_columns.length && !!rel.mapping.target_key_columns.length);
      return { data: { id: edgeId(rel), source: nodeId(rel.source_class), target: nodeId(rel.target_class),
        title: state.marker + rel.name, color: state.color, directed: rel.directed === false ? 0 : 1 } };
    }),
  ];
  const selectedIssues = report?.issues.filter((issue) => issueMatches(issue, entity?.name ?? (relation ? keyOf(relation) : ""))) ?? [];
  const propertyCount = classes.reduce((n, item) => n + (item.attributes?.length ?? 0), 0) +
    relationships.reduce((n, item) => n + (item.properties?.length ?? 0), 0);
  const errors = report?.issues.filter((issue) => issue.level === "error").length;
  const warnings = report?.issues.filter((issue) => issue.level === "warning").length;
  const validationStatus = validate.isPending ? "Validation in progress" :
    ((semanticDirty && validation.data) || (validationOutdated && !report)) ? "Validation outdated" :
    !report ? "Not validated" : !report.ok ? "Validation failed" :
    warnings ? "Validation warnings" : "Validation passed";
  const results = [
    ...classes.map((item) => ({ id: nodeId(item.name), label: item.name, text: `${item.name} ${item.mapping?.source_table ?? ""}` })),
    ...relationships.map((rel) => ({ id: edgeId(rel), label: keyOf(rel), text: `${keyOf(rel)} ${rel.mapping?.table ?? ""}` })),
  ].filter(({ text }) => text.toLowerCase().includes(modelSearch.trim().toLowerCase()));
  return <div className="ontology-studio" onKeyDown={(event) => {
    if (event.key === "Escape" && searchOpen) { setSearchOpen(false); return; }
    if (event.key === "Escape" && connect !== undefined) { setConnect(undefined); return; }
    if (event.key === "Escape" && fullScreen && !event.defaultPrevented) { setFullScreen(false); return; }
    if ((event.target as HTMLElement).closest("input, textarea, [contenteditable=true]") || disabled) return;
    if ((event.ctrlKey || event.metaKey) && ["z", "y"].includes(event.key.toLowerCase())) {
      event.preventDefault(); moveHistory(event.shiftKey || event.key.toLowerCase() === "y");
    }
    if (event.key === "Delete" && (entity || relation)) { event.preventDefault(); setRemove(true); }
  }}>
    <PageHeader eyebrow="Ontology Engineering" title="Ontology studio" description="Design the entities and relationships in your knowledge graph."
      action={<div className="toolbar">
        <Button onClick={() => setReadOnly(!readOnly)}>{readOnly ? "Exit preview" : "Preview model"}</Button>
        <IconButton size="small" aria-label="More ontology actions" aria-haspopup="menu" aria-expanded={!!headerMenu}
          title="More ontology actions" onClick={(event) => setHeaderMenu(event.currentTarget)}><MoreHorizontal size={18} /></IconButton>
        <Menu anchorEl={headerMenu} open={!!headerMenu} onClose={() => setHeaderMenu(null)}>
          <MenuItem disabled={busy || !done.includes(5) || readOnly} onClick={() => {
            setHeaderMenu(null); revert.mutate();
          }}>Revert saved draft</MenuItem>
        </Menu>
        <Button disabled={busy || semanticDirty || !done.includes(5) || !can(8)} onClick={() => validate.mutate()}>Validate ontology</Button>
        <Button variant="contained" disabled={disabled} onClick={() => {
          const name = model.name.trim();
          if (!name) setNameError("Enter an ontology name.");
          else if (Array.from(name).length > 200) setNameError("Use 200 characters or fewer.");
          else save.mutate();
        }}>Save draft</Button>
      </div>} />
    <div className="ontology-namebar">
      <TextField sx={{ maxWidth: 270 }} size="small" label="Ontology Name" value={model.name} disabled={disabled} error={!!nameError}
        helperText={nameError} onChange={(e) => {
          setNameError(""); commit({ model: { ...model, name: e.target.value }, positions });
        }} />
      <span className="muted" role="status">{save.isSuccess ? "Ontology draft saved." : save.isPending ? "Saving…" : semanticDirty || layoutDirty ? "Unsaved changes" :
        done.includes(5) ? "Saved" : "Draft ready to save"}</span>
      <Button disabled={disabled || !history.before.length} title="Undo (Ctrl+Z)" onClick={() => moveHistory(false)}>Undo</Button>
      <Button disabled={disabled || !history.after.length} title="Redo (Ctrl+Shift+Z)" onClick={() => moveHistory(true)}>Redo</Button>
      {(entity || relation) && <Button disabled={disabled} title="Duplicate the selected definition" onClick={duplicate}>Duplicate selection</Button>}
    </div>
    <Feedback error={save.error || revert.error || validate.error || validation.error} />
    <div ref={workArea} className={`ontology-workspace ${fullScreen ? "is-fullscreen" : ""}`}>
    <div className="ontology-grid" style={{
      "--assets-width": readOnly ? "0px" : assetsOpen ? panelWidth("assets", assetsWidth) + "px" : "40px",
      "--inspector-width": inspectorOpen ? panelWidth("inspector", inspectorWidth) + "px" : "40px",
    } as CSSProperties}>
      {!readOnly && <StudioSide side="assets" title="Source assets" open={assetsOpen}
        toggle={() => compact ? setDrawer(assetsOpen ? undefined : "assets") : setAssetsPreferred(assetsOpen ? 0 : 1)}>
        <div className="form-stack">
          <div className="form-stack ontology-panel-actions">
          <TextField size="small" label="Search source assets" value={assetSearch} onChange={(e) => setAssetSearch(e.target.value)} />
          <div className="flex flex-wrap gap-1"><Button size="small" disabled={disabled} onClick={() => addEntity()}>Add entity</Button>
          <Button size="small" disabled={disabled || !classes.length} aria-pressed={connect !== undefined} onClick={() =>
            setConnect(connect !== undefined ? undefined : entity?.name ?? null)}>
            {connect !== undefined ? "Cancel connection" : "Add relationship"}
          </Button></div>
          </div>
          {connect !== undefined && <Alert severity="info">{connect ? `Select the target entity for ${connect}.` : "Select a source entity."}</Alert>}
          <div className="ontology-asset-list">
            {Object.values(tables).filter((table) => table.name.toLowerCase().includes(assetSearch.toLowerCase())).map((table) =>
              <details key={table.name} className="border-b border-slate-200 py-1">
                <summary className="cursor-grab break-all" draggable={!disabled} onDragStart={(event) => {
                  event.dataTransfer.setData(sourceAssetType, table.name); event.dataTransfer.effectAllowed = "copy";
                }}><GripVertical aria-hidden size={14} className="inline" /> <Table2 aria-hidden size={14} className="inline" /> <span>{table.name}</span>{" "}
                  <small className="muted">{classes.some((item) => item.mapping?.source_table === table.name) ? "Mapped" : "Unmapped"}</small></summary>
                <Button size="small" disabled={disabled} onClick={() => addEntity(table.name)}>Use asset</Button>
                <Button size="small" onClick={() => setPreview(table.name)}>Preview records</Button>
                <ul>{Object.values(table.columns).map((column) => <li key={column.name} className="text-xs py-1 break-all">
                  <Columns3 aria-hidden size={12} className="inline" /> {column.name} · {column.pg_type}{table.primary_key?.includes(column.name) ? " · PK" : ""}
                  {table.foreign_keys?.some((fk) => fk.columns.includes(column.name)) ? " · FK" : ""}
                  {column.nullable ? " · Nullable" : ""}
                </li>)}</ul>
              </details>)}
          </div>
          <details><summary>Suggested relationships ({draftSuggestions.length})</summary>
            <div className="max-h-48 overflow-auto">{draftSuggestions.map((rel) =>
              <Button key={keyOf(rel)} disabled={disabled} onClick={() => addRelationship(rel.source_class, rel.target_class, rel)}>
                {rel.source_class} → {rel.target_class} · Detected foreign key
              </Button>)}</div>
          </details>
        </div>
      </StudioSide>}
      {assetsOpen && <ResizeHandle side="assets" width={panelWidth("assets", assetsWidth)} change={setAssetsWidth} />}
      <section className="ontology-graph" aria-label="Knowledge graph">
        <div className="ontology-graph-head" onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false);
        }}>
          <div className="flex items-center gap-1">
            <TextField fullWidth size="small" label="Find an entity or relationship" value={modelSearch}
              onFocus={() => setSearchOpen(true)} onChange={(event) => { setModelSearch(event.target.value); setSearchOpen(true); }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && searchOpen && results[0]) {
                  focusElement(results[0].id); setSearchOpen(false);
                }
              }} />
            {(searchOpen || modelSearch) && <IconButton size="small" aria-label="Clear graph search" onClick={() => {
              setModelSearch(""); setSearchOpen(false);
            }}><X size={16} /></IconButton>}
          </div>
          {searchOpen && <div className="ontology-search-results">
            {results.length ? results.map((item) => <Button size="small" key={item.id} onClick={() => {
              focusElement(item.id); setSearchOpen(false);
            }}>{item.label}</Button>) : <p className="muted p-1">No matching entities or relationships.</p>}
          </div>}
          <p className="muted text-xs mt-1">{classes.length} classes · {relationships.length} relationships · {propertyCount} properties
            {errors !== undefined && ` · ${errors} errors · ${warnings} warnings`}</p>
          {!classes.length && <p className="muted text-xs">Drag a source asset onto the diagram or add an entity.</p>}
        </div>
        <OntologyCanvas elements={elements} selected={selected} center={center} onSelect={select} disabled={disabled}
          onPositions={(updated) => commit({ model, positions: updated })} onDropAsset={addEntity}
          onConnect={addRelationship} fullScreen={fullScreen} onFullScreen={() => setFullScreen(!fullScreen)} />
      </section>
      <StudioSide side="inspector" title={readOnly ? "Model summary" : entity ? "Entity Inspector" : relation ? "Relationship Inspector" : "Ontology summary"}
        detail={!readOnly ? entity?.name ?? relation?.name : undefined} open={inspectorOpen}
        toggle={() => compact ? setDrawer(inspectorOpen ? undefined : "inspector") : setInspectorPreferred(inspectorOpen ? 0 : 1)}>
        <fieldset disabled={disabled} className="min-w-0">
        {!readOnly && entity ? <EntityInspector key={entity.name} entity={entity} tables={tables}
          links={relationships.filter((rel) => rel.source_class === entity.name || rel.target_class === entity.name)}
          select={focusElement} remove={() => setRemove(true)}
          change={(next) => commit({ model: { ...model, classes: classes.map((item) => item === entity ? next : item) }, positions })}
          rename={(name) => {
            if (name === entity.name) return true;
            if (classes.some((item) => item.name === name)) return false;
            const updated = { ...positions };
            if (updated[entity.name]) { updated[name] = updated[entity.name]; delete updated[entity.name]; }
            commit({ model: { ...model, classes: classes.map((item) => item === entity ? { ...item, name } : item),
              relationships: relationships.map((rel) => ({ ...rel,
                source_class: rel.source_class === entity.name ? name : rel.source_class,
                target_class: rel.target_class === entity.name ? name : rel.target_class })) }, positions: updated });
            setSelected(nodeId(name)); return true;
          }} /> : !readOnly && relation ? <RelationshipInspector key={keyOf(relation)} rel={relation} entities={classes} tables={tables}
          remove={() => setRemove(true)} change={(next) => {
            if (relationships.some((item) => item !== relation && keyOf(item) === keyOf(next))) return false;
            commit({ model: { ...model, relationships: relationships.map((item) => item === relation ? next : item) }, positions });
            setSelected(edgeId(next)); return true;
          }} /> : <>
          <p className="muted text-xs mb-2">Select an entity or relationship on the canvas to inspect and edit its details.</p>
          <Report value={{
            Ontology: model.name, Identifier: model.ontology_id, Entities: classes.length, Relationships: relationships.length,
            Properties: propertyCount, Validation: validationStatus,
            "Mapped entities": classes.filter((item) => item.mapping?.key_columns.length).length,
            "Unmapped entities": classes.filter((item) => !item.mapping?.key_columns.length).length,
            "Incomplete relationship mappings": relationships.filter((item) =>
              !item.mapping?.source_key_columns.length || !item.mapping.target_key_columns.length).length,
            "Validated relationships": report?.ok ? relationships.filter((item) => item.mapping &&
              !report.issues.some((issue) => issueMatches(issue, keyOf(item)))).length : "Not validated",
            "Validation errors": report?.issues.filter((item) => item.level === "error").length ?? "Not validated",
            "Validation warnings": report?.issues.filter((item) => item.level === "warning").length ?? "Not validated",
          }} /></>}
        </fieldset>
        {(entity || relation) && selectedIssues.map((issue, i) =>
          <Alert key={i} severity={issue.level}>{issue.message}</Alert>)}
        {(entity || relation) && <p className="muted text-xs mt-2">{validationStatus}</p>}
      </StudioSide>
      {inspectorOpen && <ResizeHandle side="inspector" width={panelWidth("inspector", inspectorWidth)} change={setInspectorWidth} />}
    </div>
    </div>
    <div className="ontology-validation" aria-live="polite">
      {report?.issues.length ? <details>
        <summary>{validationStatus} · {errors} errors · {warnings} warnings</summary>
        <ul className="max-h-48 overflow-auto">{report.issues.map((issue, i) => {
          const item = elements.find(({ data }) => data.id && issueMatches(issue, data.id.replace(/^(entity|relationship):/, "")));
          return <li key={i} className="mt-1">
            {item?.data.id ? <Button size="small" onClick={() => focusElement(item.data.id!)}>{issue.level} · {issue.path}</Button>
              : <strong>{issue.level} · {issue.path || issue.code}</strong>}
            <p className="muted">{issue.message}</p>
          </li>;
        })}</ul>
      </details> : validationStatus}
    </div>
    <Dialog open={!!preview && !readOnly} onClose={() => setPreview("")} maxWidth="lg" fullWidth>
      <DialogTitle>Source preview · {preview}<IconButton aria-label="Close source preview" onClick={() => setPreview("")}><X size={18} /></IconButton></DialogTitle>
      <DialogContent>
        <Feedback pending={done.includes(2) && previewRows.isPending} error={previewRows.error} />
        {!done.includes(2) ? <p>Reconnect the source to preview live records. Saved schema is still available.</p>
          : <DataTable rows={previewRows.data ?? []} />}
      </DialogContent>
    </Dialog>
    {!readOnly && <details className="mt-5"><summary>Advanced ontology JSON</summary>
      <div className="form-stack mt-2">
        <Button disabled={disabled} onClick={() => { setRaw(JSON.stringify(model, null, 2)); setRawError(false); }}>Load current ontology into editor</Button>
        <TextField disabled={disabled} label="Complete ontology JSON" multiline minRows={8} value={raw}
          error={rawError} helperText={rawError ? "Enter valid ontology JSON." : undefined} onChange={(e) => setRaw(e.target.value)} />
        <div className="toolbar"><Button disabled={disabled || !raw} onClick={() => {
          try {
            setRawError(false);
            checkJson.mutate(JSON.parse(raw) as Model);
          } catch { setRawError(true); }
        }}>Apply ontology</Button><Button disabled={!raw} onClick={() => { setRaw(""); setRawError(false); }}>Discard JSON edits</Button></div>
        <Feedback pending={checkJson.isPending} error={checkJson.error} />
      </div>
    </details>}
    <Confirm open={remove} title={entity ? "Delete entity?" : "Delete relationship?"} onClose={() => setRemove(false)}
      onConfirm={() => {
        const next = { ...positions };
        if (entity) delete next[entity.name];
        commit({ model: { ...model, classes: entity ? classes.filter((item) => item !== entity) : classes,
          relationships: relationships.filter((rel) => rel !== relation && rel.source_class !== entity?.name &&
            rel.target_class !== entity?.name) }, positions: next });
        setSelected(undefined); setRemove(false);
      }}>
      <p>{entity ? "The draft entity and its connected relationships will be removed." : "The draft relationship will be removed."} Save the draft to persist this change.</p>
    </Confirm>
  </div>;
}
