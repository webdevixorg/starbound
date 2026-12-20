'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import DOMPurify from 'dompurify';
import {
  Mail,
  Inbox,
  Send,
  FileText,
  Trash2,
  AlertOctagon,
  Folder,
  PenSquare,
  Search,
  RefreshCw,
  Reply,
  Paperclip,
  Download,
  MailOpen,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  KeyRound,
  Loader2,
  X,
} from 'lucide-react';
import {
  downloadMailAttachment,
  extractApiError,
  fetchMailFolders,
  fetchMailMessageDetail,
  fetchMailMessages,
  formatBytes,
  formatMailFullDate,
  formatMailListTime,
  MailFolder,
  MailFoldersResponse,
  MailMessageDetail,
  MailMessageSummary,
  performMailAction,
  plainTextToEmailHtml,
  sendAdminMail,
} from '@/services/apiMail';
import ComposeMailModal, {
  ComposeInitialValues,
} from '@/components/Admin/Mail/ComposeMailModal';

const PAGE_SIZE = 25;

function getFolderIcon(folder: MailFolder) {
  if (folder.is_inbox) return <Inbox className="w-4 h-4" />;
  if (folder.is_sent) return <Send className="w-4 h-4" />;
  if (folder.is_drafts) return <FileText className="w-4 h-4" />;
  if (folder.is_trash) return <Trash2 className="w-4 h-4" />;
  if (folder.is_spam) return <AlertOctagon className="w-4 h-4" />;
  return <Folder className="w-4 h-4" />;
}

