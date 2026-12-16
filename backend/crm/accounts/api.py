from ninja import Router
from django.db.models import Count, Q, Sum
from decimal import Decimal
from ninja.errors import HttpError
from typing import List, Optional
from .models import CustomUser
from .schemas import (
    LoginSchema, RegisterSchema, UserOutSchema, AuthResponseSchema,
    UserUpdateSchema
)
from .auth import AuthBearer, ManagerBearer

router = Router(tags=["CRM Team"])

def _user_qs_with_metrics():
    return CustomUser.objects.annotate(
        open_leads_count=Count(
            "assigned_enquiries",
            filter=Q(assigned_enquiries__status__in=["new", "contacted"]),
            distinct=True,
        ),
        total_leads_count=Count("assigned_enquiries", distinct=True),
        booked_count=Count(
            "assigned_enquiries",
            filter=Q(assigned_enquiries__status__in=["booked", "travelled"]),
            distinct=True,
        ),
        advance_collected_sum=Sum("assigned_enquiries__advance_paid"),
    )


def serialize_user(user: CustomUser) -> dict:
    is_mgr = user.is_manager_or_admin
    
    if is_mgr:
        permissions = [
            "all",
            "view_all_enquiries",
            "manage_enquiries",
            "delete_enquiries",
            "reassign_enquiries",
            "manage_users",
            "manage_targets",
            "view_financials",
            "export_data",
        ]
    else:
        permissions = [
            "view_assigned_enquiries",
            "manage_assigned_enquiries",
            "add_comments",
            "record_payments",
            "update_followups",
        ]

    return {
        "id": user.id,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "phone": user.phone,
        "role": user.role,
        "display_name": user.display_name,
        "target_amount": user.target_amount,
        "is_approved": user.is_approved,
        "is_active": user.is_active,
        "is_staff": user.is_staff,
        "is_superuser": user.is_superuser,
        "is_manager_or_admin": is_mgr,
        "open_leads_count": getattr(user, "open_leads_count", 0) or 0,
        "total_leads_count": getattr(user, "total_leads_count", 0) or 0,
        "booked_count": getattr(user, "booked_count", 0) or 0,
        "advance_collected": getattr(user, "advance_collected_sum", None) or Decimal("0.00"),
        "permissions": permissions,
    }

ALLOWED_ROLES = {"sales_person", "counselor", "manager", "admin"}


def _maybe_auto_allocate(user: CustomUser):
    if user.is_active and user.is_approved and user.role in ("sales_person", "counselor"):
        from crm.enquiries.services import allocate_unassigned_enquiries
        allocate_unassigned_enquiries(reason=f"Counsellor {user.display_name} enabled")


@router.post("/users/", auth=ManagerBearer(), response={201: UserOutSchema, 400: dict, 403: dict})
def create_team_member(request, data: RegisterSchema):
    """
    Add a CRM team member (Manager/Admin only). Public sign-up is disabled:
    every account is created by a manager, so nobody can give themselves a role.
    """
    email = data.email.lower().strip()
    if CustomUser.objects.filter(email__iexact=email).exists():
        return 400, {"message": "An account with this email already exists."}
    role = data.role or "counselor"
    if role not in ALLOWED_ROLES:
        return 400, {"message": "Unknown role."}
    if role == "admin" and not request.user.is_superuser:
        return 403, {"message": "Only a superuser can create admin accounts."}
    if len(data.password or "") < 8:
        return 400, {"message": "Password must be at least 8 characters."}
    if not (data.first_name or "").strip():
        return 400, {"message": "First name is required."}

    grant_staff = bool(data.is_staff) if request.user.is_superuser else False

    user = CustomUser.objects.create_user(
        email=email,
        password=data.password,
        first_name=data.first_name.strip(),
        last_name=(data.last_name or "").strip(),
        phone=(data.phone or "").strip(),
        role=role,
        is_approved=True,
        is_staff=grant_staff,
        target_amount=data.target_amount or Decimal("200000.00"),
    )
    _maybe_auto_allocate(user)
    user = _user_qs_with_metrics().get(id=user.id)
    return 201, serialize_user(user)

