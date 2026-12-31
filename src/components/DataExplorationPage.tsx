import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  Calculator,
  LayoutGrid,
  LineChart,
  PieChart,
  RotateCcw,
  Table2,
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
  onNotify: (msg: string) => void;
}

const CHART_COLORS = [
  '#0f172a',
  '#d97706',
  '#0f766e',
  '#0284c7',
  '#475569',
  '#b45309',
];

type SortMode = 'original' | 'desc' | 'asc';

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
  onNotify,
}: DataExplorationPageProps) {
  const isP1 = activeMeeting === 1;
  const [viewMode, setViewMode] = useState<ChartViewMode>('compare');
  const [sortMode, setSortMode] = useState<SortMode>('original');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [misleadingBase, setMisleadingBase] = useState<96 | 0>(96);

  const visibleDatasets = datasets.filter((d) => d.meeting === activeMeeting);
  const dataset =
    visibleDatasets.find((d) => d.id === activeDatasetId) || visibleDatasets[0];

  const effectiveViewMode: ChartViewMode =
    isP1 && viewMode === 'stats' ? 'compare' : viewMode;

  const stats = useMemo(
    () => computeStatistics(dataset.entries, Boolean(dataset.rawFrequencyMode)),
    [dataset.entries, dataset.rawFrequencyMode]
  );

  const orderedEntries = useMemo(() => {
    const copy = [...dataset.entries];
    if (sortMode === 'desc') return copy.sort((a, b) => b.value - a.value);
    if (sortMode === 'asc') return copy.sort((a, b) => a.value - b.value);
    return copy;
  }, [dataset.entries, sortMode]);

  const maxAxisValue = useMemo(() => {
    const maxVal = Math.max(...orderedEntries.map((e) => e.value), 1);
    const step = maxVal <= 10 ? 2 : maxVal <= 25 ? 5 : maxVal <= 60 ? 10 : 20;
    return Math.ceil(maxVal / step) * step;
  }, [orderedEntries]);

  const handleResetDataset = () => {
    const original = DEFAULT_DATASETS.find((d) => d.id === dataset.id);
    if (!original) return;
    onUpdateDataset({
      ...original,
      entries: original.entries.map((e) => ({ ...e })),
    });
    setSortMode('original');
    setActiveIndex(null);
    onNotify('Dataset dikembalikan ke nilai awal.');
  };

  const selectedEntry =
    activeIndex !== null && orderedEntries[activeIndex]
      ? orderedEntries[activeIndex]
      : null;

  const pieSlices = useMemo(() => {
    const total = stats.totalValue || 1;
    let cumulativeAngle = -Math.PI / 2;
    const cx = 140;
    const cy = 140;
    const r = 104;

    return orderedEntries.map((entry, idx) => {
      const ratio = entry.value / total;
      const angle = ratio * Math.PI * 2;
      const startAngle = cumulativeAngle;
      const endAngle = cumulativeAngle + angle;
      cumulativeAngle = endAngle;
      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArc = angle > Math.PI ? 1 : 0;
      const path =
        ratio >= 0.999
          ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
          : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      return {
        entry,
        idx,
        path,
        color: CHART_COLORS[idx % CHART_COLORS.length],
        pct: ratio * 100,
        deg: ratio * 360,
      };
    });
  }, [orderedEntries, stats.totalValue]);

  const chartW = 640;
  const chartH = 290;
  const padL = 48;
  const padR = 24;
  const padT = 24;
  const padB = 44;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  const renderFrequencyTable = () => (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-sm min-w-[440px]">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <th className="py-3 px-4">{dataset.xLabel}</th>
            <th className="py-3 px-4 text-right">{dataset.yLabel}</th>
            {dataset.rawFrequencyMode ? (
              <th className="py-3 px-4 text-right">f &times; x</th>
            ) : null}
            <th className="py-3 px-4 text-right">Persentase</th>
            {!dataset.rawFrequencyMode && (
              <th className="py-3 px-4 text-right">Sudut Juring</th>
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
                <td className="py-3 px-4 font-medium text-slate-900">
                  {entry.label}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                  {formatNumber(entry.value)}
                </td>
                {dataset.rawFrequencyMode && (
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatNumber(Number.isFinite(fx) ? fx : 0)}
                  </td>
                )}
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                  {formatNumber(pct, 1)}%
                </td>
                {!dataset.rawFrequencyMode && (
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                    {formatNumber(deg, 1)}&deg;
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
            <td className="py-3 px-4">Total</td>
            <td className="py-3 px-4 text-right font-mono tabular-nums">
              {formatNumber(stats.totalValue)}
            </td>
            {dataset.rawFrequencyMode && (
              <td className="py-3 px-4 text-right font-mono tabular-nums">
                {formatNumber(stats.freqWeightedSum || 0)}
              </td>
            )}
            <td className="py-3 px-4 text-right font-mono tabular-nums">100%</td>
            {!dataset.rawFrequencyMode && (
              <td className="py-3 px-4 text-right font-mono tabular-nums">360&deg;</td>
            )}
          </tr>
        </tfoot>
      </table>
    </div>
  );

  const renderBarChart = () => {
    const slotW = plotW / Math.max(orderedEntries.length, 1);
    const barW = Math.min(slotW * 0.56, 56);
    return (
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[320px] h-auto">
          {ticks.map((t) => {
            const val = maxAxisValue * t;
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  stroke={t === 0 ? '#64748b' : '#e2e8f0'}
                  strokeWidth={t === 0 ? 1.5 : 1}
                />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-500 text-[12px] font-mono tabular-nums">
                  {formatNumber(val, 0)}
                </text>
              </g>
            );
          })}
          {orderedEntries.map((entry, idx) => {
            const barH = Math.max((entry.value / maxAxisValue) * plotH, 2);
            const x = padL + idx * slotW + (slotW - barW) / 2;
            const y = padT + plotH - barH;
            const isActive = activeIndex === idx;
            return (
              <g
                key={entry.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex(isActive ? null : idx)}
                className="cursor-pointer"
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={5}
                  fill={isActive ? '#d97706' : activeIndex !== null ? '#94a3b8' : '#0f172a'}
                />
                <text x={x + barW / 2} y={y - 7} textAnchor="middle" className="fill-slate-800 text-[12px] font-mono tabular-nums">
                  {formatNumber(entry.value)}
                </text>
                <text x={x + barW / 2} y={padT + plotH + 20} textAnchor="middle" className="fill-slate-600 text-[11px]">
                  {entry.label.length > 12 ? `${entry.label.slice(0, 11)}…` : entry.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  const renderLineChart = () => {
    const count = orderedEntries.length;
    const stepX = count > 1 ? plotW / (count - 1) : 0;
    const points = orderedEntries.map((entry, idx) => ({
      entry,
      idx,
      x: count > 1 ? padL + idx * stepX : padL + plotW / 2,
      y: padT + plotH - (entry.value / maxAxisValue) * plotH,
    }));
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x} ${padT + plotH} L ${points[0].x} ${padT + plotH} Z`
        : '';

    return (
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[320px] h-auto">
          {ticks.map((t) => {
            const val = maxAxisValue * t;
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke={t === 0 ? '#64748b' : '#e2e8f0'} strokeWidth={t === 0 ? 1.5 : 1} />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-500 text-[12px] font-mono tabular-nums">
                  {formatNumber(val, 0)}
                </text>
              </g>
            );
          })}
          {areaPath && <path d={areaPath} fill="#d97706" fillOpacity={0.12} />}
          {linePath && <path d={linePath} fill="none" stroke="#0f172a" strokeWidth={2.5} strokeLinejoin="round" />}
          {points.map(({ entry, idx, x, y }) => {
            const isActive = activeIndex === idx;
            return (
              <g
                key={entry.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex(isActive ? null : idx)}
                className="cursor-pointer"
              >
                <circle cx={x} cy={y} r={isActive ? 7 : 5} fill={isActive ? '#d97706' : '#fff'} stroke="#0f172a" strokeWidth={2.5} />
                <text x={x} y={y - 12} textAnchor="middle" className="fill-slate-800 text-[12px] font-mono tabular-nums">
                  {formatNumber(entry.value)}
                </text>
                <text x={x} y={padT + plotH + 20} textAnchor="middle" className="fill-slate-600 text-[11px]">
                  {entry.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  const renderPieChart = () => (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
      <svg viewBox="0 0 280 280" className="w-full max-w-[230px] h-auto shrink-0">
        {pieSlices.map((slice) => {
          const isActive = activeIndex === slice.idx;
          return (
            <path
              key={slice.entry.id}
              d={slice.path}
              fill={slice.color}
              stroke="#fff"
              strokeWidth={2}
              opacity={activeIndex === null || isActive ? 1 : 0.45}
              className="cursor-pointer"
              onMouseEnter={() => setActiveIndex(slice.idx)}
              onMouseLeave={() => setActiveIndex(null)}
              onClick={() => setActiveIndex(isActive ? null : slice.idx)}
            />
          );
        })}
        <circle cx={140} cy={140} r={48} fill="#fff" />
        <text x={140} y={136} textAnchor="middle" className="fill-slate-500 text-[11px]">
          Total
        </text>
        <text x={140} y={155} textAnchor="middle" className="fill-slate-900 font-mono text-base font-semibold tabular-nums">
          {formatNumber(stats.totalValue)}
        </text>
      </svg>

      <div className="w-full max-w-xs divide-y divide-slate-200 border-t border-b border-slate-200">
        {pieSlices.map((slice) => (
          <button
            key={slice.entry.id}
            type="button"
            onMouseEnter={() => setActiveIndex(slice.idx)}
            onMouseLeave={() => setActiveIndex(null)}
            onClick={() => setActiveIndex(activeIndex === slice.idx ? null : slice.idx)}
            className={`w-full py-2 px-2 flex items-center justify-between gap-2 text-left text-xs cursor-pointer ${
              activeIndex === slice.idx ? 'bg-amber-50' : 'hover:bg-slate-50'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: slice.color }} />
              <span className="text-slate-900 truncate">{slice.entry.label}</span>
            </span>
            <span className="font-mono tabular-nums text-slate-600 shrink-0">
              {formatNumber(slice.pct, 0)}% · {formatNumber(slice.deg, 0)}&deg;
            </span>
          </button>
        ))}
      </div>
    </div>
  );

  const renderStatsView = () => {
    const displayMean = dataset.rawFrequencyMode ? stats.freqMean || 0 : stats.mean;
    const displayMedian = dataset.rawFrequencyMode ? stats.freqMedian || 0 : stats.median;
    const displayModeText = dataset.rawFrequencyMode
      ? `${(stats.freqModeLabels || []).join(', ')} (frekuensi tertinggi: ${stats.max?.value || 0} pelanggan)`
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
                Total &Sigma;(f &middot; x) = {formatNumber(stats.freqWeightedSum || 0)} · Total pelanggan (&Sigma;f) = {formatNumber(stats.freqTotalData || 0)}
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

  // Interactive misleading chart simulator for Pertemuan 2 Kasus B (98 vs 100)
  const renderMisleadingSimulator = () => {
    const minY = misleadingBase;
    const maxY = 102;
    const span = maxY - minY;
    const w = 460;
    const h = 230;
    const pL = 48;
    const pB = 34;
    const pT = 24;
    const pW = w - pL - 24;
    const pH = h - pT - pB;
    const values = [
      { label: 'Minggu lalu', val: 98 },
      { label: 'Minggu ini', val: 100 },
    ];
    const tickStep = minY === 96 ? [96, 98, 100, 102] : [0, 25, 50, 75, 100];

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-amber-700 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Simulasi Interaktif Kasus B · Grafik Menyesatkan</span>
            </p>
            <h2 className="font-display text-xl font-semibold text-slate-900 mt-1">
              Bandingkan Sumbu Tegak: Mulai dari 96 vs Mulai dari 0
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Data aslinya sama (98 ke 100 pesanan, naik hanya 2 pesanan atau &asymp; 2%). Coba ganti titik awal sumbu tegak dan amati perbedaannya!
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
            <button
              type="button"
              onClick={() => setMisleadingBase(96)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap min-h-[36px] ${
                misleadingBase === 96 ? 'bg-red-700 text-white' : 'text-slate-700'
              }`}
            >
              Sumbu dari 96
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
          <div className="md:col-span-7 border border-slate-200 rounded-xl p-4 bg-slate-50">
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
              {tickStep.map((tk) => {
                const y = pT + pH * (1 - (tk - minY) / span);
                return (
                  <g key={tk}>
                    <line x1={pL} y1={y} x2={w - 24} y2={y} stroke={tk === minY ? '#475569' : '#cbd5e1'} strokeWidth={tk === minY ? 1.5 : 1} />
                    <text x={pL - 8} y={y + 4} textAnchor="end" className="fill-slate-600 text-[11px] font-mono tabular-nums">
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
                      fill={misleadingBase === 96 ? '#b91c1c' : '#0f766e'}
                    />
                    <text x={x + barW / 2} y={y - 7} textAnchor="middle" className="fill-slate-900 font-mono text-[12px] font-semibold tabular-nums">
                      {item.val}
                    </text>
                    <text x={x + barW / 2} y={pT + pH + 20} textAnchor="middle" className="fill-slate-700 text-[12px]">
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="md:col-span-5 space-y-3 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">
              {misleadingBase === 96
                ? 'Tampilan Menyesatkan (Sumbu Dipotong)'
                : 'Tampilan Jujur (Sumbu Dimulai dari 0)'}
            </p>
            <p className="leading-relaxed">
              {misleadingBase === 96
                ? 'Karena sumbu tegak dimulai dari 96, batang 100 tampak 2 kali lipat lebih tinggi dari batang 98 — seolah penjualan melonjak drastis.'
                : 'Saat sumbu dimulai dari 0, terlihat jelas bahwa kedua batang hampir sama tinggi karena kenaikan sebenarnya hanya 2 pesanan (sekitar 2%).'}
            </p>
            <p className="font-mono text-xs bg-slate-100 rounded-lg px-3 py-2 tabular-nums">
              Perubahan = (100 − 98) / 98 &times; 100% &asymp; 2,04%
            </p>
          </div>
        </div>
      </div>
    );
  };

  const viewTabs: { id: ChartViewMode; label: string; icon: typeof BarChart3 }[] = [
    { id: 'compare', label: 'Bandingkan', icon: LayoutGrid },
    { id: 'table', label: 'Tabel', icon: Table2 },
    { id: 'bar', label: 'Batang', icon: BarChart3 },
    { id: 'line', label: 'Garis', icon: LineChart },
    { id: 'pie', label: 'Lingkaran', icon: PieChart },
    ...(!isP1 ? [{ id: 'stats' as ChartViewMode, label: 'Mean/Median/Modus', icon: Calculator }] : []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8 animate-panel-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-amber-700">
            Pertemuan {activeMeeting} · {isP1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1">
            Data Exploration
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
            {isP1
              ? 'Bandingkan tiga data Pertemuan 1 (jajanan Bu Rini, sensor suhu IoT, dan pesan chatbot) dalam tabel serta diagram.'
              : 'Eksplorasi data waktu tunggu chatbot, kebiasaan layar, tabel frekuensi Kasus C, serta simulasi grafik menyesatkan Kasus B.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetDataset}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors self-start whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset dataset</span>
        </button>
      </div>

      {/* Meeting switcher with P2 lock */}
      <MeetingSwitcher
        activeMeeting={activeMeeting}
        meeting2Unlocked={meeting2Unlocked}
        onSelectMeeting={(m) => {
          onSelectMeeting(m);
          setActiveIndex(null);
          setSortMode('original');
          setViewMode('compare');
        }}
        onToggleUnlock={onToggleMeeting2Unlock}
      />

      {/* Interactive Misleading Axis Simulator (Pertemuan 2) */}
      {!isP1 && renderMisleadingSimulator()}

      {/* Dataset Selector */}
      <div className={`grid grid-cols-1 gap-4 ${isP1 ? 'md:grid-cols-3' : 'md:grid-cols-2 lg:grid-cols-4'}`}>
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
              className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-display text-sm sm:text-base font-semibold">
                  {d.title}
                </h2>
                <span className={`text-[11px] font-semibold shrink-0 ${active ? 'text-amber-400' : 'text-slate-400'}`}>
                  {active ? 'Aktif' : 'Pilih'}
                </span>
              </div>
              <p className={`text-xs mt-1.5 leading-relaxed ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                {d.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* Visualization Stage */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div role="tablist" aria-label="Pilih bentuk penyajian" className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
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
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                    active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {effectiveViewMode !== 'stats' && (
            <button
              type="button"
              onClick={() =>
                setSortMode((prev) =>
                  prev === 'original' ? 'desc' : prev === 'desc' ? 'asc' : 'original'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 self-start xl:self-auto whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>
                Urutan: {sortMode === 'original' ? 'Asli' : sortMode === 'desc' ? 'Tertinggi' : 'Terendah'}
              </span>
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {dataset.title}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {dataset.contextNote} · Total:{' '}
                <span className="font-mono tabular-nums font-medium">
                  {formatNumber(stats.totalValue)} {dataset.unit}
                </span>
              </p>
            </div>
            {selectedEntry && (
              <div className="font-mono text-xs tabular-nums text-amber-900 bg-amber-100 px-3 py-1.5 rounded-md">
                {selectedEntry.label}: {formatNumber(selectedEntry.value)}
              </div>
            )}
          </div>

          {effectiveViewMode === 'compare' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs font-semibold text-slate-700 mb-3">
                    {dataset.isNumericCategory ? 'Diagram Garis' : 'Diagram Batang'}
                  </p>
                  {dataset.isNumericCategory ? renderLineChart() : renderBarChart()}
                </div>
                <div className="lg:col-span-5 border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs font-semibold text-slate-700 mb-3">
                    {dataset.isNumericCategory ? 'Diagram Batang' : 'Diagram Lingkaran'}
                  </p>
                  {dataset.isNumericCategory ? renderBarChart() : renderPieChart()}
                </div>
              </div>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                {renderFrequencyTable()}
              </div>
            </div>
          )}

          {effectiveViewMode === 'table' && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              {renderFrequencyTable()}
            </div>
          )}
          {effectiveViewMode === 'bar' && renderBarChart()}
          {effectiveViewMode === 'line' && renderLineChart()}
          {effectiveViewMode === 'pie' && renderPieChart()}
          {effectiveViewMode === 'stats' && !isP1 && renderStatsView()}
        </div>
      </div>

      {/* Bottom Next Step */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <p className="text-sm text-slate-600">
          {isP1
            ? 'Siap menerapkan tabel dan diagram? Buka LKPD Pertemuan 1 (Misi 1, 2, dan 3).'
            : 'Siap menganalisis? Lanjutkan ke Kasus A, B, dan C di Detective Mission Pertemuan 2.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('mission')}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
        >
          <span>Buka Detective Mission</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
