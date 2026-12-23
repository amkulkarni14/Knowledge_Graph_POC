import { Alert, Button, Checkbox, FormControlLabel, MenuItem, TextField } from "@mui/material";
import { useState } from "react";
import type { Schema } from "../../types/common.types";
import { AttributeEditor } from "./AttributeEditor";

export type Model = Schema<"ApiOntology">;
export type Entity = Schema<"ApiClass">;
export type Relationship = Schema<"ApiRelationship">;
export type Tables = Schema<"SchemaCatalog">["tables"];
export const keyOf = (rel: Relationship) => `${rel.source_class}-[${rel.name}]->${rel.target_class}`;
export const nodeId = (name: string) => "entity:" + name;
export const edgeId = (rel: Relationship) => "relationship:" + keyOf(rel);

function KeyColumns({ label, values, onChange }: { label: string; values: string[]; onChange: (keys: string[]) => void }) {
  return <TextField key={values.join(",")} size="small" label={label} defaultValue={values.join(", ")}
    helperText="Separate composite keys with commas in identifier order."
    onBlur={(e) => onChange(e.target.value.split(",").map((column) => column.trim()).filter(Boolean))} />;
}

function Rename({ label, value, pattern, onRename }: {
  label: string; value: string; pattern: RegExp; onRename: (value: string) => boolean;
}) {
  const [text, setText] = useState(value);
  const [invalid, setInvalid] = useState(false);
  return <TextField size="small" label={label} error={invalid} value={text}
    helperText={invalid ? "Enter a valid, unique name." : undefined}
    onChange={(e) => setText(e.target.value)}
    onBlur={() => setInvalid(!pattern.test(text.trim()) || !onRename(text.trim()))} />;
}

export function EntityInspector({ entity, tables, links, select, change, rename, remove }: {
  entity: Entity; tables: Tables; links: Relationship[]; select: (key: string) => void;
  change: (entity: Entity) => void; rename: (name: string) => boolean; remove: () => void;
}) {
  const map = entity.mapping;
  const columns = Object.keys(tables[map?.source_table ?? ""]?.columns ?? {});
  return <div className="form-stack">
    <p className="muted break-all">Entity identifier · {entity.name}</p>
    <Rename label="Entity name" value={entity.name} pattern={/^[A-Z][A-Za-z0-9_]{0,62}$/} onRename={rename} />
    <TextField size="small" label="Description" value={entity.description ?? ""} multiline
      onChange={(e) => change({ ...entity, description: e.target.value })} />
    <TextField select size="small" label="Source asset" value={map?.source_table ?? ""} onChange={(e) => {
      if (e.target.value === map?.source_table) return;
      change({ ...entity, mapping: e.target.value ?
        { source_table: e.target.value, key_columns: tables[e.target.value]?.primary_key ?? [] } : null });
    }}>
      <MenuItem value="">Unmapped</MenuItem>
      {Object.keys(tables).map((table) => <MenuItem key={table} value={table}>{table}</MenuItem>)}
    </TextField>
    {map ? <>
      <KeyColumns label="Identifier columns" values={map.key_columns}
        onChange={(key_columns) => change({ ...entity, mapping: { ...map, key_columns } })} />
      <p className="muted">Available columns · {columns.join(", ") || "Unavailable"}</p>
      <p className="muted">Ontology identifiers define graph identity. Database constraints are managed at the source.</p>
    </> : <Alert severity="warning">Select a source asset to configure identifiers and lineage.</Alert>}
    <AttributeEditor items={entity.attributes ?? []} columns={columns} identifiers={map?.key_columns}
      onChange={(attributes) => change({ ...entity, attributes })} />
    <details><summary>Connected relationships ({links.length})</summary>
      <div className="form-stack">
        {links.length ? links.map((rel) => <Button size="small" key={keyOf(rel)} onClick={() => select(edgeId(rel))}>
          {rel.source_class === entity.name ? "Outgoing" : "Incoming"} ? {keyOf(rel)}
        </Button>) : <p className="muted">No connected relationships.</p>}
      </div>
    </details>
    <Button color="error" onClick={remove}>Delete entity</Button>
  </div>;
}

export function reverseRelationship(rel: Relationship): Relationship {
  return {
    ...rel, source_class: rel.target_class, target_class: rel.source_class,
    cardinality: rel.cardinality === "1:N" ? "N:1" : rel.cardinality === "N:1" ? "1:N" : rel.cardinality,
    mapping: rel.mapping && { ...rel.mapping, source_key_columns: rel.mapping.target_key_columns,
      target_key_columns: rel.mapping.source_key_columns },
  };
}

