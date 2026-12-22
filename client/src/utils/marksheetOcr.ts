import type { SubjectDefinition } from '../types';

export interface OcrSubjectMatch {
  subjectId: string;
  code: string;
  name: string;
  maxMarks: number;
  credits: number;
  extractedMark: number | null;
  confidence: 'high' | 'medium' | 'none';
  matchedLine?: string;
}

export interface OcrExtractionResult {
  semester: number;
  sourceMethod: 'pdf-text' | 'pdf-ocr' | 'image-ocr';
  rawText: string;
  matchedCount: number;
  totalEligibleSubjects: number;
  matches: OcrSubjectMatch[];
}

const SUBJECT_ALIASES: Record<string, string[]> = {
  CSDA101: ['programming in c', 'c programming', 'core 1 programming in c'],
  CSDA102: ['data structures', 'data structure'],
  CSDA103P: [
    'programming lab - c',
    'programming lab c',
    'c programming lab',
    'programming in c lab',
    'core lab 1'
  ],
  CSDA104A: ['introduction to linear algebra', 'linear algebra'],
  CSDA201: [
    'programming in c++',
    'object oriented programming in c++',
    'c++ programming',
    'oop in c++'
  ],
  CSDA202P: [
    'programming lab - c++',
    'programming lab c++',
    'c++ programming lab',
    'programming in c++ lab',
    'core lab 2'
  ],
  CSDA203P: ['internet basics lab', 'internet basics practical', 'internet basics'],
  CSDA204A: ['discrete mathematics', 'discrete math'],
  CSDA301: ['java programming', 'programming in java'],
  CSDA302: ['database management systems', 'database management system', 'dbms'],
  CSDA303P: ['java programming lab', 'java lab', 'programming in java lab'],
  CSDA304A: [
    'data communication and networks',
    'data communications and networks',
    'computer networks'
  ],
  CSDA305S: ['data visualization', 'skill based subject 1', 'skill based 1'],
  CSDA401: ['python programming', 'programming in python'],
  CSDA402: ['data warehousing and data mining', 'data warehousing', 'data mining'],
  CSDA403P: ['python programming lab', 'python lab', 'programming in python lab'],
  CSDA404A: ['deep learning'],
  CSDA405S: [
    'capstone project work phase i',
    'capstone project work phase 1',
    'capstone project phase i',
    'capstone project phase 1',
    'project work phase i',
    'project work phase 1'
  ],
  CSDA501: ['r programming', 'programming in r'],
  CSDA502: ['big data analytics', 'big data'],
  CSDA503P: ['r programming lab', 'r lab', 'programming in r lab'],
  CSDA504S: [
    'capstone project work phase ii',
    'capstone project work phase 2',
    'capstone project phase ii',
    'capstone project phase 2',
    'project work phase ii',
    'project work phase 2'
  ],
  CSDA601: ['linux and shell programming', 'linux shell programming'],
  CSDA602P: ['project work lab', 'project work', 'main project'],
  CSDA603P: ['linux and shell programming lab', 'linux lab', 'shell programming lab'],
  CSDA604S: ['machine learning', 'skill based subject 4']
};

const STOP_WORDS = new Set([
  'in',
  'and',
  'to',
  'of',
  'the',
  'subject',
  'skill',
  'based',
  'core',
  'allied',
  'introduction',
  'work'
]);

export function normalizeTextForMatch(input: string): string {
  return input
    .toLowerCase()
    .replace(/c\+\+/g, ' cpp ')
    .replace(/c#/g, ' csharp ')
    .replace(/&/g, ' and ')
    .replace(/\bphase\s+ii\b/g, 'phase 2')
    .replace(/\bphase\s+i\b/g, 'phase 1')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 3 || b.length < 3) return 0;
  const maxLen = Math.max(a.length, b.length);
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);

  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return 1 - dp[b.length] / maxLen;
}

function getCoreTokens(phrase: string): string[] {
  return normalizeTextForMatch(phrase)
    .split(' ')
    .filter((t) => t.length > 0 && !STOP_WORDS.has(t));
}

function getSubjectAliases(sub: SubjectDefinition): string[] {
  const baseAliases = SUBJECT_ALIASES[sub.id] || [];
  const cleanedName = sub.name
    .replace(/^skill based subject \d+(?:\s*lab)?:\s*/i, '')
    .trim();
  const candidates = [sub.name, cleanedName, ...baseAliases]
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set(candidates));
}

