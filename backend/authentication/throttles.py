from rest_framework.throttling import AnonRateThrottle, UserRateThrottle


class LoginRateThrottle(AnonRateThrottle):
    scope = 'login'


class PasswordResetRateThrottle(AnonRateThrottle):
    scope = 'password_reset'


class OtpSendRateThrottle(UserRateThrottle):
    scope = 'otp_send'


class OtpVerifyRateThrottle(UserRateThrottle):
    scope = 'otp_verify'
