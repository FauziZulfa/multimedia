import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Minus,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  BarDiagramData,
  DiagramBuilderType,
  DiagramState,
  LineDiagramData,
  PieDiagramData,
} from '../types';

export const PIE_SECTOR_COLORS = [
  '#1b5e9a', // primary blue
  '#2a72b5', // lighter primary blue
  '#0f766e', // teal
  '#455870', // steel slate
  '#586d85', // muted blue-slate
  '#3a5673', // deep slate blue
];

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultBarDiagram(): BarDiagramData {
  return {
    type: 'bar',
    title: '',
    xAxisName: '',
    yAxisName: '',
    yMin: '',
    yMax: '',
    yStep: '',
    bars: [
      { id: 'bar-1', label: '', value: 0 },
      { id: 'bar-2', label: '', value: 0 },
      { id: 'bar-3', label: '', value: 0 },
    ],
  };
}

export function createDefaultLineDiagram(): LineDiagramData {
  return {
    type: 'line',
    title: '',
    xAxisName: '',
    yAxisName: '',
    yMin: '',
    yMax: '',
    yStep: '',
    connected: true,
    points: [
      { id: 'pt-1', label: '', value: null },
      { id: 'pt-2', label: '', value: null },
      { id: 'pt-3', label: '', value: null },
      { id: 'pt-4', label: '', value: null },
      { id: 'pt-5', label: '', value: null },
      { id: 'pt-6', label: '', value: null },
    ],
  };
}

export function createDefaultPieDiagram(): PieDiagramData {
  return {
    type: 'pie',
    title: '',
    dividers: [180],
    labels: ['', ''],
  };
}

export function createDefaultDiagram(type: DiagramBuilderType): DiagramState {
  if (type === 'bar') return createDefaultBarDiagram();
  if (type === 'line') return createDefaultLineDiagram();
  return createDefaultPieDiagram();
}

export function isDiagramFilled(diagram?: DiagramState): boolean {
  if (!diagram) return false;
  if (diagram.type === 'bar') {
    return (
      diagram.title.trim().length > 0 ||
      diagram.xAxisName.trim().length > 0 ||
      diagram.yAxisName.trim().length > 0 ||
      diagram.yMin.trim().length > 0 ||
      diagram.yMax.trim().length > 0 ||
      diagram.bars.some((b) => b.label.trim().length > 0 || b.value > 0)
    );
  }
  if (diagram.type === 'line') {
    return (
      diagram.title.trim().length > 0 ||
      diagram.xAxisName.trim().length > 0 ||
      diagram.yAxisName.trim().length > 0 ||
      diagram.yMin.trim().length > 0 ||
      diagram.yMax.trim().length > 0 ||
      diagram.points.some((p) => p.label.trim().length > 0 || p.value !== null)
    );
  }
  return (
    diagram.title.trim().length > 0 ||
    diagram.labels.some((l) => l.trim().length > 0) ||
    !(diagram.dividers.length === 1 && diagram.dividers[0] === 180)
  );
}

interface ParsedScale {
  valid: boolean;
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

function parseAxisScale(rawMin: string, rawMax: string, rawStep: string): ParsedScale {
  const min = rawMin.trim() === '' ? NaN : Number(rawMin);
  const max = rawMax.trim() === '' ? NaN : Number(rawMax);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return { valid: false, min: 0, max: 10, step: 2, ticks: [] };
  }
  const span = max - min;
  const parsedStep = rawStep.trim() === '' ? NaN : Number(rawStep);
  let step =
    Number.isFinite(parsedStep) && parsedStep > 0 && parsedStep <= span
      ? parsedStep
      : span / 5;

  // Keep horizontal lines clean and readable (max 16 lines)
  while (span / step > 16) {
    step *= 2;
  }

  const ticks: number[] = [];
  const epsilon = step * 0.001;
  for (let v = min; v <= max + epsilon; v += step) {
    ticks.push(Number(v.toFixed(4)));
  }
  if (Math.abs(ticks[ticks.length - 1] - max) > epsilon) {
    ticks.push(max);
  }
  return { valid: true, min, max, step, ticks };
}

function formatTick(n: number): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
}

function snapValue(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.max(min, Math.min(max, raw));
  // Snap cleanly: if step is integer >= 1, snap to integer (or 0.5 when span small)
  const snapUnit =
    Number.isInteger(step) && step >= 1 ? (max - min <= 10 ? 0.5 : 1) : Math.max(step / 2, 0.1);
  const snapped = Math.round((clamped - min) / snapUnit) * snapUnit + min;
  const rounded = Number(snapped.toFixed(2));
  return Math.max(min, Math.min(max, rounded));
}

function clientPointToSvg(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  const ctm = svg.getScreenCTM();
  if (ctm) {
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const svgPt = pt.matrixTransform(ctm.inverse());
    return { x: svgPt.x, y: svgPt.y };
  }
  const rect = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  if (!rect.width || !rect.height) return { x: 0, y: 0 };
  return {
    x: ((clientX - rect.left) / rect.width) * vb.width,
    y: ((clientY - rect.top) / rect.height) * vb.height,
  };
}

function getTouchOrMouseClient(ev: PointerEvent | TouchEvent | MouseEvent): {
  clientX: number;
  clientY: number;
} | null {
  if ('touches' in ev) {
    if (ev.touches.length > 0) {
      return { clientX: ev.touches[0].clientX, clientY: ev.touches[0].clientY };
    }
    if (ev.changedTouches.length > 0) {
      return {
        clientX: ev.changedTouches[0].clientX,
        clientY: ev.changedTouches[0].clientY,
      };
    }
    return null;
  }
  return { clientX: ev.clientX, clientY: ev.clientY };
}

