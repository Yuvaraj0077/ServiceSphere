import hmac
import json
import secrets
from datetime import datetime, timezone
from flask import Blueprint, current_app, g, jsonify, request
from app.ai_engine import analyze_device_image, classify_issue
from app.auth import roles_required, token_required
from app.emailer import is_email_configured, send_otp_email
from app.extensions import db
from app.models import Device, Part, PartTransaction, RepairTicket, TicketAttachment, TicketPart, User
from app.utils import (
    REPAIR_STATUSES,
    allowed_file,
    create_notification,
    generate_ticket_number,
    get_shop_settings,
    notify_owners,
    recompute_ticket_estimate,
    record_status_change,
    save_uploaded_file,
)

ticket_bp = Blueprint("tickets", __name__, url_prefix="/api/tickets")


def _can_access_ticket(user, ticket):
    if user.role == "owner":
        return True
    if user.role == "customer":
        return ticket.customer_id == user.id
    if user.role == "technician":
        return ticket.technician_id == user.id
    return False


def _parse_coord(value):
    if value in (None, ""):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _parse_int(value):
    if value in (None, ""):
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


@ticket_bp.route("", methods=["GET"])
@token_required
def list_tickets():
    user = g.current_user
    query = RepairTicket.query

    if user.role == "customer":
        query = query.filter_by(customer_id=user.id)
    elif user.role == "technician":
        if request.args.get("scope") != "all":
            query = query.filter_by(technician_id=user.id)

    status = (request.args.get("status") or "").strip()
    if status:
        query = query.filter_by(status=status)

    priority = (request.args.get("priority") or "").strip()
    if priority:
        query = query.filter_by(priority=priority)

    tech_id = request.args.get("technician_id")
    if tech_id and user.role == "owner":
        if tech_id == "unassigned":
            query = query.filter(RepairTicket.technician_id.is_(None))
        else:
            parsed_tech = _parse_int(tech_id)
            if parsed_tech is None:
                return jsonify({"error": "Invalid technician_id parameter."}), 400
            query = query.filter_by(technician_id=parsed_tech)

    search = (request.args.get("search") or "").strip().lower()
    tickets = query.order_by(RepairTicket.created_at.desc()).all()

    if search:
        tickets = [
            t
            for t in tickets
            if search in t.ticket_number.lower()
            or search in t.title.lower()
            or search in t.reported_problem.lower()
            or search in (t.service_address or "").lower()
            or (t.device and (search in t.device.brand.lower() or search in t.device.model.lower()))
            or (t.customer and search in t.customer.full_name.lower())
        ]

    return jsonify({"tickets": [t.to_dict() for t in tickets], "statuses": REPAIR_STATUSES})


