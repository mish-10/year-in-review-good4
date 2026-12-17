import { jsPDF } from 'jspdf';
import type { AnalysisReport, UploadedDocument } from '../types/analysis.ts';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function exportReportToPdf(report: AnalysisReport, documents: UploadedDocument[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(14);
    y += 4;
    doc.setDrawColor(200, 255, 0);
    doc.setLineWidth(0.7);
    doc.line(margin, y, margin + 16, y);
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(17, 24, 39);
    doc.text(title, margin, y);
    y += 6;
  };

  const addParagraph = (text: string, fontSize = 10, color: [number, number, number] = [55, 65, 81]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(5.5);
      doc.text(line, margin, y);
      y += 4.8;
    }
    y += 2;
  };

  // Cover Header Banner (Obsidian header block for editorial authority)
  doc.setFillColor(15, 17, 21);
  doc.rect(0, 0, pageWidth, 42, 'F');
  doc.setFillColor(200, 255, 0);
  doc.rect(margin, 11, 14, 1.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(200, 255, 0);
  doc.text('YEAR-IN-REVIEW ANALYST  ·  EXECUTIVE REPORT', margin, 17);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(244, 245, 247);
  const titleLines = doc.splitTextToSize(report.reportTitle, maxWidth) as string[];
  doc.text(titleLines.slice(0, 2), margin, 25);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(156, 163, 175);
  const generatedLabel = new Date(report.generatedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  doc.text(
    `Period: ${report.periodCovered}   ·   Generated: ${generatedLabel}   ·   Sources: ${documents.length} document${documents.length === 1 ? '' : 's'}`,
    margin,
    37,
  );

  y = 52;

  // Source Inventory
  addSectionHeading('Source Documents Analyzed');
  for (const item of documents) {
    ensureSpace(8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 24, 39);
    doc.text(`• ${item.name}`, margin + 2, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `${item.extension.toUpperCase()} · ${formatBytes(item.sizeBytes)} · ${item.wordCount.toLocaleString()} words`,
      margin + 6,
      y + 4.2,
    );
    y += 9;
  }

  // Executive Summary
  addSectionHeading('Executive Summary');
  for (const paragraph of report.executiveSummary.split(/\n+/).filter(Boolean)) {
    addParagraph(paragraph, 10, [31, 41, 55]);
  }

  // Key Metrics Grid
  if (report.keyMetrics.length > 0) {
    addSectionHeading('Key Metrics & Quantitative Highlights');
    for (const metric of report.keyMetrics) {
      ensureSpace(16);
      doc.setFillColor(246, 247, 249);
      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, y, maxWidth, 14, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(17, 24, 39);
      doc.text(`${metric.label} (${metric.category})`, margin + 3, y + 5.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      const valueStr = `${metric.value}${metric.unit && !metric.value.includes(metric.unit) ? ` ${metric.unit}` : ''}`;
      doc.text(valueStr, pageWidth - margin - 3, y + 5.5, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(75, 85, 99);
      const contextLine = `${metric.change ? `Delta: ${metric.change} · ` : ''}${metric.context}`;
      const clipped = doc.splitTextToSize(contextLine, maxWidth - 6) as string[];
      doc.text(clipped[0] ?? '', margin + 3, y + 10.8);
      y += 16.5;
    }
  }

  // Visual Charts (Rendered as crisp horizontal bar visualizations in PDF)
  if (report.chartSeries.length > 0) {
    addSectionHeading('Data Visualizations');
    for (const series of report.chartSeries) {
      const items = series.data.slice(0, 12);
      if (items.length === 0) continue;
      const blockHeight = 14 + items.length * 7.5;
      ensureSpace(Math.min(blockHeight, 90));

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(17, 24, 39);
      doc.text(series.title, margin, y);
      y += 4.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(107, 114, 128);
      doc.text(`${series.subtitle} (${series.unit || series.primaryLabel})`, margin, y);
      y += 5;

      const maxVal = Math.max(...items.map((d) => Math.abs(d.value)), 1);
      const labelColWidth = 52;
      const valueColWidth = 26;
      const barAreaWidth = maxWidth - labelColWidth - valueColWidth - 4;

      for (const datum of items) {
        ensureSpace(8);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(31, 41, 55);
        const shortLabel = datum.label.length > 26 ? `${datum.label.slice(0, 24)}…` : datum.label;
        doc.text(shortLabel, margin, y + 3.5);

        doc.setFillColor(235, 238, 242);
        doc.rect(margin + labelColWidth, y + 0.8, barAreaWidth, 3.6, 'F');

        const filledWidth = Math.max(2, (Math.abs(datum.value) / maxVal) * barAreaWidth);
        doc.setFillColor(22, 24, 29);
        doc.rect(margin + labelColWidth, y + 0.8, filledWidth, 3.6, 'F');
        doc.setFillColor(163, 214, 0);
        doc.rect(margin + labelColWidth, y + 0.8, Math.min(filledWidth, 4), 3.6, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(17, 24, 39);
        doc.text(
          `${datum.value.toLocaleString()}${series.unit ? ` ${series.unit}` : ''}`,
          pageWidth - margin,
          y + 3.5,
          { align: 'right' },
        );
        y += 6.8;
      }
      y += 4;
    }
  }

  // Key Findings
  if (report.keyFindings.length > 0) {
    addSectionHeading('Key Findings & Evidence');
    report.keyFindings.forEach((finding, index) => {
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(17, 24, 39);
      doc.text(`${index + 1}. ${finding.title}`, margin, y);
      y += 4.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(107, 114, 128);
      doc.text(
        `Impact: ${finding.impact.toUpperCase()}  ·  Source: ${finding.sourceDocument}`,
        margin,
        y,
      );
      y += 4.5;

      addParagraph(finding.detail, 9.5, [31, 41, 55]);
      if (finding.evidenceQuote) {
        addParagraph(`Evidence: "${finding.evidenceQuote}"`, 8.8, [75, 85, 99]);
      }
    });
  }

  // Trends & Patterns
  if (report.trendsAndPatterns.length > 0) {
    addSectionHeading('Trends & Patterns');
    for (const trend of report.trendsAndPatterns) {
      ensureSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(17, 24, 39);
      doc.text(`${trend.title} [${trend.direction.toUpperCase()}]`, margin, y);
      y += 4.8;
      addParagraph(`${trend.description} (${trend.dataPoints})`, 9.5, [55, 65, 81]);
    }
  }

  // Risks & Gaps
  if (report.risksAndGaps.length > 0) {
    addSectionHeading('Identified Risks & Data Gaps');
    for (const risk of report.risksAndGaps) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(180, 83, 9);
      doc.text(`${risk.title} · Severity: ${risk.severity.toUpperCase()}`, margin, y);
      y += 4.5;
      addParagraph(risk.description, 9.2, [55, 65, 81]);
    }
  }

  // Recommendations
  if (report.recommendations.length > 0) {
    addSectionHeading('Strategic Recommendations');
    report.recommendations.forEach((rec, idx) => {
      ensureSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(17, 24, 39);
      doc.text(
        `${idx + 1}. ${rec.title} (${rec.priority.toUpperCase()} · ${rec.ownerArea})`,
        margin,
        y,
      );
      y += 4.5;
      addParagraph(rec.rationale, 9.2, [55, 65, 81]);
    });
  }

  // Page numbers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(156, 163, 175);
    doc.text(`Year-in-Review Analyst  ·  Page ${p} of ${totalPages}`, pageWidth / 2, pageHeight - 8, {
      align: 'center',
    });
  }

  const safeSlug = report.reportTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48);
  doc.save(`${safeSlug || 'year-in-review-report'}.pdf`);
}
