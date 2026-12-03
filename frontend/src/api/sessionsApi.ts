import { get, send, sessionPath } from "./client";
import type { Schema, Stage, Page } from "../types/common.types";
export type WorkspaceDirectoryItem = Schema<"WorkspaceDirectoryItem">;
export type WorkspaceDashboard = Schema<"WorkspaceDashboard">;
export const sessionsApi = {
  dashboard: (signal?: AbortSignal) => get<WorkspaceDashboard>("/workspaces/dashboard", undefined, signal),
  create: (body: Schema<"SessionCreate">) =>
    send<Schema<"SessionView">>("POST", "/sessions", body),
  list: (signal?: AbortSignal) => get<Schema<"SessionView">[]>("/sessions", undefined, signal),
  workspaces: (signal?: AbortSignal) =>
    get<Schema<"SessionView">[]>("/workspaces", undefined, signal),
  reopen: (id: string) =>
    send<Schema<"SessionView">>("POST", "/workspaces/" + encodeURIComponent(id) + "/reopen"),
  deleteWorkspace: (id: string) =>
    send<void>("DELETE", "/workspaces/" + encodeURIComponent(id)),
  read: (id: string, signal?: AbortSignal) =>
    get<Schema<"SessionView">>(sessionPath(id), undefined, signal),
  remove: (id: string) => send<void>("DELETE", sessionPath(id)),
  stages: (signal?: AbortSignal) => get<Stage[]>("/stages", undefined, signal),
  health: (signal?: AbortSignal) =>
    get<Record<string, unknown>>("/health", undefined, signal),
  events: (id: string, offset = 0, signal?: AbortSignal) =>
    get<Page>(sessionPath(id, "/events"), { offset, limit: 100 }, signal),
};
