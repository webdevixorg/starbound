'use client';

import React, { useEffect, useState } from 'react';
import { X, Send, Code2, FileText, Loader2 } from 'lucide-react';
import {
  extractApiError,
  plainTextToEmailHtml,
  sendAdminMail,
} from '@/services/apiMail';

export interface ComposeInitialValues {
  to?: string;
  cc?: string;
  subject?: string;
  body?: string;
  replyToMessageId?: string;
  modeTitle?: string;
}

interface Props {
  open: boolean;
  fromAddress: string;
  initialValues?: ComposeInitialValues | null;
  onClose: () => void;
  onSent: (info: { to: string; subject: string }) => void;
  onError: (msg: string) => void;
}

export default function ComposeMailModal({
  open,
  fromAddress,
  initialValues,
  onClose,
  onSent,
  onError,
}: Props) {
  const [toAddress, setToAddress] = useState('');
  const [ccAddress, setCcAddress] = useState('');
  const [bccAddress, setBccAddress] = useState('');
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isHtmlMode, setIsHtmlMode] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setToAddress(initialValues?.to || '');
    setCcAddress(initialValues?.cc || '');
    setBccAddress('');
    setShowCcBcc(Boolean(initialValues?.cc));
    setSubject(initialValues?.subject || '');
    setBody(initialValues?.body || '');
    setIsHtmlMode(false);
  }, [open, initialValues]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toAddress.trim()) {
      onError('Please enter a recipient email address.');
      return;
    }
    if (!subject.trim() && !initialValues?.replyToMessageId) {
      onError('Please enter a subject.');
      return;
    }
    if (!body.trim()) {
      onError('Please enter a message.');
      return;
    }

    try {
      setSending(true);
      const formattedContent = isHtmlMode ? body : plainTextToEmailHtml(body);
      await sendAdminMail({
        to_address: toAddress.trim(),
        cc_address: ccAddress.trim() || undefined,
        bcc_address: bccAddress.trim() || undefined,
        subject: subject.trim(),
        content: formattedContent,
        mail_format: 'html',
        reply_to_message_id: initialValues?.replyToMessageId || undefined,
      });
      onSent({ to: toAddress.trim(), subject: subject.trim() });
      onClose();
    } catch (err) {
      onError(extractApiError(err, 'Failed to send email via Zoho Mail.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Compose Email"
    >
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold tracking-tight">
              {initialValues?.modeTitle || (initialValues?.replyToMessageId ? 'Reply Email' : 'New Message')}
            </h2>
            <p className="text-[11px] text-slate-300 font-mono">
              From: {fromAddress || 'info@logivis.com'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
            aria-label="Close compose window"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
              <label htmlFor="mail-to" className="text-xs font-semibold text-gray-500 w-12 shrink-0">
                To
              </label>
              <input
                id="mail-to"
                type="text"
                required
                placeholder="recipient@example.com (comma-separated for multiple)"
                value={toAddress}
                onChange={(e) => setToAddress(e.target.value)}
                className="flex-1 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
              />
              {!showCcBcc && (
                <button
                  type="button"
                  onClick={() => setShowCcBcc(true)}
                  className="text-xs font-semibold text-gray-500 hover:text-gray-900 px-2 py-1 rounded-md hover:bg-gray-100"
                >
                  Cc / Bcc
                </button>
              )}
            </div>

            {showCcBcc && (
              <>
                <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
                  <label htmlFor="mail-cc" className="text-xs font-semibold text-gray-500 w-12 shrink-0">
                    Cc
                  </label>
                  <input
                    id="mail-cc"
                    type="text"
                    placeholder="cc@example.com"
                    value={ccAddress}
                    onChange={(e) => setCcAddress(e.target.value)}
                    className="flex-1 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
                  <label htmlFor="mail-bcc" className="text-xs font-semibold text-gray-500 w-12 shrink-0">
                    Bcc
                  </label>
                  <input
                    id="mail-bcc"
                    type="text"
                    placeholder="bcc@example.com"
                    value={bccAddress}
                    onChange={(e) => setBccAddress(e.target.value)}
                    className="flex-1 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
              <label htmlFor="mail-subject" className="text-xs font-semibold text-gray-500 w-12 shrink-0">
                Subject
              </label>
              <input
                id="mail-subject"
                type="text"
                required={!initialValues?.replyToMessageId}
                placeholder="Email subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="flex-1 text-sm font-medium text-gray-900 placeholder:text-gray-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-gray-500">
                {isHtmlMode ? 'Raw HTML email body' : 'Plain text (auto-formatted cleanly as HTML)'}
              </span>
              <button
                type="button"
                onClick={() => setIsHtmlMode((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
              >
                {isHtmlMode ? (
                  <>
                    <FileText className="w-3 h-3" /> Switch to Text
                  </>
                ) : (
                  <>
                    <Code2 className="w-3 h-3" /> HTML Mode
                  </>
                )}
              </button>
            </div>

            <textarea
              rows={11}
              required
              placeholder={
                isHtmlMode
                  ? '<p>Write your HTML email here...</p>'
                  : 'Write your message...'
              }
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !sending) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              className={`w-full rounded-xl border border-gray-200 p-3.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#FF003E] resize-y ${
                isHtmlMode ? 'font-mono text-xs' : ''
              }`}
            />
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-3">
            <span className="text-[11px] text-gray-400 hidden sm:inline">
              Tip: Press Ctrl+Enter to send · Sent emails appear in Zoho Sent folder
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={sending}
                className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#FF003E] text-white text-xs font-semibold hover:bg-[#D90035] shadow-sm disabled:opacity-50"
              >
                {sending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending...
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" /> Send Mail
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
