import QRCode from 'qrcode';
import type { OverallAcademicSummary, SemesterCalculationResult } from '../types';
import { getDegreeClassification } from './classification';

export interface AchievementCardParams {
  fullName: string;
  rollNumber: string;
  yearCategory: string;
  summary: OverallAcademicSummary;
  semesters: SemesterCalculationResult[];
  verifiedMarksheetsCount: number;
  verificationUrl: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates and downloads a 1200x675 shareable PNG Achievement Card with
 * student CGPA, 6-semester summary, classification, and scannable verification QR.
 */
export async function downloadAchievementCardPng(
  params: AchievementCardParams
): Promise<void> {
  const {
    fullName,
    rollNumber,
    yearCategory,
    summary,
    semesters,
    verifiedMarksheetsCount,
    verificationUrl,
  } = params;

  const W = 1200;
  const H = 675;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available.');
  }

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#07142b');
  grad.addColorStop(0.55, '#0b1b3a');
  grad.addColorStop(1, '#090d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative glow circles
  ctx.fillStyle = 'rgba(14, 135, 234, 0.14)';
  ctx.beginPath();
  ctx.arc(1050, 110, 260, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(16, 185, 129, 0.10)';
  ctx.beginPath();
  ctx.arc(140, 590, 220, 0, Math.PI * 2);
  ctx.fill();

  // Outer card frame
  ctx.strokeStyle = 'rgba(124, 197, 251, 0.25)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 28);
  ctx.stroke();

  // Top Pill: Department
  ctx.fillStyle = 'rgba(14, 135, 234, 0.22)';
  drawRoundedRect(ctx, 64, 62, 470, 38, 19);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 165, 246, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#bae0fd';
  ctx.font = '700 15px Inter, -apple-system, sans-serif';
  ctx.fillText('KPRCAS • B.SC. CSDA ACADEMIC ACHIEVEMENT', 86, 86);

  // Classification Pill top-right if present
  const classification = getDegreeClassification(summary.cgpa);
  if (classification) {
    const label = classification.label.toUpperCase();
    ctx.font = '700 14px Inter, -apple-system, sans-serif';
    const textW = ctx.measureText(label).width;
    const pillW = Math.max(180, textW + 44);
    const pillX = W - 64 - pillW;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
    drawRoundedRect(ctx, pillX, 62, pillW, 38, 19);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.fillText(label, pillX + 22, 86);
  }

  // Student Name & Identity
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px Inter, -apple-system, sans-serif';
  const displayName = fullName.length > 30 ? `${fullName.slice(0, 29)}…` : fullName;
  ctx.fillText(displayName || 'CSDA Scholar', 64, 168);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 21px Inter, -apple-system, monospace';
  const metaParts = [rollNumber, yearCategory !== 'Other' ? yearCategory : null]
    .filter(Boolean)
    .join('  •  ');
  ctx.fillText(metaParts, 64, 206);

  // Main Metrics Cards Row (CGPA, Overall %, Credits, Verified Docs)
  const cardY = 242;
  const cardH = 148;

  // 1) CGPA Highlight Box
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  drawRoundedRect(ctx, 64, cardY, 290, cardH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 165, 246, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#7cc5fb';
  ctx.font = '700 14px Inter, -apple-system, sans-serif';
  ctx.fillText(summary.isFinalCGPA ? 'FINAL CGPA' : 'CURRENT CGPA', 90, cardY + 34);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px Inter, -apple-system, monospace';
  ctx.fillText(summary.displayCgpa, 90, cardY + 102);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 16px Inter, -apple-system, sans-serif';
  ctx.fillText('/ 10.00 Scale', 90, cardY + 130);

  // 2) Overall Percentage Box
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  drawRoundedRect(ctx, 376, cardY, 250, cardH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
  ctx.stroke();

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '700 14px Inter, -apple-system, sans-serif';
  ctx.fillText('OVERALL %', 402, cardY + 34);

  ctx.fillStyle = '#34d399';
  ctx.font = '800 42px Inter, -apple-system, monospace';
  ctx.fillText(summary.displayOverallPercentage, 402, cardY + 96);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 15px Inter, -apple-system, monospace';
  ctx.fillText(`${summary.totalMarksObtained} / ${summary.totalMaxMarks} Marks`, 402, cardY + 128);

  // 3) Credits & Drive Verified Box
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  drawRoundedRect(ctx, 648, cardY, 276, cardH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 14px Inter, -apple-system, sans-serif';
  ctx.fillText('CREDITS & VERIFICATION', 674, cardY + 34);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px Inter, -apple-system, monospace';
  ctx.fillText(`${summary.completedCredits} / ${summary.totalEligibleCredits}`, 674, cardY + 92);

  ctx.fillStyle = '#2dd4bf';
  ctx.font = '700 15px Inter, -apple-system, sans-serif';
  ctx.fillText(
    `${summary.completedSemestersCount}/6 Sems  •  ${verifiedMarksheetsCount} Docs Verified`,
    674,
    cardY + 128
  );

  // Bottom 6-Semester Grid
  const semMap = new Map(semesters.map((s) => [s.semester, s]));
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 14px Inter, -apple-system, sans-serif';
  ctx.fillText('SEMESTER-WISE SGPA BREAKDOWN', 64, 434);

  for (let i = 0; i < 6; i++) {
    const semNum = i + 1;
    const sem = semMap.get(semNum);
    const bx = 64 + i * 144;
    const by = 454;
    const bw = 132;
    const bh = 120;

    ctx.fillStyle = sem?.isCompleted
      ? 'rgba(14, 135, 234, 0.16)'
      : 'rgba(15, 23, 42, 0.65)';
    drawRoundedRect(ctx, bx, by, bw, bh, 16);
    ctx.fill();
    ctx.strokeStyle = sem?.isCompleted
      ? 'rgba(56, 165, 246, 0.45)'
      : 'rgba(51, 65, 85, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 13px Inter, -apple-system, sans-serif';
    ctx.fillText(`SEM ${semNum}`, bx + 18, by + 30);

    ctx.fillStyle = sem?.sgpa !== null && sem?.sgpa !== undefined ? '#ffffff' : '#64748b';
    ctx.font = '800 30px Inter, -apple-system, monospace';
    ctx.fillText(sem?.displaySgpa || '--', bx + 18, by + 74);

    ctx.fillStyle = sem?.percentage !== null && sem?.percentage !== undefined ? '#34d399' : '#64748b';
    ctx.font = '600 13px Inter, -apple-system, monospace';
    ctx.fillText(sem?.displayPercentage || '--', bx + 18, by + 102);
  }

  // QR Box Bottom-Right & Institutional KPRCAS Logo Plate
  if (verificationUrl) {
    try {
      const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
        width: 240,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('QR load failed'));
        el.src = qrDataUrl;
      });

      const qx = 954;
      const qy = 242;
      ctx.fillStyle = '#ffffff';
      drawRoundedRect(ctx, qx, qy, 182, 224, 18);
      ctx.fill();
      ctx.drawImage(qrImg, qx + 16, qy + 14, 150, 150);

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 12px Inter, -apple-system, sans-serif';
      ctx.fillText('SCAN TO VERIFY', qx + 36, qy + 186);

      ctx.fillStyle = '#475569';
      ctx.font = '600 11px Inter, -apple-system, sans-serif';
      ctx.fillText('Live CSDA Record', qx + 41, qy + 206);
    } catch {
      // skip QR if offline generation fails
    }
  }

  // KPRCAS Official Logo Plate aligned cleanly beneath QR box
  try {
    const logoImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Logo load failed'));
      el.src = '/kprcas-logo.png';
    });
    const lx = 954;
    const ly = 484;
    const lw = 182;
    const lh = 90;
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, lx, ly, lw, lh, 16);
    ctx.fill();

    const maxW = lw - 20;
    const maxH = lh - 18;
    const scale = Math.min(maxW / Math.max(1, logoImg.width), maxH / Math.max(1, logoImg.height));
    const drawW = logoImg.width * scale;
    const drawH = logoImg.height * scale;
    ctx.drawImage(
      logoImg,
      lx + (lw - drawW) / 2,
      ly + (lh - drawH) / 2,
      drawW,
      drawH
    );
  } catch {
    // skip logo if image unavailable
  }

  // Footer Credit
  ctx.fillStyle = '#64748b';
  ctx.font = '500 13px Inter, -apple-system, sans-serif';
  ctx.fillText(
    `Generated ${new Date().toLocaleDateString()}  •  CSDA Academic Portal`,
    64,
    622
  );

  // Download PNG
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  if (!blob) {
    throw new Error('Could not export Achievement Card image.');
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `CSDA_Achievement_Card_${rollNumber || 'Student'}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
