import os
import mimetypes
from supabase import create_client, Client
from django.conf import settings

def get_supabase_client() -> Client:
    # We prioritize SERVICE_ROLE_KEY to bypass RLS and create buckets if needed.
    SUPABASE_URL = os.environ.get('SUPABASE_URL')
    SUPABASE_KEY = os.environ.get('SUPABASE_SERVICE_ROLE_KEY') or os.environ.get('SUPABASE_ANON_KEY')
    
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise ValueError("SUPABASE_URL and SUPABASE_KEY (or SUPABASE_SERVICE_ROLE_KEY) must be set in environment variables.")
    return create_client(SUPABASE_URL, SUPABASE_KEY)

def init_bucket(client: Client, bucket_name: str):
    try:
        buckets = client.storage.list_buckets()
        bucket_names = [b.name for b in buckets]
        if bucket_name not in bucket_names:
            try:
                client.storage.create_bucket(bucket_name, {'public': True})
            except Exception:
                client.storage.create_bucket(bucket_name)
    except Exception as e:
        print(f"Warning: Could not initialize bucket '{bucket_name}': {e}")

def upload_to_supabase(file_path_or_bytes, destination_path, content_type=None):
    """
    Uploads a local file or bytes to Supabase storage and returns the public URL.
    """
    SUPABASE_BUCKET = os.environ.get('SUPABASE_BUCKET', 'starbound-media')
    client = get_supabase_client()
    
    # Ensure bucket exists
    init_bucket(client, SUPABASE_BUCKET)

    if not content_type:
        content_type, _ = mimetypes.guess_type(destination_path)
        if not content_type:
            content_type = 'application/octet-stream'

    file_options = {"content-type": content_type}

    if isinstance(file_path_or_bytes, str) and os.path.exists(file_path_or_bytes):
        with open(file_path_or_bytes, 'rb') as f:
            file_bytes = f.read()
    else:
        file_bytes = file_path_or_bytes

    try:
        res = client.storage.from_(SUPABASE_BUCKET).upload(
            file=file_bytes,
            path=destination_path,
            file_options=file_options
        )
    except Exception as e:
        # If it already exists, Supabase throws an exception.
        # We can either delete and re-upload, or just ignore and return the existing URL.
        # We will try to update it.
        try:
            res = client.storage.from_(SUPABASE_BUCKET).update(
                file=file_bytes,
                path=destination_path,
                file_options=file_options
            )
        except Exception as update_e:
            print(f"Warning: Could not upload or update '{destination_path}': {update_e}")

    # Return the public URL
    public_url = client.storage.from_(SUPABASE_BUCKET).get_public_url(destination_path)
    return public_url
