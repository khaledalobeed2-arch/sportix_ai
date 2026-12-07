from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import (
    AuditLog, Club, Contract, Employee, Equipment, Facility, FinancialRecord,
    MaintenanceRecord, Match, MatchEvent, MedicalRecord, Notification, Player,
    Prospect, PublicContent, PublicSiteSettings, PublicSubmission,
    Season, Team, TrainingAttendance, TrainingSession, User,
)

admin.site.register(Club)
admin.site.register(User, UserAdmin)
admin.site.register(Player)
admin.site.register(MedicalRecord)
admin.site.register(TrainingSession)
admin.site.register(Match)
admin.site.register(Contract)
admin.site.register(FinancialRecord)
admin.site.register(Notification)
admin.site.register(AuditLog)
admin.site.register(Season)
admin.site.register(Team)
admin.site.register(TrainingAttendance)
admin.site.register(MatchEvent)
admin.site.register(Employee)
admin.site.register(Facility)
admin.site.register(Equipment)
admin.site.register(MaintenanceRecord)
admin.site.register(Prospect)
admin.site.register(PublicContent)
admin.site.register(PublicSiteSettings)
admin.site.register(PublicSubmission)