function scoreLineForSubject(rawLine: string, sub: SubjectDefinition): number {
  const lineNorm = normalizeTextForMatch(rawLine);
  if (!lineNorm) return 0;

  const lineWords = lineNorm.split(' ');
  const lineHasLab = lineWords.some(
    (w) => w === 'lab' || w === 'practical' || tokenSimilarity(w, 'practical') >= 0.82
  );
  const lineHasCpp = lineWords.includes('cpp');
  const lineHasStandaloneC = lineWords.includes('c');

  const aliases = getSubjectAliases(sub);
  let bestScore = 0;

  for (const alias of aliases) {
    const aliasNorm = normalizeTextForMatch(alias);
    if (!aliasNorm) continue;

    // 1. Direct normalized phrase containment
    const paddedLine = ` ${lineNorm} `;
    const paddedAlias = ` ${aliasNorm} `;
    if (paddedLine.includes(paddedAlias)) {
      const aliasWordCount = aliasNorm.split(' ').length;
      bestScore = Math.max(bestScore, 55 + aliasWordCount * 15);
    }

    // 2. Fuzzy token coverage over core content words
    const aliasTokens = getCoreTokens(alias);
    if (aliasTokens.length > 0) {
      let matchedTokens = 0;
      let similaritySum = 0;
      for (const targetTok of aliasTokens) {
        let bestTokSim = 0;
        for (const lw of lineWords) {
          if (targetTok.length <= 2 || lw.length <= 2) {
            if (targetTok === lw) bestTokSim = 1;
          } else {
            bestTokSim = Math.max(bestTokSim, tokenSimilarity(targetTok, lw));
          }
        }
        if (bestTokSim >= 0.78) {
          matchedTokens++;
          similaritySum += bestTokSim;
        }
      }

      const coverage = matchedTokens / aliasTokens.length;
      if (coverage >= 0.66) {
        const tokenScore = coverage * 55 + (similaritySum / aliasTokens.length) * 15;
        bestScore = Math.max(bestScore, tokenScore);
      }
    }
  }

  if (bestScore === 0) return 0;

  // Enforce Lab vs Theory disambiguation when subject pairs share base words
  if (sub.isPractical) {
    bestScore += lineHasLab ? 25 : -18;
  } else {
    bestScore += lineHasLab ? -35 : 15;
  }

  // Enforce C vs C++ disambiguation cleanly
  const subExpectsCpp = normalizeTextForMatch(sub.name).includes('cpp');
  const subExpectsC =
    !subExpectsCpp &&
    getCoreTokens(sub.name).some((t) => t === 'c');

  if (subExpectsCpp) {
    if (lineHasCpp) bestScore += 30;
    else if (lineHasStandaloneC) bestScore -= 45;
  } else if (subExpectsC) {
    if (lineHasCpp) bestScore -= 45;
    else if (lineHasStandaloneC) bestScore += 18;
  }

  return Math.max(0, bestScore);
}

interface NumberCandidate {
  value: number;
  hasDecimal: boolean;
  index: number;
}

function stripNoiseBeforeNumbers(line: string): string {
  return line
    // Remove dates like 12/05/2025 or 2025-11-04
    .replace(/\b\d{1,4}[-/]\d{1,2}[-/]\d{1,4}\b/g, ' ')
    // Remove alphanumeric course/register codes like CSDA101, 24CSD054, 24UCD301, 23BCA1C
    .replace(/\b\d{1,2}[A-Za-z]{1,6}\d+[A-Za-z0-9]*\b/g, ' ')
    .replace(/\b[A-Za-z]{2,8}\d+[A-Za-z0-9]*\b/g, ' ')
    // Remove standalone Phase I / II / Semester digits
    .replace(/\b(?:phase|sem|semester)\s*[-:]?\s*\d+\b/gi, ' ')
    // Remove "Core 1", "Core Lab 2", "Allied 3", "Skill Based Subject 1" label numbers
    .replace(/\b(?:core|allied|skill based(?: subject)?|practical)\s*(?:lab)?\s*\d+\b/gi, ' ');
}

function roundMark(value: number): number {
  return Number.isInteger(value) ? value : Math.round(value * 100) / 100;
}

