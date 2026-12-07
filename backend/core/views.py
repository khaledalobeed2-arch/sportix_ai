from datetime import datetime, timedelta

from django.conf import settings
from django.db.models import Avg, Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from drf_spectacular.utils import extend_schema

from .models import (
    AuditLog, Club, Contract, Employee, Equipment, Facility, FinancialRecord,
    Match, MatchEvent, MaintenanceRecord, MedicalRecord, Notification, Player,
    Prospect, PublicContent, PublicSiteSettings, PublicSubmission, Season,
    Team, TrainingAttendance, TrainingSession, User,
)
from .serializers import (
    ContractSerializer, EmployeeSerializer, EquipmentSerializer,
    AiAssistantRequestSerializer, AiAssistantResponseSerializer, AuditLogSerializer,
    DashboardSerializer, FacilitySerializer, FinancialRecordSerializer, MatchEventSerializer,
    MatchSerializer, MaintenanceRecordSerializer, MedicalRecordSerializer,
    NotificationSerializer, PlayerSerializer, ProspectSerializer,
    RegisterSerializer, SeasonSerializer, SportixTokenSerializer,
    TeamSerializer, TrainingAttendanceSerializer, TrainingSessionSerializer,
    ManagedUserSerializer, UserSerializer,
    InjuryRiskAnalysisSerializer, PerformanceAnalysisSerializer,
    PublicContentAdminSerializer, PublicContentSerializer,
    PublicSiteSettingsSerializer, PublicSubmissionAdminSerializer,
    PublicSubmissionCreateSerializer,
)


MANAGEMENT_ROLES = {
    User.Roles.SUPER_ADMIN,
    User.Roles.CLUB_OWNER,
    User.Roles.CLUB_MANAGER,
}
CMS_ROLES = MANAGEMENT_ROLES | {User.Roles.CONTENT_EDITOR}
MEDICAL_ROLES = MANAGEMENT_ROLES | {User.Roles.MEDICAL_STAFF}
FINANCIAL_ROLES = MANAGEMENT_ROLES | {User.Roles.FINANCIAL_MANAGER}


def get_public_site_club():
    club_id = getattr(settings, "PUBLIC_SITE_CLUB_ID", None)
    if club_id:
        return Club.objects.filter(pk=club_id).first()
    clubs = Club.objects.filter(name_ar="نادي سراقب الرياضي")
    if settings.DEBUG:
        demo_club = clubs.filter(is_demo=True).order_by("pk").first()
        if demo_club:
            return demo_club
    return clubs.filter(is_demo=False).order_by("pk").first()


def get_or_create_public_site_settings(club):
    return PublicSiteSettings.objects.get_or_create(
        club=club,
        defaults={"club_name_ar": club.name_ar, "club_name_en": club.name_en},
    )[0]


class IsContentManager(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.role in MANAGEMENT_ROLES
        )


class PublicReadThrottle(AnonRateThrottle):
    scope = "public_read"


class SportixTokenView(TokenObtainPairView):
    serializer_class = SportixTokenSerializer


