import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Button, TextField, Tabs, Tab } from "@mui/material";
import { create } from "zustand";
import { get, sessionPath } from "../../api/client";
import { DataTable, Feedback } from "../../shared/ui/WorkspaceUi";
import type { GraphSelection, Schema } from "../../types/common.types";
import { copilotApi } from "../../api/workflowApi";
import { Bars } from "./InsightsCharts";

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
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const [resultTab, setResultTab] = useState("table");
  const answer: any = undefined;
  const counts = new Map<string, number>();
  const copilot = useMutation({
    mutationFn: (value: string) => copilotApi.ask(id, { question: value, conversation_id: conversationId || undefined,
      ontology_id: selection.ontology_id, snapshot_id: selection.build_id, as_of: asOf || undefined, recorded_as_of: recordedAsOf || undefined }),
    onSuccess: (result, value) => {
      if (typeof result.conversation_id === "string") setConversationId(result.conversation_id);
      useQuestionHistory.getState().remember(scope, { question: value });
      if (result.visualization) { showGraph(result.visualization as Schema<"GraphView">); setResultTab("graph"); }
    },
  });
  const history = useQuestionHistory((state) => state.entries[scope] ?? emptyHistory);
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
                <Tabs value={resultTab} onChange={(_, value) => setResultTab(value)} aria-label="Copilot results">
                  <Tab value="graph" label="Graph View" /><Tab value="table" label="Table View" />
                  <Tab value="evidence" label="Evidence" /><Tab value="trace" label="Execution Trace" />
                </Tabs>
                {resultTab === "graph" && <p className="muted">Verified supporting graph loaded in Explorer below.</p>}
                {resultTab === "table" && <>
                {Array.isArray(copilot.data.rows) && copilot.data.rows.length > 0 && <>
                  <p className="muted">Showing {copilot.data.rows.length} of {String(copilot.data.total_count ?? copilot.data.rows.length)} matching results.</p>
                  <DataTable rows={copilot.data.rows as any[]} />
                </>}
                {Array.isArray(copilot.data.claims) && <DataTable rows={copilot.data.claims as any[]} />}
                </>}
                {resultTab === "evidence" && Array.isArray(copilot.data.evidence) && <pre className="overflow-auto">{JSON.stringify(copilot.data.evidence, null, 2)}</pre>}
                {Array.isArray(copilot.data.lineage) && <details><summary>Lineage</summary><pre className="overflow-auto">{JSON.stringify(copilot.data.lineage, null, 2)}</pre></details>}
                {Array.isArray(copilot.data.conflicts) && copilot.data.conflicts.length > 0 && <details><summary>Conflicts</summary><pre className="overflow-auto">{JSON.stringify(copilot.data.conflicts, null, 2)}</pre></details>}
                {resultTab === "trace" && Array.isArray(copilot.data.trace) && <pre className="overflow-auto">{JSON.stringify(copilot.data.trace, null, 2)}</pre>}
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
          {(suggestions.data ?? []).length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Suggested questions">
              {(suggestions.data ?? []).map((item) => (
                <Button key={item} size="small" onClick={() => setQuestion(item)}>{item}</Button>
              ))}
            </div>
          )}
          <Feedback error={suggestions.error} />
          {false && answer && (
            <div className="form-stack" aria-live="polite">
              <h2>Query insights</h2>
              <p className="muted">Answered by {answer.graphrag?.grounded
                ? "Gemini GraphRAG" : answer.provider === "rules" && answer.plan.operation === "analytics"
                ? "local graph query" : answer.provider === "gemini" ? "Gemini" : answer.provider ?? "groq"}{answer.model ? ` (${answer.model})` : ""}.</p>
              <p className="muted">Retrieved with {answer.retrieval_engine.replaceAll("_", " ")}.</p>
              {answer.notice && <Alert severity="info">{answer.notice}</Alert>}
              {answer.plan.operation === "clarify" ? <Alert severity="info">{answer.explanation}</Alert> : <>
                <p>{answer.explanation}</p>
                {answer.insights?.length > 0 && <ul>{answer.insights.map((insight: string) => <li key={insight}>{insight}</li>)}</ul>}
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
              <Button size="small" disabled={copilot.isPending} onClick={() => {
                setQuestion(item.question);
                copilot.mutate(item.question);
              }}>Rerun {item.question}</Button>
            </li>)}</ul>
          </details>}
        </div>
      )}
    </details>
  );
}
