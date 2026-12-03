import { useEffect, useRef, useState } from "react";
import cytoscape, { type Core, type ElementDefinition, type Position } from "cytoscape";
import { IconButton, Menu, MenuItem, TextField } from "@mui/material";
import { Download, LocateFixed, Maximize, Minimize, Minus, MoreHorizontal, MousePointer2, Hand, Plus, Workflow } from "lucide-react";
import { colorForLabel } from "../../constants/stages.constants";

export const sourceAssetType = "application/x-kg-source-asset";
export type Positions = Record<string, Position>;

export function OntologyCanvas({ elements, selected, center, onSelect, onPositions, onDropAsset, disabled, onConnect, fullScreen, onFullScreen }: {
  elements: ElementDefinition[];
  selected?: string;
  center?: { id: string };
  onSelect: (key?: string) => void;
  onPositions: (positions: Positions) => void;
  onDropAsset: (asset: string, position: Position) => void;
  disabled: boolean;
  onConnect: (source: string, target: string) => void;
  fullScreen: boolean;
  onFullScreen: () => void;
}) {
  const target = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const connection = useRef<{ pointerId: number; source: string }>(null);
  const [line, setLine] = useState<{ from: Position; to: Position }>();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const fitted = useRef(false);
  const cy = useRef<Core>(null);
  const callbacks = useRef({ onSelect, onPositions });
  const [layout, setLayout] = useState("breadthfirst");
  const [pan, setPan] = useState(false);

  useEffect(() => { callbacks.current = { onSelect, onPositions }; }, [onSelect, onPositions]);
  useEffect(() => {
    if (!target.current) return;
    const graph = cytoscape({
      container: target.current, layout: { name: "preset" }, minZoom: 0.18, maxZoom: 3,
      boxSelectionEnabled: true,
      style: [
        { selector: "node", style: {
          shape: "ellipse", width: 56, height: 56, label: "data(title)", color: "#233854",
          "background-color": "data(fill)", "background-opacity": 0.22, "border-color": "data(color)", "border-width": 2, "font-size": 12,
          "text-valign": "bottom", "text-halign": "center", "text-margin-y": 5,
          "text-wrap": "ellipsis", "text-max-width": "140px", "text-background-color": "#f8fafc",
          "text-background-opacity": 0.9, "text-background-padding": "2px",
        } },
        { selector: "edge", style: {
          width: 1.5, "overlay-padding": 10, "line-color": "data(color)", "target-arrow-color": "data(color)", "target-arrow-shape": "triangle",
          "curve-style": "bezier", label: "data(title)", "font-size": 10, color: "#344054",
          "text-background-color": "#fff", "text-background-opacity": 0.95, "text-background-padding": "3px",
        } },
        { selector: 'edge[directed = 0]', style: { "target-arrow-shape": "none" } },
        { selector: ".inspected, :selected", style: {
          "border-color": "#245ba2", "border-width": 4, "line-color": "#245ba2", "target-arrow-color": "#245ba2",
          "underlay-color": "#7aa7dc", "underlay-opacity": 0.24, "underlay-padding": 5,
        } },
      ],
    });
    cy.current = graph;
    fitted.current = false;
    const observer = new ResizeObserver(() => {
      graph.resize();
      if (!fitted.current && graph.nodes().nonempty() && graph.width() > 0 && graph.height() > 0) {
        fitInitial(graph);
        fitted.current = true;
      }
    });
    observer.observe(target.current);
    graph.on("tap", (event) => callbacks.current.onSelect(event.target === graph ? undefined : event.target.id()));
    graph.on("dragfree", "node", () => callbacks.current.onPositions(readPositions(graph)));
    return () => { observer.disconnect(); graph.destroy(); cy.current = null; };
  }, []);
  useEffect(() => {
    const graph = cy.current;
    if (!graph) return;
    const existing = new Set(elements.map(({ data }) => data.id));

    graph.batch(() => {
      graph.elements().filter((item) => !existing.has(item.id())).remove();
      for (const item of elements) {
        const element = graph.getElementById(item.data.id!);
        if (!element.length) graph.add(item);
        else {
          if (element.isEdge() && (element.source().id() !== item.data.source || element.target().id() !== item.data.target))
            element.move({ source: item.data.source, target: item.data.target });
          element.data(item.data);
          if (item.position && element.isNode()) element.position(item.position);
        }
      }
      graph.elements().removeClass("inspected");
      if (selected) graph.getElementById(selected).addClass("inspected");
    });
    if (!fitted.current && elements.length && graph.width() > 0 && graph.height() > 0) {
      fitInitial(graph);
      fitted.current = true;
    }
  }, [elements, selected]);
  useEffect(() => {
    cy.current?.autoungrabify(disabled || pan);
    cy.current?.boxSelectionEnabled(!pan && !disabled);
  }, [disabled, pan]);
  useEffect(() => {
    if (!center || !cy.current) return;
    const item = cy.current.getElementById(center.id);
    if (item.length) cy.current.center(item);
  }, [center]);

  useEffect(() => {
    const graph = cy.current;
    const button = handle.current;
    if (!graph || !button || !selected) return;
    const node = graph.getElementById(selected);
    const update = () => {
      if (node.empty()) return;
      const point = node.renderedPosition();
      button.style.left = `${point.x + node.renderedWidth() / 2 - 4}px`;
      button.style.top = `${point.y - 11}px`;
    };
    update();
    graph.on("viewport resize position", update);
    return () => { graph.off("viewport resize position", update); };
  }, [selected, disabled, pan]);

  function cancelConnection() {
    const active = connection.current;
    connection.current = null;
    setLine(undefined);
    if (active && handle.current?.hasPointerCapture(active.pointerId)) {
      handle.current.releasePointerCapture(active.pointerId);
    }
  }

  function pointerPosition(clientX: number, clientY: number) {
    const rect = target.current!.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function exportPng() {
    const graph = cy.current;
    if (!graph || graph.elements().empty()) return;
    const link = document.createElement("a");
    link.href = graph.png({ full: true, maxWidth: 2400, maxHeight: 2400 });
    link.download = "ontology-diagram.png";
    link.click();
  }

  function arrange() {
    const graph = cy.current;
    if (!graph || graph.nodes().empty()) return;
    graph.layout({ name: layout, animate: false, fit: true, padding: 30 } as cytoscape.LayoutOptions).run();
    onPositions(readPositions(graph));
  }

  return <div className="ontology-canvas-frame">
    <div className="ontology-drawing">
    <div ref={target} className="ontology-diagram" role="region" aria-label="Ontology diagram" tabIndex={0}
      onDragOver={(event) => {
        if (!disabled && event.dataTransfer.types.includes(sourceAssetType)) event.preventDefault();
      }}
      onDrop={(event) => {
        const graph = cy.current;
        const asset = event.dataTransfer.getData(sourceAssetType);
        if (disabled || !graph || !asset) return;
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        const offset = graph.pan();
        onDropAsset(asset, {
          x: (event.clientX - rect.left - offset.x) / graph.zoom(),
          y: (event.clientY - rect.top - offset.y) / graph.zoom(),
        });
      }} />
    {line && !disabled && <div className="ontology-connection-preview" style={{
      left: line.from.x, top: line.from.y,
      width: Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y),
      transform: `rotate(${Math.atan2(line.to.y - line.from.y, line.to.x - line.from.x)}rad)`,
    }} />}
    {!disabled && !pan && selected?.startsWith("entity:") && elements.some(({ data }) => data.id === selected) &&
      <button type="button" ref={handle} className="ontology-connect-handle" aria-label="Drag to connect entities"
        title="Drag to connect entities" onPointerDown={(event) => {
          if (event.button !== 0 || !cy.current) return;
          const source = cy.current.getElementById(selected);
          if (source.empty()) return;
          event.currentTarget.focus();
          event.currentTarget.setPointerCapture(event.pointerId);
          connection.current = { pointerId: event.pointerId, source: selected };
          setLine({ from: source.renderedPosition(), to: pointerPosition(event.clientX, event.clientY) });
        }}
        onPointerMove={(event) => {
          if (connection.current?.pointerId !== event.pointerId) return;
          const to = pointerPosition(event.clientX, event.clientY);
          setLine((current) => current && { ...current, to });
        }}
        onPointerUp={(event) => {
          const active = connection.current;
          if (!active || active.pointerId !== event.pointerId) return;
          const point = pointerPosition(event.clientX, event.clientY);
          const destination = cy.current?.nodes().toArray().find((node) => {
            const center = node.renderedPosition();
            return node.id() !== active.source && Math.hypot(center.x - point.x, center.y - point.y) <= node.renderedWidth() / 2;
          });
          cancelConnection();
          if (destination) onConnect(active.source.slice(7), destination.id().slice(7));
        }}
        onLostPointerCapture={cancelConnection}
        onKeyDown={(event) => {
          if (event.key === "Escape" && connection.current) { event.stopPropagation(); cancelConnection(); }
        }}><Plus size={14} aria-hidden /></button>}
    </div>
    <div className="ontology-toolbar" role="group" aria-label="Graph controls">
      <div className="ontology-toolbar-group">
        <IconButton size="small" aria-label="Zoom in" title="Zoom in" onClick={() => zoom(cy.current, 1.25)}><Plus size={17} /></IconButton>
        <IconButton size="small" aria-label="Zoom out" title="Zoom out" onClick={() => zoom(cy.current, 0.8)}><Minus size={17} /></IconButton>
        <IconButton size="small" aria-label="Fit all elements" title="Fit all elements" onClick={() => cy.current?.fit(undefined, 32)}><LocateFixed size={17} /></IconButton>
        <IconButton size="small" aria-label="Toggle pan mode" title={pan ? "Switch to selection mode" : "Switch to pan mode"}
          aria-pressed={pan} color={pan ? "primary" : "default"} onClick={() => setPan(!pan)}>
          {pan ? <Hand size={17} /> : <MousePointer2 size={17} />}
        </IconButton>
      </div>
      <div className="ontology-toolbar-group">
        <TextField select size="small" value={layout} onChange={(event) => setLayout(event.target.value)}
          slotProps={{ select: { inputProps: { "aria-label": "Graph layout" } } }}
          sx={{ "& .MuiSelect-select": { py: 0.5, fontSize: 12 } }}>
          <MenuItem value="breadthfirst">Hierarchical</MenuItem>
          <MenuItem value="cose">Force-directed</MenuItem>
          <MenuItem value="circle">Circular</MenuItem>
          <MenuItem value="grid">Grid</MenuItem>
        </TextField>
        <IconButton size="small" aria-label="Arrange graph" title="Arrange graph" onClick={arrange} disabled={disabled}><Workflow size={17} /></IconButton>
      </div>
      <div className="ontology-toolbar-group">
        <IconButton size="small" aria-label={fullScreen ? "Exit full screen" : "Full screen"}
          title={fullScreen ? "Exit full screen" : "Full screen"} onClick={onFullScreen}>
          {fullScreen ? <Minimize size={17} /> : <Maximize size={17} />}
        </IconButton>
        <span className="ontology-export"><IconButton size="small" aria-label="Export PNG" title="Export PNG"
          disabled={!elements.length} onClick={exportPng}><Download size={17} /></IconButton></span>
        <span className="ontology-toolbar-more"><IconButton size="small" aria-label="More graph controls" title="More graph controls"
          aria-haspopup="menu" aria-expanded={!!menuAnchor} onClick={(event) => setMenuAnchor(event.currentTarget)}><MoreHorizontal size={17} /></IconButton></span>
        <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}>
          <MenuItem disabled={!elements.length} onClick={() => { exportPng(); setMenuAnchor(null); }}>Export PNG</MenuItem>
        </Menu>
      </div>
    </div>
  </div>;
}

function fitInitial(graph: Core) {
  graph.fit(undefined, 32);
  if (graph.zoom() > 1) {
    graph.zoom(1);
    graph.center();
  }
}

function readPositions(graph: Core): Positions {
  return Object.fromEntries(graph.nodes().map((node) => [node.id().slice(7), { ...node.position() }]));
}

function zoom(graph: Core | null, factor: number) {
  if (graph) graph.zoom({ level: graph.zoom() * factor, renderedPosition: { x: graph.width() / 2, y: graph.height() / 2 } });
}

export function nodeColor(name: string) { return colorForLabel(name); }
