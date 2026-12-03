import re
from django.utils import timezone
from rest_framework import serializers
from employees.models import Employee
from .models import AttendanceRecord

VALID_ATTENDANCE_STATUSES = (
    'Present', 'Absent', 'Half Day', 'Late', 'On Leave', 'Holiday', 'Weekend'
)
TIME_PATTERN = re.compile(r'^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$', re.IGNORECASE)


def _validate_time_string(value, field_label):
    if value is None or str(value).strip() == '':
        return None
    val = str(value).strip()
    match = TIME_PATTERN.match(val)
    if not match:
        raise serializers.ValidationError(f"{field_label} must be a valid time (e.g. '09:00 AM' or '09:00').")
    hour = int(match.group(1))
    minute = int(match.group(2))
    second = int(match.group(3)) if match.group(3) else 0
    ampm = match.group(4)
    if ampm:
        if hour < 1 or hour > 12:
            raise serializers.ValidationError(f"{field_label} hour must be between 1 and 12 when using AM/PM.")
    elif hour < 0 or hour > 23:
        raise serializers.ValidationError(f"{field_label} hour must be between 0 and 23.")
    if minute < 0 or minute > 59 or second < 0 or second > 59:
        raise serializers.ValidationError(f"{field_label} minutes/seconds must be between 00 and 59.")
    return val


class AttendanceRecordSerializer(serializers.ModelSerializer):
    employee_id = serializers.PrimaryKeyRelatedField(
        source='employee', queryset=Employee.objects.all()
    )
    employee_name = serializers.CharField(source='employee.name', read_only=True)

    class Meta:
        model = AttendanceRecord
        fields = [
            'id', 'employee_id', 'employee_name', 'date', 'clock_in',
            'clock_out', 'status', 'total_hours', 'is_validated',
            'validated_by', 'validated_at',
        ]

    def validate_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("Attendance date cannot be in the future.")
        return value

    def validate_status(self, value):
        val = str(value or '').strip()
        if val not in VALID_ATTENDANCE_STATUSES:
            raise serializers.ValidationError(
                f"Status must be one of: {', '.join(VALID_ATTENDANCE_STATUSES)}."
            )
        return val

    def validate_clock_in(self, value):
        return _validate_time_string(value, "Clock in")

    def validate_clock_out(self, value):
        return _validate_time_string(value, "Clock out")

    def validate_total_hours(self, value):
        if value is None:
            return 0.0
        if value < 0 or value > 24:
            raise serializers.ValidationError("Total hours must be between 0 and 24.")
        return value
