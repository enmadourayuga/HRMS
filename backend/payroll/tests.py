from decimal import Decimal
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from authentication.models import User
from employees.models import Employee
from .models import PayrollEntry, AdvanceSalaryRequest, get_next_month_year


class AdvanceSalaryTests(TestCase):
    def setUp(self):
        self.hr_user = User.objects.create_user(
            id='USR-HR-ADV',
            email='hr.adv@hrms.com',
            password='password123',
            role='hr',
            is_hr_admin=True,
            employee_id='EMP-HR-ADV',
        )
        self.hr_employee = Employee.objects.create(
            id='EMP-HR-ADV',
            user=self.hr_user,
            name='HR Manager',
            email='hr.adv@hrms.com',
            job_title='HR Manager',
            department='Human Resources',
            role='hr',
            is_hr_admin=True,
            salary=1200000,
        )

        self.emp_user = User.objects.create_user(
            id='USR-EMP-ADV',
            email='emp.adv@hrms.com',
            password='password123',
            role='employee',
            is_hr_admin=False,
            employee_id='EMP-ADV-001',
        )
        self.employee = Employee.objects.create(
            id='EMP-ADV-001',
            user=self.emp_user,
            name='Alex Worker',
            email='emp.adv@hrms.com',
            job_title='Engineer',
            department='Engineering',
            role='employee',
            salary=1200000,  # Monthly = 100,000.00; 75% = 75,000.00
            pf=Decimal('1800.00'),
            esi=Decimal('0.00'),
        )

        self.other_emp = Employee.objects.create(
            id='EMP-ADV-002',
            name='Other Worker',
            email='other.adv@hrms.com',
            job_title='Designer',
            department='Design',
            role='employee',
            salary=960000,
        )

        self.hr_client = APIClient()
        hr_login = self.hr_client.post('/api/auth/login/', {
            'email': 'hr.adv@hrms.com',
            'password': 'password123',
        }, format='json')
        self.hr_client.credentials(HTTP_AUTHORIZATION='Bearer ' + hr_login.data['access'])

        self.emp_client = APIClient()
        emp_login = self.emp_client.post('/api/auth/login/', {
            'email': 'emp.adv@hrms.com',
            'password': 'password123',
        }, format='json')
        self.emp_client.credentials(HTTP_AUTHORIZATION='Bearer ' + emp_login.data['access'])

    def test_employee_can_request_exact_75_percent_advance(self):
        res = self.emp_client.post('/api/payroll/advance-requests/', {
            'reason': 'Medical emergency',
        }, format='json')
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Decimal(str(res.data['amount'])), Decimal('75000.00'))
        self.assertEqual(res.data['status'], 'Pending')

        next_month, next_year = get_next_month_year(timezone.localdate())
        self.assertEqual(res.data['deduction_month'], next_month)
        self.assertEqual(res.data['deduction_year'], next_year)

    def test_rejects_non_75_percent_amount(self):
        res = self.emp_client.post('/api/payroll/advance-requests/', {
            'amount': 50000,
            'reason': 'Custom amount',
        }, format='json')
        self.assertEqual(res.status_code, 400)

    def test_prevents_duplicate_pending_request(self):
        res1 = self.emp_client.post('/api/payroll/advance-requests/', {
            'reason': 'First request',
        }, format='json')
        self.assertEqual(res1.status_code, 201)

        res2 = self.emp_client.post('/api/payroll/advance-requests/', {
            'reason': 'Second request',
        }, format='json')
        self.assertEqual(res2.status_code, 400)

    def test_non_hr_cannot_approve_or_request_for_other_employee(self):
        res_other = self.emp_client.post('/api/payroll/advance-requests/', {
            'employee_id': self.other_emp.id,
            'reason': 'For someone else',
        }, format='json')
        self.assertEqual(res_other.status_code, 403)

        res_create = self.emp_client.post('/api/payroll/advance-requests/', {
            'reason': 'Need advance',
        }, format='json')
        self.assertEqual(res_create.status_code, 201)
        adv_id = res_create.data['id']

        res_approve = self.emp_client.patch(f'/api/payroll/advance-requests/{adv_id}/', {
            'status': 'Approved',
        }, format='json')
        self.assertEqual(res_approve.status_code, 403)

    def test_approved_advance_deducted_when_next_month_payslip_generated(self):
        res_create = self.emp_client.post('/api/payroll/advance-requests/', {
            'reason': 'Home repair',
        }, format='json')
        self.assertEqual(res_create.status_code, 201)
        adv_id = res_create.data['id']

        res_approve = self.hr_client.patch(f'/api/payroll/advance-requests/{adv_id}/', {
            'status': 'Approved',
        }, format='json')
        self.assertEqual(res_approve.status_code, 200)
        self.assertEqual(res_approve.data['status'], 'Approved')

        next_month = res_approve.data['deduction_month']
        next_year = res_approve.data['deduction_year']

        ps_res = self.hr_client.post('/api/payroll/', {
            'employee_id': self.employee.id,
            'month': next_month,
            'year': next_year,
        }, format='json')
        self.assertEqual(ps_res.status_code, 201)
        self.assertEqual(Decimal(str(ps_res.data['deductions']['advanceSalary'])), Decimal('75000.00'))
        # 1800 PF + 75000 advance = 76800 total deductions; 100000 - 76800 = 23200 net pay
        self.assertEqual(Decimal(str(ps_res.data['total_deductions'])), Decimal('76800.00'))
        self.assertEqual(Decimal(str(ps_res.data['net_pay'])), Decimal('23200.00'))

        adv = AdvanceSalaryRequest.objects.get(id=adv_id)
        self.assertEqual(adv.applied_payslip_id, ps_res.data['id'])

    def test_approved_advance_updates_existing_next_month_payslip(self):
        next_month, next_year = get_next_month_year(timezone.localdate())
        ps_res = self.hr_client.post('/api/payroll/', {
            'employee_id': self.employee.id,
            'month': next_month,
            'year': next_year,
        }, format='json')
        self.assertEqual(ps_res.status_code, 201)
        ps_id = ps_res.data['id']

        res_create = self.emp_client.post('/api/payroll/advance-requests/', {
            'reason': 'Urgent travel',
        }, format='json')
        self.assertEqual(res_create.status_code, 201)
        adv_id = res_create.data['id']

        res_approve = self.hr_client.patch(f'/api/payroll/advance-requests/{adv_id}/', {
            'status': 'Approved',
        }, format='json')
        self.assertEqual(res_approve.status_code, 200)

        ps = PayrollEntry.objects.get(id=ps_id)
        self.assertEqual(Decimal(str(ps.deductions.get('advanceSalary'))), Decimal('75000.00'))
        self.assertEqual(ps.total_deductions, Decimal('76800.00'))
        self.assertEqual(ps.net_pay, Decimal('23200.00'))

    def test_rejected_advance_not_deducted_from_payslip(self):
        res_create = self.emp_client.post('/api/payroll/advance-requests/', {
            'reason': 'Personal',
        }, format='json')
        adv_id = res_create.data['id']

        res_reject = self.hr_client.patch(f'/api/payroll/advance-requests/{adv_id}/', {
            'status': 'Rejected',
        }, format='json')
        self.assertEqual(res_reject.status_code, 200)

        next_month, next_year = get_next_month_year(timezone.localdate())
        ps_res = self.hr_client.post('/api/payroll/', {
            'employee_id': self.employee.id,
            'month': next_month,
            'year': next_year,
        }, format='json')
        self.assertEqual(ps_res.status_code, 201)
        self.assertNotIn('advanceSalary', ps_res.data['deductions'])
        self.assertEqual(Decimal(str(ps_res.data['total_deductions'])), Decimal('1800.00'))
        self.assertEqual(Decimal(str(ps_res.data['net_pay'])), Decimal('98200.00'))
