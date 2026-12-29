from django.contrib.auth.models import User, Group
from rest_framework import generics, status
from rest_framework.response import Response
from django.contrib.auth import authenticate
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import (
    SignUpSerializer, 
    SignInSerializer, 
    UserSerializer,     
    PasswordResetRequestSerializer, 
    PasswordResetConfirmSerializer,
    PasswordResetValidateSerializer
)

from rest_framework_simplejwt.tokens import RefreshToken
from .tokens import CustomTokenObtainPairSerializer
from .models import PasswordResetToken
from .throttles import LoginRateThrottle, PasswordResetRateThrottle


from rest_framework.decorators import api_view, permission_classes
from django.core.mail import send_mail
from django.conf import settings
from django.template.loader import render_to_string
from django.utils.html import strip_tags
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt


def _resolve_user_role(user):
    """Mirror the role resolution used when issuing JWTs."""
    if user.is_superuser:
        return 'admin', None
    if hasattr(user, 'supplier_profile'):
        return 'supplier', None
    if hasattr(user, 'service_center_profile'):
        return 'service_center', None
    if hasattr(user, 'staff_profile') or user.is_staff:
        staff_profile = getattr(user, 'staff_profile', None)
        return 'staff', getattr(staff_profile, 'staff_type', None)
    group = next(iter(user.groups.all()), None)
    return (group.name if group else 'Customer'), None


@api_view(['GET'])
@permission_classes([AllowAny])
def debug_list_users(request):
    """DEV ONLY: list active DB users for quick sign-in.

    Deliberately avoids password hash checks (PBKDF2 is ~1s per check), which
    made this endpoint time out with a few hundred seeded users.
    """
    if not settings.DEBUG:
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    users = (
        User.objects.filter(is_active=True)
        .select_related('supplier_profile', 'service_center_profile', 'staff_profile')
        .prefetch_related('groups')
        .order_by('username')
    )
    data = []
    for u in users:
        role, staff_type = _resolve_user_role(u)
        data.append({
            'username': u.username,
            'name': u.get_full_name(),
            'role': role,
            'staff_type': staff_type,
        })
    return Response(data)


@api_view(['POST'])
@permission_classes([AllowAny])
def debug_login(request):
    """DEV ONLY: issue JWTs for an active user by username (no password)."""
    if not settings.DEBUG:
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    username = str(request.data.get('username', '')).strip()
    user = User.objects.filter(username=username, is_active=True).first()
    if user is None:
        return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

    refresh = CustomTokenObtainPairSerializer.get_token(user)
    return Response({
        'refresh': str(refresh),
        'access': str(refresh.access_token),
        'user': UserSerializer(user).data,
    })



# Handles user registration
class SignUpView(generics.CreateAPIView):
    queryset = User.objects.all()  # Base queryset (not directly used but required)
    serializer_class = SignUpSerializer  # Serializer to validate and create user
    permission_classes = [AllowAny]  # Allow public access to sign up

    def perform_create(self, serializer):
        user = serializer.save()  # Save user from validated data
        # Automatically assign new users to the "Customer" group
        customer_group, created = Group.objects.get_or_create(name="Customer")
        user.groups.add(customer_group)


def _authenticate_identifier(request, identifier: str, password: str):
    """
    Authenticate by exact username first, then fall back to case-insensitive username
    and case-insensitive email lookup so users can sign in with either username or email.
    """
    cleaned = (identifier or '').strip()
    if not cleaned or not password:
        return None

    user = authenticate(request=request, username=cleaned, password=password)
    if user is not None:
        return user

    # Case-insensitive username fallback
    ci_user = User.objects.filter(username__iexact=cleaned, is_active=True).first()
    if ci_user is not None and ci_user.username != cleaned:
        user = authenticate(request=request, username=ci_user.username, password=password)
        if user is not None:
            return user

    # Case-insensitive email fallback (handles accounts sharing an email safely)
    if '@' in cleaned:
        for candidate in User.objects.filter(email__iexact=cleaned, is_active=True).order_by('-date_joined'):
            user = authenticate(request=request, username=candidate.username, password=password)
            if user is not None:
                return user

    return None


# Handles user login and returns JWT tokens
class SignInView(generics.GenericAPIView):
    serializer_class = SignInSerializer  # Serializer for username/password input
    permission_classes = [AllowAny]  # Allow public access to sign in
    throttle_classes = [LoginRateThrottle]

    def post(self, request, *args, **kwargs):
        # Validate input data
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Authenticate using username or email address
        user = _authenticate_identifier(
            request=request,
            identifier=serializer.validated_data['username'],
            password=serializer.validated_data['password'],
        )

        # If authentication is successful, return JWT tokens and user data
        if user is not None:
            # Use our CustomTokenObtainPairSerializer so that 'role' gets embedded!
            refresh = CustomTokenObtainPairSerializer.get_token(user)
            access_token = getattr(refresh, 'access_token', refresh)
            return Response({
                'refresh': str(refresh),  # Long-lived token
                'access': str(access_token),  # Short-lived token
                'user': UserSerializer(user).data,  # Serialized user data
            })

        # If credentials are invalid
        return Response({"detail": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)


# Custom JWT login view using a customized serializer
class StarBoundTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer  # Allows adding extra data or logic to JWT response
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]


