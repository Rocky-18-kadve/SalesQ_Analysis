import React, { useState } from 'react';
import { CurrencyCode, RegionalMetric } from '../lib/types';
import { formatCurrency, formatPercent } from '../lib/formatters';

interface StateNode {
  state: string;
  region: string;
  x: number;
  y: number;
}

const INDIA_NODES: StateNode[] = [
  { state: 'Punjab', region: 'North', x: 184, y: 98 },
  { state: 'Delhi NCR', region: 'North', x: 214, y: 158 },
  { state: 'Uttar Pradesh', region: 'North', x: 274, y: 184 },
  { state: 'Rajasthan', region: 'West', x: 142, y: 196 },
  { state: 'Gujarat', region: 'West', x: 106, y: 266 },
  { state: 'Maharashtra', region: 'West', x: 162, y: 320 },
  { state: 'Assam', region: 'East', x: 396, y: 182 },
  { state: 'West Bengal', region: 'East', x: 344, y: 242 },
  { state: 'Odisha', region: 'East', x: 304, y: 294 },
  { state: 'Telangana', region: 'South', x: 224, y: 348 },
  { state: 'Karnataka', region: 'South', x: 174, y: 400 },
  { state: 'Tamil Nadu', region: 'South', x: 224, y: 448 },
  { state: 'Kerala', region: 'South', x: 174, y: 472 },
];

interface IndiaGeoMapProps {
  stateMetrics: RegionalMetric[];
  currency: CurrencyCode;
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
}

export function IndiaGeoMap({
  stateMetrics,
  currency,
  selectedRegion,
  onSelectRegion,
}: IndiaGeoMapProps) {
  const [hovered, setHovered] = useState<string | null>(null);

  const metricMap = new Map(stateMetrics.map((m) => [m.name, m]));
  const maxSales = Math.max(1, ...stateMetrics.map((m) => m.sales));
  const activeState = hovered ? metricMap.get(hovered) : null;

  return (
    <div className="relative flex flex-col items-center">
      <svg
        viewBox="0 0 470 525"
        role="img"
        aria-label="Interactive geographical sales map of India"
        className="w-full max-w-[440px] h-auto select-none"
      >
        {/* Subtle regional zone polygons for India silhouette */}
        <path
          d="M178,42 L226,56 L248,96 L278,128 L314,158 L352,162 L396,144 L434,174 L416,216 L382,216 L356,262 L322,306 L272,348 L244,412 L228,468 L192,502 L166,470 L144,414 L128,354 L94,296 L72,262 L106,232 L98,194 L142,146 L160,92 Z"
          className="fill-slate-100 stroke-slate-300 dark:fill-[#16243E] dark:stroke-slate-700"
          strokeWidth="1.5"
        />

        {/* Regional quadrant guide lines */}
        <line
          x1="110"
          y1="255"
          x2="370"
          y2="255"
          className="stroke-slate-200 dark:stroke-slate-700/60"
          strokeDasharray="4 4"
        />
        <line
          x1="245"
          y1="80"
          x2="245"
          y2="460"
          className="stroke-slate-200 dark:stroke-slate-700/60"
          strokeDasharray="4 4"
        />

        {/* Quadrant zone labels */}
        <text x="208" y="64" className="fill-slate-400 dark:fill-slate-500 text-[10px] font-medium">
          NORTH
        </text>
        <text x="64" y="324" className="fill-slate-400 dark:fill-slate-500 text-[10px] font-medium">
          WEST
        </text>
        <text x="380" y="246" className="fill-slate-400 dark:fill-slate-500 text-[10px] font-medium">
          EAST
        </text>
        <text x="258" y="424" className="fill-slate-400 dark:fill-slate-500 text-[10px] font-medium">
          SOUTH
        </text>

        {/* Interactive State Bubble Nodes */}
        {INDIA_NODES.map((node) => {
          const m = metricMap.get(node.state);
          const ratio = m ? Math.sqrt(m.sales / maxSales) : 0.15;
          const radius = Math.max(7, Math.round(7 + ratio * 19));
          const isSelectedRegion = selectedRegion !== 'All' && selectedRegion === node.region;
          const isHovered = hovered === node.state;
          const fill =
            !m || m.sales === 0
              ? '#94A3B8'
              : m.marginPct < 10
              ? '#DC2626'
              : m.marginPct < 18
              ? '#D97706'
              : '#0D9488';

          return (
            <g
              key={node.state}
              className="cursor-pointer"
              onMouseEnter={() => setHovered(node.state)}
              onMouseLeave={() => setHovered(null)}
              onClick={() =>
                onSelectRegion(selectedRegion === node.region ? 'All' : node.region)
              }
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={radius}
                fill={fill}
                fillOpacity={isHovered || isSelectedRegion ? 0.92 : 0.72}
                stroke={isHovered ? '#0F2544' : '#FFFFFF'}
                strokeWidth={isHovered ? 2.5 : 1.5}
              />
              <text
                x={node.x}
                y={node.y + radius + 11}
                textAnchor="middle"
                className="fill-slate-700 dark:fill-slate-300 text-[10px] font-medium pointer-events-none"
              >
                {node.state}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Interactive Hover Detail Strip */}
      <div className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-700/80 dark:bg-[#0B1324]">
        {activeState ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#0F2544] dark:text-white">
              {activeState.name} ({activeState.parent})
            </span>
            <span className="font-mono-tabular text-slate-700 dark:text-slate-200">
              Revenue: {formatCurrency(activeState.sales, currency, true)} · Profit:{' '}
              {formatCurrency(activeState.profit, currency, true)} · Margin:{' '}
              {formatPercent(activeState.marginPct)}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
            <span>Hover any state node for financial metrics · Click to filter by region</span>
            <span className="font-mono-tabular">
              Teal ≥18% · Amber 10–18% · Red &lt;10% margin
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
