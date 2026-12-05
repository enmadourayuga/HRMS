from decimal import Decimal, InvalidOperation
from django.utils import timezone
from rest_framework import serializers
from employees.models import Employee
from .models import (
    MONTH_NAMES,
    PayrollEntry,
    AdvanceSalaryRequest,
    calculate_advance_salary_amount,
    get_next_month_year,
)

VALID_PAYROLL_STATUSES = ('Pending Approval', 'Approved', 'Paid', 'Rejected')
VALID_ADVANCE_STATUSES = ('Pending', 'Approved', 'Rejected')


MAX_MONEY_AMOUNT = Decimal('9999999999.99')


def _validate_non_negative_money_dict(value, field_label):
    if value is None:
        return {}
    if not isinstance(value, dict):
        raise serializers.ValidationError(f"{field_label} must be a JSON object.")
    for k, v in value.items():
        if v is None:
            continue
        try:
            dec = Decimal(str(v))
        except (InvalidOperation, ValueError):
            raise serializers.ValidationError(f"{field_label} entry '{k}' must be a valid number.")
        if dec < 0:
            raise serializers.ValidationError(f"{field_label} entry '{k}' cannot be negative.")
        if dec > MAX_MONEY_AMOUNT:
            raise serializers.ValidationError(f"{field_label} entry '{k}' exceeds the maximum allowed limit.")
    return value


def calculate_deductions_total(deductions):
    """Sum deduction components without double-counting attendanceDeduction and lossOfPay."""
    if not isinstance(deductions, dict):
        return Decimal('0.00')
    total = Decimal('0.00')
    handled = {'attendanceDeduction', 'lossOfPay'}
    if 'attendanceDeduction' in deductions and deductions['attendanceDeduction'] is not None:
        total += Decimal(str(deductions['attendanceDeduction'] or 0))
    elif 'lossOfPay' in deductions and deductions['lossOfPay'] is not None:
        total += Decimal(str(deductions['lossOfPay'] or 0))

    for key, val in deductions.items():
        if key in handled or val is None:
            continue
        try:
            total += Decimal(str(val or 0))
        except Exception:
            pass
    return total.quantize(Decimal('0.01'))