export function extractObtainedMarkFromText(
  line: string,
  maxMarks: number,
  credits: number
): number | null {
  const cleaned = stripNoiseBeforeNumbers(line);

  // Explicit label override if "Total: 84" or "Obtained: 84" exists on line
  const explicitMatch = cleaned.match(
    /\b(?:total|obtained|marks\s*obtained|mark)\s*[:=-]?\s*(\d{1,3}(?:\.\d{1,2})?)\b/i
  );
  if (explicitMatch) {
    const val = parseFloat(explicitMatch[1]);
    if (!Number.isNaN(val) && val >= 0 && val <= maxMarks) {
      return roundMark(val);
    }
  }

  const rawMatches = Array.from(cleaned.matchAll(/\b(\d{1,3}(?:\.\d{1,2})?)\b/g));
  const candidates: NumberCandidate[] = [];

  rawMatches.forEach((m, idx) => {
    const num = parseFloat(m[1]);
    if (!Number.isNaN(num) && num >= 0 && num <= maxMarks) {
      candidates.push({
        value: num,
        hasDecimal: m[1].includes('.'),
        index: idx
      });
    }
  });

  if (candidates.length === 0) return null;

  // Prefer integer-like marks over decimal grade points <= 10 when larger integers exist
  const hasDoubleDigitInt = candidates.some((c) => !c.hasDecimal && c.value > 10);
  const filtered = hasDoubleDigitInt
    ? candidates.filter((c) => !(c.hasDecimal && c.value <= 10))
    : candidates;

  const working = filtered.length > 0 ? filtered : candidates;

  // Strategy 1: Detect [CIA, ESE, Total] triplet sums (e.g. "20 + 64 = 84", after skipping Max "25 + 75 = 100")
  const sumTriplets: { a: number; b: number; total: number }[] = [];
  for (let i = 0; i < working.length; i++) {
    for (let j = i + 1; j < working.length; j++) {
      for (let k = j + 1; k < working.length; k++) {
        const a = working[i].value;
        const b = working[j].value;
        const c = working[k].value;
        if (a > 0 && b > 0 && c > 0 && Math.abs(a + b - c) <= 0.5) {
          sumTriplets.push({ a, b, total: c });
        }
      }
    }
  }

  if (sumTriplets.length > 0) {
    // When both max-marks triplet (e.g. 25 + 75 = 100) and obtained triplet (e.g. 20 + 64 = 84) exist,
    // prefer the obtained triplet (non-maxMarks first, otherwise the last matching sum triplet).
    const nonMax = sumTriplets.filter((t) => Math.abs(t.total - maxMarks) > 0.01);
    const chosen = nonMax.length > 0 ? nonMax[nonMax.length - 1] : sumTriplets[sumTriplets.length - 1];
    return roundMark(chosen.total);
  }

  // Strategy 2: Strip leading credit column if followed by maxMarks or multiple values
  let list = [...working];
  if (list.length >= 2 && Math.abs(list[0].value - credits) < 0.01) {
    list = list.slice(1);
  }

  // Strip the FIRST occurrence of maxMarks ONLY when another candidate remains
  // (e.g., [100, 84] -> [84], [50, 50] -> [50])
  const firstMaxIdx = list.findIndex((c) => Math.abs(c.value - maxMarks) < 0.01);
  if (firstMaxIdx !== -1 && list.length >= 2) {
    list.splice(firstMaxIdx, 1);
  }

  // Filter out trailing single-digit GPA points (< 10) if a mark >= 10 exists cleanly
  const marksAbove10 = list.filter((c) => c.value >= 10);
  if (marksAbove10.length > 0) {
    list = marksAbove10;
  }

  if (list.length === 0) return null;
  return roundMark(list[list.length - 1].value);
}