@ticket_bp.route("", methods=["POST"])
@token_required
def create_ticket():
    user = g.current_user
    data = request.get_json(silent=True) or {}

    title = (data.get("title") or "").strip()
    reported_problem = (data.get("reported_problem") or "").strip()
    if not reported_problem:
        return jsonify({"error": "Please describe the device problem."}), 400
    if not title:
        title = reported_problem[:70]

    customer_id = user.id
    if user.role == "owner" and data.get("customer_id"):
        cid = _parse_int(data["customer_id"])
        if cid is None:
            return jsonify({"error": "Invalid customer_id."}), 400
        cust = User.query.get(cid)
        if not cust:
            return jsonify({"error": "Customer not found."}), 404
        customer_id = cust.id

    device = None
    if data.get("device_id"):
        did = _parse_int(data["device_id"])
        if did is None:
            return jsonify({"error": "Invalid device_id."}), 400
        device = Device.query.get(did)
        if not device:
            return jsonify({"error": "Selected device not found."}), 404
        if user.role == "customer" and device.customer_id != user.id:
            return jsonify({"error": "Forbidden device selection."}), 403
    else:
        dev_payload = data.get("device") or {}
        brand = (dev_payload.get("brand") or "").strip()
        model = (dev_payload.get("model") or "").strip()
        category = (dev_payload.get("category") or "Mobile").strip()
        if not brand or not model:
            return jsonify({"error": "Please select an existing device or enter brand and model."}), 400
        device = Device(
            customer_id=customer_id,
            category=category,
            brand=brand,
            model=model,
            serial_or_imei=(dev_payload.get("serial_or_imei") or "").strip(),
            color=(dev_payload.get("color") or "").strip(),
            condition=(data.get("device_condition") or dev_payload.get("condition") or "Good").strip(),
        )
        db.session.add(device)
        db.session.flush()

    settings = get_shop_settings()
    ai_result = (
        classify_issue(f"{title} {reported_problem}", device.category)
        if settings.ai_auto_classify
        else {"category": "", "confidence": 0.0, "possible_causes": [], "recommendations": []}
    )

    priority = (data.get("priority") or "normal").strip().lower()
    if priority not in {"low", "normal", "high", "urgent"}:
        priority = "normal"

    service_address = (data.get("service_address") or "").strip()
    latitude = _parse_coord(data.get("latitude"))
    longitude = _parse_coord(data.get("longitude"))
    location_source = (data.get("location_source") or "").strip().lower()
    if location_source not in {"auto", "manual"}:
        location_source = "manual" if service_address else ""

    ticket = RepairTicket(
        ticket_number=generate_ticket_number(),
        customer_id=customer_id,
        device_id=device.id,
        technician_id=int(data["technician_id"]) if user.role == "owner" and data.get("technician_id") else None,
        title=title,
        reported_problem=reported_problem,
        device_condition=(data.get("device_condition") or device.condition or "").strip(),
        service_address=service_address,
        latitude=latitude,
        longitude=longitude,
        location_source=location_source,
        priority=priority,
        status="Request Submitted",
        ai_category=ai_result.get("category", ""),
        ai_confidence=ai_result.get("confidence", 0.0),
        ai_causes_json=json.dumps(ai_result.get("possible_causes", [])),
        ai_recommendations_json=json.dumps(ai_result.get("recommendations", [])),
    )
    db.session.add(ticket)
    db.session.flush()

    record_status_change(
        ticket,
        "Request Submitted",
        changed_by_id=user.id,
        note="Repair request created.",
    )

    create_notification(
        customer_id,
        "Repair Request Received",
        f"Your repair request {ticket.ticket_number} for {device.brand} {device.model} has been received.",
        kind="info",
        ticket_id=ticket.id,
    )
    notify_owners(
        "New Repair Request",
        f"{ticket.ticket_number}: {device.brand} {device.model} — {title}",
        kind="info",
        ticket_id=ticket.id,
    )
    if ticket.technician_id:
        create_notification(
            ticket.technician_id,
            "New Job Assigned",
            f"You have been assigned {ticket.ticket_number} ({device.brand} {device.model}).",
            kind="assignment",
            ticket_id=ticket.id,
        )

    db.session.commit()
    return jsonify({"ticket": ticket.to_dict(include_details=True)}), 201


def _serialize_ticket_for_user(ticket, user, include_details=False):
    payload = ticket.to_dict(include_details=include_details)
    # Only the owning customer may see their active Pickup OTP
    if user.role == "customer" and user.id == ticket.customer_id and ticket.pickup_otp and ticket.status == "Ready for Pickup":
        payload["pickup_otp"] = ticket.pickup_otp
    return payload


