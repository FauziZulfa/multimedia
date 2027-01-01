import { jsPDF } from 'jspdf';
import { INVESTIGATION_STEPS, MISSIONS } from '../data/defaults';
import {
  BarDiagramData,
  DiagramState,
  LineDiagramData,
  MeetingNumber,
  MissionProgress,
  PieDiagramData,
} from '../types';
import { PIE_SECTOR_COLORS } from '../components/DiagramBuilders';

function fmtNum(n: number): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function drawPieSector(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  fillRgb: [number, number, number]
) {
  const steps = Math.max(8, Math.ceil((endDeg - startDeg) / 5));
  const points: [number, number][] = [[cx, cy]];
  for (let i = 0; i <= steps; i++) {
    const deg = startDeg + ((endDeg - startDeg) * i) / steps;
    const rad = ((deg - 90) * Math.PI) / 180;
    points.push([cx + r * Math.cos(rad), cy + r * Math.sin(rad)]);
  }
  doc.setFillColor(fillRgb[0], fillRgb[1], fillRgb[2]);
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.5);
  // Build lines relative to start point
  const lines: [number, number][] = [];
  for (let i = 1; i < points.length; i++) {
    lines.push([points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]]);
  }
  doc.lines(lines, points[0][0], points[0][1], [1, 1], 'FD', true);
}

function drawBarPreview(
  doc: jsPDF,
  d: BarDiagramData,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const min = Number(d.yMin);
  const max = Number(d.yMax);
  const valid = d.yMin.trim() !== '' && d.yMax.trim() !== '' && Number.isFinite(min) && Number.isFinite(max) && max > min;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(d.title.trim() || 'Diagram Batang', x + w / 2, y + 6, { align: 'center' });

  const pL = x + 16;
  const pR = x + w - 8;
  const pT = y + 11;
  const pB = y + h - 12;
  const plotW = pR - pL;
  const plotH = pB - pT;

  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.4);
  doc.line(pL, pT, pL, pB);
  doc.line(pL, pB, pR, pB);

  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);

  if (valid) {
    for (let i = 0; i <= 4; i++) {
      const val = min + ((max - min) * i) / 4;
      const ly = pB - (plotH * i) / 4;
      if (i > 0) {
        doc.setDrawColor(226, 232, 240);
        doc.line(pL, ly, pR, ly);
      }
      doc.text(fmtNum(val), pL - 2, ly + 1.5, { align: 'right' });
    }
    const slotW = plotW / Math.max(1, d.bars.length);
    const barW = Math.min(18, slotW * 0.56);
    d.bars.forEach((b, idx) => {
      const ratio = Math.max(0, Math.min(1, (b.value - min) / (max - min)));
      const bh = ratio * plotH;
      const bx = pL + slotW * idx + (slotW - barW) / 2;
      const by = pB - bh;
      doc.setFillColor(15, 23, 42);
      if (bh > 0.2) {
        doc.rect(bx, by, barW, bh, 'F');
      }
      doc.setTextColor(15, 23, 42);
      doc.text(fmtNum(b.value), bx + barW / 2, Math.max(pT + 2, by - 1.5), { align: 'center' });
      doc.setTextColor(71, 85, 105);
      const lbl = (b.label.trim() || `K${idx + 1}`).slice(0, 12);
      doc.text(lbl, bx + barW / 2, pB + 4.5, { align: 'center' });
    });
  } else {
    doc.text('Skala sumbu tegak belum diisi.', pL + plotW / 2, pT + plotH / 2, { align: 'center' });
  }

  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  if (d.xAxisName.trim()) {
    doc.text(`Sumbu X: ${d.xAxisName.trim()}`, pL + plotW / 2, y + h - 2.5, { align: 'center' });
  }
  if (d.yAxisName.trim()) {
    doc.text(`Sumbu Y: ${d.yAxisName.trim()}`, x + 4, y + 6);
  }
}

