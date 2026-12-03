import os
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from authentication.models import User
from employees.models import Employee
from attendance.models import AttendanceRecord
from leaves.models import LeaveRequest
from payroll.models import PayrollEntry, AdvanceSalaryRequest
from announcements.models import Announcement


class Command(BaseCommand):
    help = 'Delete all records and leave only a single HR admin account (for live deployment).'

    def add_arguments(self, parser):
        parser.add_argument(
            '--confirm',
            action='store_true',
            help='Confirm wiping all existing records and keeping only the HR admin user.',
        )
        parser.add_argument(
            '--email',
            default=os.getenv('HR_ADMIN_EMAIL', 'hr@hrms.com'),
            help='Email for the HR admin account (default: hr@hrms.com).',
        )
        parser.add_argument(
            '--password',
            default=os.getenv('HR_ADMIN_PASSWORD', 'password123'),
            help='Password for the HR admin account (default: password123).',
        )

    def handle(self, *args, **options):
        if not options['confirm']:
            raise CommandError(
                'This command deletes all database records. Re-run with --confirm to proceed.'
            )

        email = options['email']
        password = options['password']

        with transaction.atomic():
            Announcement.objects.all().delete()
            AdvanceSalaryRequest.objects.all().delete()
            PayrollEntry.objects.all().delete()
            LeaveRequest.objects.all().delete()
            AttendanceRecord.objects.all().delete()
            Employee.objects.all().delete()
            User.objects.all().delete()

            user = User.objects.create_user(
                id='USR-HR-001',
                email=email,
                password=password,
                role='hr',
                is_hr_admin=True,
                is_staff=True,
                is_active=True,
                employee_id=None,
            )

        self.stdout.write(
            self.style.SUCCESS(
                f'Cleared all records. Created HR admin account: {user.email} (id={user.id})'
            )
        )
