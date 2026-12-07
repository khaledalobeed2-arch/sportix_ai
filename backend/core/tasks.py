from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from .models import Contract, Notification, User


@shared_task
def notify_expiring_contracts():
    today = timezone.localdate()
    limit = today + timedelta(days=30)
    contracts = Contract.objects.filter(
        end_date__gte=today,
        end_date__lte=limit,
        is_archived=False,
    ).select_related("club")
    created = 0
    for contract in contracts:
        recipients = User.objects.filter(
            club_id=contract.club_id,
            role__in=[User.Roles.CLUB_OWNER, User.Roles.CLUB_MANAGER],
            is_active=True,
        )
        details = f"contract:{contract.pk}:end:{contract.end_date.isoformat()}"
        for recipient in recipients:
            _, was_created = Notification.objects.get_or_create(
                club_id=contract.club_id,
                recipient=recipient,
                notification_type="contract_expiry",
                details=details,
                defaults={
                    "title": f"اقتراب انتهاء عقد {contract.party_name}",
                    "priority": "high",
                },
            )
            created += int(was_created)
    return created
