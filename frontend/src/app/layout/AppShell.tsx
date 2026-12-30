import { useWorkflowStages } from "../../shared/hooks/useWorkflowStages";
import { appName } from "../../constants/branding";
import { useEffect, useRef, useId, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Alert } from "@mui/material";
import {
  Network,
  LayoutDashboard,
  Compass,
  Menu,
  Activity,
  RotateCcw,
  ChartNoAxesCombined,
  Shapes,
  BadgeCheck,
  Workflow,
  HardDrive,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  AlertCircle,
  AlertTriangle,
  Circle,
  LoaderCircle,
  LogOut,
} from "lucide-react";
import { useSessionStore, useUiStore, useGraphStore } from "../store";
import { useAuthStore } from "../authStore";
import {
  useSession,
  useData,
  useAction,
} from "../../shared/hooks/useWorkspace";
import { sessionsApi } from "../../api/sessionsApi";
import { authApi } from "../../api/authApi";
import { stageForPath, stageRoutes } from "../../constants/stages.constants";
import { Confirm, DataTable, Feedback } from "../../shared/ui/WorkspaceUi";
import { ApiError } from "../../api/client";
import { stageNavigation } from "../../constants/stageNavigation";
import { StageContinuation } from "./StageContinuation";
import { StageHelp } from "./StageHelp";
import { StageStepper } from "./StageStepper";
import { CreateWorkspaceContext } from "./CreateWorkspaceContext";
import { CreateDomainContext } from "./CreateDomainContext";
import { publishedGraphViews } from "../../constants/publishedGraphViews";
import { buildsApi } from "../../api/workflowApi";
import type { BuildStep } from "../../types/common.types";
import { workspacePath } from "../../features/overview/workspacePresentation";

function titleForRoute(pathname: string) {
  if (pathname === "/") return "Home";
  if (pathname === "/domains") return "Domains";
  if (pathname === "/published-graphs") return "Published Graphs";
  if (pathname === "/audit-log") return "Audit Log";
  if (pathname === "/explorer") return "Graph Explorer";
  if (pathname === "/business-insights") return "Business Insights";
  if (pathname.startsWith("/build")) {
    const stage = Number(pathname.split("/")[2]) || 10;
    return stageNavigation[stage]?.title ?? "Graph Construction";
  }
  const stage = Number(
    Object.keys(stageRoutes).find((number) => stageRoutes[Number(number)] === pathname),
  );
  return stageNavigation[stage]?.title ?? pathname.slice(1).replaceAll("/", " / ");
}

function documentationUrl() {
  try {
    const base = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api/v1";
    return new URL("/docs", new URL(base, window.location.origin)).toString();
  } catch {
    return undefined;
  }
}


type GraphNode = { x: number; y: number; vx: number; vy: number; radius: number; color: string; label: string | null };

function GraphBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frame = 0;
    let nodes: GraphNode[] = [];
    const mouse: { x: number | null; y: number | null; radius: number } = { x: null, y: null, radius: 170 };
    const labels = ['', '', '', '', '', '', '', '', '', '', '', '', '', '', ''];
    const colors = ['#38BDF8', '#818CF8', '#2DD4BF', '#A78BFA'];
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const count = Math.min(55, Math.max(15, Math.floor(canvas.width * canvas.height / 22000)));
      nodes = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * canvas.width, y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.55, vy: (Math.random() - 0.5) * 0.55,
        radius: i % 5 === 0 ? 5.5 : 3, color: colors[i % colors.length],
        label: i % 4 === 0 ? labels[i % labels.length] : null,
      }));
    };
    const move = (e: MouseEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const leave = () => { mouse.x = null; mouse.y = null; };
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      nodes.forEach((n, i) => {
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
        for (let j = i + 1; j < nodes.length; j++) {
          const other = nodes[j];
          const distance = Math.hypot(n.x - other.x, n.y - other.y);
          if (distance < 155) {
            ctx.beginPath(); ctx.strokeStyle = `rgba(99,179,237,${(1 - distance / 155) * 0.28})`;
            ctx.lineWidth = 1; ctx.moveTo(n.x, n.y); ctx.lineTo(other.x, other.y); ctx.stroke();
          }
        }
        if (mouse.x !== null && mouse.y !== null) {
          const distance = Math.hypot(n.x - mouse.x, n.y - mouse.y);
          if (distance < mouse.radius) {
            ctx.beginPath(); ctx.strokeStyle = `rgba(45,212,191,${(1 - distance / mouse.radius) * 0.65})`;
            ctx.lineWidth = 1.3; ctx.moveTo(n.x, n.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
          }
        }
        ctx.beginPath(); ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = n.color; ctx.shadowBlur = 12; ctx.shadowColor = n.color; ctx.fill(); ctx.shadowBlur = 0;
        if (n.label) { ctx.font = '500 11px Inter,system-ui,sans-serif'; ctx.fillStyle = 'rgba(203,213,225,.55)'; ctx.fillText(n.label, n.x + 9, n.y + 4); }
      });
      frame = requestAnimationFrame(draw);
    };
    resize(); draw();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseleave', leave);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); window.removeEventListener('mousemove', move); window.removeEventListener('mouseleave', leave); };
  }, []);
  return <canvas ref={canvasRef} className="kg-canvas" aria-hidden="true" />;
}

