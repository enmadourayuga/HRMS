from django.db import models
from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from .models import PayrollEntry
from .serializers import PayrollEntrySerializer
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
