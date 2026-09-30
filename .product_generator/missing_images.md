When instructed to fix missing images for a product:

1. **Context Extraction**: For the product missing an image, extract its `title`, `SKU`, `part_number`, and `compatible_vehicles` to build an accurate search query.
2. **Image Sourcing**: 
   - Search the internet using the extracted details to find appropriate, high-quality, real-world images for the exact product.
   - **DO NOT** use AI image generation under any circumstances.
   - Find and download **5 different images** of the product, ensuring they differ from each other by positioning, angles, or packaging views.
3. **Image Processing**:
   - Process each downloaded image using Python (Pillow).
   - Remove the background (if necessary/possible) or ensure it has a clean **white background**.
   - Standardize the aspect ratio by cropping or padding the image to a perfect **1:1 square**.
4. **Database & Storage Update**:
   - You MUST upload the processed images to **Supabase** and link them to the product. 
   - Do NOT just save the files locally. You should use the Django `ImageOptimizer.create_optimized_versions(img_data, filename, "products", product.id)` utility to automatically compress, generate webp versions, and upload them to Supabase.
   - After running `ImageOptimizer`, take the returned `_full.webp` filename and update/create the `Image` model record in the database so that `image_path` matches the Supabase filename.
   - *Tip: You can use the existing `fetch_and_process_image.py` script located in this folder as a reference template for how to process and upload to Supabase.*
5. **Reporting**: Provide a summary report when the task is complete, confirming the images were processed, uploaded to Supabase, and successfully linked in the database.