class PayrollEntrySerializer(serializers.ModelSerializer):
    employee_id = serializers.PrimaryKeyRelatedField(
        source='employee', queryset=Employee.objects.all()
    )
    employee_name = serializers.CharField(source='employee.name', read_only=True)

    class Meta:
        model = PayrollEntry
        fields = [
            'id', 'employee_id', 'employee_name', 'month', 'year',
            'pay_date', 'base_salary', 'allowances', 'deductions',
            'gross_pay', 'total_deductions', 'net_pay', 'status',
            'reviewed_by', 'approved_at', 'attendance_summary', 'monthly_ctc',
        ]
        extra_kwargs = {
            'id': {'required': False},
        }

    def validate_month(self, value):
        val = str(value or '').strip()
        lookup = {m.lower(): m for m in MONTH_NAMES}
        if val.lower() not in lookup:
            raise serializers.ValidationError(f"Month must be a valid month name ({', '.join(MONTH_NAMES)}).")
        return lookup[val.lower()]

    def validate_year(self, value):
        if value is None or int(value) < 2000 or int(value) > 2100:
            raise serializers.ValidationError("Year must be between 2000 and 2100.")
        return int(value)

    def validate_status(self, value):
        val = str(value or '').strip()
        if val not in VALID_PAYROLL_STATUSES:
            raise serializers.ValidationError(
                f"Status must be one of: {', '.join(VALID_PAYROLL_STATUSES)}."
            )
        return val

    def _validate_non_negative_decimal(self, value, label):
        if value is None:
            return value
        dec = Decimal(str(value))
        if dec < 0:
            raise serializers.ValidationError(f"{label} cannot be negative.")
        if dec > MAX_MONEY_AMOUNT:
            raise serializers.ValidationError(f"{label} exceeds the maximum allowed limit.")
        return value

    def validate_base_salary(self, value):
        return self._validate_non_negative_decimal(value, "Base salary")

    def validate_gross_pay(self, value):
        return self._validate_non_negative_decimal(value, "Gross pay")

    def validate_total_deductions(self, value):
        return self._validate_non_negative_decimal(value, "Total deductions")

    def validate_net_pay(self, value):
        return self._validate_non_negative_decimal(value, "Net pay")

    def validate_monthly_ctc(self, value):
        return self._validate_non_negative_decimal(value, "Monthly CTC")

    def validate_allowances(self, value):
        return _validate_non_negative_money_dict(value, "Allowances")

    def validate_deductions(self, value):
        return _validate_non_negative_money_dict(value, "Deductions")

    def create(self, validated_data):
        employee = validated_data['employee']
        month = validated_data.get('month', '')
        year = validated_data.get('year', 2026)

        if not validated_data.get('id'):
            month_code = (str(month)[:3] or 'PAY').upper()
            base_id = f"PS-{year}-{month_code}-{employee.id}"
            candidate_id = base_id
            counter = 1
            while PayrollEntry.objects.filter(id=candidate_id).exists():
                candidate_id = f"{base_id}-{counter}"
                counter += 1
            validated_data['id'] = candidate_id

        base_salary = validated_data.get('base_salary')
        if base_salary is None or Decimal(str(base_salary)) == 0:
            base_salary = (Decimal(employee.salary or 0) / Decimal('12')).quantize(Decimal('0.01'))
            validated_data['base_salary'] = base_salary
        else:
            base_salary = Decimal(str(base_salary))

        allowances = dict(validated_data.get('allowances') or {})
        allowances_sum = sum((Decimal(str(v or 0)) for v in allowances.values()), Decimal('0.00'))

        gross_pay = validated_data.get('gross_pay')
        if gross_pay is None or Decimal(str(gross_pay)) == 0:
            gross_pay = (base_salary + allowances_sum).quantize(Decimal('0.01'))
            validated_data['gross_pay'] = gross_pay
        else:
            gross_pay = Decimal(str(gross_pay))

        deductions = dict(validated_data.get('deductions') or {})
        if 'providentFund' not in deductions or deductions['providentFund'] is None:
            deductions['providentFund'] = float(employee.pf or 0)
        if 'esi' not in deductions or deductions['esi'] is None:
            deductions['esi'] = float(employee.esi or 0)

        pending_advances = list(
            AdvanceSalaryRequest.objects.filter(
                employee=employee,
                status='Approved',
                deduction_month=month,
                deduction_year=year,
                applied_payslip__isnull=True,
            )
        )
        if pending_advances:
            advance_total = sum(
                (Decimal(str(adv.amount)) for adv in pending_advances),
                Decimal('0.00'),
            ).quantize(Decimal('0.01'))
            existing_adv = Decimal(str(deductions.get('advanceSalary') or 0))
            deductions['advanceSalary'] = float((existing_adv + advance_total).quantize(Decimal('0.01')))

        validated_data['deductions'] = deductions

        total_deductions = validated_data.get('total_deductions')
        if total_deductions is None or Decimal(str(total_deductions)) == 0:
            total_deductions = calculate_deductions_total(deductions)
            validated_data['total_deductions'] = total_deductions
        else:
            total_deductions = Decimal(str(total_deductions))

        if 'net_pay' not in validated_data or validated_data['net_pay'] is None:
            validated_data['net_pay'] = max(Decimal('0.00'), (gross_pay - total_deductions).quantize(Decimal('0.01')))

        instance = super().create(validated_data)
        if pending_advances:
            AdvanceSalaryRequest.objects.filter(
                id__in=[adv.id for adv in pending_advances]
            ).update(applied_payslip=instance)
        return instance


