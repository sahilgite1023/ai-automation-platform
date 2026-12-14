import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  addEdge,
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Loader2,
  Maximize2,
  Play,
  Plus,
  Redo2,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  X
} from 'lucide-react';
import { extractErrorMessage, workflowsApi } from '../lib/api';
import { getNodeDefinition, NODE_CATEGORIES, NODE_DEFINITIONS } from '../data/nodeDefinitions';
import WorkflowNode from '../components/WorkflowNode';
import NodeConfigPanel from '../components/NodeConfigPanel';
import NodeIcon from '../components/NodeIcon';
import JsonViewer from '../components/JsonViewer';
import Tooltip from '../components/Tooltip';
import { toast } from '../store/useToastStore';

const nodeTypes = Object.fromEntries(
  NODE_DEFINITIONS.map((def) => [def.type, WorkflowNode])
);

const CATEGORY_ORDER = ['triggers', 'ai', 'logic', 'integrations', 'safety'];

const autoLayoutNodes = (nodes, edges) => {
  const incoming = new Map(nodes.map((n) => [n.id, []]));
  const outgoing = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    if (incoming.has(e.target) && outgoing.has(e.source)) {
      incoming.get(e.target).push(e.source);
      outgoing.get(e.source).push(e.target);
    }
  }

  const levels = new Map();
  const queue = nodes.filter((n) => incoming.get(n.id).length === 0).map((n) => n.id);
  for (const id of queue) levels.set(id, 0);

  while (queue.length > 0) {
    const curr = queue.shift();
    const currLvl = levels.get(curr) || 0;
    for (const next of outgoing.get(curr) || []) {
      const nextLvl = Math.max(levels.get(next) || 0, currLvl + 1);
      levels.set(next, nextLvl);
      if (!queue.includes(next)) queue.push(next);
    }
  }

  const columns = new Map();
  for (const n of nodes) {
    const col = levels.get(n.id) ?? 0;
    if (!columns.has(col)) columns.set(col, []);
    columns.get(col).push(n.id);
  }

  return nodes.map((n) => {
    const col = levels.get(n.id) ?? 0;
    const rows = columns.get(col) || [n.id];
    const rowIdx = rows.indexOf(n.id);
    return {
      ...n,
      position: {
        x: 80 + col * 320,
        y: 80 + rowIdx * 175
      }
    };
  });
};

