import React from 'react';
import NodeIcon from './NodeIcon';
import { getNodeDefinition, NODE_CATEGORIES } from '../data/nodeDefinitions';

/**
 * Renders a crisp miniature SVG + node-pill DAG preview from template nodes & edges.
 */
export default function TemplateMiniGraph({ nodes = [], edges = [] }) {
  if (nodes.length === 0) return null;

  const minX = Math.min(...nodes.map((n) => n.position?.x ?? 0));
  const maxX = Math.max(...nodes.map((n) => n.position?.x ?? 0)) || 1;
  const minY = Math.min(...nodes.map((n) => n.position?.y ?? 0));
  const maxY = Math.max(...nodes.map((n) => n.position?.y ?? 0)) || 1;

  const spanX = Math.max(maxX - minX, 200);
  const spanY = Math.max(maxY - minY, 80);

  const mapPoint = (pos = { x: 0, y: 0 }) => ({
    x: 34 + ((pos.x - minX) / spanX) * 232,
    y: nodes.every((n) => n.position?.y === minY)
      ? 48
      : 22 + ((pos.y - minY) / spanY) * 52
  });

  const nodePos = new Map(nodes.map((n) => [n.id, mapPoint(n.position)]));

  return (
    <div className="relative h-24 w-full overflow-hidden rounded-lg border border-borderc bg-surface-0 bg-grid-subtle">
      <svg viewBox="0 0 300 96" className="h-full w-full" aria-hidden="true">
        {edges.map((edge) => {
          const from = nodePos.get(edge.source);
          const to = nodePos.get(edge.target);
          if (!from || !to) return null;
          const midX = (from.x + to.x) / 2;
          const strokeColor =
            edge.sourceHandle === 'true'
              ? '#34d399'
              : edge.sourceHandle === 'false'
              ? '#fb7185'
              : '#6366f1';
          return (
            <path
              key={edge.id}
              d={`M ${from.x + 12} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x - 12} ${to.y}`}
              fill="none"
              stroke={strokeColor}
              strokeOpacity="0.55"
              strokeWidth="1.6"
            />
          );
        })}
      </svg>

      {nodes.map((node) => {
        const pt = nodePos.get(node.id);
        const def = getNodeDefinition(node.type);
        const cat = NODE_CATEGORIES[def.category] || NODE_CATEGORIES.logic;
        return (
          <div
            key={node.id}
            style={{
              left: `${(pt.x / 300) * 100}%`,
              top: `${(pt.y / 96) * 100}%`
            }}
            title={node.data?.label || def.label}
            className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg border border-borderc bg-surface-1 shadow-sm ${cat.color}`}
          >
            <NodeIcon type={node.type} className="h-3.5 w-3.5" />
          </div>
        );
      })}
    </div>
  );
}
