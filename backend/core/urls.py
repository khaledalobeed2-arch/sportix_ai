from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AiAssistantView, AuditLogViewSet, CmsPublicContentViewSet,
    CmsPublicSubmissionViewSet, CmsSiteSettingsView, ContractViewSet, CurrentUserView,
    DashboardView, EmployeeViewSet, EquipmentViewSet, FacilityViewSet,
    FinancialRecordViewSet, MaintenanceRecordViewSet, MatchEventViewSet,
    MatchViewSet, MedicalRecordViewSet, NotificationViewSet, PlayerViewSet,
    ProspectViewSet, PublicContentViewSet, PublicSiteSettingsView,
    PublicSubmissionView, RegisterView, SeasonViewSet, SportixTokenView,
    TeamViewSet, TrainingAttendanceViewSet, TrainingSessionViewSet,
    UserViewSet, InjuryRiskAnalysisView, PerformanceAnalysisView,
)
from .reports import ReportExportView

router = DefaultRouter()
router.register("players", PlayerViewSet)
router.register("medical", MedicalRecordViewSet)
router.register("training", TrainingSessionViewSet)
router.register("matches", MatchViewSet)
router.register("contracts", ContractViewSet)
router.register("financials", FinancialRecordViewSet)
router.register("notifications", NotificationViewSet)
router.register("teams", TeamViewSet)
router.register("seasons", SeasonViewSet)
router.register("attendance", TrainingAttendanceViewSet)
router.register("match-events", MatchEventViewSet)
router.register("employees", EmployeeViewSet)
router.register("facilities", FacilityViewSet)
router.register("equipment", EquipmentViewSet)
router.register("maintenance", MaintenanceRecordViewSet)
router.register("prospects", ProspectViewSet)
router.register("users", UserViewSet, basename="user")
router.register("audit-logs", AuditLogViewSet)
router.register("public/content", PublicContentViewSet, basename="public-content")
router.register("cms/content", CmsPublicContentViewSet, basename="cms-content")
router.register("cms/submissions", CmsPublicSubmissionViewSet, basename="cms-submission")

urlpatterns = [
    path("public/site/", PublicSiteSettingsView.as_view()),
    path("public/submissions/", PublicSubmissionView.as_view()),
    path("cms/site-settings/", CmsSiteSettingsView.as_view()),
    path("auth/login/", SportixTokenView.as_view()),
    path("auth/refresh/", TokenRefreshView.as_view()),
    path("auth/register/", RegisterView.as_view()),
    path("auth/me/", CurrentUserView.as_view()),
    path("dashboard/", DashboardView.as_view()),
    path("ai/assistant/", AiAssistantView.as_view()),
    path("ai/performance/", PerformanceAnalysisView.as_view()),
    path("ai/injury-risk/", InjuryRiskAnalysisView.as_view()),
    path("reports/export/", ReportExportView.as_view()),
    path("", include(router.urls)),
]
