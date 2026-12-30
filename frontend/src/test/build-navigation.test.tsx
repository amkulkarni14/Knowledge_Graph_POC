import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { buildsApi, graphsApi } from "../api/workflowApi";
import { AppShell } from "../app/layout/AppShell";
import { StageContinuation } from "../app/layout/StageContinuation";
import { useSessionStore, useUiStore } from "../app/store";
import type { Schema } from "../types/common.types";

const workspace = vi.hoisted(() => ({
  id: "example", name: "Example", active: true, completed_stages: [10, 11, 14, 15],
  reconnect_required: false, source_version: 1, expires_in_seconds: 3600, job: null,
})) satisfies Schema<"SessionView">;
vi.mock("../shared/hooks/useWorkflowStages", () => ({
  useWorkflowStages: () => ({
    order: [8, 10, 11, 12, 13, 14, 15, 16],
    groups: [{ title: "Graph Construction", numbers: [10, 11, 12, 13, 14, 15, 16] }],
    requires: () => [], enabled: () => true, validationOnly: true, query: {},
  }),
}));
vi.mock("../shared/hooks/useWorkspace", async (original) => ({
  ...await original<typeof import("../shared/hooks/useWorkspace")>(),
  useSession: () => ({ data: workspace }),
  useData: () => ({}),
}));
afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage?.removeItem("kg.build-menu-open");
  useUiStore.setState({ collapsed: false });
  useSessionStore.getState().setSession(null);
});

function Wrapper({ children, path, fetched = false }: { children: React.ReactNode; path: string; fetched?: boolean }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (fetched) client.setQueryData(["workspace", workspace.id, "build", "status"], null);
  return <QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}>{children}</MemoryRouter></QueryClientProvider>;
}

it("links the manager footer directly to a server-verified snapshot", async () => {
  vi.spyOn(graphsApi, "readiness").mockResolvedValue({ source: "snapshot" });
  render(<Wrapper path="/build/10" fetched><StageContinuation workspace={workspace} /></Wrapper>);
  expect(screen.getByRole("button", { name: "Explore Knowledge Graph" })).toBeDisabled();
  expect(await screen.findByRole("link", { name: "Explore Knowledge Graph" })).toHaveAttribute("href", "/explorer?recovered=1");
  expect(screen.getByText(/previously verified workspace snapshot/)).toBeVisible();
  expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/validation");
  expect(screen.queryByText(/Continue to Data Extraction/)).toBeNull();
});

it("toggles the sidebar hierarchy without navigating or running a stage", async () => {
  const run = vi.spyOn(buildsApi, "run");
  useSessionStore.getState().setSession(workspace.id);
  const user = userEvent.setup();
  function Path() { return <output>{useLocation().pathname}</output>; }
  render(<Wrapper path="/build/10"><AppShell><Path /></AppShell></Wrapper>);
  const sidebar = within(screen.getByRole("complementary", { name: "Main navigation" }));
  const expand = sidebar.getByRole("button", { name: "Expand Graph Build Manager stages" });
  expect(sidebar.queryByRole("link", { name: "Data Extraction" })).toBeNull();
  await user.click(expand);
  expect(screen.getByText("/build/10")).toBeVisible();
  const extraction = sidebar.getByRole("link", { name: "Data Extraction" });
  expect(within(extraction).getByLabelText("Completed")).toBeInTheDocument();
  expect(sidebar.getByRole("link", { name: "Storage & Snapshots" })).toHaveAttribute("href", "/storage");
  await user.click(extraction);
  expect(extraction).toHaveAttribute("aria-current", "page");
  expect(screen.getByText("/build/11")).toBeVisible();
  expect(run).not.toHaveBeenCalled();
}, 20000);

it("automatically expands a directly opened child stage", () => {
  useSessionStore.getState().setSession(workspace.id);
  render(<Wrapper path="/storage"><AppShell>Stage contents</AppShell></Wrapper>);
  const sidebar = within(screen.getByRole("complementary", { name: "Main navigation" }));
  expect(sidebar.getByRole("button", { name: "Collapse Graph Build Manager stages" })).toHaveAttribute("aria-expanded", "true");
  expect(sidebar.getByRole("link", { name: "Storage & Snapshots" })).toHaveAttribute("aria-current", "page");
});

it("places Audit Log after Published Graphs without an active workspace", () => {
  useSessionStore.getState().setSession(null);
  render(<Wrapper path="/audit-log"><AppShell>Audit contents</AppShell></Wrapper>);
  const sidebar = within(screen.getByRole("complementary", { name: "Main navigation" }));
  const links = sidebar.getAllByRole("link");
  const published = sidebar.getByRole("link", { name: "Graph Schema" });
  const auditLog = sidebar.getByRole("link", { name: "Audit Log" });
  expect(links.indexOf(auditLog)).toBe(links.indexOf(published) + 1);
  expect(auditLog).toHaveAttribute("aria-current", "page");
});

it("opens Recent Activity from the header icon", async () => {
  useSessionStore.getState().setSession(null);
  const user = userEvent.setup();
  function Path() { return <output>{useLocation().pathname}</output>; }
  render(<Wrapper path="/"><AppShell><Path /></AppShell></Wrapper>);

  const recentActivity = screen.getByRole("link", { name: "Recent Activity" });
  expect(recentActivity).toHaveAttribute("href", "/audit-log");
  await user.click(recentActivity);
  expect(screen.getByText("/audit-log")).toBeVisible();
});

it("keeps the header toggle and nested routes accessible in compact mode", async () => {
  useSessionStore.getState().setSession(workspace.id);
  const user = userEvent.setup();
  render(<Wrapper path="/storage"><AppShell>Stage contents</AppShell></Wrapper>);
  const sidebar = within(screen.getByRole("complementary", { name: "Main navigation" }));
  const toggle = sidebar.getByRole("button", { name: "Collapse sidebar" });
  toggle.focus();
  await user.keyboard("{Enter}");
  expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toHaveFocus();
  expect(sidebar.getByRole("link", { name: "Storage & Snapshots" })).toHaveAttribute("title", expect.stringContaining("Storage & Snapshots"));
  expect(sidebar.queryByText("Monitoring & Audit")).toBeNull();
  expect(screen.queryByRole("button", { name: "Toggle navigation" })).toBeNull();
  await user.keyboard(" ");
  expect(sidebar.getByText("Monitoring & Audit")).toBeVisible();
  expect(sidebar.getByRole("link", { name: "Storage & Snapshots" })).toHaveAttribute("aria-current", "page");
});
