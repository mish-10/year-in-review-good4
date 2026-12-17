import { useState } from 'react';
import type { ChartSeries } from '../types/analysis.ts';

interface DataChartsProps {
  seriesList: ChartSeries[];
}

function formatCompactNumber(num: number): string {
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(num / 1_000).toFixed(1)}K`;
  return Number.isInteger(num) ? num.toLocaleString() : num.toFixed(1);
}

function BarOrBreakdownChart({ series }: { series: ChartSeries }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const items = series.data.slice(0, 12);
  const hasSecondary = items.some((d) => typeof d.secondaryValue === 'number');
  const maxVal = Math.max(
    ...items.map((d) => Math.max(Math.abs(d.value), Math.abs(d.secondaryValue ?? 0))),
    1,
  );

  if (series.chartType === 'breakdown') {
    const total = items.reduce((acc, item) => acc + Math.max(0, item.value), 0) || 1;
    return (
      <div className="space-y-3 pt-2">
        {items.map((item, idx) => {
          const pct = Math.max(0, Math.min(100, (Math.max(0, item.value) / total) * 100));
          const widthPct = Math.max(2, (Math.abs(item.value) / maxVal) * 100);
          return (
            <div key={`${item.label}-${idx}`} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-4 text-xs">
                <span className="font-medium text-[#E5E7EB] print-accent-text truncate">
                  {item.label}
                </span>
                <span className="font-mono text-[#C8FF00] print-accent-text tabular-nums shrink-0">
                  {item.value.toLocaleString()} {series.unit}{' '}
                  <span className="text-[#8D95A2] print-muted">({pct.toFixed(1)}%)</span>
                </span>
              </div>
              <div className="h-2.5 w-full rounded-sm bg-[#1B1E24] overflow-hidden">
                <div
                  className="h-full rounded-sm transition-all duration-300"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor:
                      idx % 3 === 0 ? '#C8FF00' : idx % 3 === 1 ? '#B49BFF' : '#FF8A4C',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  const width = 580;
  const height = 240;
  const padLeft = 54;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 42;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const step = innerW / Math.max(items.length, 1);
  const barWidth = Math.min(36, Math.max(12, step * (hasSecondary ? 0.34 : 0.56)));

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={series.title}
      >
        {gridTicks.map((t) => {
          const yPos = padTop + innerH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={yPos}
                x2={width - padRight}
                y2={yPos}
                stroke="#262A32"
                strokeDasharray="3 3"
                className="chart-grid"
              />
              <text
                x={padLeft - 8}
                y={yPos + 4}
                textAnchor="end"
                className="fill-[#8D95A2] text-[10px] font-mono tabular-nums"
              >
                {formatCompactNumber(maxVal * t)}
              </text>
            </g>
          );
        })}

        {items.map((item, idx) => {
          const centerX = padLeft + step * idx + step / 2;
          const barH = Math.max(2, (Math.abs(item.value) / maxVal) * innerH);
          const barY = padTop + innerH - barH;
          const primaryX = hasSecondary ? centerX - barWidth - 2 : centerX - barWidth / 2;

          const secVal = item.secondaryValue ?? 0;
          const secH = hasSecondary ? Math.max(2, (Math.abs(secVal) / maxVal) * innerH) : 0;
          const secY = padTop + innerH - secH;
          const secX = centerX + 2;

          const isHovered = hoveredIdx === idx;
          const shortLabel = item.label.length > 10 ? `${item.label.slice(0, 9)}…` : item.label;

          return (
            <g
              key={`${item.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={padLeft + step * idx}
                y={padTop}
                width={step}
                height={innerH}
                fill={isHovered ? 'rgba(200,255,0,0.04)' : 'transparent'}
              />
              <rect
                x={primaryX}
                y={barY}
                width={barWidth}
                height={barH}
                rx={2}
                fill={isHovered ? '#d8ff4d' : '#C8FF00'}
              />
              {hasSecondary && (
                <rect
                  x={secX}
                  y={secY}
                  width={barWidth}
                  height={secH}
                  rx={2}
                  fill="#B49BFF"
                />
              )}
              <text
                x={centerX}
                y={height - 18}
                textAnchor="middle"
                className="fill-[#A1A8B3] text-[10px] font-mono"
              >
                {shortLabel}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && items[hoveredIdx] && (
        <div className="no-print mt-2 flex flex-wrap items-center justify-between gap-3 rounded border border-[#262A32] bg-[#0D0F12] px-3 py-2 text-xs">
          <span className="font-medium text-[#F4F5F7]">{items[hoveredIdx].label}</span>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span className="text-[#C8FF00]">
              {series.primaryLabel}: {items[hoveredIdx].value.toLocaleString()} {series.unit}
            </span>
            {typeof items[hoveredIdx].secondaryValue === 'number' && (
              <span className="text-[#B49BFF]">
                {series.secondaryLabel || 'Comparison'}:{' '}
                {items[hoveredIdx].secondaryValue!.toLocaleString()} {series.unit}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function LineTrendChart({ series }: { series: ChartSeries }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const items = series.data.slice(0, 14);
  if (items.length < 2) {
    return <BarOrBreakdownChart series={{ ...series, chartType: 'bar' }} />;
  }

  const hasSecondary = items.some((d) => typeof d.secondaryValue === 'number');
  const values = items.flatMap((d) =>
    typeof d.secondaryValue === 'number' ? [d.value, d.secondaryValue] : [d.value],
  );
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(...values, 1);
  const range = maxVal - minVal || 1;

  const width = 580;
  const height = 240;
  const padLeft = 54;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 42;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const getX = (idx: number) => padLeft + (idx / (items.length - 1)) * innerW;
  const getY = (val: number) => padTop + innerH - ((val - minVal) / range) * innerH;

  const primaryPoints = items.map((d, i) => `${getX(i)},${getY(d.value)}`).join(' ');
  const secondaryPoints = hasSecondary
    ? items
        .map((d, i) => `${getX(i)},${getY(d.secondaryValue ?? d.value)}`)
        .join(' ')
    : '';

  const areaPoints = `${getX(0)},${padTop + innerH} ${primaryPoints} ${getX(items.length - 1)},${padTop + innerH}`;
  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={series.title}
      >
        {gridTicks.map((t) => {
          const val = minVal + range * t;
          const yPos = padTop + innerH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={yPos}
                x2={width - padRight}
                y2={yPos}
                stroke="#262A32"
                strokeDasharray="3 3"
                className="chart-grid"
              />
              <text
                x={padLeft - 8}
                y={yPos + 4}
                textAnchor="end"
                className="fill-[#8D95A2] text-[10px] font-mono tabular-nums"
              >
                {formatCompactNumber(val)}
              </text>
            </g>
          );
        })}

        <polygon points={areaPoints} fill="rgba(200, 255, 0, 0.08)" />
        <polyline
          fill="none"
          stroke="#C8FF00"
          strokeWidth={2.4}
          strokeLinejoin="round"
          strokeLinecap="round"
          points={primaryPoints}
        />

        {hasSecondary && (
          <polyline
            fill="none"
            stroke="#B49BFF"
            strokeWidth={2}
            strokeDasharray="5 4"
            strokeLinejoin="round"
            points={secondaryPoints}
          />
        )}

        {items.map((item, idx) => {
          const cx = getX(idx);
          const cy = getY(item.value);
          const isHovered = hoveredIdx === idx;
          const shortLabel = item.label.length > 9 ? `${item.label.slice(0, 8)}…` : item.label;
          return (
            <g
              key={`${item.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 6 : 4}
                fill="#090A0B"
                stroke="#C8FF00"
                strokeWidth={2}
              />
              <text
                x={cx}
                y={height - 18}
                textAnchor="middle"
                className="fill-[#A1A8B3] text-[10px] font-mono"
              >
                {shortLabel}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && items[hoveredIdx] && (
        <div className="no-print mt-2 flex flex-wrap items-center justify-between gap-3 rounded border border-[#262A32] bg-[#0D0F12] px-3 py-2 text-xs">
          <span className="font-medium text-[#F4F5F7]">{items[hoveredIdx].label}</span>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span className="text-[#C8FF00]">
              {series.primaryLabel}: {items[hoveredIdx].value.toLocaleString()} {series.unit}
            </span>
            {typeof items[hoveredIdx].secondaryValue === 'number' && (
              <span className="text-[#B49BFF]">
                {series.secondaryLabel || 'Comparison'}:{' '}
                {items[hoveredIdx].secondaryValue!.toLocaleString()} {series.unit}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function DataCharts({ seriesList }: DataChartsProps) {
  if (!seriesList || seriesList.length === 0) {
    return (
      <div className="rounded-lg border border-[#262A32] bg-[#121417] p-6">
        <h3 className="font-display text-base font-semibold text-[#F4F5F7]">
          Quantitative Visualizations
        </h3>
        <p className="mt-2 text-sm text-[#A1A8B3]">
          The uploaded documents did not contain structured numerical series suitable for plotting. Upload CSV, XLSX, or metric-rich reports to render charts grounded in your data.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {seriesList.map((series, idx) => (
        <div
          key={series.id || idx}
          className={`rounded-lg border border-[#262A32] bg-[#121417] p-6 print-surface print-break-inside-avoid ${
            seriesList.length % 2 === 1 && idx === seriesList.length - 1 ? 'lg:col-span-2' : ''
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F4F5F7] print-accent-text">
                {series.title}
              </h3>
              <p className="mt-1 text-xs text-[#9CA3AF] print-muted">
                {series.subtitle} · {series.unit || series.primaryLabel}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono text-[#A1A8B3] print-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 bg-[#C8FF00]" aria-hidden="true" />
                {series.primaryLabel}
              </span>
              {series.secondaryLabel && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 bg-[#B49BFF]" aria-hidden="true" />
                  {series.secondaryLabel}
                </span>
              )}
            </div>
          </div>

          {series.chartType === 'line' ? (
            <LineTrendChart series={series} />
          ) : (
            <BarOrBreakdownChart series={series} />
          )}
        </div>
      ))}
    </div>
  );
}
