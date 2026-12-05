import os
import time
import uuid
from django.conf import settings
from django.core.files.storage import default_storage
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from authentication.models import User
from .models import Employee, Department, JobTitle
from .serializers import EmployeeSerializer, DepartmentSerializer, JobTitleSerializer

class EmployeeViewSet(viewsets.ModelViewSet):
    queryset = Employee.objects.all()
    serializer_class = EmployeeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def create(self, request, *args, **kwargs):
        user = request.user
        is_admin = getattr(user, 'is_hr_admin', False) or getattr(user, 'is_superuser', False)
        is_hr = getattr(user, 'role', '') == 'hr' or is_admin

        if not is_hr:
            return Response({'detail': 'You do not have permission to create employees.'}, status=status.HTTP_403_FORBIDDEN)

        target_role = request.data.get('role', 'employee')
        target_is_hr_admin = request.data.get('is_hr_admin', False)
        is_target_hr = (target_role == 'hr') or bool(target_is_hr_admin)

        if is_target_hr and not is_admin:
            return Response({'detail': 'Only HR administrators can create new HR accounts.'}, status=status.HTTP_403_FORBIDDEN)

        return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        user = request.user
        is_admin = getattr(user, 'is_hr_admin', False) or getattr(user, 'is_superuser', False)
        is_hr = getattr(user, 'role', '') == 'hr' or is_admin

        if not is_hr:
            return Response({'detail': 'Employees are not allowed to edit their information.'}, status=status.HTTP_403_FORBIDDEN)

        target_role = request.data.get('role')
        target_is_hr_admin = request.data.get('is_hr_admin')

        if (target_role == 'hr' or target_is_hr_admin) and not is_admin:
            instance = self.get_object()
            if instance.role != 'hr' or not instance.is_hr_admin:
                return Response({'detail': 'Only HR administrators can assign HR roles or privileges.'}, status=status.HTTP_403_FORBIDDEN)

        if 'avatar' in request.data and not (user.role == 'hr' or user.is_hr_admin):
            return Response({'error': 'Only HR administrators can change profile pictures for employees.'}, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        user = request.user
        is_admin = getattr(user, 'is_hr_admin', False) or getattr(user, 'is_superuser', False)
        is_hr = getattr(user, 'role', '') == 'hr' or is_admin

        if not is_hr:
            return Response({'detail': 'Employees are not allowed to edit their information.'}, status=status.HTTP_403_FORBIDDEN)

        target_role = request.data.get('role')
        target_is_hr_admin = request.data.get('is_hr_admin')

        if (target_role == 'hr' or target_is_hr_admin) and not is_admin:
            instance = self.get_object()
            if instance.role != 'hr' or not instance.is_hr_admin:
                return Response({'detail': 'Only HR administrators can assign HR roles or privileges.'}, status=status.HTTP_403_FORBIDDEN)

        if 'avatar' in request.data and not (user.role == 'hr' or user.is_hr_admin):
            return Response({'error': 'Only HR administrators can change profile pictures for employees.'}, status=status.HTTP_403_FORBIDDEN)
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        user = request.user
        is_admin = getattr(user, 'is_hr_admin', False) or getattr(user, 'is_superuser', False)
        is_hr = getattr(user, 'role', '') == 'hr' or is_admin

        if not is_hr:
            return Response({'detail': 'Employees are not allowed to delete employee records.'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)

    def perform_update(self, serializer):
        instance = serializer.save()
        if 'status' in serializer.validated_data:
            user = instance.user or User.objects.filter(employee_id=instance.id).first() or User.objects.filter(email=instance.email).first()
            if user:
                user.is_active = (instance.status == 'Active')
                user.save(update_fields=['is_active'])

    @action(detail=True, methods=['post'])
    def toggle_status(self, request, pk=None):
        if not (request.user.role == 'hr' or request.user.is_hr_admin):
            return Response({'error': 'Only HR administrators can change account status.'}, status=status.HTTP_403_FORBIDDEN)

        employee = self.get_object()

        # Prevent HR administrator from deactivating their own account
        if (employee.email == request.user.email or employee.id == request.user.employee_id) and employee.status == 'Active':
            return Response({'error': 'You cannot deactivate your own HR administrator account.'}, status=status.HTTP_400_BAD_REQUEST)

        new_status = 'Inactive' if employee.status == 'Active' else 'Active'
        employee.status = new_status
        employee.save(update_fields=['status'])

        user = employee.user or User.objects.filter(employee_id=employee.id).first() or User.objects.filter(email=employee.email).first()
        if user:
            user.is_active = (new_status == 'Active')
            user.save(update_fields=['is_active'])

        return Response({
            'id': employee.id,
            'name': employee.name,
            'status': employee.status,
            'is_active': (new_status == 'Active')
        }, status=status.HTTP_200_OK)

    @staticmethod
    def _has_valid_image_signature(file_obj):
        """Verify binary magic bytes match a supported image format (JPEG, PNG, GIF, WEBP)."""
        try:
            pos = file_obj.tell()
        except Exception:
            pos = 0
        try:
            header = file_obj.read(12)
        finally:
            try:
                file_obj.seek(pos)
            except Exception:
                pass
        if not header or len(header) < 6:
            return False
        if header[:3] == b'\xff\xd8\xff':
            return True  # JPEG
        if header[:8] == b'\x89PNG\r\n\x1a\n':
            return True  # PNG
        if header[:6] in (b'GIF87a', b'GIF89a'):
            return True  # GIF
        if len(header) >= 12 and header[:4] == b'RIFF' and header[8:12] == b'WEBP':
            return True  # WEBP
        return False

    @classmethod
    def _validate_image_file(cls, file_obj):
        allowed_exts = ('.jpg', '.jpeg', '.png', '.gif', '.webp')
        allowed_mimes = ('image/jpeg', 'image/png', 'image/gif', 'image/webp')
        max_size = 5 * 1024 * 1024  # 5 MB

        file_size = getattr(file_obj, 'size', 0) or 0
        if file_size <= 0:
            return None, 'Uploaded image file is empty.'
        if file_size > max_size:
            return None, 'Image file size must not exceed 5 MB.'

        ext = os.path.splitext(os.path.basename(file_obj.name or ''))[1].lower()
        if ext not in allowed_exts:
            return None, 'Unsupported image format. Allowed formats: JPG, JPEG, PNG, GIF, WEBP.'
        content_type = (getattr(file_obj, 'content_type', '') or '').lower()
        if content_type and content_type not in allowed_mimes:
            return None, 'Invalid image MIME type. Allowed types: image/jpeg, image/png, image/gif, image/webp.'
        if not cls._has_valid_image_signature(file_obj):
            return None, 'Invalid or corrupted image file. File content does not match a valid JPG, PNG, GIF, or WEBP image.'
        return ext, None

    @classmethod
    def _validate_avatar_file(cls, file_obj):
        return cls._validate_image_file(file_obj)

    @action(detail=False, methods=['post'], parser_classes=[MultiPartParser, FormParser])
    def upload_avatar(self, request):
        if not (request.user.role == 'hr' or request.user.is_hr_admin):
            return Response({'error': 'Only HR administrators can change profile pictures for employees.'}, status=status.HTTP_403_FORBIDDEN)

        file_obj = request.FILES.get('avatar')
        if not file_obj:
            return Response({'error': 'No avatar file provided'}, status=status.HTTP_400_BAD_REQUEST)

        ext, err = self._validate_avatar_file(file_obj)
        if err:
            return Response({'error': err}, status=status.HTTP_400_BAD_REQUEST)

        avatar_dir = os.path.join(settings.MEDIA_ROOT, 'avatars')
        os.makedirs(avatar_dir, exist_ok=True)

        filename = f"avatar_{int(time.time() * 1000)}{ext}"
        rel_path = os.path.join('avatars', filename)
        saved_path = default_storage.save(rel_path, file_obj)

        avatar_url = request.build_absolute_uri(f"{settings.MEDIA_URL}{saved_path.replace(os.sep, '/')}")
        return Response({'avatar_url': avatar_url}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], parser_classes=[MultiPartParser, FormParser])
    def update_avatar(self, request, pk=None):
        if not (request.user.role == 'hr' or request.user.is_hr_admin):
            return Response({'error': 'Only HR administrators can change profile pictures for employees.'}, status=status.HTTP_403_FORBIDDEN)

        employee = self.get_object()
        file_obj = request.FILES.get('avatar')
        if not file_obj:
            return Response({'error': 'No avatar file provided'}, status=status.HTTP_400_BAD_REQUEST)

        ext, err = self._validate_avatar_file(file_obj)
        if err:
            return Response({'error': err}, status=status.HTTP_400_BAD_REQUEST)

        avatar_dir = os.path.join(settings.MEDIA_ROOT, 'avatars')
        os.makedirs(avatar_dir, exist_ok=True)

        filename = f"emp_{employee.id}_{int(time.time())}{ext}"
        rel_path = os.path.join('avatars', filename)
        saved_path = default_storage.save(rel_path, file_obj)

        avatar_url = request.build_absolute_uri(f"{settings.MEDIA_URL}{saved_path.replace(os.sep, '/')}")
        employee.avatar = avatar_url
        employee.save(update_fields=['avatar'])

        return Response({'avatar': employee.avatar}, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], parser_classes=[MultiPartParser, FormParser])
    def upload_document(self, request):
        if not (request.user.role == 'hr' or request.user.is_hr_admin or request.user.is_superuser):
            return Response({'error': 'Only HR administrators can upload employee documents.'}, status=status.HTTP_403_FORBIDDEN)

        doc_type = (request.data.get('doc_type') or '').strip().lower()
        if doc_type not in ('cv', 'bank_details'):
            return Response({'error': 'Invalid document type. Must be "cv" or "bank_details".'}, status=status.HTTP_400_BAD_REQUEST)

        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({'error': 'No document image file provided.'}, status=status.HTTP_400_BAD_REQUEST)

        ext, err = self._validate_image_file(file_obj)
        if err:
            return Response({'error': err}, status=status.HTTP_400_BAD_REQUEST)

        doc_dir = os.path.join(settings.MEDIA_ROOT, 'documents', doc_type)
        os.makedirs(doc_dir, exist_ok=True)

        filename = f"{doc_type}_{int(time.time() * 1000)}_{uuid.uuid4().hex[:8]}{ext}"
        rel_path = os.path.join('documents', doc_type, filename)
        saved_path = default_storage.save(rel_path, file_obj)

        doc_url = request.build_absolute_uri(f"{settings.MEDIA_URL}{saved_path.replace(os.sep, '/')}")
        return Response({'url': doc_url, 'doc_type': doc_type}, status=status.HTTP_200_OK)


class IsHRForWrite(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return (
            getattr(request.user, 'role', '') == 'hr'
            or getattr(request.user, 'is_hr_admin', False)
            or getattr(request.user, 'is_superuser', False)
        )


class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.prefetch_related('job_titles').all()
    serializer_class = DepartmentSerializer
    permission_classes = [IsHRForWrite]


class JobTitleViewSet(viewsets.ModelViewSet):
    queryset = JobTitle.objects.select_related('department').all()
    serializer_class = JobTitleSerializer
    permission_classes = [IsHRForWrite]

    def get_queryset(self):
        qs = super().get_queryset()
        dept_id = self.request.query_params.get('department')
        if dept_id:
            qs = qs.filter(department_id=dept_id)
        return qs
