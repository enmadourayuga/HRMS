from decimal import Decimal
from django.db import models
from employees.models import Employee

MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
]


def get_next_month_year(ref_date):
    """Return (month_name, year) for the calendar month following ref_date."""
    if ref_date.month == 12:
        return MONTH_NAMES[0], ref_date.year + 1
    return MONTH_NAMES[ref_date.month], ref_date.year


def calculate_advance_salary_amount(employee):
    """Return exact 75% of the employee's monthly salary."""
    monthly_salary = Decimal(employee.salary or 0) / Decimal('12')
    return (monthly_salary * Decimal('0.75')).quantize(Decimal('0.01'))


class PayrollEntry(models.Model):
    id = models.CharField(max_length=50, primary_key=True)
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='payroll_entries')
    month = models.CharField(max_length=50)
    year = models.IntegerField(default=2026)
    pay_date = models.DateField(null=True, blank=True)
    base_salary = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    allowances = models.JSONField(default=dict, blank=True)
    deductions = models.JSONField(default=dict, blank=True)
    gross_pay = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_deductions = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    net_pay = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    status = models.CharField(max_length=50, default='Pending Approval')
    reviewed_by = models.CharField(max_length=100, null=True, blank=True)
    approved_at = models.CharField(max_length=50, null=True, blank=True)
    attendance_summary = models.JSONField(default=dict, blank=True)
    monthly_ctc = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    class Meta:
        ordering = ['-year', '-month']

    def __str__(self):
        return f"{self.employee.name} - {self.month} {self.year} ({self.net_pay})"


class AdvanceSalaryRequest(models.Model):
    STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Approved', 'Approved'),
        ('Rejected', 'Rejected'),
    ]

    id = models.CharField(max_length=50, primary_key=True)
    employee = models.ForeignKey(
        Employee, on_delete=models.CASCADE, related_name='advance_salary_requests'
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    reason = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    deduction_month = models.CharField(max_length=50)
    deduction_year = models.IntegerField()
    requested_at = models.DateTimeField(auto_now_add=True)
    reviewed_by = models.CharField(max_length=100, blank=True, null=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_comment = models.TextField(blank=True, null=True)
    applied_payslip = models.ForeignKey(
        PayrollEntry,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='applied_advance_requests'
    )

    class Meta:
        ordering = ['-requested_at']

    def __str__(self):
        return f"{self.employee.name} - {self.amount} ({self.status}) -> {self.deduction_month} {self.deduction_year}"
