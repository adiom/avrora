'use client';

import { useMemo, useState } from 'react';
import type { AvroraInterest } from '@/lib/db/schema';

interface InterestsGraphProps {
  interests: AvroraInterest[];
}

const categoryColors: Record<string, string> = {
  technology: '#3b82f6',
  science: '#a855f7',
  art: '#ec4899',
  philosophy: '#6366f1',
  psychology: '#10b981',
  society: '#f97316',
  other: '#6b7280',
};

interface Node {
  id: string;
  label: string;
  category: string;
  interestLevel: number;
  x: number;
  y: number;
  relatedTopics: string[];
}

interface Edge {
  from: string;
  to: string;
}

/**
 * Простой граф интересов - каждый интерес это узел,
 * связи формируются через общие темы в relatedTopics
 */
export function InterestsGraph({ interests }: InterestsGraphProps) {
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const { nodes, edges } = useMemo(() => {
    // Создаем узлы
    const nodeList: Node[] = interests.map((interest, index) => {
      const angle = (index / interests.length) * Math.PI * 2;
      const radius = 200 + interest.interestLevel * 5; // Более интересные дальше от центра

      return {
        id: interest.id,
        label:
          interest.topic.length > 30
            ? `${interest.topic.slice(0, 27)}...`
            : interest.topic,
        category: interest.category,
        interestLevel: interest.interestLevel,
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        relatedTopics: interest.relatedTopics,
      };
    });

    // Создаем связи на основе общих тем
    const edgeList: Edge[] = [];
    const processed = new Set<string>();

    for (let i = 0; i < nodeList.length; i++) {
      for (let j = i + 1; j < nodeList.length; j++) {
        const node1 = nodeList[i];
        const node2 = nodeList[j];

        // Проверяем есть ли общие темы
        const commonTopics = node1.relatedTopics.filter((topic) =>
          node2.relatedTopics.includes(topic),
        );

        if (commonTopics.length > 0) {
          const edgeKey = [node1.id, node2.id].sort().join('-');
          if (!processed.has(edgeKey)) {
            edgeList.push({ from: node1.id, to: node2.id });
            processed.add(edgeKey);
          }
        }
      }
    }

    return { nodes: nodeList, edges: edgeList };
  }, [interests]);

  const viewBox = '-350 -350 700 700';

  const getNodeRadius = (interestLevel: number) => {
    return 8 + interestLevel * 1.5;
  };

  const handleNodeClick = (nodeId: string) => {
    setSelectedNode(selectedNode === nodeId ? null : nodeId);
  };

  const selectedNodeData = nodes.find((n) => n.id === selectedNode);
  const hoveredNodeData = nodes.find((n) => n.id === hoveredNode);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-white p-4">
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-gray-900">
            Граф интересов
          </h3>
          <p className="text-sm text-gray-600">
            Узлы — интересы, связи — общие темы. Размер узла = уровень интереса.
          </p>
        </div>

        <div className="flex justify-center">
          <svg
            width="600"
            height="600"
            viewBox={viewBox}
            className="border bg-gradient-to-br from-gray-50 to-blue-50"
          >
            {/* Рисуем связи */}
            <g className="edges">
              {edges.map((edge, index) => {
                const fromNode = nodes.find((n) => n.id === edge.from);
                const toNode = nodes.find((n) => n.id === edge.to);

                if (!(fromNode && toNode)) {
                  return null;
                }

                const isHighlighted =
                  selectedNode === edge.from ||
                  selectedNode === edge.to ||
                  hoveredNode === edge.from ||
                  hoveredNode === edge.to;

                return (
                  <line
                    key={`edge-${index}`}
                    x1={fromNode.x}
                    y1={fromNode.y}
                    x2={toNode.x}
                    y2={toNode.y}
                    stroke={isHighlighted ? '#3b82f6' : '#e5e7eb'}
                    strokeWidth={isHighlighted ? 2 : 1}
                    opacity={isHighlighted ? 0.8 : 0.3}
                  />
                );
              })}
            </g>

            {/* Рисуем узлы */}
            <g className="nodes">
              {nodes.map((node) => {
                const radius = getNodeRadius(node.interestLevel);
                const isSelected = selectedNode === node.id;
                const isHovered = hoveredNode === node.id;
                const isHighlighted = isSelected || isHovered;

                return (
                  <g key={node.id}>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={radius}
                      fill={categoryColors[node.category] || '#6b7280'}
                      stroke={isHighlighted ? '#1f2937' : 'white'}
                      strokeWidth={isHighlighted ? 3 : 2}
                      opacity={isHighlighted ? 1 : 0.8}
                      className="cursor-pointer transition-all"
                      onClick={() => handleNodeClick(node.id)}
                      onMouseEnter={() => setHoveredNode(node.id)}
                      onMouseLeave={() => setHoveredNode(null)}
                    />
                    {isHighlighted && (
                      <text
                        x={node.x}
                        y={node.y + radius + 15}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#1f2937"
                        className="pointer-events-none font-medium"
                      >
                        {node.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Центральная точка */}
            <circle cx="0" cy="0" r="3" fill="#9ca3af" opacity="0.5" />
          </svg>
        </div>

        {/* Легенда */}
        <div className="mt-4 flex flex-wrap justify-center gap-3 text-xs">
          {Object.entries(categoryColors).map(([category, color]) => (
            <div key={category} className="flex items-center gap-1">
              <div
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span className="text-gray-700">
                {category === 'technology'
                  ? 'Технологии'
                  : category === 'science'
                    ? 'Наука'
                    : category === 'art'
                      ? 'Искусство'
                      : category === 'philosophy'
                        ? 'Философия'
                        : category === 'psychology'
                          ? 'Психология'
                          : category === 'society'
                            ? 'Общество'
                            : 'Другое'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Детали выбранного узла */}
      {(selectedNodeData || hoveredNodeData) && (
        <div className="rounded-lg border bg-white p-4">
          <h4 className="mb-2 font-semibold text-gray-900">
            {(selectedNodeData || hoveredNodeData)?.label}
          </h4>
          <div className="space-y-1 text-sm text-gray-600">
            <p>
              Уровень интереса:{' '}
              {(selectedNodeData || hoveredNodeData)?.interestLevel}/10
            </p>
            <p>
              Связанные темы:{' '}
              {(selectedNodeData || hoveredNodeData)?.relatedTopics.length || 0}
            </p>
            {((selectedNodeData || hoveredNodeData)?.relatedTopics.length ??
              0) > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {(selectedNodeData || hoveredNodeData)?.relatedTopics
                  .slice(0, 5)
                  .map((topic, idx) => (
                    <span
                      key={idx}
                      className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
                    >
                      {topic}
                    </span>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
