import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import AuditLogPage from "../features/audit/AuditLogPage";
import { auditApi } from "../features/audit/auditApi";
import type { AuditEvent } from "../features/audit/auditApi";
import { sessionsApi } from "../api/sessionsApi";

afterEach(() => vi.restoreAllMocks());

it("opens filtered build history without an active workspace and disables opening a deleted workspace", async () => {
  const workspace = "10f96b60-33a7-4720-8bfd-c2b03ae2d98e";
  const run = "6df4e49b-fec1-4c94-9c60-eec45a7ae82f";
  const entry: AuditEvent = {
    event_id: "stage-check", timestamp_utc: "2026-11-26T08:00:00Z", category: "pipeline",
    event_type: "pipeline.stage_completed", severity: "success", status: "success",
    message: "Stage completed.", workspace_id: workspace, workspace_name: "Deleted workspace",
    build_run_id: run, stage_id: 11, stage_name: "Data Extraction", correlation_id: run,
    duration_ms: 42, metadata: { total_rows: 14 },
  };
  const events = vi.spyOn(auditApi, "events").mockResolvedValue({ items: [entry], total: 1, limit: 25, offset: 0 });
  vi.spyOn(auditApi, "detail").mockResolvedValue(entry);
  vi.spyOn(auditApi, "options").mockResolvedValue({ workspaces: [{ id: workspace, exists: false }], projects: [], stages: [] });
  vi.spyOn(auditApi, "summary").mockResolvedValue({ total: 1, successful: 1 });
  vi.spyOn(auditApi, "runs").mockResolvedValue({ items: [], total: 0, limit: 100, offset: 0 });
  vi.spyOn(sessionsApi, "stages").mockResolvedValue([]);
  const user = userEvent.setup();
  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[`/audit-log?category=pipeline&workspace_id=${workspace}&build_run_id=${run}&sort=oldest`]}>
      <AuditLogPage />
    </MemoryRouter>
  </QueryClientProvider>);
  expect(screen.getByRole("heading", { name: "Audit Log" })).toBeVisible();
  const table = await screen.findByRole("table", { name: "Audit events" });
  expect(events).toHaveBeenCalledWith(expect.objectContaining({
    category: "pipeline", workspace_id: workspace, build_run_id: run, sort: "oldest",
  }), expect.any(AbortSignal));
  await user.click(within(table).getByRole("button", { name: "View details" }));
  expect(await screen.findByText("stage-check")).toBeVisible();
  expect(screen.getByRole("button", { name: "Open workspace" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Copy event ID" })).toBeVisible();
}, 20000);
