from unittest.mock import patch

from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient


class ConversationListViewTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="chat_tester", password="Password123!")
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_returns_empty_list_when_storage_dir_missing(self):
        with patch("chat.views.CONVERSATION_DIR", "/tmp/nonexistent-starbound-chat-dir"):
            response = self.client.get("/api/chat/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])
