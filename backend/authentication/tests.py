from rest_framework.test import APITestCase
from rest_framework import status
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()

class AuthenticationTestCase(APITestCase):
    def setUp(self):
        self.user_data = {
            'username': 'testuser',
            'email': 'testuser@example.com',
            'password': 'testpassword123'
        }
        self.user = User.objects.create_user(**self.user_data)
        
        # Determine your authentication endpoints based on authentication/urls.py
        # Fallback to standard DRF simplejwt endpoint names if custom ones aren't defined
        self.login_url = '/api/signin/'
        self.refresh_url = '/api/token/refresh/'

    def test_successful_login(self):
        response = self.client.post(self.login_url, {
            'username': self.user_data['username'],
            'password': self.user_data['password']
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)

    def test_successful_login_with_email_and_case_insensitive_username(self):
        res_email = self.client.post(self.login_url, {
            'username': 'TESTUSER@example.com',
            'password': self.user_data['password'],
        })
        self.assertEqual(res_email.status_code, status.HTTP_200_OK)
        self.assertIn('access', res_email.data)

        res_ci_user = self.client.post(self.login_url, {
            'username': 'TestUser',
            'password': self.user_data['password'],
        })
        self.assertEqual(res_ci_user.status_code, status.HTTP_200_OK)
        self.assertIn('access', res_ci_user.data)

    def test_failed_login_invalid_credentials(self):
        response = self.client.post(self.login_url, {
            'username': self.user_data['username'],
            'password': 'wrongpassword'
        })
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn('access', response.data)

    def test_token_refresh(self):
        # Generate a refresh token for the user
        refresh = RefreshToken.for_user(self.user)
        
        response = self.client.post(self.refresh_url, {
            'refresh': str(refresh)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)


class PasswordResetFlowTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='resetuser',
            email='ResetUser@Example.com',
            password='OldPassword!2026',
            first_name='Neranjan',
        )

    def test_password_reset_sends_via_zoho_and_completes_confirm(self):
        from unittest.mock import patch
        from .models import PasswordResetToken

        with patch('integrations.zoho_mail.ZohoMailClient') as mock_zoho_cls:
            mock_zoho = mock_zoho_cls.return_value
            mock_zoho.is_configured = True

            # Case-insensitive email triggers token creation and Zoho Mail send
            res_req = self.client.post(
                '/api/auth/password/reset/request/',
                {'email': 'resetuser@example.com'},
                format='json',
            )
            self.assertEqual(res_req.status_code, status.HTTP_200_OK)
            self.assertTrue(res_req.data['success'])
            mock_zoho.send_email.assert_called_once()
            call_kwargs = mock_zoho.send_email.call_args.kwargs
            self.assertEqual(call_kwargs['to_address'], 'ResetUser@Example.com')
            self.assertIn('Logivis Automotive', call_kwargs['subject'])
            self.assertIn('logivis://reset-password', call_kwargs['html_content'])

        token_obj = PasswordResetToken.objects.filter(user=self.user, used=False).first()
        self.assertIsNotNone(token_obj)

        # Validate token endpoint
        res_val = self.client.post(
            '/api/auth/password/reset/validate/',
            {'email': 'resetuser@example.com', 'token': token_obj.token},
            format='json',
        )
        self.assertEqual(res_val.status_code, status.HTTP_200_OK)

        # Confirm password reset
        res_confirm = self.client.post(
            '/api/auth/password/reset/confirm/',
            {
                'email': 'resetuser@example.com',
                'token': token_obj.token,
                'password': 'NewStrongPassword!2026',
                'confirm_password': 'NewStrongPassword!2026',
            },
            format='json',
        )
        self.assertEqual(res_confirm.status_code, status.HTTP_200_OK)

        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('NewStrongPassword!2026'))
        token_obj.refresh_from_db()
        self.assertTrue(token_obj.used)

    def test_unknown_email_returns_generic_200_without_enumeration(self):
        res = self.client.post(
            '/api/auth/password/reset/request/',
            {'email': 'nobody@example.com'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data['success'])