@router.get("/auth/me", auth=AuthBearer(), response=UserOutSchema)
@router.get("/auth/me/", auth=AuthBearer(), response=UserOutSchema)
def get_current_user(request):
    user = _user_qs_with_metrics().get(id=request.user.id)
    return serialize_user(user)

@router.get("/salespersons/", auth=AuthBearer(), response=List[UserOutSchema])
def list_salespersons(request):
    """
    Authenticated list of active, approved team members for assignment & team views.
    """
    users = (
        _user_qs_with_metrics()
        .filter(is_active=True, is_approved=True)
        .order_by("role", "first_name")
    )
    return [serialize_user(u) for u in users]

# RBAC: Manager/Admin Protected User Management Endpoints
@router.get("/users/", auth=ManagerBearer(), response=List[UserOutSchema])
def list_all_users(request):
    """
    Lists all users for team administration (Manager/Admin only).
    """
    users = _user_qs_with_metrics().order_by('-is_superuser', 'role', 'first_name')
    return [serialize_user(u) for u in users]

@router.patch("/users/{id}", auth=ManagerBearer(), response={200: UserOutSchema, 400: dict, 403: dict, 404: dict})
def update_user(request, id: int, data: UserUpdateSchema):
    """
    Update user profile, role, target amount, password, or approval status (Manager/Admin only).
    """
    try:
        user = CustomUser.objects.get(id=id)
    except CustomUser.DoesNotExist:
        return 404, {"message": "User not found"}

    update_dict = data.dict(exclude_unset=True)
    if user.is_superuser and not request.user.is_superuser:
        return 404, {"message": "User not found"}
    if update_dict.get("role") == "admin" and not request.user.is_superuser:
        return 403, {"message": "Only a superuser can grant the admin role."}
    if update_dict.get("role") and update_dict["role"] not in ALLOWED_ROLES:
        return 400, {"message": "Unknown role."}
    if "is_staff" in update_dict and not request.user.is_superuser:
        update_dict.pop("is_staff")

    new_password = update_dict.pop("password", None)
    if new_password is not None and new_password != "":
        if len(new_password) < 8:
            return 400, {"message": "Password must be at least 8 characters."}
        user.set_password(new_password)

    for field, val in update_dict.items():
        if val is not None:
            setattr(user, field, val.strip() if isinstance(val, str) else val)
    user.save()
    _maybe_auto_allocate(user)
    user = _user_qs_with_metrics().get(id=user.id)
    return 200, serialize_user(user)

@router.post("/users/{id}/approve", auth=ManagerBearer(), response={200: UserOutSchema, 404: dict})
def approve_user(request, id: int):
    """
    Approve pending counselor/salesperson registration (Manager/Admin only).
    """
    try:
        user = CustomUser.objects.get(id=id)
        user.is_approved = True
        user.save()
        _maybe_auto_allocate(user)
        user = _user_qs_with_metrics().get(id=user.id)
        return 200, serialize_user(user)
    except CustomUser.DoesNotExist:
        return 404, {"message": "User not found"}

@router.post("/users/{id}/toggle-active", auth=ManagerBearer(), response={200: UserOutSchema, 400: dict, 403: dict, 404: dict})
def toggle_user_active(request, id: int):
    """
    Toggle user active status (Manager/Admin only).
    """
    try:
        user = CustomUser.objects.get(id=id)
        if user.is_superuser and not request.user.is_superuser:
            return 403, {"message": "Only a superuser can change this account."}
        if user == request.user:
            return 400, {"message": "Cannot deactivate your own account."}
        user.is_active = not user.is_active
        user.save()
        _maybe_auto_allocate(user)
        user = _user_qs_with_metrics().get(id=user.id)
        return 200, serialize_user(user)
    except CustomUser.DoesNotExist:
        return 404, {"message": "User not found"}
