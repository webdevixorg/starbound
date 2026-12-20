import logging
import mimetypes
import re

from django.http import HttpResponse
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from ai_engine.permissions import IsAdminOrStaff
from integrations.zoho_mail import ZohoMailClient

logger = logging.getLogger(__name__)


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._ -]+", "_", (name or "attachment").strip())
    return cleaned[:120] or "attachment"


class AdminMailFoldersAPIView(APIView):
    """Return Zoho Mail connection metadata and sorted mailbox folders (Inbox, Sent, etc.)."""

    permission_classes = [IsAdminOrStaff]

    def get(self, request):
        client = ZohoMailClient()
        if not client.is_configured:
            return Response(
                {
                    "configured": False,
                    "from_address": client.from_address,
                    "account_id": client.account_id,
                    "region": client.region,
                    "folders": [],
                    "inbox_folder_id": "",
                    "sent_folder_id": "",
                    "drafts_folder_id": "",
                    "trash_folder_id": "",
                    "spam_folder_id": "",
                },
                status=status.HTTP_200_OK,
            )

        try:
            folders = client.list_folders()
        except Exception as exc:
            logger.warning("Failed to list Zoho Mail folders: %s", exc)
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        def _find_folder_id(flag_key: str) -> str:
            for f in folders:
                if f.get(flag_key):
                    return f["folder_id"]
            return ""

        return Response(
            {
                "configured": True,
                "from_address": client.from_address,
                "account_id": client.account_id,
                "region": client.region,
                "folders": folders,
                "inbox_folder_id": _find_folder_id("is_inbox"),
                "sent_folder_id": _find_folder_id("is_sent"),
                "drafts_folder_id": _find_folder_id("is_drafts"),
                "trash_folder_id": _find_folder_id("is_trash"),
                "spam_folder_id": _find_folder_id("is_spam"),
            },
            status=status.HTTP_200_OK,
        )


