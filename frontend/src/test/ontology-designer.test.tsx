import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { metadataApi, ontologyApi } from "../api/workflowApi";
import OntologyPage from "../features/ontology/OntologyPage";
import type { Schema, Stage } from "../types/common.types";
import { sessionsApi } from "../api/sessionsApi";
import { useSessionStore } from "../app/store";
import type { OntologyCanvas as Canvas } from "../features/ontology/OntologyCanvas";

vi.mock("../features/ontology/OntologyCanvas", () => ({
  nodeColor: () => "#aaa",
  sourceAssetType: "application/x-kg-source-asset",
  OntologyCanvas: ({ onDropAsset, onPositions, onSelect, elements }: React.ComponentProps<typeof Canvas>) =>
    <div role="region" aria-label="Ontology diagram"
      onDrop={(event) => onDropAsset(event.dataTransfer.getData("application/x-kg-source-asset"), { x: 54, y: 68 })}>
      {elements.map(({ data }) => <button key={data.id} onClick={() => onSelect(data.id)}>{data.title}</button>)}
      <button onClick={() => onPositions({ Example: { x: 6, y: 7 } })}>Move example</button>
    </div>,
}));

const state: Schema<"DesignerState"> = {
  revision: "a".repeat(64), positions: {},
  ontology: { ontology_id: "demo", name: "Example model", version: 1, namespace: "com.example",
    status: "draft", created_by: "admin", change_note: "", classes: [], relationships: [] },
};
const table: Schema<"TableInfo"> = {
  name: "public.example", columns: { code: { name: "code", nullable: false, pg_type: "integer", source_header: "" } },
  primary_key: ["code"], foreign_keys: [], unique_constraints: [], asset_kind: "table", relationship_origin: "declared",
};
function mount(initial: Schema<"DesignerState">, saved: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useSessionStore.getState().setSession("visual-test");
  vi.spyOn(sessionsApi, "stages").mockResolvedValue([5, 8].map((no): Stage => ({
    no, icon: "", key: String(no), title: "", part: "", prerequisites: no === 5 ? [3, 4] : [5],
  })));
  vi.spyOn(sessionsApi, "read").mockResolvedValue({ id: "visual-test", name: "Demo",
    source_version: 1, job: null, expires_in_seconds: 300, active: true, reconnect_required: false,
    completed_stages: saved ? [3, 4, 5] : [3, 4] });
  vi.spyOn(ontologyApi, "designer").mockResolvedValue(initial);
  vi.spyOn(ontologyApi, "validation").mockResolvedValue({ ok: true, issues: [] });
  vi.spyOn(metadataApi, "catalog").mockResolvedValue({ tables: { [table.name]: table }, source_name: "", extracted_at: "" });
  render(<QueryClientProvider client={client}><OntologyPage /></QueryClientProvider>);
}
it("suggests a mapped entity on drop and configures a visual relationship", async () => {
  mount(state, false);
  await screen.findByText(table.name);
  const diagram = screen.getByRole("region", { name: "Ontology diagram" });
  fireEvent.drop(diagram, { dataTransfer: { getData: () => table.name } });
  expect(await screen.findByRole("heading", { name: "Entity Inspector" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Identifier columns" })).toHaveValue("code");
  fireEvent.click(screen.getByText("Properties (1)", { selector: "summary" }));
  expect(screen.getByText(/code · integer · Identifier/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Add entity" }));
  fireEvent.click(screen.getByRole("button", { name: "Add relationship" }));
  fireEvent.click(within(diagram).getByRole("button", { name: /Example$/ }));
  expect(await screen.findByRole("heading", { name: "Relationship Inspector" })).toBeVisible();
  expect(screen.getByText(/Relationship identifier · Entity-\[RELATED_TO\]->Example/)).toBeVisible();
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Relationship mapping table" }));
  fireEvent.click(await screen.findByRole("option", { name: table.name }));
  const join = screen.getByRole("textbox", { name: "Source join columns" });
  fireEvent.change(join, { target: { value: "code" } });
  fireEvent.blur(join);
  fireEvent.click(screen.getByText("Properties (0)", { selector: "summary" }));
  fireEvent.click(screen.getByRole("button", { name: "Add property" }));
  expect(screen.getByText("property_1 · string")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Reverse direction" }));
  expect(screen.getByText(/Relationship identifier · Example-\[RELATED_TO\]->Entity/)).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Target join columns" })).toHaveValue("code");
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(screen.getByRole("heading", { name: "Ontology summary" })).toBeVisible();
});

it("saves position changes without saving semantics or invalidating validation", async () => {
  const save = vi.spyOn(ontologyApi, "save");
  const layout = vi.spyOn(ontologyApi, "saveLayout").mockResolvedValue({ positions: { Example: { x: 6, y: 7 } } });
  mount(state, true);
  fireEvent.click(await screen.findByRole("button", { name: "Move example" }));
  expect(screen.getByText("Unsaved changes")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByText("Ontology draft saved.")).toBeVisible();
  expect(layout).toHaveBeenCalledWith("visual-test", { positions: { Example: { x: 6, y: 7 } } });
  expect(save).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});
