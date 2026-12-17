import { Download, Printer } from 'lucide-react';
import type { AnalysisReport, UploadedDocument } from '../types/analysis.ts';
import { exportReportToPdf } from '../utils/pdfExport.ts';
import { DataCharts } from './DataCharts.tsx';
import { formatFileSize } from './DocumentDropzone.tsx';

interface ReportSectionProps {
  report: AnalysisReport | null;
  documents: UploadedDocument[];
  isVisibleOnScreen: boolean;
  onGenerateReport: () => void;
  hasDocuments: boolean;
  isAnalyzing: boolean;
}

export function ReportSection({
  report,
  documents,
  isVisibleOnScreen,
  onGenerateReport,
  hasDocuments,
  isAnalyzing,
}: ReportSectionProps) {
  if (!report) {
    if (!isVisibleOnScreen) return null;
    return (
      <div className="rounded-lg border border-[#262A32] bg-[#121417] p-8 md:p-10">
        <div className="max-w-xl space-y-4">
          <h3 className="font-display text-xl font-semibold text-[#F4F5F7]">
            Executive Report & Export
          </h3>
          <p className="text-sm text-[#A1A8B3] leading-relaxed">
            {hasDocuments
              ? 'Run the document analysis first to compile a structured Year-in-Review report ready for print and PDF download.'
              : 'Upload your annual documents and run the analysis to generate an exportable Year-in-Review report.'}
          </p>
          {hasDocuments && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={onGenerateReport}
              className="inline-flex items-center gap-2 rounded-md bg-[#C8FF00] px-5 py-2.5 text-xs font-semibold text-[#090A0B] cursor-pointer hover:bg-[#d8ff4d] disabled:opacity-60 transition-colors"
            >
              <span>{isAnalyzing ? 'Generating Report...' : 'Generate Structured Report'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    exportReportToPdf(report, documents);
  };

  const formattedDate = new Date(report.generatedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <section
      id="print-report-area"
      aria-label="Structured Executive Report"
      className={isVisibleOnScreen ? 'block space-y-8' : 'hidden print:block space-y-8'}
    >
      {/* Export Toolbar (Hidden in print) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[#262A32] bg-[#121417] p-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Executive Report Preview
          </h2>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Formatted from live analysis of {documents.length} source document
            {documents.length === 1 ? '' : 's'} · Ready for print or PDF export
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-md border border-[#2E333D] bg-[#181B20] px-4 py-2 text-xs font-semibold text-[#F4F5F7] hover:border-[#C8FF00] hover:text-[#C8FF00] cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print Report</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-md bg-[#C8FF00] px-4 py-2 text-xs font-semibold text-[#090A0B] hover:bg-[#d8ff4d] cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <article className="rounded-lg border border-[#262A32] bg-[#121417] p-7 md:p-10 space-y-10 print-surface">
        {/* Report Masthead */}
        <header className="border-b border-[#262A32] pb-7 space-y-3 print-surface">
          <p className="font-mono text-xs text-[#C8FF00] print-muted">
            YEAR-IN-REVIEW ANALYST · EXECUTIVE BRIEF
          </p>
          <h1 className="font-display text-2xl md:text-4xl font-bold text-[#F4F5F7] print-accent-text text-balance">
            {report.reportTitle}
          </h1>
          <p className="font-mono text-xs text-[#9CA3AF] print-muted tabular-nums">
            Period: {report.periodCovered} · Prepared: {formattedDate} · Sources: {documents.length}{' '}
            document{documents.length === 1 ? '' : 's'}
          </p>
        </header>

        {/* Source Inventory */}
        <section className="space-y-3 print-break-inside-avoid">
          <h2 className="font-display text-base font-semibold text-[#F4F5F7] print-accent-text">
            01. Source Documents Included
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#262A32] text-[#8D95A2] print-muted">
                  <th className="py-2 pr-4 font-medium">Document</th>
                  <th className="py-2 px-4 font-medium">Format</th>
                  <th className="py-2 px-4 font-medium text-right">Size</th>
                  <th className="py-2 pl-4 font-medium text-right">Words</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262A32]">
                {documents.map((doc) => (
                  <tr key={doc.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#F4F5F7] print-accent-text">
                      {doc.name}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#A1A8B3] print-muted">
                      {doc.extension.toUpperCase()}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-right text-[#A1A8B3] print-muted tabular-nums">
                      {formatFileSize(doc.sizeBytes)}
                    </td>
                    <td className="py-2.5 pl-4 font-mono text-right text-[#A1A8B3] print-muted tabular-nums">
                      {doc.wordCount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Executive Summary */}
        <section className="space-y-3 print-break-inside-avoid">
          <h2 className="font-display text-base font-semibold text-[#F4F5F7] print-accent-text">
            02. Executive Summary
          </h2>
          <div className="space-y-3.5 text-sm leading-relaxed text-[#D1D5DB] print-accent-text">
            {report.executiveSummary
              .split(/\n+/)
              .filter(Boolean)
              .map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
          </div>
        </section>

        {/* Key Metrics Table */}
        {report.keyMetrics.length > 0 && (
          <section className="space-y-3 print-break-inside-avoid">
            <h2 className="font-display text-base font-semibold text-[#F4F5F7] print-accent-text">
              03. Key Metrics & Statistics
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#262A32] text-[#8D95A2] print-muted">
                    <th className="py-2 pr-4 font-medium">Metric</th>
                    <th className="py-2 px-4 font-medium">Category</th>
                    <th className="py-2 px-4 font-medium text-right">Value</th>
                    <th className="py-2 px-4 font-medium text-right">Delta</th>
                    <th className="py-2 pl-4 font-medium">Context</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262A32]">
                  {report.keyMetrics.map((m, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-4 font-medium text-[#F4F5F7] print-accent-text">
                        {m.label}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[#A1A8B3] print-muted">
                        {m.category}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-right font-semibold text-[#C8FF00] print-accent-text tabular-nums">
                        {m.value}
                        {m.unit && !m.value.includes(m.unit) ? ` ${m.unit}` : ''}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-right text-[#B49BFF] print-muted tabular-nums">
                        {m.change || '—'}
                      </td>
                      <td className="py-2.5 pl-4 text-[#D1D5DB] print-muted">{m.context}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Charts */}
        {report.chartSeries.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F4F5F7] print-accent-text">
              04. Quantitative Visualizations
            </h2>
            <DataCharts seriesList={report.chartSeries} />
          </section>
        )}

        {/* Key Findings */}
        <section className="space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F4F5F7] print-accent-text">
            05. Key Findings & Evidence
          </h2>
          <div className="divide-y divide-[#262A32]">
            {report.keyFindings.map((finding, idx) => (
              <div key={idx} className="py-4 first:pt-0 last:pb-0 space-y-1.5 print-break-inside-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-[#F4F5F7] print-accent-text">
                    {idx + 1}. {finding.title}
                  </h3>
                  <span className="font-mono text-xs text-[#A1A8B3] print-muted">
                    {finding.impact.toUpperCase()} IMPACT · {finding.sourceDocument}
                  </span>
                </div>
                <p className="text-sm text-[#D1D5DB] print-accent-text leading-relaxed">
                  {finding.detail}
                </p>
                {finding.evidenceQuote && (
                  <p className="font-mono text-xs text-[#8D95A2] print-muted">
                    “{finding.evidenceQuote}”
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Trends & Recommendations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2 border-t border-[#262A32]">
          <section className="space-y-3 print-break-inside-avoid">
            <h2 className="font-display text-base font-semibold text-[#F4F5F7] print-accent-text">
              06. Trends & Patterns
            </h2>
            <ul className="space-y-3">
              {report.trendsAndPatterns.map((trend, idx) => (
                <li key={idx} className="space-y-1">
                  <p className="text-sm font-semibold text-[#F4F5F7] print-accent-text">
                    {trend.title}{' '}
                    <span className="font-mono text-xs text-[#B49BFF] print-muted">
                      ({trend.direction})
                    </span>
                  </p>
                  <p className="text-xs text-[#D1D5DB] print-muted leading-relaxed">
                    {trend.description} — {trend.dataPoints}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 print-break-inside-avoid">
            <h2 className="font-display text-base font-semibold text-[#F4F5F7] print-accent-text">
              07. Strategic Recommendations
            </h2>
            <ul className="space-y-3">
              {report.recommendations.map((rec, idx) => (
                <li key={idx} className="space-y-1">
                  <p className="text-sm font-semibold text-[#F4F5F7] print-accent-text">
                    {idx + 1}. {rec.title}{' '}
                    <span className="font-mono text-xs text-[#C8FF00] print-muted">
                      ({rec.priority} · {rec.ownerArea})
                    </span>
                  </p>
                  <p className="text-xs text-[#D1D5DB] print-muted leading-relaxed">
                    {rec.rationale}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </article>
    </section>
  );
}