class AdminMailMessagesAPIView(APIView):
    """List emails in a Zoho folder or search across the connected mailbox."""

    permission_classes = [IsAdminOrStaff]

    def get(self, request):
        client = ZohoMailClient()
        if not client.is_configured:
            return Response(
                {"detail": "Zoho Mail OAuth is not configured."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        folder_id = (request.query_params.get("folder_id") or "").strip()
        search = (request.query_params.get("search") or "").strip()
        status_filter = (request.query_params.get("status") or "").strip().lower()

        try:
            start = max(1, int(request.query_params.get("start") or 1))
        except ValueError:
            start = 1
        try:
            limit = max(1, min(50, int(request.query_params.get("limit") or 25)))
        except ValueError:
            limit = 25

        try:
            messages = client.list_messages(
                folder_id=folder_id,
                start=start,
                limit=limit,
                status_filter=status_filter,
                search=search,
            )
        except Exception as exc:
            logger.warning("Failed to list Zoho Mail messages: %s", exc)
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response(
            {
                "folder_id": folder_id,
                "search": search,
                "start": start,
                "limit": limit,
                "has_more": len(messages) >= limit,
                "messages": messages,
            },
            status=status.HTTP_200_OK,
        )


class AdminMailMessageDetailAPIView(APIView):
    """Fetch full headers, HTML body, and attachment metadata for one Zoho email."""

    permission_classes = [IsAdminOrStaff]

    def get(self, request, folder_id: str, message_id: str):
        client = ZohoMailClient()
        if not client.is_configured:
            return Response(
                {"detail": "Zoho Mail OAuth is not configured."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            message = client.get_full_message(folder_id=folder_id, message_id=message_id)
        except Exception as exc:
            logger.warning("Failed to read Zoho Mail message %s: %s", message_id, exc)
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        mark_read = (request.query_params.get("mark_read") or "true").strip().lower() != "false"
        if mark_read and message.get("is_unread"):
            try:
                client.update_messages(message_ids=[message_id], mode="markAsRead")
                message["is_unread"] = False
            except Exception as exc:
                logger.debug("Best-effort markAsRead failed for %s: %s", message_id, exc)

        return Response(message, status=status.HTTP_200_OK)


class AdminMailAttachmentDownloadAPIView(APIView):
    """Download an attachment from a Zoho Mail message."""

    permission_classes = [IsAdminOrStaff]

    def get(self, request, folder_id: str, message_id: str, attachment_id: str):
        client = ZohoMailClient()
        if not client.is_configured:
            return Response(
                {"detail": "Zoho Mail OAuth is not configured."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        filename = _safe_filename(request.query_params.get("filename") or f"attachment-{attachment_id}")
        try:
            raw_bytes = client.download_attachment(
                folder_id=folder_id,
                message_id=message_id,
                attachment_id=attachment_id,
            )
        except Exception as exc:
            logger.warning("Failed to download Zoho attachment %s: %s", attachment_id, exc)
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        content_type, _ = mimetypes.guess_type(filename)
        response = HttpResponse(raw_bytes, content_type=content_type or "application/octet-stream")
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response


class AdminMailSendAPIView(APIView):
    """Compose a new email or reply directly from the connected Zoho mailbox."""

    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        to_address = str(data.get("to_address") or "").strip()
        cc_address = str(data.get("cc_address") or "").strip() or None
        bcc_address = str(data.get("bcc_address") or "").strip() or None
        subject = str(data.get("subject") or "").strip()
        content = str(data.get("content") or data.get("html_content") or "").strip()
        mail_format = str(data.get("mail_format") or "html").strip().lower()
        reply_to_message_id = str(data.get("reply_to_message_id") or "").strip() or None

        if not to_address:
            return Response({"detail": "Recipient email (to_address) is required."}, status=status.HTTP_400_BAD_REQUEST)
        if not subject and not reply_to_message_id:
            return Response({"detail": "Subject is required."}, status=status.HTTP_400_BAD_REQUEST)
        if not content:
            return Response({"detail": "Message content is required."}, status=status.HTTP_400_BAD_REQUEST)

        client = ZohoMailClient()
        if not client.is_configured:
            return Response(
                {"detail": "Zoho Mail OAuth is not configured. Connect it in Integrations & Keys first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            result = client.send_email(
                to_address=to_address,
                cc_address=cc_address,
                bcc_address=bcc_address,
                subject=subject or "(No subject)",
                html_content=content,
                mail_format=mail_format,
                reply_to_message_id=reply_to_message_id,
                allow_dry_run=False,
            )
        except Exception as exc:
            logger.warning("Failed to send Zoho email: %s", exc)
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response(
            {
                "sent": True,
                "message_id": result.get("messageId", ""),
                "from_address": result.get("fromAddress", client.from_address),
                "to_address": to_address,
                "subject": subject,
            },
            status=status.HTTP_200_OK,
        )


class AdminMailMessageActionAPIView(APIView):
    """Perform mailbox actions: mark_read, mark_unread, move, trash, or delete."""

    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        action = str(data.get("action") or "").strip().lower()
        folder_id = str(data.get("folder_id") or "").strip()
        dest_folder_id = str(data.get("dest_folder_id") or "").strip()

        raw_ids = data.get("message_ids")
        if isinstance(raw_ids, list):
            message_ids = [str(m).strip() for m in raw_ids if str(m).strip()]
        else:
            single_id = str(data.get("message_id") or "").strip()
            message_ids = [single_id] if single_id else []

        if not message_ids:
            return Response({"detail": "message_id or message_ids is required."}, status=status.HTTP_400_BAD_REQUEST)

        client = ZohoMailClient()
        if not client.is_configured:
            return Response(
                {"detail": "Zoho Mail OAuth is not configured."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            if action == "mark_read":
                client.update_messages(message_ids=message_ids, mode="markAsRead")
            elif action == "mark_unread":
                client.update_messages(message_ids=message_ids, mode="markAsUnread")
            elif action in ("move", "trash"):
                target_folder = dest_folder_id
                if action == "trash" and not target_folder:
                    for folder in client.list_folders():
                        if folder.get("is_trash"):
                            target_folder = folder["folder_id"]
                            break
                if target_folder:
                    client.update_messages(
                        message_ids=message_ids,
                        mode="moveMessage",
                        dest_folder_id=target_folder,
                    )
                elif folder_id:
                    for mid in message_ids:
                        client.delete_message(folder_id=folder_id, message_id=mid)
                else:
                    return Response(
                        {"detail": "dest_folder_id or folder_id is required to move/trash."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            elif action == "delete":
                if not folder_id:
                    return Response({"detail": "folder_id is required to delete."}, status=status.HTTP_400_BAD_REQUEST)
                for mid in message_ids:
                    client.delete_message(folder_id=folder_id, message_id=mid)
            else:
                return Response(
                    {"detail": f"Unsupported action '{action}'. Use mark_read, mark_unread, move, trash, or delete."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        except Exception as exc:
            logger.warning("Zoho mail action '%s' failed: %s", action, exc)
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response({"ok": True, "action": action, "count": len(message_ids)}, status=status.HTTP_200_OK)
