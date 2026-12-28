import base64
import ipaddress
import logging
import socket
import urllib.error
import urllib.request
from urllib.parse import urlparse

from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.authentication import JWTAuthentication

from ai_engine.permissions import IsAdminOrStaff
from .image_optimizer import ImageOptimizer
from .models import Image, MediaFile
from .serializers import ImageSerializer, MediaFileSerializer, UserImageSerializer

logger = logging.getLogger(__name__)

MAX_REMOTE_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB cap
ALLOWED_IMAGE_UPDATE_FIELDS = {'alt_text', 'title', 'caption', 'order', 'is_primary', 'image_path'}
ALLOWED_CONTENT_TYPES = {'product', 'post', 'category', 'banner', 'general', 'entity', 'profile', 'user'}


class IsAdminOrStaffOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return bool(request.user and request.user.is_authenticated)
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.is_staff or request.user.is_superuser or hasattr(request.user, 'staff_profile'))
        )


def _validate_public_http_url(raw_url: str) -> str:
    """Validate that a remote image URL is public HTTP(S) and resolves only to global IPs (SSRF protection)."""
    url = str(raw_url or '').strip()
    parsed = urlparse(url)
    if parsed.scheme not in ('http', 'https') or not parsed.hostname:
        raise ValidationError({'url': 'Only valid http:// or https:// image URLs are allowed.'})

    hostname = parsed.hostname.lower().rstrip('.')
    if hostname in ('localhost', 'metadata.google.internal') or hostname.endswith(('.local', '.internal')):
        raise ValidationError({'url': 'Private or internal hostnames are not permitted.'})

    try:
        addr_infos = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == 'https' else 80), type=socket.SOCK_STREAM)
    except socket.gaierror:
        raise ValidationError({'url': 'Unable to resolve remote host.'})

    if not addr_infos:
        raise ValidationError({'url': 'Remote host resolved to no addresses.'})

    for info in addr_infos:
        ip_str = info[4][0]
        try:
            ip_obj = ipaddress.ip_address(ip_str)
        except ValueError:
            raise ValidationError({'url': 'Invalid resolved IP address.'})
        if (
            not ip_obj.is_global
            or ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        ):
            raise ValidationError({'url': 'URL resolves to a restricted private or internal network address.'})

    return url


class _SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        _validate_public_http_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _download_public_image(url: str) -> bytes:
    validated_url = _validate_public_http_url(url)
    opener = urllib.request.build_opener(_SafeRedirectHandler)
    req = urllib.request.Request(validated_url, headers={'User-Agent': 'LogivisImageFetcher/1.0'})
    with opener.open(req, timeout=15) as response:
        content_len = response.headers.get('Content-Length')
        if content_len and content_len.isdigit() and int(content_len) > MAX_REMOTE_IMAGE_BYTES:
            raise ValidationError({'url': 'Remote image exceeds maximum allowed size (10 MB).'})
        data = response.read(MAX_REMOTE_IMAGE_BYTES + 1)
        if len(data) > MAX_REMOTE_IMAGE_BYTES:
            raise ValidationError({'url': 'Remote image exceeds maximum allowed size (10 MB).'})
        return data


