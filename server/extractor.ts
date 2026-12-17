import crypto from 'node:crypto';
import path from 'node:path';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import * as XLSX from 'xlsx';
import type { SupportedExtension, UploadedDocument } from '../src/types/analysis.ts';

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const SUPPORTED_EXTENSIONS: SupportedExtension[] = ['pdf', 'docx', 'txt', 'csv', 'xlsx'];

const MAX_EXTRACTED_CHARS_PER_DOC = 240_000;

export class DocumentExtractionError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = 'EXTRACTION_ERROR') {
    super(message);
    this.name = 'DocumentExtractionError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function getExtension(filename: string): SupportedExtension | null {
  const ext = path.extname(filename).replace(/^\./, '').toLowerCase();
  if ((SUPPORTED_EXTENSIONS as string[]).includes(ext)) {
    return ext as SupportedExtension;
  }
  return null;
}

function normalizeWhitespace(input: string): string {
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildNumericColumnSummary(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0] ?? {});
  const summaryLines: string[] = [];

  for (const header of headers) {
    const nums: number[] = [];
    for (const row of rows) {
      const raw = row[header];
      if (typeof raw === 'number' && Number.isFinite(raw)) {
        nums.push(raw);
      } else if (typeof raw === 'string') {
        const cleaned = raw.replace(/[$,%\s,]/g, '');
        if (cleaned !== '' && !Number.isNaN(Number(cleaned))) {
          nums.push(Number(cleaned));
        }
      }
    }
    if (nums.length >= 2) {
      const sum = nums.reduce((a, b) => a + b, 0);
      const avg = sum / nums.length;
      const min = Math.min(...nums);
      const max = Math.max(...nums);
      summaryLines.push(
        `- ${header}: count=${nums.length}, sum=${sum.toFixed(2)}, avg=${avg.toFixed(2)}, min=${min.toFixed(2)}, max=${max.toFixed(2)}`,
      );
    }
  }

  return summaryLines.length > 0 ? `Numeric Column Summaries:\n${summaryLines.join('\n')}` : '';
}

function extractWorkbookText(workbook: XLSX.WorkBook): {
  text: string;
  sheetNames: string[];
  totalRows: number;
} {
  const sheetNames = workbook.SheetNames ?? [];
  const sections: string[] = [];
  let totalRows = 0;

  for (const sheetName of sheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    totalRows += jsonRows.length;

    const csvText = XLSX.utils.sheet_to_csv(sheet, { blankrows: false }).trim();
    if (!csvText) continue;

    const numericSummary = buildNumericColumnSummary(jsonRows);
    const lines = csvText.split('\n');
    const cappedCsv =
      lines.length > 400
        ? `${lines.slice(0, 400).join('\n')}\n... [truncated ${lines.length - 400} additional rows]`
        : csvText;

    sections.push(
      [
        `Sheet: ${sheetName} (${jsonRows.length} data rows)`,
        numericSummary,
        `Rows (CSV format):\n${cappedCsv}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
    );
  }

  return {
    text: sections.join('\n\n---\n\n'),
    sheetNames,
    totalRows,
  };
}

export async function extractDocument(params: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): Promise<UploadedDocument> {
  const safeName = path.basename(params.originalname || 'document').slice(0, 180);
  const ext = getExtension(safeName);

  if (!ext) {
    throw new DocumentExtractionError(
      `Unsupported file format for "${safeName}". Supported types: PDF, DOCX, TXT, CSV, and XLSX.`,
      400,
      'UNSUPPORTED_FILE_TYPE',
    );
  }

  if (params.size > MAX_FILE_SIZE_BYTES) {
    throw new DocumentExtractionError(
      `"${safeName}" exceeds the 10 MB maximum file size limit.`,
      413,
      'FILE_TOO_LARGE',
    );
  }

  if (params.size === 0 || !params.buffer || params.buffer.length === 0) {
    throw new DocumentExtractionError(
      `"${safeName}" is empty (0 bytes) and contains no content to analyze.`,
      422,
      'EMPTY_FILE',
    );
  }

  let extractedText = '';
  let pageCount: number | undefined;
  let rowCount: number | undefined;
  let sheetNames: string[] | undefined;

  try {
    if (ext === 'pdf') {
      const parser = new PDFParse({ data: new Uint8Array(params.buffer) });
      try {
        const result = await parser.getText();
        extractedText = normalizeWhitespace(result.text || '');
        pageCount = result.total || result.pages?.length || undefined;
      } finally {
        await parser.destroy().catch(() => undefined);
      }
    } else if (ext === 'docx') {
      const result = await mammoth.extractRawText({ buffer: params.buffer });
      extractedText = normalizeWhitespace(result.value || '');
    } else if (ext === 'txt') {
      if (params.buffer.includes(0)) {
        throw new DocumentExtractionError(
          `"${safeName}" appears to be a binary file rather than UTF-8 plain text.`,
          422,
          'INVALID_TEXT_FILE',
        );
      }
      extractedText = normalizeWhitespace(params.buffer.toString('utf-8').replace(/^\uFEFF/, ''));
    } else if (ext === 'csv') {
      const rawCsv = params.buffer.toString('utf-8').replace(/^\uFEFF/, '');
      const workbook = XLSX.read(rawCsv, { type: 'string' });
      const parsed = extractWorkbookText(workbook);
      extractedText = normalizeWhitespace(parsed.text || rawCsv);
      rowCount = parsed.totalRows;
    } else if (ext === 'xlsx') {
      const workbook = XLSX.read(params.buffer, { type: 'buffer' });
      const parsed = extractWorkbookText(workbook);
      extractedText = normalizeWhitespace(parsed.text);
      sheetNames = parsed.sheetNames;
      rowCount = parsed.totalRows;
    }
  } catch (err) {
    if (err instanceof DocumentExtractionError) {
      throw err;
    }
    const detail = err instanceof Error ? err.message : 'Unknown parsing failure';
    throw new DocumentExtractionError(
      `Could not extract content from "${safeName}": ${detail}`,
      422,
      'PARSE_FAILED',
    );
  }

  if (!extractedText || extractedText.length === 0) {
    throw new DocumentExtractionError(
      `No readable text was found inside "${safeName}". If this is a scanned image-only PDF, please upload a text-based PDF or document.`,
      422,
      'NO_TEXT_EXTRACTED',
    );
  }

  if (extractedText.length > MAX_EXTRACTED_CHARS_PER_DOC) {
    extractedText = `${extractedText.slice(0, MAX_EXTRACTED_CHARS_PER_DOC)}\n\n[Content truncated at ${MAX_EXTRACTED_CHARS_PER_DOC.toLocaleString()} characters for analysis efficiency.]`;
  }

  const wordCount = extractedText.split(/\s+/).filter(Boolean).length;
  const charCount = extractedText.length;
  const preview =
    extractedText.length > 240 ? `${extractedText.slice(0, 240).trim()}...` : extractedText;

  return {
    id: crypto.randomUUID(),
    name: safeName,
    extension: ext,
    mimeType: params.mimetype || 'application/octet-stream',
    sizeBytes: params.size,
    status: 'ready',
    wordCount,
    charCount,
    pageCount,
    rowCount,
    sheetNames,
    preview,
    extractedText,
    uploadedAt: new Date().toISOString(),
  };
}
