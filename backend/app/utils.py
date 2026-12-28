import os
import uuid
from datetime import datetime, timezone
from flask import current_app
from werkzeug.utils import secure_filename
from app.extensions import db
from app.models import Invoice, Notification, RepairTicket, ShopSetting, StatusHistory, User

REPAIR_STATUSES = [
    "Request Submitted",
    "Device Received",
    "Under Inspection",
    "Diagnosis Completed",
    "Estimate Awaiting Approval",
    "Repair Approved",
    "Repair In Progress",
    "Quality Check",
    "Ready for Pickup",
    "Delivered",
]

DEVICE_CATEGORIES = ["Mobile", "Laptop", "Desktop", "Tablet", "Accessory"]


def generate_ticket_number() -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"SS-{year}-"
    last = (
        RepairTicket.query.filter(RepairTicket.ticket_number.like(f"{prefix}%"))
        .order_by(RepairTicket.id.desc())
        .first()
    )
    seq = 1
    if last:
        try:
            seq = int(last.ticket_number.split("-")[-1]) + 1
        except (ValueError, IndexError):
            seq = RepairTicket.query.count() + 1
    return f"{prefix}{seq:04d}"


def generate_invoice_number() -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"INV-{year}-"
    last = (
        Invoice.query.filter(Invoice.invoice_number.like(f"{prefix}%"))
        .order_by(Invoice.id.desc())
        .first()
    )
    seq = 1
    if last:
        try:
            seq = int(last.invoice_number.split("-")[-1]) + 1
        except (ValueError, IndexError):
            seq = Invoice.query.count() + 1
    return f"{prefix}{seq:04d}"


def get_shop_settings() -> ShopSetting:
    settings = ShopSetting.query.first()
    if not settings:
        settings = ShopSetting()
        db.session.add(settings)
        db.session.commit()
    return settings


def create_notification(user_id: int, title: str, message: str, kind: str = "info", ticket_id: int = None):
    if not user_id:
        return None
    notif = Notification(
        user_id=user_id,
        ticket_id=ticket_id,
        title=title,
        message=message,
        kind=kind,
        is_read=False,
    )
    db.session.add(notif)
    return notif


def notify_owners(title: str, message: str, kind: str = "info", ticket_id: int = None):
    owners = User.query.filter_by(role="owner", is_active=True).all()
    for owner in owners:
        create_notification(owner.id, title, message, kind=kind, ticket_id=ticket_id)


def record_status_change(ticket: RepairTicket, new_status: str, changed_by_id: int = None, note: str = ""):
    old_status = ticket.status
    ticket.status = new_status
    now = datetime.now(timezone.utc)
    if new_status in {"Quality Check", "Ready for Pickup"} and not ticket.completed_at:
        ticket.completed_at = now
    if new_status == "Delivered" and not ticket.delivered_at:
        ticket.delivered_at = now
    history = StatusHistory(
        ticket_id=ticket.id,
        old_status=old_status or "",
        new_status=new_status,
        note=note or f"Status moved to {new_status}",
        changed_by_id=changed_by_id,
    )
    db.session.add(history)
    return history


def allowed_file(filename: str) -> bool:
    if not filename or "." not in filename:
        return False
    ext = filename.rsplit(".", 1)[1].lower()
    return ext in current_app.config.get("ALLOWED_EXTENSIONS", {"png", "jpg", "jpeg", "webp"})


def save_uploaded_file(file_storage):
    original_name = secure_filename(file_storage.filename or "upload.jpg")
    if "." not in original_name:
        original_name = f"{original_name}.jpg"
    ext = original_name.rsplit(".", 1)[1].lower()
    stored_name = f"{uuid.uuid4().hex}.{ext}"
    upload_dir = current_app.config["UPLOAD_FOLDER"]
    os.makedirs(upload_dir, exist_ok=True)
    full_path = os.path.join(upload_dir, stored_name)
    file_storage.save(full_path)
    return stored_name, original_name, full_path


def recompute_ticket_estimate(ticket: RepairTicket):
    parts_total = sum(
        (tp.quantity or 0) * (tp.unit_price or 0.0) for tp in ticket.parts_used.all()
    )
    if parts_total > 0:
        ticket.estimated_parts = round(parts_total, 2)
    ticket.estimated_total = round((ticket.estimated_labor or 0.0) + (ticket.estimated_parts or 0.0), 2)


def recompute_invoice(invoice: Invoice):
    subtotal = max(
        0.0,
        (invoice.labor_amount or 0.0)
        + (invoice.parts_amount or 0.0)
        - (invoice.discount_amount or 0.0),
    )
    invoice.tax_amount = round(subtotal * ((invoice.tax_rate or 0.0) / 100.0), 2)
    invoice.total_amount = round(subtotal + invoice.tax_amount, 2)
    paid = sum((p.amount or 0.0) for p in invoice.payments.all())
    invoice.amount_paid = round(paid, 2)
    if invoice.amount_paid >= invoice.total_amount and invoice.total_amount > 0:
        invoice.status = "paid"
    elif invoice.amount_paid > 0:
        invoice.status = "partial"
    else:
        invoice.status = "unpaid"