class GoogleSignInView(generics.GenericAPIView):
    """
    Verify a Google Identity Services ID token (credential), create or match the local
    Django User by verified email, assign Customer group if new, and issue standard JWTs.
    """

    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request, *args, **kwargs):
        import logging
        import re
        import secrets
        import requests as http_requests
        from accounting.services.credentials_service import get_google_oauth_credentials

        logger = logging.getLogger(__name__)
        credential = str(request.data.get("credential") or "").strip()
        if not credential:
            return Response({"detail": "Google ID token (credential) is required."}, status=status.HTTP_400_BAD_REQUEST)

        google_creds = get_google_oauth_credentials()
        expected_client_id = google_creds["client_id"]
        if not expected_client_id:
            return Response(
                {"detail": "Google Sign-In is not configured yet. Add Google OAuth Client ID in Admin → Integrations & Keys."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        try:
            verify_resp = http_requests.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": credential},
                timeout=10,
            )
        except Exception as exc:
            logger.warning("Google token verification request failed: %s", exc)
            return Response({"detail": "Unable to verify Google credential at this time."}, status=status.HTTP_502_BAD_GATEWAY)

        if not verify_resp.ok:
            return Response({"detail": "Invalid or expired Google credential."}, status=status.HTTP_401_UNAUTHORIZED)

        info = verify_resp.json()
        aud = str(info.get("aud") or "").strip()
        iss = str(info.get("iss") or "").strip()
        email = str(info.get("email") or "").strip().lower()
        email_verified = str(info.get("email_verified") or "").strip().lower() == "true"

        if aud != expected_client_id:
            return Response({"detail": "Google token audience does not match configured Client ID."}, status=status.HTTP_401_UNAUTHORIZED)
        if iss not in ("accounts.google.com", "https://accounts.google.com"):
            return Response({"detail": "Invalid Google token issuer."}, status=status.HTTP_401_UNAUTHORIZED)
        if not email or not email_verified:
            return Response({"detail": "Google account email is not verified."}, status=status.HTTP_401_UNAUTHORIZED)

        user = User.objects.filter(email__iexact=email).first()
        created = False
        if user is None:
            base_username = re.sub(r"[^a-zA-Z0-9._-]+", "", email.split("@")[0])[:24] or "user"
            candidate = base_username
            while User.objects.filter(username__iexact=candidate).exists():
                candidate = f"{base_username[:18]}_{secrets.token_hex(3)}"

            first_name = str(info.get("given_name") or "").strip()[:150]
            last_name = str(info.get("family_name") or "").strip()[:150]
            user = User.objects.create_user(
                username=candidate,
                email=email,
                password=secrets.token_urlsafe(32),
                first_name=first_name,
                last_name=last_name,
            )
            customer_group, _ = Group.objects.get_or_create(name="Customer")
            user.groups.add(customer_group)
            created = True

        if not user.is_active:
            return Response({"detail": "Account is disabled."}, status=status.HTTP_403_FORBIDDEN)

        refresh = CustomTokenObtainPairSerializer.get_token(user)
        access_token = getattr(refresh, "access_token", refresh)
        return Response(
            {
                "refresh": str(refresh),
                "access": str(access_token),
                "user": UserSerializer(user).data,
                "created": created,
            },
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_exempt, name='dispatch')
class PasswordResetRequestView(generics.CreateAPIView):
    """
    Request password reset - sends branded Logivis Automotive email with web & app reset link.
    Uses Zoho Mail OAuth (Admin -> Integrations & Keys) as primary transport with Django SMTP fallback.
    """
    serializer_class = PasswordResetRequestSerializer
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email']

        try:
            users = User.objects.filter(email__iexact=email, is_active=True).order_by('-date_joined')

            if users.exists():
                user = users.first()

                # Invalidate any existing unused tokens for this user
                PasswordResetToken.objects.filter(user=user, used=False).update(used=True)

                reset_token = PasswordResetToken.objects.create(
                    user=user,
                    email=(user.email or email).strip().lower(),
                )

                self.send_reset_email(user, reset_token)

            return Response(
                {
                    'message': 'If an account matches that email address, a password reset link has been sent.',
                    'success': True,
                },
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception("Password reset request error for email=%s: %s", email, e)
            return Response(
                {
                    'message': 'If an account matches that email address, a password reset link has been sent.',
                    'success': True,
                },
                status=status.HTTP_200_OK,
            )

    def send_reset_email(self, user, reset_token):
        """Send branded Logivis Automotive password reset email via Zoho Mail (or Django SMTP fallback)."""
        from urllib.parse import quote
        from django.utils.html import escape as html_escape

        subject = 'Reset Your Password — Logivis Automotive'

        raw_frontend = (getattr(settings, 'FRONTEND_URL', '') or '').strip().rstrip('/')
        if not raw_frontend or (not settings.DEBUG and 'localhost' in raw_frontend):
            frontend_url = 'https://www.logivis.com'
        else:
            frontend_url = raw_frontend

        encoded_token = quote(str(reset_token.token), safe='')
        encoded_email = quote(str(reset_token.email), safe='')
        web_reset_url = f"{frontend_url}/reset-password?token={encoded_token}&email={encoded_email}"
        app_reset_url = f"logivis://reset-password?token={encoded_token}&email={encoded_email}"

        display_name = (user.first_name or user.username or 'Customer').strip()
        safe_name = html_escape(display_name)
        safe_web_url = html_escape(web_reset_url)
        safe_app_url = html_escape(app_reset_url)
        safe_token = html_escape(str(reset_token.token))

        html_message = f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
          <tr>
            <td style="background:#0f172a;padding:24px 28px;text-align:left;">
              <div style="font-size:20px;font-weight:900;letter-spacing:2px;color:#ffffff;">LOGIVIS</div>
              <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;color:#fb923c;margin-top:4px;">AUTOMOTIVE SRI LANKA</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h2 style="margin:0 0 12px 0;font-size:20px;color:#0f172a;">Reset Your Password</h2>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">
                Hello {safe_name},<br/><br/>
                We received a request to reset the password for your Logivis Automotive account. Click the button below to choose a new password:
              </p>
              <p style="margin:24px 0;text-align:center;">
                <a href="{safe_web_url}" style="display:inline-block;background:#C2002F;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:13px 28px;border-radius:10px;">
                  Reset Password
                </a>
              </p>
              <p style="margin:0 0 12px 0;font-size:13px;color:#475569;text-align:center;">
                Using the Logivis Android App? <a href="{safe_app_url}" style="color:#C2002F;font-weight:700;">Open directly in App</a> or copy your reset code below:
              </p>
              <div style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:10px;padding:12px 14px;font-family:monospace;font-size:13px;color:#0f172a;word-break:break-all;text-align:center;margin:14px 0 20px 0;">
                {safe_token}
              </div>
              <p style="margin:0 0 10px 0;font-size:12px;color:#64748b;word-break:break-all;">
                If the button doesn&rsquo;t work, paste this link in your browser:<br/>
                <a href="{safe_web_url}" style="color:#2563eb;">{safe_web_url}</a>
              </p>
              <p style="margin:18px 0 0 0;font-size:12px;color:#64748b;line-height:1.5;">
                This link expires in <strong>24 hours</strong>. If you didn&rsquo;t request a password reset, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;padding:16px 28px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">
              Logivis Automotive Sri Lanka &bull; www.logivis.com
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

        plain_message = (
            f"Hello {display_name},\n\n"
            f"We received a request to reset the password for your Logivis Automotive account.\n\n"
            f"Reset link (Web): {web_reset_url}\n"
            f"Reset code (Mobile App): {reset_token.token}\n\n"
            f"This link expires in 24 hours. If you did not request this reset, please ignore this email.\n\n"
            f"Best regards,\nLogivis Automotive Team"
        )

        # 1. Primary delivery: Zoho Mail OAuth (configured in Admin -> Integrations & Keys)
        sent_via_zoho = False
        try:
            from integrations.zoho_mail import ZohoMailClient

            zoho = ZohoMailClient()
            if zoho.is_configured:
                zoho.send_email(
                    to_address=user.email,
                    subject=subject,
                    html_content=html_message,
                    mail_format='html',
                    allow_dry_run=False,
                )
                sent_via_zoho = True
                logger.info("Sent password reset email via Zoho Mail to user_id=%s", user.id)
        except Exception as exc:
            logger.warning("Zoho Mail password reset send failed, falling back to Django SMTP: %s", exc)

        if sent_via_zoho:
            return

        # 2. Fallback delivery: Django configured EMAIL_BACKEND (SMTP / console)
        try:
            from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', '') or 'Logivis Automotive <info@logivis.com>'
            send_mail(
                subject=subject,
                message=plain_message,
                from_email=from_email,
                recipient_list=[user.email],
                html_message=html_message,
                fail_silently=False,
            )
            logger.info("Sent password reset email via Django email backend to user_id=%s", user.id)
        except Exception as exc:
            logger.error("Fallback Django email send failed for password reset user_id=%s: %s", user.id, exc)

@method_decorator(csrf_exempt, name='dispatch')
class PasswordResetConfirmView(generics.CreateAPIView):
    """
    Confirm password reset with token and set new password
    """
    serializer_class = PasswordResetConfirmSerializer
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        reset_token = serializer.validated_data['reset_token']
        new_password = serializer.validated_data['password']
        
        # Update user password
        user = reset_token.user
        user.set_password(new_password)
        user.save()
        
        # Mark token as used
        reset_token.used = True
        reset_token.save()
        
        return Response({
            'message': 'Password has been reset successfully.',
            'success': True
        }, status=status.HTTP_200_OK)

@method_decorator(csrf_exempt, name='dispatch')
class PasswordResetValidateView(generics.CreateAPIView):
    """
    Validate password reset token without resetting password
    """
    serializer_class = PasswordResetValidateSerializer
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        return Response({
            'message': 'Token is valid.',
            'success': True
        }, status=status.HTTP_200_OK)