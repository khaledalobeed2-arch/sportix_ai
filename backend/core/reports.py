from datetime import datetime
from decimal import Decimal
from io import BytesIO

from django.http import HttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Contract, Employee, Equipment, Facility, FinancialRecord, Match,
    MedicalRecord, Player, Prospect, Team, TrainingSession, User,
)


MANAGEMENT_ROLES = {User.Roles.SUPER_ADMIN, User.Roles.CLUB_OWNER, User.Roles.CLUB_MANAGER}
FINANCIAL_ROLES = MANAGEMENT_ROLES | {User.Roles.FINANCIAL_MANAGER}
MEDICAL_ROLES = MANAGEMENT_ROLES | {User.Roles.MEDICAL_STAFF}

REPORTS = {
    "players": (Player, ("full_name", "player_number", "position", "nationality", "status", "goals", "assists", "coach_rating"), None),
    "medical": (MedicalRecord, ("player__full_name", "injury_type", "injury_date", "severity", "readiness", "estimated_recovery_days"), MEDICAL_ROLES),
    "training": (TrainingSession, ("title", "session_type", "scheduled_at", "venue", "attendance_count", "training_load"), None),
    "matches": (Match, ("opponent", "competition", "season", "match_date", "venue", "home_score", "away_score"), None),
    "contracts": (Contract, ("title", "party_name", "contract_type", "start_date", "end_date", "salary"), FINANCIAL_ROLES),
    "financials": (FinancialRecord, ("record_type", "category", "amount", "description", "due_date", "paid"), FINANCIAL_ROLES),
    "employees": (Employee, ("full_name", "position", "department", "phone", "email", "start_date", "is_active"), MANAGEMENT_ROLES),
    "facilities": (Facility, ("name", "facility_type", "location", "capacity", "is_available"), MANAGEMENT_ROLES),
    "equipment": (Equipment, ("name", "category", "quantity", "reorder_level", "condition", "location"), MANAGEMENT_ROLES),
    "prospects": (Prospect, ("full_name", "position", "nationality", "technical_rating", "physical_rating", "estimated_cost", "status"), MANAGEMENT_ROLES | {User.Roles.SCOUT}),
    "teams": (Team, ("name", "category"), MANAGEMENT_ROLES),
}

FIELD_LABELS = {
    "full_name": "الاسم",
    "player__full_name": "اللاعب",
    "player_number": "رقم اللاعب",
    "position": "المركز",
    "nationality": "الجنسية",
    "status": "الحالة",
    "goals": "الأهداف",
    "assists": "التمريرات الحاسمة",
    "coach_rating": "تقييم المدرب",
    "injury_type": "نوع الإصابة",
    "injury_date": "تاريخ الإصابة",
    "severity": "الدرجة",
    "readiness": "الجاهزية الطبية",
    "estimated_recovery_days": "التعافي المتوقع بالأيام",
    "title": "العنوان",
    "session_type": "نوع التدريب",
    "scheduled_at": "الموعد",
    "venue": "الموقع",
    "attendance_count": "الحضور",
    "training_load": "الحمل التدريبي",
    "opponent": "الخصم",
    "competition": "البطولة",
    "season": "الموسم",
    "match_date": "تاريخ المباراة",
    "home_score": "أهداف النادي",
    "away_score": "أهداف الخصم",
    "party_name": "الطرف",
    "contract_type": "نوع العقد",
    "start_date": "تاريخ البداية",
    "end_date": "تاريخ الانتهاء",
    "salary": "الراتب أو القيمة",
    "record_type": "نوع الحركة",
    "category": "الفئة",
    "amount": "المبلغ",
    "description": "الوصف",
    "due_date": "الاستحقاق",
    "paid": "مدفوع",
    "department": "القسم",
    "phone": "الهاتف",
    "email": "البريد الإلكتروني",
    "is_active": "نشط",
    "name": "الاسم",
    "facility_type": "نوع المنشأة",
    "location": "الموقع",
    "capacity": "السعة",
    "is_available": "متاح",
    "quantity": "الكمية",
    "reorder_level": "حد إعادة الطلب",
    "condition": "الحالة",
    "technical_rating": "التقييم الفني",
    "physical_rating": "التقييم البدني",
    "estimated_cost": "التكلفة التقديرية",
}


def safe_excel_value(value):
    if isinstance(value, datetime) and timezone.is_aware(value):
        return timezone.localtime(value).replace(tzinfo=None)
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, str) and value.startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


class ReportExportView(APIView):
    @extend_schema(responses={200: OpenApiTypes.BINARY})
    def get(self, request):
        resource = request.query_params.get("resource", "")
        output_format = request.query_params.get("file_format", "xlsx")
        if resource not in REPORTS:
            raise ValidationError({"resource": "نوع التقرير غير مدعوم."})
        if output_format != "xlsx":
            raise ValidationError({"file_format": "الصيغة المدعومة حالياً هي xlsx."})

        model, fields, allowed_roles = REPORTS[resource]
        user = request.user
        if allowed_roles and user.role not in allowed_roles:
            raise PermissionDenied("لا تملك صلاحية تصدير هذا التقرير.")
        if user.role != User.Roles.SUPER_ADMIN and not user.club_id:
            return Response({"detail": "الحساب غير مرتبط بنادٍ."}, status=status.HTTP_403_FORBIDDEN)

        queryset = model.objects.all()
        if user.role != User.Roles.SUPER_ADMIN:
            queryset = queryset.filter(club_id=user.club_id)
        rows = queryset.order_by("pk").values_list(*fields)[:5000]

        workbook = Workbook()
        sheet = workbook.active
        sheet.title = resource[:31]
        sheet.sheet_view.rightToLeft = True
        sheet.sheet_view.showGridLines = False
        sheet.freeze_panes = "A2"
        sheet.append([FIELD_LABELS.get(field, field) for field in fields])
        for cell in sheet[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="125DA8")
            cell.alignment = Alignment(horizontal="right")

        for row in rows:
            sheet.append([safe_excel_value(value) for value in row])
        for column in sheet.columns:
            letter = column[0].column_letter
            width = min(max(max((len(str(cell.value or "")) for cell in column), default=8) + 2, 12), 42)
            sheet.column_dimensions[letter].width = width
        sheet.auto_filter.ref = sheet.dimensions

        output = BytesIO()
        workbook.save(output)
        output.seek(0)
        filename = f"sportix-{resource}-{timezone.localdate().isoformat()}.xlsx"
        response = HttpResponse(
            output.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        response["X-Content-Type-Options"] = "nosniff"
        return response
