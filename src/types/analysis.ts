export type SupportedExtension = 'pdf' | 'docx' | 'txt' | 'csv' | 'xlsx';

export interface UploadedDocument {
  id: string;
  name: string;
  extension: SupportedExtension;
  mimeType: string;
  sizeBytes: number;
  status: 'ready' | 'error';
  wordCount: number;
  charCount: number;
  pageCount?: number;
  rowCount?: number;
  sheetNames?: string[];
  preview: string;
  extractedText: string;
  uploadedAt: string;
}

export interface KeyMetric {
  label: string;
  value: string;
  change: string;
  unit: string;
  context: string;
  category: string;
}

export interface KeyFinding {
  title: string;
  detail: string;
  impact: 'high' | 'medium' | 'low';
  sourceDocument: string;
  evidenceQuote: string;
}

export interface TrendPattern {
  title: string;
  direction: 'upward' | 'downward' | 'stable' | 'volatile';
  description: string;
  dataPoints: string;
}

export interface ChartDatum {
  label: string;
  value: number;
  secondaryValue?: number;
}

export interface ChartSeries {
  id: string;
  title: string;
  subtitle: string;
  chartType: 'bar' | 'line' | 'breakdown';
  unit: string;
  primaryLabel: string;
  secondaryLabel?: string;
  data: ChartDatum[];
}

export interface RecommendationItem {
  priority: 'immediate' | 'short-term' | 'strategic';
  title: string;
  rationale: string;
  ownerArea: string;
}

export interface RiskGapItem {
  title: string;
  description: string;
  severity: 'critical' | 'moderate' | 'watch';
}

export interface DocumentCoverageItem {
  documentName: string;
  primaryTopic: string;
  keyTakeaway: string;
}

export interface AnalysisReport {
  reportTitle: string;
  periodCovered: string;
  generatedAt: string;
  executiveSummary: string;
  keyMetrics: KeyMetric[];
  keyFindings: KeyFinding[];
  trendsAndPatterns: TrendPattern[];
  chartSeries: ChartSeries[];
  recommendations: RecommendationItem[];
  risksAndGaps: RiskGapItem[];
  documentCoverage: DocumentCoverageItem[];
  suggestedQuestions: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: string[];
  hasSufficientEvidence?: boolean;
  timestamp: string;
}