def apply_approved_advances_to_payslip(payslip):
    """Apply any unapplied approved advance salary requests to an existing payslip."""
    advances = list(
        AdvanceSalaryRequest.objects.filter(
            employee=payslip.employee,
            status='Approved',
            deduction_month=payslip.month,
            deduction_year=payslip.year,
            applied_payslip__isnull=True,
        )
    )
    if not advances:
        return payslip

    advance_total = sum(
        (Decimal(str(adv.amount)) for adv in advances),
        Decimal('0.00'),
    ).quantize(Decimal('0.01'))

    deductions = dict(payslip.deductions or {})
    existing_adv = Decimal(str(deductions.get('advanceSalary') or 0))
    deductions['advanceSalary'] = float((existing_adv + advance_total).quantize(Decimal('0.01')))

    payslip.deductions = deductions
    payslip.total_deductions = calculate_deductions_total(deductions)
    payslip.net_pay = max(
        Decimal('0.00'),
        (Decimal(str(payslip.gross_pay)) - payslip.total_deductions).quantize(Decimal('0.01')),
    )
    payslip.save(update_fields=['deductions', 'total_deductions', 'net_pay'])
    AdvanceSalaryRequest.objects.filter(
        id__in=[adv.id for adv in advances]
    ).update(applied_payslip=payslip)
    return payslip


class AdvanceSalaryRequestSerializer(serializers.ModelSerializer):
    employee_id = serializers.PrimaryKeyRelatedField(
        source='employee', queryset=Employee.objects.all(), required=False
    )
    employee_name = serializers.CharField(source='employee.name', read_only=True)
    employee_department = serializers.CharField(source='employee.department', read_only=True)
    monthly_salary = serializers.SerializerMethodField()

    class Meta:
        model = AdvanceSalaryRequest
        fields = [
            'id', 'employee_id', 'employee_name', 'employee_department',
            'monthly_salary', 'amount', 'reason', 'status',
            'deduction_month', 'deduction_year', 'requested_at',
            'reviewed_by', 'reviewed_at', 'review_comment', 'applied_payslip',
        ]
        extra_kwargs = {
            'id': {'required': False},
            'amount': {'required': False},
            'status': {'required': False},
            'deduction_month': {'required': False},
            'deduction_year': {'required': False},
            'applied_payslip': {'read_only': True},
        }

    def validate_status(self, value):
        val = str(value or '').strip()
        if val not in VALID_ADVANCE_STATUSES:
            raise serializers.ValidationError(
                f"Status must be one of: {', '.join(VALID_ADVANCE_STATUSES)}."
            )
        return val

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

    def get_monthly_salary(self, obj):
        if not obj.employee:
            return 0.0
        return float((Decimal(obj.employee.salary or 0) / Decimal('12')).quantize(Decimal('0.01')))

    def create(self, validated_data):
        employee = validated_data.get('employee')
        if not employee:
            raise serializers.ValidationError({'employee_id': 'Employee profile is required.'})

        if (employee.salary or 0) <= 0:
            raise serializers.ValidationError({'detail': 'Employee salary must be greater than 0 to request an advance.'})

        expected_amount = calculate_advance_salary_amount(employee)
        provided_amount = validated_data.get('amount')
        if provided_amount is not None:
            provided_dec = Decimal(str(provided_amount)).quantize(Decimal('0.01'))
            if provided_dec != expected_amount:
                raise serializers.ValidationError({
                    'amount': f'Advance salary must be exactly 75% of monthly salary ({expected_amount}).'
                })

        validated_data['amount'] = expected_amount
        validated_data['status'] = 'Pending'

        next_month, next_year = get_next_month_year(timezone.localdate())
        validated_data['deduction_month'] = next_month
        validated_data['deduction_year'] = next_year

        has_pending = AdvanceSalaryRequest.objects.filter(
            employee=employee, status='Pending'
        ).exists()
        has_approved_for_next = AdvanceSalaryRequest.objects.filter(
            employee=employee,
            status='Approved',
            deduction_month=next_month,
            deduction_year=next_year,
        ).exists()
        if has_pending or has_approved_for_next:
            raise serializers.ValidationError({
                'detail': f'An active or approved advance salary request already exists for {next_month} {next_year}.'
            })

        if not validated_data.get('id'):
            month_code = next_month[:3].upper()
            base_id = f"ADV-{next_year}-{month_code}-{employee.id}"
            candidate_id = base_id
            counter = 1
            while AdvanceSalaryRequest.objects.filter(id=candidate_id).exists():
                candidate_id = f"{base_id}-{counter}"
                counter += 1
            validated_data['id'] = candidate_id

        return super().create(validated_data)
