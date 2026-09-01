import { AlertCircle, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AddDeviceModal } from "./components/AddDeviceModal";
import { Canvas } from "./components/Canvas";
import { SettingsModal } from "./components/SettingsModal";
import { Sidebar } from "./components/Sidebar";
import { TerminalWindow } from "./components/TerminalWindow";
import { Toolbar } from "./components/Toolbar";
import {
  addNodeToProject,
  cloneProject,
  createProject,
  deleteNodeFromProject,
  deleteProject,
  fetchProject,
  fetchProjects,
  fetchTemplates,
  importProjectTopology,
  importTemplateZip,
  recreateNodeDisk,
  resetNodePower,
  shutdownNodePower,
  startNodePower,
  startProjectSimulation,
  stopNodePower,
  stopProjectSimulation,
  updateProject,
  WSClient,
} from "./services/api";

export function App() {
  const [templates, setTemplates] = useState([]);
  const [project, setProject] = useState({
    id: "default",
    name: "Sample Network Lab",
    nodes: [],
    wires: [],
  });
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedZone, setSelectedZone] = useState(null);
  const [activeTerminalNodes, setActiveTerminalNodes] = useState([]);
  const [focusedTerminalNodeId, setFocusedTerminalNodeId] = useState(null);
  const [terminalOrder, setTerminalOrder] = useState([]);
  const [activeTool, setActiveTool] = useState("select");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const isRunning =
    project.simulationStatus === "running" ||
    (project.nodes || []).some((n) => n.status === "running" || n.power === "on");
  const [errorMessage, setErrorMessage] = useState(null);

  const showError = useCallback((msg) => {
    const text = typeof msg === "string" ? msg : msg?.message || "An unexpected error occurred.";
    setErrorMessage(text);
    setTimeout(() => {
      setErrorMessage((curr) => (curr === text ? null : curr));
    }, 6000);
  }, []);
  const [config, setConfig] = useState(() => {
    try {
      const saved = localStorage.getItem("netlabctl_config");
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error("Failed to load netlabctl_config", e);
    }
    return { showDebugHud: true };
  });

  const handleUpdateConfig = useCallback((newConfig) => {
    setConfig(newConfig);
    try {
      localStorage.setItem("netlabctl_config", JSON.stringify(newConfig));
    } catch (e) {
      console.error("Failed to save netlabctl_config", e);
    }
  }, []);

  const handleFocusTerminal = useCallback((nodeId) => {
    setFocusedTerminalNodeId(nodeId);
    setTerminalOrder((prev) => [...prev.filter((id) => id !== nodeId), nodeId]);
  }, []);

  const handleOpenTerminal = useCallback(
    (node) => {
      setActiveTerminalNodes((prev) => {
        if (prev.some((n) => n.id === node.id)) {
          return prev;
        }
        return [...prev, node];
      });
      handleFocusTerminal(node.id);
    },
    [handleFocusTerminal],
  );
  const [isAddDeviceOpen, setIsAddDeviceOpen] = useState(false);

  // Stable ref for project state — allows useCallback handlers to always
  // read the latest project without needing project in their dependency arrays.
  const projectRef = useRef(project);
  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  // Keep selectedNode synchronized with the latest node object in project.nodes
  useEffect(() => {
    if (selectedNode) {
      const latestNode = project.nodes?.find((n) => n.id === selectedNode.id);
      if (latestNode && latestNode !== selectedNode) {
        setSelectedNode(latestNode);
      }
    }
  }, [project.nodes, selectedNode]);

  // Keep selectedZone synchronized with the latest zone object in project.zones
  useEffect(() => {
    if (selectedZone) {
      const latestZone = project.zones?.find((z) => z.id === selectedZone.id);
      if (latestZone && latestZone !== selectedZone) {
        setSelectedZone(latestZone);
      }
    }
  }, [project.zones, selectedZone]);

  // Keep activeTerminalNodes synchronized with the latest node objects in project.nodes
  useEffect(() => {
    if (activeTerminalNodes.length > 0 && project.nodes) {
      const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
      setActiveTerminalNodes((prev) => {
        let changed = false;
        const updated = prev.map((oldNode) => {
          const freshNode = nodeMap.get(oldNode.id);
          if (freshNode && freshNode !== oldNode) {
            changed = true;
            return freshNode;
          }
          return oldNode;
        });
        return changed ? updated : prev;
      });
    }
  }, [project.nodes, activeTerminalNodes.length]);

  // History State Stack for Undo / Redo
  const historyRef = useRef([]);
  const historyIndexRef = useRef(-1);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const wsClientRef = useRef(null);

  const currentViewportRef = useRef({
    viewLeft: 0,
    viewTop: 0,
    viewWidth: 1200,
    viewHeight: 800,
    zoom: 1,
  });

  const [jumpToNodeTarget, setJumpToNodeTarget] = useState(null);

  const handleJumpToNode = useCallback((nodeId) => {
    console.log("[NETLAB-APP-DEBUG] Jump to node requested:", nodeId);
    setJumpToNodeTarget({ id: nodeId, timestamp: Date.now() });
  }, []);

  const handleViewportChange = useCallback((vp) => {
    currentViewportRef.current = vp;
  }, []);

  const updateHistoryButtons = useCallback(() => {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }, []);

  const pushStateToHistory = useCallback(
    (newProject) => {
      const clone = JSON.parse(JSON.stringify(newProject));
      const nextHistory = historyRef.current.slice(0, historyIndexRef.current + 1);
      nextHistory.push(clone);
      historyRef.current = nextHistory;
      historyIndexRef.current = nextHistory.length - 1;
      updateHistoryButtons();
    },
    [updateHistoryButtons],
  );

  const commitProjectUpdate = useCallback(
    async (updatedProject, saveToHistory = true) => {
      console.log("[NETLAB-APP-DEBUG] Committing project update:", updatedProject);
      setProject(updatedProject);
      if (saveToHistory) {
        pushStateToHistory(updatedProject);
      }
      try {
        await updateProject(updatedProject.id, updatedProject);
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to sync project update to server:", err);
      }
    },
    [pushStateToHistory],
  );

  const handleUndo = useCallback(() => {
    if (historyIndexRef.current > 0) {
      historyIndexRef.current -= 1;
      const prevProject = JSON.parse(JSON.stringify(historyRef.current[historyIndexRef.current]));
      console.log("[NETLAB-APP-DEBUG] Performing UNDO to state index:", historyIndexRef.current);
      commitProjectUpdate(prevProject, false);
      updateHistoryButtons();
    }
  }, [commitProjectUpdate, updateHistoryButtons]);

  const handleRedo = useCallback(() => {
    if (historyIndexRef.current < historyRef.current.length - 1) {
      historyIndexRef.current += 1;
      const nextProject = JSON.parse(JSON.stringify(historyRef.current[historyIndexRef.current]));
      console.log("[NETLAB-APP-DEBUG] Performing REDO to state index:", historyIndexRef.current);
      commitProjectUpdate(nextProject, false);
      updateHistoryButtons();
    }
  }, [commitProjectUpdate, updateHistoryButtons]);

  // Global Keyboard listener for Undo (Ctrl+Z) and Redo (Ctrl+Y / Ctrl+Shift+Z)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName.toLowerCase();
      if (tag === "input" || tag === "textarea" || document.activeElement?.isContentEditable) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        handleRedo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleUndo, handleRedo]);

  const [wireStats, setWireStats] = useState([]);
  const [projects, setProjects] = useState([]);

  const loadProjectsList = useCallback(async () => {
    try {
      const list = await fetchProjects();
      setProjects(list || []);
    } catch (err) {
      console.error("[NETLAB-APP-DEBUG] Failed to load projects list:", err);
    }
  }, []);

  const handleSwitchProject = useCallback(
    async (projectId) => {
      try {
        setSelectedNode(null);
        const top = await fetchProject(projectId);
        setProject(top);
        historyRef.current = [JSON.parse(JSON.stringify(top))];
        historyIndexRef.current = 0;
        updateHistoryButtons();

        if (wsClientRef.current) {
          wsClientRef.current.subscribeProject(projectId);
        }
        await loadProjectsList();
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to switch project:", err);
      }
    },
    [updateHistoryButtons, loadProjectsList],
  );

  const handleCreateProject = useCallback(async () => {
    const name = window.prompt("Enter new lab name:", "New Network Lab");
    if (!name) return;
    try {
      const newId = `proj-${Date.now()}`;
      const newTop = {
        id: newId,
        name,
        nodes: [],
        wires: [],
      };
      await createProject(newTop);
      await handleSwitchProject(newId);
    } catch (err) {
      console.error("[NETLAB-APP-DEBUG] Failed to create project:", err);
      alert("Failed to create new project.");
    }
  }, [handleSwitchProject]);

  const handleCloneProject = useCallback(async () => {
    const current = projectRef.current;
    const name = window.prompt("Enter name for cloned lab:", `${current.name} (Copy)`);
    if (!name) return;
    try {
      const cloned = await cloneProject(current.id, name);
      await handleSwitchProject(cloned.id);
    } catch (err) {
      console.error("[NETLAB-APP-DEBUG] Failed to clone project:", err);
      alert("Failed to clone project.");
    }
  }, [handleSwitchProject]);

  const handleDeleteProject = useCallback(async () => {
    const current = projectRef.current;
    if (projects.length <= 1) {
      alert("Cannot delete the only remaining lab project.");
      return;
    }
    if (!window.confirm(`Are you sure you want to delete lab "${current.name}"?`)) {
      return;
    }
    try {
      await deleteProject(current.id);
      const remaining = projects.filter((p) => p.id !== current.id);
      const nextId = remaining.length > 0 ? remaining[0].id : "default";
      await handleSwitchProject(nextId);
    } catch (err) {
      console.error("[NETLAB-APP-DEBUG] Failed to delete project:", err);
      alert("Failed to delete project.");
    }
  }, [projects, handleSwitchProject]);

  const handleRenameProject = useCallback(async () => {
    const current = projectRef.current;
    const newName = window.prompt("Rename Lab Project:", current.name || "");
    if (!newName || newName.trim() === "" || newName === current.name) return;
    const updated = { ...current, name: newName.trim() };
    await commitProjectUpdate(updated);
    await loadProjectsList();
  }, [commitProjectUpdate, loadProjectsList]);

  const handleExportProject = useCallback(() => {
    const current = projectRef.current;
    const dataStr = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(current, null, 2))}`;
    const downloadAnchor = document.createElement("a");
    const safeName = (current.name || "topology").toLowerCase().replace(/[^a-z0-9_-]/gi, "_");
    const filename = `${safeName}_topology.json`;
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", filename);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }, []);

  const handleImportProject = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        const imported = await importProjectTopology(json);
        await handleSwitchProject(imported.id);
        await loadProjectsList();
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to import project topology:", err);
        showError(`Failed to import topology: ${err.message || "Invalid JSON file"}`);
      }
    };
    input.click();
  }, [handleSwitchProject, loadProjectsList, showError]);

  useEffect(() => {
    fetchTemplates()
      .then((tmplList) => {
        console.log("[NETLAB-APP-DEBUG] Loaded templates:", tmplList);
        setTemplates(tmplList);
      })
      .catch((err) => console.error("[NETLAB-APP-DEBUG] Failed to load templates:", err));

    loadProjectsList();

    const updateProjectState = (top) => {
      setProject(top);
    };

    fetchProject("default")
      .then((top) => {
        console.log("[NETLAB-APP-DEBUG] Loaded project topology:", top);
        updateProjectState(top);
        historyRef.current = [JSON.parse(JSON.stringify(top))];
        historyIndexRef.current = 0;
        setCanUndo(false);
        setCanRedo(false);
      })
      .catch(() => {
        const initTop = {
          id: "default",
          name: "Sample Network Lab",
          nodes: [],
          wires: [],
        };
        updateProject("default", initTop).then((top) => {
          updateProjectState(top);
          historyRef.current = [JSON.parse(JSON.stringify(top))];
          historyIndexRef.current = 0;
          setCanUndo(false);
          setCanRedo(false);
          loadProjectsList();
        });
      });

    const ws = new WSClient((msg) => {
      if (msg.type === "project_state") {
        console.log("[NETLAB-APP-DEBUG] Received WS project_state:", msg.data);
        updateProjectState(msg.data);
      } else if (msg.type === "wire_stats") {
        if (msg.data?.stats && Array.isArray(msg.data.stats)) {
          setWireStats(msg.data.stats);
        }
      } else if (msg.type === "error") {
        console.error("[NETLAB-APP-DEBUG] Received WS error message:", msg.data);
        const text =
          msg.data?.message || (typeof msg.data === "string" ? msg.data : "Server execution error");
        showError(text);
      }
    });
    ws.connect();
    ws.subscribeProject("default");
    wsClientRef.current = ws;

    return () => ws.disconnect();
  }, [loadProjectsList, showError]);

  const handleStartLab = useCallback(async () => {
    try {
      await startProjectSimulation(projectRef.current.id);
    } catch (err) {
      console.error("[NETLAB-APP-DEBUG] Failed to start simulation via REST:", err);
      showError(err.message || "Failed to start simulation.");
    }
    wsClientRef.current?.startSimulation(projectRef.current.id);
  }, [showError]);

  const handleStopLab = useCallback(
    async (force = false) => {
      const isStopping = projectRef.current?.simulationStatus === "stopping";
      const shouldForce = force || isStopping;
      try {
        await stopProjectSimulation(projectRef.current.id, shouldForce);
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to stop simulation via REST:", err);
        showError(err.message || "Failed to stop simulation.");
      }
      wsClientRef.current?.stopSimulation(projectRef.current.id, shouldForce);
    },
    [showError],
  );

  const handleStartNode = useCallback(
    async (nodeId) => {
      const proj = projectRef.current;
      try {
        await startNodePower(proj.id, nodeId);
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to start node power via REST:", err);
        showError(err.message || `Failed to start node ${nodeId}.`);
      }
      wsClientRef.current?.startNode(proj.id, nodeId);
    },
    [showError],
  );

  const handleShutdownNode = useCallback(
    async (nodeId) => {
      const proj = projectRef.current;
      try {
        await shutdownNodePower(proj.id, nodeId);
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to shutdown node via REST:", err);
        showError(err.message || `Failed to shutdown node ${nodeId}.`);
      }
      wsClientRef.current?.shutdownNode(proj.id, nodeId);
    },
    [showError],
  );

  const handleResetNode = useCallback(
    async (nodeId) => {
      const proj = projectRef.current;
      try {
        await resetNodePower(proj.id, nodeId);
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to reset node via REST:", err);
        showError(err.message || `Failed to reset node ${nodeId}.`);
      }
      wsClientRef.current?.resetNode(proj.id, nodeId);
    },
    [showError],
  );

  const handleStopNode = useCallback(
    async (nodeId) => {
      const proj = projectRef.current;
      try {
        await stopNodePower(proj.id, nodeId);
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to force stop node via REST:", err);
        showError(err.message || `Failed to stop node ${nodeId}.`);
      }
      wsClientRef.current?.stopNode(proj.id, nodeId);
    },
    [showError],
  );

  const handleRecreateNodeDisk = useCallback(
    async (nodeId) => {
      const proj = projectRef.current;
      if (
        !confirm(
          "Are you sure you want to recreate the machine disk? All saved changes on this instance will be lost.",
        )
      ) {
        return;
      }
      try {
        await recreateNodeDisk(proj.id, nodeId);
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to recreate node disk via REST:", err);
        showError(err.message || `Failed to recreate disk for node ${nodeId}.`);
      }
      wsClientRef.current?.recreateNodeDisk(proj.id, nodeId);
    },
    [showError],
  );

  const handleAddNodeFromTemplate = useCallback(
    async (tmpl) => {
      try {
        const proj = projectRef.current;
        const existingNodes = proj.nodes || [];

        // Calculate full device width based on port count (e.g. 4-port: 140px, 8-port: 250px, 16-port: 480px, 32-port: 900px, 64-port: 1800px)
        const getDeviceWidth = (tmplOrNode) => {
          let portsCount = 4;
          if (tmplOrNode?.ports?.length) {
            portsCount = tmplOrNode.ports.length;
          } else if (tmplOrNode?.templateId) {
            const t = (templates || []).find((tmplItem) => tmplItem.id === tmplOrNode.templateId);
            if (t?.ports?.length) portsCount = t.ports.length;
          }
          return Math.max(140, portsCount * 28 + 30);
        };

        const newWidth = getDeviceWidth(tmpl);
        const newHeight = 90;
        const margin = 35;

        const vp = currentViewportRef.current || {
          viewLeft: 0,
          viewTop: 0,
          viewWidth: 1200,
          viewHeight: 800,
        };

        const viewLeft = vp.viewLeft || 0;
        const viewTop = vp.viewTop || 0;
        const viewWidth = vp.viewWidth || 1200;
        const viewHeight = vp.viewHeight || 800;

        // Calculate visible viewport center
        const centerX = viewLeft + viewWidth / 2;
        const centerY = viewTop + viewHeight / 2;

        // Ideal position centers the device in the user's view
        const targetX = Math.max(50, Math.round(centerX - newWidth / 2));
        const targetY = Math.max(50, Math.round(centerY - newHeight / 2));

        const stepX = Math.max(240, newWidth + 60);
        const stepY = 160;

        const isOverlapping = (x, y) => {
          const candLeft = x - margin;
          const candTop = y - margin;
          const candRight = x + newWidth + margin;
          const candBottom = y + newHeight + margin;

          for (const node of existingNodes) {
            const nx = node.x || 0;
            const ny = node.y || 0;
            const nWidth = getDeviceWidth(node);
            const nRight = nx + nWidth;
            const nBottom = ny + newHeight;

            const overlaps = !(
              candRight <= nx - margin ||
              candLeft >= nRight + margin ||
              candBottom <= ny - margin ||
              candTop >= nBottom + margin
            );
            if (overlaps) return true;
          }
          return false;
        };

        let posX = targetX;
        let posY = targetY;
        let foundFree = false;

        // Search in expanding concentric rings around the visible center
        for (let ring = 0; ring <= 10; ring++) {
          for (let dx = -ring; dx <= ring; dx++) {
            for (let dy = -ring; dy <= ring; dy++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;

              const cx = Math.max(30, Math.round(targetX + dx * stepX));
              const cy = Math.max(30, Math.round(targetY + dy * stepY));

              if (!isOverlapping(cx, cy)) {
                posX = cx;
                posY = cy;
                foundFree = true;
                break;
              }
            }
            if (foundFree) break;
          }
          if (foundFree) break;
        }

        console.log("[NETLAB-APP-DEBUG] Adding node from template:", tmpl.id, { posX, posY });
        const newNode = await addNodeToProject(proj.id, tmpl.id, "", posX, posY);
        const updatedNodes = [...existingNodes, newNode];
        const updatedProject = { ...proj, nodes: updatedNodes };

        commitProjectUpdate(updatedProject, true);
        setSelectedNode(newNode);
        setSelectedZone(null);
      } catch (err) {
        console.error("[NETLAB-APP-DEBUG] Failed to add node from template:", err);
        showError(err.message || `Failed to add device ${tmpl.name}.`);
      }
    },
    [commitProjectUpdate, showError],
  );

  const handleSelectNode = useCallback((node) => {
    setSelectedNode(node);
    if (node) setSelectedZone(null);
  }, []);

  const handleSelectZone = useCallback((zone) => {
    setSelectedZone(zone);
    if (zone) setSelectedNode(null);
  }, []);

  const handleAddZone = useCallback(
    (newZone) => {
      const proj = projectRef.current;
      const currentZones = proj.zones || [];
      const updatedZones = [...currentZones, newZone];
      const updatedProj = { ...proj, zones: updatedZones };
      setSelectedZone(newZone);
      setSelectedNode(null);
      commitProjectUpdate(updatedProj, true);
    },
    [commitProjectUpdate],
  );

  const handleUpdateZone = useCallback(
    (updatedZone) => {
      const proj = projectRef.current;
      const currentZones = proj.zones || [];
      const updatedZones = currentZones.map((z) => (z.id === updatedZone.id ? updatedZone : z));
      const updatedProj = { ...proj, zones: updatedZones };
      setSelectedZone(updatedZone);
      commitProjectUpdate(updatedProj, false);
    },
    [commitProjectUpdate],
  );

  const handleDeleteZone = useCallback(
    (zoneId) => {
      const proj = projectRef.current;
      const currentZones = proj.zones || [];
      const updatedZones = currentZones.filter((z) => z.id !== zoneId);
      const updatedProj = { ...proj, zones: updatedZones };
      setSelectedZone(null);
      commitProjectUpdate(updatedProj, true);
    },
    [commitProjectUpdate],
  );

  const handleReorderZone = useCallback(
    (zoneId, direction) => {
      const proj = projectRef.current;
      const currentZones = [...(proj.zones || [])];
      const idx = currentZones.findIndex((z) => z.id === zoneId);
      if (idx === -1) return;

      const targetZone = currentZones[idx];
      currentZones.splice(idx, 1);

      if (direction === "front") {
        currentZones.push(targetZone);
      } else if (direction === "back") {
        currentZones.unshift(targetZone);
      } else if (direction === "up") {
        const newIdx = Math.min(currentZones.length, idx + 1);
        currentZones.splice(newIdx, 0, targetZone);
      } else if (direction === "down") {
        const newIdx = Math.max(0, idx - 1);
        currentZones.splice(newIdx, 0, targetZone);
      }

      const updatedZones = currentZones.map((z, i) => ({ ...z, zIndex: i }));
      const updatedProj = { ...proj, zones: updatedZones };
      const freshSelected = updatedZones.find((z) => z.id === zoneId) || null;
      setSelectedZone(freshSelected);
      commitProjectUpdate(updatedProj, true);
    },
    [commitProjectUpdate],
  );

  const handleAddWire = useCallback(
    async (srcNodeId, srcPortId, dstNodeId, dstPortId) => {
      const proj = projectRef.current;
      console.log("[NETLAB-APP-DEBUG] Requesting wire creation:", {
        srcNodeId,
        srcPortId,
        dstNodeId,
        dstPortId,
        currentWires: proj.wires,
      });

      const isPortConnected = (nodeId, portId) => {
        return (proj.wires || []).some(
          (w) =>
            (w.srcNodeId === nodeId && w.srcPortId === portId) ||
            (w.dstNodeId === nodeId && w.dstPortId === portId),
        );
      };

      if (isPortConnected(srcNodeId, srcPortId)) {
        console.warn("[NETLAB-APP-DEBUG] Rejected: Source port already connected.");
        showError(`Port ${srcPortId} on device ${srcNodeId} is already connected to a wire!`);
        return;
      }
      if (isPortConnected(dstNodeId, dstPortId)) {
        console.warn("[NETLAB-APP-DEBUG] Rejected: Destination port already connected.");
        showError(`Port ${dstPortId} on device ${dstNodeId} is already connected to a wire!`);
        return;
      }

      const newWire = {
        id: `wire-${Date.now()}`,
        srcNodeId,
        srcPortId,
        dstNodeId,
        dstPortId,
      };

      const updatedWires = [...(proj.wires || []), newWire];
      const updatedProject = { ...proj, wires: updatedWires };
      console.log("[NETLAB-APP-DEBUG] Wire created successfully:", newWire);
      commitProjectUpdate(updatedProject, true);
    },
    [commitProjectUpdate, showError],
  );

  const handleDeleteWire = useCallback(
    async (wireId) => {
      const proj = projectRef.current;
      console.log("[NETLAB-APP-DEBUG] Deleting wire:", wireId);
      const updatedWires = (proj.wires || []).filter((w) => w.id !== wireId);
      const updatedProject = { ...proj, wires: updatedWires };
      commitProjectUpdate(updatedProject, true);
    },
    [commitProjectUpdate],
  );

  const handleUpdateWire = useCallback(
    async (updatedWire) => {
      const proj = projectRef.current;
      console.log("[NETLAB-APP-DEBUG] Updating wire:", updatedWire);
      const updatedWires = (proj.wires || []).map((w) =>
        w.id === updatedWire.id ? updatedWire : w,
      );
      const updatedProject = { ...proj, wires: updatedWires };
      commitProjectUpdate(updatedProject, true);

      if (updatedWire.conditions) {
        wsClientRef.current?.setWireCondition(updatedWire.id, updatedWire.conditions);
      }
      if (updatedWire.tzspTarget !== undefined) {
        wsClientRef.current?.enableTZSP(updatedWire.id, updatedWire.tzspTarget);
      }
    },
    [commitProjectUpdate],
  );

  const handleUpdateNode = useCallback(
    async (updatedNode) => {
      const proj = projectRef.current;
      console.log("[NETLAB-APP-DEBUG] Updating node:", updatedNode);
      const updatedNodes = (proj.nodes || []).map((n) =>
        n.id === updatedNode.id ? updatedNode : n,
      );
      const updatedProject = { ...proj, nodes: updatedNodes };
      setSelectedNode(updatedNode);
      commitProjectUpdate(updatedProject, true);
    },
    [commitProjectUpdate],
  );

  const handleDeleteNode = useCallback(
    async (nodeId) => {
      const proj = projectRef.current;
      console.log("[NETLAB-APP-DEBUG] Deleting node and its directory:", nodeId);
      try {
        await deleteNodeFromProject(proj.id, nodeId);
      } catch (err) {
        console.warn("[NETLAB-APP-DEBUG] Failed to delete node directory via REST:", err);
      }
      const updatedNodes = (proj.nodes || []).filter((n) => n.id !== nodeId);
      const updatedWires = (proj.wires || []).filter(
        (w) => w.srcNodeId !== nodeId && w.dstNodeId !== nodeId,
      );
      const updatedProject = { ...proj, nodes: updatedNodes, wires: updatedWires };
      setSelectedNode(null);
      setActiveTerminalNodes((prev) => prev.filter((n) => n.id !== nodeId));
      commitProjectUpdate(updatedProject, true);
    },
    [commitProjectUpdate],
  );

  return (
    <div className="app-container">
      <Toolbar
        projectName={project.name}
        projects={projects}
        currentProjectId={project.id}
        onSwitchProject={handleSwitchProject}
        onCreateProject={handleCreateProject}
        onRenameProject={handleRenameProject}
        onCloneProject={handleCloneProject}
        onImportProject={handleImportProject}
        onExportProject={handleExportProject}
        onDeleteProject={handleDeleteProject}
        isRunning={isRunning}
        simulationStatus={project.simulationStatus}
        activeTool={activeTool}
        onSelectTool={(tool) => {
          console.log("[NETLAB-APP-DEBUG] Tool selected:", tool);
          setActiveTool(tool);
        }}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onStart={handleStartLab}
        onStop={handleStopLab}
        onAddDevice={() => setIsAddDeviceOpen(true)}
        nodes={project.nodes || []}
        onJumpToNode={handleJumpToNode}
        selectedNode={selectedNode}
        onOpenTerminal={handleOpenTerminal}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <div className="main-content">
        <Canvas
          nodes={project.nodes || []}
          wires={project.wires || []}
          zones={project.zones || []}
          wireStats={wireStats}
          templates={templates}
          activeTool={activeTool}
          selectedNode={selectedNode}
          selectedZone={selectedZone}
          onSelectNode={handleSelectNode}
          onSelectZone={handleSelectZone}
          onAddZone={handleAddZone}
          onUpdateZone={handleUpdateZone}
          onDeleteZone={handleDeleteZone}
          onOpenTerminal={handleOpenTerminal}
          onAddWire={handleAddWire}
          onDeleteWire={handleDeleteWire}
          onDeleteNode={handleDeleteNode}
          onUpdateNode={handleUpdateNode}
          onViewportChange={handleViewportChange}
          jumpToNodeTarget={jumpToNodeTarget}
          showDebugHud={config.showDebugHud !== false}
        />

        <Sidebar
          selectedNode={selectedNode}
          selectedZone={selectedZone}
          onClose={() => {
            setSelectedNode(null);
            setSelectedZone(null);
          }}
          templates={templates}
          nodes={project.nodes || []}
          wires={project.wires || []}
          onOpenTerminal={handleOpenTerminal}
          onUpdateNode={handleUpdateNode}
          onDeleteNode={handleDeleteNode}
          onUpdateWire={handleUpdateWire}
          onStartNode={handleStartNode}
          onShutdownNode={handleShutdownNode}
          onResetNode={handleResetNode}
          onStopNode={handleStopNode}
          onRecreateNodeDisk={handleRecreateNodeDisk}
          onUpdateZone={handleUpdateZone}
          onDeleteZone={handleDeleteZone}
          onReorderZone={handleReorderZone}
        />

        <AddDeviceModal
          templates={templates}
          isOpen={isAddDeviceOpen}
          onClose={() => setIsAddDeviceOpen(false)}
          onSelectTemplate={handleAddNodeFromTemplate}
        />

        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          config={config}
          onUpdateConfig={handleUpdateConfig}
          onImportSuccess={(newTemplates) => {
            if (newTemplates) {
              setTemplates(newTemplates);
            } else {
              fetchTemplates().then(setTemplates).catch(console.error);
            }
          }}
        />

        {activeTerminalNodes.length > 0 &&
          (() => {
            const isNodeDetached = (nodeId) => {
              try {
                const saved = localStorage.getItem(`netlab_terminal_${nodeId}`);
                if (saved) return Boolean(JSON.parse(saved).isDetached);
              } catch (err) {
                // ignore
              }
              return false;
            };

            const dockedNodes = activeTerminalNodes.filter((n) => !isNodeDetached(n.id));
            const detachedNodes = activeTerminalNodes.filter((n) => isNodeDetached(n.id));

            return (
              <>
                {dockedNodes.length > 0 && (
                  <div
                    className="terminal-dock-container"
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      width: "100%",
                      display: "flex",
                      alignItems: "flex-end",
                      zIndex: 30,
                    }}
                  >
                    {dockedNodes.map((node, idx) => {
                      const isFocused = focusedTerminalNodeId === node.id;
                      return (
                        <div key={node.id} style={{ flex: 1, minWidth: 0 }}>
                          <TerminalWindow
                            projectId={project.id}
                            node={node}
                            terminalIndex={idx}
                            totalTerminals={dockedNodes.length}
                            isFocused={isFocused}
                            onFocus={() => handleFocusTerminal(node.id)}
                            onClose={() =>
                              setActiveTerminalNodes((prev) => prev.filter((n) => n.id !== node.id))
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {detachedNodes.map((node, idx) => {
                  const isFocused = focusedTerminalNodeId === node.id;
                  const orderIdx = terminalOrder.indexOf(node.id);
                  const computedZIndex =
                    orderIdx >= 0 ? 200 + orderIdx * 10 : isFocused ? 290 : 200 + idx;

                  return (
                    <TerminalWindow
                      key={node.id}
                      projectId={project.id}
                      node={node}
                      terminalIndex={dockedNodes.length + idx}
                      totalTerminals={activeTerminalNodes.length}
                      isFocused={isFocused}
                      zIndex={computedZIndex}
                      onFocus={() => handleFocusTerminal(node.id)}
                      onClose={() =>
                        setActiveTerminalNodes((prev) => prev.filter((n) => n.id !== node.id))
                      }
                    />
                  );
                })}
              </>
            );
          })()}
        {errorMessage && (
          <div
            style={{
              position: "fixed",
              top: "70px",
              left: "50%",
              transform: "translateX(-50%)",
              background: "rgba(239, 68, 68, 0.95)",
              backdropFilter: "blur(8px)",
              color: "#ffffff",
              padding: "10px 18px",
              borderRadius: "8px",
              boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
              zIndex: 99999,
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "0.88rem",
              fontWeight: 500,
            }}
          >
            <AlertCircle size={18} />
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              style={{
                background: "none",
                border: "none",
                color: "#fff",
                cursor: "pointer",
                marginLeft: "10px",
                padding: "2px",
              }}
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
