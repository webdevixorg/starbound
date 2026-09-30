import os
import sys
import django
import urllib.request
from PIL import Image as PILImage
import io
import time
import random

remove = None
# try:
#     from rembg import remove
# except ImportError:
#     remove = None

# Add backend directory to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'backend')))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'system.settings')
django.setup()

from app.product.models import Product
from uploads.models import Image
from django.contrib.contenttypes.models import ContentType
from uploads.image_optimizer import ImageOptimizer

def process_and_link_image(image_urls, product_slug):
    """
    Downloads images from URLs, places them on a 1:1 padded white background,
    optimizes them, and links them to the product in the database.
    """
    
    product = Product.objects.get(slug=product_slug)
    product_ct = ContentType.objects.get_for_model(Product)
    
    # Delete old images to prevent duplicates when rerunning
    Image.objects.filter(object_id=product.id, content_type=product_ct).delete()
    print(f"Deleted old images for product {product.title}")
    
    for idx, image_url in enumerate(image_urls):
        order = idx + 1
        temp_image_path = f"temp_download_{order}.png"
        final_image_path = f"media/images/{product_slug}_{order}.jpg"

        try:
            print(f"[{order}/{len(image_urls)}] Downloading image from {image_url}...")
            req = urllib.request.Request(image_url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
            with urllib.request.urlopen(req, timeout=15) as response:
                img_data = response.read()
            
            print("Processing image...")
            img = PILImage.open(io.BytesIO(img_data)).convert("RGBA")
            
            # Remove background if rembg is installed
            if remove:
                print("Removing background...")
                img = remove(img)
                
                # Crop to bounding box of the item
                bbox = img.getbbox()
                if bbox:
                    img = img.crop(bbox)
            
            max_dim = max(img.width, img.height)
            size = int(max_dim * 1.1)
            
            new_img = PILImage.new("RGB", (size, size), (255, 255, 255))
            paste_x = (size - img.width) // 2
            paste_y = (size - img.height) // 2
            
            # Paste using alpha channel as mask if it has transparency
            new_img.paste(img, (paste_x, paste_y), img if img.mode == 'RGBA' else None)
            
            new_img.thumbnail((800, 800), PILImage.Resampling.LANCZOS)
            
            # Save it to a byte buffer as JPEG for the optimizer
            buffer = io.BytesIO()
            new_img.save(buffer, format="JPEG", quality=85, optimize=True)
            img_data = buffer.getvalue()
            
            # Generate unique filename
            rand_suffix = "".join(random.choices("abcdefghijklmnopqrstuvwxyz0123456789", k=5))
            unique_filename = f"{product_slug}_{order}_{rand_suffix}"
            
            # Upload to Supabase via ImageOptimizer
            print(f"Optimizing and uploading to Supabase as {unique_filename}...")
            results = ImageOptimizer.create_optimized_versions(
                img_data, unique_filename, "product", product.id
            )
            
            if results and 'full' in results:
                full_filename = results['full']['filename']
                print(f"Uploaded optimized image {order}: {full_filename}")
                
                # Update Database
                db_img, created = Image.objects.get_or_create(
                    object_id=product.id,
                    content_type=product_ct,
                    image_path=full_filename,
                    defaults={
                        'alt': f"{product.title} - View {order}",
                        'order': order
                    }
                )
                if not created:
                    db_img.order = order
                    db_img.save()
                    
                print(f"Successfully linked image {order} to product: {product.title}")
            else:
                print(f"Failed to upload image {order} to Supabase.")

        except Exception as e:
            print(f"An error occurred on image {order}: {e}")

if __name__ == "__main__":
    urls = [
        "https://img.drz.lazcdn.com/static/lk/p/de5541d28747a1b0dd70a1cddbc41214.jpg_720x720q80.jpg",
        "https://img.drz.lazcdn.com/g/kf/S0f4823253e2647d6ac2f2d80bbfebfe5Z.jpg_720x720q80.jpg",
        "https://www.toyotapartsdeal.com/resources/encry/actual-picture/tpd/large/e597997d2360b621912e22bd0018a3ca/c98d401014a066d01933cdb5ec43e077.jpg",
        "https://pub-73b6fd6b846943258eb0c777679c1ddf.r2.dev/product-images/cmejplxdl0016x7fio75wr16i/1003677687-1789302829220-b2788d9a5217.png",
        "https://partsouq.com/assets/tesseract/assets/partsimages/Toyota/1780121050.jpg"
    ]
    process_and_link_image(urls, "toyota-vitz-genuine-engine-air-filter")
