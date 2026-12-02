from django.test import TestCase
from rest_framework.test import APIClient
from authentication.models import User
from employees.models import Employee
from .models import LeaveRequest


class LeaveRequestVisibilityTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.hr_user = User.objects.create_user(
            id='USR-HR-001',
            email='hr@hrms.com',
            password='password123',
            role='hr',
            is_hr_admin=True,
            employee_id='EMP-HR-001',
        )
        self.hr_emp = Employee.objects.create(
            id='EMP-HR-001',
            user=self.hr_user,
            name='HR Admin',
            email='hr@hrms.com',
            job_title='HR Manager',
            department='HR',
            role='hr',
            is_hr_admin=True,
        )

        self.emp1_user = User.objects.create_user(
            id='USR-EMP-001',
            email='emp1@hrms.com',
            password='password123',
            role='employee',
            is_hr_admin=False,
            employee_id='EMP-001',
        )
        self.emp1 = Employee.objects.create(
            id='EMP-001',
            user=self.emp1_user,
            name='Alice Employee',
            email='emp1@hrms.com',
            job_title='Engineer',
            department='Engineering',
            role='employee',
        )

        self.emp2_user = User.objects.create_user(
            id='USR-EMP-002',
            email='emp2@hrms.com',
            password='password123',
            role='employee',
            is_hr_admin=False,
            employee_id='EMP-002',
        )
        self.emp2 = Employee.objects.create(
            id='EMP-002',
            user=self.emp2_user,
            name='Bob Employee',
            email='emp2@hrms.com',
            job_title='Designer',
            department='Design',
            role='employee',
        )

        self.leave_emp1 = LeaveRequest.objects.create(
            id='LV-001',
            employee=self.emp1,
            leave_type='Annual',
            start_date='2026-11-24',
            end_date='2026-11-27',
            days=4,
            reason='Family trip',
        )
        self.leave_emp2 = LeaveRequest.objects.create(
            id='LV-002',
            employee=self.emp2,
            leave_type='Casual',
            start_date='2026-11-20',
            end_date='2026-11-20',
            days=1,
            reason='Personal errands',
        )
        self.leave_hr = LeaveRequest.objects.create(
            id='LV-003',
            employee=self.hr_emp,
            leave_type='Sick',
            start_date='2026-11-18',
            end_date='2026-11-18',
            days=1,
            reason='Rest',
        )

    def test_employee_only_sees_own_leave_requests(self):
        self.client.force_authenticate(user=self.emp1_user)
        res = self.client.get('/api/leaves/')
        self.assertEqual(res.status_code, 200)
        ids = [item['id'] for item in res.data]
        self.assertEqual(ids, ['LV-001'])

    def test_employee_cannot_retrieve_other_employee_leave_request(self):
        self.client.force_authenticate(user=self.emp1_user)
        res = self.client.get(f'/api/leaves/{self.leave_emp2.id}/')
        self.assertEqual(res.status_code, 404)

    def test_hr_sees_all_leave_requests(self):
        self.client.force_authenticate(user=self.hr_user)
        res = self.client.get('/api/leaves/')
        self.assertEqual(res.status_code, 200)
        ids = {item['id'] for item in res.data}
        self.assertEqual(ids, {'LV-001', 'LV-002', 'LV-003'})

    def test_employee_matched_by_employee_id_when_user_fk_is_null(self):
        self.emp2.user = None
        self.emp2.save(update_fields=['user'])

        self.client.force_authenticate(user=self.emp2_user)
        res = self.client.get('/api/leaves/')
        self.assertEqual(res.status_code, 200)
        ids = [item['id'] for item in res.data]
        self.assertEqual(ids, ['LV-002'])
