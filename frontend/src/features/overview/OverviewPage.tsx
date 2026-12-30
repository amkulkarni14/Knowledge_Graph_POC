import { useContext, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, Button, ButtonBase, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, LinearProgress, Menu, MenuItem, TextField, Tooltip
} from "@mui/material";
import { X } from "lucide-react";
import { ArrowRight, Boxes, Database, Folder, MoreVertical, Network } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { sessionsApi, type WorkspaceDirectoryItem } from "../../api/sessionsApi";
import { useGraphStore, useSessionStore } from "../../app/store";
import { CreateWorkspaceContext } from "../../app/layout/CreateWorkspaceContext";
import { useWorkflowStages } from "../../shared/hooks/useWorkflowStages";
import { Feedback, PageHeader, Panel } from "../../shared/ui/WorkspaceUi";
import { activateWorkspace, lastStage, progress, workspaceDate, workspacePath, workspaceStatus } from "./workspacePresentation";

export default function OverviewPage() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const workflow = useWorkflowStages();
  const notice = useSessionStore((state) => state.notice);
  const createWorkspaceDialog = useContext(CreateWorkspaceContext);
  const [localCreateOpen, setLocalCreateOpen] = useState(false);
  const isCreateOpen = createWorkspaceDialog?.open ?? localCreateOpen;
  const setCreateOpen = (open: boolean) => {
    if (createWorkspaceDialog) createWorkspaceDialog.setOpen(open);
    else setLocalCreateOpen(open);
  };
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("updated");
  const [menu, setMenu] = useState<{ anchor: HTMLElement; workspace: WorkspaceDirectoryItem }>();
  const [target, setTarget] = useState<WorkspaceDirectoryItem>();
  const [confirmation, setConfirmation] = useState("");
  const [deleted, setDeleted] = useState("");
  const dashboard = useQuery({ queryKey: ["workspace-dashboard"], queryFn: ({ signal }) => sessionsApi.dashboard(signal), retry: false });
  const create = useMutation({
    mutationFn: () => sessionsApi.create({ name: name.trim() }),
    onSuccess: (workspace) => {
      activateWorkspace(client, workspace);
      void client.invalidateQueries({ queryKey: ["workspace-dashboard"] });
      void client.invalidateQueries({ queryKey: ["audit", "recent"] });
      setCreateOpen(false);
      navigate(workspacePath(workspace.id));
    },
  });
  const deletion = useMutation({
    mutationFn: (id: string) => sessionsApi.deleteWorkspace(id),
    onSuccess: (_, id) => {
      if (id === useSessionStore.getState().id) {
        useSessionStore.getState().setSession(null);
        useGraphStore.getState().reset();
      }
      client.removeQueries({ queryKey: ["workspace", id] });
      client.removeQueries({ queryKey: ["workspace-reopen", id] });
      client.removeQueries({ queryKey: ["saved-ontologies", id] });
      client.setQueryData<typeof dashboard.data>(["workspace-dashboard"], (current) =>
        current && { ...current, workspaces: current.workspaces.filter((item) => item.id !== id) });
      setDeleted(target?.name ?? "Workspace");
      setTarget(undefined);
      void client.invalidateQueries({ queryKey: ["workspace-dashboard"] });
      void client.invalidateQueries({ queryKey: ["workspaces"] });
      void client.invalidateQueries({ queryKey: ["audit", "recent"] });
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!create.isPending && name.trim() && name.trim().length <= 200) create.mutate();
  }
  const directory = dashboard.data?.workspaces ?? [];
  const visible = directory.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()) &&
    (!status || (status === "Source Reconnection Required" ? item.reconnect_required : workspaceStatus(item) === status)))
    .sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) :
      (b.updated_at ?? "").localeCompare(a.updated_at ?? "") || a.name.localeCompare(b.name));
  const metrics = [
    [Folder, "Total Workspaces", dashboard.data?.total_workspaces, "Workspaces available to your account."],
    [Network, "Graphs Built", dashboard.data?.graphs_built, "Workspaces with a validated graph or verified snapshot."],
    [Boxes, "Ontologies Created", dashboard.data?.ontologies_created, "Distinct ontology models across your workspaces."],
    [Database, "Published Graphs", dashboard.data?.published_graphs,
      dashboard.data?.published_graphs === null ? "The published graph registry is unavailable." : "Accessible projects with a published graph."],
  ] as const;
  return <>
    <PageHeader title="Home" description="Create, manage and explore your knowledge graph workspaces." />
    {notice && <Alert severity="info" className="mb-4">{notice}</Alert>}
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-5 dashboard-metrics">
      {metrics.map(([Icon, title, value, hint]) => <Tooltip key={title} title={hint} describeChild>
        <div>
          <Panel title={title} action={<Icon size={16} aria-hidden />}>
            <strong className="text-xl">{value ?? (dashboard.isLoading ? "—" : "Unavailable")}</strong>
          </Panel>
        </div>
      </Tooltip>)}
    </div>
    <div className="flex flex-col gap-5 workspace-overview">
      <Panel title="Your Workspaces">
        <div className="flex flex-wrap items-center gap-4 mb-4">
          <TextField size="small" label="Search workspaces" value={search}
            sx={{ width: { xs: "100%", sm: "30%" }, minWidth: 180 }} onChange={(e) => setSearch(e.target.value)} />
          <TextField size="small" select label="Workspace status" sx={{ width: { xs: "100%", sm: "30%" }, minWidth: 180 }}
            value={status} onChange={(e) => setStatus(e.target.value)}>
            <MenuItem value="">All statuses</MenuItem>
            {["Not Started", "In Progress", "Build Completed", "Graph Available", "Source Reconnection Required", "Interrupted", "Failed"]
              .map((label) => <MenuItem key={label} value={label}>{label}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Sort workspaces" sx={{ width: { xs: "100%", sm: "30%" }, minWidth: 180 }} value={sort}
            onChange={(e) => setSort(e.target.value)}>
            <MenuItem value="updated">Last Updated</MenuItem><MenuItem value="name">Name</MenuItem>
          </TextField>
        </div>
        <Feedback pending={dashboard.isLoading} error={dashboard.error} onRetry={() => void dashboard.refetch()} />
        {deleted && <Alert severity="success" onClose={() => setDeleted("")}>Workspace “{deleted}” deleted.</Alert>}
        {dashboard.isSuccess && !directory.length && <p className="muted">No workspaces yet. Create your first workspace to start building a knowledge graph.</p>}
        {dashboard.isSuccess && !!directory.length && !visible.length && <p className="muted">No workspaces match your filters.</p>}
        <ul className="divide-y divide-slate-200">
          {visible.map((item) => {
            const percent = progress(item, workflow.order, true);
            const state = workspaceStatus(item);
            return <li key={item.id} className="flex items-center">
              <ButtonBase component={Link} to={workspacePath(item.id)} focusRipple
                className="grow min-w-0" sx={{ display: "flex", justifyContent: "space-between", textAlign: "left", px: 1, py: 1.25, gap: 2, borderRadius: 1 }}>
                <div className="grow min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="break-all">{item.name}</strong>
                    <Chip size="small" label={state} variant="outlined"
                      color={state === "Failed" ? "error" : state === "Interrupted" || state === "Source Reconnection Required" ? "warning" : item.graph_source ? "success" : "default"} />
                    {item.graph_source && state !== "Graph Available" && <Chip size="small" label="Graph available" variant="outlined" color="success" />}
                    {item.reconnect_required && state !== "Source Reconnection Required" && <Chip size="small" label="Reconnect source" variant="outlined" color="warning" />}
                  </div>
                  <div className="flex flex-wrap gap-x-4 muted mt-1 text-xs">
                    <span>Last completed: {lastStage(item, workflow.order)}</span><span>Updated: {workspaceDate(item.updated_at)}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <LinearProgress variant="determinate" value={percent} aria-label={item.active ? "Workflow progress" : "Recorded workflow progress"} className="w-24" />
                    <span className="muted text-xs">{percent}%</span>
                  </div>
                </div>
                <ArrowRight size={16} aria-hidden className="shrink-0" />
              </ButtonBase>
              <IconButton aria-label={`Actions for ${item.name}`} onClick={(event) => setMenu({ anchor: event.currentTarget, workspace: item })}>
                <MoreVertical size={18} />
              </IconButton>
            </li>;
          })}
        </ul>
      </Panel>
    </div>
    <Dialog open={isCreateOpen} onClose={() => { if (!create.isPending) setCreateOpen(false); }} fullWidth maxWidth="sm">
      <DialogTitle className="modal-header">Create Workspace
        <IconButton
          aria-label="Close create domain dialog"
          title="Close"
          onClick={() => setCreateOpen(false)}
          disabled={create.isPending}
          sx={{ color: "inherit" }}
          className="modal-close-popup-button"
        >
          <X size={18} />
        </IconButton>

      </DialogTitle>
      <DialogContent>
        <form id="create-workspace-form" onSubmit={submit} className="flex flex-wrap items-start gap-3 pt-2">
          <TextField size="small" label="Workspace name" required value={name} fullWidth
            disabled={create.isPending} slotProps={{ htmlInput: { maxLength: 200 } }}
            onChange={(event) => setName(event.target.value)} />
        </form>
        <Feedback pending={create.isPending} error={create.error} />
      </DialogContent>
      <DialogActions>
        <Button disabled={create.isPending} onClick={() => setCreateOpen(false)} className="modal-cancel-button">
          Cancel
        </Button>
        <Button type="submit" form="create-workspace-form" variant="contained"
          disabled={create.isPending || !name.trim() || name.trim().length > 200} className="modal-submit-button">
          Create Workspace
        </Button>
      </DialogActions>
    </Dialog>
    <Menu anchorEl={menu?.anchor} open={!!menu} onClose={() => setMenu(undefined)}>
      <MenuItem component={Link} to={`/audit-log?workspace_id=${encodeURIComponent(menu?.workspace.id ?? "")}`} onClick={() => setMenu(undefined)}>View Audit Logs</MenuItem>
      <MenuItem onClick={() => {
        if (!menu) return;
        deletion.reset(); setTarget(menu.workspace); setConfirmation(""); setMenu(undefined);
      }} sx={{ color: "error.main" }}>Delete Workspace</MenuItem>
    </Menu>
    <Dialog open={!!target} aria-labelledby="delete-workspace-title" onClose={() => { if (!deletion.isPending) setTarget(undefined); }}>
      <DialogTitle id="delete-workspace-title">Delete Workspace</DialogTitle>
      <DialogContent>
        <p>Deleting “{target?.name}” removes it from the workspace list and clears its recovery checkpoint.
          Local drafts, snapshots, published Neo4j graphs, and audit history are retained.</p>
        <TextField label="Type the exact workspace name" value={confirmation} autoFocus fullWidth margin="normal"
          disabled={deletion.isPending} onChange={(e) => setConfirmation(e.target.value)} />
        <Feedback pending={deletion.isPending} error={deletion.error} />
      </DialogContent>
      <DialogActions>
        <Button disabled={deletion.isPending} onClick={() => setTarget(undefined)}>Cancel</Button>
        <Button color="error" variant="contained" disabled={!target || confirmation !== target.name || deletion.isPending}
          onClick={() => { if (target) deletion.mutate(target.id); }}>Delete Workspace</Button>
      </DialogActions>
    </Dialog>
  </>;
}
