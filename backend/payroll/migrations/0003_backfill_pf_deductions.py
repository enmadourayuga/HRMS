from decimal import Decimal
from django.db import migrations


def _sum_deductions(deductions):
    if not isinstance(deductions, dict):
        return Decimal('0.00')
    total = Decimal('0.00')
    handled = {'attendanceDeduction', 'lossOfPay'}
    if deductions.get('attendanceDeduction') is not None:
        total += Decimal(str(deductions['attendanceDeduction'] or 0))
    elif deductions.get('lossOfPay') is not None:
        total += Decimal(str(deductions['lossOfPay'] or 0))

    for key, val in deductions.items():
        if key in handled or val is None:
            continue
        try:
            total += Decimal(str(val or 0))
        except Exception:
            pass
    return total.quantize(Decimal('0.01'))


def backfill_pf(apps, schema_editor):
    Employee = apps.get_model('employees', 'Employee')
    PayrollEntry = apps.get_model('payroll', 'PayrollEntry')

    for emp in Employee.objects.all():
        if emp.salary and emp.salary > 0 and (emp.pf is None or emp.pf == 0):
            emp.pf = (Decimal(str(emp.salary)) / Decimal('12') * Decimal('0.12')).quantize(Decimal('0.01'))
            emp.save(update_fields=['pf'])

    for entry in PayrollEntry.objects.select_related('employee').all():
        emp = entry.employee
        deductions = dict(entry.deductions or {})
        pf_val = float(emp.pf or 0)
        if pf_val == 0 and entry.base_salary:
            pf_val = float((Decimal(str(entry.base_salary)) * Decimal('0.12')).quantize(Decimal('0.01')))

        changed = False
        if float(deductions.get('providentFund') or 0) == 0 and pf_val > 0:
            deductions['providentFund'] = pf_val
            changed = True
        if 'esi' not in deductions:
            deductions['esi'] = float(emp.esi or 0)
            changed = True

        if changed:
            total_ded = _sum_deductions(deductions)
            gross = Decimal(str(entry.gross_pay or entry.base_salary or 0))
            entry.deductions = deductions
            entry.total_deductions = total_ded
            entry.net_pay = max(Decimal('0.00'), (gross - total_ded).quantize(Decimal('0.01')))
            entry.save(update_fields=['deductions', 'total_deductions', 'net_pay'])


class Migration(migrations.Migration):

    dependencies = [
        ('payroll', '0002_advancesalaryrequest'),
        ('employees', '0002_employee_esi_employee_pf'),
    ]

    operations = [
        migrations.RunPython(backfill_pf, migrations.RunPython.noop),
    ]
