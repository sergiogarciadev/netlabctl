import {
  Activity,
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Edit2,
  FileCode,
  HardDrive,
  Layers,
  Play,
  Power,
  Radio,
  RefreshCw,
  RotateCcw,
  Server,
  Square,
  Terminal as TerminalIcon,
  Trash2,
  Type,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export function Sidebar({
  selectedNode,
  selectedZone,
  onClose,
  templates,
  nodes = [],
  wires = [],
  onOpenTerminal,
  onUpdateNode,
  onDeleteNode,
  onUpdateWire,
  onStartNode,
  onShutdownNode,
  onResetNode,
  onStopNode,
  onRecreateNodeDisk,
  onUpdateZone,
  onDeleteZone,
  onReorderZone,
}) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [name, setName] = useState("");
  const [memory, setMemory] = useState(512);
  const [smp, setSmp] = useState(1);
  const [userdata, setUserdata] = useState("");
  const [metadata, setMetadata] = useState("");
  const [activeTab, setActiveTab] = useState("hardware"); // "hardware" | "scripts" | "ports"
  const [draftPortsMap, setDraftPortsMap] = useState({});
  const [activeTzspPortId, setActiveTzspPortId] = useState(null);
  const [tzspInputMap, setTzspInputMap] = useState({});

  useEffect(() => {
    if (selectedNode) {
      const tmpl = templates.find((t) => t.id === selectedNode.templateId);
      setName(selectedNode.name || "");
      setMemory(selectedNode.memory || tmpl?.memory || 512);
      setSmp(selectedNode.smp || tmpl?.smp || tmpl?.cores || 1);
      setUserdata(selectedNode.userdata || tmpl?.userdata || "");
      setMetadata(selectedNode.metadata || tmpl?.metadata || "");
      setIsEditingName(false);
      setDraftPortsMap({});
    }
  }, [selectedNode, templates]);

  const portWireMap = useMemo(() => {
    if (!selectedNode || !wires || !nodes) return new Map();
    const nodeMap = new Map((nodes || []).map((n) => [n.id, n]));
    const map = new Map();

    for (const wire of wires || []) {
      if (wire.srcNodeId === selectedNode.id) {
        const remoteNode = nodeMap.get(wire.dstNodeId);
        const remotePort = remoteNode?.ports?.find((p) => p.id === wire.dstPortId);
        map.set(wire.srcPortId, {
          isConnected: true,
          wire,
          remoteNode,
          remotePortName: remotePort ? remotePort.name : wire.dstPortId,
        });
      } else if (wire.dstNodeId === selectedNode.id) {
        const remoteNode = nodeMap.get(wire.srcNodeId);
        const remotePort = remoteNode?.ports?.find((p) => p.id === wire.srcPortId);
        map.set(wire.dstPortId, {
          isConnected: true,
          wire,
          remoteNode,
          remotePortName: remotePort ? remotePort.name : wire.srcPortId,
        });
      }
    }
    return map;
  }, [selectedNode, wires, nodes]);

  if (selectedZone) {
    const presetColors = [
      { name: "Blue", hex: "#3b82f6" },
      { name: "Green", hex: "#10b981" },
      { name: "Amber", hex: "#f59e0b" },
      { name: "Red", hex: "#ef4444" },
      { name: "Purple", hex: "#8b5cf6" },
      { name: "Cyan", hex: "#06b6d4" },
      { name: "Pink", hex: "#ec4899" },
      { name: "Gray", hex: "#64748b" },
    ];

    const currentOpacity = selectedZone.opacity ?? 0.15;
    const opacityPct = Math.round(currentOpacity * 100);

    return (
      <div className="sidebar open">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px",
            paddingBottom: "12px",
            borderBottom: "1px solid var(--border-color)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Layers size={20} style={{ color: selectedZone.color || "#3b82f6" }} />
            <h3
              style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0, color: "var(--text-main)" }}
            >
              Zone Properties
            </h3>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} title="Close Properties">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Zone Title */}
          <div>
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                color: "var(--text-muted)",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Zone Title:
            </label>
            <input
              type="text"
              value={selectedZone.title || ""}
              onChange={(e) => onUpdateZone?.({ ...selectedZone, title: e.target.value })}
              placeholder="e.g. DMZ Zone, VLAN 10"
              style={{
                width: "100%",
                background: "var(--bg-dark)",
                border: "1px solid var(--border-color)",
                color: "var(--text-main)",
                borderRadius: "6px",
                padding: "8px 10px",
                fontSize: "0.85rem",
                fontWeight: 600,
              }}
            />
          </div>

          {/* Title Position & Typography */}
          <div>
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                color: "var(--text-muted)",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Title Position:
            </label>
            {/* Horizontal Position */}
            <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
              {[
                { id: "left", label: "Left", icon: AlignLeft },
                { id: "center", label: "Center", icon: AlignCenter },
                { id: "right", label: "Right", icon: AlignRight },
              ].map((item) => {
                const Icon = item.icon;
                const active = (selectedZone.titleAlign || "left") === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="btn"
                    onClick={() => onUpdateZone?.({ ...selectedZone, titleAlign: item.id })}
                    style={{
                      flex: 1,
                      padding: "5px",
                      fontSize: "0.75rem",
                      justifyContent: "center",
                      background: active ? "rgba(59, 130, 246, 0.2)" : undefined,
                      borderColor: active ? "#3b82f6" : undefined,
                      color: active ? "#3b82f6" : undefined,
                    }}
                  >
                    <Icon size={13} /> {item.label}
                  </button>
                );
              })}
            </div>

            {/* Vertical Position */}
            <div style={{ display: "flex", gap: "6px" }}>
              {[
                { id: "top", label: "Top" },
                { id: "middle", label: "Middle" },
                { id: "bottom", label: "Bottom" },
              ].map((item) => {
                const active = (selectedZone.titleVAlign || "top") === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="btn"
                    onClick={() => onUpdateZone?.({ ...selectedZone, titleVAlign: item.id })}
                    style={{
                      flex: 1,
                      padding: "5px",
                      fontSize: "0.75rem",
                      justifyContent: "center",
                      background: active ? "rgba(59, 130, 246, 0.2)" : undefined,
                      borderColor: active ? "#3b82f6" : undefined,
                      color: active ? "#3b82f6" : undefined,
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Size */}
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "6px",
              }}
            >
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-muted)" }}>
                Title Font Size:
              </label>
              <span
                style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--accent-primary)" }}
              >
                {selectedZone.fontSize || 13}px
              </span>
            </div>
            <input
              type="range"
              min="10"
              max="32"
              step="1"
              value={selectedZone.fontSize || 13}
              onChange={(e) =>
                onUpdateZone?.({ ...selectedZone, fontSize: parseInt(e.target.value, 10) })
              }
              style={{ width: "100%", cursor: "pointer" }}
            />
          </div>

          {/* Color Selector */}
          <div>
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                color: "var(--text-muted)",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Fill Color:
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "8px" }}>
              {presetColors.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => onUpdateZone?.({ ...selectedZone, color: c.hex })}
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "6px",
                    background: c.hex,
                    border:
                      selectedZone.color === c.hex ? "2px solid #ffffff" : "1px solid transparent",
                    cursor: "pointer",
                    boxShadow:
                      selectedZone.color === c.hex ? "0 0 0 2px var(--accent-primary)" : "none",
                  }}
                  title={c.name}
                />
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="color"
                value={selectedZone.color || "#3b82f6"}
                onChange={(e) => onUpdateZone?.({ ...selectedZone, color: e.target.value })}
                style={{
                  width: "36px",
                  height: "28px",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  background: "none",
                }}
              />
              <span
                style={{
                  fontSize: "0.75rem",
                  fontFamily: "var(--font-mono)",
                  color: "var(--text-muted)",
                }}
              >
                {selectedZone.color || "#3b82f6"}
              </span>
            </div>
          </div>

          {/* Opacity Slider */}
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "6px",
              }}
            >
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-muted)" }}>
                Fill Opacity:
              </label>
              <span
                style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--accent-primary)" }}
              >
                {opacityPct}%
              </span>
            </div>
            <input
              type="range"
              min="0.05"
              max="0.6"
              step="0.05"
              value={currentOpacity}
              onChange={(e) =>
                onUpdateZone?.({ ...selectedZone, opacity: parseFloat(e.target.value) })
              }
              style={{ width: "100%", cursor: "pointer" }}
            />
          </div>

          {/* Z-Index Controls */}
          <div style={{ borderTop: "1px dashed var(--border-color)", paddingTop: "12px" }}>
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                color: "var(--text-muted)",
                display: "block",
                marginBottom: "8px",
              }}
            >
              Layer Ordering (Z-Index):
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
              <button
                type="button"
                className="btn"
                style={{ padding: "6px", fontSize: "0.75rem", justifyContent: "center" }}
                onClick={() => onReorderZone?.(selectedZone.id, "front")}
                title="Bring zone above all other overlapping zones"
              >
                <ArrowUp size={13} /> Bring to Front
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: "6px", fontSize: "0.75rem", justifyContent: "center" }}
                onClick={() => onReorderZone?.(selectedZone.id, "back")}
                title="Send zone behind all other overlapping zones"
              >
                <ArrowDown size={13} /> Send to Back
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: "6px", fontSize: "0.75rem", justifyContent: "center" }}
                onClick={() => onReorderZone?.(selectedZone.id, "up")}
                title="Move zone one step forward"
              >
                <ChevronUp size={13} /> Move Forward
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: "6px", fontSize: "0.75rem", justifyContent: "center" }}
                onClick={() => onReorderZone?.(selectedZone.id, "down")}
                title="Move zone one step backward"
              >
                <ChevronDown size={13} /> Move Backward
              </button>
            </div>
          </div>

          {/* Delete Button */}
          <div
            style={{
              borderTop: "1px dashed var(--border-color)",
              paddingTop: "14px",
              marginTop: "8px",
            }}
          >
            <button
              type="button"
              className="btn btn-danger"
              style={{
                width: "100%",
                justifyContent: "center",
                padding: "8px",
                fontSize: "0.8rem",
              }}
              onClick={() => onDeleteZone?.(selectedZone.id)}
            >
              <Trash2 size={15} /> Delete Zone
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedNode) return null;

  return (
    <div className={`sidebar ${selectedNode ? "open" : ""}`}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "8px",
        }}
      >
        {isEditingName ? (
          <div style={{ display: "flex", gap: "6px", alignItems: "center", width: "100%" }}>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSaveNodeProperties()}
              style={{
                background: "var(--bg-dark)",
                border: "1px solid var(--accent-primary)",
                color: "var(--text-main)",
                borderRadius: "4px",
                padding: "4px 8px",
                fontSize: "0.95rem",
                width: "100%",
              }}
            />
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: "4px 8px" }}
              onClick={handleSaveNodeProperties}
              title="Save Name"
              aria-label="Save Name"
            >
              <Check size={14} />
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <h3
              style={{
                fontSize: "1.1rem",
                fontWeight: 700,
                color: "var(--text-main)",
                margin: 0,
              }}
            >
              {selectedNode.name}
            </h3>
            <button
              type="button"
              style={{
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                cursor: "pointer",
                padding: "2px",
              }}
              onClick={() => setIsEditingName(true)}
              title="Rename device"
              aria-label="Rename device"
            >
              <Edit2 size={14} />
            </button>
          </div>
        )}

        <button
          type="button"
          className="btn"
          style={{ padding: "4px 8px" }}
          onClick={onClose}
          title="Close Sidebar"
          aria-label="Close Sidebar"
        >
          <X size={16} />
        </button>
      </div>

      {/* Row 1: Template Name + Power Badge */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: "0.8rem",
          color: "var(--text-muted)",
          marginBottom: "10px",
        }}
      >
        <div>
          Template:{" "}
          <strong style={{ color: "var(--text-main)" }}>
            {tmpl ? tmpl.name : selectedNode.templateId}
          </strong>
        </div>

        <span
          style={{
            padding: "2px 8px",
            borderRadius: "10px",
            fontSize: "0.75rem",
            fontWeight: 600,
            background:
              selectedNode.power === "on" || selectedNode.status === "running"
                ? "rgba(34, 197, 94, 0.15)"
                : "rgba(239, 68, 68, 0.15)",
            color:
              selectedNode.power === "on" || selectedNode.status === "running"
                ? "#22c55e"
                : "#ef4444",
            border: `1px solid ${
              selectedNode.power === "on" || selectedNode.status === "running"
                ? "#22c55e44"
                : "#ef444444"
            }`,
          }}
        >
          Power: {selectedNode.power === "on" || selectedNode.status === "running" ? "ON" : "OFF"}
        </span>
      </div>

      {/* Missing Disk Image Warning Banner */}
      {(!tmpl?.image || tmpl?.imageExists === false) && (
        <div
          style={{
            marginBottom: "12px",
            padding: "8px 12px",
            borderRadius: "6px",
            background: "rgba(239, 68, 68, 0.15)",
            border: "1px solid rgba(239, 68, 68, 0.35)",
            color: "#f87171",
            fontSize: "0.8rem",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>
            Disk image <strong>"{tmpl?.image || "qcow2"}"</strong> is missing from{" "}
            <code>~/.netlabctl/images/</code>. Machine cannot boot until an image is uploaded in
            Settings.
          </span>
        </div>
      )}

      {/* Row 2: Power Controls (Start / Shutdown / Reset / Force Power Off) */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          marginBottom: "14px",
          flexWrap: "nowrap",
        }}
      >
        {selectedNode.power !== "on" && selectedNode.status !== "running" ? (
          <button
            type="button"
            className="btn btn-success"
            style={{
              padding: "4px 10px",
              fontSize: "0.75rem",
              display: "flex",
              alignItems: "center",
              gap: "4px",
              whiteSpace: "nowrap",
            }}
            onClick={() => onStartNode?.(selectedNode.id)}
            title="Power On / Start Machine Instance"
          >
            <Play size={13} /> Start Machine
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-danger"
              style={{
                padding: "4px 8px",
                fontSize: "0.75rem",
                display: "flex",
                alignItems: "center",
                gap: "4px",
                whiteSpace: "nowrap",
                flex: "1 1 auto",
                justifyContent: "center",
              }}
              onClick={() => onShutdownNode?.(selectedNode.id)}
              title="Send ACPI Shutdown Signal via QMP"
            >
              <Power size={13} /> Shutdown
            </button>

            <button
              type="button"
              className="btn"
              style={{
                padding: "4px 8px",
                fontSize: "0.75rem",
                display: "flex",
                alignItems: "center",
                gap: "4px",
                background: "var(--bg-card)",
                border: "1px solid var(--border-color)",
                color: "#f59e0b",
                whiteSpace: "nowrap",
                flex: "1 1 auto",
                justifyContent: "center",
              }}
              onClick={() => onResetNode?.(selectedNode.id)}
              title="Reset / Reboot Machine via QMP"
            >
              <RefreshCw size={13} /> Reset
            </button>

            <button
              type="button"
              className="btn"
              style={{
                padding: "4px 8px",
                fontSize: "0.75rem",
                display: "flex",
                alignItems: "center",
                gap: "4px",
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid #ef444444",
                color: "#ef4444",
                whiteSpace: "nowrap",
                flex: "1 1 auto",
                justifyContent: "center",
              }}
              onClick={() => onStopNode?.(selectedNode.id)}
              title="Force Power Off Immediately"
            >
              <Square size={13} /> Force Power Off
            </button>
          </>
        )}
      </div>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          gap: "4px",
          borderBottom: "1px solid var(--border-color)",
          marginBottom: "14px",
        }}
      >
        <button
          type="button"
          className={`btn ${activeTab === "hardware" ? "btn-primary" : ""}`}
          style={{ padding: "6px 10px", fontSize: "0.8rem" }}
          onClick={() => setActiveTab("hardware")}
        >
          <Server size={14} /> System & Spec
        </button>
        <button
          type="button"
          className={`btn ${activeTab === "scripts" ? "btn-primary" : ""}`}
          style={{ padding: "6px 10px", fontSize: "0.8rem" }}
          onClick={() => setActiveTab("scripts")}
        >
          <FileCode size={14} /> Scripts
        </button>
        <button
          type="button"
          className={`btn ${activeTab === "ports" ? "btn-primary" : ""}`}
          style={{ padding: "6px 10px", fontSize: "0.8rem" }}
          onClick={() => setActiveTab("ports")}
        >
          Ports ({selectedNode.ports?.length || 0})
        </button>
      </div>

      {/* Tab 1: System & Specs */}
      {activeTab === "hardware" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {/* Auto-start Setting */}
          <div
            style={{
              background: "var(--bg-card)",
              padding: "10px",
              borderRadius: "6px",
              border: "1px solid var(--border-color)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-main)" }}>
                Auto-start with Lab
              </div>
              <div style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>
                Boot machine automatically when Lab starts
              </div>
            </div>
            <input
              type="checkbox"
              checked={selectedNode.autoStart !== false}
              onChange={(e) =>
                onUpdateNode({
                  ...selectedNode,
                  autoStart: e.target.checked,
                })
              }
              style={{ cursor: "pointer", accentColor: "#38bdf8", width: "16px", height: "16px" }}
              title="When enabled, starting simulation automatically boots this machine instance."
            />
          </div>

          <div
            style={{
              background: "var(--bg-card)",
              padding: "10px",
              borderRadius: "6px",
              border: "1px solid var(--border-color)",
              fontSize: "0.85rem",
            }}
          >
            <div style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginBottom: "2px" }}>
              System Binary / Architecture
            </div>
            <div style={{ fontWeight: 600, color: "#3b82f6", fontFamily: "var(--font-mono)" }}>
              {systemType}
            </div>
          </div>

          <div
            style={{
              background: "var(--bg-card)",
              padding: "10px",
              borderRadius: "6px",
              border: "1px solid var(--border-color)",
              fontSize: "0.85rem",
            }}
          >
            <div style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginBottom: "2px" }}>
              Disk Image
            </div>
            <div
              style={{
                fontWeight: 600,
                color: "#10b981",
                fontFamily: "var(--font-mono)",
                wordBreak: "break-all",
              }}
            >
              {diskImage}
            </div>
          </div>

          {/* Editable Memory */}
          <div
            style={{
              background: "var(--bg-card)",
              padding: "10px",
              borderRadius: "6px",
              border: "1px solid var(--border-color)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "0.85rem",
                fontWeight: 600,
                color: "var(--text-main)",
                marginBottom: "6px",
              }}
            >
              <HardDrive size={16} /> Memory (RAM in MB)
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                id="memory-input"
                type="number"
                min="64"
                step="128"
                value={memory}
                onChange={(e) => setMemory(e.target.value)}
                style={{
                  background: "var(--bg-dark)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-main)",
                  borderRadius: "4px",
                  padding: "6px 10px",
                  fontSize: "0.9rem",
                  width: "100%",
                }}
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                onClick={handleSaveNodeProperties}
              >
                Save
              </button>
            </div>
          </div>

          {/* Editable SMP vCPU */}
          <div
            style={{
              background: "var(--bg-card)",
              padding: "10px",
              borderRadius: "6px",
              border: "1px solid var(--border-color)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "0.85rem",
                fontWeight: 600,
                color: "var(--text-main)",
                marginBottom: "6px",
              }}
            >
              <Cpu size={16} /> vCPU (SMP Cores)
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                id="smp-input"
                type="number"
                min="1"
                max="32"
                value={smp}
                onChange={(e) => setSmp(e.target.value)}
                style={{
                  background: "var(--bg-dark)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-main)",
                  borderRadius: "4px",
                  padding: "6px 10px",
                  fontSize: "0.9rem",
                  width: "100%",
                }}
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                onClick={handleSaveNodeProperties}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Userdata & Metadata Scripts */}
      {activeTab === "scripts" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div>
            <div
              style={{
                fontSize: "0.85rem",
                fontWeight: 600,
                color: "var(--text-main)",
                marginBottom: "4px",
              }}
            >
              Userdata Template Script:
            </div>
            <textarea
              rows={5}
              value={userdata}
              onChange={(e) => setUserdata(e.target.value)}
              placeholder="# Cloud-init or RouterOS script template..."
              style={{
                width: "100%",
                background: "var(--bg-dark)",
                border: "1px solid var(--border-color)",
                color: "var(--text-main)",
                borderRadius: "6px",
                padding: "8px",
                fontFamily: "var(--font-mono)",
                fontSize: "0.78rem",
                resize: "vertical",
              }}
            />
          </div>

          <div>
            <div
              style={{
                fontSize: "0.85rem",
                fontWeight: 600,
                color: "var(--text-main)",
                marginBottom: "4px",
              }}
            >
              Metadata Configuration:
            </div>
            <textarea
              rows={4}
              value={metadata}
              onChange={(e) => setMetadata(e.target.value)}
              placeholder="{ 'instance-id': 'router-1' }"
              style={{
                width: "100%",
                background: "var(--bg-dark)",
                border: "1px solid var(--border-color)",
                color: "var(--text-main)",
                borderRadius: "6px",
                padding: "8px",
                fontFamily: "var(--font-mono)",
                fontSize: "0.78rem",
                resize: "vertical",
              }}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: "8px", fontSize: "0.85rem" }}
            onClick={handleSaveNodeProperties}
          >
            Save Template Configuration
          </button>
        </div>
      )}

      {/* Tab 3: Ports & Connection Status */}
      {activeTab === "ports" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {selectedNode.ports?.map((port) => {
            const { isConnected, wire, remoteNode, remotePortName } = getConnectedWireInfo(port.id);

            const activePort = draftPortsMap[port.id] || port;
            const hasPendingDraft = !!draftPortsMap[port.id];
            const isLinkOn = activePort.linkState !== "off";
            const isManaged = (activePort.type || "managed") === "managed";
            const isEditingTzsp = activeTzspPortId === port.id;

            return (
              <div
                key={port.id}
                style={{
                  padding: "10px",
                  background: "var(--bg-card)",
                  borderRadius: "6px",
                  border: hasPendingDraft ? "1px solid #f59e0b" : "1px solid var(--border-color)",
                  fontSize: "0.85rem",
                }}
              >
                <div
                  style={{
                    fontWeight: 600,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>{activePort.name}</span>
                    {hasPendingDraft && isPoweredOn && (
                      <span
                        style={{
                          fontSize: "0.65rem",
                          background: "rgba(245, 158, 11, 0.15)",
                          color: "#f59e0b",
                          border: "1px solid #f59e0b",
                          padding: "1px 4px",
                          borderRadius: "4px",
                        }}
                      >
                        Pending
                      </span>
                    )}
                  </div>
                  <span
                    className={`port ${activePort.type || "managed"}`}
                    style={{ fontSize: "0.75rem" }}
                  >
                    {activePort.type || "managed"}
                  </span>
                </div>

                <div
                  style={{
                    fontSize: "0.75rem",
                    fontFamily: "var(--font-mono)",
                    color: "var(--text-muted)",
                    marginTop: "4px",
                  }}
                >
                  MAC: {activePort.mac}
                </div>

                {/* Netdev Type Selector (Managed, User, Bridge, TAP) */}
                <div
                  style={{
                    marginTop: "6px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <label
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--text-muted)",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      width: "100%",
                    }}
                  >
                    Type:
                    <select
                      value={activePort.type || "managed"}
                      onChange={(e) => handlePortPropertyChange(port.id, "type", e.target.value)}
                      style={{
                        background: "var(--bg-dark)",
                        border: "1px solid var(--border-color)",
                        color: "#38bdf8",
                        fontWeight: 600,
                        borderRadius: "4px",
                        padding: "2px 6px",
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        width: "100%",
                      }}
                    >
                      <option value="managed">Managed Proxy (Default)</option>
                      <option value="user">QEMU User (SLIRP + Port Fwd)</option>
                      <option value="bridge">QEMU Bridge (br0/virbr0)</option>
                      <option value="tap">QEMU TAP Interface</option>
                    </select>
                  </label>
                </div>

                {/* Extra UI Field: User Mode Port Forwarding */}
                {(activePort.type === "user" || activePort.type === "slirp") && (
                  <div style={{ marginTop: "6px" }}>
                    <label
                      style={{
                        fontSize: "0.75rem",
                        color: "var(--text-muted)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "2px",
                      }}
                    >
                      <span>Port Forwarding (hostfwd):</span>
                      <input
                        type="text"
                        placeholder="tcp::2222-:22"
                        value={activePort.hostFwd || ""}
                        onChange={(e) =>
                          handlePortPropertyChange(port.id, "hostFwd", e.target.value)
                        }
                        style={{
                          background: "var(--bg-dark)",
                          border: "1px solid var(--border-color)",
                          color: "#10b981",
                          fontFamily: "var(--font-mono)",
                          fontSize: "0.75rem",
                          borderRadius: "4px",
                          padding: "3px 6px",
                          width: "100%",
                        }}
                        title="Format: tcp::host_port-:guest_port (e.g. tcp::2222-:22)"
                      />
                    </label>
                    <div
                      style={{
                        fontSize: "0.7rem",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      Format: <code>tcp::2222-:22</code> or <code>udp::8080-:80</code>
                    </div>
                  </div>
                )}

                {/* Extra UI Field: Bridge Interface Select */}
                {activePort.type === "bridge" && (
                  <div style={{ marginTop: "6px" }}>
                    <label
                      style={{
                        fontSize: "0.75rem",
                        color: "var(--text-muted)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "2px",
                      }}
                    >
                      <span>Bridge Interface:</span>
                      <div style={{ display: "flex", gap: "4px" }}>
                        <select
                          value={activePort.bridgeIf || "br0"}
                          onChange={(e) =>
                            handlePortPropertyChange(port.id, "bridgeIf", e.target.value)
                          }
                          style={{
                            background: "var(--bg-dark)",
                            border: "1px solid var(--border-color)",
                            color: "#38bdf8",
                            fontWeight: 600,
                            borderRadius: "4px",
                            padding: "2px 6px",
                            fontSize: "0.75rem",
                            cursor: "pointer",
                            width: "50%",
                          }}
                        >
                          <option value="br0">br0</option>
                          <option value="virbr0">virbr0</option>
                          <option value="docker0">docker0</option>
                          <option value="custom">Custom...</option>
                        </select>
                        <input
                          type="text"
                          placeholder="br0"
                          value={activePort.bridgeIf || "br0"}
                          onChange={(e) =>
                            handlePortPropertyChange(port.id, "bridgeIf", e.target.value)
                          }
                          style={{
                            background: "var(--bg-dark)",
                            border: "1px solid var(--border-color)",
                            color: "#38bdf8",
                            fontFamily: "var(--font-mono)",
                            fontSize: "0.75rem",
                            borderRadius: "4px",
                            padding: "3px 6px",
                            width: "50%",
                          }}
                          title="Host Linux network bridge interface name"
                        />
                      </div>
                    </label>
                  </div>
                )}

                {/* Extra UI Field: TAP Interface Name (Optional) */}
                {activePort.type === "tap" && (
                  <div style={{ marginTop: "6px" }}>
                    <label
                      style={{
                        fontSize: "0.75rem",
                        color: "var(--text-muted)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "2px",
                      }}
                    >
                      <span>TAP Interface Name (Optional):</span>
                      <input
                        type="text"
                        placeholder="tap0 (Auto-allocated if blank)"
                        value={activePort.tapIf || ""}
                        onChange={(e) => handlePortPropertyChange(port.id, "tapIf", e.target.value)}
                        style={{
                          background: "var(--bg-dark)",
                          border: "1px solid var(--border-color)",
                          color: "#38bdf8",
                          fontFamily: "var(--font-mono)",
                          fontSize: "0.75rem",
                          borderRadius: "4px",
                          padding: "3px 6px",
                          width: "100%",
                        }}
                        title="Optional Linux TAP interface name (e.g. tap0)"
                      />
                    </label>
                  </div>
                )}

                {/* Editable Ethernet Driver Model */}
                <div
                  style={{
                    marginTop: "6px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <label
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--text-muted)",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      width: "100%",
                    }}
                  >
                    Driver:
                    <select
                      value={activePort.netdevDriver || "virtio-net-pci"}
                      onChange={(e) =>
                        handlePortPropertyChange(port.id, "netdevDriver", e.target.value)
                      }
                      style={{
                        background: "var(--bg-dark)",
                        border: "1px solid var(--border-color)",
                        color: "#38bdf8",
                        fontWeight: 600,
                        borderRadius: "4px",
                        padding: "2px 6px",
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        width: "100%",
                      }}
                    >
                      <option value="virtio-net-pci">virtio-net-pci (Default)</option>
                      <option value="e1000">e1000</option>
                      <option value="rtl8139">rtl8139</option>
                      <option value="virtio-net-ccw">virtio-net-ccw</option>
                    </select>
                  </label>
                </div>

                {/* Connection Status */}
                <div
                  style={{
                    marginTop: "6px",
                    fontSize: "0.78rem",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>Status:</span>
                  {isManaged ? (
                    isConnected ? (
                      <span style={{ color: "#10b981", fontWeight: 600 }}>
                        Connected → {remoteNode ? remoteNode.name : "Remote"} ({remotePortName})
                      </span>
                    ) : (
                      <span style={{ color: "#94a3b8", fontStyle: "italic" }}>Disconnected</span>
                    )
                  ) : isLinkOn ? (
                    <span style={{ color: "#10b981", fontWeight: 600 }}>Connected (Link UP)</span>
                  ) : (
                    <span style={{ color: "#ef4444", fontStyle: "italic" }}>
                      Disconnected (Link DOWN)
                    </span>
                  )}
                </div>

                {/* Managed Ports: Forward Frames (TZSP) Button */}
                {isManaged && (
                  <div
                    style={{
                      marginTop: "8px",
                      paddingTop: "6px",
                      borderTop: "1px dashed var(--border-color)",
                    }}
                  >
                    {isEditingTzsp ? (
                      <div style={{ display: "flex", gap: "6px", marginTop: "4px" }}>
                        <input
                          type="text"
                          placeholder="127.0.0.1:37008"
                          value={tzspInputMap[port.id] ?? wire?.tzspTarget ?? "127.0.0.1:37008"}
                          onChange={(e) =>
                            setTzspInputMap({ ...tzspInputMap, [port.id]: e.target.value })
                          }
                          style={{
                            background: "var(--bg-dark)",
                            border: "1px solid var(--accent-primary)",
                            color: "var(--text-main)",
                            borderRadius: "4px",
                            padding: "4px 6px",
                            fontSize: "0.75rem",
                            width: "100%",
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                          onClick={() => handleSaveTzspForPort(port.id, wire)}
                        >
                          Set
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn"
                        style={{
                          padding: "4px 8px",
                          fontSize: "0.75rem",
                          width: "100%",
                          justifyContent: "center",
                          background: wire?.tzspTarget ? "rgba(239, 68, 68, 0.15)" : "none",
                          borderColor: wire?.tzspTarget ? "#ef4444" : "var(--border-color)",
                          color: wire?.tzspTarget ? "#ef4444" : "var(--text-main)",
                        }}
                        onClick={() => {
                          if (!isConnected) {
                            alert("Connect this port to a wire first to forward TZSP frames!");
                            return;
                          }
                          if (wire?.tzspTarget) {
                            if (onUpdateWire && wire) {
                              onUpdateWire({
                                ...wire,
                                tzspTarget: "",
                              });
                            }
                            setActiveTzspPortId(null);
                          } else {
                            setActiveTzspPortId(port.id);
                          }
                        }}
                      >
                        <Radio size={12} />{" "}
                        {wire?.tzspTarget
                          ? `Stop TZSP (${wire.tzspTarget})`
                          : "Forward Frames (TZSP)"}
                      </button>
                    )}
                  </div>
                )}

                {/* Non-Managed Ports (user, bridge, tap): Connect / Disconnect Button */}
                {!isManaged && (
                  <div
                    style={{
                      marginTop: "8px",
                      paddingTop: "6px",
                      borderTop: "1px dashed var(--border-color)",
                    }}
                  >
                    {!isLinkOn || (isPoweredOn && hasPendingDraft) ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{
                          padding: "4px 8px",
                          fontSize: "0.75rem",
                          width: "100%",
                          justifyContent: "center",
                          background: "#10b981",
                          borderColor: "#10b981",
                          color: "#ffffff",
                        }}
                        onClick={() => handleConnectPort(port.id)}
                      >
                        <Power size={12} /> Connect
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn"
                        style={{
                          padding: "4px 8px",
                          fontSize: "0.75rem",
                          width: "100%",
                          justifyContent: "center",
                          background: "rgba(239, 68, 68, 0.15)",
                          borderColor: "#ef4444",
                          color: "#ef4444",
                        }}
                        onClick={() => handleDisconnectPort(port.id)}
                      >
                        <Power size={12} /> Disconnect
                      </button>
                    )}
                  </div>
                )}

                {/* Per-Wire Network Conditions (Delay, Jitter, Loss) */}
                {isConnected && wire && (
                  <div
                    style={{
                      marginTop: "8px",
                      paddingTop: "6px",
                      borderTop: "1px dashed var(--border-color)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        color: "var(--text-main)",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <Activity size={12} style={{ color: "#3b82f6" }} /> Link Conditions (Latency &
                      Loss):
                    </div>

                    <div
                      style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}
                    >
                      <label
                        style={{
                          fontSize: "0.7rem",
                          color: "var(--text-muted)",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        Delay (ms):
                        <input
                          type="number"
                          min="0"
                          max="10000"
                          value={wire.conditions?.delayMs ?? 0}
                          onChange={(e) => {
                            const delayMs = Math.max(0, Number(e.target.value) || 0);
                            onUpdateWire({
                              ...wire,
                              conditions: { ...(wire.conditions || {}), delayMs },
                            });
                          }}
                          style={{
                            width: "100%",
                            background: "var(--bg-dark)",
                            border: "1px solid var(--border-color)",
                            color: "var(--text-main)",
                            borderRadius: "4px",
                            padding: "2px 4px",
                            fontSize: "0.75rem",
                            marginTop: "2px",
                          }}
                        />
                      </label>

                      <label
                        style={{
                          fontSize: "0.7rem",
                          color: "var(--text-muted)",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        Jitter (ms):
                        <input
                          type="number"
                          min="0"
                          max="10000"
                          value={wire.conditions?.jitterMs ?? 0}
                          onChange={(e) => {
                            const jitterMs = Math.max(0, Number(e.target.value) || 0);
                            onUpdateWire({
                              ...wire,
                              conditions: { ...(wire.conditions || {}), jitterMs },
                            });
                          }}
                          style={{
                            width: "100%",
                            background: "var(--bg-dark)",
                            border: "1px solid var(--border-color)",
                            color: "var(--text-main)",
                            borderRadius: "4px",
                            padding: "2px 4px",
                            fontSize: "0.75rem",
                            marginTop: "2px",
                          }}
                        />
                      </label>

                      <label
                        style={{
                          fontSize: "0.7rem",
                          color: "var(--text-muted)",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        Loss (%):
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={wire.conditions?.lossPercent ?? 0}
                          onChange={(e) => {
                            const lossPercent = Math.max(
                              0,
                              Math.min(100, Number(e.target.value) || 0),
                            );
                            onUpdateWire({
                              ...wire,
                              conditions: { ...(wire.conditions || {}), lossPercent },
                            });
                          }}
                          style={{
                            width: "100%",
                            background: "var(--bg-dark)",
                            border: "1px solid var(--border-color)",
                            color: "var(--text-main)",
                            borderRadius: "4px",
                            padding: "2px 4px",
                            fontSize: "0.75rem",
                            marginTop: "2px",
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Actions */}
      <div
        style={{
          marginTop: "auto",
          paddingTop: "14px",
          paddingBottom: "60px",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onOpenTerminal(selectedNode)}
        >
          <TerminalIcon size={16} /> Open Serial Terminal
        </button>

        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            className="btn"
            style={{
              flex: 1,
              background: "rgba(245, 158, 11, 0.15)",
              border: "1px solid rgba(245, 158, 11, 0.4)",
              color: "#f59e0b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              fontSize: "0.8rem",
            }}
            onClick={() => onRecreateNodeDisk?.(selectedNode.id)}
            title="Wipe machine overlay and recreate fresh disk from template defaults"
          >
            <RotateCcw size={15} /> Recreate Disk
          </button>

          <button
            type="button"
            className="btn btn-danger"
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              fontSize: "0.8rem",
            }}
            onClick={() => onDeleteNode(selectedNode.id)}
            title="Delete this device from the network topology"
          >
            <Trash2 size={15} /> Remove Device
          </button>
        </div>
      </div>
    </div>
  );
}
