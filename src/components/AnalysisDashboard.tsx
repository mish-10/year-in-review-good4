import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckSquare,
  Loader2,
  Minus,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import type { AnalysisReport } from '../types/analysis.ts';
import { DataCharts } from './DataCharts.tsx';

interface AnalysisDashboardProps {
  report: AnalysisReport | null;
  isAnalyzing: boolean;
  hasDocuments: boolean;
  analysisError: string | null;
  onRunAnalysis: (focus?: string) => void;
  onOpenChatWithQuestion: (question: string) => void;
}

export function AnalysisDashboard({
  report,
  isAnalyzing,
  hasDocuments,
  analysisError,
  onRunAnalysis,
  onOpenChatWithQuestion,
}: AnalysisDashboardProps) {
  const [focusInput, setFocusInput] = useState('');

  if (isAnalyzing && !report) {
    return (
      <div className="space-y-6">
        <div className="rounded-lg border border-[#262A32] bg-[#121417] p-8 flex items-center gap-4">
          <Loader2 className="h-5 w-5 text-[#C8FF00] animate-spin shrink-0" aria-hidden="true" />
          <div>
            <p className="font-display text-base font-semibold text-[#F4F5F7]">
              Synthesizing Year-in-Review Analysis
            </p>
            <p className="mt-1 text-sm text-[#A1A8B3]">
              Extracting grounded statistics, cross-referencing findings, and building visual series from your uploaded documents.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-28 rounded-lg border border-[#262A32] bg-[#121417] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="rounded-lg border border-[#262A32] bg-[#121417] p-8 md:p-10">
        <div className="max-w-2xl space-y-4">
          <h3 className="font-display text-xl font-semibold text-[#F4F5F7]">
            Analysis & Executive Insights
          </h3>
          <p className="text-sm text-[#A1A8B3] leading-relaxed">
            {hasDocuments
              ? 'Your documents are parsed and ready. Run the Year-in-Review analysis to generate an executive summary, grounded KPI metrics, trend charts, and strategic recommendations.'
              : 'Upload at least one document above (PDF, DOCX, TXT, CSV, or XLSX) to unlock executive insights, data visualizations, and interactive document Q&A.'}
          </p>

          {analysisError && (
            <div
              role="alert"
              className="rounded-md border border-[#FF8A4C]/40 bg-[#FF8A4C]/10 px-4 py-3 text-sm text-[#FFD6BF]"
            >
              {analysisError}
            </div>
          )}

          {hasDocuments && (
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={focusInput}
                onChange={(e) => setFocusInput(e.target.value)}
                placeholder="Optional focus (e.g., Q4 revenue drivers, operational bottlenecks)"
                className="flex-1 rounded-md border border-[#2E333D] bg-[#090A0B] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#C8FF00] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onRunAnalysis(focusInput)}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#C8FF00] px-5 py-2.5 text-xs font-semibold text-[#090A0B] cursor-pointer hover:bg-[#d8ff4d] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Generate Insights</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const renderDirectionIndicator = (direction: string) => {
    if (direction === 'upward') {
      return (
        <span className="inline-flex items-center gap-1 font-mono text-xs text-[#C8FF00]">
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          Upward
        </span>
      );
    }
    if (direction === 'downward') {
      return (
        <span className="inline-flex items-center gap-1 font-mono text-xs text-[#FF8A4C]">
          <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
          Downward
        </span>
      );
    }
    if (direction === 'volatile') {
      return (
        <span className="inline-flex items-center gap-1 font-mono text-xs text-[#B49BFF]">
          <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          Volatile
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs text-[#A1A8B3]">
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        Stable
      </span>
    );
  };

  return (
    <div className="space-y-10">
      {/* Re-analyze Focus Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#262A32] pb-6">
        <div>
          <p className="font-mono text-xs text-[#C8FF00] mb-1.5">
            {report.periodCovered} · {report.documentCoverage.length} source document
            {report.documentCoverage.length === 1 ? '' : 's'}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#F4F5F7] text-balance">
            {report.reportTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <input
            type="text"
            value={focusInput}
            onChange={(e) => setFocusInput(e.target.value)}
            placeholder="Refine focus angle..."
            aria-label="Optional analysis focus angle"
            className="w-full md:w-64 rounded-md border border-[#2E333D] bg-[#121417] px-3 py-2 text-xs text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#C8FF00] focus:outline-none"
          />
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => onRunAnalysis(focusInput)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2E333D] bg-[#181B20] px-3.5 py-2 text-xs font-medium text-[#F4F5F7] hover:border-[#C8FF00] hover:text-[#C8FF00] disabled:opacity-60 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            {isAnalyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Re-Analyze</span>
          </button>
        </div>
      </div>

      {analysisError && (
        <div
          role="alert"
          className="rounded-md border border-[#FF8A4C]/40 bg-[#FF8A4C]/10 px-4 py-3 text-sm text-[#FFD6BF]"
        >
          {analysisError}
        </div>
      )}

      {/* Executive Summary + Document Coverage Asymmetric Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Executive Summary
          </h3>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#D1D5DB]">
            {report.executiveSummary
              .split(/\n+/)
              .filter(Boolean)
              .map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-lg border border-[#262A32] bg-[#121417]">
          <div className="border-b border-[#262A32] px-5 py-3.5">
            <h3 className="font-display text-sm font-semibold text-[#F4F5F7]">
              Document Synthesis Coverage
            </h3>
          </div>
          <ul className="divide-y divide-[#262A32]">
            {report.documentCoverage.map((item, idx) => (
              <li key={`${item.documentName}-${idx}`} className="px-5 py-3.5 space-y-1">
                <p className="font-mono text-xs font-medium text-[#C8FF00] truncate">
                  {item.documentName} · <span className="text-[#A1A8B3]">{item.primaryTopic}</span>
                </p>
                <p className="text-xs text-[#D1D5DB] leading-relaxed">{item.keyTakeaway}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Key Metrics Strip */}
      {report.keyMetrics.length > 0 && (
        <section aria-label="Key Metrics" className="space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Extracted Metrics & Figures
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {report.keyMetrics.map((metric, idx) => (
              <div
                key={`${metric.label}-${idx}`}
                className="rounded-lg border border-[#262A32] bg-[#121417] p-5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-medium text-[#A1A8B3]">{metric.label}</span>
                  <span className="font-mono text-xs text-[#8D95A2]">{metric.category}</span>
                </div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-2xl font-semibold text-[#F4F5F7] tabular-nums">
                    {metric.value}
                  </span>
                  {metric.unit && !metric.value.includes(metric.unit) && (
                    <span className="font-mono text-xs text-[#8D95A2]">{metric.unit}</span>
                  )}
                </div>
                <div className="text-xs text-[#9CA3AF] leading-relaxed border-t border-[#262A32] pt-2.5">
                  {metric.change && metric.change !== 'N/A' && (
                    <span className="font-mono text-[#C8FF00] mr-2 tabular-nums">
                      {metric.change}
                    </span>
                  )}
                  <span>{metric.context}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Charts */}
      <section aria-label="Data Visualizations" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Quantitative Charts & Distributions
          </h3>
          <span className="font-mono text-xs text-[#8D95A2]">
            Hover bars or nodes for exact values
          </span>
        </div>
        <DataCharts seriesList={report.chartSeries} />
      </section>

      {/* Findings & Trends Asymmetric Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Key Findings (7 cols) */}
        <section aria-label="Key Findings" className="lg:col-span-7 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Key Findings & Document Evidence
          </h3>
          <div className="divide-y divide-[#262A32] rounded-lg border border-[#262A32] bg-[#121417]">
            {report.keyFindings.map((finding, idx) => (
              <article key={`${finding.title}-${idx}`} className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-display text-base font-semibold text-[#F4F5F7]">
                    {idx + 1}. {finding.title}
                  </h4>
                  <span
                    className={`font-mono text-xs ${
                      finding.impact === 'high'
                        ? 'text-[#C8FF00]'
                        : finding.impact === 'medium'
                          ? 'text-[#B49BFF]'
                          : 'text-[#9CA3AF]'
                    }`}
                  >
                    {finding.impact.toUpperCase()} IMPACT · {finding.sourceDocument}
                  </span>
                </div>
                <p className="text-sm text-[#D1D5DB] leading-relaxed">{finding.detail}</p>
                {finding.evidenceQuote && (
                  <p className="font-mono text-xs text-[#8D95A2] pt-1">
                    “{finding.evidenceQuote}”
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* Trends & Patterns (5 cols) */}
        <section aria-label="Trends and Patterns" className="lg:col-span-5 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Observed Trends & Patterns
          </h3>
          <div className="divide-y divide-[#262A32] rounded-lg border border-[#262A32] bg-[#121417]">
            {report.trendsAndPatterns.map((trend, idx) => (
              <article key={`${trend.title}-${idx}`} className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="font-display text-sm font-semibold text-[#F4F5F7]">
                    {trend.title}
                  </h4>
                  {renderDirectionIndicator(trend.direction)}
                </div>
                <p className="text-sm text-[#D1D5DB] leading-relaxed">{trend.description}</p>
                <p className="font-mono text-xs text-[#8D95A2] tabular-nums">
                  {trend.dataPoints}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* Risks & Strategic Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section aria-label="Risks and Data Gaps" className="lg:col-span-5 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Risks & Data Gaps
          </h3>
          <div className="divide-y divide-[#262A32] rounded-lg border border-[#262A32] bg-[#121417]">
            {report.risksAndGaps.map((risk, idx) => (
              <div key={`${risk.title}-${idx}`} className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F5F7]">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#FF8A4C] shrink-0" aria-hidden="true" />
                    <span>{risk.title}</span>
                  </h4>
                  <span className="font-mono text-xs text-[#FF8A4C]">
                    {risk.severity.toUpperCase()}
                  </span>
                </div>
                <p className="text-sm text-[#D1D5DB] leading-relaxed">{risk.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-label="Strategic Recommendations" className="lg:col-span-7 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Strategic Recommendations
          </h3>
          <div className="divide-y divide-[#262A32] rounded-lg border border-[#262A32] bg-[#121417]">
            {report.recommendations.map((rec, idx) => (
              <div key={`${rec.title}-${idx}`} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F5F7]">
                    <CheckSquare className="h-3.5 w-3.5 text-[#C8FF00] shrink-0" aria-hidden="true" />
                    <span>{rec.title}</span>
                  </h4>
                  <span className="font-mono text-xs text-[#B49BFF]">
                    {rec.priority.toUpperCase()} · {rec.ownerArea}
                  </span>
                </div>
                <p className="text-sm text-[#D1D5DB] leading-relaxed">{rec.rationale}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Suggested Deep-Dive Questions */}
      {report.suggestedQuestions.length > 0 && (
        <section className="rounded-lg border border-[#262A32] bg-[#121417] p-6 space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#F4F5F7]">
            Explore Further with Ask Your Documents
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {report.suggestedQuestions.map((question, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onOpenChatWithQuestion(question)}
                className="flex items-center justify-between gap-3 rounded-md border border-[#262A32] bg-[#090A0B] px-4 py-3 text-left text-xs text-[#E5E7EB] hover:border-[#C8FF00] hover:text-[#C8FF00] cursor-pointer transition-colors"
              >
                <span>{question}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8D95A2]" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