export function parseMarksheetText(
  rawText: string,
  semester: number,
  subjects: SubjectDefinition[]
): OcrExtractionResult {
  const eligibleSubjects = subjects.filter((s) => s.isIncludedInGPA);
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // Score all (subject, line) candidate pairs and perform global 1-to-1 assignment
  interface PairCandidate {
    subjectIdx: number;
    lineIdx: number;
    score: number;
  }

  const pairs: PairCandidate[] = [];
  eligibleSubjects.forEach((sub, sIdx) => {
    lines.forEach((line, lIdx) => {
      const score = scoreLineForSubject(line, sub);
      if (score >= 38) {
        pairs.push({ subjectIdx: sIdx, lineIdx: lIdx, score });
      }
    });
  });

  pairs.sort((a, b) => b.score - a.score);

  const assignedBySubject = new Map<number, { lineIdx: number; score: number }>();
  const usedLines = new Set<number>();

  for (const pair of pairs) {
    if (assignedBySubject.has(pair.subjectIdx) || usedLines.has(pair.lineIdx)) {
      continue;
    }
    assignedBySubject.set(pair.subjectIdx, { lineIdx: pair.lineIdx, score: pair.score });
    usedLines.add(pair.lineIdx);
  }

  let matchedCount = 0;
  const matches: OcrSubjectMatch[] = eligibleSubjects.map((sub, sIdx) => {
    const assignment = assignedBySubject.get(sIdx);
    if (!assignment) {
      return {
        subjectId: sub.id,
        code: sub.code,
        name: sub.name,
        maxMarks: sub.maxMarks,
        credits: sub.credits,
        extractedMark: null,
        confidence: 'none'
      };
    }

    const primaryLine = lines[assignment.lineIdx];
    let mark = extractObtainedMarkFromText(primaryLine, sub.maxMarks, sub.credits);

    // Fallback: if row wrapped onto next unassigned line and that line has marks without another subject name
    const nextIdx = assignment.lineIdx + 1;
    if (
      mark === null &&
      nextIdx < lines.length &&
      !usedLines.has(nextIdx)
    ) {
      mark = extractObtainedMarkFromText(lines[nextIdx], sub.maxMarks, sub.credits);
    }

    if (mark !== null) {
      matchedCount++;
    }

    return {
      subjectId: sub.id,
      code: sub.code,
      name: sub.name,
      maxMarks: sub.maxMarks,
      credits: sub.credits,
      extractedMark: mark,
      confidence: mark === null ? 'none' : assignment.score >= 70 ? 'high' : 'medium',
      matchedLine: primaryLine
    };
  });

  return {
    semester,
    sourceMethod: 'pdf-text',
    rawText,
    matchedCount,
    totalEligibleSubjects: eligibleSubjects.length,
    matches
  };
}

function preprocessCanvasForOcr(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;

  // Luminance grayscale + moderate contrast stretch to help Tesseract read photos/scans
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const stretched = Math.min(255, Math.max(0, (lum - 128) * 1.25 + 128));
    data[i] = stretched;
    data[i + 1] = stretched;
    data[i + 2] = stretched;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

async function imageBlobToOcrCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode marksheet image for OCR.'));
      el.src = url;
    });

    const minTargetWidth = 1600;
    const maxTargetWidth = 2400;
    let scale = 1;
    if (img.width > 0 && img.width < minTargetWidth) {
      scale = Math.min(2.5, minTargetWidth / img.width);
    } else if (img.width > maxTargetWidth) {
      scale = maxTargetWidth / img.width;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    return preprocessCanvasForOcr(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function recognizeCanvasesWithTesseract(
  canvases: HTMLCanvasElement[],
  onProgress?: (stage: string, pct?: number) => void
): Promise<string> {
  onProgress?.('Loading OCR engine...', 15);
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (msg) => {
      if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
        onProgress?.('Scanning marksheet text...', Math.round(25 + msg.progress * 70));
      }
    }
  });

  try {
    const chunks: string[] = [];
    for (let i = 0; i < canvases.length; i++) {
      onProgress?.(
        canvases.length > 1
          ? `Recognizing marksheet page ${i + 1} of ${canvases.length}...`
          : 'Recognizing marksheet text...',
        30 + Math.round((i / canvases.length) * 60)
      );
      const { data } = await worker.recognize(canvases[i]);
      if (data?.text) {
        chunks.push(data.text);
      }
    }
    return chunks.join('\n');
  } finally {
    await worker.terminate();
  }
}

