import re
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User

VALID_ROLES = ('employee', 'hr')


def validate_password_strength(value):
    """Enforce industry-standard password rules (8-128 chars, letter + digit, no outer whitespace)."""
    if value is None:
        return value
    raw = str(value)
    if raw != raw.strip() or not raw.strip():
        raise serializers.ValidationError("Password cannot be blank or have leading/trailing spaces.")
    if len(raw) < 8 or len(raw) > 128:
        raise serializers.ValidationError("Password must be between 8 and 128 characters.")
    if not re.search(r'[A-Za-z]', raw) or not re.search(r'\d', raw):
        raise serializers.ValidationError("Password must include at least one letter and one number.")
    return raw


class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, allow_blank=False)

    class Meta:
        model = User
        fields = ['id', 'email', 'password', 'role', 'is_hr_admin', 'employee_id', 'is_active', 'is_staff']
        extra_kwargs = {
            'id': {'required': False},
        }

    def validate_email(self, value):
        val = str(value or '').strip().lower()
        if not val:
            raise serializers.ValidationError("Email is required.")
        qs = User.objects.filter(email__iexact=val)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return val

    def validate_role(self, value):
        val = str(value or '').strip().lower()
        if val not in VALID_ROLES:
            raise serializers.ValidationError(f"Role must be one of: {', '.join(VALID_ROLES)}.")
        return val

    def validate_password(self, value):
        return validate_password_strength(value)

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        if not password:
            raise serializers.ValidationError({'password': 'Password is required when creating a user.'})
        if not validated_data.get('id'):
            prefix = 'HR' if validated_data.get('role') == 'hr' or validated_data.get('is_hr_admin') else 'EMP'
            counter = 1
            candidate = f"USR-{prefix}-{counter:03d}"
            while User.objects.filter(id=candidate).exists():
                counter += 1
                candidate = f"USR-{prefix}-{counter:03d}"
            validated_data['id'] = candidate
        return User.objects.create_user(password=password, **validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        email = attrs.get(self.username_field)
        if isinstance(email, str):
            attrs[self.username_field] = email.strip().lower()
        data = super().validate(attrs)
        data['user'] = {
            'id': self.user.id,
            'email': self.user.email,
            'role': self.user.role,
            'is_hr_admin': self.user.is_hr_admin,
            'employee_id': self.user.employee_id,
        }
        return data
