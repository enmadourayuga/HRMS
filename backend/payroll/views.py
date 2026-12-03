from django.db import models
from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from .models import PayrollEntry, AdvanceSalaryRequest, get_next_month_year
from .serializers import (
    PayrollEntrySerializer,
    AdvanceSalaryRequestSerializer,
    apply_approved_advances_to_payslip,
)
from employees.models import Employee
from notifications import push_notification
from authentication.models import User


def _is_hr_user(user):
    return bool(
        user
        and user.is_authenticated
        and (
            getattr(user, 'role', None) == 'hr'
            or getattr(user, 'is_hr_admin', False)
            or getattr(user, 'is_superuser', False)
        )
    )


class PayrollEntryViewSet(viewsets.ModelViewSet):
    queryset = PayrollEntry.objects.select_related('employee').all()
    serializer_class = PayrollEntrySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if not user or not user.is_authenticated:
            return qs.none()
        if _is_hr_user(user):
            return qs
        filters = models.Q(employee__user=user)
        if getattr(user, 'employee_id', None):
            filters |= models.Q(employee_id=user.employee_id)
        return qs.filter(filters)

    def create(self, request, *args, **kwargs):
        if not _is_hr_user(request.user):
            return Response(
                {'detail': 'Only HR users can create payslips.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        if not _is_hr_user(request.user):
            return Response(
                {'detail': 'Only HR users can update or approve payslips.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if not _is_hr_user(request.user):
            return Response(
                {'detail': 'Only HR users can update or approve payslips.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if not _is_hr_user(request.user):
            return Response(
                {'detail': 'Only HR users can delete payslips.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().destroy(request, *args, **kwargs)

    def perform_update(self, serializer):
        old_status = self.get_object().status
        instance = serializer.save()

        # Send live notification when payslip status changes
        if old_status != instance.status and instance.status in ('Approved', 'Paid', 'Rejected'):
            emp = instance.employee
            target_user_id = emp.user_id if emp else None
            if not target_user_id and emp:
                u = User.objects.filter(employee_id=emp.id).first() or User.objects.filter(email=emp.email).first()
                if u:
                    target_user_id = u.id

            if target_user_id:
                push_notification(
                    user_id=target_user_id,
                    event_type=f'payslip_{instance.status.lower()}',
                    message=f"Your payslip for {instance.month} {instance.year} has been {instance.status.lower()}.",
                    data={
                        'payslip_id': instance.id,
                        'month': instance.month,
                        'year': instance.year,
                        'status': instance.status,
                        'net_pay': str(instance.net_pay),
                    }
                )


def _resolve_employee_for_user(user):
    if not user or not user.is_authenticated:
        return None
    emp = Employee.objects.filter(user=user).first()
    if emp:
        return emp
    if getattr(user, 'employee_id', None):
        emp = Employee.objects.filter(id=user.employee_id).first()
        if emp:
            return emp
    return Employee.objects.filter(email=user.email).first()


def _resolve_user_id_for_employee(emp):
    if not emp:
        return None
    if emp.user_id:
        return emp.user_id
    u = User.objects.filter(employee_id=emp.id).first() or User.objects.filter(email=emp.email).first()
    return u.id if u else None


class AdvanceSalaryRequestViewSet(viewsets.ModelViewSet):
    queryset = AdvanceSalaryRequest.objects.select_related('employee', 'applied_payslip').all()
    serializer_class = AdvanceSalaryRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if not user or not user.is_authenticated:
            return qs.none()
        if _is_hr_user(user):
            return qs
        filters = models.Q(employee__user=user)
        if getattr(user, 'employee_id', None):
            filters |= models.Q(employee_id=user.employee_id)
        return qs.filter(filters)

    def create(self, request, *args, **kwargs):
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        is_hr = _is_hr_user(request.user)
        current_emp = _resolve_employee_for_user(request.user)

        if not is_hr:
            requested_emp_id = data.get('employee_id')
            if requested_emp_id and (not current_emp or str(requested_emp_id) != str(current_emp.id)):
                return Response(
                    {'detail': 'You can only request advance salary for yourself.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if not current_emp:
                return Response(
                    {'detail': 'No employee profile found for your account.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            data['employee_id'] = current_emp.id
        elif not data.get('employee_id'):
            if not current_emp:
                return Response(
                    {'detail': 'employee_id is required.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            data['employee_id'] = current_emp.id

        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()

        hr_users = User.objects.filter(models.Q(role='hr') | models.Q(is_hr_admin=True))
        for hr_u in hr_users:
            if hr_u.id != getattr(request.user, 'id', None):
                push_notification(
                    user_id=hr_u.id,
                    event_type='advance_salary_requested',
                    message=(
                        f"{instance.employee.name} requested an advance salary of "
                        f"₹{instance.amount} (75% of monthly salary)."
                    ),
                    data={
                        'advance_id': instance.id,
                        'employee_id': instance.employee_id,
                        'employee_name': instance.employee.name,
                        'amount': str(instance.amount),
                        'deduction_month': instance.deduction_month,
                        'deduction_year': instance.deduction_year,
                    },
                )

        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def update(self, request, *args, **kwargs):
        if not _is_hr_user(request.user):
            return Response(
                {'detail': 'Only HR users can approve or reject advance salary requests.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if not _is_hr_user(request.user):
            return Response(
                {'detail': 'Only HR users can approve or reject advance salary requests.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().partial_update(request, *args, **kwargs)

    def perform_update(self, serializer):
        old_instance = self.get_object()
        old_status = old_instance.status
        new_status = serializer.validated_data.get('status', old_status)

        extra_fields = {}
        if new_status != old_status and new_status in ('Approved', 'Rejected'):
            extra_fields['reviewed_by'] = self.request.user.email
            extra_fields['reviewed_at'] = timezone.now()
            if new_status == 'Approved':
                next_month, next_year = get_next_month_year(timezone.localdate())
                extra_fields['deduction_month'] = next_month
                extra_fields['deduction_year'] = next_year

        instance = serializer.save(**extra_fields)

        if old_status != 'Approved' and instance.status == 'Approved':
            existing_payslip = (
                PayrollEntry.objects.filter(
                    employee=instance.employee,
                    month=instance.deduction_month,
                    year=instance.deduction_year,
                )
                .exclude(status='Paid')
                .first()
            )
            if existing_payslip:
                apply_approved_advances_to_payslip(existing_payslip)

        if old_status != instance.status and instance.status in ('Approved', 'Rejected'):
            target_user_id = _resolve_user_id_for_employee(instance.employee)
            if target_user_id:
                action_word = 'approved' if instance.status == 'Approved' else 'rejected'
                msg = (
                    f"Your advance salary request of ₹{instance.amount} has been {action_word}."
                    if instance.status == 'Rejected'
                    else (
                        f"Your advance salary request of ₹{instance.amount} has been approved "
                        f"and will be deducted in {instance.deduction_month} {instance.deduction_year}."
                    )
                )
                push_notification(
                    user_id=target_user_id,
                    event_type=f'advance_salary_{action_word}',
                    message=msg,
                    data={
                        'advance_id': instance.id,
                        'status': instance.status,
                        'amount': str(instance.amount),
                        'deduction_month': instance.deduction_month,
                        'deduction_year': instance.deduction_year,
                    },
                )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if not _is_hr_user(request.user):
            current_emp = _resolve_employee_for_user(request.user)
            if not current_emp or instance.employee_id != current_emp.id or instance.status != 'Pending':
                return Response(
                    {'detail': 'Only HR users or the requester (while Pending) can delete this request.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
        return super().destroy(request, *args, **kwargs)
