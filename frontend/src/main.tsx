import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, useBeforeUnload, useBlocker } from "react-router-dom";
import { Providers } from "./app/providers";
import { App } from "./App";
import { useUiStore } from "./app/store";
import { Confirm, ErrorBoundary } from "./shared/ui/WorkspaceUi";
import "./styles/global.css";

function hasUnsavedChanges(pathname: string) {
  const { scopeDirty, ontologyNameDirty } = useUiStore.getState();
  return pathname === "/scope" && scopeDirty || pathname === "/ontology" && ontologyNameDirty;
}

function UnsavedWorkspaceGuard() {
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    currentLocation.pathname !== nextLocation.pathname && hasUnsavedChanges(currentLocation.pathname),
  );
  useBeforeUnload((event) => {
    if (!hasUnsavedChanges(window.location.pathname)) return;
    event.preventDefault();
    event.returnValue = "";
  });
  return <>
    <App />
    {blocker.state === "blocked" && <Confirm open title="Leave without saving?"
      onClose={blocker.reset} onConfirm={blocker.proceed}>
      <p>Leaving this page will discard your unsaved changes.</p>
    </Confirm>}
  </>;
}

const router = createBrowserRouter([{ path: "*", element: <UnsavedWorkspaceGuard /> }]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <Providers>
        <RouterProvider router={router} />
      </Providers>
    </ErrorBoundary>
  </StrictMode>,
);
