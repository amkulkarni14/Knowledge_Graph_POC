import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { libraryApi } from "../api/libraryApi";
import { AppShell } from "../app/layout/AppShell";
import DomainsPage from "../features/projects/DomainsPage";
import type { Schema } from "../types/common.types";

afterEach(() => {
  vi.restoreAllMocks();
});

it("opens the create-domain popup from the Domains page header and saves the form", async () => {
  const domain: Schema<"SavedDomain"> = {
    id: "domain-id",
    name: "Customer Insights",
    project: "Sales",
    business_questions: ["Which customers are most valuable?"],
    scope_notes: "",
  };
  vi.spyOn(libraryApi, "domains").mockResolvedValue([]);
  const createDomain = vi.spyOn(libraryApi, "createDomain").mockResolvedValue(domain);
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/domains"]}>
        <AppShell>
          <DomainsPage />
        </AppShell>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Create Domain" }));

  const dialog = await screen.findByRole("dialog", { name: "Create a domain" });
  await user.click(screen.getByRole("button", { name: "Close create domain dialog" }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());

  await user.click(screen.getByRole("button", { name: "Create Domain" }));
  const reopenedDialog = await screen.findByRole("dialog", { name: "Create a domain" });
  await user.type(screen.getByRole("textbox", { name: "Domain name" }), domain.name);
  await user.type(screen.getByRole("textbox", { name: "Project name" }), domain.project);
  await user.type(
    screen.getByRole("textbox", { name: "Business questions — one per line" }),
    domain.business_questions[0],
  );
  await user.click(screen.getByRole("button", { name: "Save domain" }));

  await waitFor(() =>
    expect(createDomain).toHaveBeenCalledWith({
      name: domain.name,
      project: domain.project,
      business_questions: domain.business_questions,
      scope_notes: "",
      columns_in_scope: [],
      tables_in_scope: [],
      sensitive_columns: [],
      users: [],
      later_list: [],
    }),
  );
  await waitFor(() => expect(reopenedDialog).not.toBeInTheDocument());
}, 20000);