export default function AdminMailPage() {
  const [mailbox, setMailbox] = useState<MailFoldersResponse | null>(null);
  const [loadingFolders, setLoadingFolders] = useState(true);

  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [messages, setMessages] = useState<MailMessageSummary[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [pageStart, setPageStart] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');

  const [selectedSummary, setSelectedSummary] = useState<MailMessageSummary | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<MailMessageDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const [quickReplyText, setQuickReplyText] = useState('');
  const [sendingQuickReply, setSendingQuickReply] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeInit, setComposeInit] = useState<ComposeInitialValues | null>(null);

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const notify = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeFolder = useMemo(
    () => mailbox?.folders.find((f) => f.folder_id === selectedFolderId) || null,
    [mailbox, selectedFolderId],
  );

  const loadFolders = useCallback(async (preserveSelection = false) => {
    try {
      setLoadingFolders(true);
      const data = await fetchMailFolders();
      setMailbox(data);
      if (data.configured && data.folders.length > 0 && !preserveSelection) {
        const defaultId = data.inbox_folder_id || data.folders[0].folder_id;
        setSelectedFolderId((prev) => prev || defaultId);
      }
    } catch (err) {
      notify(extractApiError(err, 'Failed to load Zoho Mail folders.'), 'error');
    } finally {
      setLoadingFolders(false);
    }
  }, [notify]);

  useEffect(() => {
    loadFolders(false);
  }, [loadFolders]);

  const loadMessages = useCallback(
    async (opts?: { folderId?: string; start?: number; search?: string; unread?: boolean }) => {
      const folderId = opts?.folderId ?? selectedFolderId;
      const start = opts?.start ?? pageStart;
      const search = opts?.search ?? activeSearch;
      const unread = opts?.unread ?? unreadOnly;

      if (!mailbox?.configured) return;
      if (!folderId && !search) return;

      try {
        setLoadingMessages(true);
        const res = await fetchMailMessages({
          folder_id: search ? undefined : folderId,
          start,
          limit: PAGE_SIZE,
          status: unread && !search ? 'unread' : '',
          search: search || undefined,
        });
        setMessages(res.messages || []);
        setHasMore(Boolean(res.has_more));
      } catch (err) {
        notify(extractApiError(err, 'Failed to load emails from Zoho Mail.'), 'error');
      } finally {
        setLoadingMessages(false);
      }
    },
    [mailbox?.configured, selectedFolderId, pageStart, activeSearch, unreadOnly, notify],
  );

  useEffect(() => {
    if (mailbox?.configured && (selectedFolderId || activeSearch)) {
      loadMessages();
    }
  }, [mailbox?.configured, selectedFolderId, pageStart, activeSearch, unreadOnly, loadMessages]);

  const handleSelectFolder = (folderId: string) => {
    setSelectedFolderId(folderId);
    setActiveSearch('');
    setSearchInput('');
    setPageStart(1);
    setUnreadOnly(false);
    setSelectedSummary(null);
    setSelectedDetail(null);
    setQuickReplyText('');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPageStart(1);
    setActiveSearch(searchInput.trim());
    setSelectedSummary(null);
    setSelectedDetail(null);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveSearch('');
    setPageStart(1);
  };

  const handleOpenMessage = async (msg: MailMessageSummary) => {
    setSelectedSummary(msg);
    setQuickReplyText('');
    const folderId = msg.folder_id || selectedFolderId;
    if (!folderId) return;

    try {
      setLoadingDetail(true);
      const detail = await fetchMailMessageDetail(folderId, msg.message_id, true);
      setSelectedDetail(detail);
      if (msg.is_unread) {
        setMessages((prev) =>
          prev.map((m) => (m.message_id === msg.message_id ? { ...m, is_unread: false } : m)),
        );
        setMailbox((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            folders: prev.folders.map((f) =>
              f.folder_id === folderId && f.unread_count > 0
                ? { ...f, unread_count: f.unread_count - 1 }
                : f,
            ),
          };
        });
      }
    } catch (err) {
      notify(extractApiError(err, 'Failed to load email content.'), 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleToggleRead = async () => {
    if (!selectedDetail) return;
    const markUnread = !selectedDetail.is_unread;
    try {
      setActionBusy(true);
      await performMailAction({
        action: markUnread ? 'mark_unread' : 'mark_read',
        message_id: selectedDetail.message_id,
        folder_id: selectedDetail.folder_id,
      });
      setSelectedDetail({ ...selectedDetail, is_unread: markUnread });
      setMessages((prev) =>
        prev.map((m) =>
          m.message_id === selectedDetail.message_id ? { ...m, is_unread: markUnread } : m,
        ),
      );
      notify(markUnread ? 'Marked as unread.' : 'Marked as read.');
    } catch (err) {
      notify(extractApiError(err, 'Could not update read status.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleTrashOrDelete = async () => {
    if (!selectedDetail) return;
    const inTrash = Boolean(activeFolder?.is_trash);
    if (inTrash && !window.confirm('Permanently delete this email from Trash?')) {
      return;
    }
    try {
      setActionBusy(true);
      await performMailAction({
        action: inTrash ? 'delete' : 'trash',
        message_id: selectedDetail.message_id,
        folder_id: selectedDetail.folder_id,
        dest_folder_id: inTrash ? undefined : mailbox?.trash_folder_id || undefined,
      });
      setMessages((prev) => prev.filter((m) => m.message_id !== selectedDetail.message_id));
      setSelectedSummary(null);
      setSelectedDetail(null);
      notify(inTrash ? 'Email deleted permanently.' : 'Moved email to Trash.');
      loadFolders(true);
    } catch (err) {
      notify(extractApiError(err, 'Failed to remove email.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const openComposeNew = () => {
    setComposeInit(null);
    setComposeOpen(true);
  };

  const openReplyModal = () => {
    if (!selectedDetail) return;
    const replyTarget = selectedDetail.reply_to_address || selectedDetail.from_address;
    const rawSubj = selectedDetail.subject || '';
    const replySubject = /^re:/i.test(rawSubj) ? rawSubj : `Re: ${rawSubj}`;
    setComposeInit({
      to: replyTarget,
      subject: replySubject,
      replyToMessageId: selectedDetail.message_id,
      modeTitle: 'Reply Email',
    });
    setComposeOpen(true);
  };

  const handleSendQuickReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail || !quickReplyText.trim()) return;
    const replyTarget = selectedDetail.reply_to_address || selectedDetail.from_address;
    const rawSubj = selectedDetail.subject || '';
    const replySubject = /^re:/i.test(rawSubj) ? rawSubj : `Re: ${rawSubj}`;

    try {
      setSendingQuickReply(true);
      await sendAdminMail({
        to_address: replyTarget,
        subject: replySubject,
        content: plainTextToEmailHtml(quickReplyText.trim()),
        mail_format: 'html',
        reply_to_message_id: selectedDetail.message_id,
      });
      setQuickReplyText('');
      notify(`Reply sent to ${replyTarget}.`);
    } catch (err) {
      notify(extractApiError(err, 'Failed to send reply.'), 'error');
    } finally {
      setSendingQuickReply(false);
    }
  };

  const handleDownloadAttachment = async (attachmentId: string, filename: string) => {
    if (!selectedDetail) return;
    try {
      await downloadMailAttachment(
        selectedDetail.folder_id,
        selectedDetail.message_id,
        attachmentId,
        filename,
      );
    } catch (err) {
      notify(extractApiError(err, `Failed to download ${filename}.`), 'error');
    }
  };

  const sanitizedHtml = useMemo(() => {
    if (!selectedDetail?.content) return '';
    const clean = DOMPurify.sanitize(selectedDetail.content, {
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
      ADD_ATTR: ['target', 'rel'],
    });
    return clean;
  }, [selectedDetail?.content]);

  return (
    <div className="min-h-screen bg-slate-50/50 pb-8">
      <div className="mx-auto space-y-4">
        {/* Header */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white/85 backdrop-blur-xl border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF003E] to-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                Logivis Mail
              </h1>
              <p className="text-xs text-gray-500">
                {mailbox?.configured ? (
                  <>
                    Connected Zoho mailbox:{' '}
                    <span className="font-mono font-semibold text-gray-700">
                      {mailbox.from_address}
                    </span>
                  </>
                ) : (
                  'Zoho Mail inbox, sent items, and compose directly inside Admin'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mailbox?.configured && (
              <>
                <button
                  type="button"
                  onClick={openComposeNew}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF003E] text-white text-xs font-semibold hover:bg-[#D90035] shadow-sm transition"
                >
                  <PenSquare className="w-3.5 h-3.5" />
                  Compose Mail
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadFolders(true);
                    loadMessages();
                  }}
                  disabled={loadingMessages || loadingFolders}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingMessages || loadingFolders ? 'animate-spin' : ''}`}
                  />
                  Refresh
                </button>
              </>
            )}
            <Link
              href="/admin/integrations?tab=zoho"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50"
            >
              <KeyRound className="w-3.5 h-3.5 text-gray-500" />
              Zoho Settings
            </Link>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div
            className={`px-4 py-3 rounded-xl text-xs sm:text-sm font-medium border flex items-center justify-between ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span>{toast.msg}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs underline ml-4 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Unconfigured State */}
        {!loadingFolders && mailbox && !mailbox.configured ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <Mail className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-base font-bold text-gray-900">Zoho Mail OAuth Not Connected</h2>
              <p className="text-xs text-gray-500">
                Save your Zoho Client ID, Client Secret, Refresh Token, and Account ID in
                Integrations &amp; Keys to unlock your live Inbox, Sent folder, and Compose Mail.
              </p>
            </div>
            <Link
              href="/admin/integrations?tab=zoho"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Configure Zoho Mail OAuth
            </Link>
          </div>
        ) : (
          /* 3-Pane Mailbox Workspace */
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[680px]">
            {/* Pane 1: Folders Sidebar */}
            <aside className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-gray-100 p-3 bg-slate-50/60 flex flex-col gap-2">
              <button
                type="button"
                onClick={openComposeNew}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#FF003E] text-white text-xs font-semibold hover:bg-[#D90035] shadow-sm transition"
              >
                <PenSquare className="w-4 h-4" />
                Compose
              </button>

              <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pt-1">
                {loadingFolders && !mailbox ? (
                  <div className="p-3 text-xs text-gray-400 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading folders...
                  </div>
                ) : (
                  (mailbox?.folders || []).map((folder) => {
                    const isActive = !activeSearch && folder.folder_id === selectedFolderId;
                    return (
                      <button
                        key={folder.folder_id}
                        type="button"
                        onClick={() => handleSelectFolder(folder.folder_id)}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-gray-900 text-white shadow-xs'
                            : 'text-gray-700 hover:bg-gray-200/60'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0 truncate">
                          {getFolderIcon(folder)}
                          <span className="truncate">{folder.name}</span>
                        </span>
                        {folder.unread_count > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                              isActive
                                ? 'bg-[#FF003E] text-white'
                                : 'bg-rose-100 text-[#C2002F]'
                            }`}
                          >
                            {folder.unread_count}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </nav>
            </aside>

            {/* Pane 2: Message List */}
            <section
              className={`lg:col-span-4 border-b lg:border-b-0 lg:border-r border-gray-100 flex flex-col min-h-0 ${
                selectedSummary ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {/* Search & Filter Header */}
              <div className="p-3 border-b border-gray-100 space-y-2.5 bg-white">
                <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search mail (press Enter)..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="w-full pl-8 pr-8 py-2 text-xs bg-slate-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:border-gray-400"
                  />
                  {(searchInput || activeSearch) && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="absolute right-2.5 text-gray-400 hover:text-gray-700"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </form>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-gray-700 truncate">
                    {activeSearch
                      ? `Search: "${activeSearch}"`
                      : activeFolder?.name || 'Messages'}
                  </span>
                  {!activeSearch && (
                    <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUnreadOnly(false);
                          setPageStart(1);
                        }}
                        className={`px-2 py-0.5 rounded-md font-semibold transition ${
                          !unreadOnly ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUnreadOnly(true);
                          setPageStart(1);
                        }}
                        className={`px-2 py-0.5 rounded-md font-semibold transition ${
                          unreadOnly ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                        }`}
                      >
                        Unread
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Message Rows */}
              <div className="flex-1 overflow-y-auto divide-y divide-gray-100 max-h-[600px]">
                {loadingMessages ? (
                  <div className="p-8 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[#FF003E]" />
                    <span>Loading emails...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="p-8 text-center text-xs text-gray-400">
                    {activeSearch
                      ? 'No emails matched your search.'
                      : unreadOnly
                        ? 'No unread emails in this folder.'
                        : 'This folder is empty.'}
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isSelected = selectedSummary?.message_id === msg.message_id;
                    const primaryParty = activeFolder?.is_sent
                      ? `To: ${msg.to_address || 'Unknown'}`
                      : msg.sender || msg.from_address || 'Unknown';
                    return (
                      <button
                        key={msg.message_id}
                        type="button"
                        onClick={() => handleOpenMessage(msg)}
                        className={`w-full text-left px-3.5 py-3 transition hover:bg-slate-50 ${
                          isSelected ? 'bg-rose-50/70 border-l-2 border-l-[#FF003E]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {msg.is_unread && (
                              <span
                                className="w-2 h-2 rounded-full bg-[#FF003E] shrink-0"
                                title="Unread"
                              />
                            )}
                            <span
                              className={`text-xs truncate ${
                                msg.is_unread
                                  ? 'font-bold text-gray-950'
                                  : 'font-medium text-gray-700'
                              }`}
                            >
                              {primaryParty}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-gray-400">
                            {msg.has_attachment && <Paperclip className="w-3 h-3 text-gray-400" />}
                            <span>{formatMailListTime(msg.received_time)}</span>
                          </div>
                        </div>
                        <div
                          className={`mt-0.5 text-xs truncate ${
                            msg.is_unread ? 'font-semibold text-gray-900' : 'text-gray-800'
                          }`}
                        >
                          {msg.subject || '(No subject)'}
                        </div>
                        {msg.summary && (
                          <div className="mt-0.5 text-[11px] text-gray-500 line-clamp-1">
                            {msg.summary}
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Pagination */}
              <div className="px-3 py-2.5 border-t border-gray-100 bg-slate-50/50 flex items-center justify-between text-xs text-gray-500">
                <span>
                  Showing {messages.length > 0 ? pageStart : 0}–
                  {messages.length > 0 ? pageStart + messages.length - 1 : 0}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={pageStart <= 1 || loadingMessages}
                    onClick={() => setPageStart((s) => Math.max(1, s - PAGE_SIZE))}
                    className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!hasMore || loadingMessages}
                    onClick={() => setPageStart((s) => s + PAGE_SIZE)}
                    className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </section>

            {/* Pane 3: Reading Pane */}
            <section
              className={`lg:col-span-6 flex flex-col min-h-0 bg-white ${
                selectedSummary ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {!selectedSummary ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-gray-400 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-gray-100 flex items-center justify-center">
                    <MailOpen className="w-5 h-5 text-gray-400" />
                  </div>
                  <p className="text-sm font-semibold text-gray-600">Select an email to read</p>
                  <p className="text-xs text-gray-400 max-w-xs">
                    Pick a message from Inbox or Sent, or click Compose to send a new email from{' '}
                    <span className="font-mono">{mailbox?.from_address || 'your mailbox'}</span>.
                  </p>
                </div>
              ) : loadingDetail ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-xs text-gray-400 gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#FF003E]" />
                  <span>Loading email content...</span>
                </div>
              ) : selectedDetail ? (
                <div className="flex flex-col flex-1 min-h-0">
                  {/* Action Toolbar */}
                  <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/40">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSummary(null);
                        setSelectedDetail(null);
                      }}
                      className="lg:hidden inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-gray-900"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Back
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        onClick={openReplyModal}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800"
                      >
                        <Reply className="w-3.5 h-3.5" /> Reply
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleToggleRead}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                      >
                        <MailOpen className="w-3.5 h-3.5" />
                        {selectedDetail.is_unread ? 'Mark Read' : 'Mark Unread'}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleTrashOrDelete}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-white text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {activeFolder?.is_trash ? 'Delete' : 'Trash'}
                      </button>
                    </div>
                  </div>

                  {/* Message Header & Body */}
                  <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[520px]">
                    <div className="space-y-2 border-b border-gray-100 pb-4">
                      <h2 className="text-lg font-bold text-gray-900 break-words">
                        {selectedDetail.subject || '(No subject)'}
                      </h2>
                      <div className="flex flex-wrap items-start justify-between gap-2 text-xs text-gray-600">
                        <div className="space-y-0.5 min-w-0">
                          <div>
                            <span className="font-semibold text-gray-900">
                              {selectedDetail.sender || selectedDetail.from_address}
                            </span>
                            {selectedDetail.from_address &&
                              selectedDetail.sender !== selectedDetail.from_address && (
                                <span className="ml-1.5 font-mono text-[11px] text-gray-500">
                                  &lt;{selectedDetail.from_address}&gt;
                                </span>
                              )}
                          </div>
                          {selectedDetail.to_address && (
                            <div className="text-[11px] text-gray-500 break-all">
                              <span className="font-semibold">To:</span> {selectedDetail.to_address}
                            </div>
                          )}
                          {selectedDetail.cc_address && (
                            <div className="text-[11px] text-gray-500 break-all">
                              <span className="font-semibold">Cc:</span> {selectedDetail.cc_address}
                            </div>
                          )}
                        </div>
                        <span className="text-[11px] text-gray-400 shrink-0">
                          {formatMailFullDate(selectedDetail.received_time)}
                        </span>
                      </div>

                      {selectedDetail.attachments.length > 0 && (
                        <div className="pt-2 flex flex-wrap gap-2">
                          {selectedDetail.attachments.map((att) => (
                            <button
                              key={att.attachment_id}
                              type="button"
                              onClick={() =>
                                handleDownloadAttachment(att.attachment_id, att.name)
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-gray-200 text-xs font-medium text-gray-700 hover:bg-slate-100"
                            >
                              <Paperclip className="w-3.5 h-3.5 text-gray-500" />
                              <span className="max-w-[180px] truncate">{att.name}</span>
                              {att.size > 0 && (
                                <span className="text-[10px] text-gray-400">
                                  ({formatBytes(att.size)})
                                </span>
                              )}
                              <Download className="w-3 h-3 text-[#FF003E]" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Email HTML Content */}
                    <div
                      className="prose prose-sm max-w-none text-gray-800 break-words [&_a]:text-[#C2002F] [&_a]:underline [&_img]:max-w-full [&_table]:max-w-full"
                      dangerouslySetInnerHTML={{
                        __html:
                          sanitizedHtml ||
                          '<p class="text-gray-400 italic">(Empty message body)</p>',
                      }}
                    />
                  </div>

                  {/* Quick Inline Reply */}
                  <form
                    onSubmit={handleSendQuickReply}
                    className="p-3.5 border-t border-gray-100 bg-slate-50/60 space-y-2"
                  >
                    <textarea
                      rows={2}
                      placeholder={`Quick reply to ${selectedDetail.reply_to_address || selectedDetail.from_address}...`}
                      value={quickReplyText}
                      onChange={(e) => setQuickReplyText(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-[#FF003E]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="submit"
                        disabled={sendingQuickReply || !quickReplyText.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#FF003E] text-white text-xs font-semibold hover:bg-[#D90035] disabled:opacity-50"
                      >
                        {sendingQuickReply ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        {sendingQuickReply ? 'Sending...' : 'Send Reply'}
                      </button>
                    </div>
                  </form>
                </div>
              ) : null}
            </section>
          </div>
        )}
      </div>

      {/* Compose / Reply Modal */}
      <ComposeMailModal
        open={composeOpen}
        fromAddress={mailbox?.from_address || 'info@logivis.com'}
        initialValues={composeInit}
        onClose={() => setComposeOpen(false)}
        onSent={({ to, subject }) => {
          notify(`Email "${subject || '(No subject)'}" sent to ${to}!`);
          if (activeFolder?.is_sent) {
            loadMessages();
          } else {
            loadFolders(true);
          }
        }}
        onError={(msg) => notify(msg, 'error')}
      />
    </div>
  );
}
