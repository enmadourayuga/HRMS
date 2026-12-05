from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from authentication.models import User
from .models import Department, JobTitle, Employee


class DepartmentAndJobTitleAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.hr_user = User.objects.create_user(
            id='USR-HR-TEST',
            email='hr@test.com',
            password='Password123',
            role='hr',
            is_hr_admin=True,
            is_staff=True,
        )
        self.emp_user = User.objects.create_user(
            id='USR-EMP-TEST',
            email='emp@test.com',
            password='Password123',
            role='employee',
            is_hr_admin=False,
        )

    def test_hr_can_create_department_and_job_titles(self):
        self.client.force_authenticate(user=self.hr_user)
        resp = self.client.post('/api/departments/', {
            'name': 'Platform Engineering',
            'description': 'Core infrastructure and developer tooling'
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        dept_id = resp.data['id']

        jt_resp = self.client.post('/api/job-titles/', {
            'department': dept_id,
            'title': 'Staff Engineer',
            'has_reporting_manager': False,
        }, format='json')
        self.assertEqual(jt_resp.status_code, status.HTTP_201_CREATED)

        jt2_resp = self.client.post('/api/job-titles/', {
            'department': dept_id,
            'title': 'Junior Engineer',
            'has_reporting_manager': True,
        }, format='json')
        self.assertEqual(jt2_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(jt2_resp.data['has_reporting_manager'])

        list_resp = self.client.get('/api/departments/')
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_resp.data), 1)
        self.assertEqual(len(list_resp.data[0]['job_titles']), 2)

    def test_non_hr_cannot_modify_departments_or_job_titles(self):
        dept = Department.objects.create(name='Design', description='Product design')
        jt = JobTitle.objects.create(department=dept, title='UX Designer', has_reporting_manager=True)

        self.client.force_authenticate(user=self.emp_user)
        self.assertEqual(self.client.get('/api/departments/').status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post('/api/departments/', {'name': 'Sales'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post('/api/job-titles/', {'department': dept.id, 'title': 'Lead'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'/api/job-titles/{jt.id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_duplicate_department_and_job_title_rejected(self):
        self.client.force_authenticate(user=self.hr_user)
        dept = Department.objects.create(name='Engineering', description='Tech')
        JobTitle.objects.create(department=dept, title='Backend Dev', has_reporting_manager=True)

        dup_dept = self.client.post('/api/departments/', {'name': 'engineering'}, format='json')
        self.assertEqual(dup_dept.status_code, status.HTTP_400_BAD_REQUEST)

        dup_jt = self.client.post('/api/job-titles/', {
            'department': dept.id,
            'title': 'backend dev',
            'has_reporting_manager': False,
        }, format='json')
        self.assertEqual(dup_jt.status_code, status.HTTP_400_BAD_REQUEST)

    def test_renaming_department_updates_employees(self):
        self.client.force_authenticate(user=self.hr_user)
        dept = Department.objects.create(name='Old Dept', description='')
        emp = Employee.objects.create(
            id='EMP-999',
            name='Test User',
            email='testuser@test.com',
            job_title='Analyst',
            department='Old Dept',
            role='employee',
            salary=500000,
        )
        resp = self.client.patch(f'/api/departments/{dept.id}/', {'name': 'New Dept'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        emp.refresh_from_db()
        self.assertEqual(emp.department, 'New Dept')