function BuilderCanvas() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const reactFlowWrapper = useRef(null);
  const { screenToFlowPosition, fitView } = useReactFlow();

  const [wfName, setWfName] = useState('Untitled Workflow');
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [nodeSearch, setNodeSearch] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [mobileTab, setMobileTab] = useState('canvas');
  const [logsOpen, setLogsOpen] = useState(false);
  const [lastExecution, setLastExecution] = useState(null);
  const [validationState, setValidationState] = useState({ valid: true, errors: [] });
  const [promptRunOpen, setPromptRunOpen] = useState(false);
  const [runtimePrompt, setRuntimePrompt] = useState('');

  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);

  const { data, isLoading } = useQuery({
    queryKey: ['workflow', id],
    queryFn: () => workflowsApi.get(id),
    enabled: Boolean(id)
  });

  useEffect(() => {
    if (data?.workflow) {
      setWfName(data.workflow.name);
      const loadedNodes = (data.workflow.nodes || []).map((n, idx) => ({
        ...n,
        position: n.position && typeof n.position.x === 'number'
          ? n.position
          : { x: 80 + idx * 300, y: 160 }
      }));
      setNodes(loadedNodes);
      setEdges((data.workflow.edges || []).map((e) => ({ ...e, type: 'smoothstep' })));
      setIsDirty(false);
      setHistory([]);
      setFuture([]);
    }
  }, [data, setNodes, setEdges]);

  const pushSnapshot = useCallback(() => {
    setHistory((prev) => [...prev.slice(-24), { nodes, edges }]);
    setFuture([]);
    setIsDirty(true);
  }, [nodes, edges]);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setFuture((f) => [{ nodes, edges }, ...f]);
    setHistory((h) => h.slice(0, -1));
    setNodes(prev.nodes);
    setEdges(prev.edges);
    setIsDirty(true);
  }, [history, nodes, edges, setNodes, setEdges]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setHistory((h) => [...h, { nodes, edges }]);
    setFuture((f) => f.slice(1));
    setNodes(next.nodes);
    setEdges(next.edges);
    setIsDirty(true);
  }, [future, nodes, edges, setNodes, setEdges]);

  const stripRuntimeFields = (nodeList) =>
    nodeList.map(({ id: nid, type, position, data: ndata }) => {
      const cleanData = { ...(ndata || {}) };
      delete cleanData.__executionStatus;
      delete cleanData.__validationError;
      return { id: nid, type, position, data: cleanData };
    });

  const stripEdgeFields = (edgeList) =>
    edgeList.map(({ id: eid, source, target, sourceHandle = null, targetHandle = null }) => ({
      id: eid,
      source,
      target,
      sourceHandle,
      targetHandle
    }));

  const saveMutation = useMutation({
    mutationFn: () =>
      workflowsApi.update(id, {
        name: wfName.trim() || 'Untitled Workflow',
        description: data?.workflow?.description || '',
        nodes: stripRuntimeFields(nodes),
        edges: stripEdgeFields(edges)
      }),
    onSuccess: () => {
      setIsDirty(false);
      toast.success('Workflow saved.');
      queryClient.invalidateQueries({ queryKey: ['workflow', id] });
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to save workflow'))
  });

  const validateMutation = useMutation({
    mutationFn: () =>
      workflowsApi.validate(id, {
        nodes: stripRuntimeFields(nodes),
        edges: stripEdgeFields(edges)
      }),
    onSuccess: (res) => {
      setValidationState(res);
      setNodes((curr) =>
        curr.map((n) => {
          const matchedErr = res.errors?.find((e) => e.includes(n.id));
          return {
            ...n,
            data: { ...n.data, __validationError: matchedErr || null }
          };
        })
      );
      if (res.valid) toast.success('Workflow graph is valid.');
      else toast.warning(res.errors?.[0] || 'Validation issues found.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const executeMutation = useMutation({
    mutationFn: async (customPrompt = null) => {
      if (isDirty) {
        await workflowsApi.update(id, {
          name: wfName.trim() || 'Untitled Workflow',
          description: data?.workflow?.description || '',
          nodes: stripRuntimeFields(nodes),
          edges: stripEdgeFields(edges)
        });
        setIsDirty(false);
      }
      const payload = typeof customPrompt === 'string' && customPrompt.trim()
        ? { payload: { prompt: customPrompt.trim() } }
        : undefined;
      return workflowsApi.execute(id, payload);
    },
    onSuccess: (res) => {
      setLastExecution(res);
      setLogsOpen(true);
      const statusMap = new Map((res.results || []).map((r) => [r.nodeId, r.status]));
      setNodes((curr) =>
        curr.map((n) => ({
          ...n,
          data: { ...n.data, __executionStatus: statusMap.get(n.id) || null }
        }))
      );
      setEdges((curr) =>
        curr.map((e) => ({
          ...e,
          animated: statusMap.get(e.source) === 'success' && statusMap.get(e.target) === 'success'
        }))
      );
      if (res.status === 'waiting_approval') {
        toast.warning('Paused awaiting human approval. Review in Approval Center.');
      } else {
        toast.success(`Executed in ${res.duration} ms (${res.status}).`);
      }
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['approvals-pending-count'] });
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'Execution failed'));
      setLogsOpen(true);
    }
  });

  const onConnect = useCallback(
    (params) => {
      pushSnapshot();
      const newEdge = {
        ...params,
        type: 'smoothstep',
        id: `e-${params.source}-${params.target}-${Date.now()}`,
        sourceHandle: params.sourceHandle || null,
        targetHandle: params.targetHandle || null
      };
      setEdges((eds) => addEdge(newEdge, eds));
    },
    [pushSnapshot, setEdges]
  );

  const addNodeAtPosition = useCallback(
    (type, position) => {
      pushSnapshot();
      const def = getNodeDefinition(type);
      const newNode = {
        id: `node-${Date.now().toString(36)}`,
        type: def.type,
        position,
        data: structuredClone(def.defaultData)
      };
      setNodes((nds) => nds.concat(newNode));
      setSelectedNodeId(newNode.id);
      setMobileTab('canvas');
    },
    [pushSnapshot, setNodes]
  );

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/reactflow');
      if (!type) return;
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      addNodeAtPosition(type, position);
    },
    [screenToFlowPosition, addNodeAtPosition]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleNodeDataChange = useCallback(
    (nodeId, updatedData) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === nodeId ? { ...n, data: updatedData } : n))
      );
      setIsDirty(true);
    },
    [setNodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId) => {
      pushSnapshot();
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
    },
    [pushSnapshot, setNodes, setEdges, selectedNodeId]
  );

  const handleDeleteSelected = useCallback(() => {
    const selectedNodes = nodes.filter((n) => n.selected).map((n) => n.id);
    const selectedEdges = edges.filter((e) => e.selected).map((e) => e.id);
    if (selectedNodes.length === 0 && selectedEdges.length === 0) return;
    pushSnapshot();
    setNodes((nds) => nds.filter((n) => !selectedNodes.includes(n.id)));
    setEdges((eds) =>
      eds.filter(
        (e) =>
          !selectedEdges.includes(e.id) &&
          !selectedNodes.includes(e.source) &&
          !selectedNodes.includes(e.target)
      )
    );
    if (selectedNodes.includes(selectedNodeId)) setSelectedNodeId(null);
  }, [nodes, edges, pushSnapshot, setNodes, setEdges, selectedNodeId]);

  const handleAutoLayout = useCallback(() => {
    pushSnapshot();
    setNodes((curr) => autoLayoutNodes(curr, edges));
    setTimeout(() => fitView({ padding: 0.2 }), 50);
  }, [pushSnapshot, setNodes, edges, fitView]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveMutation.mutate();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saveMutation, handleUndo, handleRedo]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const filteredDefs = NODE_DEFINITIONS.filter((d) =>
    `${d.label} ${d.description} ${d.category}`.toLowerCase().includes(nodeSearch.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center text-xs text-zinc-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" /> Loading workflow canvas...
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-1 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <Tooltip content="Back to workflows" side="bottom">
            <Link
              to="/workflows"
              aria-label="Back to workflows"
              className="rounded-lg border border-borderc p-1.5 text-zinc-400 hover:bg-surface-2 hover:text-zinc-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Tooltip>
          <input
            type="text"
            value={wfName}
            onChange={(e) => {
              setWfName(e.target.value);
              setIsDirty(true);
            }}
            aria-label="Workflow name"
            className="w-40 sm:w-60 rounded-md border border-transparent bg-transparent px-2 py-1 text-xs font-semibold hover:border-borderc focus:border-indigo-500 focus:bg-surface-0 focus:outline-none"
          />
          {isDirty && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-400">
              Unsaved changes
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Tooltip content="Undo (Ctrl+Z)" side="bottom">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              aria-label="Undo"
              className="rounded-lg border border-borderc p-1.5 text-zinc-400 hover:bg-surface-2 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip content="Redo (Ctrl+Y)" side="bottom">
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              aria-label="Redo"
              className="rounded-lg border border-borderc p-1.5 text-zinc-400 hover:bg-surface-2 disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip content="Delete selected" side="bottom">
            <button
              type="button"
              onClick={handleDeleteSelected}
              aria-label="Delete selected"
              className="rounded-lg border border-borderc p-1.5 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip content="Auto-layout DAG" side="bottom">
            <button
              type="button"
              onClick={handleAutoLayout}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-borderc px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-surface-2"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Layout
            </button>
          </Tooltip>
          <Tooltip content="Fit view" side="bottom">
            <button
              type="button"
              onClick={() => fitView({ padding: 0.2 })}
              aria-label="Fit view"
              className="hidden sm:inline-flex rounded-lg border border-borderc p-1.5 text-zinc-400 hover:bg-surface-2"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <button
            type="button"
            onClick={() => validateMutation.mutate()}
            className="inline-flex items-center gap-1 rounded-lg border border-borderc px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-surface-2"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden md:inline">Validate</span>
          </button>
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-1 rounded-lg border border-borderc bg-surface-2 px-3 py-1.5 text-xs font-medium hover:bg-surface-3"
          >
            {saveMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save
          </button>
          <Tooltip content="Run once with a custom prompt (e.g. job & experience)" side="bottom">
            <button
              type="button"
              onClick={() => {
                const triggerNode = nodes.find((n) => n.type === 'scheduleTrigger' || n.type === 'manualTrigger');
                setRuntimePrompt(triggerNode?.data?.prompt || '');
                setPromptRunOpen(true);
              }}
              disabled={executeMutation.isPending}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Prompt Run</span>
            </button>
          </Tooltip>
          <button
            type="button"
            onClick={() => executeMutation.mutate()}
            disabled={executeMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {executeMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Execute
          </button>
        </div>
      </div>

      {/* Mobile Tabs */}
      <div className="flex border-b border-borderc bg-surface-1 text-xs lg:hidden">
        {[
          { key: 'library', label: 'Nodes', icon: Plus },
          { key: 'canvas', label: 'Canvas', icon: LayoutGrid },
          { key: 'config', label: 'Inspector', icon: SlidersHorizontal }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMobileTab(tab.key)}
              className={`flex flex-1 items-center justify-center gap-1.5 py-2 ${
                mobileTab === tab.key ? 'border-b-2 border-indigo-500 font-medium text-indigo-400' : 'text-zinc-400'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {lastExecution?.status === 'waiting_approval' && (
        <div className="flex items-center justify-between border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-400">
          <span>Workflow suspended at Human Approval gate.</span>
          <Link to="/approvals" className="inline-flex items-center gap-1 font-semibold underline">
            <ShieldCheck className="h-3.5 w-3.5" /> Review in Approval Center
          </Link>
        </div>
      )}

      {/* 3-Pane Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Categorized Node Library */}
        <aside
          className={`${
            mobileTab === 'library' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-64 shrink-0 flex-col border-r border-borderc bg-surface-1`}
        >
          <div className="border-b border-borderc p-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
              <input
                type="text"
                value={nodeSearch}
                onChange={(e) => setNodeSearch(e.target.value)}
                placeholder="Search 13 node types..."
                className="w-full rounded-lg border border-borderc bg-surface-0 py-1.5 pl-8 pr-2.5 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <p className="mt-2 text-[10px] text-zinc-500">
              Drag onto canvas or click to insert
            </p>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-2.5">
            {CATEGORY_ORDER.map((catKey) => {
              const items = filteredDefs.filter((d) => d.category === catKey);
              if (items.length === 0) return null;
              const cat = NODE_CATEGORIES[catKey];
              return (
                <div key={catKey} className="space-y-1.5">
                  <p className="px-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                    {cat.label}
                  </p>
                  {items.map((def) => (
                    <div
                      key={def.type}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/reactflow', def.type);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() =>
                        addNodeAtPosition(def.type, {
                          x: 160 + (nodes.length % 4) * 60,
                          y: 120 + (nodes.length % 4) * 50
                        })
                      }
                      className="flex cursor-grab items-start gap-2.5 rounded-lg border border-borderc bg-surface-0 p-2.5 transition hover:border-indigo-500/50 active:cursor-grabbing"
                    >
                      <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-borderc bg-surface-1 ${cat.color}`}>
                        <NodeIcon type={def.type} className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-medium">{def.label}</p>
                        <p className="line-clamp-2 text-[10px] text-zinc-500">{def.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Canvas */}
        <div
          ref={reactFlowWrapper}
          className={`${mobileTab === 'canvas' ? 'flex' : 'hidden'} lg:flex flex-1 flex-col min-w-0`}
        >
          <div className="relative flex-1">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              defaultEdgeOptions={{ type: 'smoothstep' }}
              onNodesChange={(changes) => {
                if (changes.some((c) => c.type === 'remove' || c.type === 'position')) {
                  setIsDirty(true);
                }
                onNodesChange(changes);
              }}
              onEdgesChange={(changes) => {
                if (changes.some((c) => c.type === 'remove')) setIsDirty(true);
                onEdgesChange(changes);
              }}
              onConnect={onConnect}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onNodeClick={(_, node) => {
                setSelectedNodeId(node.id);
                if (window.innerWidth < 1024) setMobileTab('config');
              }}
              onPaneClick={() => setSelectedNodeId(null)}
              fitView
              deleteKeyCode={['Backspace', 'Delete']}
              multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
            >
              <Background gap={20} size={1} color="rgba(113,113,122,0.22)" />
              <Controls />
              <MiniMap className="hidden sm:block" />
            </ReactFlow>

            {!validationState.valid && validationState.errors?.length > 0 && (
              <div className="absolute left-3 top-3 z-10 max-w-xs rounded-xl border border-rose-500/40 bg-surface-1/95 p-3 text-[11px] text-rose-400 shadow-lg backdrop-blur">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" /> Validation Issues
                </div>
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {validationState.errors.slice(0, 4).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Collapsible Bottom Trace Drawer */}
          <div className="border-t border-borderc bg-surface-1">
            <button
              type="button"
              onClick={() => setLogsOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2 text-xs font-medium hover:bg-surface-2/60"
            >
              <span className="flex items-center gap-2">
                <span>Execution Output & Agent Trace</span>
                {lastExecution && (
                  <span className="rounded-full border border-borderc bg-surface-0 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                    {lastExecution.status} · {lastExecution.duration ?? 0}ms
                  </span>
                )}
              </span>
              {logsOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>

            {logsOpen && (
              <div className="max-h-64 overflow-y-auto border-t border-borderc p-3 space-y-3">
                {!lastExecution ? (
                  <p className="text-xs text-zinc-500">Click Execute to run this workflow and inspect node outputs.</p>
                ) : (
                  (lastExecution.results || []).map((step) => (
                    <div key={step.nodeId} className="rounded-lg border border-borderc bg-surface-0 p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold">
                          {step.nodeName || step.type}{' '}
                          <span className="font-mono text-[10px] text-zinc-500">({step.nodeId})</span>
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[10px]">
                          <span className="text-zinc-400">{step.duration ?? 0}ms</span>
                          <span
                            className={`rounded-full px-2 py-0.5 ${
                              step.status === 'success'
                                ? 'bg-emerald-500/10 text-emerald-400'
                                : step.status === 'skipped'
                                ? 'bg-zinc-500/10 text-zinc-400'
                                : step.status === 'waiting_approval'
                                ? 'bg-amber-500/10 text-amber-400'
                                : 'bg-rose-500/10 text-rose-400'
                            }`}
                          >
                            {step.status}
                          </span>
                        </div>
                      </div>

                      {step.output?.toolExecutions?.length > 0 && (
                        <div className="mb-2 space-y-1.5 rounded-md border border-indigo-500/20 bg-indigo-500/5 p-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
                            Agent Tool Calls ({step.output.totalToolCalls})
                          </p>
                          {step.output.toolExecutions.map((tc, i) => (
                            <div key={i} className="font-mono text-[11px] text-zinc-300">
                              <span className="text-indigo-300">{tc.name}</span>(
                              {JSON.stringify(tc.arguments)}) → {JSON.stringify(tc.result)}
                            </div>
                          ))}
                        </div>
                      )}

                      <JsonViewer data={step.error ? { error: step.error } : step.output} maxHeight="max-h-36" />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Node Inspector */}
        <aside
          className={`${
            mobileTab === 'config' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-80 shrink-0 flex-col border-l border-borderc bg-surface-1`}
        >
          <NodeConfigPanel
            node={selectedNode}
            onChange={handleNodeDataChange}
            onDelete={handleDeleteNode}
          />
        </aside>
      </div>

      {promptRunOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-borderc bg-surface-1 p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-borderc pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-zinc-100">Run Workflow with Custom Prompt</h3>
              </div>
              <button
                type="button"
                onClick={() => setPromptRunOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-surface-2 hover:text-zinc-100"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPromptRunOpen(false);
                executeMutation.mutate(runtimePrompt);
              }}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Describe Job, Experience, or Task Input
                </label>
                <textarea
                  rows={4}
                  value={runtimePrompt}
                  onChange={(e) => setRuntimePrompt(e.target.value)}
                  placeholder="Example: Find React & Next.js developer jobs for 1-3 years experience in Pune or Remote on LinkedIn, Naukri, and Wellfound."
                  className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                />
                <p className="mt-1 text-[10px] text-zinc-500">
                  Injected as <span className="font-mono text-zinc-400">userPrompt</span> for this execution without overwriting your saved trigger config.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPromptRunOpen(false)}
                  className="rounded-lg border border-borderc bg-surface-0 px-3 py-1.5 text-xs text-zinc-300 hover:bg-surface-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={executeMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  Run with Prompt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkflowBuilderPage() {
  return (
    <ReactFlowProvider>
      <BuilderCanvas />
    </ReactFlowProvider>
  );
}