export function RelationshipInspector({ rel, entities, tables, change, remove }: {
  rel: Relationship; entities: Entity[]; tables: Tables;
  change: (rel: Relationship) => boolean; remove: () => void;
}) {
  const semantic = rel as Relationship & Record<string, unknown>;
  const map = rel.mapping;
  const columns = Object.keys(tables[map?.table ?? ""]?.columns ?? {});
  const [conflict, setConflict] = useState(false);
  function update(value: Relationship) { setConflict(!change(value)); }
  return <div className="form-stack">
    <p className="muted break-all">Relationship identifier · {keyOf(rel)}</p>
    {conflict && <Alert severity="error">A relationship with this type and endpoints already exists.</Alert>}
    <Rename label="Relationship type" value={rel.name} pattern={/^[A-Z][A-Z0-9_]{0,62}$/}
      onRename={(name) => change({ ...rel, name })} />
    <TextField size="small" label="Description" value={rel.description ?? ""} multiline
      onChange={(e) => update({ ...rel, description: e.target.value })} />
    <TextField size="small" label="Semantic category" select value={String(semantic.semantic_category ?? "unknown")}
      onChange={(e) => update({ ...rel, semantic_category: e.target.value, ...(e.target.value === "unknown" ? { dependency_direction: "none", propagation: "none" } : {}) } as Relationship)}>
      {["dependency", "association", "containment", "causal", "temporal", "unknown"].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
    </TextField>
    <TextField size="small" label="Dependency direction" select value={String(semantic.dependency_direction ?? "none")}
      onChange={(e) => update({ ...rel, dependency_direction: e.target.value } as Relationship)}>
      {["source_to_target", "target_to_source", "bidirectional", "none"].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
    </TextField>
    <TextField size="small" label="Impact propagation" select value={String(semantic.propagation ?? "none")}
      onChange={(e) => update({ ...rel, propagation: e.target.value } as Relationship)}>
      {["forward", "reverse", "both", "none"].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
    </TextField>
    <TextField size="small" label="Semantic interpretation" value={String(semantic.semantic_interpretation ?? "")} multiline
      onChange={(e) => update({ ...rel, semantic_interpretation: e.target.value } as Relationship)} />
    {(["source_class", "target_class"] as const).map((side) => <TextField key={side} size="small" select
      label={side === "source_class" ? "Source entity" : "Target entity"} value={rel[side]}
      onChange={(e) => update({ ...rel, [side]: e.target.value })}>
      {entities.map(({ name }) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
    </TextField>)}
    <FormControlLabel label="Directed" control={<Checkbox size="small" checked={rel.directed ?? true}
      onChange={(e) => update({ ...rel, directed: e.target.checked })} />} />
    <Button onClick={() => update(reverseRelationship(rel))}>Reverse direction</Button>
    <TextField size="small" label="Declared cardinality" select value={rel.cardinality}
      onChange={(e) => update({ ...rel, cardinality: e.target.value as Relationship["cardinality"] })}>
      {["1:1", "1:N", "N:1", "M:N"].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
    </TextField>
    <TextField size="small" label="Relationship mapping table" select value={map?.table ?? ""}
      onChange={(e) => update({ ...rel, mapping: e.target.value ?
        { kind: map?.kind ?? "foreign_key", table: e.target.value, source_key_columns: [], target_key_columns: [] } : null })}>
      <MenuItem value="">Unmapped</MenuItem>
      {Object.keys(tables).map((table) => <MenuItem key={table} value={table}>{table}</MenuItem>)}
    </TextField>
    {map && <>
      <TextField size="small" label="Mapping kind" select value={map.kind}
        onChange={(e) => update({ ...rel, mapping: { ...map, kind: e.target.value as typeof map.kind } })}>
        <MenuItem value="foreign_key">Foreign key</MenuItem><MenuItem value="join_table">Junction table</MenuItem>
      </TextField>
      <KeyColumns label="Source join columns" values={map.source_key_columns}
        onChange={(source_key_columns) => update({ ...rel, mapping: { ...map, source_key_columns } })} />
      <KeyColumns label="Target join columns" values={map.target_key_columns}
        onChange={(target_key_columns) => update({ ...rel, mapping: { ...map, target_key_columns } })} />
      <p className="muted">Join columns are read from {map.table}.</p>
      <p className="muted">{rel.source_class} identifier · {entities.find((item) => item.name === rel.source_class)?.mapping?.key_columns.join(", ") || "Unmapped"}</p>
      <p className="muted">{rel.target_class} identifier · {entities.find((item) => item.name === rel.target_class)?.mapping?.key_columns.join(", ") || "Unmapped"}</p>
    </>}
    <AttributeEditor items={rel.properties ?? []} columns={columns}
      onChange={(properties) => update({ ...rel, properties, mapping: map && { ...map,
        property_columns: [...new Set(properties.flatMap((item) => item.source_column ? [item.source_column] : []))] } })} />
    <Button color="error" onClick={remove}>Delete relationship</Button>
  </div>;
}