@ticket_bp.route("/<int:ticket_id>", methods=["GET"])
@token_required
def get_ticket(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    if not _can_access_ticket(g.current_user, ticket):
        return jsonify({"error": "Forbidden"}), 403
    return jsonify({"ticket": _serialize_ticket_for_user(ticket, g.current_user, include_details=True), "statuses": REPAIR_STATUSES})


@ticket_bp.route("/<int:ticket_id>/regenerate-pickup-otp", methods=["POST"])
@roles_required("owner")
def regenerate_pickup_otp(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    if ticket.status != "Ready for Pickup":
        return jsonify({"error": "Pickup OTP can only be issued when a ticket is Ready for Pickup."}), 400
    ticket.pickup_otp = f"{secrets.randbelow(1000000):06d}"
    settings = get_shop_settings()
    create_notification(
        ticket.customer_id,
        "New Pickup OTP Issued",
        f"A new 6-digit Pickup OTP is ready in your portal for {ticket.ticket_number}.",
        kind="ready",
        ticket_id=ticket.id,
    )
    if is_email_configured() and ticket.customer and ticket.customer.email:
        send_otp_email(ticket.customer.email, ticket.pickup_otp, "pickup", shop_name=settings.shop_name, ticket_number=ticket.ticket_number)
    db.session.commit()
    return jsonify({"ticket": _serialize_ticket_for_user(ticket, g.current_user, include_details=True), "message": "New Pickup OTP generated and sent to customer."})


@ticket_bp.route("/<int:ticket_id>/location", methods=["PUT"])
@token_required
def update_location(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    user = g.current_user
    if user.role not in {"customer", "owner"} or (user.role == "customer" and ticket.customer_id != user.id):
        return jsonify({"error": "Forbidden"}), 403

    data = request.get_json(silent=True) or {}
    ticket.service_address = (data.get("service_address") or "").strip()
    source = (data.get("location_source") or "manual").strip().lower()
    ticket.location_source = source if source in {"auto", "manual"} else "manual"

    for coord in ("latitude", "longitude"):
        val = data.get(coord)
        if val in (None, ""):
            setattr(ticket, coord, None)
        else:
            try:
                setattr(ticket, coord, float(val))
            except (TypeError, ValueError):
                return jsonify({"error": f"Invalid {coord} value."}), 400

    db.session.commit()
    return jsonify({"ticket": ticket.to_dict(include_details=True)})


@ticket_bp.route("/<int:ticket_id>/assign", methods=["PUT"])
@roles_required("owner")
def assign_technician(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    data = request.get_json(silent=True) or {}
    tech_id = data.get("technician_id")

    if not tech_id:
        ticket.technician_id = None
        db.session.commit()
        return jsonify({"ticket": ticket.to_dict(include_details=True)})

    tech = User.query.filter_by(id=int(tech_id), role="technician").first()
    if not tech:
        return jsonify({"error": "Technician not found."}), 404

    ticket.technician_id = tech.id
    if ticket.status == "Request Submitted":
        record_status_change(
            ticket,
            "Device Received",
            changed_by_id=g.current_user.id,
            note=f"Assigned to technician {tech.full_name}.",
        )

    create_notification(
        tech.id,
        "Job Assigned",
        f"You were assigned {ticket.ticket_number} ({ticket.title}).",
        kind="assignment",
        ticket_id=ticket.id,
    )
    create_notification(
        ticket.customer_id,
        "Technician Assigned",
        f"{tech.full_name} has been assigned to your repair {ticket.ticket_number}.",
        kind="assignment",
        ticket_id=ticket.id,
    )
    db.session.commit()
    return jsonify({"ticket": ticket.to_dict(include_details=True)})


@ticket_bp.route("/<int:ticket_id>/status", methods=["PUT"])
@roles_required("owner", "technician")
def update_status(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    if not _can_access_ticket(g.current_user, ticket):
        return jsonify({"error": "Forbidden"}), 403

    data = request.get_json(silent=True) or {}
    new_status = (data.get("status") or "").strip()
    note = (data.get("note") or "").strip()

    if new_status not in REPAIR_STATUSES:
        return jsonify({"error": f"Invalid status. Must be one of: {', '.join(REPAIR_STATUSES)}"}), 400

    # Verify Pickup OTP when completing delivery
    if new_status == "Delivered" and ticket.pickup_otp:
        provided_otp = (data.get("pickup_otp") or "").strip()
        if not provided_otp:
            return jsonify({"error": "Enter the customer's 6-digit Pickup OTP to confirm delivery."}), 400
        if not hmac.compare_digest(ticket.pickup_otp, provided_otp):
            return jsonify({"error": "Incorrect Pickup OTP. Please ask the customer to check their portal."}), 400
        ticket.pickup_verified_at = datetime.now(timezone.utc)
        ticket.pickup_otp = ""
        note = note or "Delivered (Pickup OTP verified)."

    # Generate Pickup OTP automatically when device is Ready for Pickup
    if new_status == "Ready for Pickup" and not ticket.pickup_otp:
        ticket.pickup_otp = f"{secrets.randbelow(1000000):06d}"
        settings = get_shop_settings()
        if is_email_configured() and ticket.customer and ticket.customer.email:
            send_otp_email(ticket.customer.email, ticket.pickup_otp, "pickup", shop_name=settings.shop_name, ticket_number=ticket.ticket_number)

    record_status_change(ticket, new_status, changed_by_id=g.current_user.id, note=note)

    notif_map = {
        "Diagnosis Completed": ("Diagnosis Completed", f"Diagnosis is complete for {ticket.ticket_number}.", "diagnosis"),
        "Estimate Awaiting Approval": ("Estimate Ready", f"Please review the repair estimate for {ticket.ticket_number}.", "estimate"),
        "Quality Check": ("Repair Completed — QA Check", f"Repair work finished on {ticket.ticket_number}; now undergoing quality check.", "completed"),
        "Ready for Pickup": ("Device Ready for Pickup", f"Great news! Your device ({ticket.ticket_number}) is ready. Open your ticket to view your 6-digit Pickup OTP.", "ready"),
        "Delivered": ("Device Delivered", f"Repair ticket {ticket.ticket_number} has been closed and delivered.", "completed"),
    }
    if new_status in notif_map:
        title, msg, kind = notif_map[new_status]
        create_notification(ticket.customer_id, title, msg, kind=kind, ticket_id=ticket.id)
    else:
        create_notification(
            ticket.customer_id,
            f"Status Update: {new_status}",
            f"Your ticket {ticket.ticket_number} moved to '{new_status}'.",
            kind="info",
            ticket_id=ticket.id,
        )

    if new_status in {"Quality Check", "Ready for Pickup"}:
        notify_owners(
            f"Job {new_status}",
            f"{ticket.ticket_number} updated to {new_status} by {g.current_user.full_name}.",
            kind="completed",
            ticket_id=ticket.id,
        )

    db.session.commit()
    return jsonify({"ticket": _serialize_ticket_for_user(ticket, g.current_user, include_details=True)})


@ticket_bp.route("/<int:ticket_id>/diagnosis", methods=["PUT"])
@roles_required("owner", "technician")
def update_diagnosis(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    if not _can_access_ticket(g.current_user, ticket):
        return jsonify({"error": "Forbidden"}), 403

    data = request.get_json(silent=True) or {}
    if "inspection_notes" in data:
        ticket.inspection_notes = (data["inspection_notes"] or "").strip()
    if "diagnosis" in data:
        ticket.diagnosis = (data["diagnosis"] or "").strip()
    if "repair_notes" in data:
        ticket.repair_notes = (data["repair_notes"] or "").strip()

    if data.get("mark_complete") and ticket.status in {"Request Submitted", "Device Received", "Under Inspection"}:
        record_status_change(
            ticket,
            "Diagnosis Completed",
            changed_by_id=g.current_user.id,
            note="Inspection and diagnosis recorded.",
        )
        create_notification(
            ticket.customer_id,
            "Diagnosis Completed",
            f"Technician diagnosis has been completed for {ticket.ticket_number}.",
            kind="diagnosis",
            ticket_id=ticket.id,
        )
        notify_owners(
            "Diagnosis Completed",
            f"{g.current_user.full_name} completed diagnosis on {ticket.ticket_number}. Ready for estimate.",
            kind="diagnosis",
            ticket_id=ticket.id,
        )

    db.session.commit()
    return jsonify({"ticket": ticket.to_dict(include_details=True)})


@ticket_bp.route("/<int:ticket_id>/estimate", methods=["PUT"])
@roles_required("owner")
def share_estimate(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    data = request.get_json(silent=True) or {}
    settings = get_shop_settings()

    try:
        labor = max(0.0, float(data.get("estimated_labor", ticket.estimated_labor or 0.0)))
        parts = max(0.0, float(data.get("estimated_parts", ticket.estimated_parts or 0.0)))
    except (TypeError, ValueError):
        return jsonify({"error": "Labor and parts amounts must be valid numbers."}), 400

    ticket.estimated_labor = labor
    ticket.estimated_parts = parts
    ticket.estimated_total = round(labor + parts, 2)
    ticket.estimate_notes = (data.get("estimate_notes") or "").strip()
    ticket.estimate_status = "shared"

    if ticket.status != "Estimate Awaiting Approval":
        record_status_change(
            ticket,
            "Estimate Awaiting Approval",
            changed_by_id=g.current_user.id,
            note=f"Estimate of {settings.currency_symbol}{ticket.estimated_total:.2f} shared with customer.",
        )

    create_notification(
        ticket.customer_id,
        "Estimate Ready for Approval",
        f"Estimated repair cost for {ticket.ticket_number} is {settings.currency_symbol}{ticket.estimated_total:.2f}. Please approve or reject.",
        kind="estimate",
        ticket_id=ticket.id,
    )
    db.session.commit()
    return jsonify({"ticket": ticket.to_dict(include_details=True)})


@ticket_bp.route("/<int:ticket_id>/estimate-response", methods=["POST"])
@token_required
def respond_estimate(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    user = g.current_user
    if user.role not in {"customer", "owner"} or (user.role == "customer" and ticket.customer_id != user.id):
        return jsonify({"error": "Forbidden"}), 403

    data = request.get_json(silent=True) or {}
    action = (data.get("action") or "").strip().lower()
    note = (data.get("note") or "").strip()

    if action in {"approve", "reject"} and ticket.estimate_status != "shared":
        return jsonify({"error": "No pending estimate is awaiting approval for this ticket."}), 400

    if action == "approve":
        ticket.estimate_status = "approved"
        record_status_change(
            ticket,
            "Repair Approved",
            changed_by_id=user.id,
            note=note or "Customer approved the repair estimate.",
        )
        notify_owners(
            "Estimate Approved",
            f"{ticket.ticket_number} estimate approved by customer.",
            kind="info",
            ticket_id=ticket.id,
        )
        if ticket.technician_id:
            create_notification(
                ticket.technician_id,
                "Repair Approved — Ready to Start",
                f"Customer approved estimate for {ticket.ticket_number}. You may begin repair.",
                kind="info",
                ticket_id=ticket.id,
            )
    elif action == "reject":
        ticket.estimate_status = "rejected"
        record_status_change(
            ticket,
            "Estimate Awaiting Approval",
            changed_by_id=user.id,
            note=note or "Customer rejected the repair estimate.",
        )
        notify_owners(
            "Estimate Rejected",
            f"Customer rejected estimate for {ticket.ticket_number}. Note: {note or 'No reason provided'}",
            kind="alert",
            ticket_id=ticket.id,
        )
    else:
        return jsonify({"error": "Action must be 'approve' or 'reject'."}), 400

    db.session.commit()
    return jsonify({"ticket": ticket.to_dict(include_details=True)})


@ticket_bp.route("/<int:ticket_id>/parts", methods=["POST"])
@roles_required("owner", "technician")
def add_ticket_part(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    if not _can_access_ticket(g.current_user, ticket):
        return jsonify({"error": "Forbidden"}), 403

    data = request.get_json(silent=True) or {}
    pid = _parse_int(data.get("part_id"))
    if pid is None:
        return jsonify({"error": "Please select a valid spare part."}), 400
    part = Part.query.get_or_404(pid)
    try:
        qty = int(data.get("quantity", 1))
    except (TypeError, ValueError):
        return jsonify({"error": "Quantity must be an integer."}), 400
    if qty <= 0:
        return jsonify({"error": "Quantity must be positive."}), 400
    if part.quantity < qty:
        return jsonify({"error": f"Insufficient stock for {part.name}. Available: {part.quantity}"}), 400

    part.quantity -= qty
    tp = TicketPart(
        ticket_id=ticket.id,
        part_id=part.id,
        quantity=qty,
        unit_price=part.unit_price,
        added_by_id=g.current_user.id,
    )
    db.session.add(tp)
    db.session.add(
        PartTransaction(
            part_id=part.id,
            ticket_id=ticket.id,
            change_qty=-qty,
            tx_type="repair_use",
            note=f"Used on {ticket.ticket_number}",
            created_by_id=g.current_user.id,
        )
    )
    db.session.flush()
    recompute_ticket_estimate(ticket)

    if part.quantity <= part.reorder_level:
        notify_owners(
            "Low Stock Alert",
            f"{part.name} ({part.sku}) is down to {part.quantity} unit(s) (reorder threshold: {part.reorder_level}).",
            kind="alert",
            ticket_id=ticket.id,
        )

    db.session.commit()
    return jsonify({"ticket": ticket.to_dict(include_details=True)}), 201


@ticket_bp.route("/<int:ticket_id>/parts/<int:tp_id>", methods=["DELETE"])
@roles_required("owner", "technician")
def remove_ticket_part(ticket_id, tp_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    if not _can_access_ticket(g.current_user, ticket):
        return jsonify({"error": "Forbidden"}), 403

    tp = TicketPart.query.filter_by(id=tp_id, ticket_id=ticket.id).first_or_404()
    part = Part.query.get(tp.part_id)
    if part:
        part.quantity += tp.quantity
        db.session.add(
            PartTransaction(
                part_id=part.id,
                ticket_id=ticket.id,
                change_qty=tp.quantity,
                tx_type="return",
                note=f"Removed from {ticket.ticket_number}",
                created_by_id=g.current_user.id,
            )
        )
    db.session.delete(tp)
    db.session.flush()
    recompute_ticket_estimate(ticket)
    db.session.commit()
    return jsonify({"ticket": ticket.to_dict(include_details=True)})


@ticket_bp.route("/<int:ticket_id>/attachments", methods=["POST"])
@token_required
def upload_attachment(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    if not _can_access_ticket(g.current_user, ticket):
        return jsonify({"error": "Forbidden"}), 403

    if "file" not in request.files:
        return jsonify({"error": "No image file provided."}), 400
    file_obj = request.files["file"]
    if not file_obj.filename or not allowed_file(file_obj.filename):
        return jsonify({"error": "Only PNG, JPG, JPEG, and WEBP images are supported."}), 400

    kind = (request.form.get("kind") or "damage").strip().lower()
    if kind not in {"damage", "evidence"}:
        kind = "damage"

    stored_name, original_name, full_path = save_uploaded_file(file_obj)
    settings = get_shop_settings()

    analysis = {}
    annotated_filename = ""
    if kind == "damage" and settings.ai_image_assist:
        analysis = analyze_device_image(full_path, output_dir=current_app.config["UPLOAD_FOLDER"])
        annotated_filename = analysis.get("annotated_filename") or ""

    attachment = TicketAttachment(
        ticket_id=ticket.id,
        uploaded_by_id=g.current_user.id,
        kind=kind,
        filename=stored_name,
        original_name=original_name,
        annotated_filename=annotated_filename,
        ai_analysis_json=json.dumps(analysis),
    )
    db.session.add(attachment)
    ticket.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    return jsonify({"attachment": attachment.to_dict()}), 201
