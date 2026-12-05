import re
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
from django.core.validators import URLValidator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework import serializers
from .models import Employee, Department, JobTitle
from authentication.models import User
from authentication.serializers import validate_password_strength

VALID_ROLES = ('employee', 'hr')
VALID_STATUSES = ('Active', 'On Leave', 'Inactive')
VALID_EMPLOYMENT_TYPES = ('Full-Time', 'Part-Time', 'Contract', 'Intern')
NAME_PATTERN = re.compile(r"^[A-Za-z\s.'-]+$")
PHONE_CHARS_PATTERN = re.compile(r"^\+?[\d\s\-\(\)]+$")
_url_validator = URLValidator(schemes=['http', 'https'])


class EmployeeSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, allow_blank=False)

    class Meta:
        model = Employee
        fields = '__all__'
        extra_kwargs = {
            'name': {'required': True, 'allow_blank': False},
            'email': {'required': True, 'allow_blank': False},
            'job_title': {'required': True, 'allow_blank': False},
            'department': {'required': True, 'allow_blank': False},
            'role': {'required': True, 'allow_blank': False},
            'phone': {'required': True, 'allow_blank': False},
            'location': {'required': True, 'allow_blank': False},
            'join_date': {'required': True, 'allow_null': False},
            'salary': {'required': True},
        }

    def validate_password(self, value):
        return validate_password_strength(value)

    def validate_name(self, value):
        val = str(value or '').strip()
        if not val:
            raise serializers.ValidationError("Full name is required and cannot be blank.")
        if len(val) < 2 or len(val) > 100:
            raise serializers.ValidationError("Full name must be between 2 and 100 characters.")
        if not NAME_PATTERN.match(val):
            raise serializers.ValidationError("Full name can only contain letters, spaces, periods, apostrophes, and hyphens.")
        return val

    def validate_email(self, value):
        val = str(value or '').strip().lower()
        if not val:
            raise serializers.ValidationError("Email is required.")
        qs = Employee.objects.filter(email__iexact=val)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("An employee with this email already exists.")
        return val

    def validate_job_title(self, value):
        val = str(value or '').strip()
        if not val:
            raise serializers.ValidationError("Job title is required and cannot be blank.")
        if len(val) < 2 or len(val) > 100:
            raise serializers.ValidationError("Job title must be between 2 and 100 characters.")
        return val

    def validate_department(self, value):
        val = str(value or '').strip()
        if not val:
            raise serializers.ValidationError("Department is required and cannot be blank.")
        if len(val) < 2 or len(val) > 100:
            raise serializers.ValidationError("Department must be between 2 and 100 characters.")
        return val

    def validate_role(self, value):
        val = str(value or '').strip().lower()
        if val not in VALID_ROLES:
            raise serializers.ValidationError(f"Role must be one of: {', '.join(VALID_ROLES)}.")
        return val

    def validate_status(self, value):
        val = str(value or '').strip()
        if val not in VALID_STATUSES:
            raise serializers.ValidationError(f"Status must be one of: {', '.join(VALID_STATUSES)}.")
        return val

    def validate_employment_type(self, value):
        val = str(value or '').strip()
        if val not in VALID_EMPLOYMENT_TYPES:
            raise serializers.ValidationError(f"Employment type must be one of: {', '.join(VALID_EMPLOYMENT_TYPES)}.")
        return val

    def validate_phone(self, value):
        val = str(value or '').strip()
        if not val:
            raise serializers.ValidationError("Phone number is required.")
        if not PHONE_CHARS_PATTERN.match(val):
            raise serializers.ValidationError("Phone number contains invalid characters. Use only digits, spaces, +, -, and parentheses.")
        digits = re.sub(r'\D', '', val)
        if len(digits) < 7 or len(digits) > 15:
            raise serializers.ValidationError("Please provide a valid phone number (7 to 15 digits).")
        return val

    def validate_location(self, value):
        val = str(value or '').strip()
        if not val:
            raise serializers.ValidationError("Location is required and cannot be blank.")
        if len(val) < 2 or len(val) > 100:
            raise serializers.ValidationError("Location must be between 2 and 100 characters.")
        return val

    def validate_manager(self, value):
        if value is None:
            return value
        val = str(value).strip()
        if len(val) > 100:
            raise serializers.ValidationError("Manager name cannot exceed 100 characters.")
        return val

    def validate_salary(self, value):
        if value is None or int(value) <= 0:
            raise serializers.ValidationError("Annual salary must be a positive number greater than 0.")
        if int(value) > 1_000_000_000:
            raise serializers.ValidationError("Annual salary exceeds the maximum allowed limit.")
        return int(value)

    def validate_pf(self, value):
        if value is None or value == '':
            return 0
        try:
            dec = Decimal(str(value))
        except (InvalidOperation, ValueError):
            raise serializers.ValidationError("PF must be a valid number.")
        if dec < 0:
            raise serializers.ValidationError("PF cannot be negative.")
        if dec > Decimal('9999999999.99'):
            raise serializers.ValidationError("PF exceeds the maximum allowed limit.")
        return value

    def validate_esi(self, value):
        if value is None or value == '':
            return 0
        try:
            dec = Decimal(str(value))
        except (InvalidOperation, ValueError):
            raise serializers.ValidationError("ESI must be a valid number.")
        if dec < 0:
            raise serializers.ValidationError("ESI cannot be negative.")
        if dec > Decimal('9999999999.99'):
            raise serializers.ValidationError("ESI exceeds the maximum allowed limit.")
        return value

    def validate_join_date(self, value):
        if not value:
            raise serializers.ValidationError("Joining date is required.")
        if value < date(1950, 1, 1):
            raise serializers.ValidationError("Joining date cannot be earlier than 1950-01-01.")
        if value > timezone.localdate() + timedelta(days=366):
            raise serializers.ValidationError("Joining date cannot be more than 1 year in the future.")
        return value

    @staticmethod
    def _validate_media_url(value, label):
        if not value:
            return value
        val = str(value).strip()
        if val.startswith('/media/'):
            return val
        try:
            _url_validator(val)
        except DjangoValidationError:
            raise serializers.ValidationError(f"{label} must be a valid http/https URL or uploaded media path.")
        return val

    def validate_avatar(self, value):
        return self._validate_media_url(value, "Avatar")

    def validate_cv_image(self, value):
        return self._validate_media_url(value, "CV / Resume image")

    def validate_bank_details_image(self, value):
        return self._validate_media_url(value, "Bank details image")

    def validate(self, attrs):
        request = self.context.get('request')
        if request and hasattr(request, 'user') and request.user.is_authenticated:
            user = request.user
            is_admin = getattr(user, 'is_hr_admin', False) or getattr(user, 'is_superuser', False)
            is_hr = getattr(user, 'role', '') == 'hr' or is_admin

            if 'avatar' in attrs and not is_hr:
                if self.instance and attrs.get('avatar') != self.instance.avatar:
                    raise serializers.ValidationError({"avatar": "Only HR administrators can change profile pictures for employees."})
                elif not self.instance and attrs.get('avatar'):
                    raise serializers.ValidationError({"avatar": "Only HR administrators can change profile pictures for employees."})

            target_role = attrs.get('role', getattr(self.instance, 'role', 'employee') if self.instance else 'employee')
            target_is_hr_admin = attrs.get('is_hr_admin', getattr(self.instance, 'is_hr_admin', False) if self.instance else False)
            is_target_hr = (target_role == 'hr') or bool(target_is_hr_admin)

            if not self.instance:
                # Creating new employee/account
                if not is_hr:
                    raise serializers.ValidationError({"detail": "You do not have permission to create employees."})
                if is_target_hr and not is_admin:
                    raise serializers.ValidationError({"role": "Only HR administrators can create new HR accounts."})
            else:
                # Updating existing employee
                old_role = getattr(self.instance, 'role', 'employee')
                old_is_hr_admin = getattr(self.instance, 'is_hr_admin', False)
                if ((target_role == 'hr' and old_role != 'hr') or (target_is_hr_admin and not old_is_hr_admin)) and not is_admin:
                    raise serializers.ValidationError({"role": "Only HR administrators can assign HR roles or privileges."})

        return super().validate(attrs)

    def create(self, validated_data):
        password = validated_data.pop('password', None) or 'password123'
        role = validated_data.get('role', 'employee')
        if 'is_hr_admin' in validated_data:
            is_hr_admin = bool(validated_data['is_hr_admin'])
        else:
            is_hr_admin = (role == 'hr')
        validated_data['is_hr_admin'] = is_hr_admin

        # Auto-generate ID if missing
        emp_id = validated_data.get('id')
        if not emp_id:
            existing_ids = Employee.objects.values_list('id', flat=True)
            max_num = 0
            for eid in existing_ids:
                m = re.search(r'(\d+)', eid)
                if m:
                    max_num = max(max_num, int(m.group(1)))
            emp_id = f"EMP-{max_num + 1:03d}"
            validated_data['id'] = emp_id

        # Assign salary structure if not provided
        if not validated_data.get('salary_structure_id'):
            validated_data['salary_structure_id'] = 'STR-002' if is_hr_admin else 'STR-001'

        # Assign default leave balances if not provided
        if not validated_data.get('leave_balances'):
            validated_data['leave_balances'] = {
                'annual': {'total': 20, 'used': 0},
                'sick': {'total': 10, 'used': 0},
                'casual': {'total': 5, 'used': 0}
            }

        if not validated_data.get('biometric_ref') and emp_id:
            validated_data['biometric_ref'] = f"BIO-{emp_id}"

        # Calculate PF as 12% of monthly salary if not provided
        if 'pf' not in validated_data or validated_data.get('pf') in (None, ''):
            sal = Decimal(str(validated_data.get('salary') or 0))
            validated_data['pf'] = (sal / Decimal('12') * Decimal('0.12')).quantize(Decimal('0.01'))

        # Create or link associated User account
        email = validated_data.get('email')
        user = validated_data.get('user')
        if not user and email:
            existing_user = User.objects.filter(email__iexact=email).first()
            if existing_user:
                user = existing_user
                user.role = role
                user.is_hr_admin = is_hr_admin
                user.employee_id = emp_id
                user.is_staff = is_hr_admin
                if password:
                    user.set_password(password)
                user.save()
            else:
                user_prefix = 'HR' if is_hr_admin else 'EMP'
                m = re.search(r'(\d+)', emp_id)
                numeric_part = m.group(1) if m else '001'
                user_id = f"USR-{user_prefix}-{numeric_part}"
                counter = 1
                candidate_uid = user_id
                while User.objects.filter(id=candidate_uid).exists():
                    candidate_uid = f"{user_id}-{counter}"
                    counter += 1

                user = User.objects.create_user(
                    id=candidate_uid,
                    email=email,
                    password=password,
                    role=role,
                    is_hr_admin=is_hr_admin,
                    employee_id=emp_id,
                    is_staff=is_hr_admin
                )
            validated_data['user'] = user

        return super().create(validated_data)

    def update(self, instance, validated_data):
        instance = super().update(instance, validated_data)
        user = instance.user or User.objects.filter(employee_id=instance.id).first() or User.objects.filter(email=instance.email).first()
        if user:
            updated_fields = []
            if 'role' in validated_data:
                user.role = validated_data['role']
                updated_fields.append('role')
            if 'is_hr_admin' in validated_data:
                user.is_hr_admin = validated_data['is_hr_admin']
                user.is_staff = validated_data['is_hr_admin']
                updated_fields.extend(['is_hr_admin', 'is_staff'])
            if 'email' in validated_data:
                user.email = validated_data['email']
                updated_fields.append('email')
            if 'status' in validated_data:
                user.is_active = (validated_data['status'] == 'Active')
                updated_fields.append('is_active')
            if updated_fields:
                user.save(update_fields=list(set(updated_fields)))
        return instance


class JobTitleSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobTitle
        fields = ['id', 'department', 'title', 'has_reporting_manager', 'created_at']
        read_only_fields = ['id', 'created_at']

    def validate_title(self, value):
        val = str(value or '').strip()
        if not val:
            raise serializers.ValidationError("Job title is required and cannot be blank.")
        if len(val) < 2 or len(val) > 100:
            raise serializers.ValidationError("Job title must be between 2 and 100 characters.")
        return val

    def validate(self, attrs):
        department = attrs.get('department') or (self.instance.department if self.instance else None)
        title = attrs.get('title') or (self.instance.title if self.instance else None)
        if department and title:
            qs = JobTitle.objects.filter(department=department, title__iexact=title)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError({"title": f"Job title '{title}' already exists in {department.name}."})
        return super().validate(attrs)

    def update(self, instance, validated_data):
        old_title = instance.title
        old_dept_name = instance.department.name
        updated = super().update(instance, validated_data)
        if updated.title != old_title:
            Employee.objects.filter(department=old_dept_name, job_title=old_title).update(job_title=updated.title)
        return updated


class DepartmentSerializer(serializers.ModelSerializer):
    job_titles = JobTitleSerializer(many=True, read_only=True)

    class Meta:
        model = Department
        fields = ['id', 'name', 'description', 'job_titles', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate_name(self, value):
        val = str(value or '').strip()
        if not val:
            raise serializers.ValidationError("Department name is required and cannot be blank.")
        if len(val) < 2 or len(val) > 100:
            raise serializers.ValidationError("Department name must be between 2 and 100 characters.")
        qs = Department.objects.filter(name__iexact=val)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A department with this name already exists.")
        return val

    def validate_description(self, value):
        val = str(value or '').strip()
        if len(val) > 1000:
            raise serializers.ValidationError("Description cannot exceed 1000 characters.")
        return val

    def update(self, instance, validated_data):
        old_name = instance.name
        updated = super().update(instance, validated_data)
        if updated.name != old_name:
            Employee.objects.filter(department=old_name).update(department=updated.name)
        return updated

