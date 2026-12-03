from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import PayrollEntryViewSet, AdvanceSalaryRequestViewSet

router = DefaultRouter()
router.register(r'advance-requests', AdvanceSalaryRequestViewSet, basename='advance-salary')
router.register(r'', PayrollEntryViewSet, basename='payroll')

urlpatterns = [
    path('', include(router.urls)),
]