function drawLinePreview(
  doc: jsPDF,
  d: LineDiagramData,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const min = Number(d.yMin);
  const max = Number(d.yMax);
  const valid = d.yMin.trim() !== '' && d.yMax.trim() !== '' && Number.isFinite(min) && Number.isFinite(max) && max > min;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(d.title.trim() || 'Diagram Garis', x + w / 2, y + 6, { align: 'center' });

  const pL = x + 16;
  const pR = x + w - 8;
  const pT = y + 11;
  const pB = y + h - 12;
  const plotW = pR - pL;
  const plotH = pB - pT;

  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.4);
  doc.line(pL, pT, pL, pB);
  doc.line(pL, pB, pR, pB);

  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);

  if (valid) {
    for (let i = 0; i <= 4; i++) {
      const val = min + ((max - min) * i) / 4;
      const ly = pB - (plotH * i) / 4;
      if (i > 0) {
        doc.setDrawColor(226, 232, 240);
        doc.line(pL, ly, pR, ly);
      }
      doc.text(fmtNum(val), pL - 2, ly + 1.5, { align: 'right' });
    }
    const count = d.points.length;
    const pts: { px: number; py: number; val: number; lbl: string }[] = [];
    d.points.forEach((p, idx) => {
      const px = count <= 1 ? pL + plotW / 2 : pL + (plotW / (count - 1)) * idx;
      const lbl = (p.label.trim() || `K${idx + 1}`).slice(0, 8);
      doc.setTextColor(71, 85, 105);
      doc.text(lbl, px, pB + 4.5, { align: 'center' });
      if (p.value !== null) {
        const ratio = Math.max(0, Math.min(1, (p.value - min) / (max - min)));
        const py = pB - ratio * plotH;
        pts.push({ px, py, val: p.value, lbl });
      }
    });
    if (d.connected && pts.length >= 2) {
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.7);
      for (let i = 1; i < pts.length; i++) {
        doc.line(pts[i - 1].px, pts[i - 1].py, pts[i].px, pts[i].py);
      }
    }
    pts.forEach((pt) => {
      doc.setFillColor(245, 158, 11);
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.4);
      doc.circle(pt.px, pt.py, 1.5, 'FD');
      doc.setTextColor(15, 23, 42);
      doc.text(fmtNum(pt.val), pt.px, Math.max(pT + 2, pt.py - 2.2), { align: 'center' });
    });
  } else {
    doc.text('Skala sumbu tegak belum diisi.', pL + plotW / 2, pT + plotH / 2, { align: 'center' });
  }

  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  if (d.xAxisName.trim()) {
    doc.text(`Sumbu X: ${d.xAxisName.trim()}`, pL + plotW / 2, y + h - 2.5, { align: 'center' });
  }
  if (d.yAxisName.trim()) {
    doc.text(`Sumbu Y: ${d.yAxisName.trim()}`, x + 4, y + 6);
  }
}

function drawPiePreview(
  doc: jsPDF,
  d: PieDiagramData,
  x: number,
  y: number,
  w: number,
  h: number
) {
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(d.title.trim() || 'Diagram Lingkaran', x + w / 2, y + 6, { align: 'center' });

  const bounds = [0, ...d.dividers, 360];
  const cx = x + 36;
  const cy = y + h / 2 + 2;
  const r = Math.min(20, (h - 16) / 2);

  for (let i = 0; i < bounds.length - 1; i++) {
    const rgb = hexToRgb(PIE_SECTOR_COLORS[i % PIE_SECTOR_COLORS.length]);
    drawPieSector(doc, cx, cy, r, bounds[i], bounds[i + 1], rgb);
  }

  // Legend
  doc.setFontSize(7.2);
  doc.setFont('helvetica', 'normal');
  let ly = y + 15;
  for (let i = 0; i < bounds.length - 1; i++) {
    const deg = bounds[i + 1] - bounds[i];
    const pct = (deg / 360) * 100;
    const rgb = hexToRgb(PIE_SECTOR_COLORS[i % PIE_SECTOR_COLORS.length]);
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.rect(x + 68, ly - 2.6, 3.2, 3.2, 'F');
    const lbl = (d.labels[i] || '').trim() || `Juring ${i + 1}`;
    doc.setTextColor(15, 23, 42);
    doc.text(`${lbl}: ${fmtNum(deg)}° (${fmtNum(pct)}%)`, x + 74, ly);
    ly += 5.5;
  }
}

