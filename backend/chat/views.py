import json
import os
import re

from django.http import Http404
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from system.settings import BASE_DIR
from .serializers import ConversationDetailSerializer, ConversationSerializer, MessageSerializer

CONVERSATION_DIR = os.path.join(BASE_DIR, 'chat', 'storage', 'conversations')
SAFE_CONVERSATION_ID_RE = re.compile(r'^[A-Za-z0-9_-]{1,80}$')


def _is_staff_or_admin(user) -> bool:
    return bool(user and user.is_authenticated and (user.is_staff or user.is_superuser or hasattr(user, 'staff_profile')))


def _safe_conversation_path(conversation_id) -> str:
    raw_id = str(conversation_id or '').strip()
    if not SAFE_CONVERSATION_ID_RE.match(raw_id):
        raise ValidationError({'conversation_id': 'Invalid conversation identifier.'})

    base_real = os.path.realpath(CONVERSATION_DIR)
    target_real = os.path.realpath(os.path.join(base_real, f'{raw_id}.json'))
    if not target_real.startswith(base_real + os.sep):
        raise ValidationError({'conversation_id': 'Invalid conversation path.'})
    return target_real


def _can_access_conversation(user, conversation_data: dict) -> bool:
    if _is_staff_or_admin(user):
        return True
    participants = conversation_data.get('participants') or []
    user_identifiers = {
        str(user.id),
        (user.username or '').lower(),
        (user.email or '').lower(),
    } - {''}
    for participant in participants:
        if isinstance(participant, dict):
            vals = {
                str(participant.get('id', '')),
                str(participant.get('username', '')).lower(),
                str(participant.get('email', '')).lower(),
            }
            if vals & user_identifiers:
                return True
        elif str(participant).lower() in user_identifiers:
            return True
    return False


class ConversationListView(generics.ListAPIView):
    serializer_class = ConversationSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        if not os.path.isdir(CONVERSATION_DIR):
            return []

        conversations = []
        for filename in sorted(os.listdir(CONVERSATION_DIR)):
            if filename.endswith('.json'):
                filepath = os.path.join(CONVERSATION_DIR, filename)
                try:
                    with open(filepath, 'r', encoding='utf-8') as file:
                        conversation_data = json.load(file)
                except (OSError, ValueError):
                    continue
                if not isinstance(conversation_data, dict):
                    continue
                if not _can_access_conversation(self.request.user, conversation_data):
                    continue
                conversations.append({
                    'id': conversation_data.get('id', ''),
                    'title': conversation_data.get('title', ''),
                    'participants': conversation_data.get('participants', []),
                })
        return conversations


class ConversationDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = ConversationDetailSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        filename = _safe_conversation_path(self.kwargs.get('pk'))
        if not os.path.isfile(filename):
            raise Http404('Conversation does not exist')

        with open(filename, 'r', encoding='utf-8') as file:
            conversation_data = json.load(file)

        if not isinstance(conversation_data, dict) or not _can_access_conversation(self.request.user, conversation_data):
            raise PermissionDenied('You do not have access to this conversation.')
        return conversation_data

    def put(self, request, *args, **kwargs):
        filename = _safe_conversation_path(self.kwargs.get('pk'))
        try:
            with open(filename, 'r', encoding='utf-8') as file:
                conversation_data = json.load(file)
        except FileNotFoundError:
            raise Http404('Conversation does not exist')

        if not isinstance(conversation_data, dict) or not _can_access_conversation(request.user, conversation_data):
            raise PermissionDenied('You do not have access to this conversation.')

        new_message_data = dict(request.data) if request.data else {}
        if not new_message_data:
            return Response({'message': 'No message data provided.'}, status=status.HTTP_400_BAD_REQUEST)

        # Always bind sender to the authenticated user (never trust client-spoofed sender)
        new_message_data['sender'] = request.user.username

        serializer = MessageSerializer(data=new_message_data)
        if serializer.is_valid():
            message = {
                'id': serializer.validated_data.get('id') or new_message_data.get('id'),
                'sender': request.user.username,
                'content': serializer.validated_data.get('content'),
                'timestamp': str(serializer.validated_data.get('timestamp') or new_message_data.get('timestamp') or ''),
            }
            conversation_data.setdefault('messages', []).append(message)
            os.makedirs(CONVERSATION_DIR, exist_ok=True)
            with open(filename, 'w', encoding='utf-8') as file:
                json.dump(conversation_data, file, indent=4)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def get(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.serializer_class(instance=instance)
        return Response(serializer.data)


class MessageListView(generics.ListAPIView):
    serializer_class = MessageSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        filename = _safe_conversation_path(self.kwargs.get('conversation_id'))
        if not os.path.isfile(filename):
            raise Http404('Conversation does not exist')

        with open(filename, 'r', encoding='utf-8') as file:
            conversation_data = json.load(file)

        if not isinstance(conversation_data, dict) or not _can_access_conversation(self.request.user, conversation_data):
            raise PermissionDenied('You do not have access to this conversation.')
        return conversation_data.get('messages', [])
