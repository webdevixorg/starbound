"""
Image optimization service for creating optimized versions of uploaded images.
Creates thumbnail, medium, and full-size optimized versions using Pillow.
This service processes images and returns optimized data for frontend to upload.
"""

import os
import io
from PIL import Image as PILImage, ImageOps
from typing import Tuple, Dict, Any, Optional
import logging

logger = logging.getLogger(__name__)


class ImageOptimizer:
    """
    Service for creating optimized image versions with specific size and quality constraints.
    Automatically frames product images as 1:1 squares (preserving alpha transparency when present)
    while keeping natural aspect ratios for banners, blog posts, and general media.
    """

    # Default image size configurations (banners, posts, general media — aspect ratio preserved)
    SIZES = {
        'thumb': {
            'max_size': (200, 200),
            'max_file_size': 40 * 1024,  # 40 KB
            'quality': 85,
            'suffix': '_thumb',
            'square_pad': False,
        },
        'medium': {
            'max_size': (600, 450),
            'max_file_size': 120 * 1024,  # 120 KB
            'quality': 85,
            'suffix': '_medium',
            'square_pad': False,
        },
        'full': {
            'max_size': (1600, 1200),
            'max_file_size': 500 * 1024,  # 500 KB
            'quality': 85,
            'suffix': '_full',
            'square_pad': False,
        },
    }

    # Product image size configurations (exact 1000x1000 master with white padding when needed)
    PRODUCT_MASTER_SIZE = 1000

    PRODUCT_SIZES = {
        'thumb': {
            'max_size': (200, 200),
            'max_file_size': 40 * 1024,  # 40 KB
            'quality': 85,
            'suffix': '_thumb',
            'square_pad': True,
        },
        'medium': {
            'max_size': (600, 600),
            'max_file_size': 120 * 1024,  # 120 KB
            'quality': 85,
            'suffix': '_medium',
            'square_pad': True,
        },
        'full': {
            'max_size': (1000, 1000),
            'max_file_size': 500 * 1024,  # 500 KB
            'quality': 85,
            'suffix': '_full',
            'square_pad': True,
        },
    }

    @classmethod
    def get_sizes_for_content_type(cls, content_type: Optional[str]) -> Dict[str, Dict[str, Any]]:
        if content_type and content_type.lower() in ('product', 'products'):
            return cls.PRODUCT_SIZES
        return cls.SIZES

    @staticmethod
    def _has_transparency(img: PILImage.Image) -> bool:
        if img.mode in ('RGBA', 'LA'):
            alpha = img.getchannel('A')
            extrema = alpha.getextrema()
            return extrema[0] < 255
        if img.mode == 'P' and 'transparency' in img.info:
            rgba = img.convert('RGBA')
            extrema = rgba.getchannel('A').getextrema()
            return extrema[0] < 255
        return False

    @classmethod
    def _frame_product_square(
        cls, img: PILImage.Image, target_dim: int, keep_alpha: bool
    ) -> PILImage.Image:
        """
        Normalize a product image to an exact 1000x1000 master canvas, then resize to `target_dim`.
        - If the image is already 1000x1000, keep it as-is (preserving alpha if present).
        - Otherwise, downscale only if larger than 1000x1000 (never upscaling) and pad the rest
          with pure white (#FFFFFF) centered on an exact 1000x1000 canvas.
        """
        master_size = cls.PRODUCT_MASTER_SIZE
        w, h = img.size

        if w == master_size and h == master_size:
            master = img.convert('RGBA') if keep_alpha else img.convert('RGB')
        else:
            # Downscale proportionally if larger than 1000x1000; never upscale smaller images
            if w > master_size or h > master_size:
                resized = img.copy()
                resized.thumbnail((master_size, master_size), PILImage.Resampling.LANCZOS)
            else:
                resized = img

            master = PILImage.new('RGB', (master_size, master_size), (255, 255, 255))
            offset = (
                (master_size - resized.width) // 2,
                (master_size - resized.height) // 2,
            )
            if cls._has_transparency(resized) or resized.mode in ('RGBA', 'LA', 'P'):
                rgba = resized.convert('RGBA')
                master.paste(rgba, offset, rgba.getchannel('A'))
            else:
                master.paste(resized.convert('RGB'), offset)

        if target_dim != master_size:
            return master.resize((target_dim, target_dim), PILImage.Resampling.LANCZOS)
        return master

    @classmethod
    def optimize_image(
        cls,
        image_data: bytes,
        config: dict,
        output_format: str = 'WEBP',
        return_dimensions: bool = False,
    ) -> Tuple:
        """
        Optimize a single image according to the given configuration.

        Args:
            image_data: Original image data as bytes
            config: Configuration dict with max_size, max_file_size, quality, optional square_pad
            output_format: Output format ('WEBP' or 'JPEG')
            return_dimensions: When True, returns (bytes, extension, width, height)

        Returns:
            Tuple of (optimized_image_bytes, file_extension) or
            (optimized_image_bytes, file_extension, width, height)
        """
        try:
            with PILImage.open(io.BytesIO(image_data)) as opened_img:
                # Auto-orient based on EXIF BEFORE any mode conversion strips EXIF metadata
                img = ImageOps.exif_transpose(opened_img)

                has_alpha = cls._has_transparency(img)
                keep_alpha = has_alpha and output_format == 'WEBP'

                if config.get('square_pad'):
                    target_dim = min(config['max_size'])
                    img = cls._frame_product_square(img, target_dim, keep_alpha=keep_alpha)
                else:
                    if keep_alpha:
                        img = img.convert('RGBA')
                    elif img.mode in ('RGBA', 'LA', 'P'):
                        rgba = img.convert('RGBA')
                        background = PILImage.new('RGB', rgba.size, (255, 255, 255))
                        background.paste(rgba, mask=rgba.getchannel('A'))
                        img = background
                    elif img.mode != 'RGB':
                        img = img.convert('RGB')

                    img.thumbnail(config['max_size'], PILImage.Resampling.LANCZOS)

                if output_format == 'WEBP':
                    format_name = 'WEBP'
                    extension = 'webp'
                else:
                    format_name = 'JPEG'
                    extension = 'jpg'
                    if img.mode != 'RGB':
                        rgba = img.convert('RGBA')
                        background = PILImage.new('RGB', rgba.size, (255, 255, 255))
                        background.paste(rgba, mask=rgba.getchannel('A'))
                        img = background

                quality = config['quality']
                width, height = img.size
                output = io.BytesIO()

                for _ in range(5):  # Max 5 attempts to meet max_file_size
                    output = io.BytesIO()
                    save_kwargs: Dict[str, Any] = {
                        'format': format_name,
                        'quality': quality,
                        'optimize': True,
                    }
                    if format_name == 'JPEG':
                        save_kwargs['progressive'] = True
                    elif format_name == 'WEBP':
                        save_kwargs['method'] = 4

                    img.save(output, **save_kwargs)
                    output_size = output.tell()

                    if output_size <= config['max_file_size'] or quality <= 50:
                        break

                    quality = max(50, quality - 10)

                output.seek(0)
                result_bytes = output.getvalue()
                if return_dimensions:
                    return result_bytes, extension, width, height
                return result_bytes, extension

        except Exception as e:
            logger.error(f"Error optimizing image: {str(e)}")
            raise

    @staticmethod
    def get_optimized_filename(original_filename: str, suffix: str, extension: str) -> str:
        """
        Generate filename for optimized version.
        """
        name_without_ext = os.path.splitext(original_filename)[0]
        return f"{name_without_ext}{suffix}.{extension}"

    @classmethod
    def create_optimized_versions(
        cls,
        image_data: bytes,
        original_filename: str,
        content_type: str,
        content_id: int,
    ) -> Dict[str, Any]:
        """
        Create all optimized versions of an image and upload them to Supabase.
        """
        supabase_url = os.getenv('SUPABASE_URL')
        supabase_key = os.getenv('SUPABASE_SERVICE_ROLE_KEY') or os.getenv('SUPABASE_ANON_KEY')

        if not supabase_url or not supabase_key:
            raise ValueError("Missing Supabase credentials")

        from supabase import create_client
        supabase = create_client(supabase_url, supabase_key)

        results: Dict[str, Any] = {}
        bucket_name = "starbound-media"
        size_configs = cls.get_sizes_for_content_type(content_type)
        folder_name = 'general' if content_type == 'general' else f"{content_type}s"

        try:
            existing_files = supabase.storage.from_(bucket_name).list(f"{folder_name}/{content_id}")
            existing_filenames = [f['name'] for f in existing_files] if existing_files else []
        except Exception:
            existing_filenames = []

        for size_name, config in size_configs.items():
            try:
                output_format = 'WEBP'
                optimized_data, extension, width, height = cls.optimize_image(
                    image_data, config, output_format, return_dimensions=True
                )

                optimized_filename = cls.get_optimized_filename(
                    original_filename, config['suffix'], extension
                )
                file_path = f"{folder_name}/{content_id}/{optimized_filename}"

                if optimized_filename not in existing_filenames:
                    try:
                        supabase.storage.from_(bucket_name).upload(
                            file_path,
                            optimized_data,
                            file_options={
                                "content-type": f"image/{extension}",
                                "cache-control": "31536000",
                                "upsert": "true",
                            },
                        )
                        logger.info(
                            f"Successfully uploaded {size_name} version ({width}x{height}): {optimized_filename}"
                        )
                    except Exception as upload_error:
                        logger.error(f"Failed to upload {size_name} version: {upload_error}")
                        continue
                else:
                    logger.info(f"Optimized version already exists: {optimized_filename}")

                results[size_name] = {
                    'filename': optimized_filename,
                    'size': len(optimized_data),
                    'width': width,
                    'height': height,
                    'format': extension.upper(),
                    'uploaded': True,
                }

            except Exception as e:
                logger.error(f"Failed to create {size_name} version: {str(e)}")
                continue

        return results