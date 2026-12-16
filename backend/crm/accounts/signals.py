"""Auto-allocate unassigned CRM leads whenever a counsellor account becomes active."""
from django.db import transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import CustomUser


@receiver(post_save, sender=CustomUser)
def allocate_leads_for_new_counsellor(sender, instance: CustomUser, raw: bool = False, **kwargs):
    if raw:
        return
    if not (instance.is_active and instance.is_approved and instance.role in ("sales_person", "counselor")):
        return

    def _run():
        from crm.enquiries.services import allocate_unassigned_enquiries
        allocate_unassigned_enquiries(reason=f"Counsellor {instance.display_name} active")

    transaction.on_commit(_run)
