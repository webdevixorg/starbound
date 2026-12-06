import os
from django.core.management.base import BaseCommand
from uploads.models import Image, UserImage
from uploads.supabase_storage import get_supabase_client

class Command(BaseCommand):
    help = 'Cleans up orphaned images in Supabase storage that are not in the database.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Run the script without actually deleting files.',
        )

    def get_all_supabase_files(self, client, bucket_name, prefix=''):
        """Recursively lists all files in a Supabase storage bucket folder."""
        files_found = []
        try:
            items = client.storage.from_(bucket_name).list(prefix)
            for item in items:
                # If it's a folder (typically id is None or it doesn't have metadata)
                # Supabase list API returns objects. If it's a file, it has an 'id'. 
                # If it's a folder, 'id' is None.
                item_name = item['name']
                
                # Ignore empty folders or special hidden files
                if item_name == '.emptyFolderPlaceholder' or item_name.startswith('.'):
                    continue

                current_path = f"{prefix}/{item_name}" if prefix else item_name

                if item.get('id') is None:
                    # It's a folder, recurse
                    files_found.extend(self.get_all_supabase_files(client, bucket_name, current_path))
                else:
                    # It's a file
                    files_found.append({
                        'path': current_path,
                        'created_at': item.get('created_at')
                    })
        except Exception as e:
            self.stdout.write(self.style.WARNING(f"Error reading path {prefix}: {e}"))
            
        return files_found

    def handle(self, *args, **options):
        dry_run = options['dry_run']
        bucket_name = os.environ.get('SUPABASE_BUCKET', 'starbound-media')
        
        self.stdout.write("Initializing Supabase client...")
        try:
            client = get_supabase_client()
        except Exception as e:
            self.stdout.write(self.style.ERROR(f"Failed to initialize Supabase client: {e}"))
            return

        self.stdout.write("Fetching valid image paths from database...")
        # Get all image paths from database
        db_images = set()
        
        # In the Image model, image_path might be just the filename or the full path.
        # Based on organize_images.py, they are often just filenames.
        # However, to be safe, we will collect both the exact paths and just the filenames.
        for img in Image.objects.all():
            db_images.add(img.image_path)
            # also add the filename just in case
            base_name = os.path.basename(img.image_path)
            db_images.add(base_name)
            
            # Prevent deletion of optimized .webp files
            name_without_ext, _ = os.path.splitext(base_name)
            db_images.add(f"{name_without_ext}_full.webp")
            db_images.add(f"{name_without_ext}_medium.webp")
            db_images.add(f"{name_without_ext}_thumb.webp")
            # Also handle if SafeImage appended it incorrectly like .jpg_full.webp
            db_images.add(f"{base_name}_full.webp")
            db_images.add(f"{base_name}_medium.webp")
            db_images.add(f"{base_name}_thumb.webp")
            
        for img in UserImage.objects.all():
            db_images.add(img.image_path)
            base_name = os.path.basename(img.image_path)
            db_images.add(base_name)
            
            name_without_ext, _ = os.path.splitext(base_name)
            db_images.add(f"{name_without_ext}_full.webp")
            db_images.add(f"{name_without_ext}_medium.webp")
            db_images.add(f"{name_without_ext}_thumb.webp")
            db_images.add(f"{base_name}_full.webp")
            db_images.add(f"{base_name}_medium.webp")
            db_images.add(f"{base_name}_thumb.webp")

        self.stdout.write(f"Found {len(db_images)} unique valid image references in DB.")

        directories_to_clean = ['products', 'posts']
        files_to_delete = []

        from datetime import datetime, timezone, timedelta

        for directory in directories_to_clean:
            self.stdout.write(f"Scanning Supabase directory: {directory}/ ...")
            supabase_files = self.get_all_supabase_files(client, bucket_name, directory)
            
            self.stdout.write(f"Found {len(supabase_files)} files in {directory}/")
            
            for file_info in supabase_files:
                file_path = file_info['path']
                filename = os.path.basename(file_path)
                # We check if the full path OR the filename is in our DB set
                if file_path not in db_images and filename not in db_images:
                    # Skip recently uploaded files to prevent race conditions during CRUD operations
                    created_at_str = file_info.get('created_at')
                    if created_at_str:
                        try:
                            # Parse ISO 8601 string (replace Z with +00:00 for older python versions)
                            created_at = datetime.fromisoformat(created_at_str.replace('Z', '+00:00'))
                            if datetime.now(timezone.utc) - created_at < timedelta(hours=1):
                                continue # Skip recently created files
                        except Exception as e:
                            pass
                            
                    files_to_delete.append(file_path)

        if not files_to_delete:
            self.stdout.write(self.style.SUCCESS("No orphaned images found. Storage is clean!"))
            return

        self.stdout.write(self.style.WARNING(f"Found {len(files_to_delete)} orphaned images."))
        
        for file_path in files_to_delete:
            self.stdout.write(f" - Orphaned: {file_path}")

        if dry_run:
            self.stdout.write(self.style.SUCCESS(f"[DRY-RUN] Would have deleted {len(files_to_delete)} files."))
        else:
            self.stdout.write("Deleting orphaned files...")
            try:
                # Supabase remove can take a list of paths
                # Chunk them in case there are too many
                chunk_size = 100
                for i in range(0, len(files_to_delete), chunk_size):
                    chunk = files_to_delete[i:i + chunk_size]
                    res = client.storage.from_(bucket_name).remove(chunk)
                    self.stdout.write(f"Deleted {len(chunk)} files.")
                self.stdout.write(self.style.SUCCESS(f"Successfully deleted {len(files_to_delete)} orphaned files."))
            except Exception as e:
                self.stdout.write(self.style.ERROR(f"Error during deletion: {e}"))
