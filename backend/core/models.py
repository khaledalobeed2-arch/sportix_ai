from django.contrib.auth.models import AbstractUser
from django.core.validators import FileExtensionValidator
from django.db import models

from .validators import validate_image_size


class Club(models.Model):
    name_ar = models.CharField(max_length=150, default="نادي سراقب الرياضي")
    name_en = models.CharField(max_length=150, default="SARAQEB SPORTING CLUB")
    primary_color = models.CharField(max_length=7, default="#125DA8")
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name_ar


class Season(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="seasons")
    name = models.CharField(max_length=60)
    start_date = models.DateField()
    end_date = models.DateField()
    is_current = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["club", "name"], name="unique_season_per_club"),
            models.CheckConstraint(condition=models.Q(end_date__gte=models.F("start_date")), name="season_end_after_start"),
        ]
        ordering = ["-start_date"]

    def __str__(self):
        return self.name


class Team(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="teams")
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=60, blank=True)
    seasons = models.ManyToManyField(Season, blank=True, related_name="teams")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["club", "name"], name="unique_team_per_club")]

    def __str__(self):
        return self.name


class User(AbstractUser):
    class Roles(models.TextChoices):
        SUPER_ADMIN = "super_admin", "Super Admin"
        CLUB_OWNER = "club_owner", "Club Owner"
        CLUB_MANAGER = "club_manager", "Club Manager"
        CONTENT_EDITOR = "content_editor", "Content Editor"
        HEAD_COACH = "head_coach", "Head Coach"
        ASSISTANT_COACH = "assistant_coach", "Assistant Coach"
        MEDICAL_STAFF = "medical_staff", "Medical Staff"
        FITNESS_COACH = "fitness_coach", "Fitness Coach"
        FINANCIAL_MANAGER = "financial_manager", "Financial Manager"
        SCOUT = "scout", "Scout"
        PLAYER = "player", "Player"

    club = models.ForeignKey(Club, on_delete=models.CASCADE, null=True, blank=True, related_name="users")
    role = models.CharField(max_length=30, choices=Roles.choices, default=Roles.CLUB_MANAGER)
    avatar = models.ImageField(
        upload_to="avatars/",
        null=True,
        blank=True,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp"]), validate_image_size],
    )
    phone = models.CharField(max_length=30, blank=True)


class Player(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "نشط"
        INACTIVE = "inactive", "غير نشط"
        INJURED = "injured", "مصاب"
        LOANED = "loaned", "معار"

    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="players")
    team = models.ForeignKey(Team, on_delete=models.SET_NULL, null=True, blank=True, related_name="players")
    full_name = models.CharField(max_length=150)
    photo = models.ImageField(
        upload_to="players/",
        null=True,
        blank=True,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp"]), validate_image_size],
    )
    player_number = models.PositiveIntegerField(null=True, blank=True)
    position = models.CharField(max_length=60)
    date_of_birth = models.DateField(null=True, blank=True)
    nationality = models.CharField(max_length=80, blank=True)
    height_cm = models.PositiveIntegerField(null=True, blank=True)
    weight_kg = models.PositiveIntegerField(null=True, blank=True)
    preferred_foot = models.CharField(max_length=20, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    joined_at = models.DateField(null=True, blank=True)
    salary = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    goals = models.PositiveIntegerField(default=0)
    assists = models.PositiveIntegerField(default=0)
    coach_rating = models.DecimalField(max_digits=4, decimal_places=2, default=0)
    is_archived = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["full_name"]

    def __str__(self):
        return self.full_name


class PublicContent(models.Model):
    class Kind(models.TextChoices):
        NEWS = "news", "خبر"
        ANNOUNCEMENT = "announcement", "إعلان"
        MATCH = "match", "مباراة"
        TEAM = "team", "فريق"
        PLAYER = "player", "لاعب"
        ACHIEVEMENT = "achievement", "إنجاز"
        GALLERY = "gallery", "معرض"
        SPONSOR = "sponsor", "راعٍ أو شريك"
        ACADEMY = "academy", "الأكاديمية"
        PAGE = "page", "صفحة"

    class Status(models.TextChoices):
        DRAFT = "draft", "مسودة"
        PENDING_REVIEW = "pending_review", "بانتظار الاعتماد"
        PUBLISHED = "published", "منشور"
        ARCHIVED = "archived", "مؤرشف"

    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="public_content")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    slug = models.SlugField(max_length=180, allow_unicode=True)
    title_ar = models.CharField(max_length=180)
    title_en = models.CharField(max_length=180, blank=True)
    summary_ar = models.CharField(max_length=360, blank=True)
    summary_en = models.CharField(max_length=360, blank=True)
    body_ar = models.TextField(blank=True)
    body_en = models.TextField(blank=True)
    event_date = models.DateTimeField(null=True, blank=True)
    opponent = models.CharField(max_length=150, blank=True)
    competition = models.CharField(max_length=150, blank=True)
    venue = models.CharField(max_length=150, blank=True)
    home_score = models.PositiveSmallIntegerField(null=True, blank=True)
    away_score = models.PositiveSmallIntegerField(null=True, blank=True)
    image = models.ImageField(
        upload_to="public-site/",
        null=True,
        blank=True,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp"]), validate_image_size],
    )
    video_url = models.URLField(blank=True)
    seo_title_ar = models.CharField(max_length=180, blank=True)
    seo_title_en = models.CharField(max_length=180, blank=True)
    seo_description_ar = models.CharField(max_length=300, blank=True)
    seo_description_en = models.CharField(max_length=300, blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.DRAFT)
    publish_at = models.DateTimeField(null=True, blank=True)
    is_featured = models.BooleanField(default=False)
    sort_order = models.PositiveSmallIntegerField(default=0)
    consent_confirmed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["club", "slug"], name="unique_public_content_slug_per_club"),
        ]
        indexes = [
            models.Index(fields=["club", "kind", "status", "publish_at"], name="public_content_live_idx"),
        ]
        ordering = ["-is_featured", "sort_order", "-publish_at", "-created_at"]

    def __str__(self):
        return self.title_ar


