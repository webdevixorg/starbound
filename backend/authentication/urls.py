from django.urls import path
from .views import (
    SignUpView, 
    SignInView,
    GoogleSignInView,
    PasswordResetRequestView,
    PasswordResetConfirmView,
    PasswordResetValidateView,
    debug_list_users,
    debug_login,
)

# Define URL patterns for user authentication
urlpatterns = [
    # Route for user registration
    path('signup/', SignUpView.as_view(), name='signup'),

    # Route for user login
    path('signin/', SignInView.as_view(), name='signin'),

    # Route for Google OAuth Sign-In (Google Identity Services ID token)
    path('auth/google/', GoogleSignInView.as_view(), name='google_signin'),
    
    # Password reset endpoints
    path('auth/password/reset/request/', PasswordResetRequestView.as_view(), name='password_reset_request'),
    path('auth/password/reset/confirm/', PasswordResetConfirmView.as_view(), name='password_reset_confirm'),
    path('auth/password/reset/validate/', PasswordResetValidateView.as_view(), name='password_reset_validate'),

    # DEV ONLY: quick-login user list (returns 404 when DEBUG=False)
    path('auth/debug/users/', debug_list_users, name='debug_list_users'),
    path('auth/debug/login/', debug_login, name='debug_login'),
]