class RegisterView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(request=RegisterSerializer, responses={201: UserSerializer})
    def post(self, request):
        if not settings.ALLOW_PUBLIC_REGISTRATION:
            return Response({"detail": "التسجيل العام مغلق. تواصل مع إدارة النادي."}, status=status.HTTP_403_FORBIDDEN)
        if not settings.PUBLIC_REGISTRATION_CLUB_ID:
            return Response({"detail": "لم يتم إعداد نادٍ للتسجيل العام."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        club = get_object_or_404(Club, pk=settings.PUBLIC_REGISTRATION_CLUB_ID)
        serializer = RegisterSerializer(data=request.data, context={"registration_club": club})
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class PublicSiteSettingsView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PublicReadThrottle]

    def get(self, request):
        club = get_public_site_club()
        if club is None:
            return Response({"detail": "الموقع العام غير مهيأ لهذا النادي."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        settings_obj = get_or_create_public_site_settings(club)
        return Response(PublicSiteSettingsSerializer(settings_obj, context={"request": request}).data)


class CmsSiteSettingsView(APIView):
    permission_classes = [IsContentManager]

    def _get_settings(self, request):
        club = request.user.club or get_public_site_club()
        if club is None:
            return None
        return get_or_create_public_site_settings(club)

    def get(self, request):
        settings_obj = self._get_settings(request)
        if settings_obj is None:
            return Response({"detail": "لم يتم إعداد النادي للموقع العام."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(PublicSiteSettingsSerializer(settings_obj, context={"request": request}).data)

    def put(self, request):
        settings_obj = self._get_settings(request)
        if settings_obj is None:
            return Response({"detail": "لم يتم إعداد النادي للموقع العام."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        serializer = PublicSiteSettingsSerializer(
            settings_obj,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        settings_obj = serializer.save()
        AuditLog.objects.create(
            club_id=settings_obj.club_id,
            actor=request.user,
            action="update",
            object_name="PublicSiteSettings",
            details="site_settings=updated",
        )
        return Response(serializer.data)


class PublicContentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    throttle_classes = [PublicReadThrottle]
    serializer_class = PublicContentSerializer
    lookup_field = "slug"

    class Pagination(PageNumberPagination):
        page_size = 20
        page_size_query_param = "page_size"
        max_page_size = 100

    pagination_class = Pagination

    def get_queryset(self):
        club = get_public_site_club()
        if club is None:
            return PublicContent.objects.none()
        queryset = PublicContent.objects.filter(
            club=club,
            status=PublicContent.Status.PUBLISHED,
        ).filter(
            Q(publish_at__isnull=True) | Q(publish_at__lte=timezone.now())
        )
        kind_param = self.request.query_params.get("kind")
        if kind_param:
            kinds = [value.strip() for value in kind_param.split(",") if value.strip()]
            valid_kinds = PublicContent.Kind.values
            if not kinds or any(kind not in valid_kinds for kind in kinds):
                raise serializers.ValidationError({"kind": "نوع المحتوى غير صالح."})
            queryset = queryset.filter(kind__in=kinds)
        return queryset


class PublicSubmissionView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AnonRateThrottle, ScopedRateThrottle]
    throttle_scope = "public_forms"

    def post(self, request):
        club = get_public_site_club()
        if club is None:
            return Response({"detail": "تعذر استقبال الطلب حالياً."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        if request.data.get("website"):
            return Response({"detail": "تم استلام طلبك."}, status=status.HTTP_202_ACCEPTED)
        serializer = PublicSubmissionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(club=club)
        return Response({"detail": "تم استلام طلبك، وستراجعه إدارة النادي."}, status=status.HTTP_201_CREATED)


class CurrentUserView(APIView):
    @extend_schema(responses=UserSerializer)
    def get(self, request):
        return Response(UserSerializer(request.user).data)


class ClubScopedViewSet(viewsets.ModelViewSet):
    allowed_roles = None
    write_roles = MANAGEMENT_ROLES
    delete_roles = MANAGEMENT_ROLES

    def _ensure_role(self, action=None):
        allowed_roles = self.allowed_roles
        action_roles = None
        if action == "write":
            action_roles = self.write_roles
        elif action == "delete":
            action_roles = self.delete_roles
        if action_roles is not None:
            allowed_roles = action_roles if allowed_roles is None else allowed_roles & action_roles
        if allowed_roles is not None and self.request.user.role not in allowed_roles:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("لا تملك صلاحية تنفيذ هذه العملية.")

    def get_queryset(self):
        self._ensure_role()
        queryset = super().get_queryset()
        if self.request.user.role == User.Roles.SUPER_ADMIN:
            return queryset
        if not self.request.user.club_id:
            return queryset.none()
        return queryset.filter(club_id=self.request.user.club_id)

    def perform_create(self, serializer):
        self._ensure_role(action="write")
        user = self.request.user
        if user.role == User.Roles.SUPER_ADMIN:
            club_id = self.request.data.get("club")
            if club_id:
                club = get_object_or_404(Club, pk=club_id)
            elif user.club_id:
                club = user.club
            else:
                raise serializers.ValidationError({"club": "يجب تحديد النادي للسجل الجديد."})
        else:
            if not user.club_id:
                raise serializers.ValidationError({"club": "الحساب غير مرتبط بنادٍ."})
            club = user.club
        instance = serializer.save(club=club)
        self._audit("create", instance)

    def perform_update(self, serializer):
        self._ensure_role(action="write")
        instance = serializer.save()
        self._audit("update", instance)

    def perform_destroy(self, instance):
        self._ensure_role(action="delete")
        self._audit("delete", instance)
        instance.delete()

    def _audit(self, action_name, instance):
        club_id = getattr(instance, "club_id", None)
        if club_id:
            details = f"record_id={instance.pk}"
            if hasattr(instance, "status"):
                details += f"; status={instance.status}"
            AuditLog.objects.create(
                club_id=club_id,
                actor=self.request.user,
                action=action_name,
                object_name=instance.__class__.__name__,
                details=details,
            )


class CmsPublicContentViewSet(ClubScopedViewSet):
    queryset = PublicContent.objects.all()
    serializer_class = PublicContentAdminSerializer
    allowed_roles = CMS_ROLES
    write_roles = CMS_ROLES
    delete_roles = MANAGEMENT_ROLES
    search_fields = ["title_ar", "title_en", "slug"]
    ordering_fields = ["created_at", "publish_at", "sort_order"]


class CmsPublicSubmissionViewSet(ClubScopedViewSet):
    queryset = PublicSubmission.objects.all()
    serializer_class = PublicSubmissionAdminSerializer
    allowed_roles = MANAGEMENT_ROLES
    write_roles = MANAGEMENT_ROLES
    delete_roles = MANAGEMENT_ROLES
    http_method_names = ["get", "patch", "head", "options"]


class PlayerViewSet(ClubScopedViewSet):
    queryset = Player.objects.all()
    serializer_class = PlayerSerializer
    allowed_roles = MANAGEMENT_ROLES | {
        User.Roles.HEAD_COACH,
        User.Roles.ASSISTANT_COACH,
        User.Roles.MEDICAL_STAFF,
        User.Roles.FITNESS_COACH,
        User.Roles.SCOUT,
    }
    search_fields = ["full_name", "position", "nationality", "player_number"]
    ordering_fields = ["full_name", "joined_at", "coach_rating", "goals"]

    @action(detail=False, methods=["post"])
    def compare(self, request):
        ids = request.data.get("ids", [])
        if not isinstance(ids, list):
            raise serializers.ValidationError({"ids": "يجب إرسال قائمة معرفات."})
        players = self.get_queryset().filter(id__in=ids[:5])
        return Response(PlayerSerializer(players, many=True).data)


class MedicalRecordViewSet(ClubScopedViewSet):
    queryset = MedicalRecord.objects.select_related("player").all()
    serializer_class = MedicalRecordSerializer
    allowed_roles = MEDICAL_ROLES
    write_roles = MEDICAL_ROLES
    search_fields = ["player__full_name", "injury_type", "readiness"]


class TrainingSessionViewSet(ClubScopedViewSet):
    queryset = TrainingSession.objects.all()
    serializer_class = TrainingSessionSerializer
    allowed_roles = MANAGEMENT_ROLES | {
        User.Roles.HEAD_COACH,
        User.Roles.ASSISTANT_COACH,
        User.Roles.FITNESS_COACH,
    }
    write_roles = allowed_roles
    search_fields = ["title", "session_type", "venue"]


class TrainingAttendanceViewSet(ClubScopedViewSet):
    queryset = TrainingAttendance.objects.select_related("session", "player").all()
    serializer_class = TrainingAttendanceSerializer
    allowed_roles = MANAGEMENT_ROLES | {
        User.Roles.HEAD_COACH,
        User.Roles.ASSISTANT_COACH,
        User.Roles.FITNESS_COACH,
    }
    write_roles = allowed_roles
    search_fields = ["player__full_name", "session__title", "status"]


class MatchViewSet(ClubScopedViewSet):
    queryset = Match.objects.all()
    serializer_class = MatchSerializer
    allowed_roles = MANAGEMENT_ROLES | {User.Roles.HEAD_COACH, User.Roles.ASSISTANT_COACH}
    write_roles = allowed_roles
    search_fields = ["opponent", "competition", "season"]


class MatchEventViewSet(ClubScopedViewSet):
    queryset = MatchEvent.objects.select_related("match", "player").all()
    serializer_class = MatchEventSerializer
    allowed_roles = MANAGEMENT_ROLES | {User.Roles.HEAD_COACH, User.Roles.ASSISTANT_COACH}
    write_roles = allowed_roles
    search_fields = ["match__opponent", "player__full_name", "event_type"]


class ContractViewSet(ClubScopedViewSet):
    queryset = Contract.objects.all()
    serializer_class = ContractSerializer
    allowed_roles = MANAGEMENT_ROLES | {User.Roles.FINANCIAL_MANAGER}
    write_roles = allowed_roles
    search_fields = ["title", "party_name", "contract_type"]


class FinancialRecordViewSet(ClubScopedViewSet):
    queryset = FinancialRecord.objects.all()
    serializer_class = FinancialRecordSerializer
    allowed_roles = FINANCIAL_ROLES
    write_roles = FINANCIAL_ROLES
    search_fields = ["category", "description"]


class TeamViewSet(ClubScopedViewSet):
    queryset = Team.objects.prefetch_related("seasons").all()
    serializer_class = TeamSerializer
    allowed_roles = MANAGEMENT_ROLES | {User.Roles.HEAD_COACH, User.Roles.ASSISTANT_COACH}
    write_roles = MANAGEMENT_ROLES | {User.Roles.HEAD_COACH}
    search_fields = ["name", "category"]


class SeasonViewSet(ClubScopedViewSet):
    queryset = Season.objects.all()
    serializer_class = SeasonSerializer
    allowed_roles = MANAGEMENT_ROLES | {User.Roles.HEAD_COACH}
    write_roles = allowed_roles
    search_fields = ["name"]


class EmployeeViewSet(ClubScopedViewSet):
    queryset = Employee.objects.all()
    serializer_class = EmployeeSerializer
    allowed_roles = MANAGEMENT_ROLES
    search_fields = ["full_name", "position", "department", "email"]


class FacilityViewSet(ClubScopedViewSet):
    queryset = Facility.objects.all()
    serializer_class = FacilitySerializer
    allowed_roles = MANAGEMENT_ROLES
    search_fields = ["name", "facility_type", "location"]


class EquipmentViewSet(ClubScopedViewSet):
    queryset = Equipment.objects.all()
    serializer_class = EquipmentSerializer
    allowed_roles = MANAGEMENT_ROLES
    search_fields = ["name", "category", "location"]


class MaintenanceRecordViewSet(ClubScopedViewSet):
    queryset = MaintenanceRecord.objects.select_related("facility").all()
    serializer_class = MaintenanceRecordSerializer
    allowed_roles = MANAGEMENT_ROLES
    search_fields = ["title", "facility__name"]


class ProspectViewSet(ClubScopedViewSet):
    queryset = Prospect.objects.all()
    serializer_class = ProspectSerializer
    allowed_roles = MANAGEMENT_ROLES | {User.Roles.SCOUT}
    write_roles = allowed_roles
    search_fields = ["full_name", "position", "nationality"]
    ordering_fields = ["full_name", "technical_rating", "physical_rating", "estimated_cost"]


class NotificationViewSet(ClubScopedViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer
    write_roles = None
    delete_roles = None

    def get_queryset(self):
        return super().get_queryset().filter(recipient=self.request.user)

    def perform_create(self, serializer):
        user = self.request.user
        if not user.club_id:
            raise serializers.ValidationError({"club": "الحساب غير مرتبط بنادٍ."})
        serializer.save(club=user.club, recipient=user)

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save(update_fields=["is_read"])
        return Response(self.get_serializer(notification).data)


class UserViewSet(ClubScopedViewSet):
    queryset = User.objects.all()
    serializer_class = ManagedUserSerializer
    allowed_roles = MANAGEMENT_ROLES
    search_fields = ["username", "email", "first_name", "last_name", "role"]
    ordering = ["username"]
    ordering_fields = ["username", "email", "role", "is_active"]

    def perform_update(self, serializer):
        user = self.request.user
        target = self.get_object()
        if user.role != User.Roles.SUPER_ADMIN and target.role in (User.Roles.SUPER_ADMIN, User.Roles.CLUB_OWNER):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("لا تملك صلاحية تعديل هذا الحساب.")
        if target.pk == user.pk and (
            self.request.data.get("role") not in (None, user.role)
            or self.request.data.get("is_active") in (False, "false", "False")
        ):
            raise serializers.ValidationError("لا يمكنك تغيير دور حسابك أو تعطيله من هذه الصفحة.")
        super().perform_update(serializer)

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            raise serializers.ValidationError("لا يمكنك حذف حسابك الحالي.")
        if self.request.user.role != User.Roles.SUPER_ADMIN and instance.role in (
            User.Roles.SUPER_ADMIN,
            User.Roles.CLUB_OWNER,
        ):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("لا تملك صلاحية حذف هذا الحساب.")
        super().perform_destroy(instance)


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related("actor").all()
    serializer_class = AuditLogSerializer

    def get_queryset(self):
        if self.request.user.role not in MANAGEMENT_ROLES:
            return AuditLog.objects.none()
        return super().get_queryset()

    def list(self, request, *args, **kwargs):
        logs = self.get_queryset().order_by("-created_at")[:100]
        return Response(self.get_serializer(logs, many=True).data)


class DashboardView(APIView):
    @extend_schema(responses=DashboardSerializer)
    def get(self, request):
        user = request.user
        if user.role != User.Roles.SUPER_ADMIN and not user.club_id:
            return Response({"detail": "الحساب غير مرتبط بنادٍ."}, status=status.HTTP_403_FORBIDDEN)
        club_filter = {} if user.role == User.Roles.SUPER_ADMIN else {"club_id": user.club_id}
        players = Player.objects.filter(**club_filter)
        now = timezone.now()
        matches = Match.objects.filter(**club_filter)
        trainings = TrainingSession.objects.filter(**club_filter)
        contracts = Contract.objects.filter(**club_filter)
        financials = FinancialRecord.objects.filter(**club_filter)
        can_financial = user.role in FINANCIAL_ROLES
        revenue = financials.filter(record_type="revenue").aggregate(total=Sum("amount"))["total"] or 0
        expenses = financials.filter(record_type="expense").aggregate(total=Sum("amount"))["total"] or 0
        expiring = contracts.filter(end_date__lte=timezone.localdate() + timedelta(days=30), is_archived=False).count()
        local_now = timezone.localtime(now)
        month_indexes = [
            local_now.year * 12 + local_now.month - 1 - offset
            for offset in range(5, -1, -1)
        ]
        month_starts = []
        for month_index in month_indexes:
            year, zero_based_month = divmod(month_index, 12)
            month_starts.append(timezone.make_aware(
                datetime(year, zero_based_month + 1, 1),
                timezone.get_current_timezone(),
            ))
        next_month_index = month_indexes[-1] + 1
        next_month_year, next_month_zero_based = divmod(next_month_index, 12)
        next_month_start = timezone.make_aware(
            datetime(next_month_year, next_month_zero_based + 1, 1),
            timezone.get_current_timezone(),
        )
        training_groups = trainings.filter(
            scheduled_at__gte=month_starts[0],
            scheduled_at__lt=next_month_start,
        ).annotate(
            month=TruncMonth("scheduled_at"),
        ).values("month").annotate(
            sessions=Count("id"),
            average_load=Avg("training_load"),
        )
        training_by_month = {
            month_start.strftime("%Y-%m"): {
                "month": month_start.date().isoformat(),
                "sessions": 0,
                "average_load": None,
            }
            for month_start in month_starts
        }
        for group in training_groups:
            month_key = timezone.localtime(group["month"]).strftime("%Y-%m")
            training_by_month[month_key] = {
                "month": group["month"].date().isoformat(),
                "sessions": group["sessions"],
                "average_load": (
                    float(group["average_load"])
                    if group["average_load"] is not None
                    else None
                ),
            }
        training_series = list(training_by_month.values())
        training_summary = trainings.filter(
            scheduled_at__gte=month_starts[0],
            scheduled_at__lt=next_month_start,
        ).aggregate(
            total_sessions=Count("id"),
            average_load=Avg("training_load"),
        )
        recent_activity = list(
            AuditLog.objects.filter(**club_filter)
            .order_by("-created_at")
            .values("action", "object_name", "created_at")[:5]
        )
        return Response({
            "players_total": players.filter(is_archived=False).count(),
            "players_active": players.filter(status="active", is_archived=False).count(),
            "players_injured": players.filter(status="injured", is_archived=False).count(),
            "upcoming_matches": matches.filter(match_date__gte=now).count(),
            "upcoming_training": trainings.filter(scheduled_at__gte=now).count(),
            "expiring_contracts": expiring,
            "revenue": float(revenue) if can_financial else None,
            "expenses": float(expenses) if can_financial else None,
            "financial_access": can_financial,
            "training_series": training_series,
            "training_summary": {
                "total_sessions": training_summary["total_sessions"],
                "average_load": (
                    float(training_summary["average_load"])
                    if training_summary["average_load"] is not None
                    else None
                ),
            },
            "recent_activity": recent_activity,
        })


class PerformanceAnalysisView(APIView):
    @extend_schema(responses=PerformanceAnalysisSerializer)
    def get(self, request):
        performance_roles = MANAGEMENT_ROLES | {
            User.Roles.HEAD_COACH,
            User.Roles.ASSISTANT_COACH,
            User.Roles.FITNESS_COACH,
            User.Roles.SCOUT,
        }
        if request.user.role not in performance_roles:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("تحليل الأداء متاح للطاقم الفني والإدارة المخولة فقط.")
        if request.user.role != User.Roles.SUPER_ADMIN and not request.user.club_id:
            return Response({"detail": "الحساب غير مرتبط بنادٍ."}, status=status.HTTP_403_FORBIDDEN)
        filters = {} if request.user.role == User.Roles.SUPER_ADMIN else {"club_id": request.user.club_id}
        players = Player.objects.filter(is_archived=False, **filters).order_by("-coach_rating", "-goals")[:20]
        return Response({
            "as_of": timezone.now(),
            "methodology": "عرض إحصائي وصفي من تقييم المدرب والأهداف والتمريرات المسجلة؛ لا يمثل نموذجاً تنبؤياً.",
            "players": [{
                "id": player.id,
                "name": player.full_name,
                "position": player.position,
                "rating": float(player.coach_rating),
                "goals": player.goals,
                "assists": player.assists,
            } for player in players],
        })


class InjuryRiskAnalysisView(APIView):
    @extend_schema(responses=InjuryRiskAnalysisSerializer)
    def get(self, request):
        if request.user.role not in MEDICAL_ROLES:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("تحليل بيانات الإصابات متاح للطاقم الطبي وإدارة النادي المخولة فقط.")
        if request.user.role != User.Roles.SUPER_ADMIN and not request.user.club_id:
            return Response({"detail": "الحساب غير مرتبط بنادٍ."}, status=status.HTTP_403_FORBIDDEN)
        filters = {} if request.user.role == User.Roles.SUPER_ADMIN else {"club_id": request.user.club_id}
        now = timezone.now()
        since = now - timedelta(days=28)
        players = Player.objects.filter(is_archived=False, **filters)
        injury_totals = {
            row["player_id"]: row["total"]
            for row in MedicalRecord.objects.filter(
                injury_date__gte=now.date() - timedelta(days=365),
                **filters,
            ).values("player_id").annotate(total=Count("id"))
        }
        training_totals = {
            row["player_id"]: row
            for row in TrainingAttendance.objects.filter(
                session__scheduled_at__gte=since,
                load__isnull=False,
                **filters,
            ).values("player_id").annotate(total=Count("id"), average_load=Avg("load"))
        }
        observations = []
        for player in players:
            attendance = training_totals.get(player.id, {})
            observations.append({
                "player_id": player.id,
                "player": player.full_name,
                "injuries_last_year": injury_totals.get(player.id, 0),
                "training_sessions_with_load_last_28_days": attendance.get("total", 0),
                "average_recorded_load": round(float(attendance["average_load"]), 2) if attendance.get("average_load") is not None else None,
                "risk_score": None,
            })
        return Response({
            "as_of": now,
            "assessment": "insufficient_data",
            "note": "لا تُحسب نسبة خطر؛ سجل الإصابات وحده لا يكفي لتدريب أو التحقق من نموذج تنبؤي. هذه مؤشرات وصفية وليست تشخيصاً طبياً.",
            "players": observations,
        })


class AiAssistantView(APIView):
    @extend_schema(request=AiAssistantRequestSerializer, responses=AiAssistantResponseSerializer)
    def post(self, request):
        request_serializer = AiAssistantRequestSerializer(data=request.data)
        request_serializer.is_valid(raise_exception=True)
        question = request_serializer.validated_data["question"].strip()
        if not question:
            raise serializers.ValidationError({"question": "يرجى إدخال سؤال."})
        user = request.user
        if user.role != User.Roles.SUPER_ADMIN and not user.club_id:
            return Response({"detail": "الحساب غير مرتبط بنادٍ."}, status=status.HTTP_403_FORBIDDEN)
        club_filter = {} if user.role == User.Roles.SUPER_ADMIN else {"club_id": user.club_id}
        text = question.lower()

        if any(word in text for word in ("مصاب", "injured", "إصابة")):
            count = Player.objects.filter(status="injured", **club_filter).count()
            return Response({"answer": f"يوجد حالياً {count} لاعب مصاب.", "source": "ملفات اللاعبين", "generated_at": timezone.now()})
        if any(word in text for word in ("عقد", "contracts")):
            soon = timezone.localdate() + timedelta(days=30)
            count = Contract.objects.filter(end_date__lte=soon, is_archived=False, **club_filter).count()
            return Response({"answer": f"يوجد {count} عقداً تنتهي خلال 30 يوماً.", "source": "سجل العقود", "generated_at": timezone.now()})
        if any(word in text for word in ("مصروف", "expense", "الإيراد", "revenue")):
            if user.role not in FINANCIAL_ROLES:
                return Response({"answer": "لا تملك صلاحية الاطلاع على البيانات المالية.", "source": "قيود الصلاحيات", "generated_at": timezone.now()})
            totals = FinancialRecord.objects.filter(**club_filter).aggregate(
                revenue=Sum("amount", filter=Q(record_type="revenue")),
                expense=Sum("amount", filter=Q(record_type="expense")),
            )
            return Response({
                "answer": f"الإيرادات {float(totals['revenue'] or 0):,.2f}، والمصروفات {float(totals['expense'] or 0):,.2f}.",
                "source": "السجل المالي",
                "generated_at": timezone.now(),
            })
        if any(word in text for word in ("لاعب", "players", "team")):
            players = Player.objects.filter(is_archived=False, **club_filter)
            return Response({
                "answer": f"يوجد {players.count()} لاعب مسجل، منهم {players.filter(status='active').count()} لاعب نشط.",
                "source": "قاعدة بيانات اللاعبين",
                "generated_at": timezone.now(),
            })
        return Response({
            "answer": "يمكنني الإجابة عن عدد اللاعبين المصابين، العقود القريبة الانتهاء، المصروفات والإيرادات، وحالة اللاعبين.",
            "source": "مساعد SPORTIX AI (إجابات إحصائية محدودة، وليست نموذجاً لغوياً)",
            "generated_at": timezone.now(),
        })
