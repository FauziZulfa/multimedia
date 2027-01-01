import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Calculator,
  ChevronRight,
  LayoutGrid,
  LineChart,
  ListTree,
  Lock,
  PieChart,
  Table2,
  X,
} from 'lucide-react';
import { DEFAULT_DATASETS } from '../data/defaults';
import { ChartViewMode, MeetingNumber, PageId, SampleDataset } from '../types';
import { computeStatistics, formatNumber } from '../utils/storage';
import { MeetingSwitcher } from './MeetingGate';

interface DataExplorationPageProps {
  activeMeeting: MeetingNumber;
  meeting2Unlocked: boolean;
  onSelectMeeting: (m: MeetingNumber) => void;
  onToggleMeeting2Unlock: (unlock: boolean) => void;
  datasets: SampleDataset[];
  activeDatasetId: string;
  onSelectDataset: (id: string) => void;
  onUpdateDataset: (updated: SampleDataset) => void;
  onNavigate: (page: PageId) => void;
}

const CHART_COLORS = [
  '#1e3a5f',
  '#d97706',
  '#0f766e',
  '#475569',
  '#9f1239',
  '#3730a3',
  '#0284c7',
];

function splitSvgLabel(label: string, maxChars = 11): string[] {
  const words = label.trim().split(/\s+/);
  if (label.length <= maxChars || words.length <= 1) return [label];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function clientPointToSvg(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  const rect = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  return {
    x: ((clientX - rect.left) / rect.width) * vb.width,
    y: ((clientY - rect.top) / rect.height) * vb.height,
  };
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSectorPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const delta = endDeg - startDeg;
  if (delta >= 359.99) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
  }
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = delta > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

function getStableScale(datasetId: string, currentEntries: { value: number }[]) {
  const base = DEFAULT_DATASETS.find((d) => d.id === datasetId);
  const source = base ? base.entries : currentEntries;
  const refMax = Math.max(...source.map((e) => e.value), 1);
  let step: number;
  if (refMax <= 10) step = 2;
  else if (refMax <= 20) step = 4;
  else if (refMax <= 40) step = 5;
  else if (refMax <= 60) step = 10;
  else step = 20;

  // Give generous headroom above the initial highest value so users can drag upward smoothly
  const max = Math.ceil((refMax * 1.15) / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + 0.001; v += step) {
    ticks.push(Number(v.toFixed(2)));
  }
  return { min: 0, max, step, ticks };
}

export function DataExplorationPage({
  activeMeeting,
  meeting2Unlocked,
  onSelectMeeting,
  onToggleMeeting2Unlock,
  datasets,
  activeDatasetId,
  onSelectDataset,
  onUpdateDataset,
  onNavigate,
}: DataExplorationPageProps) {
  const isP1 = activeMeeting === 1;
  const [viewMode, setViewMode] = useState<ChartViewMode>('table');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [misleadingBase, setMisleadingBase] = useState<44 | 0>(44);
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);

  // Interactive drag states
  const barSvgRef = useRef<SVGSVGElement | null>(null);
  const lineSvgRef = useRef<SVGSVGElement | null>(null);
  const pieSvgRef = useRef<SVGSVGElement | null>(null);
  const [draggingBarIdx, setDraggingBarIdx] = useState<number | null>(null);
  const [draggingLineIdx, setDraggingLineIdx] = useState<number | null>(null);
  const [draggingPieDivIdx, setDraggingPieDivIdx] = useState<number | null>(null);

  const stageTopRef = useRef<HTMLDivElement | null>(null);
  const simTopRef = useRef<HTMLDivElement | null>(null);

  const scrollToRef = (ref: React.RefObject<HTMLDivElement | null>) => {
    window.requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const visibleDatasets = datasets.filter((d) => d.meeting === activeMeeting);
  const dataset =
    visibleDatasets.find((d) => d.id === activeDatasetId) || visibleDatasets[0];
  const baseDataset = DEFAULT_DATASETS.find((d) => d.id === dataset.id);
  const displayContextNote = baseDataset ? baseDataset.contextNote : dataset.contextNote;

  const effectiveViewMode: ChartViewMode =
    isP1 && viewMode === 'stats' ? 'table' : viewMode;

  const stats = useMemo(
    () => computeStatistics(dataset.entries, Boolean(dataset.rawFrequencyMode)),
    [dataset.entries, dataset.rawFrequencyMode]
  );

  const orderedEntries = dataset.entries;

  const scale = useMemo(
    () => getStableScale(dataset.id, orderedEntries),
    [dataset.id, orderedEntries]
  );

  const updateEntryValue = (idx: number, nextVal: number) => {
    const clamped = Math.max(0, Number(nextVal.toFixed(1)));
    const nextEntries = orderedEntries.map((e, i) =>
      i === idx ? { ...e, value: clamped } : e
    );
    onUpdateDataset({ ...dataset, entries: nextEntries });
  };

  const selectedEntry =
    activeIndex !== null && orderedEntries[activeIndex]
      ? orderedEntries[activeIndex]
      : null;

  // Pie chart geometry & divider angles derived from live entry values
  const pieMeta = useMemo(() => {
    const total = stats.totalValue || 1;
    const cx = 170;
    const cy = 170;
    const r = 118;
    let cumulativeDeg = 0;

    const slices = orderedEntries.map((entry, idx) => {
      const ratio = entry.value / total;
      const size = ratio * 360;
      const start = cumulativeDeg;
      const end = idx === orderedEntries.length - 1 ? 360 : cumulativeDeg + size;
      cumulativeDeg = end;
      return {
        entry,
        idx,
        start,
        end,
        size: Number((end - start).toFixed(1)),
        pct: ratio * 100,
        color: CHART_COLORS[idx % CHART_COLORS.length],
        path: describeSectorPath(cx, cy, r, start, end),
      };
    });

    const dividers = slices.slice(0, -1).map((s) => s.end);
    return { cx, cy, r, slices, dividers, total };
  }, [orderedEntries, stats.totalValue]);

  const setPieDividerAngle = (divIdx: number, rawAngle: number) => {
    const minGap = 5;
    const prevBound = divIdx === 0 ? 0 : pieMeta.dividers[divIdx - 1];
    const nextBound =
      divIdx === pieMeta.dividers.length - 1 ? 360 : pieMeta.dividers[divIdx + 1];
    const clampedAngle = Math.max(
      prevBound + minGap,
      Math.min(nextBound - minGap, rawAngle)
    );

    const nextDividers = [...pieMeta.dividers];
    nextDividers[divIdx] = clampedAngle;

    const bounds = [0, ...nextDividers, 360];
    const total = pieMeta.total > 0 ? pieMeta.total : 100;
    const rawVals = bounds.slice(0, -1).map((start, i) => {
      const size = bounds[i + 1] - start;
      return (size / 360) * total;
    });

    const rounded = rawVals.map((v) => Number(v.toFixed(1)));
    const sumExceptLast = rounded.slice(0, -1).reduce((a, b) => a + b, 0);
    rounded[rounded.length - 1] = Math.max(
      0.1,
      Number((total - sumExceptLast).toFixed(1))
    );

    const nextEntries = orderedEntries.map((entry, idx) => ({
      ...entry,
      value: rounded[idx],
    }));
    onUpdateDataset({ ...dataset, entries: nextEntries });
  };

  // Shared SVG dimensions matching LKPD DiagramBuilders proportions
  const chartW = 560;
  const chartH = 320;
  const padL = 66;
  const padR = 20;
  const padT = 26;
  const padB = 60;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const valueToY = (v: number) => {
    const ratio = (v - scale.min) / Math.max(scale.max - scale.min, 1);
    return padT + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
  };

  const yToValue = (y: number) => {
    const ratio = (padT + plotH - y) / plotH;
    const raw = scale.min + ratio * (scale.max - scale.min);
    const clamped = Math.max(scale.min, Math.min(scale.max, raw));
    return Math.round(clamped);
  };

  // Read-only LKPD-style diagram metadata block
  const renderLockedAxisMeta = (includeScale: boolean, isLine = false) => (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wide text-slate-600">
          <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>Pengaturan diagram (terkunci sebagai contoh)</span>
        </p>
        {isLine && (
          <span className="text-[11px] font-semibold text-white bg-slate-900 px-2.5 py-1 rounded-md">
            Garis hubung: Aktif
          </span>
        )}
      </div>

      <div className={`grid grid-cols-1 ${includeScale ? 'sm:grid-cols-3' : ''} gap-2.5`}>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-600">Judul Diagram</span>
          <input
            type="text"
            value={dataset.title}
            disabled
            readOnly
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs sm:text-sm text-slate-700 cursor-not-allowed"
          />
        </label>
        {includeScale && (
          <>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600">
                Nama Sumbu Mendatar (X)
              </span>
              <input
                type="text"
                value={dataset.xLabel}
                disabled
                readOnly
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs sm:text-sm text-slate-700 cursor-not-allowed"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600">
                Nama Sumbu Tegak (Y)
              </span>
              <input
                type="text"
                value={dataset.yLabel}
                disabled
                readOnly
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs sm:text-sm text-slate-700 cursor-not-allowed"
              />
            </label>
          </>
        )}
      </div>

      {includeScale && (
        <div className="bg-white border border-slate-200 rounded-lg p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-end gap-2 sm:gap-3">
          <span className="text-[11px] font-semibold text-slate-600 sm:pb-1.5">
            Skala sumbu tegak:
          </span>
          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-end sm:gap-2.5">
            <label className="block sm:w-24">
              <span className="text-[11px] text-slate-500">Mulai dari</span>
              <input
                type="text"
                value={formatNumber(scale.min, 0)}
                disabled
                readOnly
                className="mt-0.5 w-full rounded-md border border-slate-200 bg-slate-100 px-2 py-1.5 text-xs font-mono text-slate-700 cursor-not-allowed"
              />
            </label>
            <label className="block sm:w-24">
              <span className="text-[11px] text-slate-500">Sampai</span>
              <input
                type="text"
                value={formatNumber(scale.max, 0)}
                disabled
                readOnly
                className="mt-0.5 w-full rounded-md border border-slate-200 bg-slate-100 px-2 py-1.5 text-xs font-mono text-slate-700 cursor-not-allowed"
              />
            </label>
            <label className="block sm:w-24">
              <span className="text-[11px] text-slate-500">Kelipatan</span>
              <input
                type="text"
                value={formatNumber(scale.step, 0)}
                disabled
                readOnly
                className="mt-0.5 w-full rounded-md border border-slate-200 bg-slate-100 px-2 py-1.5 text-xs font-mono text-slate-700 cursor-not-allowed"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );

  const renderFrequencyTable = () => (
    <div className="w-full">
      <table className="w-full text-left border-collapse text-xs sm:text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] sm:text-xs font-semibold text-slate-600">
            <th className="py-2.5 px-2.5 sm:px-4 break-words">{dataset.xLabel}</th>
            <th className="py-2.5 px-2 sm:px-4 text-right break-words">{dataset.yLabel}</th>
            {dataset.rawFrequencyMode ? (
              <th className="py-2.5 px-2 sm:px-4 text-right">f &times; x</th>
            ) : null}
            <th className="py-2.5 px-2 sm:px-4 text-right">Persen</th>
            {!dataset.rawFrequencyMode && (
              <th className="py-2.5 px-2.5 sm:px-4 text-right">Sudut</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {orderedEntries.map((entry, idx) => {
            const pct = stats.totalValue > 0 ? (entry.value / stats.totalValue) * 100 : 0;
            const deg = stats.totalValue > 0 ? (entry.value / stats.totalValue) * 360 : 0;
            const fx = Number(entry.label) * entry.value;
            const isHighlighted = activeIndex === idx;
            return (
              <tr
                key={entry.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex(isHighlighted ? null : idx)}
                className={`transition-colors cursor-pointer ${
                  isHighlighted ? 'bg-amber-50' : 'hover:bg-slate-50'
                }`}
              >
                <td className="py-2.5 px-2.5 sm:px-4 font-medium text-slate-900 break-words">
                  {entry.label}
                </td>
                <td className="py-2.5 px-2 sm:px-4 text-right font-mono tabular-nums text-slate-800">
                  {formatNumber(entry.value)}
                </td>
                {dataset.rawFrequencyMode && (
                  <td className="py-2.5 px-2 sm:px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatNumber(Number.isFinite(fx) ? fx : 0)}
                  </td>
                )}
                <td className="py-2.5 px-2 sm:px-4 text-right font-mono tabular-nums text-slate-600">
                  {formatNumber(pct, 1)}%
                </td>
                {!dataset.rawFrequencyMode && (
                  <td className="py-2.5 px-2.5 sm:px-4 text-right font-mono tabular-nums text-slate-600">
                    {formatNumber(deg, 1)}&deg;
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
            <td className="py-2.5 px-2.5 sm:px-4">Total</td>
            <td className="py-2.5 px-2 sm:px-4 text-right font-mono tabular-nums">
              {formatNumber(stats.totalValue)}
            </td>
            {dataset.rawFrequencyMode && (
              <td className="py-2.5 px-2 sm:px-4 text-right font-mono tabular-nums">
                {formatNumber(stats.freqWeightedSum || 0)}
              </td>
            )}
            <td className="py-2.5 px-2 sm:px-4 text-right font-mono tabular-nums">100%</td>
            {!dataset.rawFrequencyMode && (
              <td className="py-2.5 px-2.5 sm:px-4 text-right font-mono tabular-nums">360&deg;</td>
            )}
          </tr>
        </tfoot>
      </table>
    </div>
  );

  const renderBarChart = (showMeta = true) => {
    const slotW = plotW / Math.max(orderedEntries.length, 1);
    const barW = Math.min(slotW * 0.58, 68);

    const handleBarPointer = (idx: number, clientX: number, clientY: number) => {
      if (!barSvgRef.current) return;
      const pt = clientPointToSvg(barSvgRef.current, clientX, clientY);
      updateEntryValue(idx, yToValue(pt.y));
    };

    return (
      <div className="space-y-3 sm:space-y-4">
        {showMeta && renderLockedAxisMeta(true, false)}

        <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-4 space-y-2">
          <p className="text-center font-display text-sm sm:text-base font-semibold text-slate-900">
            {dataset.title}
          </p>
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-center">
            Tarik ujung atas batang berwarna oranye ke atas atau ke bawah untuk mengubah nilainya langsung.
          </p>

          <div className="w-full overflow-x-auto pb-1">
            <svg
              ref={barSvgRef}
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto min-w-[420px] sm:min-w-0 select-none"
              role="img"
              aria-label="Diagram batang interaktif"
            >
              {scale.ticks.map((t) => {
                const y = valueToY(t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke={t === scale.min ? '#334155' : '#e2e8f0'}
                      strokeWidth={t === scale.min ? 1.8 : 1}
                    />
                    <text
                      x={padL - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-600 text-[12px] font-mono tabular-nums"
                    >
                      {formatNumber(t, 0)}
                    </text>
                  </g>
                );
              })}

              {/* Y axis line */}
              <line
                x1={padL}
                y1={padT}
                x2={padL}
                y2={padT + plotH}
                stroke="#334155"
                strokeWidth={1.8}
              />

              {/* Y & X axis titles */}
              <text
                x={18}
                y={padT + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 18 ${padT + plotH / 2})`}
                className="fill-slate-800 text-[12px] font-semibold"
              >
                {dataset.yLabel}
              </text>
              <text
                x={padL + plotW / 2}
                y={chartH - 10}
                textAnchor="middle"
                className="fill-slate-800 text-[12px] font-semibold"
              >
                {dataset.xLabel}
              </text>

              {orderedEntries.map((entry, idx) => {
                const cx = padL + idx * slotW + slotW / 2;
                const x = cx - barW / 2;
                const topY = valueToY(entry.value);
                const barH = Math.max(0, padT + plotH - topY);
                const isDragging = draggingBarIdx === idx;
                const isHighlighted = activeIndex === idx;
                return (
                  <g key={entry.id}>
                    {/* Column drag track */}
                    <rect
                      x={x - 8}
                      y={padT}
                      width={barW + 16}
                      height={plotH}
                      fill="transparent"
                      className="cursor-ns-resize"
                      style={{ touchAction: 'none' }}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        (e.currentTarget as Element).setPointerCapture(e.pointerId);
                        setDraggingBarIdx(idx);
                        setActiveIndex(idx);
                        handleBarPointer(idx, e.clientX, e.clientY);
                      }}
                      onPointerMove={(e) => {
                        if (draggingBarIdx !== idx) return;
                        handleBarPointer(idx, e.clientX, e.clientY);
                      }}
                      onPointerUp={() => setDraggingBarIdx(null)}
                      onPointerCancel={() => setDraggingBarIdx(null)}
                    />

                    <rect
                      x={x}
                      y={topY}
                      width={barW}
                      height={barH}
                      rx={4}
                      fill={isDragging || isHighlighted ? '#d97706' : '#0f172a'}
                      className="pointer-events-none transition-colors"
                    />

                    {/* Draggable amber top handle */}
                    <g
                      className="cursor-ns-resize"
                      style={{ touchAction: 'none' }}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        (e.currentTarget as Element).setPointerCapture(e.pointerId);
                        setDraggingBarIdx(idx);
                        setActiveIndex(idx);
                        handleBarPointer(idx, e.clientX, e.clientY);
                      }}
                      onPointerMove={(e) => {
                        if (draggingBarIdx !== idx) return;
                        handleBarPointer(idx, e.clientX, e.clientY);
                      }}
                      onPointerUp={() => setDraggingBarIdx(null)}
                      onPointerCancel={() => setDraggingBarIdx(null)}
                    >
                      <rect
                        x={x}
                        y={topY - 6}
                        width={barW}
                        height={12}
                        rx={3}
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      />
                      <line
                        x1={cx - 10}
                        y1={topY}
                        x2={cx + 10}
                        y2={topY}
                        stroke="#78350f"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                      />
                    </g>

                    <text
                      x={cx}
                      y={Math.max(15, topY - 11)}
                      textAnchor="middle"
                      className="fill-slate-900 text-[12px] font-semibold font-mono tabular-nums pointer-events-none"
                    >
                      {formatNumber(entry.value)}
                    </text>

                    <text
                      x={cx}
                      y={padT + plotH + 20}
                      textAnchor="middle"
                      className="fill-slate-700 text-[11px] font-medium pointer-events-none"
                    >
                      {splitSvgLabel(entry.label).map((line, li) => (
                        <tspan key={li} x={cx} dy={li === 0 ? 0 : 13}>
                          {line}
                        </tspan>
                      ))}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <p className="sm:hidden text-[11px] text-slate-500 text-center">
            Geser diagram ke kanan atau kiri jika bagian samping belum terlihat penuh.
          </p>
        </div>

        {/* Read-only category chips (matches LKPD layout without allowing edits outside the diagram) */}
        {showMeta && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {orderedEntries.map((entry, idx) => (
              <div
                key={entry.id}
                className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="block text-[10px] font-mono text-slate-500">
                    Batang {idx + 1}
                  </span>
                  <span className="block text-xs font-semibold text-slate-800 break-words leading-snug">
                    {entry.label}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-slate-900 tabular-nums bg-white border border-slate-200 rounded px-2 py-1 shrink-0">
                  {formatNumber(entry.value)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderLineChart = (showMeta = true) => {
    const count = orderedEntries.length;
    const colX = (idx: number) =>
      count <= 1 ? padL + plotW / 2 : padL + (plotW / (count - 1)) * idx;

    const points = orderedEntries.map((entry, idx) => ({
      entry,
      idx,
      x: colX(idx),
      y: valueToY(entry.value),
    }));

    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');
    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x} ${padT + plotH} L ${points[0].x} ${padT + plotH} Z`
        : '';

    const nearestCol = (svgX: number) => {
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < count; i++) {
        const d = Math.abs(svgX - colX(i));
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      return best;
    };

    const handleGridClick = (e: React.MouseEvent<SVGSVGElement>) => {
      if (draggingLineIdx !== null || !lineSvgRef.current) return;
      const pt = clientPointToSvg(lineSvgRef.current, e.clientX, e.clientY);
      if (pt.x < padL - 20 || pt.x > chartW - padR + 20 || pt.y < padT - 14 || pt.y > padT + plotH + 14) {
        return;
      }
      const idx = nearestCol(pt.x);
      setActiveIndex(idx);
      updateEntryValue(idx, yToValue(pt.y));
    };

    const handleDotMove = (idx: number, clientX: number, clientY: number) => {
      if (!lineSvgRef.current) return;
      const pt = clientPointToSvg(lineSvgRef.current, clientX, clientY);
      updateEntryValue(idx, yToValue(pt.y));
    };

    return (
      <div className="space-y-3 sm:space-y-4">
        {showMeta && renderLockedAxisMeta(true, true)}

        <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-4 space-y-2">
          <p className="text-center font-display text-sm sm:text-base font-semibold text-slate-900">
            {dataset.title}
          </p>
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-center">
            Klik kisi-kisi atau seret titik oranye ke atas atau ke bawah untuk memindahkan nilainya langsung.
          </p>

          <div className="w-full overflow-x-auto pb-1">
            <svg
              ref={lineSvgRef}
              viewBox={`0 0 ${chartW} ${chartH}`}
              onClick={handleGridClick}
              className="w-full h-auto min-w-[420px] sm:min-w-0 select-none cursor-crosshair"
              role="img"
              aria-label="Kisi-kisi interaktif diagram garis"
            >
              {/* Horizontal grid lines */}
              {scale.ticks.map((t) => {
                const y = valueToY(t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke={t === scale.min ? '#334155' : '#e2e8f0'}
                      strokeWidth={t === scale.min ? 1.8 : 1}
                    />
                    <text
                      x={padL - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-600 text-[12px] font-mono tabular-nums"
                    >
                      {formatNumber(t, 0)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical grid lines */}
              {orderedEntries.map((entry, idx) => {
                const x = colX(idx);
                return (
                  <g key={entry.id}>
                    <line
                      x1={x}
                      y1={padT}
                      x2={x}
                      y2={padT + plotH}
                      stroke={idx === 0 ? '#334155' : '#e2e8f0'}
                      strokeWidth={idx === 0 ? 1.8 : 1}
                    />
                    <text
                      x={x}
                      y={padT + plotH + 20}
                      textAnchor="middle"
                      className="fill-slate-700 text-[11px] font-medium pointer-events-none"
                    >
                      {splitSvgLabel(entry.label).map((line, li) => (
                        <tspan key={li} x={x} dy={li === 0 ? 0 : 13}>
                          {line}
                        </tspan>
                      ))}
                    </text>
                  </g>
                );
              })}

              {/* Axis Titles */}
              <text
                x={18}
                y={padT + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 18 ${padT + plotH / 2})`}
                className="fill-slate-800 text-[12px] font-semibold"
              >
                {dataset.yLabel}
              </text>
              <text
                x={padL + plotW / 2}
                y={chartH - 10}
                textAnchor="middle"
                className="fill-slate-800 text-[12px] font-semibold"
              >
                {dataset.xLabel}
              </text>

              {areaPath && <path d={areaPath} fill="#d97706" fillOpacity={0.12} className="pointer-events-none" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  className="pointer-events-none"
                />
              )}

              {points.map(({ entry, idx, x, y }) => {
                const isDrag = draggingLineIdx === idx;
                const isActive = activeIndex === idx;
                return (
                  <g
                    key={entry.id}
                    style={{ touchAction: 'none' }}
                    className="cursor-ns-resize"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      (e.currentTarget as Element).setPointerCapture(e.pointerId);
                      setDraggingLineIdx(idx);
                      setActiveIndex(idx);
                    }}
                    onPointerMove={(e) => {
                      if (draggingLineIdx !== idx) return;
                      handleDotMove(idx, e.clientX, e.clientY);
                    }}
                    onPointerUp={() => setDraggingLineIdx(null)}
                    onPointerCancel={() => setDraggingLineIdx(null)}
                  >
                    <circle cx={x} cy={y} r={16} fill="transparent" />
                    <circle
                      cx={x}
                      cy={y}
                      r={isDrag || isActive ? 8.5 : 7}
                      fill={isDrag ? '#d97706' : '#f59e0b'}
                      stroke="#0f172a"
                      strokeWidth={2.2}
                    />
                    <text
                      x={x}
                      y={Math.max(15, y - 13)}
                      textAnchor="middle"
                      className="fill-slate-900 text-[12px] font-semibold font-mono tabular-nums pointer-events-none"
                    >
                      {formatNumber(entry.value)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <p className="sm:hidden text-[11px] text-slate-500 text-center">
            Geser diagram ke kanan atau kiri jika bagian samping belum terlihat penuh.
          </p>
        </div>

        {/* Read-only column summary chips */}
        {showMeta && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {orderedEntries.map((entry, idx) => (
              <div
                key={entry.id}
                className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="block text-[10px] font-mono text-slate-500">
                    K{idx + 1}
                  </span>
                  <span className="block text-xs font-semibold text-slate-800 break-words leading-snug">
                    {entry.label}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-slate-900 tabular-nums bg-white border border-slate-200 rounded px-2 py-1 shrink-0">
                  {formatNumber(entry.value)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderPieChart = (showMeta = true) => {
    const size = 340;
    const { cx, cy, r, slices, dividers } = pieMeta;

    const angleFromClient = (clientX: number, clientY: number) => {
      if (!pieSvgRef.current) return 0;
      const pt = clientPointToSvg(pieSvgRef.current, clientX, clientY);
      let deg = (Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      return deg;
    };

    return (
      <div className="space-y-3 sm:space-y-4">
        {showMeta && renderLockedAxisMeta(false, false)}

        <div className={`grid grid-cols-1 ${showMeta ? 'lg:grid-cols-12' : ''} gap-4 sm:gap-5 items-center`}>
          <div className={`${showMeta ? 'lg:col-span-6' : ''} bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex flex-col items-center space-y-2`}>
            <p className="text-center font-display text-sm sm:text-base font-semibold text-slate-900">
              {dataset.title}
            </p>
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-center w-full">
              Tarik bulatan oranye seperti jarum jam untuk mengatur sudut juring langsung di lingkaran.
            </p>

            <svg
              ref={pieSvgRef}
              viewBox={`0 0 ${size} ${size}`}
              className="w-full max-w-[280px] sm:max-w-[310px] h-auto select-none"
              role="img"
              aria-label="Diagram lingkaran interaktif"
            >
              {/* Outer protractor ticks */}
              {Array.from({ length: 24 }, (_, idx) => {
                const deg = idx * 15;
                const isMajor = deg % 90 === 0;
                const inner = polarToCartesian(cx, cy, r + 4, deg);
                const outer = polarToCartesian(cx, cy, isMajor ? r + 14 : r + 9, deg);
                return (
                  <line
                    key={deg}
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    stroke={isMajor ? '#475569' : '#cbd5e1'}
                    strokeWidth={isMajor ? 1.8 : 1}
                  />
                );
              })}

              {/* Reference angles */}
              {[
                { deg: 0, text: '0°', dy: -22, dx: 0 },
                { deg: 90, text: '90°', dy: 4, dx: 27 },
                { deg: 180, text: '180°', dy: 28, dx: 0 },
                { deg: 270, text: '270°', dy: 4, dx: -30 },
              ].map((m) => {
                const p = polarToCartesian(cx, cy, r, m.deg);
                return (
                  <text
                    key={m.deg}
                    x={p.x + m.dx}
                    y={p.y + m.dy}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {m.text}
                  </text>
                );
              })}

              {/* Sectors */}
              {slices.map((s) => {
                const midDeg = (s.start + s.end) / 2;
                const labelPos = polarToCartesian(cx, cy, r * 0.58, midDeg);
                const isActive = activeIndex === s.idx;
                return (
                  <g key={s.entry.id}>
                    <path
                      d={s.path}
                      fill={s.color}
                      stroke="#ffffff"
                      strokeWidth={2}
                      opacity={activeIndex === null || isActive ? 0.94 : 0.55}
                      onClick={() => setActiveIndex(isActive ? null : s.idx)}
                      className="cursor-pointer"
                    />
                    {s.size >= 24 && (
                      <g className="pointer-events-none">
                        <text
                          x={labelPos.x}
                          y={labelPos.y - 3}
                          textAnchor="middle"
                          className="fill-white text-[11px] font-mono font-bold"
                        >
                          {formatNumber(s.size, 0)}&deg;
                        </text>
                        <text
                          x={labelPos.x}
                          y={labelPos.y + 11}
                          textAnchor="middle"
                          className="fill-white/90 text-[10px] font-mono"
                        >
                          {formatNumber(s.pct, 0)}%
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Fixed 0° reference line */}
              <line x1={cx} y1={cy} x2={cx} y2={cy - r} stroke="#0f172a" strokeWidth={2.5} />
              <circle cx={cx} cy={cy - r} r={4} fill="#0f172a" />

              {/* Draggable clock-hand divider lines */}
              {dividers.map((deg, idx) => {
                const tip = polarToCartesian(cx, cy, r, deg);
                const isDrag = draggingPieDivIdx === idx;
                return (
                  <g
                    key={idx}
                    style={{ touchAction: 'none' }}
                    className="cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      (e.currentTarget as Element).setPointerCapture(e.pointerId);
                      setDraggingPieDivIdx(idx);
                      setActiveIndex(idx);
                      setPieDividerAngle(idx, angleFromClient(e.clientX, e.clientY));
                    }}
                    onPointerMove={(e) => {
                      if (draggingPieDivIdx !== idx) return;
                      setPieDividerAngle(idx, angleFromClient(e.clientX, e.clientY));
                    }}
                    onPointerUp={() => setDraggingPieDivIdx(null)}
                    onPointerCancel={() => setDraggingPieDivIdx(null)}
                  >
                    <line x1={cx} y1={cy} x2={tip.x} y2={tip.y} stroke="transparent" strokeWidth={18} />
                    <line
                      x1={cx}
                      y1={cy}
                      x2={tip.x}
                      y2={tip.y}
                      stroke={isDrag ? '#fbbf24' : '#f59e0b'}
                      strokeWidth={3}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={tip.x}
                      cy={tip.y}
                      r={isDrag ? 12 : 10.5}
                      fill="#f59e0b"
                      stroke="#0f172a"
                      strokeWidth={2.2}
                    />
                  </g>
                );
              })}

              <circle cx={cx} cy={cy} r={6} fill="#0f172a" stroke="#ffffff" strokeWidth={2} />
            </svg>
            <p className="text-[11px] text-slate-500 text-center">
              Garis hitam di atas (0&deg;) adalah garis awal tetap.
            </p>
          </div>

          <div className={`${showMeta ? 'lg:col-span-6' : ''} space-y-2`}>
            {slices.map((s) => (
              <div
                key={s.entry.id}
                onMouseEnter={() => setActiveIndex(s.idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex(activeIndex === s.idx ? null : s.idx)}
                className={`border rounded-lg p-3 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  activeIndex === s.idx
                    ? 'bg-amber-50 border-amber-300'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-900 break-words leading-snug">
                      {s.entry.label}
                    </span>
                    <span className="block text-[11px] font-mono text-slate-600 tabular-nums">
                      {formatNumber(s.entry.value)} {dataset.unit}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                  {formatNumber(s.size, 0)}&deg; · {formatNumber(s.pct, 0)}%
                </span>
              </div>
            ))}
            <p className="text-[11px] text-slate-500 font-mono text-right tabular-nums">
              Total sudut: 360&deg; (100%)
            </p>
          </div>
        </div>
      </div>
    );
  };

  const renderStatsView = () => {
    const displayMean = dataset.rawFrequencyMode ? stats.freqMean || 0 : stats.mean;
    const displayMedian = dataset.rawFrequencyMode ? stats.freqMedian || 0 : stats.median;
    const displayModeText = dataset.rawFrequencyMode
      ? `${(stats.freqModeLabels || []).join(', ')} (frekuensi tertinggi: ${stats.max?.value || 0} ${dataset.unit})`
      : stats.repeatedValueModes.length > 0
      ? stats.repeatedValueModes
          .map((r) => `${formatNumber(r.value)} (muncul ${r.count}×)`)
          .join(', ')
      : 'Tidak ada modus (semua nilai muncul 1 kali)';

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50 overflow-hidden">
          <div className="p-5">
            <p className="text-xs text-slate-500">Mean (Rata-rata)</p>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
              {formatNumber(displayMean)}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500">Median (Nilai Tengah)</p>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
              {formatNumber(displayMedian)}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500">Modus</p>
            <p className="font-display text-lg font-semibold text-slate-900 mt-1">
              {dataset.rawFrequencyMode
                ? (stats.freqModeLabels || []).join(', ')
                : stats.repeatedValueModes.length > 0
                ? stats.repeatedValueModes.map((r) => formatNumber(r.value)).join(', ')
                : 'Tidak ada'}
            </p>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-2 text-sm text-slate-700">
          {dataset.rawFrequencyMode ? (
            <>
              <p className="font-semibold text-slate-900">Langkah hitung tabel frekuensi</p>
              <p className="font-mono text-xs sm:text-sm tabular-nums">
                Total &Sigma;(f &middot; x) = {formatNumber(stats.freqWeightedSum || 0)} · Total frekuensi (&Sigma;f) = {formatNumber(stats.freqTotalData || 0)}
              </p>
              <p className="font-mono text-xs sm:text-sm tabular-nums">
                Mean = {formatNumber(stats.freqWeightedSum || 0)} / {formatNumber(stats.freqTotalData || 0)} = {formatNumber(displayMean)}
              </p>
              <p className="text-xs text-slate-600">Modus: {displayModeText}</p>
            </>
          ) : (
            <>
              <p className="font-semibold text-slate-900">Data terurut &amp; langkah hitung</p>
              <p className="font-mono text-xs sm:text-sm tabular-nums">
                [{stats.sortedValues.map((v) => formatNumber(v)).join(', ')}]
              </p>
              <p className="font-mono text-xs sm:text-sm tabular-nums">
                Mean = {formatNumber(stats.totalValue)} / {stats.countCategories} = {formatNumber(displayMean)}
              </p>
              <p className="text-xs text-slate-600">Modus: {displayModeText}</p>
            </>
          )}
        </div>
      </div>
    );
  };

  // Interactive misleading chart simulator (neutral sandbox example separate from LKPD)
  const renderMisleadingSimulator = () => {
    const minY = misleadingBase;
    const maxY = 52;
    const span = maxY - minY;
    const w = 460;
    const h = 230;
    const pL = 48;
    const pB = 34;
    const pT = 24;
    const pW = w - pL - 24;
    const pH = h - pT - pB;
    const values = [
      { label: 'Bulan lalu', val: 46 },
      { label: 'Bulan ini', val: 50 },
    ];
    const tickStep = minY === 44 ? [44, 46, 48, 50, 52] : [0, 10, 20, 30, 40, 50];

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-amber-700 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Simulasi Grafik Menyesatkan</span>
            </p>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 mt-1">
              Pengunjung Kantin: Sumbu dari 44 vs Sumbu dari 0
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Data aslinya sama (46 ke 50 pengunjung, naik 4 orang atau &asymp; 8,7%). Coba ubah titik awal sumbu tegak untuk melihat perbedaan tampilannya.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-stretch sm:self-start shrink-0">
            <button
              type="button"
              onClick={() => setMisleadingBase(44)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap min-h-[36px] ${
                misleadingBase === 44 ? 'bg-red-700 text-white' : 'text-slate-700'
              }`}
            >
              Sumbu dari 44
            </button>
            <button
              type="button"
              onClick={() => setMisleadingBase(0)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap min-h-[36px] ${
                misleadingBase === 0 ? 'bg-emerald-700 text-white' : 'text-slate-700'
              }`}
            >
              Sumbu dari 0 (Jujur)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 border border-slate-200 rounded-xl p-3 sm:p-4 bg-slate-50 overflow-x-auto">
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto min-w-[340px] sm:min-w-0">
              {tickStep.map((tk) => {
                const y = pT + pH * (1 - (tk - minY) / span);
                return (
                  <g key={tk}>
                    <line x1={pL} y1={y} x2={w - 24} y2={y} stroke={tk === minY ? '#475569' : '#cbd5e1'} strokeWidth={tk === minY ? 1.5 : 1} />
                    <text x={pL - 8} y={y + 4} textAnchor="end" className="fill-slate-600 text-[12px] font-mono tabular-nums">
                      {tk}
                    </text>
                  </g>
                );
              })}
              {values.map((item, i) => {
                const barW = 86;
                const x = pL + (i === 0 ? pW * 0.25 : pW * 0.72) - barW / 2;
                const barH = Math.max(((item.val - minY) / span) * pH, 2);
                const y = pT + pH - barH;
                return (
                  <g key={item.label}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={5}
                      fill={misleadingBase === 44 ? '#b91c1c' : '#0f766e'}
                    />
                    <text x={x + barW / 2} y={y - 7} textAnchor="middle" className="fill-slate-900 font-mono text-[13px] font-semibold tabular-nums">
                      {item.val}
                    </text>
                    <text x={x + barW / 2} y={pT + pH + 21} textAnchor="middle" className="fill-slate-700 text-[13px]">
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="md:col-span-5 space-y-3 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">
              {misleadingBase === 44
                ? 'Tampilan Menyesatkan (Sumbu Dipotong)'
                : 'Tampilan Jujur (Sumbu Dimulai dari 0)'}
            </p>
            <p className="leading-relaxed">
              {misleadingBase === 44
                ? 'Karena sumbu tegak dimulai dari 44, batang 50 tampak jauh lebih tinggi (3 kali lipat) dari batang 46 — padahal selisihnya hanya 4 orang.'
                : 'Saat sumbu dimulai dari 0, terlihat jelas bahwa kenaikan pengunjung dari 46 ke 50 sebenarnya cukup kecil dan wajar.'}
            </p>
            <p className="font-mono text-xs bg-slate-100 rounded-lg px-3 py-2 tabular-nums">
              Perubahan = (50 − 46) / 46 &times; 100% &asymp; 8,7%
            </p>
          </div>
        </div>
      </div>
    );
  };

  const viewTabs: { id: ChartViewMode; label: string; icon: typeof BarChart3 }[] = [
    { id: 'table', label: 'Tabel', icon: Table2 },
    { id: 'bar', label: 'Batang', icon: BarChart3 },
    { id: 'line', label: 'Garis', icon: LineChart },
    { id: 'pie', label: 'Lingkaran', icon: PieChart },
    ...(!isP1 ? [{ id: 'stats' as ChartViewMode, label: 'Mean/Median/Modus', icon: Calculator }] : []),
    { id: 'compare', label: 'Bandingkan', icon: LayoutGrid },
  ];

  const activeViewIdx = Math.max(
    0,
    viewTabs.findIndex((t) => t.id === effectiveViewMode)
  );
  const activeViewMeta = viewTabs[activeViewIdx] || viewTabs[0];

  const jumpToDataTarget = (
    targetMeeting: MeetingNumber,
    targetDatasetId?: string,
    targetView: ChartViewMode = 'table',
    focusSim = false
  ) => {
    if (targetMeeting === 2 && !meeting2Unlocked) {
      onSelectMeeting(2);
      setNavDrawerOpen(false);
      return;
    }
    if (targetMeeting !== activeMeeting) {
      onSelectMeeting(targetMeeting);
    }
    if (targetDatasetId) {
      onSelectDataset(targetDatasetId);
    }
    setActiveIndex(null);
    setViewMode(targetView);
    setNavDrawerOpen(false);
    scrollToRef(focusSim ? simTopRef : stageTopRef);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-4 space-y-4 sm:space-y-5 animate-panel-in">
      {/* Sticky quick-jump location bar */}
      <div className="sticky top-16 z-30 -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 py-2 bg-white/95 backdrop-blur-sm border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 text-[11px] sm:text-xs font-mono text-slate-600 min-w-0">
            <span className="font-bold text-slate-900">P{activeMeeting}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-bold text-amber-800 break-words">{dataset.title}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-700 font-semibold">{activeViewMeta.label}</span>
          </div>

          <button
            type="button"
            onClick={() => setNavDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer shrink-0 min-h-[34px]"
          >
            <ListTree className="w-3.5 h-3.5 text-amber-400" />
            <span>Peta Data</span>
          </button>
        </div>
      </div>

      {/* UNIFIED LEVEL 1: Pertemuan Frame */}
      <div className="space-y-0">
        {/* Level 1 Tabs: Pertemuan 1 / Pertemuan 2 */}
        <MeetingSwitcher
          activeMeeting={activeMeeting}
          meeting2Unlocked={meeting2Unlocked}
          onSelectMeeting={(m) => {
            onSelectMeeting(m);
            setActiveIndex(null);
            setViewMode('table');
          }}
          onToggleUnlock={onToggleMeeting2Unlock}
        />

        {/* Outer Pertemuan Container wrapping everything in this meeting */}
        <div className="mt-3 rounded-2xl border-2 border-slate-300 bg-slate-100/80 p-2.5 sm:p-5 lg:p-6 space-y-5">
          {/* Pertemuan Header (Reset dataset button removed) */}
          <div className="border-b border-slate-200 pb-4">
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-700">
              Pertemuan {activeMeeting} · {isP1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-0.5">
              Data Exploration
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              {isP1
                ? 'Coba berbagai bentuk penyajian data memakai dua contoh latihan sederhana sebelum mengerjakan LKPD.'
                : 'Pelajari cara menghitung mean, median, dan modus pada contoh latihan serta uji pengaruh sumbu tegak yang dipotong pada grafik.'}
            </p>
          </div>

          {/* UNIFIED LEVEL 2: Side-by-side Dataset Folder Tabs fused into Visualization Sheet */}
          <div ref={stageTopRef} className="scroll-mt-32">
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500" />
              <span>Pilih Contoh Data Pertemuan {activeMeeting}</span>
            </p>

            {/* Always side-by-side (2 columns even on phones!) */}
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
              {visibleDatasets.map((d) => {
                const active = d.id === dataset.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      onSelectDataset(d.id);
                      setActiveIndex(null);
                    }}
                    className={`relative text-left p-2.5 sm:p-4 rounded-t-xl border transition-all cursor-pointer flex flex-col justify-between min-h-[76px] min-w-0 ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 border-b-0 z-10 shadow-sm'
                        : 'bg-white text-slate-900 border-slate-300 border-b-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-1 rounded-t-xl bg-amber-400"
                      />
                    )}
                    <div className="pt-0.5 min-w-0">
                      <span className={`font-mono text-[10px] font-bold uppercase tracking-wide ${active ? 'text-amber-400' : 'text-slate-500'}`}>
                        {active ? 'Aktif' : 'Contoh'}
                      </span>
                      <h2 className="font-display text-xs sm:text-base font-semibold mt-1 leading-snug break-words">
                        {d.title}
                      </h2>
                    </div>
                    <p className={`text-[11px] sm:text-xs mt-1.5 leading-snug break-words ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                      {d.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Visualization Sheet — visually fused directly beneath the dataset tabs */}
            <div className="bg-white border border-slate-900/20 rounded-b-2xl overflow-hidden shadow-sm">
              {/* Compact Navy Dataset Header */}
              <div className="bg-slate-900 text-white border-l-4 border-l-amber-400 px-4 sm:px-6 py-4 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold">
                    {dataset.title}
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                    {displayContextNote} · Total:{' '}
                    <span className="font-mono tabular-nums font-semibold text-amber-300">
                      {formatNumber(stats.totalValue)} {dataset.unit}
                    </span>
                  </p>
                </div>
                {selectedEntry && (
                  <div className="font-mono text-xs tabular-nums text-slate-950 bg-amber-400 font-semibold px-3 py-1 rounded-md">
                    {selectedEntry.label}: {formatNumber(selectedEntry.value)}
                  </div>
                )}
              </div>

              {/* View Mode Tabs (Tabel default, Bandingkan last) */}
              <div className="p-2.5 sm:px-5 bg-slate-200/80 border-b border-slate-300">
                <div
                  role="tablist"
                  aria-label="Pilih bentuk penyajian"
                  className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5"
                >
                  {viewTabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = effectiveViewMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setViewMode(tab.id)}
                        className={`inline-flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-all cursor-pointer min-h-[38px] ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 border-b-[3px] border-b-amber-400 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300/80 hover:text-slate-950 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="leading-tight break-words">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active View Content */}
              <div className="p-2.5 sm:p-6 space-y-5">
                {effectiveViewMode === 'table' && (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    {renderFrequencyTable()}
                  </div>
                )}
                {effectiveViewMode === 'bar' && renderBarChart(true)}
                {effectiveViewMode === 'line' && renderLineChart(true)}
                {effectiveViewMode === 'pie' && renderPieChart(true)}
                {effectiveViewMode === 'stats' && !isP1 && renderStatsView()}
                {effectiveViewMode === 'compare' && (
                  <div className="space-y-4 sm:space-y-5">
                    {renderLockedAxisMeta(true, Boolean(dataset.isNumericCategory))}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
                      <div className="lg:col-span-7">
                        <p className="text-xs font-semibold text-slate-700 mb-2 px-1">
                          {dataset.isNumericCategory ? 'Diagram Garis' : 'Diagram Batang'}
                        </p>
                        {dataset.isNumericCategory
                          ? renderLineChart(false)
                          : renderBarChart(false)}
                      </div>
                      <div className="lg:col-span-5">
                        <p className="text-xs font-semibold text-slate-700 mb-2 px-1">
                          {dataset.isNumericCategory ? 'Diagram Batang' : 'Diagram Lingkaran'}
                        </p>
                        {dataset.isNumericCategory
                          ? renderBarChart(false)
                          : renderPieChart(false)}
                      </div>
                    </div>
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      {renderFrequencyTable()}
                    </div>
                  </div>
                )}

                {/* Smart Prev / Next View Buttons */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={activeViewIdx === 0}
                    onClick={() => {
                      setViewMode(viewTabs[activeViewIdx - 1].id);
                      scrollToRef(stageTopRef);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer min-h-[38px]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                    <span>{activeViewIdx > 0 ? viewTabs[activeViewIdx - 1].label : 'Sebelumnya'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeViewIdx === viewTabs.length - 1}
                    onClick={() => {
                      setViewMode(viewTabs[activeViewIdx + 1].id);
                      scrollToRef(stageTopRef);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-amber-400 rounded-lg hover:bg-amber-300 disabled:opacity-40 disabled:bg-slate-100 disabled:text-slate-400 cursor-pointer min-h-[38px]"
                  >
                    <span>{activeViewIdx < viewTabs.length - 1 ? viewTabs[activeViewIdx + 1].label : 'Selesai'}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Misleading Axis Simulator (Pertemuan 2) inside Pertemuan 2 container */}
          {!isP1 && (
            <div ref={simTopRef} className="scroll-mt-32">
              {renderMisleadingSimulator()}
            </div>
          )}

          {/* Bottom Next Step */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs sm:text-sm text-slate-600">
              {isP1
                ? 'Sudah paham fitur tabel dan diagram? Buka LKPD Pertemuan 1 (Misi 1, 2, dan 3).'
                : 'Sudah mencoba simulasi dan perhitungan? Lanjutkan ke LKPD Pertemuan 2 (Misi 4, 5, dan 6).'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('mission')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              <span>Buka Detective Mission</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Sheet / Modal: Peta Data Quick Navigator */}
      {navDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Peta navigasi eksplorasi data"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setNavDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[85vh] flex flex-col overflow-hidden animate-panel-in border border-slate-200 shadow-2xl">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                  Peta Navigasi Eksplorasi
                </p>
                <h2 className="font-display text-base font-bold mt-0.5">
                  Pindah Pertemuan, Data, atau Tampilan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setNavDrawerOpen(false)}
                aria-label="Tutup peta data"
                className="w-9 h-9 rounded-lg border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
              {([1, 2] as MeetingNumber[]).map((mNum) => {
                const locked = mNum === 2 && !meeting2Unlocked;
                const list = datasets.filter((d) => d.meeting === mNum);
                const mViews: { id: ChartViewMode; label: string }[] = [
                  { id: 'table', label: 'Tabel' },
                  { id: 'bar', label: 'Batang' },
                  { id: 'line', label: 'Garis' },
                  { id: 'pie', label: 'Lingkaran' },
                  ...(mNum === 2 ? [{ id: 'stats' as ChartViewMode, label: 'Mean/Median/Modus' }] : []),
                  { id: 'compare', label: 'Bandingkan' },
                ];
                return (
                  <div
                    key={mNum}
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      activeMeeting === mNum
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-amber-700">
                          {locked && <Lock className="w-3 h-3" />}
                          <span>Pertemuan {mNum}</span>
                        </span>
                        <h3 className="font-display text-sm font-bold text-slate-900">
                          {mNum === 1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
                        </h3>
                      </div>
                      {locked && (
                        <span className="text-[11px] font-medium text-slate-500">
                          Terkunci
                        </span>
                      )}
                    </div>

                    {!locked && (
                      <div className="border-l-2 border-slate-300 pl-3 space-y-3">
                        <div className="grid grid-cols-2 gap-1.5">
                          {list.map((d) => {
                            const activeNow = activeMeeting === mNum && dataset.id === d.id;
                            return (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => jumpToDataTarget(mNum, d.id, 'table')}
                                className={`text-left px-2.5 py-2 rounded-lg border text-xs font-semibold leading-snug break-words cursor-pointer ${
                                  activeNow
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {d.title}
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          {mViews.map((v) => {
                            const activeNow = activeMeeting === mNum && effectiveViewMode === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => jumpToDataTarget(mNum, undefined, v.id)}
                                className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                                  activeNow
                                    ? 'bg-amber-400 text-slate-950 border-amber-500'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {v.label}
                              </button>
                            );
                          })}
                        </div>

                        {mNum === 2 && (
                          <button
                            type="button"
                            onClick={() => jumpToDataTarget(2, undefined, effectiveViewMode, true)}
                            className="w-full text-left px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer flex items-center gap-2"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>Simulasi Grafik Menyesatkan</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
