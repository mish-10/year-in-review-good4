import { AlertCircle, ArrowRight, BarChart3, FileCheck2, MessageSquareText, Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AnalysisDashboard } from './components/AnalysisDashboard.tsx';
import { DocumentChat } from './components/DocumentChat.tsx';
import { DocumentDropzone } from './components/DocumentDropzone.tsx';
import { ReportSection } from './components/ReportSection.tsx';
import { TopBar, type WorkspaceSection } from './components/TopBar.tsx';
import type { AnalysisReport, ChatMessage, UploadedDocument } from './types/analysis.ts';
import { exportReportToPdf } from './utils/pdfExport.ts';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTS = new Set(['pdf', 'docx', 'txt', 'csv', 'xlsx']);

interface HealthStatus {
  status: string;
  aiConfigured: boolean;
}

interface PendingFileItem {
  tempId: string;
  name: string;
  sizeBytes: number;
  status: 'uploading' | 'error';
  errorMessage?: string;
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const rawText = await response.text();
  try {
    return JSON.parse(rawText) as T;
  } catch {
    if (rawText.trim().startsWith('<')) {
      throw new Error(
        `Server returned an HTML error page (HTTP ${response.status}) instead of JSON. Please try again.`,
      );
    }
    throw new Error(
      `Unexpected non-JSON response from server (HTTP ${response.status}).`,
    );
  }
}