const shellParticles = Array.from({ length: 18 }, (_, index) => ({
  left: `${(index * 37 + 11) % 100}%`,
  top: `${(index * 29 + 17) % 100}%`,
  animationDelay: `${-((index * 0.73) % 9)}s`,
  animationDuration: `${7 + (index % 6)}s`,
}));

export function AppShell({ children }: { children: ReactNode }) {
  const { collapsed, activity, collapsedGroups, toggleSidebar, toggleActivity, toggleGroup } = useUiStore();
  const id = useSessionStore((s) => s.id);
  const session = useSession();
  const client = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const graphView = new URLSearchParams(location.search).get("view");
  const workflow = useWorkflowStages();
  const currentStage = stageForPath(location.pathname);
  const overview = location.pathname.endsWith("/overview") && location.pathname.startsWith("/workspaces/");
  const workspacePage = id && (overview ? location.pathname === workspacePath(id) :
    currentStage || location.pathname === "/explorer" || location.pathname === "/business-insights");
  const workspaceName = workspacePage ? session.data?.name : undefined;
  const buildMenuId = useId();
  const [buildMenuOpen, setBuildMenuOpen] = useState(() => {
    try { return window.localStorage.getItem("kg.build-menu-open") === "true"; }
    catch { return false; }
  });
  const [collapsedOnRoute, setCollapsedOnRoute] = useState("");
  const buildGroup = workflow.groups.find((group) => group.numbers.includes(10));
  const childActive = !!currentStage && currentStage !== 10 && !!buildGroup?.numbers.includes(currentStage);
  const showBuildChildren = buildMenuOpen || (childActive && collapsedOnRoute !== location.key);
  const build = useQuery({
    queryKey: ["workspace", id, "build", "status"],
    queryFn: ({ signal }) => buildsApi.status(id!, signal),
    enabled: false,
  });
  const steps = build.dataUpdatedAt > session.dataUpdatedAt
    ? build.data?.steps
    : session.data?.job?.steps as BuildStep[] | undefined;
  function toggleBuildMenu() {
    const next = !showBuildChildren;
    setBuildMenuOpen(next);
    setCollapsedOnRoute(next ? "" : location.key);
    try { window.localStorage.setItem("kg.build-menu-open", String(next)); }
    catch { /* Preference is optional. */ }
  }
  function stageLink(stage: number, nested = false) {
    const item = stageNavigation[stage];
    if (!item) return null;
    const Icon = item.icon;
    const done = session.data?.completed_stages ?? [];
    const outcome = steps?.find((step) => step.stage === stage)?.status;
    const complete = stage === 3 ? done.includes(3) && done.includes(4)
      : outcome ? outcome === "completed" : done.includes(stage);
    const unavailable = !workflow.requires(stage).every((required) => done.includes(required));
    const status = complete ? "Completed" : outcome === "running" ? "In progress"
      : outcome === "failed" ? "Failed" : outcome === "interrupted" ? "Interrupted"
        : outcome === "skipped" ? "Skipped" : unavailable ? "Unavailable" : "Pending";
    return (
      <NavLink to={stageRoutes[stage]} key={stage} className={`nav-link${nested && !collapsed ? " nav-sub-link" : ""}${stage === 10 ? " grow min-w-0" : ""}`}
        title={nested ? `${item.title} · ${status}` : item.title} aria-label={item.title}
        end={stage === 10}>
        <Icon className="nav-icon" size={15} />
        {!collapsed && <>
          <span className="nav-text">{item.title}</span>
          {complete ? <BadgeCheck className="nav-status" size={14} aria-label="Completed" />
            : nested && <span className="ml-auto flex shrink-0" role="img" aria-label={status}>
              {outcome === "running" ? <LoaderCircle size={13} className="animate-spin text-blue-700" />
                : outcome === "failed" ? <AlertCircle size={13} className="text-red-700" />
                  : outcome === "interrupted" ? <AlertTriangle size={13} className="text-amber-700" />
                    : <Circle size={12} className="muted" />}
            </span>}
        </>}
      </NavLink>
    );
  }
  const adviceStage = (currentStage && workflow.enabled(currentStage) ? currentStage : undefined) ??
    (location.pathname === "/explorer" ? graphView === "path" ? 18 : graphView === "metrics" ? 19 : 17 : undefined);
  const [reset, setReset] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [createDomainOpen, setCreateDomainOpen] = useState(false);
  const authUser = useAuthStore((s) => s.user?.username);
  async function signOut() {
    try {
      // Revoke the token server-side first; it is still attached to this request.
      await authApi.logout();
    } catch {
      /* already expired or backend unreachable: sign out locally regardless */
    } finally {
      // App clears the workspace and query cache when the token disappears.
      useAuthStore.getState().logout();
    }
  }
  useEffect(() => {
    if (
      session.error instanceof ApiError &&
      session.error.code === "session_not_found" &&
      id
    ) {
      void client.cancelQueries({ queryKey: ["workspace", id] });
      client.removeQueries({ queryKey: ["workspace", id] });
      useSessionStore
        .getState()
        .setSession(
          null,
          "Your session has expired. Create a new workspace to continue.",
        );
      useGraphStore.getState().reset();
      if (overview) navigate("/", { replace: true });
    }
  }, [session.error, id, client, overview, navigate]);
  const stages = workflow.query;
  const events = useData(
    ["events"],
    (signal) => sessionsApi.events(id!, 0, signal),
    activity && !!workspacePage,
  );
  const health = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => sessionsApi.health(signal),
    staleTime: 15000,
    retry: false,
  });
  const remove = useAction((sid) => sessionsApi.remove(sid), {
    invalidate: false,
  });
  async function close() {
    await remove.mutateAsync();
    void client.invalidateQueries({ queryKey: ["workspaces"] });
    void client.invalidateQueries({ queryKey: ["workspace-dashboard"] });
    await client.cancelQueries({ queryKey: ["workspace", id] });
    client.removeQueries({ queryKey: ["workspace", id] });
    useSessionStore.getState().setSession(null);
    useGraphStore.getState().reset();
    setReset(false);
    void navigate("/", { replace: true });
  }
  const docs = documentationUrl();
  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <GraphBackground />
      {/* <div className="shell-particles" aria-hidden="true">
        {shellParticles.map((particle, index) => (
          <span key={index} style={particle} />
        ))}
      </div> */}
      <aside
        className={`sidebar ${collapsed ? "collapsed" : ""}`}
        aria-label="Main navigation"
      >
        <div className="sidebar-header">
          {!collapsed && <div className="brand" title={appName}>
            <Network size={27} />
            <span className="brand-name">{appName}</span>
          </div>}
          <button type="button" className="icon-button sidebar-toggle"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed} aria-controls="sidebar-navigation" onClick={toggleSidebar}>
            <Menu size={18} aria-hidden="true" />
          </button>
        </div>
        <nav id="sidebar-navigation" className="sidebar-nav">
          {!collapsed && <div className="nav-group">Workspace</div>}
          <NavLink to="/" end className="nav-link" title="Home" aria-label="Home">
            <LayoutDashboard size={16} />
            {!collapsed && <span className="nav-text">Home</span>}
          </NavLink>
          <NavLink to="/domains" className="nav-link" title="Domains" aria-label="Domains">
            <Shapes size={16} />
            {!collapsed && <span className="nav-text">Domains</span>}
          </NavLink>
          {id && <NavLink to={workspacePath(id)} className="nav-link" title="Workspace Overview" aria-label="Workspace Overview">
            <Network size={16} />
            {!collapsed && <span className="nav-text min-w-0">
              <span className="block">Workspace Overview</span>
              {session.data?.name && <small className="muted block truncate">{session.data.name}</small>}
            </span>}
          </NavLink>}
          {id && workflow.groups.map((group) => (
            <div key={group.title}>
              {!collapsed && (
                <button
                  className="nav-group nav-group-toggle"
                  aria-expanded={!collapsedGroups.includes(group.title)}
                  onClick={() => toggleGroup(group.title)}
                >
                  {collapsedGroups.includes(group.title) ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                  {group.title}
                </button>
              )}
              {(!collapsed && collapsedGroups.includes(group.title) ? [] : group.numbers)
                .filter((stage) => stage !== 4)
                .map((stage) => group !== buildGroup ? stageLink(stage) : stage === 10 && (
                  <div key={stage}>
                    <div className="flex min-w-0 items-center">
                      {stageLink(stage)}
                      <button type="button" className="nav-link shrink-0 !px-1"
                        aria-label={`${showBuildChildren ? "Collapse" : "Expand"} Graph Build Manager stages`}
                        aria-expanded={showBuildChildren} aria-controls={buildMenuId} onClick={toggleBuildMenu}>
                        {showBuildChildren ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </button>
                    </div>
                    <div id={buildMenuId} hidden={!showBuildChildren}>
                      {group.numbers.filter((child) => child !== stage).map((child) => stageLink(child, true))}
                    </div>
                  </div>
                ))}
            </div>
          ))}
          {!collapsed && (
            <button
              className="nav-group nav-group-toggle"
              aria-expanded={!collapsedGroups.includes("Graph Intelligence")}
              onClick={() => toggleGroup("Graph Intelligence")}
            >
              {collapsedGroups.includes("Graph Intelligence") ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
              Graph Intelligence
            </button>
          )}
          {(collapsed || !collapsedGroups.includes("Graph Intelligence")) && (
            <>
              {id && <>
                <NavLink to="/explorer" end className={({ isActive }) => `nav-link ${isActive && graphView !== "path" && graphView !== "metrics" ? "active" : ""}`} title="Graph Explorer" aria-label="Graph Explorer">
                  <Compass size={16} />
                  {!collapsed && <span className="nav-text">Graph Explorer</span>}
                </NavLink>
                <NavLink to="/explorer?view=path" className={({ isActive }) => `nav-link nav-sub-link ${isActive && graphView === "path" ? "active" : ""}`} title="Path Analysis" aria-label="Path Analysis">
                  <Workflow size={15} />
                  {!collapsed && <span className="nav-text">Path Analysis</span>}
                </NavLink>
                <NavLink to="/explorer?view=metrics" className={({ isActive }) => `nav-link nav-sub-link ${isActive && graphView === "metrics" ? "active" : ""}`} title="Graph Metrics" aria-label="Graph Metrics">
                  <ChartNoAxesCombined size={15} />
                  {!collapsed && <span className="nav-text">Graph Metrics</span>}
                </NavLink>
              </>}
              <NavLink to="/business-insights" className="nav-link nav-sub-link" title="Business Insights" aria-label="Business Insights">
                <LayoutDashboard size={15} />
                {!collapsed && <span className="nav-text">Business Insights</span>}
              </NavLink>
            </>
          )}
          <NavLink to="/published-graphs" className="nav-link" title="Published Graphs" aria-label="Published Graphs">
            <HardDrive size={16} />
            {!collapsed && <span className="nav-text">Published Graphs</span>}
          </NavLink>
          {publishedGraphViews.map(({ view, label, icon: Icon }) => {
            const inPublishedWorkspace = location.pathname === "/published-graphs";
            const active = inPublishedWorkspace && graphView === view;
            const params = new URLSearchParams(inPublishedWorkspace ? location.search : "");
            params.set("view", view);
            if (view !== "explorer") params.delete("node");
            return (
              <Link key={view} to={{ pathname: "/published-graphs", search: params.toString() }}
                className={`nav-link nav-sub-link${active ? " active" : ""}`}
                title={label} aria-label={label} aria-current={active ? "page" : undefined}>
                <Icon size={15} />
                {!collapsed && <span className="nav-text">{label}</span>}
              </Link>
            );
          })}
          {!collapsed && <div className="nav-group">Monitoring &amp; Audit</div>}
          <NavLink to="/audit-log" className="nav-link" title="Audit Log" aria-label="Audit Log">
            <ClipboardList size={16} />
            {!collapsed && <span className="nav-text">Audit Log</span>}
          </NavLink>
        </nav>
        {stages.error && <Feedback error={stages.error} />}
        <div className="sidebar-footer">
          <div className="connection-row" title={health.isError ? "API disconnected" : health.data ? "API connected" : "Checking API connection"}>
            <span className={`connection-dot ${health.isError ? "disconnected" : health.data ? "connected" : ""}`} />
            {!collapsed && <span className="footer-label">{health.isError ? "API disconnected" : health.data ? "API connected" : "Connecting to API…"}</span>}
          </div>
          {docs && (
            <a className="nav-link" href={docs} target="_blank" rel="noreferrer" title="API documentation" aria-label="API documentation">
              <BookOpen size={15} />
              {!collapsed && <span className="nav-text">API documentation</span>}
            </a>
          )}
        </div>
      </aside>
      <div className={`shell-main ${collapsed ? "wide" : ""}`}>
        <header className="topbar">
          {/* <div className="shell-particles" aria-hidden="true">
            {shellParticles.map((particle, index) => (
              <span key={index} style={particle} />
            ))}
          </div> */}
          <div className="topbar-left">
            <div className="topbar-context" aria-label="Breadcrumb">
              {overview ? <>
                <Link to="/" className="breadcrumb-muted">Home</Link>
                <span aria-hidden="true">/</span>
                <span className="breadcrumb-muted">Workspaces</span>
                <span aria-hidden="true">/</span>
                <strong>{workspaceName ?? "Workspace Overview"}</strong>
              </> : <>
                {workspaceName && id && <>
                  <Link to={workspacePath(id)} className="workspace-badge" title={workspaceName}>{workspaceName}</Link>
                  <span aria-hidden="true">/</span>
                </>}
                <strong>{titleForRoute(location.pathname)}</strong>
              </>}
            </div>
          </div>
          <div className="topbar-right">
            {id && adviceStage && <StageHelp key={`${id}/${adviceStage}`} id={id} stage={adviceStage} />}
            {location.pathname === "/" && <Button className="create-workspace-button" size="small" variant="contained" onClick={() => setCreateWorkspaceOpen(true)}>
              Create Workspace
            </Button>}
            {location.pathname === "/domains" && <Button className="create-workspace-button" size="small" variant="contained" onClick={() => setCreateDomainOpen(true)}>
              Create Domain
            </Button>}
            {docs && <a className="icon-button" href={docs} target="_blank" rel="noreferrer" aria-label="API documentation" title="API documentation"><BookOpen size={16} /></a>}
            <Link className="icon-button" to="/audit-log" aria-label="Recent Activity" title="Recent Activity">
              <ClipboardList size={16} />
            </Link>
            {workspacePage && <button
              className="icon-button"
              aria-label="Toggle activity log"
              onClick={toggleActivity}
            >
              <Activity size={18} />
            </button>}
            {workspacePage && (
              <button
                className="icon-button"
                aria-label="Reset workspace"
                onClick={() => setReset(true)}
              >
                <RotateCcw size={16} />
              </button>
            )}
            <div className="account-controls" role="group" aria-label="Account controls">
              <span className="account-user">{authUser ?? "Account"}</span>
              <button
                className="account-logout"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => void signOut()}
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </header>
        {id && adviceStage && stages.data && (
          <StageStepper
            stages={stages.data}
            completed={session.data?.completed_stages ?? []}
          />
        )}
        <main id="main" className="main-content">
          <CreateWorkspaceContext.Provider value={{ open: createWorkspaceOpen, setOpen: setCreateWorkspaceOpen }}>
          <CreateDomainContext.Provider value={{ open: createDomainOpen, setOpen: setCreateDomainOpen }}>
          {workspacePage && session.error && (
            <Alert
              severity="error"
              action={
                <Button
                  onClick={() => {
                    useSessionStore.getState().setSession(null);
                    client.removeQueries({ queryKey: ["workspace", id] });
                  }}
                >
                  Close workspace
                </Button>
              }
            >
              {session.error.message}
            </Alert>
          )}
          {children}
          {id && session.data && <StageContinuation workspace={session.data} />}
          </CreateDomainContext.Provider>
          </CreateWorkspaceContext.Provider>
        </main>
        {activity && workspacePage && (
          <section className="activity-panel" aria-label="Activity log">
            <div className="panel-heading">
              <h2>Activity log</h2>
              <Button size="small" onClick={() => events.refetch()}>
                Refresh
              </Button>
            </div>
            <Feedback pending={events.isFetching} error={events.error} />
            <DataTable rows={events.data?.items ?? []} />
          </section>
        )}
      </div>
      <Confirm
        open={reset}
        title="Reset this workspace?"
        onClose={() => setReset(false)}
        onConfirm={() => void close()}
        pending={remove.isPending}
      >
        <p>
          This closes the current session and clears the workspace. Deleted
          sessions cannot be restored.
        </p>
        <Feedback error={remove.error} />
      </Confirm>
    </div>
  );
}