class PublicSiteSettings(models.Model):
    club = models.OneToOneField(Club, on_delete=models.CASCADE, related_name="public_site_settings")
    club_name_ar = models.CharField(max_length=150, default="نادي سراقب الرياضي")
    club_name_en = models.CharField(max_length=150, default="SARAQEB SPORTING CLUB")
    tagline_ar = models.CharField(max_length=240, blank=True)
    tagline_en = models.CharField(max_length=240, blank=True)
    about_ar = models.TextField(blank=True)
    about_en = models.TextField(blank=True)
    history_ar = models.TextField(blank=True)
    history_en = models.TextField(blank=True)
    vision_ar = models.TextField(blank=True)
    vision_en = models.TextField(blank=True)
    mission_ar = models.TextField(blank=True)
    mission_en = models.TextField(blank=True)
    goals_ar = models.TextField(blank=True)
    goals_en = models.TextField(blank=True)
    values_ar = models.TextField(blank=True)
    values_en = models.TextField(blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=30, blank=True)
    address_ar = models.CharField(max_length=240, blank=True)
    address_en = models.CharField(max_length=240, blank=True)
    facebook_url = models.URLField(blank=True)
    instagram_url = models.URLField(blank=True)
    youtube_url = models.URLField(blank=True)
    location_url = models.URLField(blank=True)
    hero_image = models.ImageField(
        upload_to="public-site/",
        null=True,
        blank=True,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp"]), validate_image_size],
    )
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Public website settings for {self.club.name_ar}"


class PublicSubmission(models.Model):
    class Kind(models.TextChoices):
        CONTACT = "contact", "رسالة تواصل"
        ACADEMY = "academy", "طلب انتساب"

    class Status(models.TextChoices):
        NEW = "new", "جديد"
        REVIEWING = "reviewing", "قيد المراجعة"
        CONTACTED = "contacted", "تم التواصل"
        CLOSED = "closed", "مغلق"

    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="public_submissions")
    kind = models.CharField(max_length=12, choices=Kind.choices)
    name = models.CharField(max_length=120)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    age = models.PositiveSmallIntegerField(null=True, blank=True)
    sport = models.CharField(max_length=80, blank=True)
    subject = models.CharField(max_length=160, blank=True)
    message = models.TextField()
    internal_notes = models.TextField(blank=True)
    privacy_consent = models.BooleanField(default=False)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.NEW)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.get_kind_display()} - {self.name}"


class MedicalRecord(models.Model):
    class Readiness(models.TextChoices):
        READY = "ready", "جاهز للمشاركة"
        RESTRICTED = "restricted", "جاهز مع قيود"
        FOLLOW_UP = "follow_up", "يحتاج إلى متابعة"
        NOT_READY = "not_ready", "غير جاهز طبياً"

    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="medical_records")
    player = models.ForeignKey(Player, on_delete=models.CASCADE, related_name="medical_records")
    injury_type = models.CharField(max_length=120)
    injury_date = models.DateField()
    severity = models.CharField(max_length=30, blank=True)
    examination_results = models.TextField(blank=True)
    medication = models.TextField(blank=True)
    allergies = models.TextField(blank=True)
    surgery = models.TextField(blank=True)
    rehabilitation_plan = models.TextField(blank=True)
    estimated_recovery_days = models.PositiveIntegerField(null=True, blank=True)
    readiness = models.CharField(max_length=20, choices=Readiness.choices, default=Readiness.FOLLOW_UP)
    private_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class TrainingSession(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="training_sessions")
    title = models.CharField(max_length=150)
    session_type = models.CharField(max_length=80)
    scheduled_at = models.DateTimeField()
    venue = models.CharField(max_length=120, blank=True)
    coach = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="coached_sessions")
    players = models.ManyToManyField(Player, blank=True, related_name="training_sessions")
    attendance_count = models.PositiveIntegerField(default=0)
    training_load = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    notes = models.TextField(blank=True)


