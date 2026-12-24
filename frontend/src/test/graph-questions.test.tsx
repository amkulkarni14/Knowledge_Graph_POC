import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { api, get } from "../api/client";
import GraphQuestions from "../features/query/GraphQuestions";

vi.mock("../api/client", () => ({ api: { post: vi.fn() }, get: vi.fn(), sessionPath: (id: string, path: string) => id + path }));

const renderQuestions = (showGraph = vi.fn()) => {
  render(<QueryClientProvider client={new QueryClient()}><GraphQuestions id="test" selection={{}} scope="test" enabled showGraph={showGraph} /></QueryClientProvider>);
  const details = screen.getByText("Ask Your Knowledge Graph").parentElement!;
  details.setAttribute("open", "");
  fireEvent(details, new Event("toggle"));
  return showGraph;
};

it("submits through AI Copilot and renders the verified response, evidence and trace", async () => {
  const suggestion = "How many Account entities are there?";
  vi.mocked(get).mockImplementation(async (path) => path.endsWith("/provider") ? { provider: "gemini", ready: true, fallback: false, message: null } : [suggestion]);
  vi.mocked(api.post).mockResolvedValue({ data: { data: { answer: "1 matching entity.", conversation_id: "conversation-1", rows: [{ entity: "Account:1" }], total_count: 1, claims: [{ text: "Account:1", status: "verified" }], evidence: [{ source: "graph" }], lineage: [{ step: "graph.query" }], trace: [{ tool_id: "graph.query" }], limitations: [], visualization: { nodes: [{ id: "Account:1" }], edges: [] } } } });
  const showGraph = renderQuestions();
  fireEvent.click(await screen.findByRole("button", { name: suggestion }));
  fireEvent.click(screen.getByRole("button", { name: "Ask Copilot" }));
  expect(await screen.findByText("1 matching entity.")).toBeVisible();
  fireEvent.click(screen.getByRole("tab", { name: "Table View" }));
  expect((await screen.findAllByText(/Account:1/)).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("tab", { name: "Evidence" }));
  expect(await screen.findByText(/"source": "graph"/)).toBeVisible();
  fireEvent.click(screen.getByRole("tab", { name: "Execution Trace" }));
  expect((await screen.findAllByText(/graph\.query/)).length).toBeGreaterThan(0);
  expect(api.post).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ question: suggestion }), expect.anything());
  await waitFor(() => expect(showGraph).toHaveBeenCalledWith(expect.objectContaining({ nodes: expect.any(Array) })));
});

it("shows provider availability and Copilot errors without restoring the legacy Ask Graph UI", async () => {
  vi.mocked(get).mockImplementation(async (path) => path.endsWith("/provider") ? { provider: "ollama", ready: false, fallback: true, message: "Cannot reach Ollama." } : []);
  vi.mocked(api.post).mockRejectedValue(new Error("Copilot unavailable"));
  renderQuestions();
  expect(await screen.findByText(/Provider: ollama/)).toBeVisible();
  fireEvent.change(screen.getByRole("textbox", { name: "Ask AI Copilot" }), { target: { value: "Find accounts" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask Copilot" }));
  await waitFor(() => expect(screen.getByText("Copilot unavailable")).toBeVisible());
  expect(screen.queryByRole("button", { name: "Ask graph" })).not.toBeInTheDocument();
});
