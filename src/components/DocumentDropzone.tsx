import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { UploadedDocument } from '../types/analysis.ts';

interface PendingFileItem {
  tempId: string;
  name: string;
  sizeBytes: number;
  status: 'uploading' | 'error';
  errorMessage?: string;
}

interface DocumentDropzoneProps {
  documents: UploadedDocument[];
  pendingFiles: PendingFileItem[];
  uploadError: string | null;
  isUploading: boolean;
  onFilesSelected: (files: FileList | File[]) => void;
  onRemoveDocument: (id: string) => void;
  onDismissError: () => void;
}

const ACCEPTED_TYPES = '.pdf,.docx,.txt,.csv,.xlsx';

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentDropzone({
  documents,
  pendingFiles,
  uploadError,
  isUploading,
  onFilesSelected,
  onRemoveDocument,
  onDismissError,
}: DocumentDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      onFilesSelected(event.dataTransfer.files);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onFilesSelected(event.target.files);
      event.target.value = '';
    }
  };

  const renderDocIcon = (ext: string) => {
    if (ext === 'csv' || ext === 'xlsx') {
      return <FileSpreadsheet className="h-4 w-4 text-[#C8FF00] shrink-0" aria-hidden="true" />;
    }
    if (ext === 'pdf') {
      return <FileText className="h-4 w-4 text-[#FF8A4C] shrink-0" aria-hidden="true" />;
    }
    return <FileText className="h-4 w-4 text-[#B49BFF] shrink-0" aria-hidden="true" />;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 6 columns: Drag-and-drop ingestion zone */}
      <div className="lg:col-span-6">
        <div
          role="region"
          aria-label="Document upload dropzone"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative rounded-lg border border-dashed p-8 transition-colors ${
            isDragging
              ? 'border-[#C8FF00] bg-[#C8FF00]/[0.06]'
              : 'border-[#2E333D] bg-[#121417] hover:border-[#414856]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPTED_TYPES}
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Choose documents to upload"
          />

          <div className="flex flex-col items-start gap-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-md border border-[#262A32] bg-[#181B20] text-[#C8FF00]">
              {isUploading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-5 w-5" aria-hidden="true" />
              )}
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-[#F4F5F7]">
                Drop annual files or browse from disk
              </h2>
              <p className="text-sm text-[#A1A8B3] leading-relaxed max-w-md">
                Upload financial ledgers, quarterly reviews, project retrospectives, or CSV exports. Text and tabular summaries are extracted on the server for grounded analysis.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-md bg-[#C8FF00] px-4 py-2.5 text-xs font-semibold text-[#090A0B] cursor-pointer hover:bg-[#d8ff4d] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF00]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isUploading ? 'Extracting Files...' : 'Browse Documents'}</span>
              </button>

              <span className="font-mono text-xs text-[#8D95A2] tabular-nums">
                PDF · DOCX · TXT · CSV · XLSX · Max 10 MB each
              </span>
            </div>
          </div>
        </div>

        {uploadError && (
          <div
            role="alert"
            className="mt-4 flex items-start justify-between gap-3 rounded-lg border border-[#FF8A4C]/40 bg-[#FF8A4C]/10 px-4 py-3 text-sm text-[#FFD6BF]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-[#FF8A4C] mt-0.5 shrink-0" aria-hidden="true" />
              <span>{uploadError}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              className="text-xs font-medium text-[#FF8A4C] hover:text-[#F4F5F7] cursor-pointer whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Right 6 columns: Active Document Queue */}
      <div className="lg:col-span-6 rounded-lg border border-[#262A32] bg-[#121417]">
        <div className="flex items-center justify-between gap-4 border-b border-[#262A32] px-5 py-3.5">
          <h3 className="font-display text-sm font-semibold text-[#F4F5F7]">
            Ingested Document Queue
          </h3>
          <span className="font-mono text-xs text-[#A1A8B3] tabular-nums">
            {documents.length} ready
          </span>
        </div>

        {documents.length === 0 && pendingFiles.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-[#D1D5DB]">No documents uploaded yet</p>
            <p className="mt-1.5 text-xs text-[#8D95A2] max-w-sm mx-auto">
              Add one or more files on the left to inspect extracted content, generate metrics and charts, or query your data.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#262A32]">
            {pendingFiles.map((pending) => (
              <li key={pending.tempId} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F4F5F7] truncate">{pending.name}</p>
                  <p className="mt-0.5 font-mono text-xs text-[#8D95A2] tabular-nums">
                    {formatFileSize(pending.sizeBytes)} ·{' '}
                    {pending.status === 'uploading' ? 'Extracting text...' : pending.errorMessage}
                  </p>
                </div>
                {pending.status === 'uploading' ? (
                  <Loader2 className="h-4 w-4 text-[#C8FF00] animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-[#FF8A4C] shrink-0" aria-hidden="true" />
                )}
              </li>
            ))}

            {documents.map((doc) => {
              const isExpanded = expandedDocId === doc.id;
              return (
                <li key={doc.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="mt-0.5">{renderDocIcon(doc.extension)}</div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F4F5F7] truncate">{doc.name}</p>
                        <p className="mt-0.5 font-mono text-xs text-[#8D95A2] tabular-nums">
                          {doc.extension.toUpperCase()} · {formatFileSize(doc.sizeBytes)} ·{' '}
                          {doc.wordCount.toLocaleString()} words
                          {doc.pageCount ? ` · ${doc.pageCount} pages` : ''}
                          {typeof doc.rowCount === 'number' ? ` · ${doc.rowCount} rows` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#C8FF00]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ready</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => setExpandedDocId(isExpanded ? null : doc.id)}
                        aria-label={isExpanded ? `Hide preview for ${doc.name}` : `Preview extracted text for ${doc.name}`}
                        className="p-1.5 text-[#8D95A2] hover:text-[#F4F5F7] cursor-pointer transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveDocument(doc.id)}
                        aria-label={`Remove ${doc.name}`}
                        className="p-1.5 text-[#8D95A2] hover:text-[#FF8A4C] cursor-pointer transition-colors"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-[#262A32]">
                      <p className="text-xs font-medium text-[#A1A8B3] mb-1.5">
                        Extracted Text Excerpt
                      </p>
                      <pre className="whitespace-pre-wrap break-words font-mono text-xs text-[#D1D5DB] bg-[#0D0F12] p-3 rounded border border-[#262A32] max-h-44 overflow-y-auto leading-relaxed">
                        {doc.extractedText.slice(0, 1400)}
                        {doc.extractedText.length > 1400 ? '\n\n... [excerpt truncated in preview]' : ''}
                      </pre>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