async function extractTextFromPdfBlob(
  blob: Blob,
  semester: number,
  subjects: SubjectDefinition[],
  onProgress?: (stage: string, pct?: number) => void
): Promise<OcrExtractionResult> {
  onProgress?.('Reading PDF marksheet...', 10);
  const [pdfjs, workerModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

  const buffer = await blob.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdfDoc = await loadingTask.promise;

  try {
    const pageCount = Math.min(pdfDoc.numPages, 4);
    const extractedLines: string[] = [];

    for (let p = 1; p <= pageCount; p++) {
      const page = await pdfDoc.getPage(p);
      const content = await page.getTextContent();
      const rowBuckets = new Map<number, { x: number; text: string }[]>();

      for (const item of content.items as any[]) {
        if (!item || typeof item.str !== 'string' || !item.str.trim()) continue;
        const transform = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
        const x = Number(transform[4] || 0);
        const y = Math.round(Number(transform[5] || 0) / 4) * 4;
        const bucket = rowBuckets.get(y) || [];
        bucket.push({ x, text: item.str });
        rowBuckets.set(y, bucket);
      }

      const sortedY = Array.from(rowBuckets.keys()).sort((a, b) => b - a);
      for (const y of sortedY) {
        const parts = (rowBuckets.get(y) || []).sort((a, b) => a.x - b.x);
        const joined = parts.map((pt) => pt.text).join(' ').replace(/\s+/g, ' ').trim();
        if (joined) extractedLines.push(joined);
      }
    }

    const pdfText = extractedLines.join('\n');
    const alnumWords = (pdfText.match(/[A-Za-z0-9]{2,}/g) || []).length;

    if (alnumWords >= 10) {
      onProgress?.('Matching subjects from PDF text...', 85);
      const textParsed = parseMarksheetText(pdfText, semester, subjects);
      textParsed.sourceMethod = 'pdf-text';
      const minAcceptable = Math.max(1, Math.floor(textParsed.totalEligibleSubjects / 2));
      if (textParsed.matchedCount >= minAcceptable) {
        onProgress?.('Extraction complete', 100);
        return textParsed;
      }
    }

    // Fallback for scanned/image PDFs or low-match text layouts
    const scanPages = Math.min(pdfDoc.numPages, 2);
    const canvases: HTMLCanvasElement[] = [];

    for (let p = 1; p <= scanPages; p++) {
      onProgress?.(`Rendering PDF page ${p} for OCR...`, 15 + p * 8);
      const page = await pdfDoc.getPage(p);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, canvas, viewport }).promise;
        canvases.push(preprocessCanvasForOcr(canvas));
      }
    }

    const ocrText = await recognizeCanvasesWithTesseract(canvases, onProgress);
    const combinedText = pdfText.trim() ? `${pdfText}\n${ocrText}` : ocrText;
    const parsed = parseMarksheetText(combinedText, semester, subjects);
    parsed.sourceMethod = 'pdf-ocr';
    onProgress?.('Extraction complete', 100);
    return parsed;
  } finally {
    await pdfDoc.cleanup();
    await loadingTask.destroy();
  }
}

export async function extractMarksFromFile(
  file: Blob,
  mimeType: string,
  fileName: string,
  semester: number,
  subjects: SubjectDefinition[],
  onProgress?: (stage: string, pct?: number) => void
): Promise<OcrExtractionResult> {
  const lowerName = fileName.toLowerCase();
  const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');

  if (isPdf) {
    return extractTextFromPdfBlob(file, semester, subjects, onProgress);
  }

  onProgress?.('Preparing marksheet image for OCR...', 10);
  const canvas = await imageBlobToOcrCanvas(file);
  const rawText = await recognizeCanvasesWithTesseract([canvas], onProgress);
  const parsed = parseMarksheetText(rawText, semester, subjects);
  parsed.sourceMethod = 'image-ocr';
  onProgress?.('Extraction complete', 100);
  return parsed;
}

export async function extractMarksFromSignedUrl(
  signedUrl: string,
  mimeType: string,
  fileName: string,
  semester: number,
  subjects: SubjectDefinition[],
  onProgress?: (stage: string, pct?: number) => void
): Promise<OcrExtractionResult> {
  onProgress?.('Downloading marksheet for OCR scan...', 5);
  const res = await fetch(signedUrl);
  if (!res.ok) {
    throw new Error('Could not download marksheet file for OCR scanning.');
  }
  const blob = await res.blob();
  return extractMarksFromFile(blob, mimeType || blob.type, fileName, semester, subjects, onProgress);
}
