import { guidedSources } from "../../features/sources/guidedSources";
import { useData } from "../../shared/hooks/useWorkspace";
import { useWorkflowStages } from "../../shared/hooks/useWorkflowStages";
import { Button } from "@mui/material";
import { useIsMutating, useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useUiStore } from "../store";
import { stageNavigation } from "../../constants/stageNavigation";
import { stageForPath, stageRoutes } from "../../constants/stages.constants";
import type { Schema } from "../../types/common.types";
import { buildsApi, graphsApi } from "../../api/workflowApi";
import { ApiError } from "../../api/client";

const active = ["queued", "running", "cancelling", "publishing"];

export function StageContinuation({
  workspace,
}: {
  workspace: Schema<"SessionView">;
}) {
  const { pathname } = useLocation();
  const pending =
    useIsMutating({ mutationKey: ["workspace-mutation", workspace.id] }) > 0;
  const scopeDirty = useUiStore((state) => state.scopeDirty);
  const workflow = useWorkflowStages();
  const stage = stageForPath(pathname);
  const manager = stage === 10;
  const build = useQuery({
    queryKey: ["workspace", workspace.id, "build", "status"],
    queryFn: ({ signal }) => buildsApi.status(workspace.id, signal),
    enabled: false,
  });
  const running = active.includes(String(workspace.job?.status)) || active.includes(build.data?.status ?? "");
  const readiness = useQuery({
    queryKey: ["workspace", workspace.id, "graph-readiness", build.data?.id, build.data?.status,
      workspace.source_version, workspace.completed_stages, workspace.snapshot],
    queryFn: ({ signal }) => graphsApi.readiness(workspace.id, signal),
    enabled: manager && !pending && !running && build.isFetched && !build.error,
    retry: (count, error) => count < 2 && error instanceof ApiError && error.status === 409,
  });
  const sourceCandidate = useData(
    ["source-candidate"],
    (signal) => guidedSources.candidate(workspace.id, signal),
    stage === 2,
  );
  const pendingSelection = stage === 2 && Boolean(sourceCandidate.data);
  if (!stage || !workflow.enabled(stage)) return null;

  const combined = stage === 3 || stage === 4;
  const visibleOrder = workflow.order.filter((item) => item !== 4);
  const index = visibleOrder.indexOf(combined ? 3 : stage);
  const next = visibleOrder[index + 1];
  const previous = visibleOrder[index - 1];
  const complete = workspace.completed_stages.includes(stage)
    && (!combined || [3, 4].every((item) => workspace.completed_stages.includes(item)));
  const missing =
    next &&
    workflow
      .requires(next)
      .find((required) => !workspace.completed_stages.includes(required));
  const unsavedScope = stage === 1 && scopeDirty;
  const disabled = manager ? pending || running || readiness.isFetching || !readiness.data?.source :
    pending ||
    running ||
    unsavedScope ||
    pendingSelection ||
    !complete ||
    Boolean(missing);
  const label = manager ? "Explore Knowledge Graph" : next
    ? `Continue to ${stageNavigation[next].title}`
    : "Explore graph";
  const hint = manager
    ? pending || running ? "Wait for the current build to finish."
      : readiness.data?.source === "snapshot" && !readiness.isFetching ? "Opens the previously verified workspace snapshot."
        : readiness.data?.previous && !readiness.isFetching ? "Opens a previously validated workspace graph."
        : readiness.isError ? "Graph readiness could not be verified."
          : disabled && !readiness.isFetching ? "Build and validate a knowledge graph to explore it." : null
    :
    pending || running
      ? "Wait for the current operation to finish."
      : pendingSelection
        ? "Confirm or cancel the pending source selection to continue."
        : unsavedScope
          ? "Save your scope changes to continue."
          : !complete
            ? `Complete ${stageNavigation[stage].title} to continue.`
            : missing
              ? `Complete ${stageNavigation[missing].title} to continue.`
              : null;

  return (
    <nav
      aria-label="Workflow navigation"
      className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4"
    >
      {(workflow.validationOnly || manager || combined) &&
        previous &&
        (pending || running ? (
          <Button
            className="mr-auto"
            variant="outlined"
            startIcon={<ArrowLeft size={16} />}
            disabled
          >
            Back
          </Button>
        ) : (
          <Button
            className="mr-auto"
            component={Link}
            to={stageRoutes[previous]}
            variant="outlined"
            startIcon={<ArrowLeft size={16} />}
          >
            Back
          </Button>
        ))}
      {hint && <p className="muted">{hint}</p>}
      {disabled ? (
        <Button variant="contained" endIcon={<ArrowRight size={16} />} disabled>
          {label}
        </Button>
      ) : (
        <Button
          component={Link}
          to={manager ? readiness.data?.source === "snapshot" ? "/explorer?recovered=1" : "/explorer"
            : next ? stageRoutes[next] : "/explorer"}
          variant="contained"
          endIcon={<ArrowRight size={16} />}
        >
          {label}
        </Button>
      )}
    </nav>
  );
}
