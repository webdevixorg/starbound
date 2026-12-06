from rest_framework.views import exception_handler

def custom_exception_handler(exc, context):
    # Call REST framework's default exception handler first,
    # to get the standard error response.
    response = exception_handler(exc, context)

    # Now add the HTTP status code to the response.
    if response is not None:
        custom_response_data = {
            'error': True,
            'status_code': response.status_code,
            'message': 'An error occurred.',
            'details': response.data
        }
        
        # Optionally customize message based on status code or exception type
        if response.status_code == 404:
            custom_response_data['message'] = 'Not found.'
        elif response.status_code == 403:
            custom_response_data['message'] = 'Permission denied.'
        elif response.status_code == 401:
            custom_response_data['message'] = 'Authentication credentials were not provided.'
        elif response.status_code == 400:
            custom_response_data['message'] = 'Bad request.'
            
        response.data = custom_response_data

    return response
