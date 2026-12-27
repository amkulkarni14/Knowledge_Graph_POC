import { useRef, useState } from "react";
import { useEffect } from "react";
import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  Checkbox,
  FormControlLabel,
  TextField,
} from "@mui/material";
import { ChevronDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  useAction,
  useData,
  useWorkspace,
} from "../../shared/hooks/useWorkspace";
import { DataTable, Feedback } from "../../shared/ui/WorkspaceUi";
import { guidedSources, type Connection } from "./guidedSources";

export function SourceAssets({
  candidate,
  active,
  changed,
  composite = false,
}: {
  candidate: Connection;
  active: boolean;
  changed: () => void;
  composite?: boolean;
}) {
  const { id } = useWorkspace();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [deselected, setDeselected] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [namespace, setNamespace] = useState(candidate.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "source");
  const previewed = useRef("");
  const assets = useData(["source-assets", candidate.id, search], async (signal) => {
    const all = [] as Awaited<ReturnType<typeof guidedSources.assets>>["items"];
    let cursor = 0;
    let total = 0;
    do {
      const result = await guidedSources.assets(id, candidate.id, cursor, search, signal);
      all.push(...result.items);
      total = result.total;
      cursor += result.items.length;
      if (!result.items.length) break;
    } while (cursor < total);
    return { items: all, total: all.length };
  });
  const preview = useAction(
    (session) =>
      guidedSources.preview(session, candidate.id, previewed.current),
    { invalidate: false },
  );
  const confirm = useAction((session) =>
    guidedSources.select(session, candidate.id, selected, !composite, namespace),
  );
  const cancel = useAction(
    (session) => guidedSources.cancel(session, candidate.id),
    { invalidate: false },
  );
  const allAssets = assets.data?.items ?? [];
  const page = allAssets.slice(offset, offset + 25);
  useEffect(() => {
    if (!allAssets.length) return;
    setSelected((current) => [...new Set([...current, ...allAssets.map(({ id }) => id).filter((id) => !deselected.includes(id))])].slice(0, 200));
  }, [allAssets, deselected]);
  const busy = preview.isPending || confirm.isPending || cancel.isPending;
  const confirmAndContinue = () => confirm.mutate(undefined, {
    onSuccess: () => {
      changed();
      navigate("/metadata");
    },
  });
  return (
    <Accordion expanded={expanded} onChange={(_, value) => setExpanded(value)} disableGutters>
      <AccordionSummary expandIcon={<ChevronDown size={18} />}>
        <strong>Data discovery and selection</strong>
        <span className="muted ml-2">{selected.length} of {assets.data?.total ?? 0} assets selected</span>
        <Button size="small" variant="contained" sx={{ ml: "auto", mr: 1 }}
          disabled={!selected.length || busy || assets.isFetching}
          onClick={(event) => { event.stopPropagation(); confirmAndContinue(); }}>
          Next
        </Button>
      </AccordionSummary>
      <AccordionDetails>
      <div className="form-stack">
        <TextField
          label="Source namespace"
          value={namespace}
          disabled={busy || !composite}
          onChange={(event) => setNamespace(event.target.value)}
          helperText={composite ? "Unique prefix used in the combined schema" : undefined}
        />
        <TextField
          label="Search assets"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setOffset(0);
          }}
        />
        <Feedback pending={assets.isFetching} error={assets.error} />
        {!!page.length && (
          <FormControlLabel
            label="Select all on this page"
            control={
              <Checkbox
                disabled={busy}
                checked={page.every(({ id }) => selected.includes(id))}
                onChange={(_, checked) => {
                  const ids = page.map(({ id }) => id);
                  setDeselected((current) => checked ? current.filter((id) => !ids.includes(id)) : [...new Set([...current, ...ids])]);
                  setSelected((current) =>
                    checked
                      ? [...new Set([...current, ...ids])].slice(0, 200)
                      : current.filter((id) => !ids.includes(id)),
                  );
                }}
              />
            }
          />
        )}
        {page.map((asset) => (
          <div className="toolbar" key={asset.id}>
            <FormControlLabel
              label={asset.name}
              control={
                <Checkbox
                  checked={selected.includes(asset.id)}
                  disabled={
                    busy ||
                    (selected.length >= 200 && !selected.includes(asset.id))
                  }
                  onChange={(_, checked) => {
                    setDeselected((current) => checked ? current.filter((id) => id !== asset.id) : [...new Set([...current, asset.id])]);
                    setSelected((current) =>
                      checked
                        ? [...current, asset.id]
                        : current.filter((id) => id !== asset.id),
                    );
                  }}
                />
              }
            />
            <span className="muted">
              {asset.kind}
              {asset.size_bytes != null
                ? ` · ${(asset.size_bytes / 1024).toFixed(1)} KB`
                : ""}
            </span>
            <Button
              disabled={busy}
              onClick={() => {
                previewed.current = asset.id;
                preview.mutate();
              }}
            >
              Preview {asset.name}
            </Button>
          </div>
        ))}
        {assets.data?.total === 0 && (
          <p className="muted">No matching assets.</p>
        )}
        <div className="toolbar">
          <Button
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 25))}
          >
            Previous assets
          </Button>
          <Button
            disabled={offset + 25 >= (assets.data?.total ?? 0)}
            onClick={() => setOffset(offset + 25)}
          >
            More assets
          </Button>
          <span className="muted" aria-live="polite">
            {selected.length} selected
          </span>
        </div>
        <Feedback pending={preview.isPending} error={preview.error} />
        {preview.isSuccess && (
          <div>
            <h3>Preview</h3>
            <DataTable
              rows={preview.data.result.columns.map(
                ({ name, pg_type, original_type }) => ({
                  column: name,
                  type: original_type ?? pg_type,
                }),
              )}
            />
            <DataTable rows={preview.data.result.rows} />
          </div>
        )}
        {active && (
          <Alert severity="info">
            Confirming a new selection clears downstream schema, ontology and
            graph results.
          </Alert>
        )}
        <div className="toolbar">
          <Button
            variant="contained"
            disabled={!selected.length || busy}
            onClick={() => confirm.mutate(undefined, { onSuccess: changed })}
          >
            Confirm selection
          </Button>
          <Button
            disabled={busy}
            onClick={() => cancel.mutate(undefined, { onSuccess: changed })}
          >
            Cancel connection
          </Button>
        </div>
        <Feedback
          pending={confirm.isPending || cancel.isPending}
          error={confirm.error ?? cancel.error}
        />
      </div>
      </AccordionDetails>
    </Accordion>
  );
}
