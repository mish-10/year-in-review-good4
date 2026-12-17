import { AlertCircle, Loader2, Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ChatMessage, UploadedDocument } from '../types/analysis.ts';

interface DocumentChatProps {
  documents: UploadedDocument[];
  messages: ChatMessage[];
  suggestedQuestions: string[];
  isSending: boolean;
  chatError: string | null;
  onSendQuestion: (question: string) => void;
}

const DEFAULT_STARTERS = [
  'What are the top three measurable outcomes documented across these files?',
  'Which risks, blockers, or year-over-year declines appear in the records?',
  'Summarize the key financial or operational figures by quarter.',
  'What key information or metrics appear to be missing from these documents?',
];

export function DocumentChat({
  documents,
  messages,
  suggestedQuestions,
  isSending,
  chatError,
  onSendQuestion,
}: DocumentChatProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const promptsToShow =
    suggestedQuestions.length > 0 ? suggestedQuestions : DEFAULT_STARTERS;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending || documents.length === 0) return;
    setInput('');
    onSendQuestion(trimmed);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 4 columns: Grounding context & prompt starters */}
      <div className="lg:col-span-4 space-y-5">
        <div className="rounded-lg border border-[#262A32] bg-[#121417] p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#F4F5F7]">
            Ask Your Documents
          </h3>
          <p className="text-xs text-[#A1A8B3] leading-relaxed">
            Every answer is grounded exclusively in your {documents.length} uploaded document
            {documents.length === 1 ? '' : 's'}. If a fact is absent from your files, the analyst will say so explicitly instead of guessing.
          </p>
          {documents.length > 0 && (
            <div className="pt-2 border-t border-[#262A32] space-y-1.5">
              <p className="font-mono text-[11px] text-[#8D95A2]">Active Context</p>
              <ul className="space-y-1">
                {documents.map((d) => (
                  <li key={d.id} className="font-mono text-xs text-[#D1D5DB] truncate">
                    {d.name} · <span className="text-[#8D95A2]">{d.wordCount.toLocaleString()} words</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[#262A32] bg-[#121417] p-5 space-y-3">
          <h4 className="font-display text-xs font-semibold text-[#A1A8B3]">
            Suggested Questions
          </h4>
          <div className="space-y-2">
            {promptsToShow.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                disabled={documents.length === 0 || isSending}
                onClick={() => onSendQuestion(prompt)}
                className="w-full rounded-md border border-[#262A32] bg-[#090A0B] px-3.5 py-2.5 text-left text-xs text-[#D1D5DB] hover:border-[#C8FF00] hover:text-[#C8FF00] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right 8 columns: Conversation thread & input */}
      <div className="lg:col-span-8 flex flex-col rounded-lg border border-[#262A32] bg-[#121417] min-h-[500px] max-h-[680px]">
        <div className="flex items-center justify-between border-b border-[#262A32] px-5 py-3.5">
          <span className="font-display text-sm font-semibold text-[#F4F5F7]">
            Document Q&A Session
          </span>
          <span className="font-mono text-xs text-[#8D95A2] tabular-nums">
            {messages.length} message{messages.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 px-4">
              <p className="font-display text-base font-medium text-[#E5E7EB]">
                {documents.length > 0
                  ? 'Ask a question about your uploaded documents'
                  : 'Upload documents first to begin asking questions'}
              </p>
              <p className="mt-1.5 text-xs text-[#8D95A2] max-w-md">
                Query exact numbers, compare quarters, verify claims, or check whether specific metrics exist in your uploaded files.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#C8FF00] text-[#090A0B] font-medium'
                      : 'border border-[#262A32] bg-[#0D0F12] text-[#E5E7EB]'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.role === 'assistant' && msg.hasSufficientEvidence === false && (
                    <p className="mt-2.5 pt-2 border-t border-[#262A32] font-mono text-xs text-[#FF8A4C]">
                      Notice: The uploaded documents did not contain complete evidence for all parts of this query.
                    </p>
                  )}

                  {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                    <p className="mt-2.5 pt-2 border-t border-[#262A32] font-mono text-xs text-[#B49BFF]">
                      Sources: {msg.citations.join(' · ')}
                    </p>
                  )}
                </div>
                <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                  {msg.role === 'user' ? 'You' : 'Analyst'} ·{' '}
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))
          )}

          {isSending && (
            <div className="flex items-center gap-2.5 text-xs text-[#A1A8B3]">
              <Loader2 className="h-4 w-4 text-[#C8FF00] animate-spin" aria-hidden="true" />
              <span>Searching uploaded documents and drafting grounded answer...</span>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {chatError && (
          <div
            role="alert"
            className="mx-5 mb-3 flex items-center gap-2 rounded border border-[#FF8A4C]/40 bg-[#FF8A4C]/10 px-3.5 py-2 text-xs text-[#FFD6BF]"
          >
            <AlertCircle className="h-4 w-4 text-[#FF8A4C] shrink-0" aria-hidden="true" />
            <span>{chatError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="border-t border-[#262A32] p-4 flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={documents.length === 0 || isSending}
            placeholder={
              documents.length > 0
                ? 'Ask a question grounded in your documents...'
                : 'Upload documents first to enable chat'
            }
            aria-label="Ask a question about your documents"
            className="flex-1 rounded-md border border-[#2E333D] bg-[#090A0B] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#C8FF00] focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={documents.length === 0 || isSending || !input.trim()}
            className="inline-flex items-center gap-2 rounded-md bg-[#C8FF00] px-4 py-2.5 text-xs font-semibold text-[#090A0B] cursor-pointer hover:bg-[#d8ff4d] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
