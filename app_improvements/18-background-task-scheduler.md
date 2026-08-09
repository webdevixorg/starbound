# Improvement Suggestion: Implement Scheduled Background Tasks with APScheduler

## Current State
Currently, maintenance tasks like cleaning up orphaned Supabase images (`clean_supabase_images`) rely on external Cron jobs to run automatically. While functional, this couples the Django backend's business logic to the server's OS-level scheduling, which can complicate deployments across different environments (Windows, Docker, Linux).

## Proposed Improvement
Integrate `django-apscheduler` or `Celery Beat` to handle periodic background tasks entirely within the Django application.

### Benefits
1. **Platform Independence**: Scheduled tasks run reliably regardless of whether the app is hosted on Windows, a Linux VPS, or inside a Docker container without needing to configure OS-level cron.
2. **Centralized Configuration**: Task schedules can be configured directly in `settings.py` or via the Django Admin interface.
3. **Visibility**: If using Django Admin integration, admins can view task execution history, success rates, and manually trigger jobs directly from the UI.
4. **Maintainability**: New maintenance scripts (like cache clearing or email batching) can be easily plugged into the internal scheduler without server-level access.

### Recommended Implementation
Given the project size, `django-apscheduler` is a lightweight and robust choice that doesn't require setting up Redis/RabbitMQ like Celery does.
```python
# Example Setup
from apscheduler.schedulers.background import BackgroundScheduler
from django.core.management import call_command

def clean_supabase_job():
    call_command('clean_supabase_images')

scheduler = BackgroundScheduler()
scheduler.add_job(clean_supabase_job, 'cron', hour=3, minute=0)
scheduler.start()
```
