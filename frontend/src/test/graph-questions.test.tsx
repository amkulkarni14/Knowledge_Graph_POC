import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { api, get } from "../api/client";
import GraphQuestions from "../features/query/GraphQuestions";

vi.mock("../api/client", () => ({
  api: { post: vi.fn() },
  get: vi.fn(),
  sessionPath: (id: string, path: string) => id + path,
}));

it.each([
  ["gemini", true, "gemini", null],
  ["gemini", true, "rules", "Gemini timed out. Using predefined graph questions."],
  ["groq", true, "groq", null],
  ["ollama", true, "ollama", null],
  ["rules", true, "rules", null],
  ["ollama", false, "rules", "Cannot reach Ollama. Using predefined graph questions."],
  ["enterprise_llm", true, "enterprise_llm", null],
] as const)("shows the configured %s provider and the actual %s result", async (provider, ready, actual, notice) => {
  const suggestion = "How many Account entities are there?";
  vi.mocked(get).mockImplementation(async (path) => path.endsWith("/provider")
    ? { provider, ready, fallback: provider === "ollama" || provider === "gemini",
        model: provider === "enterprise_llm" ? "qwen3.8-27b" : undefined,
        message: ready ? null : "Cannot reach Ollama." }
    : [suggestion]);
  vi.mocked(api.post).mockResolvedValue({
    data: { data: { provider: actual, notice, count: 1, plan: { operation: "count_entities" },
      model: actual === "enterprise_llm" ? "qwen3.8-27b" : actual === "gemini" ? "gemini-test" : undefined,
      explanation: "1 matching entity.", explanation_source: "calculated", rows: [{ entity: "Account:1" }],
      graph: { nodes: [{ id: "Account:1", properties: { label: "Account" } }], edges: [] }, followups: [] } },
  });
  render(<QueryClientProvider client={new QueryClient()}>
    <GraphQuestions id="test" selection={{}} scope={provider + ready} enabled showGraph={vi.fn()} />
  </QueryClientProvider>);
  const summary = screen.getByText("Ask Your Knowledge Graph");
  const details = summary.parentElement!;
  details.setAttribute("open", "");
  fireEvent(details, new Event("toggle"));
  expect(await screen.findByText(new RegExp("Provider: " + provider))).toBeVisible();
  fireEvent.click(await screen.findByRole("button", { name: suggestion }));
  fireEvent.click(screen.getByRole("button", { name: "Ask graph" }));
  if (provider === "enterprise_llm") {
    expect(screen.getByRole("combobox", { name: "Model mode" })).toBeVisible();
    expect(await screen.findByText("Answered by enterprise_llm (qwen3.8-27b).")).toBeVisible();
    expect(api.post).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ mode: "auto" }), expect.anything());
  } else if (actual === "gemini") {
    expect(await screen.findByText("Answered by Gemini (gemini-test).")).toBeVisible();
  } else {
    expect(await screen.findByText("Answered by " + actual + ".")).toBeVisible();
    expect(screen.queryByText(/Answered by Gemini/)).not.toBeInTheDocument();
  }
  if (notice) expect(screen.getByText(notice)).toBeVisible();
});
