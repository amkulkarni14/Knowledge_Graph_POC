import { Button, Checkbox, FormControlLabel, MenuItem, TextField } from "@mui/material";
import type { Schema } from "../../types/common.types";

export type Attribute = Schema<"ApiAttribute">;
const types: Attribute["data_type"][] = ["string", "integer", "float", "decimal", "boolean", "date", "datetime", "json"];

export function AttributeEditor({ items, columns, identifiers = [], onChange }: {
  items: Attribute[]; columns: string[]; identifiers?: string[]; onChange: (items: Attribute[]) => void;
}) {
  function edit(index: number, patch: Partial<Attribute>) {
    onChange(items.map((item, i) => i === index ? { ...item, ...patch } : item));
  }
  return <details>
    <summary>Properties ({items.length})</summary>
    <div className="form-stack">
    <div className="ontology-property-list max-h-72 overflow-auto">
      {items.map((item, i) => <details key={i} className="border-b border-slate-200 py-2">
        <summary className="cursor-pointer">{item.name || "New property"} · {item.data_type}
          {identifiers.includes(item.source_column ?? "") ? " · Identifier" : ""}
        </summary>
        <div className="form-stack mt-2">
          <TextField size="small" label={`Property ${i + 1} name`} value={item.name}
            onChange={(e) => edit(i, { name: e.target.value })} />
          <TextField size="small" select label="Source column" value={item.source_column ?? ""}
            onChange={(e) => edit(i, { source_column: e.target.value || null })}>
            <MenuItem value="">Unmapped</MenuItem>
            {[...new Set([...columns, ...(item.source_column ? [item.source_column] : [])])].map((column) =>
              <MenuItem key={column} value={column}>{column}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Data type" value={item.data_type}
            onChange={(e) => edit(i, { data_type: e.target.value as Attribute["data_type"] })}>
            {types.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Normalization" value={item.normalize ?? ""}
            onChange={(e) => edit(i, { normalize: (e.target.value || null) as Attribute["normalize"] })}>
            {["", "trim", "lower", "upper", "title"].map((mode) => <MenuItem key={mode} value={mode}>{mode || "None"}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Property description" value={item.description ?? ""}
            onChange={(e) => edit(i, { description: e.target.value })} />
          <FormControlLabel label="Required" control={<Checkbox size="small" checked={!!item.required}
            onChange={(e) => edit(i, { required: e.target.checked })} />} />
          <FormControlLabel label="Sensitive (PII)" control={<Checkbox size="small" checked={!!item.pii}
            onChange={(e) => edit(i, { pii: e.target.checked })} />} />
          <Button color="error" onClick={() => onChange(items.filter((_, index) => index !== i))}>Remove property</Button>
        </div>
      </details>)}
    </div>
    <Button onClick={() => {
      let n = items.length + 1;
      while (items.some((item) => item.name === `property_${n}`)) n++;
      onChange([...items, { name: `property_${n}`, data_type: "string", origin: "manual",
        required: false, pii: false, description: "" }]);
    }}>Add property</Button>
    </div>
  </details>;
}