class ImageViewSet(viewsets.ViewSet):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAdminOrStaffOrReadOnly]

    def list(self, request):
        object_id = request.query_params.get('object_id')
        content_type = request.query_params.get('content_type')

        if object_id and content_type:
            queryset = Image.objects.filter(object_id=object_id, content_type=content_type)
        elif object_id:
            queryset = Image.objects.filter(object_id=object_id)
        elif content_type:
            queryset = Image.objects.filter(content_type=content_type)
        else:
            queryset = Image.objects.all()

        serializer = ImageSerializer(queryset, many=True)
        return Response(serializer.data)

    def create(self, request):
        serializer = ImageSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

    def retrieve(self, request, pk=None):
        image = get_object_or_404(Image, pk=pk)
        serializer = ImageSerializer(image)
        return Response(serializer.data)

    def destroy(self, request, pk=None):
        image = get_object_or_404(Image, pk=pk)
        image.delete()
        return Response(status=204)

    @action(detail=True, methods=['patch'], url_path='update', permission_classes=[IsAdminOrStaff])
    def update_image(self, request, pk=None):
        image = get_object_or_404(Image, pk=pk)
        update_fields = request.data if isinstance(request.data, dict) else {}

        if not update_fields:
            return Response({'error': 'No fields to update'}, status=status.HTTP_400_BAD_REQUEST)

        updated_fields = []
        for field, value in update_fields.items():
            if field not in ALLOWED_IMAGE_UPDATE_FIELDS or not hasattr(image, field):
                return Response(
                    {'error': f"Field '{field}' cannot be updated."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if getattr(image, field) != value:
                setattr(image, field, value)
                updated_fields.append(field)

        if updated_fields:
            image.save(update_fields=updated_fields)
            return Response({
                'status': 'Image updated',
                'updated_fields': updated_fields,
                'image': ImageSerializer(image).data,
            })
        return Response({
            'status': 'No changes detected',
            'image': ImageSerializer(image).data,
        })

    @action(detail=False, methods=['post'], url_path='fetch-url', permission_classes=[IsAdminOrStaff])
    def fetch_url(self, request):
        """Fetch a public remote image safely (with SSRF & size guards) and convert to 1000x1000 WebP."""
        url = request.data.get('url')
        if not url:
            return Response({'error': 'URL is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            img_data = _download_public_image(url)
            optimized_bytes, ext, width, height = ImageOptimizer.optimize_image(
                img_data,
                ImageOptimizer.PRODUCT_SIZES['full'],
                output_format='WEBP',
                return_dimensions=True,
            )
            img_str = base64.b64encode(optimized_bytes).decode('utf-8')

            filename = url.split('/')[-1].split('?')[0]
            if not filename or '.' not in filename:
                filename = f'fetched_image.{ext}'
            else:
                filename = filename.rsplit('.', 1)[0] + f'.{ext}'

            return Response({
                'status': 'success',
                'image_base64': img_str,
                'filename': filename,
                'mime_type': f'image/{ext}',
                'width': width,
                'height': height,
            })
        except ValidationError as exc:
            return Response(exc.detail, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            logger.warning('Remote image fetch failed: %s', exc)
            return Response({'error': 'Unable to fetch and process remote image.'}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'], url_path='optimize', permission_classes=[IsAdminOrStaff])
    def optimize_image(self, request):
        """Optimize an uploaded image and upload all versions to Supabase (admin/staff only)."""
        try:
            image_data_b64 = request.data.get('image_data')
            filename = str(request.data.get('filename') or '').strip()
            content_type = str(request.data.get('content_type') or '').strip().lower()
            content_id = request.data.get('content_id')

            if not image_data_b64 or not filename or not content_type or content_id is None:
                return Response(
                    {'error': 'Missing required fields: image_data, filename, content_type, content_id'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if content_type not in ALLOWED_CONTENT_TYPES:
                return Response({'error': 'Invalid content_type.'}, status=status.HTTP_400_BAD_REQUEST)

            try:
                image_data = base64.b64decode(image_data_b64)
            except Exception:
                return Response({'error': 'Invalid base64 image data.'}, status=status.HTTP_400_BAD_REQUEST)

            if len(image_data) > MAX_REMOTE_IMAGE_BYTES:
                return Response({'error': 'Image exceeds maximum size (10 MB).'}, status=status.HTTP_400_BAD_REQUEST)

            upload_results = ImageOptimizer.create_optimized_versions(
                image_data, filename, content_type, int(content_id)
            )
            if not upload_results:
                return Response({'error': 'Failed to upload images.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            try:
                full_version = upload_results.get('full')
                if full_version:
                    folder_name = 'general' if content_type == 'general' else f'{content_type}s'
                    file_path = f"{folder_name}/{int(content_id)}/{full_version['filename']}"
                    MediaFile.objects.create(
                        file_path=file_path,
                        original_filename=filename[:255],
                        file_size=full_version['size'],
                        content_type_str=content_type,
                        content_id=int(content_id),
                    )
            except Exception as mf_error:
                logger.error('Failed to create MediaFile record: %s', mf_error)

            return Response({
                'status': 'success',
                'uploaded_images': upload_results,
                'original_filename': filename,
                'message': f'Successfully uploaded {len(upload_results)} image versions',
            })
        except Exception as exc:
            logger.error('Error optimizing and uploading image: %s', exc)
            return Response(
                {'error': 'Image optimization and upload failed.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class MediaFileViewSet(viewsets.ModelViewSet):
    """API viewset for the global Media Library (restricted to admin/staff)."""

    queryset = MediaFile.objects.all().order_by('-created_at')
    serializer_class = MediaFileSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAdminOrStaff]

    def list(self, request, *args, **kwargs):
        content_type_str = request.query_params.get('content_type', None)
        queryset = self.get_queryset()

        if content_type_str:
            queryset = queryset.filter(content_type_str=content_type_str)

        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)


class UserImageViewSet(viewsets.ViewSet):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def _is_owner_or_staff(self, user, image: Image) -> bool:
        if user.is_staff or user.is_superuser or hasattr(user, 'staff_profile'):
            return True
        model_name = getattr(getattr(image, 'content_type', None), 'model', '')
        if model_name in ('user', 'profile') and image.object_id == user.id:
            return True
        return False

    def list(self, request):
        object_id = request.query_params.get('object_id')
        content_type = request.query_params.get('content_type')

        queryset = Image.objects.all()
        if not (request.user.is_staff or request.user.is_superuser):
            queryset = queryset.filter(object_id=request.user.id)
        elif object_id:
            queryset = queryset.filter(object_id=object_id)

        if content_type:
            queryset = queryset.filter(content_type=content_type)

        serializer = UserImageSerializer(queryset, many=True)
        return Response(serializer.data)

    def create(self, request):
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if not (request.user.is_staff or request.user.is_superuser):
            data['object_id'] = request.user.id
        serializer = UserImageSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

    def retrieve(self, request, pk=None):
        image = get_object_or_404(Image, pk=pk)
        if not self._is_owner_or_staff(request.user, image):
            raise PermissionDenied('You do not have access to this image.')
        serializer = UserImageSerializer(image)
        return Response(serializer.data)

    def destroy(self, request, pk=None):
        image = get_object_or_404(Image, pk=pk)
        if not self._is_owner_or_staff(request.user, image):
            raise PermissionDenied('You can only delete your own images.')
        image.delete()
        return Response(status=204)

    @action(detail=True, methods=['patch'], url_path='update')
    def update_user_image(self, request, pk=None):
        image = get_object_or_404(Image, pk=pk)
        if not self._is_owner_or_staff(request.user, image):
            raise PermissionDenied('You can only update your own images.')

        update_fields = request.data if isinstance(request.data, dict) else {}
        if not update_fields:
            return Response({'error': 'No fields to update'}, status=status.HTTP_400_BAD_REQUEST)

        updated_fields = []
        for field, value in update_fields.items():
            if field not in ALLOWED_IMAGE_UPDATE_FIELDS or not hasattr(image, field):
                return Response(
                    {'error': f"Field '{field}' cannot be updated."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            setattr(image, field, value)
            updated_fields.append(field)

        if updated_fields:
            image.save(update_fields=updated_fields)
        return Response({'status': 'Image updated'})