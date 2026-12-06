from django.core.management.base import BaseCommand
import os
from django.utils import timezone
from supabase import create_client
from uploads.models import MediaFile

class Command(BaseCommand):
    help = 'Sync supabase images into MediaFile table'

    def handle(self, *args, **options):
        supabase_url = os.getenv('SUPABASE_URL')
        supabase_key = os.getenv('SUPABASE_SERVICE_ROLE_KEY') or os.getenv('SUPABASE_ANON_KEY')

        if not supabase_url or not supabase_key:
            self.stdout.write(self.style.ERROR("Missing Supabase credentials"))
            return

        supabase = create_client(supabase_url, supabase_key)
        bucket_name = "starbound-media"

        self.stdout.write(f"Starting sync for bucket: {bucket_name}")
        root_folders = supabase.storage.from_(bucket_name).list()
        
        if not root_folders:
            self.stdout.write("No folders found.")
            return

        added_count = 0
        for folder in root_folders:
            content_type = folder['name']
            self.stdout.write(f"Scanning content_type: {content_type}")
            
            content_type_str = content_type[:-1] if content_type.endswith('s') else content_type

            object_id_folders = supabase.storage.from_(bucket_name).list(content_type)
            if not object_id_folders:
                continue
                
            for obj_folder in object_id_folders:
                obj_id_str = obj_folder['name']
                
                files = supabase.storage.from_(bucket_name).list(f"{content_type}/{obj_id_str}")
                if not files:
                    continue
                    
                for file_info in files:
                    if not file_info['name'].endswith('_full.webp'):
                        continue
                        
                    filename = file_info['name']
                    file_path = f"{content_type}/{obj_id_str}/{filename}"
                    
                    if not MediaFile.objects.filter(file_path=file_path).exists():
                        try:
                            MediaFile.objects.create(
                                file_path=file_path,
                                original_filename=filename.replace('_full.webp', ''),
                                file_size=file_info.get('metadata', {}).get('size', 0),
                                content_type_str=content_type_str,
                                content_id=int(obj_id_str) if obj_id_str.isdigit() else 0
                            )
                            self.stdout.write(f"Added {file_path}")
                            added_count += 1
                        except Exception as e:
                            self.stdout.write(self.style.ERROR(f"Error adding {file_path}: {e}"))

        self.stdout.write(self.style.SUCCESS(f"Sync complete. Added {added_count} files."))