function getPieAngles(dividers: number[]): { start: number; end: number; size: number }[] {
  const bounds = [0, ...dividers, 360];
  const slices: { start: number; end: number; size: number }[] = [];
  for (let i = 0; i < bounds.length - 1; i++) {
    slices.push({
      start: bounds[i],
      end: bounds[i + 1],
      size: Number((bounds[i + 1] - bounds[i]).toFixed(1)),
    });
  }
  return slices;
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

export function formatDiagramExportLines(diagram: DiagramState): string[] {
  if (diagram.type === 'bar') {
    const scaleText =
      diagram.yMin.trim() && diagram.yMax.trim()
        ? `${diagram.yMin} s.d. ${diagram.yMax}${diagram.yStep.trim() ? ` (kelipatan ${diagram.yStep})` : ''}`
        : '(Belum diatur)';
    const lines = [
      '    [Diagram Batang]',
      `    Judul      : ${diagram.title.trim() || '(Belum diisi)'}`,
      `    Sumbu X    : ${diagram.xAxisName.trim() || '(Belum diisi)'}`,
      `    Sumbu Y    : ${diagram.yAxisName.trim() || '(Belum diisi)'} | Skala: ${scaleText}`,
      '    Data batang:',
    ];
    diagram.bars.forEach((b, idx) => {
      lines.push(
        `      ${idx + 1}. ${b.label.trim() || `(Tanpa nama ${idx + 1})`}: ${formatTick(b.value)}`
      );
    });
    return lines;
  }

  if (diagram.type === 'line') {
    const scaleText =
      diagram.yMin.trim() && diagram.yMax.trim()
        ? `${diagram.yMin} s.d. ${diagram.yMax}${diagram.yStep.trim() ? ` (kelipatan ${diagram.yStep})` : ''}`
        : '(Belum diatur)';
    const lines = [
      '    [Diagram Garis]',
      `    Judul      : ${diagram.title.trim() || '(Belum diisi)'}`,
      `    Sumbu X    : ${diagram.xAxisName.trim() || '(Belum diisi)'}`,
      `    Sumbu Y    : ${diagram.yAxisName.trim() || '(Belum diisi)'} | Skala: ${scaleText}`,
      `    Garis hubung: ${diagram.connected ? 'Terhubung' : 'Tidak terhubung'}`,
      '    Titik data:',
    ];
    diagram.points.forEach((p, idx) => {
      lines.push(
        `      ${idx + 1}. ${p.label.trim() || `(Kolom ${idx + 1})`}: ${p.value === null ? '(Belum diletakkan)' : formatTick(p.value)}`
      );
    });
    return lines;
  }

  const slices = getPieAngles(diagram.dividers);
  const lines = [
    '    [Diagram Lingkaran]',
    `    Judul      : ${diagram.title.trim() || '(Belum diisi)'}`,
    '    Pembagian juring:',
  ];
  slices.forEach((s, idx) => {
    const pct = (s.size / 360) * 100;
    const lbl = (diagram.labels[idx] || '').trim() || `(Juring ${idx + 1})`;
    lines.push(`      ${idx + 1}. ${lbl}: ${formatTick(s.size)}° (${formatTick(pct)}%)`);
  });
  return lines;
}

/* =====================================================================
 * 1. BAR CHART BUILDER
 * ===================================================================== */
export function BarChartBuilder({
  data,
  onChange,
}: {
  data: BarDiagramData;
  onChange: (next: BarDiagramData) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingBarId, setDraggingBarId] = useState<string | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const scale = useMemo(
    () => parseAxisScale(data.yMin, data.yMax, data.yStep),
    [data.yMin, data.yMax, data.yStep]
  );
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  // Roomier SVG coordinate system with gentle horizontal scroll on narrow phones
  const width = 560;
  const height = 320;
  const marginLeft = 68;
  const marginRight = 20;
  const marginTop = 26;
  const marginBottom = 60;
  const plotW = width - marginLeft - marginRight;
  const plotH = height - marginTop - marginBottom;

  const valueToY = (v: number) => {
    if (!scale.valid) return marginTop + plotH;
    const ratio = (v - scale.min) / (scale.max - scale.min);
    return marginTop + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
  };

  useEffect(() => {
    if (!draggingBarId) return;

    const applyMove = (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      const sc = scaleRef.current;
      if (!svg || !sc.valid) return;
      const pt = clientPointToSvg(svg, clientX, clientY);
      const ratio = (marginTop + plotH - pt.y) / plotH;
      const raw = sc.min + ratio * (sc.max - sc.min);
      const nextVal = snapValue(raw, sc.min, sc.max, sc.step);
      const current = dataRef.current;
      onChangeRef.current({
        ...current,
        bars: current.bars.map((b) =>
          b.id === draggingBarId ? { ...b, value: nextVal } : b
        ),
      });
    };

    const handlePointerMove = (ev: PointerEvent) => {
      ev.preventDefault();
      applyMove(ev.clientX, ev.clientY);
    };
    const handleTouchMove = (ev: TouchEvent) => {
      const pt = getTouchOrMouseClient(ev);
      if (!pt) return;
      ev.preventDefault();
      applyMove(pt.clientX, pt.clientY);
    };
    const stopDrag = () => setDraggingBarId(null);

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', stopDrag);
    window.addEventListener('touchcancel', stopDrag);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', stopDrag);
      window.removeEventListener('touchcancel', stopDrag);
    };
  }, [draggingBarId, marginTop, plotH]);

  const startBarHandleDrag = (barId: string, e: React.PointerEvent | React.TouchEvent) => {
    if (!scale.valid) return;
    e.stopPropagation();
    if ('cancelable' in e && e.cancelable) e.preventDefault();
    setDraggingBarId(barId);
  };

  const slotW = plotW / Math.max(1, data.bars.length);
  const barW = Math.min(72, slotW * 0.56);

  const handleScaleChange = (field: 'yMin' | 'yMax' | 'yStep', val: string) => {
    const next = { ...data, [field]: val };
    const nextScale = parseAxisScale(next.yMin, next.yMax, next.yStep);
    if (nextScale.valid) {
      next.bars = next.bars.map((b) => ({
        ...b,
        value: Math.max(nextScale.min, Math.min(nextScale.max, b.value < nextScale.min ? nextScale.min : b.value)),
      }));
    }
    onChange(next);
  };

  const addBar = () => {
    if (data.bars.length >= 8) return;
    onChange({
      ...data,
      bars: [
        ...data.bars,
        { id: makeId('bar'), label: '', value: scale.valid ? scale.min : 0 },
      ],
    });
  };

  const removeBar = (barId: string) => {
    if (data.bars.length <= 2) return;
    onChange({
      ...data,
      bars: data.bars.filter((b) => b.id !== barId),
    });
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono uppercase tracking-wide text-amber-700">
            Kanvas Diagram Batang
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            Isi judul, nama kedua sumbu, dan skala sumbu tegak. Setelah skala terisi, geser <strong>pegangan oranye</strong> di ujung atas batang atau slider di bawah untuk mengubah tinggi batang (mengetuk area grafik tidak mengubah nilai).
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(createDefaultBarDiagram())}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Student-defined title & axes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-700">Judul Diagram</span>
          <input
            type="text"
            value={data.title}
            onChange={(e) => onChange({ ...data, title: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-amber-600 outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-700">Nama Sumbu Mendatar (X)</span>
          <input
            type="text"
            value={data.xAxisName}
            onChange={(e) => onChange({ ...data, xAxisName: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-amber-600 outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-700">Nama Sumbu Tegak (Y)</span>
          <input
            type="text"
            value={data.yAxisName}
            onChange={(e) => onChange({ ...data, yAxisName: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-amber-600 outline-none"
          />
        </label>
      </div>

      {/* Y-axis scale inputs */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-end sm:gap-3">
        <span className="block text-[11px] font-semibold text-slate-700 sm:pb-2">
          Skala sumbu tegak:
        </span>
        <div className="grid grid-cols-3 gap-2 sm:flex sm:items-end sm:gap-2.5">
          <label className="block sm:w-24">
            <span className="text-[11px] text-slate-500">Mulai dari</span>
            <input
              type="number"
              value={data.yMin}
              onChange={(e) => handleScaleChange('yMin', e.target.value)}
              className="mt-0.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-mono text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
            />
          </label>
          <label className="block sm:w-24">
            <span className="text-[11px] text-slate-500">Sampai</span>
            <input
              type="number"
              value={data.yMax}
              onChange={(e) => handleScaleChange('yMax', e.target.value)}
              className="mt-0.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-mono text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
            />
          </label>
          <label className="block sm:w-24">
            <span className="text-[11px] text-slate-500">Kelipatan</span>
            <input
              type="number"
              value={data.yStep}
              min="0.1"
              step="any"
              onChange={(e) => handleScaleChange('yStep', e.target.value)}
              className="mt-0.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-mono text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
            />
          </label>
        </div>
        <div className="sm:ml-auto flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={data.bars.length >= 8}
            onClick={addBar}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#1B5E9A] rounded-md hover:bg-[#2A72B5] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Batang</span>
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-4">
        {data.title.trim() ? (
          <p className="text-center font-display text-sm sm:text-base font-semibold text-slate-900 mb-2">
            {data.title}
          </p>
        ) : (
          <p className="text-center text-xs text-slate-400 italic mb-2">
            (Judul diagram belum diisi)
          </p>
        )}

        <div className="relative w-full overflow-x-auto">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            className="w-full min-w-[420px] sm:min-w-0 h-auto select-none"
            role="img"
            aria-label="Kanvas interaktif diagram batang"
          >
            {/* Horizontal grid lines & Y ticks */}
            {scale.valid ? (
              scale.ticks.map((t) => {
                const y = valueToY(t);
                return (
                  <g key={t}>
                    <line
                      x1={marginLeft}
                      y1={y}
                      x2={width - marginRight}
                      y2={y}
                      stroke={t === scale.min ? '#334155' : '#e2e8f0'}
                      strokeWidth={t === scale.min ? 1.8 : 1}
                    />
                    <text
                      x={marginLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-600 text-[11px] font-mono"
                    >
                      {formatTick(t)}
                    </text>
                  </g>
                );
              })
            ) : (
              [0, 1, 2, 3, 4].map((idx) => {
                const y = marginTop + (plotH / 4) * idx;
                return (
                  <g key={idx}>
                    <line
                      x1={marginLeft}
                      y1={y}
                      x2={width - marginRight}
                      y2={y}
                      stroke={idx === 4 ? '#334155' : '#e2e8f0'}
                      strokeDasharray={idx === 4 ? undefined : '4 4'}
                      strokeWidth={idx === 4 ? 1.8 : 1}
                    />
                    <text
                      x={marginLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-300 text-[11px] font-mono"
                    >
                      —
                    </text>
                  </g>
                );
              })
            )}

            {/* Y axis line */}
            <line
              x1={marginLeft}
              y1={marginTop}
              x2={marginLeft}
              y2={marginTop + plotH}
              stroke="#334155"
              strokeWidth={1.8}
            />

            {/* Y axis name */}
            <text
              x={20}
              y={marginTop + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 20 ${marginTop + plotH / 2})`}
              className={`text-[12px] font-semibold ${
                data.yAxisName.trim() ? 'fill-slate-800' : 'fill-slate-300'
              }`}
            >
              {data.yAxisName.trim() || '[Nama sumbu Y]'}
            </text>

            {/* X axis name */}
            <text
              x={marginLeft + plotW / 2}
              y={height - 10}
              textAnchor="middle"
              className={`text-[12px] font-semibold ${
                data.xAxisName.trim() ? 'fill-slate-800' : 'fill-slate-300'
              }`}
            >
              {data.xAxisName.trim() || '[Nama sumbu X]'}
            </text>

            {/* Bars */}
            {data.bars.map((bar, idx) => {
              const cx = marginLeft + slotW * idx + slotW / 2;
              const x = cx - barW / 2;
              const topY = scale.valid ? valueToY(bar.value) : marginTop + plotH;
              const barH = Math.max(0, marginTop + plotH - topY);
              const isDragging = draggingBarId === bar.id;
              return (
                <g key={bar.id}>
                  {/* Bar fill (non-interactive so accidental touch/scroll never shifts value) */}
                  <rect
                    x={x}
                    y={topY}
                    width={barW}
                    height={barH}
                    rx={4}
                    fill={isDragging ? '#d97706' : '#0f172a'}
                    className="pointer-events-none transition-colors"
                  />

                  {/* Dedicated draggable amber handle cap ONLY */}
                  {scale.valid && (
                    <g
                      className="cursor-ns-resize"
                      style={{ touchAction: 'none' }}
                      onPointerDown={(e) => startBarHandleDrag(bar.id, e)}
                      onTouchStart={(e) => startBarHandleDrag(bar.id, e)}
                    >
                      {/* Generous invisible finger target centered on handle cap */}
                      <rect
                        x={x - 10}
                        y={topY - 22}
                        width={barW + 20}
                        height={44}
                        rx={8}
                        fill="transparent"
                      />
                      <rect
                        x={x - 2}
                        y={topY - 7}
                        width={barW + 4}
                        height={14}
                        rx={5}
                        fill={isDragging ? '#d97706' : '#f59e0b'}
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                      <line
                        x1={cx - 12}
                        y1={topY - 2}
                        x2={cx + 12}
                        y2={topY - 2}
                        stroke="#78350f"
                        strokeWidth={1.6}
                        strokeLinecap="round"
                      />
                      <line
                        x1={cx - 12}
                        y1={topY + 2}
                        x2={cx + 12}
                        y2={topY + 2}
                        stroke="#78350f"
                        strokeWidth={1.6}
                        strokeLinecap="round"
                      />
                    </g>
                  )}

                  {/* Value above bar */}
                  {scale.valid && (
                    <text
                      x={cx}
                      y={Math.max(14, topY - 11)}
                      textAnchor="middle"
                      className="fill-slate-900 text-[11px] font-mono font-semibold pointer-events-none"
                    >
                      {formatTick(bar.value)}
                    </text>
                  )}

                  {/* Category label below X axis */}
                  <text
                    x={cx}
                    y={marginTop + plotH + 22}
                    textAnchor="middle"
                    className={`text-[11px] font-medium ${
                      bar.label.trim() ? 'fill-slate-700' : 'fill-slate-300'
                    }`}
                  >
                    {bar.label.trim() || `Kategori ${idx + 1}`}
                  </text>
                </g>
              );
            })}

            {/* Notice overlay if scale isn't set yet */}
            {!scale.valid && (
              <g className="pointer-events-none">
                <rect
                  x={marginLeft + plotW / 2 - 140}
                  y={marginTop + plotH / 2 - 22}
                  width={280}
                  height={44}
                  rx={8}
                  fill="#fffbeb"
                  stroke="#fcd34d"
                />
                <text
                  x={marginLeft + plotW / 2}
                  y={marginTop + plotH / 2 + 4}
                  textAnchor="middle"
                  className="fill-amber-900 text-[12px] font-medium"
                >
                  Isi angka &quot;Mulai dari&quot; dan &quot;Sampai&quot; dahulu
                </text>
              </g>
            )}
          </svg>
        </div>
        <p className="sm:hidden text-[11px] text-slate-400 text-center mt-1.5">
          Geser diagram ke kanan/kiri bila diperlukan.
        </p>
      </div>

      {/* Category names & sliders for fine control (especially friendly on HP) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        {data.bars.map((bar, idx) => (
          <div
            key={bar.id}
            className="bg-white border border-slate-200 rounded-lg p-2.5 sm:p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-slate-500">Batang {idx + 1}</span>
              {data.bars.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeBar(bar.id)}
                  aria-label={`Hapus batang ${idx + 1}`}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <input
              type="text"
              value={bar.label}
              onChange={(e) =>
                onChange({
                  ...data,
                  bars: data.bars.map((b) =>
                    b.id === bar.id ? { ...b, label: e.target.value } : b
                  ),
                })
              }
              aria-label={`Nama kategori batang ${idx + 1}`}
              className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
            />
            <div className="flex items-center gap-2">
              <input
                type="range"
                disabled={!scale.valid}
                min={scale.valid ? scale.min : 0}
                max={scale.valid ? scale.max : 10}
                step={scale.valid ? (Number.isInteger(scale.step) && scale.step >= 1 ? (scale.max - scale.min <= 10 ? 0.5 : 1) : 0.1) : 1}
                value={scale.valid ? Math.max(scale.min, Math.min(scale.max, bar.value)) : 0}
                onChange={(e) =>
                  onChange({
                    ...data,
                    bars: data.bars.map((b) =>
                      b.id === bar.id ? { ...b, value: Number(e.target.value) } : b
                    ),
                  })
                }
                className="flex-1 accent-amber-600 disabled:opacity-40"
              />
              <span className="font-mono text-xs font-semibold text-slate-800 w-10 text-right tabular-nums">
                {scale.valid ? formatTick(bar.value) : '—'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =====================================================================
 * 2. LINE CHART BUILDER
 * ===================================================================== */
export function LineChartBuilder({
  data,
  onChange,
}: {
  data: LineDiagramData;
  onChange: (next: LineDiagramData) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const scale = useMemo(
    () => parseAxisScale(data.yMin, data.yMax, data.yStep),
    [data.yMin, data.yMax, data.yStep]
  );
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  const width = 560;
  const height = 330;
  const marginLeft = 68;
  const marginRight = 22;
  const marginTop = 26;
  const marginBottom = 62;
  const plotW = width - marginLeft - marginRight;
  const plotH = height - marginTop - marginBottom;

  const colCount = data.points.length;
  const colX = (idx: number) =>
    colCount <= 1
      ? marginLeft + plotW / 2
      : marginLeft + (plotW / (colCount - 1)) * idx;

  const valueToY = (v: number) => {
    if (!scale.valid) return marginTop + plotH;
    const ratio = (v - scale.min) / (scale.max - scale.min);
    return marginTop + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
  };

  useEffect(() => {
    if (draggingIdx === null) return;

    const applyMove = (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      const sc = scaleRef.current;
      if (!svg || !sc.valid) return;
      const pt = clientPointToSvg(svg, clientX, clientY);
      const ratio = (marginTop + plotH - pt.y) / plotH;
      const raw = sc.min + ratio * (sc.max - sc.min);
      const val = snapValue(raw, sc.min, sc.max, sc.step);
      const current = dataRef.current;
      onChangeRef.current({
        ...current,
        points: current.points.map((p, i) =>
          i === draggingIdx ? { ...p, value: val } : p
        ),
      });
    };

    const handlePointerMove = (ev: PointerEvent) => {
      ev.preventDefault();
      applyMove(ev.clientX, ev.clientY);
    };
    const handleTouchMove = (ev: TouchEvent) => {
      const pt = getTouchOrMouseClient(ev);
      if (!pt) return;
      ev.preventDefault();
      applyMove(pt.clientX, pt.clientY);
    };
    const stopDrag = () => setDraggingIdx(null);

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', stopDrag);
    window.addEventListener('touchcancel', stopDrag);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', stopDrag);
      window.removeEventListener('touchcancel', stopDrag);
    };
  }, [draggingIdx, marginTop, plotH]);

  const startDotHandleDrag = (idx: number, e: React.PointerEvent | React.TouchEvent) => {
    if (!scale.valid) return;
    e.stopPropagation();
    if ('cancelable' in e && e.cancelable) e.preventDefault();
    setDraggingIdx(idx);
  };

  const addColumn = () => {
    if (data.points.length >= 12) return;
    onChange({
      ...data,
      points: [...data.points, { id: makeId('pt'), label: '', value: null }],
    });
  };

  const removeLastColumn = () => {
    if (data.points.length <= 2) return;
    onChange({
      ...data,
      points: data.points.slice(0, -1),
    });
  };

  const plottedPts = data.points
    .map((p, i) => ({ ...p, idx: i }))
    .filter((p) => p.value !== null && scale.valid);

  const polylinePoints = plottedPts
    .map((p) => `${colX(p.idx)},${valueToY(p.value as number)}`)
    .join(' ');

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono uppercase tracking-wide text-amber-700">
            Kanvas Diagram Garis
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            Isi judul, nama sumbu, skala sumbu tegak, dan label kolom. Tekan <strong>Letakkan titik</strong> pada kartu kolom di bawah, lalu geser <strong>titik oranye</strong> atau slidernya (mengetuk kisi-kisi grafik tidak mengubah titik).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange({ ...data, connected: !data.connected })}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
              data.connected
                ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {data.connected ? 'Garis hubung: Aktif' : 'Garis hubung: Mati'}
          </button>
          <button
            type="button"
            onClick={() => onChange(createDefaultLineDiagram())}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Title & Axis Names */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-700">Judul Diagram</span>
          <input
            type="text"
            value={data.title}
            onChange={(e) => onChange({ ...data, title: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-amber-600 outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-700">Nama Sumbu Mendatar (X)</span>
          <input
            type="text"
            value={data.xAxisName}
            onChange={(e) => onChange({ ...data, xAxisName: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-amber-600 outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-700">Nama Sumbu Tegak (Y)</span>
          <input
            type="text"
            value={data.yAxisName}
            onChange={(e) => onChange({ ...data, yAxisName: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-amber-600 outline-none"
          />
        </label>
      </div>

      {/* Y Scale & Column Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-end sm:gap-3">
        <span className="block text-[11px] font-semibold text-slate-700 sm:pb-2">
          Skala sumbu tegak:
        </span>
        <div className="grid grid-cols-3 gap-2 sm:flex sm:items-end sm:gap-2.5">
          <label className="block sm:w-24">
            <span className="text-[11px] text-slate-500">Mulai dari</span>
            <input
              type="number"
              value={data.yMin}
              onChange={(e) => onChange({ ...data, yMin: e.target.value })}
              className="mt-0.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-mono text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
            />
          </label>
          <label className="block sm:w-24">
            <span className="text-[11px] text-slate-500">Sampai</span>
            <input
              type="number"
              value={data.yMax}
              onChange={(e) => onChange({ ...data, yMax: e.target.value })}
              className="mt-0.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-mono text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
            />
          </label>
          <label className="block sm:w-24">
            <span className="text-[11px] text-slate-500">Kelipatan</span>
            <input
              type="number"
              value={data.yStep}
              min="0.1"
              step="any"
              onChange={(e) => onChange({ ...data, yStep: e.target.value })}
              className="mt-0.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-mono text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
            />
          </label>
        </div>

        <div className="sm:ml-auto flex items-center justify-end gap-2">
          <span className="text-[11px] font-mono text-slate-500">Kolom: {colCount}</span>
          <button
            type="button"
            disabled={colCount <= 2}
            onClick={removeLastColumn}
            className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            aria-label="Kurangi kolom"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={colCount >= 12}
            onClick={addColumn}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#1B5E9A] rounded-md hover:bg-[#2A72B5] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Kolom</span>
          </button>
        </div>
      </div>

      {/* Interactive SVG Grid */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-4">
        {data.title.trim() ? (
          <p className="text-center font-display text-sm sm:text-base font-semibold text-slate-900 mb-2">
            {data.title}
          </p>
        ) : (
          <p className="text-center text-xs text-slate-400 italic mb-2">
            (Judul diagram belum diisi)
          </p>
        )}

        <div className="w-full overflow-x-auto">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            className="w-full min-w-[430px] sm:min-w-0 h-auto select-none"
            role="img"
            aria-label="Kisi-kisi interaktif diagram garis"
          >
            {/* Horizontal grid lines */}
            {scale.valid
              ? scale.ticks.map((t) => {
                  const y = valueToY(t);
                  return (
                    <g key={t}>
                      <line
                        x1={marginLeft}
                        y1={y}
                        x2={width - marginRight}
                        y2={y}
                        stroke={t === scale.min ? '#334155' : '#e2e8f0'}
                        strokeWidth={t === scale.min ? 1.8 : 1}
                      />
                      <text
                        x={marginLeft - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-600 text-[11px] font-mono"
                      >
                        {formatTick(t)}
                      </text>
                    </g>
                  );
                })
              : [0, 1, 2, 3, 4].map((idx) => {
                  const y = marginTop + (plotH / 4) * idx;
                  return (
                    <g key={idx}>
                      <line
                        x1={marginLeft}
                        y1={y}
                        x2={width - marginRight}
                        y2={y}
                        stroke={idx === 4 ? '#334155' : '#e2e8f0'}
                        strokeDasharray={idx === 4 ? undefined : '4 4'}
                        strokeWidth={idx === 4 ? 1.8 : 1}
                      />
                      <text
                        x={marginLeft - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-300 text-[11px] font-mono"
                      >
                        —
                      </text>
                    </g>
                  );
                })}

            {/* Vertical grid lines */}
            {data.points.map((p, idx) => {
              const x = colX(idx);
              return (
                <g key={p.id}>
                  <line
                    x1={x}
                    y1={marginTop}
                    x2={x}
                    y2={marginTop + plotH}
                    stroke={idx === 0 ? '#334155' : '#e2e8f0'}
                    strokeWidth={idx === 0 ? 1.8 : 1}
                  />
                  <text
                    x={x}
                    y={marginTop + plotH + 22}
                    textAnchor="middle"
                    className={`text-[11px] font-mono ${
                      p.label.trim() ? 'fill-slate-700' : 'fill-slate-300'
                    }`}
                  >
                    {p.label.trim() || `K${idx + 1}`}
                  </text>
                </g>
              );
            })}

            {/* Axis Titles */}
            <text
              x={20}
              y={marginTop + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 20 ${marginTop + plotH / 2})`}
              className={`text-[12px] font-semibold ${
                data.yAxisName.trim() ? 'fill-slate-800' : 'fill-slate-300'
              }`}
            >
              {data.yAxisName.trim() || '[Nama sumbu Y]'}
            </text>
            <text
              x={marginLeft + plotW / 2}
              y={height - 10}
              textAnchor="middle"
              className={`text-[12px] font-semibold ${
                data.xAxisName.trim() ? 'fill-slate-800' : 'fill-slate-300'
              }`}
            >
              {data.xAxisName.trim() || '[Nama sumbu X]'}
            </text>

            {/* Connecting Line */}
            {data.connected && plottedPts.length >= 2 && (
              <polyline
                fill="none"
                stroke="#0f172a"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylinePoints}
                className="pointer-events-none"
              />
            )}

            {/* Plotted Points (ONLY orange dot handle is draggable) */}
            {plottedPts.map((p) => {
              const cx = colX(p.idx);
              const cy = valueToY(p.value as number);
              const isDrag = draggingIdx === p.idx;
              return (
                <g
                  key={p.id}
                  style={{ touchAction: 'none' }}
                  className="cursor-ns-resize"
                  onPointerDown={(e) => startDotHandleDrag(p.idx, e)}
                  onTouchStart={(e) => startDotHandleDrag(p.idx, e)}
                >
                  <circle cx={cx} cy={cy} r={24} fill="transparent" />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isDrag ? 10 : 8.5}
                    fill={isDrag ? '#d97706' : '#f59e0b'}
                    stroke="#0f172a"
                    strokeWidth={2.2}
                  />
                  <text
                    x={cx}
                    y={Math.max(14, cy - 15)}
                    textAnchor="middle"
                    className="fill-slate-900 text-[11px] font-mono font-semibold pointer-events-none"
                  >
                    {formatTick(p.value as number)}
                  </text>
                </g>
              );
            })}

            {!scale.valid && (
              <g className="pointer-events-none">
                <rect
                  x={marginLeft + plotW / 2 - 140}
                  y={marginTop + plotH / 2 - 22}
                  width={280}
                  height={44}
                  rx={8}
                  fill="#fffbeb"
                  stroke="#fcd34d"
                />
                <text
                  x={marginLeft + plotW / 2}
                  y={marginTop + plotH / 2 + 4}
                  textAnchor="middle"
                  className="fill-amber-900 text-[12px] font-medium"
                >
                  Isi angka &quot;Mulai dari&quot; dan &quot;Sampai&quot; dahulu
                </text>
              </g>
            )}
          </svg>
        </div>
        <p className="sm:hidden text-[11px] text-slate-400 text-center mt-1.5">
          Geser diagram ke kanan/kiri bila diperlukan.
        </p>
      </div>

      {/* Column X-axis labels & plotted values */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {data.points.map((p, idx) => (
          <div
            key={p.id}
            className="bg-white border border-slate-200 rounded-lg p-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-mono text-slate-500">K{idx + 1}</span>
              {p.value !== null && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...data,
                      points: data.points.map((pt, i) =>
                        i === idx ? { ...pt, value: null } : pt
                      ),
                    })
                  }
                  className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Hapus titik
                </button>
              )}
            </div>
            <input
              type="text"
              value={p.label}
              onChange={(e) =>
                onChange({
                  ...data,
                  points: data.points.map((pt, i) =>
                    i === idx ? { ...pt, label: e.target.value } : pt
                  ),
                })
              }
              aria-label={`Label kolom ${idx + 1}`}
              className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-mono text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
            />
            {p.value === null ? (
              <button
                type="button"
                disabled={!scale.valid}
                onClick={() =>
                  onChange({
                    ...data,
                    points: data.points.map((pt, i) =>
                      i === idx ? { ...pt, value: scale.min } : pt
                    ),
                  })
                }
                className="w-full py-1.5 rounded bg-[#D4E7FA] hover:bg-[#C2D9F0] disabled:opacity-40 text-[11px] font-semibold text-[#1B5E9A] cursor-pointer"
              >
                + Letakkan titik
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  disabled={!scale.valid}
                  min={scale.valid ? scale.min : 0}
                  max={scale.valid ? scale.max : 10}
                  step={
                    scale.valid
                      ? Number.isInteger(scale.step) && scale.step >= 1
                        ? scale.max - scale.min <= 10
                          ? 0.5
                          : 1
                        : 0.1
                      : 1
                  }
                  value={
                    scale.valid
                      ? Math.max(scale.min, Math.min(scale.max, p.value))
                      : 0
                  }
                  onChange={(e) =>
                    onChange({
                      ...data,
                      points: data.points.map((pt, i) =>
                        i === idx ? { ...pt, value: Number(e.target.value) } : pt
                      ),
                    })
                  }
                  className="flex-1 min-w-0 accent-amber-600"
                />
                <span className="font-mono text-[11px] font-semibold text-slate-800 w-9 text-right tabular-nums shrink-0">
                  {formatTick(p.value)}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* =====================================================================
 * 3. PIE CHART BUILDER (Clock-hand draggable dividers)
 * ===================================================================== */
export function PieChartBuilder({
  data,
  onChange,
}: {
  data: PieDiagramData;
  onChange: (next: PieDiagramData) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingDividerIdx, setDraggingDividerIdx] = useState<number | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const r = 120;

  const slices = useMemo(() => getPieAngles(data.dividers), [data.dividers]);

  const setDividerAngle = (divIdx: number, rawAngle: number) => {
    const current = dataRef.current;
    const minGap = 5;
    const prevBound = divIdx === 0 ? 0 : current.dividers[divIdx - 1];
    const nextBound =
      divIdx === current.dividers.length - 1 ? 360 : current.dividers[divIdx + 1];
    const clamped = Math.max(prevBound + minGap, Math.min(nextBound - minGap, rawAngle));
    const rounded = Math.round(clamped);
    const nextDividers = [...current.dividers];
    nextDividers[divIdx] = Math.max(
      prevBound + minGap,
      Math.min(nextBound - minGap, rounded)
    );
    onChangeRef.current({ ...current, dividers: nextDividers });
  };

  useEffect(() => {
    if (draggingDividerIdx === null) return;

    const applyMove = (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const pt = clientPointToSvg(svg, clientX, clientY);
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      setDividerAngle(draggingDividerIdx, deg);
    };

    const handlePointerMove = (ev: PointerEvent) => {
      ev.preventDefault();
      applyMove(ev.clientX, ev.clientY);
    };
    const handleTouchMove = (ev: TouchEvent) => {
      const pt = getTouchOrMouseClient(ev);
      if (!pt) return;
      ev.preventDefault();
      applyMove(pt.clientX, pt.clientY);
    };
    const stopDrag = () => setDraggingDividerIdx(null);

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', stopDrag);
    window.addEventListener('touchcancel', stopDrag);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', stopDrag);
      window.removeEventListener('touchcancel', stopDrag);
    };
  }, [draggingDividerIdx, cx, cy]);

  const startDividerHandleDrag = (
    divIdx: number,
    e: React.PointerEvent | React.TouchEvent
  ) => {
    e.stopPropagation();
    if ('cancelable' in e && e.cancelable) e.preventDefault();
    setDraggingDividerIdx(divIdx);
  };

  const addDivider = () => {
    if (data.dividers.length >= 5) return; // up to 6 sectors
    // Split the largest existing sector right down the middle
    let largestIdx = 0;
    let largestSize = -1;
    slices.forEach((s, i) => {
      if (s.size > largestSize) {
        largestSize = s.size;
        largestIdx = i;
      }
    });
    if (largestSize < 12) return;
    const mid = Math.round((slices[largestIdx].start + slices[largestIdx].end) / 2);
    const nextDividers = [...data.dividers, mid].sort((a, b) => a - b);
    const nextLabels = [...data.labels];
    nextLabels.splice(largestIdx + 1, 0, '');
    onChange({ ...data, dividers: nextDividers, labels: nextLabels });
  };

  const removeLastDivider = () => {
    if (data.dividers.length <= 1) return; // min 2 sectors
    onChange({
      ...data,
      dividers: data.dividers.slice(0, -1),
      labels: data.labels.slice(0, -1),
    });
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono uppercase tracking-wide text-amber-700">
            Kanvas Diagram Lingkaran
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            Tarik garis pembagi (seperti jarum jam) mengelilingi lingkaran untuk membentuk sudut tiap bagian, lalu beri nama masing-masing juring.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(createDefaultPieDiagram())}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Title & Divider Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <label className="block flex-1">
          <span className="text-[11px] font-semibold text-slate-700">Judul Diagram</span>
          <input
            type="text"
            value={data.title}
            onChange={(e) => onChange({ ...data, title: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-amber-600 outline-none"
          />
        </label>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={data.dividers.length <= 1}
            onClick={removeLastDivider}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
            <span>Kurangi Bagian</span>
          </button>
          <button
            type="button"
            disabled={data.dividers.length >= 5}
            onClick={addDivider}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-[#1B5E9A] rounded-lg hover:bg-[#2A72B5] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Garis Pembagi</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Interactive Circle Clock-Face Canvas */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 flex flex-col items-center">
          {data.title.trim() ? (
            <p className="text-center font-display text-sm sm:text-base font-semibold text-slate-900 mb-1">
              {data.title}
            </p>
          ) : (
            <p className="text-center text-xs text-slate-400 italic mb-1">
              (Judul diagram belum diisi)
            </p>
          )}
          <svg
            ref={svgRef}
            viewBox={`0 0 ${size} ${size}`}
            className="w-full max-w-[300px] sm:max-w-[320px] h-auto select-none"
            role="img"
            aria-label="Kanvas interaktif diagram lingkaran"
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
            {slices.map((s, idx) => {
              const color = PIE_SECTOR_COLORS[idx % PIE_SECTOR_COLORS.length];
              const midDeg = (s.start + s.end) / 2;
              const labelPos = polarToCartesian(cx, cy, r * 0.58, midDeg);
              const pct = (s.size / 360) * 100;
              return (
                <g key={idx}>
                  <path
                    d={describeSectorPath(cx, cy, r, s.start, s.end)}
                    fill={color}
                    stroke="#ffffff"
                    strokeWidth={2}
                    opacity={0.9}
                  />
                  {s.size >= 24 && (
                    <g className="pointer-events-none">
                      <text
                        x={labelPos.x}
                        y={labelPos.y - 3}
                        textAnchor="middle"
                        className="fill-white text-[11px] font-mono font-bold"
                      >
                        {formatTick(s.size)}°
                      </text>
                      <text
                        x={labelPos.x}
                        y={labelPos.y + 11}
                        textAnchor="middle"
                        className="fill-white/90 text-[10px] font-mono"
                      >
                        {formatTick(pct)}%
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Fixed 0° reference hand */}
            <line
              x1={cx}
              y1={cy}
              x2={cx}
              y2={cy - r}
              stroke="#0f172a"
              strokeWidth={2.5}
            />
            <circle cx={cx} cy={cy - r} r={4} fill="#0f172a" />

            {/* Draggable clock-hand divider lines (ONLY handle tip/line rotates) */}
            {data.dividers.map((deg, idx) => {
              const tip = polarToCartesian(cx, cy, r, deg);
              const isDrag = draggingDividerIdx === idx;
              return (
                <g
                  key={idx}
                  style={{ touchAction: 'none' }}
                  className="cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => startDividerHandleDrag(idx, e)}
                  onTouchStart={(e) => startDividerHandleDrag(idx, e)}
                >
                  <line
                    x1={cx}
                    y1={cy}
                    x2={tip.x}
                    y2={tip.y}
                    stroke="transparent"
                    strokeWidth={24}
                  />
                  <line
                    x1={cx}
                    y1={cy}
                    x2={tip.x}
                    y2={tip.y}
                    stroke={isDrag ? '#fbbf24' : '#f59e0b'}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                  />
                  <circle cx={tip.x} cy={tip.y} r={26} fill="transparent" />
                  <circle
                    cx={tip.x}
                    cy={tip.y}
                    r={isDrag ? 14 : 12}
                    fill="#f59e0b"
                    stroke="#0f172a"
                    strokeWidth={2.2}
                  />
                </g>
              );
            })}

            {/* Center hub */}
            <circle cx={cx} cy={cy} r={6} fill="#0f172a" stroke="#ffffff" strokeWidth={2} />
          </svg>
          <p className="text-[11px] text-slate-500 text-center mt-1">
            Titik hitam di atas (0°) adalah garis awal tetap. Tarik bulatan oranye seperti jarum jam untuk mengatur sudut juring.
          </p>
        </div>

        {/* Sector Legend & Angle Fine-Tuning */}
        <div className="lg:col-span-6 space-y-2.5">
          {slices.map((s, idx) => {
            const color = PIE_SECTOR_COLORS[idx % PIE_SECTOR_COLORS.length];
            const pct = (s.size / 360) * 100;
            const canNudgeRight = idx < data.dividers.length;
            return (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-lg p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3.5 h-3.5 rounded-sm shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-xs font-semibold text-slate-800">
                      Juring {idx + 1}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {formatTick(s.size)}° · {formatTick(pct)}%
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={data.labels[idx] || ''}
                    onChange={(e) => {
                      const nextLabels = [...data.labels];
                      nextLabels[idx] = e.target.value;
                      onChange({ ...data, labels: nextLabels });
                    }}
                    aria-label={`Nama bagian ${idx + 1}`}
                    className="flex-1 min-w-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
                  />
                  {canNudgeRight && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDividerAngle(idx, data.dividers[idx] - 1)}
                        className="w-7 h-7 rounded border border-slate-200 bg-slate-50 text-xs font-mono text-slate-700 hover:bg-slate-100 cursor-pointer"
                        title="Kurangi 1 derajat"
                        aria-label={`Kurangi sudut juring ${idx + 1} sebesar 1 derajat`}
                      >
                        -1°
                      </button>
                      <button
                        type="button"
                        onClick={() => setDividerAngle(idx, data.dividers[idx] + 1)}
                        className="w-7 h-7 rounded border border-slate-200 bg-slate-50 text-xs font-mono text-slate-700 hover:bg-slate-100 cursor-pointer"
                        title="Tambah 1 derajat"
                        aria-label={`Tambah sudut juring ${idx + 1} sebesar 1 derajat`}
                      >
                        +1°
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <p className="text-[11px] text-slate-500 font-mono text-right tabular-nums">
            Total sudut: {formatTick(slices.reduce((a, b) => a + b.size, 0))}° (100%)
          </p>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * Unified wrapper & Print-friendly preview
 * ===================================================================== */
export function InteractiveDiagramField({
  type,
  value,
  onChange,
}: {
  type: DiagramBuilderType;
  value?: DiagramState;
  onChange: (next: DiagramState) => void;
}) {
  const current =
    value && value.type === type ? value : createDefaultDiagram(type);

  if (current.type === 'bar') {
    return <BarChartBuilder data={current} onChange={onChange} />;
  }
  if (current.type === 'line') {
    return <LineChartBuilder data={current} onChange={onChange} />;
  }
  return <PieChartBuilder data={current} onChange={onChange} />;
}

/* =====================================================================
 * Read-only SVG Diagram Preview (for Teacher Dashboard)
 * ===================================================================== */
export function DiagramPreview({ diagram }: { diagram: DiagramState }) {
  if (diagram.type === 'bar') {
    const scale = parseAxisScale(diagram.yMin, diagram.yMax, diagram.yStep);
    const width = 520;
    const height = 270;
    const marginLeft = 58;
    const marginRight = 18;
    const marginTop = 24;
    const marginBottom = 50;
    const plotW = width - marginLeft - marginRight;
    const plotH = height - marginTop - marginBottom;
    const slotW = plotW / Math.max(1, diagram.bars.length);
    const barW = Math.min(64, slotW * 0.56);
    const valueToY = (v: number) => {
      if (!scale.valid) return marginTop + plotH;
      const ratio = (v - scale.min) / (scale.max - scale.min);
      return marginTop + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
    };

    return (
      <div className="bg-white border border-[#C2D6EA] rounded-xl p-3 space-y-2">
        <p className="text-center text-xs font-bold text-[#132338]">
          {diagram.title.trim() || 'Diagram Batang'}
        </p>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {scale.valid
            ? scale.ticks.map((t) => {
                const y = valueToY(t);
                return (
                  <g key={t}>
                    <line
                      x1={marginLeft}
                      y1={y}
                      x2={width - marginRight}
                      y2={y}
                      stroke={t === scale.min ? '#334155' : '#e2e8f0'}
                      strokeWidth={t === scale.min ? 1.5 : 1}
                    />
                    <text
                      x={marginLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-600 text-[10px] font-mono"
                    >
                      {formatTick(t)}
                    </text>
                  </g>
                );
              })
            : null}
          <line
            x1={marginLeft}
            y1={marginTop}
            x2={marginLeft}
            y2={marginTop + plotH}
            stroke="#334155"
            strokeWidth={1.5}
          />
          <text
            x={16}
            y={marginTop + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${marginTop + plotH / 2})`}
            className="fill-slate-700 text-[10px] font-semibold"
          >
            {diagram.yAxisName.trim() || 'Sumbu Y'}
          </text>
          <text
            x={marginLeft + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            className="fill-slate-700 text-[10px] font-semibold"
          >
            {diagram.xAxisName.trim() || 'Sumbu X'}
          </text>
          {diagram.bars.map((b, idx) => {
            const cx = marginLeft + slotW * idx + slotW / 2;
            const x = cx - barW / 2;
            const topY = valueToY(b.value);
            const barH = Math.max(0, marginTop + plotH - topY);
            return (
              <g key={b.id}>
                <rect x={x} y={topY} width={barW} height={barH} rx={3} fill="#1B5E9A" />
                <text
                  x={cx}
                  y={Math.max(12, topY - 5)}
                  textAnchor="middle"
                  className="fill-slate-900 text-[10px] font-mono font-semibold"
                >
                  {formatTick(b.value)}
                </text>
                <text
                  x={cx}
                  y={marginTop + plotH + 18}
                  textAnchor="middle"
                  className="fill-slate-700 text-[10px]"
                >
                  {b.label.trim() || `K${idx + 1}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  if (diagram.type === 'line') {
    const scale = parseAxisScale(diagram.yMin, diagram.yMax, diagram.yStep);
    const width = 520;
    const height = 270;
    const marginLeft = 58;
    const marginRight = 20;
    const marginTop = 24;
    const marginBottom = 50;
    const plotW = width - marginLeft - marginRight;
    const plotH = height - marginTop - marginBottom;
    const colCount = diagram.points.length;
    const colX = (idx: number) =>
      colCount <= 1
        ? marginLeft + plotW / 2
        : marginLeft + (plotW / (colCount - 1)) * idx;
    const valueToY = (v: number) => {
      if (!scale.valid) return marginTop + plotH;
      const ratio = (v - scale.min) / (scale.max - scale.min);
      return marginTop + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
    };
    const plotted = diagram.points
      .map((p, idx) => ({ ...p, idx }))
      .filter((p) => p.value !== null && scale.valid);
    const poly = plotted.map((p) => `${colX(p.idx)},${valueToY(p.value as number)}`).join(' ');

    return (
      <div className="bg-white border border-[#C2D6EA] rounded-xl p-3 space-y-2">
        <p className="text-center text-xs font-bold text-[#132338]">
          {diagram.title.trim() || 'Diagram Garis'}
        </p>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {scale.valid &&
            scale.ticks.map((t) => {
              const y = valueToY(t);
              return (
                <g key={t}>
                  <line
                    x1={marginLeft}
                    y1={y}
                    x2={width - marginRight}
                    y2={y}
                    stroke={t === scale.min ? '#334155' : '#e2e8f0'}
                    strokeWidth={t === scale.min ? 1.5 : 1}
                  />
                  <text
                    x={marginLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-600 text-[10px] font-mono"
                  >
                    {formatTick(t)}
                  </text>
                </g>
              );
            })}
          {diagram.points.map((p, idx) => (
            <g key={p.id}>
              <line
                x1={colX(idx)}
                y1={marginTop}
                x2={colX(idx)}
                y2={marginTop + plotH}
                stroke={idx === 0 ? '#334155' : '#e2e8f0'}
                strokeWidth={idx === 0 ? 1.5 : 1}
              />
              <text
                x={colX(idx)}
                y={marginTop + plotH + 18}
                textAnchor="middle"
                className="fill-slate-700 text-[10px] font-mono"
              >
                {p.label.trim() || `K${idx + 1}`}
              </text>
            </g>
          ))}
          <text
            x={16}
            y={marginTop + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${marginTop + plotH / 2})`}
            className="fill-slate-700 text-[10px] font-semibold"
          >
            {diagram.yAxisName.trim() || 'Sumbu Y'}
          </text>
          <text
            x={marginLeft + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            className="fill-slate-700 text-[10px] font-semibold"
          >
            {diagram.xAxisName.trim() || 'Sumbu X'}
          </text>
          {diagram.connected && plotted.length >= 2 && (
            <polyline fill="none" stroke="#1B5E9A" strokeWidth={2.5} points={poly} />
          )}
          {plotted.map((p) => {
            const cx = colX(p.idx);
            const cy = valueToY(p.value as number);
            return (
              <g key={p.id}>
                <circle cx={cx} cy={cy} r={5} fill="#f59e0b" stroke="#0f172a" strokeWidth={1.5} />
                <text
                  x={cx}
                  y={Math.max(12, cy - 9)}
                  textAnchor="middle"
                  className="fill-slate-900 text-[10px] font-mono font-semibold"
                >
                  {formatTick(p.value as number)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  const size = 240;
  const cx = size / 2;
  const cy = size / 2;
  const r = 92;
  const slices = getPieAngles(diagram.dividers);

  return (
    <div className="bg-white border border-[#C2D6EA] rounded-xl p-3 space-y-2">
      <p className="text-center text-xs font-bold text-[#132338]">
        {diagram.title.trim() || 'Diagram Lingkaran'}
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-48 h-48 shrink-0">
          {slices.map((s, idx) => {
            const color = PIE_SECTOR_COLORS[idx % PIE_SECTOR_COLORS.length];
            const mid = (s.start + s.end) / 2;
            const lp = polarToCartesian(cx, cy, r * 0.58, mid);
            const pct = (s.size / 360) * 100;
            return (
              <g key={idx}>
                <path
                  d={describeSectorPath(cx, cy, r, s.start, s.end)}
                  fill={color}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                {s.size >= 26 && (
                  <text
                    x={lp.x}
                    y={lp.y + 3}
                    textAnchor="middle"
                    className="fill-white text-[9px] font-mono font-bold"
                  >
                    {formatTick(pct)}%
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <ul className="space-y-1.5 text-xs text-[#132338] w-full sm:w-auto">
          {slices.map((s, idx) => {
            const color = PIE_SECTOR_COLORS[idx % PIE_SECTOR_COLORS.length];
            const pct = (s.size / 360) * 100;
            return (
              <li key={idx} className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-sm shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span className="font-semibold">
                  {(diagram.labels[idx] || '').trim() || `Juring ${idx + 1}`}:
                </span>
                <span className="font-mono text-[#455870]">
                  {formatTick(s.size)}° ({formatTick(pct)}%)
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
