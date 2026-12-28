from datetime import datetime, timezone
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


def iso(dt):
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(160), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(40), default="")
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(30), nullable=False, default="customer", index=True)
    specialty = db.Column(db.String(120), default="")
    address = db.Column(db.String(255), default="")
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "full_name": self.full_name,
            "email": self.email,
            "phone": self.phone or "",
            "role": self.role,
            "specialty": self.specialty or "",
            "address": self.address or "",
            "latitude": self.latitude,
            "longitude": self.longitude,
            "is_active": self.is_active,
            "created_at": iso(self.created_at),
        }


class ShopSetting(db.Model):
    __tablename__ = "shop_settings"

    id = db.Column(db.Integer, primary_key=True)
    shop_name = db.Column(db.String(120), default="ServiceSphere", nullable=False)
    tagline = db.Column(db.String(200), default="One Platform. Every Repair. Better Management.")
    phone = db.Column(db.String(40), default="")
    email = db.Column(db.String(160), default="")
    address = db.Column(db.String(255), default="")
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    currency_symbol = db.Column(db.String(10), default="$")
    tax_rate = db.Column(db.Float, default=10.0)
    default_labor_rate = db.Column(db.Float, default=45.0)
    warranty_days = db.Column(db.Integer, default=90)
    ai_auto_classify = db.Column(db.Boolean, default=True)
    ai_image_assist = db.Column(db.Boolean, default=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "shop_name": self.shop_name,
            "tagline": self.tagline,
            "phone": self.phone,
            "email": self.email,
            "address": self.address,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "currency_symbol": self.currency_symbol,
            "tax_rate": self.tax_rate,
            "default_labor_rate": self.default_labor_rate,
            "warranty_days": self.warranty_days,
            "ai_auto_classify": self.ai_auto_classify,
            "ai_image_assist": self.ai_image_assist,
            "updated_at": iso(self.updated_at),
        }


class Device(db.Model):
    __tablename__ = "devices"

    id = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    category = db.Column(db.String(50), nullable=False)  # Mobile, Laptop, Desktop, Tablet, Accessory
    brand = db.Column(db.String(80), nullable=False)
    model = db.Column(db.String(120), nullable=False)
    serial_or_imei = db.Column(db.String(120), default="")
    color = db.Column(db.String(60), default="")
    condition = db.Column(db.String(120), default="Good")
    notes = db.Column(db.Text, default="")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    customer = db.relationship("User", foreign_keys=[customer_id])

    def to_dict(self):
        return {
            "id": self.id,
            "customer_id": self.customer_id,
            "customer_name": self.customer.full_name if self.customer else None,
            "category": self.category,
            "brand": self.brand,
            "model": self.model,
            "serial_or_imei": self.serial_or_imei or "",
            "color": self.color or "",
            "condition": self.condition or "",
            "notes": self.notes or "",
            "created_at": iso(self.created_at),
        }


