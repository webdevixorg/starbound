import threading
import time
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.core.management import call_command
from app.product.models import Product
from app.posts.models import Post
from uploads.models import Image, UserImage

# A simple lock to prevent running the massive scan multiple times concurrently
cleanup_lock = threading.Lock()
# Store the time of the last cleanup to prevent spamming it constantly
last_run_time = 0
DEBOUNCE_SECONDS = 5  # Ensure we only run it at most once every 5 seconds

def run_cleanup_async():
    global last_run_time
    
    # Try to acquire the lock without blocking. 
    # If it's already running, we just skip it (debouncing).
    if cleanup_lock.acquire(blocking=False):
        try:
            current_time = time.time()
            if current_time - last_run_time < DEBOUNCE_SECONDS:
                return # Skip if ran too recently
                
            last_run_time = current_time
            print("\n[Background Task] Starting automatic Supabase image cleanup...")
            # Run the command silently in the background
            call_command('clean_supabase_images')
            print("[Background Task] Automatic Supabase image cleanup finished.\n")
        except Exception as e:
            print(f"[Background Task] Error during cleanup: {e}")
        finally:
            cleanup_lock.release()

def trigger_cleanup_thread(*args, **kwargs):
    """Fires off a background thread to run the cleanup script."""
    thread = threading.Thread(target=run_cleanup_async)
    thread.daemon = True # Daemon thread will exit if main program exits
    thread.start()

# --- Connect the signals ---

@receiver(post_save, sender=Product)
@receiver(post_delete, sender=Product)
@receiver(post_save, sender=Post)
@receiver(post_delete, sender=Post)
@receiver(post_save, sender=Image)
@receiver(post_delete, sender=Image)
@receiver(post_save, sender=UserImage)
@receiver(post_delete, sender=UserImage)
def cleanup_on_crud(sender, instance, **kwargs):
    # Only trigger cleanup for non-creation saves, or always trigger it. 
    # Since it's debounced, it's safe to trigger on every signal.
    trigger_cleanup_thread()