class TrainingAttendance(models.Model):
    class Status(models.TextChoices):
        PRESENT = "present", "حاضر"
        ABSENT = "absent", "غائب"
        EXCUSED = "excused", "بعذر"
        LATE = "late", "متأخر"

    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="training_attendance")
    session = models.ForeignKey(TrainingSession, on_delete=models.CASCADE, related_name="attendance_records")
    player = models.ForeignKey(Player, on_delete=models.CASCADE, related_name="attendance_records")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PRESENT)
    load = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["session", "player"], name="unique_player_attendance_per_session")]


class Match(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="matches")
    opponent = models.CharField(max_length=150)
    competition = models.CharField(max_length=150, blank=True)
    season = models.CharField(max_length=30, blank=True)
    match_date = models.DateTimeField()
    venue = models.CharField(max_length=150, blank=True)
    home_score = models.PositiveIntegerField(null=True, blank=True)
    away_score = models.PositiveIntegerField(null=True, blank=True)
    lineup = models.ManyToManyField(Player, blank=True, related_name="matches")
    report = models.TextField(blank=True)


class MatchEvent(models.Model):
    class EventType(models.TextChoices):
        GOAL = "goal", "هدف"
        ASSIST = "assist", "تمريرة حاسمة"
        YELLOW_CARD = "yellow_card", "بطاقة صفراء"
        RED_CARD = "red_card", "بطاقة حمراء"
        SUBSTITUTION = "substitution", "تبديل"

    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="match_events")
    match = models.ForeignKey(Match, on_delete=models.CASCADE, related_name="events")
    player = models.ForeignKey(Player, on_delete=models.SET_NULL, null=True, blank=True, related_name="match_events")
    event_type = models.CharField(max_length=20, choices=EventType.choices)
    minute = models.PositiveSmallIntegerField()
    details = models.CharField(max_length=250, blank=True)


class Contract(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="contracts")
    title = models.CharField(max_length=150)
    party_name = models.CharField(max_length=150)
    contract_type = models.CharField(max_length=50)
    start_date = models.DateField()
    end_date = models.DateField()
    salary = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_archived = models.BooleanField(default=False)


class FinancialRecord(models.Model):
    class Type(models.TextChoices):
        REVENUE = "revenue", "إيراد"
        EXPENSE = "expense", "مصروف"

    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="financial_records")
    record_type = models.CharField(max_length=20, choices=Type.choices)
    category = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    description = models.TextField(blank=True)
    due_date = models.DateField(null=True, blank=True)
    paid = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class Notification(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="notifications")
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=150)
    details = models.TextField(blank=True)
    notification_type = models.CharField(max_length=50, default="system")
    priority = models.CharField(max_length=20, default="normal")
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class AuditLog(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="audit_logs")
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    action = models.CharField(max_length=100)
    object_name = models.CharField(max_length=150)
    details = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class Employee(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="employees")
    full_name = models.CharField(max_length=150)
    position = models.CharField(max_length=100)
    department = models.CharField(max_length=80, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    email = models.EmailField(blank=True)
    start_date = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.full_name


class Facility(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="facilities")
    name = models.CharField(max_length=120)
    facility_type = models.CharField(max_length=60)
    location = models.CharField(max_length=150, blank=True)
    capacity = models.PositiveIntegerField(null=True, blank=True)
    is_available = models.BooleanField(default=True)
    notes = models.TextField(blank=True)

    def __str__(self):
        return self.name


class Equipment(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="equipment")
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=80, blank=True)
    quantity = models.PositiveIntegerField(default=0)
    reorder_level = models.PositiveIntegerField(default=0)
    condition = models.CharField(max_length=40, default="جيد")
    location = models.CharField(max_length=120, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def is_low_stock(self):
        return self.quantity <= self.reorder_level

    def __str__(self):
        return self.name


class MaintenanceRecord(models.Model):
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="maintenance_records")
    facility = models.ForeignKey(Facility, on_delete=models.CASCADE, related_name="maintenance_records")
    title = models.CharField(max_length=150)
    scheduled_date = models.DateField()
    completed_date = models.DateField(null=True, blank=True)
    cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    notes = models.TextField(blank=True)


class Prospect(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "جديد"
        REVIEWING = "reviewing", "قيد التقييم"
        SHORTLISTED = "shortlisted", "قائمة مختصرة"
        SIGNED = "signed", "تم التعاقد"
        REJECTED = "rejected", "مرفوض"

    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name="prospects")
    full_name = models.CharField(max_length=150)
    position = models.CharField(max_length=60)
    date_of_birth = models.DateField(null=True, blank=True)
    nationality = models.CharField(max_length=80, blank=True)
    technical_rating = models.DecimalField(max_digits=4, decimal_places=2, default=0)
    physical_rating = models.DecimalField(max_digits=4, decimal_places=2, default=0)
    estimated_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    report = models.TextField(blank=True)
    video_url = models.URLField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NEW)
    created_at = models.DateTimeField(auto_now_add=True)
