from datetime import date, timedelta
from decimal import Decimal
from io import BytesIO, StringIO
from types import SimpleNamespace

from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from openpyxl import load_workbook
from rest_framework.test import APIClient

from .models import (
    AuditLog, Club, Contract, FinancialRecord, MedicalRecord, Notification,
    Player, PublicContent, PublicSubmission, TrainingSession, User,
)
from .tasks import notify_expiring_contracts
from .validators import MAX_IMAGE_UPLOAD_SIZE, validate_image_size


class ClubScopedApiTests(TestCase):
    def setUp(self):
        self.club = Club.objects.create(name_ar="النادي الأول", name_en="Club One")
        self.other_club = Club.objects.create(name_ar="النادي الثاني", name_en="Club Two")
        self.manager = User.objects.create_user(
            username="manager",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.CLUB_MANAGER,
        )
        self.other_manager = User.objects.create_user(
            username="other",
            password="test-pass-12345",
            club=self.other_club,
            role=User.Roles.CLUB_MANAGER,
        )
        self.client = APIClient()

    def test_image_upload_size_limit_rejects_oversized_files(self):
        image = SimpleNamespace(size=MAX_IMAGE_UPLOAD_SIZE + 1)
        with self.assertRaises(ValidationError):
            validate_image_size(image)

    def test_player_creation_uses_authenticated_club_and_audits(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            "/api/players/",
            {"full_name": "لاعب اختبار", "position": "وسط", "club": self.other_club.id},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        player = Player.objects.get(pk=response.data["id"])
        self.assertEqual(player.club_id, self.club.id)
        self.assertTrue(AuditLog.objects.filter(actor=self.manager, object_name="Player", action="create").exists())

    def test_players_are_isolated_between_clubs(self):
        Player.objects.create(club=self.club, full_name="لاعب النادي الأول", position="وسط")
        other_player = Player.objects.create(club=self.other_club, full_name="لاعب النادي الثاني", position="مدافع")
        self.client.force_authenticate(self.manager)
        listing = self.client.get("/api/players/")
        detail = self.client.get(f"/api/players/{other_player.id}/")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data["count"], 1)
        self.assertEqual(detail.status_code, 404)

    def test_coach_can_read_players_but_only_management_can_delete_them(self):
        coach = User.objects.create_user(
            username="read-only-coach",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.HEAD_COACH,
        )
        player = Player.objects.create(club=self.club, full_name="لاعب محمي", position="وسط")
        self.client.force_authenticate(coach)

        self.assertEqual(self.client.get("/api/players/").status_code, 200)
        create_denied = self.client.post(
            "/api/players/",
            {"full_name": "لا يضيفه المدرب", "position": "وسط"},
            format="json",
        )
        self.assertEqual(create_denied.status_code, 403)
        denied = self.client.delete(f"/api/players/{player.pk}/")
        self.assertEqual(denied.status_code, 403)
        self.assertTrue(Player.objects.filter(pk=player.pk).exists())

        self.client.force_authenticate(self.manager)
        deleted = self.client.delete(f"/api/players/{player.pk}/")
        self.assertEqual(deleted.status_code, 204)
        self.assertFalse(Player.objects.filter(pk=player.pk).exists())

    def test_medical_records_are_denied_to_coaches(self):
        coach = User.objects.create_user(
            username="coach",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.HEAD_COACH,
        )
        self.client.force_authenticate(coach)
        response = self.client.get("/api/medical/")
        self.assertEqual(response.status_code, 403)


    def test_medical_record_cannot_reference_player_from_another_club(self):
        medical_user = User.objects.create_user(
            username="medic",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.MEDICAL_STAFF,
        )
        foreign_player = Player.objects.create(club=self.other_club, full_name="لاعب أجنبي", position="حارس")
        self.client.force_authenticate(medical_user)
        response = self.client.post(
            "/api/medical/",
            {
                "player": foreign_player.id,
                "injury_type": "اختبار",
                "injury_date": date.today().isoformat(),
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(MedicalRecord.objects.exists())

    def test_financial_access_and_writes_are_restricted(self):
        FinancialRecord.objects.create(
            club=self.club,
            record_type="revenue",
            category="اختبار",
            amount=Decimal("100.00"),
        )
        coach = User.objects.create_user(
            username="finance-denied",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.HEAD_COACH,
        )
        self.client.force_authenticate(coach)
        read_response = self.client.get("/api/financials/")
        write_response = self.client.post(
            "/api/financials/",
            {"record_type": "expense", "category": "اختبار", "amount": "25.00"},
            format="json",
        )
        dashboard_response = self.client.get("/api/dashboard/")
        self.assertEqual(read_response.status_code, 403)
        self.assertEqual(write_response.status_code, 403)
        self.assertFalse(dashboard_response.data["financial_access"])
        self.assertIsNone(dashboard_response.data["revenue"])

    def test_dashboard_returns_six_month_training_trend_and_summary(self):
        current_month = timezone.localtime().replace(
            day=1, hour=12, minute=0, second=0, microsecond=0,
        )
        previous_month = current_month - timedelta(days=1)
        TrainingSession.objects.create(
            club=self.club,
            title="حصة الشهر الماضي",
            session_type="لياقة",
            scheduled_at=previous_month,
            training_load=Decimal("60.00"),
        )
        TrainingSession.objects.create(
            club=self.club,
            title="حصة هذا الشهر",
            session_type="لياقة",
            scheduled_at=timezone.now(),
            training_load=Decimal("90.00"),
        )
        self.client.force_authenticate(self.manager)

        response = self.client.get("/api/dashboard/")

        self.assertEqual(response.status_code, 200)
        series = response.data["training_series"]
        self.assertEqual(len(series), 6)
        self.assertEqual(series[0]["sessions"], 0)
        self.assertIsNone(series[0]["average_load"])
        self.assertEqual(series[-2]["month"], previous_month.strftime("%Y-%m-01"))
        self.assertEqual(series[-2]["sessions"], 1)
        self.assertEqual(series[-1]["sessions"], 1)
        self.assertEqual(response.data["training_summary"]["total_sessions"], 2)
        self.assertEqual(response.data["training_summary"]["average_load"], 75)

    @override_settings(ALLOW_PUBLIC_REGISTRATION=False)
    def test_public_registration_is_closed_by_default(self):
        response = self.client.post(
            "/api/auth/register/",
            {"username": "public", "email": "public@example.invalid", "password": "StrongPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(username="public").exists())

    def test_contract_expiry_notifications_are_scoped_and_idempotent(self):
        Contract.objects.create(
            club=self.club,
            title="عقد اختبار",
            party_name="لاعب اختبار",
            contract_type="player",
            start_date=date.today(),
            end_date=date.today(),
        )
        self.assertEqual(notify_expiring_contracts.run(), 1)
        self.assertEqual(notify_expiring_contracts.run(), 0)
        self.assertEqual(Notification.objects.filter(club=self.club).count(), 1)
        self.assertFalse(Notification.objects.filter(club=self.other_club).exists())

    def test_manager_can_create_scoped_users_but_cannot_assign_owner(self):
        self.client.force_authenticate(self.manager)
        created = self.client.post(
            "/api/users/",
            {
                "username": "new-player",
                "password": "Good-Test-Password-123!",
                "email": "new@example.invalid",
                "role": User.Roles.PLAYER,
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        new_user = User.objects.get(username="new-player")
        self.assertEqual(new_user.club_id, self.club.id)
        self.assertTrue(new_user.check_password("Good-Test-Password-123!"))
        self.assertNotEqual(new_user.password, "Good-Test-Password-123!")

        rejected = self.client.post(
            "/api/users/",
            {
                "username": "new-owner",
                "password": "Good-Test-Password-123!",
                "role": User.Roles.CLUB_OWNER,
            },
            format="json",
        )
        self.assertEqual(rejected.status_code, 400)
        self.assertFalse(User.objects.filter(username="new-owner").exists())

    def test_user_listing_and_role_management_are_club_scoped(self):
        self.client.force_authenticate(self.manager)
        response = self.client.get("/api/users/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["username"], self.manager.username)

    def test_injury_risk_analysis_is_medical_only_and_never_invents_scores(self):
        coach = User.objects.create_user(
            username="risk-coach",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.HEAD_COACH,
        )
        self.client.force_authenticate(coach)
        denied = self.client.get("/api/ai/injury-risk/")
        self.assertEqual(denied.status_code, 403)

        medic = User.objects.create_user(
            username="risk-medic",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.MEDICAL_STAFF,
        )
        Player.objects.create(club=self.club, full_name="تحليل آمن", position="وسط")
        self.client.force_authenticate(medic)
        allowed = self.client.get("/api/ai/injury-risk/")
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.data["assessment"], "insufficient_data")
        self.assertIsNone(allowed.data["players"][0]["risk_score"])

    def test_player_role_cannot_read_other_players_performance(self):
        player_user = User.objects.create_user(
            username="player-account",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.PLAYER,
        )
        self.client.force_authenticate(player_user)
        response = self.client.get("/api/ai/performance/")
        self.assertEqual(response.status_code, 403)

    def test_xlsx_export_is_arabic_rtl_scoped_and_safe_from_formula_injection(self):
        Player.objects.create(club=self.club, full_name="=1+1", position="وسط")
        Player.objects.create(club=self.other_club, full_name="لا يجب تصديره", position="مدافع")
        self.client.force_authenticate(self.manager)
        response = self.client.get("/api/reports/export/?resource=players&file_format=xlsx")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response["Content-Type"],
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        workbook = load_workbook(BytesIO(response.content))
        sheet = workbook.active
        self.assertTrue(sheet.sheet_view.rightToLeft)
        self.assertEqual(sheet["A1"].value, "الاسم")
        exported_names = [row[0].value for row in sheet.iter_rows(min_row=2)]
        self.assertEqual(exported_names, ["'=1+1"])
        self.assertNotIn("لا يجب تصديره", exported_names)

    def test_xlsx_financial_export_is_permission_protected(self):
        coach = User.objects.create_user(
            username="no-finance-export",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.HEAD_COACH,
        )
        self.client.force_authenticate(coach)
        response = self.client.get("/api/reports/export/?resource=financials&file_format=xlsx")
        self.assertEqual(response.status_code, 403)


class PublicSiteApiTests(TestCase):
    def setUp(self):
        self.club = Club.objects.create(name_ar="نادي سراقب الرياضي", name_en="SARAQEB SPORTING CLUB")
        self.manager = User.objects.create_user(
            username="site-manager",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.CLUB_MANAGER,
        )
        self.coach = User.objects.create_user(
            username="site-coach",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.HEAD_COACH,
        )
        self.client = APIClient()

    def test_public_api_only_returns_live_content_and_an_allowlist(self):
        now = timezone.now()
        PublicContent.objects.create(
            club=self.club,
            kind=PublicContent.Kind.NEWS,
            slug="published-news",
            title_ar="خبر منشور",
            status=PublicContent.Status.PUBLISHED,
            publish_at=now - timedelta(minutes=1),
            consent_confirmed=True,
        )
        PublicContent.objects.create(
            club=self.club,
            kind=PublicContent.Kind.NEWS,
            slug="future-news",
            title_ar="خبر مجدول",
            status=PublicContent.Status.PUBLISHED,
            publish_at=now + timedelta(days=1),
        )
        PublicContent.objects.create(
            club=self.club,
            kind=PublicContent.Kind.NEWS,
            slug="draft-news",
            title_ar="مسودة",
            status=PublicContent.Status.DRAFT,
        )

        with override_settings(PUBLIC_SITE_CLUB_ID=self.club.pk):
            response = self.client.get("/api/public/content/?kind=news,announcement&page_size=100")
            hidden_detail = self.client.get("/api/public/content/draft-news/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        item = response.data["results"][0]
        self.assertEqual(item["title_ar"], "خبر منشور")
        self.assertNotIn("status", item)
        self.assertNotIn("consent_confirmed", item)
        self.assertNotIn("club", item)
        self.assertEqual(hidden_detail.status_code, 404)

    def test_public_submission_requires_consent_and_honeypot_is_not_saved(self):
        payload = {
            "kind": "contact",
            "name": "زائر",
            "email": "visitor@example.invalid",
            "message": "رسالة اختبار",
        }
        with override_settings(PUBLIC_SITE_CLUB_ID=self.club.pk):
            denied = self.client.post("/api/public/submissions/", payload, format="json")
            accepted = self.client.post(
                "/api/public/submissions/",
                {**payload, "privacy_consent": True},
                format="json",
            )
            spam = self.client.post(
                "/api/public/submissions/",
                {**payload, "privacy_consent": True, "website": "spam"},
                format="json",
            )

        self.assertEqual(denied.status_code, 400)
        self.assertEqual(accepted.status_code, 201)
        self.assertEqual(spam.status_code, 202)
        self.assertEqual(PublicSubmission.objects.count(), 1)
        self.assertEqual(PublicSubmission.objects.get().club_id, self.club.pk)
        self.assertEqual(self.client.get("/api/cms/submissions/").status_code, 401)
        self.assertEqual(self.client.get("/api/public/submissions/").status_code, 405)

    def test_cms_is_management_only_and_player_publication_requires_consent(self):
        self.client.force_authenticate(self.coach)
        denied = self.client.get("/api/cms/content/")
        self.assertEqual(denied.status_code, 403)

        self.client.force_authenticate(self.manager)
        rejected = self.client.post(
            "/api/cms/content/",
            {
                "kind": "player",
                "slug": "approved-player",
                "title_ar": "لاعب",
                "status": "published",
                "consent_confirmed": False,
            },
            format="json",
        )
        created = self.client.post(
            "/api/cms/content/",
            {
                "kind": "news",
                "slug": "manager-news",
                "title_ar": "خبر من الإدارة",
                "status": "published",
            },
            format="json",
        )

        self.assertEqual(rejected.status_code, 400)
        self.assertEqual(created.status_code, 201)
        self.assertFalse(PublicContent.objects.filter(kind=PublicContent.Kind.PLAYER).exists())
        self.assertEqual(PublicContent.objects.get(slug="manager-news").club_id, self.club.pk)

    def test_content_editor_must_submit_for_approval_and_cannot_publish_or_delete(self):
        editor = User.objects.create_user(
            username="content-editor",
            password="test-pass-12345",
            club=self.club,
            role=User.Roles.CONTENT_EDITOR,
        )
        already_published = PublicContent.objects.create(
            club=self.club,
            kind=PublicContent.Kind.NEWS,
            slug="editor-edit",
            title_ar="خبر منشور",
            status=PublicContent.Status.PUBLISHED,
        )
        self.client.force_authenticate(editor)
        self.assertEqual(self.client.get("/api/cms/content/").status_code, 200)

        published = self.client.post(
            "/api/cms/content/",
            {"kind": "news", "slug": "editor-publish", "title_ar": "نشر مباشر", "status": "published"},
            format="json",
        )
        submitted = self.client.post(
            "/api/cms/content/",
            {"kind": "news", "slug": "editor-submit", "title_ar": "خبر للمراجعة", "status": "pending_review"},
            format="json",
        )
        edited = self.client.patch(
            f"/api/cms/content/{already_published.pk}/",
            {"title_ar": "تعديل ينتظر المراجعة"},
            format="json",
        )
        deletion = self.client.delete(f"/api/cms/content/{already_published.pk}/")

        self.assertEqual(published.status_code, 400)
        self.assertEqual(submitted.status_code, 201)
        self.assertEqual(submitted.data["status"], PublicContent.Status.PENDING_REVIEW)
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(edited.data["status"], PublicContent.Status.PENDING_REVIEW)
        self.assertEqual(deletion.status_code, 403)

        self.client.force_authenticate(self.manager)
        approved = self.client.patch(
            f"/api/cms/content/{submitted.data['id']}/",
            {"status": "published"},
            format="json",
        )
        self.assertEqual(approved.status_code, 200)
        self.assertEqual(approved.data["status"], PublicContent.Status.PUBLISHED)

    def test_request_internal_notes_are_manager_only_and_audited(self):
        submission = PublicSubmission.objects.create(
            club=self.club,
            kind=PublicSubmission.Kind.CONTACT,
            name="زائر",
            email="visitor@example.invalid",
            message="رسالة",
            privacy_consent=True,
        )
        self.client.force_authenticate(self.coach)
        self.assertEqual(self.client.get("/api/cms/submissions/").status_code, 403)

        self.client.force_authenticate(self.manager)
        updated = self.client.patch(
            f"/api/cms/submissions/{submission.pk}/",
            {"status": "contacted", "internal_notes": "تم التواصل هاتفياً"},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["internal_notes"], "تم التواصل هاتفياً")
        self.assertEqual(updated.data["status"], PublicSubmission.Status.CONTACTED)
        self.assertTrue(AuditLog.objects.filter(
            actor=self.manager,
            object_name="PublicSubmission",
            action="update",
        ).exists())

    def test_site_settings_are_publicly_readable_but_manager_only_for_edits(self):
        with override_settings(PUBLIC_SITE_CLUB_ID=self.club.pk):
            public_response = self.client.get("/api/public/site/")
        self.assertEqual(public_response.status_code, 200)
        self.assertEqual(public_response.data["club_name_ar"], "نادي سراقب الرياضي")

        self.client.force_authenticate(self.coach)
        denied = self.client.put(
            "/api/cms/site-settings/",
            {"tagline_ar": "تحديث غير مصرح"},
            format="json",
        )
        self.assertEqual(denied.status_code, 403)

        self.client.force_authenticate(self.manager)
        updated = self.client.put(
            "/api/cms/site-settings/",
            {"tagline_ar": "عبارة رسمية"},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["tagline_ar"], "عبارة رسمية")


class DemoSiteSeedTests(TestCase):
    @override_settings(PUBLIC_SITE_CLUB_ID=None, DEBUG=True)
    def test_seed_creates_labeled_cms_examples_without_modifying_a_real_club(self):
        official_club = Club.objects.create(
            name_ar="نادي سراقب الرياضي",
            name_en="SARAQEB SPORTING CLUB",
            is_demo=False,
        )
        official_admin = User.objects.create_user(
            username="admin",
            password="real-account-password",
            club=official_club,
            role=User.Roles.CLUB_MANAGER,
        )

        call_command("seed_demo", stdout=StringIO())
        demo_club = Club.objects.get(name_ar="نادي سراقب الرياضي", is_demo=True)
        official_club.refresh_from_db()
        self.assertFalse(official_club.is_demo)
        self.assertEqual(User.objects.get(username="admin").pk, official_admin.pk)
        demo_manager = User.objects.get(username="demo-manager")
        self.assertEqual(demo_manager.club_id, demo_club.pk)
        self.assertEqual(demo_manager.role, User.Roles.CLUB_MANAGER)
        self.assertFalse(demo_manager.is_superuser)

        content = PublicContent.objects.filter(club=demo_club)
        self.assertEqual(content.count(), 13)
        self.assertTrue(all("مثال تجريبي" in title for title in content.values_list("title_ar", flat=True)))
        player_example = content.get(kind=PublicContent.Kind.PLAYER)
        self.assertEqual(player_example.status, PublicContent.Status.DRAFT)
        self.assertFalse(player_example.consent_confirmed)
        self.assertEqual(PublicSubmission.objects.filter(club=demo_club).count(), 1)

        client = APIClient()
        public_content = client.get("/api/public/content/")
        public_settings = client.get("/api/public/site/")
        self.assertEqual(public_content.status_code, 200)
        public_titles = [item["title_ar"] for item in public_content.data["results"]]
        self.assertIn("مثال تجريبي: خبر عن نشاط رياضي", public_titles)
        self.assertNotIn(player_example.title_ar, public_titles)
        self.assertTrue(public_settings.data["is_demo"])

        TrainingSession.objects.create(
            club=demo_club,
            title="تمرين تكتيكي",
            session_type="تكتيكي",
            scheduled_at=timezone.now(),
        )
        call_command("seed_demo", stdout=StringIO())
        self.assertEqual(PublicContent.objects.filter(club=demo_club).count(), 13)
        self.assertEqual(PublicSubmission.objects.filter(club=demo_club).count(), 1)
        self.assertEqual(
            TrainingSession.objects.filter(club=demo_club, title="تمرين تكتيكي", session_type="تكتيكي").count(),
            2,
        )

    @override_settings(PUBLIC_SITE_CLUB_ID=None, DEBUG=False)
    def test_demo_content_is_not_selected_for_public_production_site(self):
        demo_club = Club.objects.create(
            name_ar="نادي سراقب الرياضي",
            name_en="SARAQEB SPORTING CLUB",
            is_demo=True,
        )
        PublicContent.objects.create(
            club=demo_club,
            kind=PublicContent.Kind.NEWS,
            slug="demo-only",
            title_ar="مثال تجريبي",
            status=PublicContent.Status.PUBLISHED,
        )

        client = APIClient()
        site_response = client.get("/api/public/site/")
        content_response = client.get("/api/public/content/")
        self.assertEqual(site_response.status_code, 503)
        self.assertEqual(content_response.data["count"], 0)

    def test_disabling_demo_account_does_not_affect_real_club_accounts(self):
        real_club = Club.objects.create(name_ar="نادي سراقب الرياضي", is_demo=False)
        demo_club = Club.objects.create(name_ar="نادي سراقب الرياضي", is_demo=True)
        real_account = User.objects.create_user(
            username="demo-manager-real",
            password="test-pass-12345",
            club=real_club,
            role=User.Roles.CLUB_MANAGER,
        )
        demo_account = User.objects.create_user(
            username="demo-manager",
            password="test-pass-12345",
            club=demo_club,
            role=User.Roles.CLUB_MANAGER,
        )

        call_command("disable_demo_account", stdout=StringIO())
        real_account.refresh_from_db()
        demo_account.refresh_from_db()
        self.assertTrue(real_account.is_active)
        self.assertFalse(demo_account.is_active)
