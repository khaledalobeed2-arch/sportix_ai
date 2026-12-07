from django.contrib.auth.password_validation import validate_password
from django.utils.text import slugify
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import (
    AuditLog, Contract, Employee, Equipment, Facility, FinancialRecord, Match,
    MatchEvent, MaintenanceRecord, MedicalRecord, Notification, Player,
    Prospect, PublicContent, PublicSiteSettings, PublicSubmission, Season,
    Team, TrainingAttendance, TrainingSession, User,
)


class SportixTokenSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["club_id"] = user.club_id
        token["role"] = user.role
        token["name"] = user.get_full_name() or user.username
        return token


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "role", "club", "avatar", "phone"]
        read_only_fields = ["club", "role"]

class ManagedUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    class Meta:
        model = User
        fields = [
            "id", "username", "email", "first_name", "last_name", "role",
            "club", "phone", "is_active", "password",
        ]
        read_only_fields = ["id", "club"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["password"].required = self.instance is None

    def validate_password(self, value):
        validate_password(value, user=self.instance)
        return value

    def validate_role(self, value):
        request = self.context.get("request")
        if request and request.user.role != User.Roles.SUPER_ADMIN and value in (
            User.Roles.SUPER_ADMIN,
            User.Roles.CLUB_OWNER,
        ):
            raise serializers.ValidationError("لا يمكن تعيين دور مالك النادي أو مشرف المنصة.")
        return value

    def create(self, validated_data):
        password = validated_data.pop("password")
        return User.objects.create_user(password=password, **validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        instance = super().update(instance, validated_data)
        if password:
            instance.set_password(password)
            instance.save(update_fields=["password"])
        return instance


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ["username", "email", "password", "first_name", "last_name"]

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        club = self.context.get("registration_club")
        if club is None:
            raise serializers.ValidationError("لم يتم إعداد نادٍ للتسجيل العام.")
        return User.objects.create_user(club=club, role=User.Roles.PLAYER, **validated_data)


class ClubRelationSerializer(serializers.ModelSerializer):
    def validate_relation_club(self, instance):
        request = self.context.get("request")
        if request and request.user.role != User.Roles.SUPER_ADMIN and instance.club_id != request.user.club_id:
            raise serializers.ValidationError("لا يمكن ربط سجل من نادٍ آخر.")
        return instance


class PlayerSerializer(ClubRelationSerializer):
    class Meta:
        model = Player
        fields = "__all__"
        read_only_fields = ["club"]

    def validate_team(self, value):
        return self.validate_relation_club(value) if value else value


class MedicalRecordSerializer(ClubRelationSerializer):
    class Meta:
        model = MedicalRecord
        fields = "__all__"
        read_only_fields = ["club"]

    def validate_player(self, value):
        return self.validate_relation_club(value)


class TrainingSessionSerializer(ClubRelationSerializer):
    class Meta:
        model = TrainingSession
        fields = "__all__"
        read_only_fields = ["club"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        request = self.context.get("request")
        club_id = request.user.club_id if request and request.user.role != User.Roles.SUPER_ADMIN else None
        players = attrs.get("players")
        if club_id and players is not None and players.exclude(club_id=club_id).exists():
            raise serializers.ValidationError({"players": "تحتوي القائمة على لاعب من نادٍ آخر."})
        coach = attrs.get("coach")
        if club_id and coach and coach.club_id != club_id:
            raise serializers.ValidationError({"coach": "المدرب لا ينتمي إلى النادي الحالي."})
        return attrs


class MatchSerializer(ClubRelationSerializer):
    class Meta:
        model = Match
        fields = "__all__"
        read_only_fields = ["club"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        request = self.context.get("request")
        club_id = request.user.club_id if request and request.user.role != User.Roles.SUPER_ADMIN else None
        lineup = attrs.get("lineup")
        if club_id and lineup is not None and lineup.exclude(club_id=club_id).exists():
            raise serializers.ValidationError({"lineup": "تحتوي التشكيلة على لاعب من نادٍ آخر."})
        return attrs


class ContractSerializer(ClubRelationSerializer):
    class Meta:
        model = Contract
        fields = "__all__"
        read_only_fields = ["club"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end_date": "تاريخ انتهاء العقد يسبق تاريخ بدايته."})
        return attrs


class FinancialRecordSerializer(ClubRelationSerializer):
    class Meta:
        model = FinancialRecord
        fields = "__all__"
        read_only_fields = ["club"]


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = "__all__"
        read_only_fields = ["club", "recipient"]


class TeamSerializer(ClubRelationSerializer):
    class Meta:
        model = Team
        fields = "__all__"
        read_only_fields = ["club"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        request = self.context.get("request")
        club_id = request.user.club_id if request and request.user.role != User.Roles.SUPER_ADMIN else None
        seasons = attrs.get("seasons")
        if club_id and seasons is not None and seasons.exclude(club_id=club_id).exists():
            raise serializers.ValidationError({"seasons": "يجب أن تنتمي المواسم إلى النادي الحالي."})
        return attrs


class SeasonSerializer(serializers.ModelSerializer):
    class Meta:
        model = Season
        fields = "__all__"
        read_only_fields = ["club"]


class EmployeeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Employee
        fields = "__all__"
        read_only_fields = ["club"]


class FacilitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Facility
        fields = "__all__"
        read_only_fields = ["club"]


class EquipmentSerializer(serializers.ModelSerializer):
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Equipment
        fields = "__all__"
        read_only_fields = ["club", "updated_at"]


class MaintenanceRecordSerializer(ClubRelationSerializer):
    class Meta:
        model = MaintenanceRecord
        fields = "__all__"
        read_only_fields = ["club"]

    def validate_facility(self, value):
        return self.validate_relation_club(value)


class ProspectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Prospect
        fields = "__all__"
        read_only_fields = ["club", "created_at"]


class PublicContentAdminSerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(allow_unicode=True, required=False, max_length=180)

    class Meta:
        model = PublicContent
        fields = [
            "id", "kind", "slug", "title_ar", "title_en", "summary_ar",
            "summary_en", "body_ar", "body_en", "event_date", "opponent",
            "competition", "venue", "home_score", "away_score", "image", "video_url",
            "seo_title_ar", "seo_title_en", "seo_description_ar",
            "seo_description_en", "status", "publish_at", "is_featured",
            "sort_order", "consent_confirmed", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        kind = attrs.get("kind", getattr(self.instance, "kind", None))
        status_value = attrs.get(
            "status",
            getattr(self.instance, "status", PublicContent.Status.DRAFT),
        )
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if user and user.role == User.Roles.CONTENT_EDITOR:
            if "status" in attrs and status_value in (
                PublicContent.Status.PUBLISHED,
                PublicContent.Status.ARCHIVED,
            ):
                raise serializers.ValidationError({
                    "status": "يمكن للمحرر حفظ المحتوى كمسودة أو إرساله للاعتماد فقط."
                })
            if (
                self.instance
                and "status" not in attrs
                and self.instance.status in (PublicContent.Status.PUBLISHED, PublicContent.Status.ARCHIVED)
            ):
                attrs["status"] = PublicContent.Status.PENDING_REVIEW
        consent_confirmed = attrs.get(
            "consent_confirmed",
            getattr(self.instance, "consent_confirmed", False),
        )
        if kind == PublicContent.Kind.PLAYER and status_value == PublicContent.Status.PUBLISHED and not consent_confirmed:
            raise serializers.ValidationError({
                "consent_confirmed": "يلزم تأكيد موافقة اللاعب قبل نشر ملفه العام."
            })
        slug = attrs.get("slug", getattr(self.instance, "slug", ""))
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if self.instance:
            club_id = self.instance.club_id
        elif request:
            club_id = getattr(user, "club_id", None) or request.data.get("club")
        else:
            club_id = None
        if slug and club_id:
            duplicates = PublicContent.objects.filter(club_id=club_id, slug=slug)
            if self.instance:
                duplicates = duplicates.exclude(pk=self.instance.pk)
            if duplicates.exists():
                raise serializers.ValidationError({"slug": "هذا الرابط مستخدم لمحتوى آخر في النادي."})
        return attrs

    def create(self, validated_data):
        slug = validated_data.get("slug")
        if not slug:
            base_slug = slugify(validated_data.get("title_en") or validated_data["title_ar"], allow_unicode=True) or "content"
            slug = base_slug
            club = validated_data["club"]
            suffix = 2
            while PublicContent.objects.filter(club=club, slug=slug).exists():
                slug = f"{base_slug}-{suffix}"
                suffix += 1
            validated_data["slug"] = slug
        return super().create(validated_data)


class PublicContentSerializer(serializers.ModelSerializer):
    published_at = serializers.SerializerMethodField()

    class Meta:
        model = PublicContent
        fields = [
            "id", "kind", "slug", "title_ar", "title_en", "summary_ar",
            "summary_en", "body_ar", "body_en", "event_date", "opponent",
            "competition", "venue", "home_score", "away_score", "image", "video_url",
            "seo_title_ar", "seo_title_en", "seo_description_ar",
            "seo_description_en", "is_featured", "published_at",
        ]

    def get_published_at(self, obj):
        return obj.publish_at or obj.created_at


class PublicSiteSettingsSerializer(serializers.ModelSerializer):
    is_demo = serializers.BooleanField(source="club.is_demo", read_only=True)

    class Meta:
        model = PublicSiteSettings
        fields = [
            "id", "is_demo", "club_name_ar", "club_name_en", "tagline_ar", "tagline_en",
            "about_ar", "about_en", "history_ar", "history_en", "vision_ar",
            "vision_en", "mission_ar", "mission_en", "goals_ar", "goals_en",
            "values_ar", "values_en", "contact_email", "contact_phone",
            "address_ar", "address_en", "facebook_url", "instagram_url",
            "youtube_url", "location_url", "hero_image", "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]


class PublicSubmissionCreateSerializer(serializers.ModelSerializer):
    website = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=200)

    class Meta:
        model = PublicSubmission
        fields = [
            "id", "kind", "name", "email", "phone", "age", "sport",
            "subject", "message", "privacy_consent", "website",
        ]
        read_only_fields = ["id"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        attrs["name"] = attrs["name"].strip()
        attrs["message"] = attrs["message"].strip()
        attrs["email"] = attrs.get("email", "").strip()
        attrs["phone"] = attrs.get("phone", "").strip()
        attrs["sport"] = attrs.get("sport", "").strip()
        if not attrs.get("privacy_consent"):
            raise serializers.ValidationError({"privacy_consent": "يجب الموافقة على سياسة الخصوصية لإرسال الطلب."})
        if attrs["kind"] == PublicSubmission.Kind.CONTACT and not (attrs["email"] or attrs["phone"]):
            raise serializers.ValidationError("أدخل بريداً إلكترونياً أو رقم هاتف للتواصل معك.")
        if attrs["kind"] == PublicSubmission.Kind.ACADEMY and not attrs["phone"]:
            raise serializers.ValidationError({"phone": "رقم الهاتف مطلوب لمراجعة طلب الانتساب."})
        if len(attrs["message"]) > 3000:
            raise serializers.ValidationError({"message": "الرسالة أطول من الحد المسموح."})
        return attrs

    def create(self, validated_data):
        validated_data.pop("website", None)
        return super().create(validated_data)


class PublicSubmissionAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = PublicSubmission
        fields = [
            "id", "kind", "name", "email", "phone", "age", "sport",
            "subject", "message", "privacy_consent", "status", "internal_notes", "created_at",
        ]
        read_only_fields = [
            "id", "kind", "name", "email", "phone", "age", "sport",
            "subject", "message", "privacy_consent", "created_at",
        ]


class TrainingAttendanceSerializer(ClubRelationSerializer):
    class Meta:
        model = TrainingAttendance
        fields = "__all__"
        read_only_fields = ["club"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        session = attrs.get("session", getattr(self.instance, "session", None))
        player = attrs.get("player", getattr(self.instance, "player", None))
        if session and player and session.club_id != player.club_id:
            raise serializers.ValidationError("لا يمكن ربط حضور لاعب بجلسة تابعة لنادٍ آخر.")
        return attrs


class MatchEventSerializer(ClubRelationSerializer):
    class Meta:
        model = MatchEvent
        fields = "__all__"
        read_only_fields = ["club"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        match = attrs.get("match", getattr(self.instance, "match", None))
        player = attrs.get("player", getattr(self.instance, "player", None))
        if match and player and match.club_id != player.club_id:
            raise serializers.ValidationError("لا يمكن إضافة لاعب من نادٍ آخر إلى حدث المباراة.")
        return attrs


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.username", read_only=True, allow_null=True)

    class Meta:
        model = AuditLog
        fields = ["id", "actor_name", "action", "object_name", "details", "created_at"]
        read_only_fields = fields


class DashboardSerializer(serializers.Serializer):
    players_total = serializers.IntegerField()
    players_active = serializers.IntegerField()
    players_injured = serializers.IntegerField()
    upcoming_matches = serializers.IntegerField()
    upcoming_training = serializers.IntegerField()
    expiring_contracts = serializers.IntegerField()
    revenue = serializers.FloatField(allow_null=True)
    expenses = serializers.FloatField(allow_null=True)
    financial_access = serializers.BooleanField()
    training_series = serializers.ListField(child=serializers.DictField())
    training_summary = serializers.DictField()
    recent_activity = serializers.ListField(child=serializers.DictField())


class AiAssistantRequestSerializer(serializers.Serializer):
    question = serializers.CharField(max_length=1000)


class AiAssistantResponseSerializer(serializers.Serializer):
    answer = serializers.CharField()
    source = serializers.CharField()
    generated_at = serializers.DateTimeField()


class PerformanceAnalysisSerializer(serializers.Serializer):
    as_of = serializers.DateTimeField()
    methodology = serializers.CharField()
    players = serializers.ListField(child=serializers.DictField())


class InjuryRiskAnalysisSerializer(serializers.Serializer):
    as_of = serializers.DateTimeField()
    assessment = serializers.CharField()
    note = serializers.CharField()
    players = serializers.ListField(child=serializers.DictField())