class RepairTicket(db.Model):
    __tablename__ = "repair_tickets"

    id = db.Column(db.Integer, primary_key=True)
    ticket_number = db.Column(db.String(40), unique=True, nullable=False, index=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id"), nullable=False, index=True)
    technician_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)

    title = db.Column(db.String(180), nullable=False)
    reported_problem = db.Column(db.Text, nullable=False)
    device_condition = db.Column(db.String(200), default="")
    service_address = db.Column(db.Text, default="")
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    location_source = db.Column(db.String(20), default="")  # auto, manual
    pickup_otp = db.Column(db.String(10), default="")
    pickup_verified_at = db.Column(db.DateTime(timezone=True), nullable=True)
    priority = db.Column(db.String(20), default="normal")  # low, normal, high, urgent
    status = db.Column(db.String(60), default="Request Submitted", nullable=False, index=True)

    inspection_notes = db.Column(db.Text, default="")
    diagnosis = db.Column(db.Text, default="")
    repair_notes = db.Column(db.Text, default="")

    estimated_labor = db.Column(db.Float, default=0.0)
    estimated_parts = db.Column(db.Float, default=0.0)
    estimated_total = db.Column(db.Float, default=0.0)
    estimate_notes = db.Column(db.Text, default="")
    estimate_status = db.Column(db.String(30), default="pending")  # pending, shared, approved, rejected

    ai_category = db.Column(db.String(60), default="")
    ai_confidence = db.Column(db.Float, default=0.0)
    ai_causes_json = db.Column(db.Text, default="[]")
    ai_recommendations_json = db.Column(db.Text, default="[]")

    promised_date = db.Column(db.DateTime(timezone=True), nullable=True)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    delivered_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    customer = db.relationship("User", foreign_keys=[customer_id])
    technician = db.relationship("User", foreign_keys=[technician_id])
    device = db.relationship("Device", foreign_keys=[device_id])
    history = db.relationship(
        "StatusHistory",
        backref="ticket",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    parts_used = db.relationship(
        "TicketPart",
        backref="ticket",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    attachments = db.relationship(
        "TicketAttachment",
        backref="ticket",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    invoice = db.relationship("Invoice", backref="ticket", uselist=False)

    def to_dict(self, include_details=False):
        import json

        try:
            ai_causes = json.loads(self.ai_causes_json or "[]")
        except ValueError:
            ai_causes = []
        try:
            ai_recommendations = json.loads(self.ai_recommendations_json or "[]")
        except ValueError:
            ai_recommendations = []

        data = {
            "id": self.id,
            "ticket_number": self.ticket_number,
            "customer_id": self.customer_id,
            "customer": self.customer.to_dict() if self.customer else None,
            "device_id": self.device_id,
            "device": self.device.to_dict() if self.device else None,
            "technician_id": self.technician_id,
            "technician": self.technician.to_dict() if self.technician else None,
            "title": self.title,
            "reported_problem": self.reported_problem,
            "device_condition": self.device_condition or "",
            "service_address": self.service_address or "",
            "latitude": self.latitude,
            "longitude": self.longitude,
            "location_source": self.location_source or "",
            "pickup_otp_required": bool(self.pickup_otp) and self.status == "Ready for Pickup",
            "pickup_verified_at": iso(self.pickup_verified_at),
            "priority": self.priority,
            "status": self.status,
            "inspection_notes": self.inspection_notes or "",
            "diagnosis": self.diagnosis or "",
            "repair_notes": self.repair_notes or "",
            "estimated_labor": round(self.estimated_labor or 0.0, 2),
            "estimated_parts": round(self.estimated_parts or 0.0, 2),
            "estimated_total": round(self.estimated_total or 0.0, 2),
            "estimate_notes": self.estimate_notes or "",
            "estimate_status": self.estimate_status,
            "ai_category": self.ai_category or "",
            "ai_confidence": round(self.ai_confidence or 0.0, 2),
            "ai_causes": ai_causes,
            "ai_recommendations": ai_recommendations,
            "promised_date": iso(self.promised_date),
            "completed_at": iso(self.completed_at),
            "delivered_at": iso(self.delivered_at),
            "created_at": iso(self.created_at),
            "updated_at": iso(self.updated_at),
            "invoice_id": self.invoice.id if self.invoice else None,
            "invoice_status": self.invoice.status if self.invoice else None,
            "parts_count": self.parts_used.count(),
            "attachments_count": self.attachments.count(),
        }
        if include_details:
            data["history"] = [
                h.to_dict()
                for h in self.history.order_by(StatusHistory.created_at.desc()).all()
            ]
            data["parts_used"] = [p.to_dict() for p in self.parts_used.all()]
            data["attachments"] = [
                a.to_dict()
                for a in self.attachments.order_by(TicketAttachment.created_at.desc()).all()
            ]
            data["invoice"] = self.invoice.to_dict(include_payments=True) if self.invoice else None
        return data


class StatusHistory(db.Model):
    __tablename__ = "status_history"

    id = db.Column(db.Integer, primary_key=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey("repair_tickets.id"), nullable=False, index=True)
    old_status = db.Column(db.String(60), default="")
    new_status = db.Column(db.String(60), nullable=False)
    note = db.Column(db.Text, default="")
    changed_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    changed_by = db.relationship("User", foreign_keys=[changed_by_id])

    def to_dict(self):
        return {
            "id": self.id,
            "ticket_id": self.ticket_id,
            "old_status": self.old_status or "",
            "new_status": self.new_status,
            "note": self.note or "",
            "changed_by_name": self.changed_by.full_name if self.changed_by else "System",
            "changed_by_role": self.changed_by.role if self.changed_by else "system",
            "created_at": iso(self.created_at),
        }


class TicketAttachment(db.Model):
    __tablename__ = "ticket_attachments"

    id = db.Column(db.Integer, primary_key=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey("repair_tickets.id"), nullable=False, index=True)
    uploaded_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    kind = db.Column(db.String(30), default="damage")  # damage, evidence
    filename = db.Column(db.String(255), nullable=False)
    original_name = db.Column(db.String(255), default="")
    annotated_filename = db.Column(db.String(255), default="")
    ai_analysis_json = db.Column(db.Text, default="{}")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    uploaded_by = db.relationship("User", foreign_keys=[uploaded_by_id])

    def to_dict(self):
        import json

        try:
            analysis = json.loads(self.ai_analysis_json or "{}")
        except ValueError:
            analysis = {}
        return {
            "id": self.id,
            "ticket_id": self.ticket_id,
            "kind": self.kind,
            "filename": self.filename,
            "original_name": self.original_name or self.filename,
            "url": f"/uploads/{self.filename}",
            "annotated_url": f"/uploads/{self.annotated_filename}" if self.annotated_filename else None,
            "ai_analysis": analysis,
            "uploaded_by_name": self.uploaded_by.full_name if self.uploaded_by else "User",
            "created_at": iso(self.created_at),
        }


class Part(db.Model):
    __tablename__ = "parts"

    id = db.Column(db.Integer, primary_key=True)
    sku = db.Column(db.String(60), unique=True, nullable=False, index=True)
    name = db.Column(db.String(160), nullable=False)
    category = db.Column(db.String(60), nullable=False)  # Display, Battery, Charging, Thermal, Storage, etc.
    device_compatibility = db.Column(db.String(160), default="Universal")
    quantity = db.Column(db.Integer, default=0, nullable=False)
    reorder_level = db.Column(db.Integer, default=5, nullable=False)
    unit_cost = db.Column(db.Float, default=0.0, nullable=False)
    unit_price = db.Column(db.Float, default=0.0, nullable=False)
    supplier = db.Column(db.String(120), default="")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "sku": self.sku,
            "name": self.name,
            "category": self.category,
            "device_compatibility": self.device_compatibility or "",
            "quantity": self.quantity,
            "reorder_level": self.reorder_level,
            "is_low_stock": self.quantity <= self.reorder_level,
            "unit_cost": round(self.unit_cost or 0.0, 2),
            "unit_price": round(self.unit_price or 0.0, 2),
            "supplier": self.supplier or "",
            "created_at": iso(self.created_at),
            "updated_at": iso(self.updated_at),
        }


class PartTransaction(db.Model):
    __tablename__ = "part_transactions"

    id = db.Column(db.Integer, primary_key=True)
    part_id = db.Column(db.Integer, db.ForeignKey("parts.id"), nullable=False, index=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey("repair_tickets.id"), nullable=True)
    change_qty = db.Column(db.Integer, nullable=False)
    tx_type = db.Column(db.String(30), nullable=False)  # restock, repair_use, adjustment, return
    note = db.Column(db.String(255), default="")
    created_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    part = db.relationship("Part", foreign_keys=[part_id])
    ticket = db.relationship("RepairTicket", foreign_keys=[ticket_id])
    created_by = db.relationship("User", foreign_keys=[created_by_id])

    def to_dict(self):
        return {
            "id": self.id,
            "part_id": self.part_id,
            "part_name": self.part.name if self.part else None,
            "part_sku": self.part.sku if self.part else None,
            "ticket_id": self.ticket_id,
            "ticket_number": self.ticket.ticket_number if self.ticket else None,
            "change_qty": self.change_qty,
            "tx_type": self.tx_type,
            "note": self.note or "",
            "created_by_name": self.created_by.full_name if self.created_by else "System",
            "created_at": iso(self.created_at),
        }


class TicketPart(db.Model):
    __tablename__ = "ticket_parts"

    id = db.Column(db.Integer, primary_key=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey("repair_tickets.id"), nullable=False, index=True)
    part_id = db.Column(db.Integer, db.ForeignKey("parts.id"), nullable=False)
    quantity = db.Column(db.Integer, nullable=False, default=1)
    unit_price = db.Column(db.Float, nullable=False, default=0.0)
    added_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    part = db.relationship("Part", foreign_keys=[part_id])
    added_by = db.relationship("User", foreign_keys=[added_by_id])

    def to_dict(self):
        return {
            "id": self.id,
            "ticket_id": self.ticket_id,
            "part_id": self.part_id,
            "part_name": self.part.name if self.part else None,
            "part_sku": self.part.sku if self.part else None,
            "quantity": self.quantity,
            "unit_price": round(self.unit_price or 0.0, 2),
            "line_total": round((self.quantity or 0) * (self.unit_price or 0.0), 2),
            "added_by_name": self.added_by.full_name if self.added_by else "Technician",
            "created_at": iso(self.created_at),
        }


class Invoice(db.Model):
    __tablename__ = "invoices"

    id = db.Column(db.Integer, primary_key=True)
    invoice_number = db.Column(db.String(40), unique=True, nullable=False, index=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey("repair_tickets.id"), unique=True, nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    labor_amount = db.Column(db.Float, default=0.0, nullable=False)
    parts_amount = db.Column(db.Float, default=0.0, nullable=False)
    discount_amount = db.Column(db.Float, default=0.0, nullable=False)
    tax_rate = db.Column(db.Float, default=10.0, nullable=False)
    tax_amount = db.Column(db.Float, default=0.0, nullable=False)
    total_amount = db.Column(db.Float, default=0.0, nullable=False)
    amount_paid = db.Column(db.Float, default=0.0, nullable=False)
    status = db.Column(db.String(30), default="unpaid", nullable=False)  # unpaid, partial, paid
    notes = db.Column(db.Text, default="")
    issued_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    customer = db.relationship("User", foreign_keys=[customer_id])
    payments = db.relationship(
        "Payment",
        backref="invoice",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )

    def to_dict(self, include_payments=False):
        balance_due = max(0.0, (self.total_amount or 0.0) - (self.amount_paid or 0.0))
        data = {
            "id": self.id,
            "invoice_number": self.invoice_number,
            "ticket_id": self.ticket_id,
            "ticket_number": self.ticket.ticket_number if self.ticket else None,
            "ticket_title": self.ticket.title if self.ticket else None,
            "customer_id": self.customer_id,
            "customer_name": self.customer.full_name if self.customer else None,
            "customer_email": self.customer.email if self.customer else None,
            "labor_amount": round(self.labor_amount or 0.0, 2),
            "parts_amount": round(self.parts_amount or 0.0, 2),
            "discount_amount": round(self.discount_amount or 0.0, 2),
            "tax_rate": round(self.tax_rate or 0.0, 2),
            "tax_amount": round(self.tax_amount or 0.0, 2),
            "total_amount": round(self.total_amount or 0.0, 2),
            "amount_paid": round(self.amount_paid or 0.0, 2),
            "balance_due": round(balance_due, 2),
            "status": self.status,
            "notes": self.notes or "",
            "issued_at": iso(self.issued_at),
        }
        if include_payments:
            data["payments"] = [
                p.to_dict() for p in self.payments.order_by(Payment.paid_at.desc()).all()
            ]
            data["parts_breakdown"] = (
                [tp.to_dict() for tp in self.ticket.parts_used.all()] if self.ticket else []
            )
            data["device"] = self.ticket.device.to_dict() if self.ticket and self.ticket.device else None
        return data


class Payment(db.Model):
    __tablename__ = "payments"

    id = db.Column(db.Integer, primary_key=True)
    invoice_id = db.Column(db.Integer, db.ForeignKey("invoices.id"), nullable=False, index=True)
    amount = db.Column(db.Float, nullable=False)
    method = db.Column(db.String(40), default="card")  # cash, card, upi, bank_transfer
    reference = db.Column(db.String(120), default="")
    note = db.Column(db.String(255), default="")
    recorded_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    paid_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    recorded_by = db.relationship("User", foreign_keys=[recorded_by_id])

    def to_dict(self):
        return {
            "id": self.id,
            "invoice_id": self.invoice_id,
            "amount": round(self.amount or 0.0, 2),
            "method": self.method,
            "reference": self.reference or "",
            "note": self.note or "",
            "recorded_by_name": self.recorded_by.full_name if self.recorded_by else "Owner",
            "paid_at": iso(self.paid_at),
        }


class Notification(db.Model):
    __tablename__ = "notifications"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey("repair_tickets.id"), nullable=True)
    title = db.Column(db.String(140), nullable=False)
    message = db.Column(db.Text, nullable=False)
    kind = db.Column(db.String(40), default="info")  # info, assignment, diagnosis, estimate, ready, completed, alert
    is_read = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    ticket = db.relationship("RepairTicket", foreign_keys=[ticket_id])

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "ticket_id": self.ticket_id,
            "ticket_number": self.ticket.ticket_number if self.ticket else None,
            "title": self.title,
            "message": self.message,
            "kind": self.kind,
            "is_read": self.is_read,
            "created_at": iso(self.created_at),
        }


class OtpCode(db.Model):
    __tablename__ = "otp_codes"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(160), nullable=False, index=True)
    purpose = db.Column(db.String(30), nullable=False, index=True)  # login_otp, reset_password
    code_hash = db.Column(db.String(255), nullable=False)
    attempts = db.Column(db.Integer, default=0, nullable=False)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False)
    used_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
