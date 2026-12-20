import axiosInstance from './AxiosInstance';
import { extractApiError } from './apiUtils';

export { extractApiError };

export interface MailFolder {
  folder_id: string;
  name: string;
  folder_type: string;
  path: string;
  unread_count: number;
  message_count: number;
  is_inbox: boolean;
  is_sent: boolean;
  is_drafts: boolean;
  is_trash: boolean;
  is_spam: boolean;
}

export interface MailFoldersResponse {
  configured: boolean;
  from_address: string;
  account_id: string;
  region: string;
  folders: MailFolder[];
  inbox_folder_id: string;
  sent_folder_id: string;
  drafts_folder_id: string;
  trash_folder_id: string;
  spam_folder_id: string;
}

export interface MailMessageSummary {
  message_id: string;
  folder_id: string;
  thread_id: string;
  subject: string;
  from_address: string;
  sender: string;
  to_address: string;
  cc_address: string;
  summary: string;
  received_time: string;
  is_unread: boolean;
  has_attachment: boolean;
  size: number;
}

export interface MailAttachment {
  attachment_id: string;
  name: string;
  size: number;
}

export interface MailMessageDetail extends MailMessageSummary {
  bcc_address: string;
  reply_to_address: string;
  content: string;
  attachments: MailAttachment[];
}

export interface MailMessagesResponse {
  folder_id: string;
  search: string;
  start: number;
  limit: number;
  has_more: boolean;
  messages: MailMessageSummary[];
}

export interface SendMailPayload {
  to_address: string;
  cc_address?: string;
  bcc_address?: string;
  subject: string;
  content: string;
  mail_format?: 'html' | 'plaintext';
  reply_to_message_id?: string;
}

export interface SendMailResponse {
  sent: boolean;
  message_id: string;
  from_address: string;
  to_address: string;
  subject: string;
}

export type MailActionType = 'mark_read' | 'mark_unread' | 'trash' | 'delete' | 'move';

export function parseMailDate(raw?: string): Date | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (/^\d{10,13}$/.test(trimmed)) {
    const num = Number(trimmed);
    const ms = trimmed.length === 10 ? num * 1000 : num;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatMailListTime(raw?: string): string {
  const d = parseMailDate(raw);
  if (!d) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  return d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatMailFullDate(raw?: string): string {
  const d = parseMailDate(raw);
  if (!d) return '';
  return d.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function plainTextToEmailHtml(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const paragraphs = escaped
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 12px 0;line-height:1.55;">${block.replace(/\n/g, '<br/>')}</p>`)
    .join('');
  return `<div style="font-family:Inter,Arial,sans-serif;font-size:14px;color:#0F172A;">${paragraphs}</div>`;
}

export async function fetchMailFolders(): Promise<MailFoldersResponse> {
  const { data } = await axiosInstance.get<MailFoldersResponse>('/admin/mail/folders/');
  return data;
}

export async function fetchMailMessages(params: {
  folder_id?: string;
  start?: number;
  limit?: number;
  status?: '' | 'unread' | 'read';
  search?: string;
}): Promise<MailMessagesResponse> {
  const { data } = await axiosInstance.get<MailMessagesResponse>('/admin/mail/messages/', {
    params,
  });
  return data;
}

export async function fetchMailMessageDetail(
  folderId: string,
  messageId: string,
  markRead = true,
): Promise<MailMessageDetail> {
  const { data } = await axiosInstance.get<MailMessageDetail>(
    `/admin/mail/messages/${encodeURIComponent(folderId)}/${encodeURIComponent(messageId)}/`,
    { params: { mark_read: markRead ? 'true' : 'false' } },
  );
  return data;
}

export async function sendAdminMail(payload: SendMailPayload): Promise<SendMailResponse> {
  const { data } = await axiosInstance.post<SendMailResponse>('/admin/mail/send/', payload);
  return data;
}

export async function performMailAction(payload: {
  action: MailActionType;
  message_id?: string;
  message_ids?: string[];
  folder_id?: string;
  dest_folder_id?: string;
}): Promise<{ ok: boolean; action: string; count: number }> {
  const { data } = await axiosInstance.post('/admin/mail/messages/action/', payload);
  return data;
}

export async function downloadMailAttachment(
  folderId: string,
  messageId: string,
  attachmentId: string,
  filename: string,
): Promise<void> {
  const response = await axiosInstance.get(
    `/admin/mail/messages/${encodeURIComponent(folderId)}/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}/`,
    {
      params: { filename },
      responseType: 'blob',
    },
  );
  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename || 'attachment');
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
