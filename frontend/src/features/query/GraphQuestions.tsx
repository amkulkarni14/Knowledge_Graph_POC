import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Button, MenuItem, TextField } from "@mui/material";
import { create } from "zustand";
import { api, get, sessionPath } from "../../api/client";
import { DataTable, Feedback } from "../../shared/ui/WorkspaceUi";
import type { GraphSelection, Schema } from "../../types/common.types";
import { Bars } from "./InsightsCharts";
import { copilotApi } from "../../api/workflowApi";

type Answer = Schema<"GraphAnswer">;
type Mode = NonNullable<Schema<"GraphQuestionRequest">["mode"]>;
type Question = { question: string; previous_question?: string; mode?: Mode };
const emptyHistory: Question[] = [];
const useQuestionHistory = create<{
  entries: Record<string, Question[]>;
  remember: (key: string, entry: Question) => void;
}>((set) => ({
  entries: {},
  remember: (key, entry) => set(({ entries }) => ({
    entries: Object.fromEntries([
      ...Object.entries(entries).filter(([existing]) => existing !== key),
      [key, [entry, ...(entries[key] ?? []).filter((item) => item.question !== entry.question)].slice(0, 8)],
    ].slice(-12)),
  })),
}));

export default function GraphQuestions({ id, selection, scope, enabled, showGraph, asOf, recordedAsOf }: {
  id: string;
  selection: GraphSelection;
  scope: string;
  enabled: boolean;
  showGraph: (graph: Schema<"GraphView">) => void;
  asOf?: string;
  recordedAsOf?: string;
}) {
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<Mode>("auto");
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const copilot = useMutation({
    mutationFn: (value: string) => copilotApi.ask(id, { question: value, conversation_id: conversationId || undefined,
      ontology_id: selection.ontology_id, snapshot_id: selection.build_id, as_of: asOf || undefined, recorded_as_of: recordedAsOf || undefined }),
    onSuccess: (result) => { if (typeof result.conversation_id === "string") setConversationId(result.conversation_id); },
  });
  const history = useQuestionHistory((state) => state.entries[scope] ?? emptyHistory);
  const remember = useQuestionHistory((state) => state.remember);
  const suggestions = useQuery({
    queryKey: ["workspace", id, "graph-question-suggestions", scope],
    queryFn: ({ signal }) => get<string[]>(sessionPath(id, "/graphs/questions/suggestions"), selection, signal),
    enabled: enabled && open,
    staleTime: 60000,
    retry: false,
  });
  const availability = useQuery({
    queryKey: ["workspace", id, "graph-question-provider"],
    queryFn: ({ signal }) => get<{provider: string; ready: boolean; message: string | null; fallback: boolean;
      model?: string; local?: boolean}>(
      sessionPath(id, "/graphs/questions/provider"), undefined, signal,
    ),
    enabled: enabled && open,
    retry: false,
    staleTime: 15000,
  });
  const request = useMutation({
    mutationFn: async (body: Question) => {
      const response = await api.post<{data: Answer}>(
        sessionPath(id, "/graphs/questions"), { ...selection, ...body }, { timeout: 150000 },
      );
      return response.data.data;
    },
    onSuccess: (_result, body) => remember(scope, body),
  });
  const answer = request.data;
  const counts = new Map<string, number>();
  for (const node of answer?.graph.nodes ?? []) {
    const label = String(node.properties.label ?? "Entity");
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return (
    <details className="panel mt-5" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">Ask Your Knowledge Graph</summary>
      {!enabled ? <p className="muted mt-3">Build a graph or select a saved snapshot to ask questions.</p> : (
        <div className="form-stack mt-4">
          <section className="panel p-4" aria-label="AI Copilot">
            <div className="flex items-center justify-between"><h3>AI Copilot</h3><div className="toolbar">
              {conversationId && <Button size="small" onClick={async () => { await copilotApi.reset(id, conversationId); setConversationId(""); copilot.reset(); }}>New chat</Button>}
              {conversationId && <Button size="small" onClick={async () => { const value = await copilotApi.export(id, conversationId); const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "copilot-conversation.json"; link.click(); URL.revokeObjectURL(link.href); }}>Export</Button>}
            </div></div>
            <form className="form-stack mt-3" onSubmit={(event) => { event.preventDefault(); if (question.trim() && !copilot.isPending) copilot.mutate(question.trim()); }}>
              <TextField label="Ask AI Copilot" value={question} onChange={(event) => setQuestion(event.target.value)} multiline minRows={2} />
              <Button type="submit" variant="contained" disabled={!question.trim() || copilot.isPending}>{copilot.isPending ? "Working…" : "Ask Copilot"}</Button>
            </form>
            <Feedback pending={copilot.isPending} error={copilot.error} />
            {copilot.data && (
              <div className="form-stack mt-4" aria-live="polite">
                <p>{String(copilot.data.answer ?? "Insufficient verified evidence.")}</p>
                {Array.isArray(copilot.data.claims) && <DataTable rows={copilot.data.claims as any[]} />}
                {Array.isArray(copilot.data.evidence) && <details><summary>Evidence ({copilot.data.evidence.length})</summary><pre className="overflow-auto">{JSON.stringify(copilot.data.evidence, null, 2)}</pre></details>}
                {Array.isArray(copilot.data.lineage) && <details><summary>Lineage</summary><pre className="overflow-auto">{JSON.stringify(copilot.data.lineage, null, 2)}</pre></details>}
                {Array.isArray(copilot.data.conflicts) && copilot.data.conflicts.length > 0 && <details><summary>Conflicts</summary><pre className="overflow-auto">{JSON.stringify(copilot.data.conflicts, null, 2)}</pre></details>}
                {Array.isArray(copilot.data.trace) && <details><summary>Execution trace</summary><pre className="overflow-auto">{JSON.stringify(copilot.data.trace, null, 2)}</pre></details>}
                {Array.isArray(copilot.data.limitations) && copilot.data.limitations.map((item: unknown) => <Alert severity="warning" key={String(item)}>{String(item)}</Alert>)}
                {Array.isArray(copilot.data.follow_up_suggestions) && <div className="flex flex-wrap gap-2">{copilot.data.follow_up_suggestions.map((item: unknown) => <Button size="small" key={String(item)} onClick={() => setQuestion(String(item))}>{String(item)}</Button>)}</div>}
              </div>
            )}
          </section>
          {availability.data && (
            <p className="muted">
              Provider: {availability.data.provider}.
              {availability.data.model && ` Model: ${availability.data.model}.`}
              {availability.data.message && (" " + availability.data.message)}
              {!availability.data.ready && availability.data.fallback && " A configured fallback is available."}
            </p>
          )}
          <form className="form-stack" onSubmit={(event) => {
            event.preventDefault();
            if (question.trim() && !request.isPending) request.mutate({
              question: question.trim(),
              previous_question: history[0]?.question,
              ...(availability.data?.provider === "enterprise_llm" ? { mode } : {}),
            });
          }}>
            {availability.data?.provider === "enterprise_llm" && (
              <TextField select size="small" label="Model mode" value={mode}
                onChange={(event) => setMode(event.target.value as Mode)}>
                <MenuItem value="auto">Auto</MenuItem>
                <MenuItem value="standard">Standard</MenuItem>
                <MenuItem value="reasoning">Advanced Reasoning</MenuItem>
                {availability.data.local && <MenuItem value="local">Local Ollama</MenuItem>}
              </TextField>
            )}
            <TextField label="Ask a business question" value={question}
              onChange={(event) => setQuestion(event.target.value)} multiline minRows={2}
              slotProps={{ htmlInput: { maxLength: 600 } }} />
            <div><Button type="submit" variant="contained" disabled={!question.trim() || request.isPending}>Ask graph</Button></div>
          </form>
          {(answer?.followups ?? suggestions.data ?? []).length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Suggested questions">
              {(answer?.followups ?? suggestions.data ?? []).map((item) => (
                <Button key={item} size="small" onClick={() => setQuestion(item)}>{item}</Button>
              ))}
            </div>
          )}
          <Feedback pending={request.isPending} error={request.error || suggestions.error} />
          {request.isError && <p className="muted">Manual graph exploration remains available below.</p>}
          {answer && (
            <div className="form-stack" aria-live="polite">
              <h2>Query insights</h2>
              <p className="muted">Answered by {answer.graphrag?.grounded
                ? "Gemini GraphRAG" : answer.provider === "rules" && answer.plan.operation === "analytics"
                ? "local graph query" : answer.provider === "gemini" ? "Gemini" : answer.provider ?? "groq"}{answer.model ? ` (${answer.model})` : ""}.</p>
              <p className="muted">Retrieved with {answer.retrieval_engine.replaceAll("_", " ")}.</p>
              {answer.notice && <Alert severity="info">{answer.notice}</Alert>}
              {answer.plan.operation === "clarify" ? <Alert severity="info">{answer.explanation}</Alert> : <>
                <p>{answer.explanation}</p>
                {answer.insights?.length > 0 && <ul>{answer.insights.map((insight) => <li key={insight}>{insight}</li>)}</ul>}
                <p className="muted">{answer.explanation_source === "ai_evidence_selection" ? "AI-selected verified facts" : "Calculated from graph results"}</p>
                {answer.rows.length ? <>
                  {answer.graph.nodes.length > 0 && <Button size="small" onClick={() => showGraph(answer.graph)}>Show evidence in graph</Button>}
                  {counts.size > 1 && <>
                    <h3>Entity types in displayed evidence</h3>
                    <Bars rows={[...counts].map(([label, records]) => ({ label, records }))} />
                  </>}
                  <DataTable rows={answer.rows} />
                  {!["path", "insights", "analytics"].includes(answer.plan.operation) && answer.count > answer.rows.length &&
                    <p className="muted">Showing the first {answer.rows.length} matches.</p>}
                </> : <Alert severity="info">The query returned no matches.</Alert>}
                <details>
                  <summary>Executed query plan</summary>
                  <pre className="overflow-auto">{JSON.stringify(answer.plan, null, 2)}</pre>
                </details>
              </>}
            </div>
          )}
          {history.length > 0 && <details>
            <summary>Question history</summary>
            <ul>{history.map((item) => <li key={item.question}>
              <Button size="small" disabled={request.isPending} onClick={() => {
                setQuestion(item.question);
                setMode(item.mode ?? "auto");
                request.mutate(item);
              }}>Rerun {item.question}</Button>
            </li>)}</ul>
          </details>}
        </div>
      )}
    </details>
  );
}