export default function App() {
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('overview');
  const [sessionId, setSessionId] = useState<string>(() => crypto.randomUUID());
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [pendingFiles, setPendingFiles] = useState<PendingFileItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const workspaceAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? parseJsonResponse<HealthStatus>(res) : null))
      .then((data) => {
        if (data) setHealth(data);
      })
      .catch(() => {
        setHealth(null);
      });
  }, []);

  const handleNavigate = (section: WorkspaceSection) => {
    setActiveSection(section);
    if (section !== 'overview') {
      workspaceAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setUploadError(null);
    const validFiles: File[] = [];
    const clientErrors: string[] = [];

    for (const file of incoming) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!ALLOWED_EXTS.has(ext)) {
        clientErrors.push(
          `"${file.name}" is not a supported format. Allowed: PDF, DOCX, TXT, CSV, XLSX.`,
        );
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        clientErrors.push(`"${file.name}" exceeds the 10 MB maximum file size.`);
        continue;
      }
      if (file.size === 0) {
        clientErrors.push(`"${file.name}" is empty (0 bytes).`);
        continue;
      }
      validFiles.push(file);
    }

    if (clientErrors.length > 0) {
      setUploadError(clientErrors.join(' '));
    }

    if (validFiles.length === 0) return;

    const tempItems: PendingFileItem[] = validFiles.map((file) => ({
      tempId: `${file.name}-${Date.now()}-${Math.random()}`,
      name: file.name,
      sizeBytes: file.size,
      status: 'uploading',
    }));

    setPendingFiles((prev) => [...prev, ...tempItems]);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('sessionId', sessionId);
      for (const file of validFiles) {
        formData.append('files', file);
      }

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const payload = await parseJsonResponse<{
        sessionId?: string;
        documents?: UploadedDocument[];
        errors?: Array<{ fileName: string; error: string }>;
        error?: string;
      }>(response);

      if (!response.ok) {
        throw new Error(payload?.error || 'Failed to upload and extract documents.');
      }

      if (payload.sessionId) {
        setSessionId(payload.sessionId);
      }

      if (Array.isArray(payload.documents) && payload.documents.length > 0) {
        const docs = payload.documents;
        setDocuments((prev) => [...prev, ...docs]);
      }

      if (Array.isArray(payload.errors) && payload.errors.length > 0) {
        const partialMsgs = payload.errors
          .map((e) => e.error)
          .join(' ');
        setUploadError(partialMsgs);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      const tempIds = new Set(tempItems.map((t) => t.tempId));
      setPendingFiles((prev) => prev.filter((item) => !tempIds.has(item.tempId)));
      setIsUploading(false);
    }
  };

  const handleRemoveDocument = async (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    try {
      await fetch(`/api/documents/${encodeURIComponent(id)}?sessionId=${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
    } catch {
      // Ignore network errors when deleting local session entry
    }
  };

  const handleRunAnalysis = async (focus?: string) => {
    if (documents.length === 0) {
      setActiveSection('documents');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setActiveSection('insights');

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          documents,
          focus,
        }),
      });

      const payload = await parseJsonResponse<{ analysis?: AnalysisReport; error?: string }>(response);
      if (!response.ok || !payload.analysis) {
        throw new Error(payload?.error || 'Analysis request failed.');
      }

      setReport(payload.analysis);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSendChatQuestion = async (question: string) => {
    if (documents.length === 0) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatError(null);
    setIsSendingChat(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          documents,
          messages: nextHistory.slice(0, -1).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          question,
        }),
      });

      const payload = await parseJsonResponse<{
        answer?: string;
        citations?: string[];
        hasSufficientEvidence?: boolean;
        error?: string;
      }>(response);
      if (!response.ok || !payload.answer) {
        throw new Error(payload?.error || 'Failed to get an answer from the analyst.');
      }

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: payload.answer,
        citations: Array.isArray(payload.citations) ? payload.citations : [],
        hasSufficientEvidence: payload.hasSufficientEvidence,
        timestamp: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Chat request failed.');
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleTopBarPrimaryAction = () => {
    if (report) {
      exportReportToPdf(report, documents);
      return;
    }
    if (documents.length > 0) {
      handleRunAnalysis();
      return;
    }
    handleNavigate('documents');
  };

  const totalWords = documents.reduce((sum, doc) => sum + doc.wordCount, 0);

  return (
    <div className="min-h-screen bg-[#090A0B] text-[#F4F5F7]">
      <TopBar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        hasDocuments={documents.length > 0}
        hasReport={Boolean(report)}
        isAnalyzing={isAnalyzing}
        onPrimaryAction={handleTopBarPrimaryAction}
      />

      <main className="mx-auto max-w-[1360px] px-6 py-10 md:py-12 space-y-12">
        {/* Editorial Asymmetric Hero & Live Session Summary (Hidden on Print) */}
        <section className="no-print grid grid-cols-1 lg:grid-cols-12 gap-8 items-end border-b border-[#262A32] pb-10">
          <div className="lg:col-span-8 space-y-4">
            <p className="font-mono text-xs text-[#C8FF00]">
              Annual Document Intelligence · Grounded Synthesis
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#F4F5F7] leading-[1.12] text-balance">
              Turn raw annual files into an evidence-backed Year-in-Review.
            </h1>
            <p className="text-base text-[#A1A8B3] max-w-2xl leading-relaxed">
              Upload PDFs, Word reports, spreadsheets, or plain-text notes. Extract actual figures, surface year-over-year trends, interrogate your records, and export print-ready executive briefings.
            </p>
          </div>

          <div className="lg:col-span-4 rounded-lg border border-[#262A32] bg-[#121417] p-5 space-y-4">
            <div className="grid grid-cols-3 gap-4 border-b border-[#262A32] pb-4">
              <div>
                <p className="text-xs text-[#8D95A2]">Documents</p>
                <p className="mt-1 font-mono text-xl font-semibold text-[#F4F5F7] tabular-nums">
                  {documents.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#8D95A2]">Words Parsed</p>
                <p className="mt-1 font-mono text-xl font-semibold text-[#C8FF00] tabular-nums">
                  {totalWords.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#8D95A2]">Visuals</p>
                <p className="mt-1 font-mono text-xl font-semibold text-[#B49BFF] tabular-nums">
                  {report ? report.chartSeries.length : 0}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#A1A8B3]">
                {report
                  ? 'Executive report ready'
                  : documents.length > 0
                    ? 'Ready for AI synthesis'
                    : 'Awaiting source files'}
              </span>
              {documents.length > 0 && (
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => handleRunAnalysis()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8FF00] hover:underline cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <span>{report ? 'Refresh Analysis' : 'Run Analysis'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </section>

        {health && !health.aiConfigured && (
          <div
            role="status"
            className="no-print flex items-start gap-3 rounded-lg border border-[#FF8A4C]/40 bg-[#FF8A4C]/10 px-4 py-3 text-xs text-[#FFD6BF]"
          >
            <AlertCircle className="h-4 w-4 text-[#FF8A4C] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Gemini AI key is not active in the server environment yet. Configure{' '}
              <span className="font-mono">GEMINI_API_KEY</span> in Settings &gt; Secrets to enable AI analysis and chat.
            </span>
          </div>
        )}

        {/* Workspace Section Switcher */}
        <div ref={workspaceAnchorRef} className="no-print space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Workspace views"
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#262A32] bg-[#121417] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'overview' || activeSection === 'documents'}
                onClick={() => setActiveSection('documents')}
                className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeSection === 'overview' || activeSection === 'documents'
                    ? 'bg-[#C8FF00] text-[#090A0B] font-semibold'
                    : 'text-[#A1A8B3] hover:text-[#F4F5F7]'
                }`}
              >
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Documents ({documents.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'insights'}
                onClick={() => setActiveSection('insights')}
                className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeSection === 'insights'
                    ? 'bg-[#C8FF00] text-[#090A0B] font-semibold'
                    : 'text-[#A1A8B3] hover:text-[#F4F5F7]'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Analysis &amp; Charts</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'chat'}
                onClick={() => setActiveSection('chat')}
                className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeSection === 'chat'
                    ? 'bg-[#C8FF00] text-[#090A0B] font-semibold'
                    : 'text-[#A1A8B3] hover:text-[#F4F5F7]'
                }`}
              >
                <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ask Documents</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'report'}
                onClick={() => setActiveSection('report')}
                className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeSection === 'report'
                    ? 'bg-[#C8FF00] text-[#090A0B] font-semibold'
                    : 'text-[#A1A8B3] hover:text-[#F4F5F7]'
                }`}
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Report &amp; Export</span>
              </button>
            </div>

            {documents.length > 0 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => handleRunAnalysis()}
                  className="inline-flex items-center gap-2 rounded-md bg-[#C8FF00] px-4 py-2 text-xs font-semibold text-[#090A0B] hover:bg-[#d8ff4d] disabled:opacity-60 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <span>
                    {isAnalyzing
                      ? 'Analyzing Documents...'
                      : report
                        ? 'Re-run Full Analysis'
                        : 'Analyze Documents'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Overview / Documents Section */}
          {(activeSection === 'overview' || activeSection === 'documents') && (
            <div className="space-y-10">
              <DocumentDropzone
                documents={documents}
                pendingFiles={pendingFiles}
                uploadError={uploadError}
                isUploading={isUploading}
                onFilesSelected={handleFilesSelected}
                onRemoveDocument={handleRemoveDocument}
                onDismissError={() => setUploadError(null)}
              />

              {report && activeSection === 'overview' && (
                <div className="pt-4 border-t border-[#262A32]">
                  <AnalysisDashboard
                    report={report}
                    isAnalyzing={isAnalyzing}
                    hasDocuments={documents.length > 0}
                    analysisError={analysisError}
                    onRunAnalysis={handleRunAnalysis}
                    onOpenChatWithQuestion={(question) => {
                      setActiveSection('chat');
                      handleSendChatQuestion(question);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Insights & Charts Section */}
          {activeSection === 'insights' && (
            <AnalysisDashboard
              report={report}
              isAnalyzing={isAnalyzing}
              hasDocuments={documents.length > 0}
              analysisError={analysisError}
              onRunAnalysis={handleRunAnalysis}
              onOpenChatWithQuestion={(question) => {
                setActiveSection('chat');
                handleSendChatQuestion(question);
              }}
            />
          )}

          {/* Ask Your Documents Chat Section */}
          {activeSection === 'chat' && (
            <DocumentChat
              documents={documents}
              messages={chatMessages}
              suggestedQuestions={report?.suggestedQuestions ?? []}
              isSending={isSendingChat}
              chatError={chatError}
              onSendQuestion={handleSendChatQuestion}
            />
          )}
        </div>

        {/* Structured Executive Report (Always rendered in DOM for @media print; visible on screen when activeSection === 'report') */}
        <ReportSection
          report={report}
          documents={documents}
          isVisibleOnScreen={activeSection === 'report'}
          onGenerateReport={() => handleRunAnalysis()}
          hasDocuments={documents.length > 0}
          isAnalyzing={isAnalyzing}
        />
      </main>

      <footer className="no-print border-t border-[#262A32] mt-16">
        <div className="mx-auto max-w-[1360px] px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280]">
          <span>Year-in-Review Analyst · Document-grounded synthesis and reporting</span>
          <span className="font-mono">Supported formats: PDF, DOCX, TXT, CSV, XLSX · Max 10 MB</span>
        </div>
      </footer>
    </div>
  );
}
