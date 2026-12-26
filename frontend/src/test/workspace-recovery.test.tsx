import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import OverviewPage from "../features/overview/OverviewPage";
import { CreateWorkspaceContext } from "../app/layout/CreateWorkspaceContext";
import WorkspaceOverview from "../features/overview/WorkspaceOverview";
import { sessionsApi } from "../api/sessionsApi";
import { useGraphStore, useSessionStore } from "../app/store";
import { auditApi } from "../features/audit/auditApi";
import { graphsApi, sourcesApi } from "../api/workflowApi";

const workspace = {
  id: "recovery-test", name: "Durable workspace", active: false, reconnect_required: true,
  completed_stages: [], source_version: 1, job: null, expires_in_seconds: 0,
  historical_stages: [1, 2, 8], updated_at: "2026-11-24T00:00:00Z",
  snapshot: { ontology_id: "onto", build_id: "build" },
};
const restored = { ...workspace, active: true, completed_stages: [1, 8] };
const fresh = { ...workspace, id: "fresh", name: "Fresh workspace", active: true,
  reconnect_required: false, historical_stages: [], snapshot: null };
vi.mock("../api/libraryApi", () => ({ useSavedOntologies: () => ({ data: [
  { workspace_id: "recovery-test", ontology_id: "onto", name: "Recovered ontology", versions: [] },
  { workspace_id: "another-workspace", ontology_id: "other", name: "Unrelated ontology", versions: [] },
] }) }));

beforeEach(() => {
  useSessionStore.getState().setSession(null);
  useGraphStore.getState().reset();
  vi.spyOn(sessionsApi, "stages").mockResolvedValue([1, 2, 8].map((no) => ({
    no, key: `${no}`, title: `${no}`, part: "", icon: "", prerequisites: [],
  })));
  vi.spyOn(sessionsApi, "dashboard").mockResolvedValue({ workspaces: [{ ...workspace, graph_source: "snapshot" }],
    total_workspaces: 1, graphs_built: 1, ontologies_created: 1, published_graphs: null });
  vi.spyOn(sessionsApi, "read").mockImplementation(async (id) => id === workspace.id ? restored : fresh);
  vi.spyOn(sessionsApi, "reopen").mockResolvedValue(restored);
  vi.spyOn(sourcesApi, "read").mockResolvedValue({});
  vi.spyOn(graphsApi, "readiness").mockResolvedValue({ source: "snapshot", nodes: 17, edges: 23 });
  vi.spyOn(auditApi, "events").mockResolvedValue({ items: [], total: 0, offset: 0, limit: 6 });
});
afterEach(() => vi.restoreAllMocks());

function show(path = "/") {
  return render(<QueryClientProvider client={new QueryClient()}>
    <CreateWorkspaceTestProvider>
      <MemoryRouter initialEntries={[path]}><Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/workspaces/:workspaceId/overview" element={<><Link to="/">Back to dashboard</Link><WorkspaceOverview /></>} />
        <Route path="/sources" element={<h1>Data Sources page</h1>} />
      </Routes></MemoryRouter>
    </CreateWorkspaceTestProvider>
  </QueryClientProvider>);
}

function CreateWorkspaceTestProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <CreateWorkspaceContext.Provider value={{ open, setOpen }}>
    <button onClick={() => setOpen(true)}>Open create workspace dialog</button>
    {children}
  </CreateWorkspaceContext.Provider>;
}

it("shows the global directory and creates a workspace directly in its overview", async () => {
  vi.spyOn(sessionsApi, "create").mockResolvedValue(fresh);
  show();
  expect(await screen.findByText("Unavailable")).toBeVisible();
  const row = await screen.findByRole("link", { name: /Durable workspace/ });
  expect(row).toBeVisible();
  expect(screen.queryByText("Workflow Stages")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search workspaces"), { target: { value: "no results" } });
  expect(screen.getByText("No workspaces match your filters.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Open create workspace dialog" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Workspace name/ }), { target: { value: fresh.name } });
  fireEvent.click(screen.getByRole("button", { name: "Create Workspace" }));
  expect(await screen.findByRole("heading", { name: fresh.name })).toBeVisible();
  expect(sessionsApi.reopen).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole("link", { name: "Start Workflow" }));
  expect(await screen.findByRole("heading", { name: "Data Sources page" })).toBeVisible();
});

it("switches to the selected workspace with scoped data and verified snapshot access", async () => {
  useSessionStore.getState().setSession(fresh.id);
  useGraphStore.getState().select("other-node");
  show();
  fireEvent.click(await screen.findByRole("link", { name: /Durable workspace/ }));
  expect(await screen.findByRole("heading", { name: restored.name })).toBeVisible();
  const explore = await screen.findByRole("link", { name: "Explore Knowledge Graph" });
  expect(explore).toHaveAttribute("href", "/explorer?recovered=1");
  expect(screen.getByText(/Recovered ontology/)).toBeVisible();
  expect(screen.queryByText(/Unrelated ontology/)).not.toBeInTheDocument();
  expect(useGraphStore.getState().selected).toBeNull();
  expect(sessionsApi.reopen).toHaveBeenCalledExactlyOnceWith(workspace.id);
  fireEvent.click(screen.getByRole("link", { name: "Continue Workflow" }));
  expect(await screen.findByRole("heading", { name: "Data Sources page" })).toBeVisible();
});

it("rehydrates a direct URL with empty in-memory state", async () => {
  show("/workspaces/recovery-test/overview");
  expect(await screen.findByRole("heading", { name: restored.name })).toBeVisible();
  expect(useSessionStore.getState().id).toBe(restored.id);
});