export function downloadMeetingPdf(
  meeting: MeetingNumber,
  missionsProgress: Record<string, MissionProgress>,
  _groupName: string,
  groupMembers: string,
  groupNumber: string
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  let cursorY = 14;

  const ensureSpace = (needed: number) => {
    if (cursorY + needed > pageH - 14) {
      doc.addPage();
      cursorY = 14;
    }
  };

  // Top Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 28, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 28, pageW, 1.5, 'F');

  doc.setTextColor(251, 191, 36);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('SINAU PRABHA  ·  LKPD KELOMPOK', marginX, 10);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(
    `Rekap LKPD Pertemuan ${meeting}: ${meeting === 1 ? 'Menyajikan Data' : 'Menafsirkan Data'}`,
    marginX,
    18
  );

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  const dateText = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  doc.text(`Tanggal Unduh: ${dateText}`, marginX, 24);

  cursorY = 36;

  // Group Info Box (Kelompok & Anggota Kelompok)
  doc.setFontSize(8.5);
  const memberLines = doc.splitTextToSize(
    groupMembers.trim() || '(Belum diisi)',
    contentW - 36
  );
  const infoBoxH = Math.max(18, 12 + memberLines.length * 4.2);

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(marginX, cursorY, contentW, infoBoxH, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('Kelompok:', marginX + 4, cursorY + 6.5);
  doc.text('Anggota Kelompok:', marginX + 4, cursorY + 13);

  doc.setFont('helvetica', 'normal');
  doc.text(groupNumber.trim() || '(Belum diisi)', marginX + 24, cursorY + 6.5);
  doc.text(memberLines, marginX + 34, cursorY + 13);

  cursorY += infoBoxH + 6;

  const meetingMissions = MISSIONS.filter((m) => m.meeting === meeting);

  meetingMissions.forEach((mission, mIdx) => {
    const progress = missionsProgress[mission.id];
    const qa = progress?.questionAnswers || {};
    const diagrams = progress?.diagrams || {};

    if (mIdx > 0) {
      ensureSpace(24);
      cursorY += 4;
    }

    // Mission Banner
    ensureSpace(16);
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(marginX, cursorY, contentW, 10, 1.5, 1.5, 'F');
    doc.setTextColor(251, 191, 36);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(mission.caseCode, marginX + 4, cursorY + 6.4);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9.5);
    doc.text(mission.title, marginX + 20, cursorY + 6.5);
    cursorY += 14;

    const sections =
      mission.parts && mission.parts.length > 0
        ? mission.parts.map((part) => ({
            title: part.title,
            screens: part.screens,
            checklist: progress?.partChecklists?.[part.id] || {
              understand: false,
              plan: false,
              execute: false,
              review: false,
            },
          }))
        : [
            {
              title: null as string | null,
              screens: mission.screens!,
              checklist: progress?.checklist || {
                understand: false,
                plan: false,
                execute: false,
                review: false,
              },
            },
          ];

    sections.forEach((sec) => {
      if (sec.title) {
        ensureSpace(12);
        doc.setFontSize(9.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(180, 83, 9);
        doc.text(sec.title, marginX + 1, cursorY + 4);
        doc.setDrawColor(245, 158, 11);
        doc.setLineWidth(0.4);
        doc.line(marginX, cursorY + 5.8, marginX + contentW, cursorY + 5.8);
        cursorY += 9;
      }

      INVESTIGATION_STEPS.forEach((step) => {
        const scr = sec.screens[step.key];
        const done = sec.checklist[step.key];
        ensureSpace(14);

        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(scr.title, marginX + 1, cursorY + 4);

        doc.setFontSize(7.5);
        if (done) {
          doc.setTextColor(4, 120, 87);
          doc.text('[Selesai]', marginX + contentW - 1, cursorY + 4, { align: 'right' });
        } else {
          doc.setTextColor(100, 116, 139);
          doc.text('[Belum dicentang]', marginX + contentW - 1, cursorY + 4, { align: 'right' });
        }
        cursorY += 6.5;

        scr.questions.forEach((q, qIdx) => {
          const qText = scr.questions.length > 1 ? `${qIdx + 1}. ${q.text}` : q.text;
          const qLines = doc.splitTextToSize(qText, contentW - 4);
          ensureSpace(qLines.length * 4 + 12);

          doc.setFontSize(8);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(51, 65, 85);
          doc.text(qLines, marginX + 2, cursorY + 3);
          cursorY += qLines.length * 3.8 + 2.5;

          const diag: DiagramState | undefined = diagrams[q.id];
          if (diag) {
            const boxH = diag.type === 'pie' ? 50 : 56;
            ensureSpace(boxH + 4);
            if (diag.type === 'bar') {
              drawBarPreview(doc, diag, marginX + 2, cursorY, contentW - 4, boxH);
            } else if (diag.type === 'line') {
              drawLinePreview(doc, diag, marginX + 2, cursorY, contentW - 4, boxH);
            } else {
              drawPiePreview(doc, diag, marginX + 2, cursorY, contentW - 4, boxH);
            }
            cursorY += boxH + 3.5;
          }

          const ansText = (qa[q.id] || '').trim() || '(Belum diisi)';
          const ansLines = doc.splitTextToSize(ansText, contentW - 8);
          const ansBoxH = Math.max(9, ansLines.length * 3.9 + 5);
          ensureSpace(ansBoxH + 3);

          doc.setDrawColor(226, 232, 240);
          doc.setFillColor(255, 255, 255);
          doc.roundedRect(marginX + 2, cursorY, contentW - 4, ansBoxH, 1.5, 1.5, 'FD');

          doc.setFontSize(8);
          doc.setFont('helvetica', 'normal');
          if ((qa[q.id] || '').trim()) {
            doc.setTextColor(15, 23, 42);
          } else {
            doc.setTextColor(148, 163, 184);
          }
          doc.text(ansLines, marginX + 5, cursorY + 5);
          cursorY += ansBoxH + 4;
        });

        cursorY += 2;
      });
    });
  });

  // Footer page numbers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      `SINAU PRABHA — Pertemuan ${meeting}  |  Halaman ${p} dari ${totalPages}`,
      pageW / 2,
      pageH - 7,
      { align: 'center' }
    );
  }

  const rawSlug = groupNumber.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const slug = rawSlug ? `kelompok-${rawSlug}` : 'kelompok';
  doc.save(`lkpd-pertemuan-${meeting}-${slug}.pdf`);
}
