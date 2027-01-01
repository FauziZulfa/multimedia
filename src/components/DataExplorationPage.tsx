import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calculator,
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
  '#1B5E9A',
  '#2A72B5',
  '#4A8CC7',
  '#7EB0DF',
  '#3A5673',
  '#2B4C6F',
  '#5D99CE',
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

  // Give headroom above initial peak so students can drag upward smoothly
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

  // Interactive drag states (direct manipulation on SVG)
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

  // Shared SVG dimensions
  const chartW = 560;
  const chartH = 320;
  const padL = 62;
  const padR = 20;
  const padT = 28;
  const padB = 62;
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

  const renderFrequencyTable = () => (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
        <thead>
          <tr className="border-b border-[#C2D6EA] text-[11px] sm:text-xs font-semibold text-[#455870]">
            <th className="py-2.5 px-2.5 sm:px-4 break-words">{dataset.xLabel}</th>
            <th className="py-2.5 px-2 sm:px-4 text-right break-words">{dataset.yLabel}</th>
            {dataset.rawFrequencyMode ? (
              <th className="py-2.5 px-2 sm:px-4 text-right">f &times; x</th>
            ) : null}
            <th className="py-2.5 px-2 sm:px-4 text-right">%</th>
            {!dataset.rawFrequencyMode && (
              <th className="py-2.5 px-2.5 sm:px-4 text-right">Sudut</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#CFE2F5]">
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
                  isHighlighted ? 'bg-[#D4E7FA]' : 'hover:bg-[#EAF3FC]'
                }`}
              >
                <td className="py-2.5 px-2.5 sm:px-4 font-semibold text-[#132338] break-words">
                  {entry.label}
                </td>
                <td className="py-2.5 px-2 sm:px-4 text-right font-mono font-medium text-[#1B5E9A]">
                  {formatNumber(entry.value)}
                </td>
                {dataset.rawFrequencyMode && (
                  <td className="py-2.5 px-2 sm:px-4 text-right font-mono text-[#455870]">
                    {formatNumber(Number.isFinite(fx) ? fx : 0)}
                  </td>
                )}
                <td className="py-2.5 px-2 sm:px-4 text-right font-mono text-[#132338]">
                  {formatNumber(pct, 0)}%
                </td>
                {!dataset.rawFrequencyMode && (
                  <td className="py-2.5 px-2.5 sm:px-4 text-right font-mono text-[#132338]">
                    {formatNumber(deg, 0)}&deg;
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-[#C2D6EA] bg-[#CFE2F5]/60 font-semibold text-[#132338]">
            <td className="py-2.5 px-2.5 sm:px-4">Total</td>
            <td className="py-2.5 px-2 sm:px-4 text-right font-mono text-[#1B5E9A]">
              {formatNumber(stats.totalValue)}
            </td>
            {dataset.rawFrequencyMode && (
              <td className="py-2.5 px-2 sm:px-4 text-right font-mono">
                {formatNumber(stats.freqWeightedSum || 0)}
              </td>
            )}
            <td className="py-2.5 px-2 sm:px-4 text-right font-mono">100%</td>
            {!dataset.rawFrequencyMode && (
              <td className="py-2.5 px-2.5 sm:px-4 text-right font-mono">360&deg;</td>
            )}
          </tr>
        </tfoot>
      </table>
    </div>
  );

  const renderBarChart = (showChips = true) => {
    const slotW = plotW / Math.max(orderedEntries.length, 1);
    const barW = Math.min(slotW * 0.56, 66);

    const handleBarPointer = (idx: number, clientX: number, clientY: number) => {
      if (!barSvgRef.current) return;
      const pt = clientPointToSvg(barSvgRef.current, clientX, clientY);
      updateEntryValue(idx, yToValue(pt.y));
    };

    return (
      <div className="space-y-3 w-full">
        <p className="text-[11px] sm:text-xs font-medium text-[#132338] bg-[#DCEAF8] border border-[#C2D6EA] rounded-lg px-3 py-2 text-center">
          Tarik pegangan di ujung atas batang ke atas atau ke bawah untuk mengubah tinggi batang.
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
                    stroke={t === scale.min ? '#586D85' : '#DCEAF8'}
                    strokeWidth={t === scale.min ? 1.6 : 1}
                  />
                  <text
                    x={padL - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-[#455870] text-[11px] font-mono tabular-nums"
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
              stroke="#586D85"
              strokeWidth={1.6}
            />

            {/* Y & X axis titles */}
            <text
              x={18}
              y={padT + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 18 ${padT + plotH / 2})`}
              className="fill-[#132338] text-[12px] font-semibold"
            >
              {dataset.yLabel}
            </text>
            <text
              x={padL + plotW / 2}
              y={chartH - 10}
              textAnchor="middle"
              className="fill-[#132338] text-[12px] font-semibold"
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
              const baseFill = CHART_COLORS[idx % CHART_COLORS.length];
              return (
                <g key={entry.id}>
                  {/* Invisible wide column drag track */}
                  <rect
                    x={x - 10}
                    y={padT}
                    width={barW + 20}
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
                    fill={isDragging ? '#132338' : baseFill}
                    opacity={isHighlighted && !isDragging ? 0.92 : 1}
                    className="pointer-events-none transition-colors"
                  />

                  {/* Tactile white-and-blue drag handle at top edge */}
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
                      x={x - 2}
                      y={topY - 6}
                      width={barW + 4}
                      height={12}
                      rx={6}
                      fill={isDragging ? '#1B5E9A' : '#FFFFFF'}
                      stroke="#1B5E9A"
                      strokeWidth={2}
                    />
                    <line
                      x1={cx - 10}
                      y1={topY}
                      x2={cx + 10}
                      y2={topY}
                      stroke={isDragging ? '#FFFFFF' : '#1B5E9A'}
                      strokeWidth={1.8}
                      strokeLinecap="round"
                    />
                  </g>

                  <text
                    x={cx}
                    y={Math.max(15, topY - 12)}
                    textAnchor="middle"
                    className="fill-[#132338] text-[12px] font-semibold font-mono tabular-nums pointer-events-none"
                  >
                    {formatNumber(entry.value)}
                  </text>

                  <text
                    x={cx}
                    y={padT + plotH + 20}
                    textAnchor="middle"
                    className="fill-[#455870] text-[11px] font-medium pointer-events-none"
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

        <p className="sm:hidden text-[11px] text-[#586D85] text-center">
          Geser diagram ke kanan atau kiri jika bagian samping belum terlihat penuh.
        </p>

        {showChips && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {orderedEntries.map((entry, idx) => (
              <div
                key={entry.id}
                className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                  activeIndex === idx
                    ? 'bg-[#D4E7FA] border-[#1B5E9A]'
                    : 'bg-[#DCEAF8] border-[#C2D6EA]'
                }`}
              >
                <span className="text-xs font-semibold text-[#132338] break-words leading-snug min-w-0">
                  {entry.label}
                </span>
                <span className="font-mono text-xs font-semibold text-[#1B5E9A] tabular-nums bg-white border border-[#C2D6EA] rounded px-2 py-0.5 shrink-0">
                  {formatNumber(entry.value)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderLineChart = (showChips = true) => {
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
      if (
        pt.x < padL - 20 ||
        pt.x > chartW - padR + 20 ||
        pt.y < padT - 14 ||
        pt.y > padT + plotH + 14
      ) {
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
      <div className="space-y-3 w-full">
        <p className="text-[11px] sm:text-xs font-medium text-[#132338] bg-[#DCEAF8] border border-[#C2D6EA] rounded-lg px-3 py-2 text-center">
          Seret titik biru ke atas atau ke bawah (atau ketuk kisi-kisi) untuk mengubah letak titik.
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
                    stroke={t === scale.min ? '#586D85' : '#DCEAF8'}
                    strokeWidth={t === scale.min ? 1.6 : 1}
                  />
                  <text
                    x={padL - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-[#455870] text-[11px] font-mono tabular-nums"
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
                    stroke={idx === 0 ? '#586D85' : '#DCEAF8'}
                    strokeWidth={idx === 0 ? 1.6 : 1}
                  />
                  <text
                    x={x}
                    y={padT + plotH + 20}
                    textAnchor="middle"
                    className="fill-[#455870] text-[11px] font-medium pointer-events-none"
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
              className="fill-[#132338] text-[12px] font-semibold"
            >
              {dataset.yLabel}
            </text>
            <text
              x={padL + plotW / 2}
              y={chartH - 10}
              textAnchor="middle"
              className="fill-[#132338] text-[12px] font-semibold"
            >
              {dataset.xLabel}
            </text>

            {areaPath && (
              <path
                d={areaPath}
                fill="#1B5E9A"
                fillOpacity={0.1}
                className="pointer-events-none"
              />
            )}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#1B5E9A"
                strokeWidth={2.6}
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
                  <circle cx={x} cy={y} r={18} fill="transparent" />
                  {(isDrag || isActive) && (
                    <circle
                      cx={x}
                      cy={y}
                      r={13}
                      fill="#D4E7FA"
                      className="pointer-events-none"
                    />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={isDrag || isActive ? 8.5 : 7.5}
                    fill={isDrag ? '#132338' : '#1B5E9A'}
                    stroke="#FFFFFF"
                    strokeWidth={2.5}
                  />
                  <text
                    x={x}
                    y={Math.max(15, y - 14)}
                    textAnchor="middle"
                    className="fill-[#132338] text-[12px] font-semibold font-mono tabular-nums pointer-events-none"
                  >
                    {formatNumber(entry.value)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <p className="sm:hidden text-[11px] text-[#586D85] text-center">
          Geser diagram ke kanan atau kiri jika bagian samping belum terlihat penuh.
        </p>

        {showChips && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {orderedEntries.map((entry, idx) => (
              <div
                key={entry.id}
                className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                  activeIndex === idx
                    ? 'bg-[#D4E7FA] border-[#1B5E9A]'
                    : 'bg-[#DCEAF8] border-[#C2D6EA]'
                }`}
              >
                <span className="text-xs font-semibold text-[#132338] break-words leading-snug min-w-0">
                  {entry.label}
                </span>
                <span className="font-mono text-xs font-semibold text-[#1B5E9A] tabular-nums bg-white border border-[#C2D6EA] rounded px-2 py-0.5 shrink-0">
                  {formatNumber(entry.value)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderPieChart = (showSideLegend = true) => {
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
      <div className="space-y-3 w-full">
        <p className="text-[11px] sm:text-xs font-medium text-[#132338] bg-[#DCEAF8] border border-[#C2D6EA] rounded-lg px-3 py-2 text-center">
          Tarik bulatan pemisah pada tepi lingkaran seperti jarum jam untuk mengatur besar juring.
        </p>

        <div
          className={`grid grid-cols-1 ${
            showSideLegend ? 'md:grid-cols-12' : ''
          } gap-4 sm:gap-5 items-center`}
        >
          <div
            className={`${
              showSideLegend ? 'md:col-span-6' : ''
            } flex flex-col items-center`}
          >
            <svg
              ref={pieSvgRef}
              viewBox={`0 0 ${size} ${size}`}
              className="w-full max-w-[290px] sm:max-w-[320px] h-auto select-none"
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
                    stroke={isMajor ? '#586D85' : '#C2D6EA'}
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
                    className="fill-[#586D85] text-[10px] font-mono"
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
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      opacity={activeIndex === null || isActive ? 0.96 : 0.62}
                      onClick={() => setActiveIndex(isActive ? null : s.idx)}
                      className="cursor-pointer transition-opacity"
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
              <line
                x1={cx}
                y1={cy}
                x2={cx}
                y2={cy - r}
                stroke="#132338"
                strokeWidth={2.5}
              />
              <circle cx={cx} cy={cy - r} r={4} fill="#132338" />

              {/* Draggable clock-hand divider knobs */}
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
                    <line
                      x1={cx}
                      y1={cy}
                      x2={tip.x}
                      y2={tip.y}
                      stroke="transparent"
                      strokeWidth={18}
                    />
                    <line
                      x1={cx}
                      y1={cy}
                      x2={tip.x}
                      y2={tip.y}
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={tip.x}
                      cy={tip.y}
                      r={isDrag ? 12.5 : 11}
                      fill={isDrag ? '#1B5E9A' : '#FFFFFF'}
                      stroke="#1B5E9A"
                      strokeWidth={2.8}
                    />
                    <circle
                      cx={tip.x}
                      cy={tip.y}
                      r={3.2}
                      fill={isDrag ? '#FFFFFF' : '#1B5E9A'}
                      className="pointer-events-none"
                    />
                  </g>
                );
              })}

              <circle
                cx={cx}
                cy={cy}
                r={6}
                fill="#132338"
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            </svg>
            <p className="text-[11px] text-[#586D85] text-center mt-1">
              Garis gelap di atas (0&deg;) adalah garis awal tetap.
            </p>
          </div>

          <div
            className={`${
              showSideLegend ? 'md:col-span-6' : ''
            } space-y-2`}
          >
            {slices.map((s) => (
              <div
                key={s.entry.id}
                onMouseEnter={() => setActiveIndex(s.idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex(activeIndex === s.idx ? null : s.idx)}
                className={`border rounded-lg px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  activeIndex === s.idx
                    ? 'bg-[#D4E7FA] border-[#1B5E9A]'
                    : 'bg-[#DCEAF8] border-[#C2D6EA] hover:bg-[#D4E7FA]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-[#132338] break-words leading-snug">
                      {s.entry.label}
                    </span>
                    <span className="block text-[11px] font-mono text-[#455870] tabular-nums">
                      {formatNumber(s.entry.value)} {dataset.unit}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-[#132338] tabular-nums shrink-0">
                  {formatNumber(s.size, 0)}&deg; · {formatNumber(s.pct, 0)}%
                </span>
              </div>
            ))}
            <p className="text-[11px] text-[#586D85] font-mono text-right tabular-nums pt-0.5">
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
      ? `${(stats.freqModeLabels || []).join(', ')} (frekuensi tertinggi: ${
          stats.max?.value || 0
        } ${dataset.unit})`
      : stats.repeatedValueModes.length > 0
      ? stats.repeatedValueModes
          .map((r) => `${formatNumber(r.value)} (muncul ${r.count}×)`)
          .join(', ')
      : 'Tidak ada modus (semua nilai muncul 1 kali)';

    return (
      <div className="space-y-4 w-full">
        <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#C2D6EA] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#C2D6EA] bg-[#DCEAF8] overflow-hidden">
          <div className="p-4">
            <p className="text-xs text-[#455870]">Mean (Rata-rata)</p>
            <p className="font-mono text-2xl font-semibold text-[#132338] tabular-nums mt-1">
              {formatNumber(displayMean)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#455870]">Median (Nilai Tengah)</p>
            <p className="font-mono text-2xl font-semibold text-[#132338] tabular-nums mt-1">
              {formatNumber(displayMedian)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#455870]">Modus</p>
            <p className="font-display text-lg font-bold text-[#132338] mt-1">
              {dataset.rawFrequencyMode
                ? (stats.freqModeLabels || []).join(', ')
                : stats.repeatedValueModes.length > 0
                ? stats.repeatedValueModes.map((r) => formatNumber(r.value)).join(', ')
                : 'Tidak ada'}
            </p>
          </div>
        </div>

        <div className="border border-[#C2D6EA] rounded-xl p-4 bg-[#EAF3FC] space-y-2 text-xs sm:text-sm text-[#455870]">
          {dataset.rawFrequencyMode ? (
            <>
              <p className="font-semibold text-[#132338]">
                Langkah hitung tabel frekuensi
              </p>
              <p className="font-mono text-xs sm:text-sm tabular-nums text-[#132338]">
                Total &Sigma;(f &middot; x) = {formatNumber(stats.freqWeightedSum || 0)} · Total frekuensi (&Sigma;f) = {formatNumber(stats.freqTotalData || 0)}
              </p>
              <p className="font-mono text-xs sm:text-sm tabular-nums text-[#132338]">
                Mean = {formatNumber(stats.freqWeightedSum || 0)} / {formatNumber(stats.freqTotalData || 0)} = {formatNumber(displayMean)}
              </p>
              <p className="text-xs text-[#455870]">Modus: {displayModeText}</p>
            </>
          ) : (
            <>
              <p className="font-semibold text-[#132338]">
                Data terurut &amp; langkah hitung
              </p>
              <p className="font-mono text-xs sm:text-sm tabular-nums text-[#132338]">
                [{stats.sortedValues.map((v) => formatNumber(v)).join(', ')}]
              </p>
              <p className="font-mono text-xs sm:text-sm tabular-nums text-[#132338]">
                Mean = {formatNumber(stats.totalValue)} / {stats.countCategories} = {formatNumber(displayMean)}
              </p>
              <p className="text-xs text-[#455870]">Modus: {displayModeText}</p>
            </>
          )}
        </div>
      </div>
    );
  };

  // Interactive misleading chart simulator (Pertemuan 2)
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
      <div className="bg-white border border-[#C2D6EA] rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1B5E9A] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Simulasi Grafik Menyesatkan</span>
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#132338] mt-1">
              Pengunjung Kantin: Sumbu dari 44 vs Sumbu dari 0
            </h2>
            <p className="text-xs sm:text-sm text-[#455870] mt-1 max-w-2xl leading-relaxed">
              Data aslinya sama (46 ke 50 pengunjung, naik 4 orang atau &asymp; 8,7%). Coba ubah titik awal sumbu tegak untuk melihat perbedaan tampilannya.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-[#DCEAF8] border border-[#C2D6EA] rounded-lg self-stretch sm:self-start shrink-0">
            <button
              type="button"
              onClick={() => setMisleadingBase(44)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap min-h-[36px] transition-colors ${
                misleadingBase === 44
                  ? 'bg-[#BA1A1A] text-white'
                  : 'text-[#455870] hover:text-[#132338]'
              }`}
            >
              Sumbu dari 44
            </button>
            <button
              type="button"
              onClick={() => setMisleadingBase(0)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap min-h-[36px] transition-colors ${
                misleadingBase === 0
                  ? 'bg-[#0F766E] text-white'
                  : 'text-[#455870] hover:text-[#132338]'
              }`}
            >
              Sumbu dari 0 (Jujur)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-7 border border-[#C2D6EA] rounded-xl p-3 sm:p-4 bg-[#EAF3FC] overflow-x-auto">
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto min-w-[340px] sm:min-w-0">
              {tickStep.map((tk) => {
                const y = pT + pH * (1 - (tk - minY) / span);
                return (
                  <g key={tk}>
                    <line
                      x1={pL}
                      y1={y}
                      x2={w - 24}
                      y2={y}
                      stroke={tk === minY ? '#586D85' : '#C2D6EA'}
                      strokeWidth={tk === minY ? 1.5 : 1}
                    />
                    <text
                      x={pL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[#455870] text-[12px] font-mono tabular-nums"
                    >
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
                      fill={misleadingBase === 44 ? '#BA1A1A' : '#0F766E'}
                    />
                    <text
                      x={x + barW / 2}
                      y={y - 7}
                      textAnchor="middle"
                      className="fill-[#132338] font-mono text-[13px] font-semibold tabular-nums"
                    >
                      {item.val}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={pT + pH + 21}
                      textAnchor="middle"
                      className="fill-[#455870] text-[13px]"
                    >
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="md:col-span-5 space-y-3 text-sm text-[#455870]">
            <p className="font-semibold text-[#132338]">
              {misleadingBase === 44
                ? 'Tampilan Menyesatkan (Sumbu Dipotong)'
                : 'Tampilan Jujur (Sumbu Dimulai dari 0)'}
            </p>
            <p className="leading-relaxed">
              {misleadingBase === 44
                ? 'Karena sumbu tegak dimulai dari 44, batang 50 tampak jauh lebih tinggi (3 kali lipat) dari batang 46 — padahal selisihnya hanya 4 orang.'
                : 'Saat sumbu dimulai dari 0, terlihat jelas bahwa kenaikan pengunjung dari 46 ke 50 sebenarnya cukup kecil dan wajar.'}
            </p>
            <p className="font-mono text-xs bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] rounded-lg px-3 py-2 tabular-nums">
              Perubahan = (50 − 46) / 46 &times; 100% &asymp; 8,7%
            </p>
          </div>
        </div>
      </div>
    );
  };

  const primaryViewTabs: { id: ChartViewMode; label: string; icon: typeof BarChart3 }[] = [
    { id: 'table', label: 'Tabel', icon: Table2 },
    { id: 'bar', label: 'Batang', icon: BarChart3 },
    { id: 'line', label: 'Garis', icon: LineChart },
    { id: 'pie', label: 'Lingkaran', icon: PieChart },
  ];

  const allViewTabs: { id: ChartViewMode; label: string; icon: typeof BarChart3 }[] = [
    ...primaryViewTabs,
    ...(!isP1
      ? [{ id: 'stats' as ChartViewMode, label: 'Statistik', icon: Calculator }]
      : []),
    { id: 'compare', label: 'Bandingkan', icon: LayoutGrid },
  ];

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

  const maxEntry = stats.max;

  return (
    <div className="animate-panel-in">
      {/* Zona 1: Dot-grid Header + Pertemuan 1 & 2 Switcher */}
      <section className="bg-math-dots border-b border-[#C2D6EA]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-3">
          {/* Pilihan Pertemuan 1 & Pertemuan 2 (Matches prototype) */}
          <div
            className="grid grid-cols-2 gap-2.5 sm:max-w-lg"
            role="tablist"
            aria-label="Pilih Pertemuan"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMeeting === 1}
              onClick={() => {
                onSelectMeeting(1);
                setActiveIndex(null);
                setViewMode('table');
              }}
              className={`text-left p-3 rounded-xl bg-white transition-colors cursor-pointer flex flex-col gap-0.5 ${
                activeMeeting === 1
                  ? 'border-2 border-[#1B5E9A]'
                  : 'border border-[#C2D6EA] hover:bg-[#DCEAF8]/40'
              }`}
            >
              <span
                className={`font-mono text-[11px] font-semibold tracking-wide ${
                  activeMeeting === 1 ? 'text-[#1B5E9A]' : 'text-[#455870]'
                }`}
              >
                PERTEMUAN 1
              </span>
              <span
                className={`text-xs sm:text-sm font-semibold leading-tight ${
                  activeMeeting === 1 ? 'text-[#132338]' : 'text-[#455870]'
                }`}
              >
                Menyajikan Data
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeMeeting === 2}
              onClick={() => {
                onSelectMeeting(2);
                setActiveIndex(null);
                setViewMode('table');
              }}
              className={`text-left p-3 rounded-xl bg-white transition-colors cursor-pointer flex flex-col gap-0.5 ${
                activeMeeting === 2
                  ? 'border-2 border-[#1B5E9A]'
                  : 'border border-[#C2D6EA] hover:bg-[#DCEAF8]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`font-mono text-[11px] font-semibold tracking-wide ${
                    activeMeeting === 2 ? 'text-[#1B5E9A]' : 'text-[#455870]'
                  }`}
                >
                  PERTEMUAN 2
                </span>
                {!meeting2Unlocked && (
                  <Lock className="w-3.5 h-3.5 text-[#455870] shrink-0" />
                )}
              </div>
              <span
                className={`text-xs sm:text-sm font-semibold leading-tight ${
                  activeMeeting === 2 ? 'text-[#132338]' : 'text-[#455870]'
                }`}
              >
                Menafsirkan Data
              </span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pt-1">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#132338]">
                Data Exploration
              </h1>
              <p className="text-sm text-[#455870] mt-1.5 max-w-2xl leading-relaxed">
                {isP1
                  ? 'Judul, nama sumbu, dan skala terkunci sebagai contoh. Tarik tinggi batang, letak titik, atau juring lingkaran langsung pada diagram untuk melihat tabel berubah.'
                  : 'Pelajari mean, median, dan modus pada contoh data serta uji pengaruh sumbu tegak yang dipotong. Tarik batang, titik, atau juring langsung pada diagram.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setNavDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#132338] bg-white border border-[#C2D6EA] rounded-lg hover:bg-[#D4E7FA] transition-colors cursor-pointer self-start shrink-0 min-h-[38px]"
            >
              <ListTree className="w-3.5 h-3.5 text-[#1B5E9A]" />
              <span>Peta Data</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5">
        {/* Pertemuan 2 Locked Panel */}
        {activeMeeting === 2 && !meeting2Unlocked ? (
          <article className="bg-white border border-[#C2D6EA] rounded-xl p-5 sm:p-8 flex flex-col gap-3 max-w-xl mx-auto">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#D4E7FA] text-[#132338] text-xs font-semibold">
                Status Pertemuan 2
              </span>
              <Lock className="w-5 h-5 text-[#1B5E9A]" />
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#132338]">
              Menafsirkan Data (Terkunci)
            </h2>
            <p className="text-sm text-[#455870] leading-relaxed">
              Eksplorasi mean, median, dan modus pada Pertemuan 2 masih terkunci. Selesaikan latihan Pertemuan 1 terlebih dahulu.
            </p>
            <button
              type="button"
              onClick={() => onSelectMeeting(1)}
              className="mt-1 w-full sm:w-auto sm:self-start px-5 py-2.5 rounded-lg bg-[#1B5E9A] hover:bg-[#2A72B5] text-white text-sm font-semibold transition-colors cursor-pointer min-h-[42px]"
            >
              Kembali ke Pertemuan 1
            </button>
          </article>
        ) : (
          <>
            {/* Pilih Contoh Data Pertemuan X (Side-by-side 2 cols even on mobile) */}
            <div className="space-y-2">
              <p className="text-[11px] sm:text-xs font-semibold text-[#455870] tracking-wide uppercase">
                Pilih Contoh Data Pertemuan {activeMeeting}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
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
                      className={`text-left p-3 sm:p-4 rounded-xl bg-white transition-colors cursor-pointer flex flex-col gap-1 min-w-0 ${
                        active
                          ? 'border-2 border-[#1B5E9A]'
                          : 'border border-[#C2D6EA] hover:bg-[#DCEAF8]/40'
                      }`}
                    >
                      <span
                        className={`font-mono text-[11px] font-semibold tracking-wide ${
                          active ? 'text-[#1B5E9A]' : 'text-[#455870]'
                        }`}
                      >
                        {active ? 'AKTIF' : 'CONTOH'}
                      </span>
                      <span className="font-display text-xs sm:text-base font-bold text-[#132338] leading-snug break-words">
                        {d.title}
                      </span>
                      <span className="text-[11px] sm:text-xs text-[#455870] leading-snug break-words">
                        {d.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Identitas & Skala Diagram (Terkunci) */}
            <article className="bg-white border border-[#C2D6EA] rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-semibold text-[#132338]">
                  Identitas &amp; Skala Diagram
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCEAF8] border border-[#C2D6EA] text-xs font-semibold text-[#455870]">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Terkunci</span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <label className="md:col-span-6 flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#455870]">
                    Judul Diagram
                  </span>
                  <input
                    type="text"
                    value={dataset.title}
                    readOnly
                    disabled
                    className="w-full rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] px-3 py-2 text-sm text-[#455870] cursor-not-allowed"
                  />
                </label>
                <div className="md:col-span-6 grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[#455870]">
                      Sumbu Mendatar (X)
                    </span>
                    <input
                      type="text"
                      value={dataset.xLabel}
                      readOnly
                      disabled
                      className="w-full rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] px-3 py-2 text-sm text-[#455870] cursor-not-allowed"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[#455870]">
                      Sumbu Tegak (Y)
                    </span>
                    <input
                      type="text"
                      value={dataset.yLabel}
                      readOnly
                      disabled
                      className="w-full rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] px-3 py-2 text-sm text-[#455870] cursor-not-allowed"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <span className="text-xs font-semibold text-[#455870]">
                  Skala sumbu tegak:
                </span>
                <div className="grid grid-cols-3 gap-2 sm:w-80">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-[#455870]">
                      Mulai dari
                    </span>
                    <input
                      type="text"
                      value={formatNumber(scale.min, 0)}
                      readOnly
                      disabled
                      className="w-full rounded-md bg-white border border-[#C2D6EA] px-2 py-1.5 font-mono text-xs sm:text-sm text-[#455870] text-center cursor-not-allowed"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-[#455870]">
                      Sampai
                    </span>
                    <input
                      type="text"
                      value={formatNumber(scale.max, 0)}
                      readOnly
                      disabled
                      className="w-full rounded-md bg-white border border-[#C2D6EA] px-2 py-1.5 font-mono text-xs sm:text-sm text-[#455870] text-center cursor-not-allowed"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-[#455870]">
                      Kelipatan
                    </span>
                    <input
                      type="text"
                      value={formatNumber(scale.step, 0)}
                      readOnly
                      disabled
                      className="w-full rounded-md bg-white border border-[#C2D6EA] px-2 py-1.5 font-mono text-xs sm:text-sm text-[#455870] text-center cursor-not-allowed"
                    />
                  </label>
                </div>
              </div>
            </article>

            {/* Segmented Chart Switcher */}
            <div ref={stageTopRef} className="scroll-mt-24 space-y-4">
              <div
                role="tablist"
                aria-label="Pilih bentuk penyajian"
                className={`bg-white p-1.5 rounded-xl border border-[#C2D6EA] grid gap-1 ${
                  isP1 ? 'grid-cols-4 sm:grid-cols-5' : 'grid-cols-3 sm:grid-cols-6'
                }`}
              >
                {allViewTabs.map((tab) => {
                  const active = effectiveViewMode === tab.id;
                  const spanMobile =
                    isP1 && tab.id === 'compare' ? 'col-span-4 sm:col-span-1' : '';
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setViewMode(tab.id)}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${spanMobile} ${
                        active
                          ? 'bg-[#1B5E9A] text-white'
                          : 'text-[#455870] hover:bg-[#DCEAF8] hover:text-[#132338]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Output Stage Card */}
              <div className="bg-white border border-[#C2D6EA] rounded-xl p-4 sm:p-6 space-y-3">
                <div className="text-center space-y-0.5">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#132338]">
                    {dataset.title}
                  </h2>
                  <p className="text-xs text-[#455870]">
                    {displayContextNote}
                  </p>
                </div>

                {effectiveViewMode === 'table' && renderFrequencyTable()}
                {effectiveViewMode === 'bar' && renderBarChart(true)}
                {effectiveViewMode === 'line' && renderLineChart(true)}
                {effectiveViewMode === 'pie' && renderPieChart(true)}
                {effectiveViewMode === 'stats' && !isP1 && renderStatsView()}
                {effectiveViewMode === 'compare' && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      <div className="lg:col-span-7 space-y-1.5">
                        <p className="text-xs font-semibold text-[#455870] px-1">
                          {dataset.isNumericCategory ? 'Diagram Garis' : 'Diagram Batang'}
                        </p>
                        <div className="border border-[#C2D6EA] rounded-xl p-3 bg-[#EAF3FC]/40">
                          {dataset.isNumericCategory
                            ? renderLineChart(false)
                            : renderBarChart(false)}
                        </div>
                      </div>
                      <div className="lg:col-span-5 space-y-1.5">
                        <p className="text-xs font-semibold text-[#455870] px-1">
                          {dataset.isNumericCategory ? 'Diagram Batang' : 'Diagram Lingkaran'}
                        </p>
                        <div className="border border-[#C2D6EA] rounded-xl p-3 bg-[#EAF3FC]/40">
                          {dataset.isNumericCategory
                            ? renderBarChart(false)
                            : renderPieChart(false)}
                        </div>
                      </div>
                    </div>
                    <div className="border border-[#C2D6EA] rounded-xl overflow-hidden">
                      {renderFrequencyTable()}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Stats Strip (Matches prototype 2-card KPI strip) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-[#C2D6EA] flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#455870]">
                  Total Data (n)
                </span>
                <span className="font-display text-lg sm:text-2xl font-bold text-[#132338] tabular-nums">
                  {formatNumber(stats.totalValue)} {dataset.unit}
                </span>
              </div>
              <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-[#C2D6EA] flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#455870]">
                  Tertinggi
                </span>
                <span className="font-display text-base sm:text-xl font-bold text-[#132338] tabular-nums break-words">
                  {maxEntry
                    ? `${maxEntry.label} (${formatNumber(maxEntry.value)})`
                    : '-'}
                </span>
              </div>
            </div>

            {/* Interactive Misleading Axis Simulator (Pertemuan 2) */}
            {!isP1 && (
              <div ref={simTopRef} className="scroll-mt-24">
                {renderMisleadingSimulator()}
              </div>
            )}

            {/* Full-width Primary CTA Button (Matches prototype) */}
            <button
              type="button"
              onClick={() => onNavigate('mission')}
              className="w-full py-3.5 px-5 rounded-xl bg-[#1B5E9A] hover:bg-[#2A72B5] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer min-h-[48px]"
            >
              <span>Buka Detective Mission</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {/* Modal: Peta Data Quick Navigator */}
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
          <div className="relative bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[85vh] flex flex-col overflow-hidden animate-panel-in border border-[#C2D6EA]">
            <div className="px-5 py-4 bg-[#1B5E9A] text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#D4E7FA] font-bold">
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
                className="w-9 h-9 rounded-lg border border-white/25 flex items-center justify-center text-white hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 bg-[#EAF3FC] overflow-y-auto space-y-4">
              {([1, 2] as MeetingNumber[]).map((mNum) => {
                const locked = mNum === 2 && !meeting2Unlocked;
                const list = datasets.filter((d) => d.meeting === mNum);
                const mViews: { id: ChartViewMode; label: string }[] = [
                  { id: 'table', label: 'Tabel' },
                  { id: 'bar', label: 'Batang' },
                  { id: 'line', label: 'Garis' },
                  { id: 'pie', label: 'Lingkaran' },
                  ...(mNum === 2
                    ? [{ id: 'stats' as ChartViewMode, label: 'Statistik' }]
                    : []),
                  { id: 'compare', label: 'Bandingkan' },
                ];
                return (
                  <div
                    key={mNum}
                    className={`rounded-xl border p-3.5 space-y-3 bg-white ${
                      activeMeeting === mNum ? 'border-[#1B5E9A]' : 'border-[#C2D6EA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#1B5E9A]">
                          {locked && <Lock className="w-3 h-3" />}
                          <span>Pertemuan {mNum}</span>
                        </span>
                        <h3 className="font-display text-sm font-bold text-[#132338]">
                          {mNum === 1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
                        </h3>
                      </div>
                      {locked && (
                        <span className="text-[11px] font-medium text-[#586D85]">
                          Terkunci
                        </span>
                      )}
                    </div>

                    {!locked && (
                      <div className="border-l-2 border-[#C2D6EA] pl-3 space-y-3">
                        <div className="grid grid-cols-2 gap-1.5">
                          {list.map((d) => {
                            const activeNow =
                              activeMeeting === mNum && dataset.id === d.id;
                            return (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => jumpToDataTarget(mNum, d.id, 'table')}
                                className={`text-left px-2.5 py-2 rounded-lg border text-xs font-semibold leading-snug break-words cursor-pointer ${
                                  activeNow
                                    ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                                    : 'bg-white text-[#132338] border-[#C2D6EA] hover:bg-[#DCEAF8]'
                                }`}
                              >
                                {d.title}
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          {mViews.map((v) => {
                            const activeNow =
                              activeMeeting === mNum && effectiveViewMode === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => jumpToDataTarget(mNum, undefined, v.id)}
                                className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                                  activeNow
                                    ? 'bg-[#D4E7FA] text-[#132338] border-[#1B5E9A]'
                                    : 'bg-white text-[#455870] border-[#C2D6EA] hover:bg-[#DCEAF8]'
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
                            onClick={() =>
                              jumpToDataTarget(2, undefined, effectiveViewMode, true)
                            }
                            className="w-full text-left px-3 py-2 rounded-lg border border-[#C2D6EA] bg-[#D4E7FA] text-xs font-semibold text-[#132338] hover:bg-[#CFE2F5] cursor-pointer flex items-center gap-2"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 text-[#1B5E9A] shrink-0" />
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
