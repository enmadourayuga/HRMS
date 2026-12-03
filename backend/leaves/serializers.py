from rest_framework import serializers
from employees.models import Employee
from .models import LeaveRequest

VALID_LEAVE_TYPES = ('Annual', 'Sick', 'Casual', 'Maternity', 'Paternity', 'Unpaid')
VALID_LEAVE_STATUSES = ('Pending', 'Approved', 'Rejected', 'Cancelled')


class LeaveRequestSerializer(serializers.ModelSerializer):
    employee_id = serializers.PrimaryKeyRelatedField(
        source='employee', queryset=Employee.objects.all()
    )
    employee_name = serializers.CharField(source='employee.name', read_only=True)

    class Meta:
        model = LeaveRequest
        fields = [
            'id', 'employee_id', 'employee_name', 'department', 'leave_type',
            'start_date', 'end_date', 'days', 'reason', 'status',
            'applied_on', 'reviewed_by', 'review_comment', 'created_at',
        ]

    def validate_leave_type(self, value):
        val = str(value or '').strip()
        lookup = {lt.lower(): lt for lt in VALID_LEAVE_TYPES}
        if val.lower() not in lookup:
            raise serializers.ValidationError(
                f"Leave type must be one of: {', '.join(VALID_LEAVE_TYPES)}."
            )
        return lookup[val.lower()]

    def validate_status(self, value):
        val = str(value or '').strip()
        if val not in VALID_LEAVE_STATUSES:
            raise serializers.ValidationError(
                f"Status must be one of: {', '.join(VALID_LEAVE_STATUSES)}."
            )
        return val

    def validate_days(self, value):
        if value is None or int(value) < 1 or int(value) > 365:
            raise serializers.ValidationError("Leave duration must be between 1 and 365 days.")
        return int(value)

    def validate_reason(self, value):
        if value is None:
            return value
        val = str(value).strip()
        if len(val) > 1000:
            raise serializers.ValidationError("Reason cannot exceed 1000 characters.")
        return val

    def validate_review_comment(self, value):
        if value is None:
            return value
        val = str(value).strip()
        if len(val) > 1000:
            raise serializers.ValidationError("Review comment cannot exceed 1000 characters.")
        return val

    def validate(self, attrs):
        start_date = attrs.get('start_date', getattr(self.instance, 'start_date', None))
        end_date = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({'end_date': 'End date cannot be earlier than start date.'})
        return super().validate(attrs)
