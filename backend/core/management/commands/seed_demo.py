from datetime import date, timedelta
import os
import secrets
from django.core.management.base import BaseCommand
from django.utils import timezone

from core.models import (
    Club, Contract, Employee, Equipment, Facility, FinancialRecord, Match,
    MedicalRecord, Player, Prospect, PublicContent, PublicSiteSettings,
    PublicSubmission, Season, Team, TrainingSession, User,
)


class Command(BaseCommand):
    help = "Creates isolated demo club data and a club-manager account"

    def handle(self, *args, **options):
        configured_password = os.getenv("DEMO_ADMIN_PASSWORD")
        demo_password = configured_password or secrets.token_urlsafe(18)
        club = Club.objects.filter(name_ar="نادي سراقب الرياضي", is_demo=True).order_by("pk").first()
        if club is None:
            club = Club.objects.create(
                name_ar="نادي سراقب الرياضي",
                name_en="SARAQEB SPORTING CLUB",
                is_demo=True,
            )

        demo_user_created = False
        demo_password_reset = False
        demo_user = User.objects.filter(
            club=club,
            username__startswith="demo-manager",
            role=User.Roles.CLUB_MANAGER,
        ).order_by("username").first()
        if demo_user is None:
            username = "demo-manager"
            suffix = 2
            while User.objects.filter(username=username).exists():
                username = f"demo-manager-{suffix}"
                suffix += 1
            demo_user = User.objects.create_user(
                username=username,
                password=demo_password,
                club=club,
                role=User.Roles.CLUB_MANAGER,
            )
            demo_user_created = True
        elif configured_password:
            demo_user.set_password(demo_password)
            demo_user.save(update_fields=["password"])
            demo_password_reset = True

        players = [
            ("محمد الدالاتي", "حارس مرمى", "active", 1),
            ("أحمد الحسن", "مدافع", "active", 4),
            ("معتز الخطيب", "وسط", "injured", 8),
            ("يوسف البكر", "مهاجم", "active", 9),
            ("خالد الشامي", "مهاجم", "active", 11),
        ]
        for index, (name, position, status, number) in enumerate(players, start=1):
            player, _ = self.get_or_create_first(
                Player,
                club=club,
                full_name=name,
                defaults={
                    "position": position,
                    "status": status,
                    "player_number": number,
                    "nationality": "سوريا",
                    "joined_at": date.today() - timedelta(days=300),
                    "goals": 3 * index,
                    "assists": index,
                    "coach_rating": 7 + index * 0.2,
                },
            )

        injured = Player.objects.filter(club=club, status="injured").first()
        if injured:
            self.get_or_create_first(
                MedicalRecord,
                club=club,
                player=injured,
                injury_date=date.today() - timedelta(days=12),
                defaults={
                    "injury_type": "شد عضلي",
                    "severity": "متوسط",
                    "rehabilitation_plan": "جلسات تأهيل تدريجي",
                    "estimated_recovery_days": 18,
                    "readiness": "restricted",
                },
            )

        season, _ = Season.objects.get_or_create(
            club=club,
            name="2026-2027",
            defaults={"start_date": date(2026, 8, 1), "end_date": date(2027, 6, 30), "is_current": True},
        )
        team, _ = Team.objects.get_or_create(club=club, name="الفريق الأول", defaults={"category": "رجال"})
        team.seasons.add(season)
        Player.objects.filter(club=club).update(team=team)
        self.get_or_create_first(
            Employee,
            club=club,
            full_name="سامر العلي",
            defaults={"position": "مدرب رئيسي", "department": "الفريق الأول", "email": "coach@example.invalid"},
        )
        self.get_or_create_first(
            Facility,
            club=club,
            name="ملعب النادي",
            defaults={"facility_type": "ملعب كرة قدم", "location": "سراقب", "capacity": 1500},
        )
        self.get_or_create_first(
            Equipment,
            club=club,
            name="كرات تدريب",
            defaults={"category": "تدريب", "quantity": 24, "reorder_level": 8},
        )
        self.get_or_create_first(
            Prospect,
            club=club,
            full_name="مرشح تجريبي",
            defaults={"position": "وسط", "nationality": "سوريا", "technical_rating": 7.5, "physical_rating": 7.0},
        )

        self.get_or_create_first(
            TrainingSession,
            club=club,
            title="تمرين تكتيكي",
            session_type="تكتيكي",
            defaults={"scheduled_at": timezone.now() + timedelta(days=1), "venue": "ملعب النادي", "attendance_count": 18, "training_load": 72},
        )
        self.get_or_create_first(
            Match,
            club=club,
            opponent="نادي حماة",
            competition="دوري الدرجة الأولى",
            defaults={"match_date": timezone.now() + timedelta(days=5), "season": "2026-2027", "venue": "ملعب سراقب"},
        )
        self.get_or_create_first(
            Contract,
            club=club,
            title="عقد لاعب",
            party_name="يوسف البكر",
            defaults={
                "contract_type": "player",
                "start_date": date.today() - timedelta(days=300),
                "end_date": date.today() + timedelta(days=20),
                "salary": 150000,
            },
        )
        self.get_or_create_first(
            FinancialRecord,
            club=club,
            record_type="revenue",
            category="رعاية",
            amount=250000,
        )
        self.get_or_create_first(
            FinancialRecord,
            club=club,
            record_type="expense",
            category="رواتب",
            amount=180000,
        )

        self.seed_public_site_examples(club)

        self.stdout.write(self.style.SUCCESS(
            f"Seeded demo data for club ID {club.pk}. The demo club is marked is_demo=True."
        ))
        self.stdout.write(
            f"Public site: {PublicContent.objects.filter(club=club).count()} labeled CMS examples "
            "and a sample inbox request."
        )
        if demo_user_created or demo_password_reset:
            self.stdout.write(f"Demo login (shown once): {demo_user.username} / {demo_password}")
        else:
            self.stdout.write(f"Existing demo account password was left unchanged: {demo_user.username}")

    @staticmethod
    def get_or_create_first(model, defaults=None, **lookup):
        instance = model.objects.filter(**lookup).first()
        if instance:
            return instance, False
        return model.objects.create(**lookup, **(defaults or {})), True

    def seed_public_site_examples(self, club):
        site, _ = PublicSiteSettings.objects.get_or_create(club=club)
        settings_examples = {
            "tagline_ar": "نموذج تجريبي للموقع الرسمي — استبدله بوصف النادي المعتمد.",
            "tagline_en": "Demo website tagline — replace with club-approved wording.",
            "about_ar": "هذه نبذة تجريبية لشرح إدارة الموقع. يضيف النادي هنا معلوماته المعتمدة.",
            "about_en": "This sample introduction demonstrates website editing. Replace it with approved club information.",
            "history_ar": "مثال توضيحي فقط — يضاف تاريخ النادي بعد اعتماده من الإدارة.",
            "history_en": "Demonstration only — add the club's verified history after approval.",
            "vision_ar": "مثال على الرؤية — أدخل الرؤية الرسمية المعتمدة.",
            "vision_en": "Sample vision — enter the club-approved vision.",
            "mission_ar": "مثال على الرسالة — أدخل رسالة النادي الرسمية.",
            "mission_en": "Sample mission — enter the club-approved mission.",
            "goals_ar": "أمثلة توضيحية للأهداف — تستبدل بأهداف النادي المعتمدة.",
            "goals_en": "Sample goals — replace with the club's approved goals.",
            "values_ar": "مثال توضيحي للقيم الرياضية — أضف القيم التي يعتمدها النادي.",
            "values_en": "Sample sporting values — enter those adopted by the club.",
        }
        changed_settings = []
        for field, value in settings_examples.items():
            if not getattr(site, field):
                setattr(site, field, value)
                changed_settings.append(field)
        if changed_settings:
            site.save(update_fields=[*changed_settings, "updated_at"])

        now = timezone.now()
        examples = [
            {
                "kind": PublicContent.Kind.NEWS,
                "slug": "demo-news",
                "title_ar": "مثال تجريبي: خبر عن نشاط رياضي",
                "title_en": "Demo example: Club activity news",
                "summary_ar": "مثال يوضح شكل الخبر بعد نشره على الموقع.",
                "summary_en": "A sample showing how published club news appears.",
                "body_ar": "هذا نص توضيحي وليس خبراً حقيقياً. من لوحة إدارة الموقع يمكن كتابة الخبر باللغتين وإرفاق صورة معتمدة ثم نشره.",
                "body_en": "This is demonstration copy, not a real news report. The CMS lets staff write in both languages, attach an approved image and publish it.",
                "status": PublicContent.Status.PUBLISHED,
                "is_featured": True,
            },
            {
                "kind": PublicContent.Kind.ANNOUNCEMENT,
                "slug": "demo-announcement",
                "title_ar": "مثال تجريبي: إعلان للنادي",
                "title_en": "Demo example: Club announcement",
                "summary_ar": "نموذج توضيحي لإعلان رسمي — لا يتضمن موعداً أو فعالية حقيقية.",
                "summary_en": "A sample announcement; it does not describe a real event or date.",
                "body_ar": "يكتب المسؤول هنا نص الإعلان المعتمد، ثم يختار نشره أو جدولة موعد ظهوره.",
                "body_en": "An authorized editor enters the approved announcement here and can publish it or schedule it.",
                "status": PublicContent.Status.PUBLISHED,
            },
            {
                "kind": PublicContent.Kind.ANNOUNCEMENT,
                "slug": "demo-scheduled-announcement",
                "title_ar": "مثال تجريبي: إعلان مجدول",
                "title_en": "Demo example: Scheduled announcement",
                "summary_ar": "هذا المثال مجدول ولن يظهر للزوار قبل موعد النشر.",
                "summary_en": "This example is scheduled and stays hidden until its publication time.",
                "body_ar": "يمكن تحديد تاريخ مستقبلي من محرر المحتوى لتجهيز الإعلان مسبقاً.",
                "body_en": "Choose a future publication time to prepare announcements in advance.",
                "status": PublicContent.Status.PUBLISHED,
                "publish_at": now + timedelta(days=30),
            },
            {
                "kind": PublicContent.Kind.MATCH,
                "slug": "demo-upcoming-match",
                "title_ar": "مثال تجريبي: مباراة قادمة",
                "title_en": "Demo example: Upcoming match",
                "summary_ar": "بطاقة توضيحية لعرض موعد المباراة ومنافس تجريبي.",
                "summary_en": "A sample match card showing how an upcoming fixture is displayed.",
                "body_ar": "هذه مباراة افتراضية للتوضيح فقط. استبدل المنافس والبطولة والموعد والملعب ببيانات مؤكدة.",
                "body_en": "This is a fictional example. Replace the opponent, competition, date and venue with verified details.",
                "event_date": now + timedelta(days=7),
                "opponent": "منافس تجريبي",
                "competition": "بطولة تجريبية",
                "venue": "ملعب تجريبي",
                "status": PublicContent.Status.PUBLISHED,
                "is_featured": True,
            },
            {
                "kind": PublicContent.Kind.MATCH,
                "slug": "demo-match-result",
                "title_ar": "مثال تجريبي: نتيجة مباراة",
                "title_en": "Demo example: Match result",
                "summary_ar": "النتيجة أدناه افتراضية لشرح طريقة تحديث النتائج.",
                "summary_en": "The sample score is fictional and demonstrates how results are updated.",
                "body_ar": "لا تمثل هذه النتيجة مباراة فعلية. يمكن للمسؤول تحديث النتيجة من إدارة محتوى الموقع.",
                "body_en": "This score is not from a real match. Editors can update match results in the website CMS.",
                "event_date": now - timedelta(days=2),
                "opponent": "منافس تجريبي",
                "competition": "بطولة تجريبية",
                "venue": "ملعب تجريبي",
                "home_score": 2,
                "away_score": 1,
                "status": PublicContent.Status.PUBLISHED,
            },
            {
                "kind": PublicContent.Kind.TEAM,
                "slug": "demo-team",
                "title_ar": "مثال تجريبي: بطاقة تعريف فريق",
                "title_en": "Demo example: Team profile",
                "summary_ar": "نموذج يشرح كيف تظهر معلومات الفرق.",
                "summary_en": "A sample demonstrating how team information is presented.",
                "body_ar": "هذا نص افتراضي لا يؤكد وجود فريق محدد. أضف تفاصيل الفريق بعد اعتمادها.",
                "body_en": "This sample does not claim that a particular team exists. Add details after they are approved.",
                "status": PublicContent.Status.PUBLISHED,
            },
            {
                "kind": PublicContent.Kind.PLAYER,
                "slug": "demo-player-draft",
                "title_ar": "مثال تجريبي: ملف لاعب (مسودة)",
                "title_en": "Demo example: Player profile (draft)",
                "summary_ar": "مسودة داخل لوحة الإدارة فقط — لا تُنشر قبل موافقة اللاعب والنادي.",
                "summary_en": "Visible only in the CMS; do not publish without player and club approval.",
                "body_ar": "لا يحتوي هذا المثال على اسم أو بيانات لاعب حقيقي. أضف المعلومات المصرح بها فقط، وأكد الموافقة قبل النشر.",
                "body_en": "This sample contains no real player's name or details. Add only authorized information and confirm consent before publishing.",
                "status": PublicContent.Status.DRAFT,
                "consent_confirmed": False,
            },
            {
                "kind": PublicContent.Kind.ACHIEVEMENT,
                "slug": "demo-achievement",
                "title_ar": "مثال تجريبي: بطاقة إنجاز",
                "title_en": "Demo example: Achievement card",
                "summary_ar": "لا يشير هذا المثال إلى بطولة أو جائزة حقيقية.",
                "summary_en": "This sample does not refer to a real title or award.",
                "body_ar": "يضيف النادي الإنجاز بعد التحقق من تفاصيله وتاريخه.",
                "body_en": "Add an achievement after verifying its details and date.",
                "status": PublicContent.Status.PUBLISHED,
            },
            {
                "kind": PublicContent.Kind.GALLERY,
                "slug": "demo-gallery",
                "title_ar": "مثال تجريبي: صورة من نشاط النادي",
                "title_en": "Demo example: Club activity gallery",
                "summary_ar": "ارفع صورة مرخصة أو معتمدة من النادي لإكمال بطاقة المعرض.",
                "summary_en": "Upload a club-approved image to complete this gallery item.",
                "body_ar": "لم تتم إضافة صورة لهذا المثال حتى لا تُعرض صورة غير معتمدة على أنها للنادي.",
                "body_en": "No image is attached so an unapproved image is not presented as belonging to the club.",
                "status": PublicContent.Status.PUBLISHED,
            },
            {
                "kind": PublicContent.Kind.SPONSOR,
                "slug": "demo-sponsor",
                "title_ar": "مثال تجريبي: بطاقة راعٍ أو شريك",
                "title_en": "Demo example: Sponsor or partner",
                "summary_ar": "لا يمثل هذا المثال جهة راعية أو شريكة حقيقية.",
                "summary_en": "This sample does not represent a real sponsor or partner.",
                "body_ar": "أضف شعار الجهة ورابطها بعد الحصول على الاعتماد.",
                "body_en": "Add a partner logo and link after receiving approval.",
                "status": PublicContent.Status.PUBLISHED,
            },
            {
                "kind": PublicContent.Kind.ACADEMY,
                "slug": "demo-academy",
                "title_ar": "مثال تجريبي: معلومات الانتساب",
                "title_en": "Demo example: Academy information",
                "summary_ar": "نموذج توضيحي لشرح استقبال طلبات الانتساب.",
                "summary_en": "A sample explaining how academy enquiries are collected.",
                "body_ar": "هذا المثال لا يؤكد وجود أكاديمية أو شروط انتساب فعلية. أدخل المعلومات المعتمدة قبل استقبال الطلبات.",
                "body_en": "This sample does not claim an academy or real entry requirements exist. Add approved information before accepting applications.",
                "status": PublicContent.Status.PUBLISHED,
            },
            {
                "kind": PublicContent.Kind.PAGE,
                "slug": "demo-more-information",
                "title_ar": "مثال تجريبي: صفحة معلومات إضافية",
                "title_en": "Demo example: Additional information page",
                "summary_ar": "نموذج لصفحة مستقلة ينشئها مسؤول الموقع.",
                "summary_en": "A sample standalone page created by a website editor.",
                "body_ar": "يمكن إنشاء صفحات تعريفية إضافية دون تعديل الشيفرة البرمجية.",
                "body_en": "Editors can create additional information pages without changing the source code.",
                "status": PublicContent.Status.PUBLISHED,
            },
            {
                "kind": PublicContent.Kind.ANNOUNCEMENT,
                "slug": "demo-archived-announcement",
                "title_ar": "مثال تجريبي: إعلان مؤرشف",
                "title_en": "Demo example: Archived announcement",
                "summary_ar": "مثال على محتوى محفوظ في الأرشيف ولا يظهر للزوار.",
                "summary_en": "An archived example retained in the CMS and hidden from visitors.",
                "body_ar": "يوضح هذا السجل الفرق بين النشر والأرشفة.",
                "body_en": "This record demonstrates the difference between publishing and archiving.",
                "status": PublicContent.Status.ARCHIVED,
            },
        ]
        for example in examples:
            PublicContent.objects.get_or_create(
                club=club,
                slug=example["slug"],
                defaults=example,
            )

        self.get_or_create_first(
            PublicSubmission,
            club=club,
            kind=PublicSubmission.Kind.CONTACT,
            name="زائر تجريبي",
            subject="مثال تجريبي — رسالة تواصل",
            defaults={
                "email": "visitor@example.invalid",
                "message": "هذه رسالة توضيحية داخل صندوق إدارة الموقع، وليست طلباً حقيقياً.",
                "privacy_consent": True,
            },
        )
