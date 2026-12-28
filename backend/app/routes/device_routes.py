from flask import Blueprint, g, jsonify, request
from app.auth import token_required
from app.extensions import db
from app.models import Device, RepairTicket, User

device_bp = Blueprint("devices", __name__, url_prefix="/api/devices")


@device_bp.route("", methods=["GET"])
@token_required
def list_devices():
    user = g.current_user
    query = Device.query
    if user.role == "customer":
        query = query.filter_by(customer_id=user.id)
    elif user.role == "owner":
        cust_id = request.args.get("customer_id")
        if cust_id:
            try:
                query = query.filter_by(customer_id=int(cust_id))
            except ValueError:
                return jsonify({"error": "Invalid customer_id parameter."}), 400
    elif user.role == "technician":
        ticket_device_ids = [
            t.device_id for t in RepairTicket.query.filter_by(technician_id=user.id).all()
        ]
        query = query.filter(Device.id.in_(ticket_device_ids)) if ticket_device_ids else query.filter(False)

    category = (request.args.get("category") or "").strip()
    if category:
        query = query.filter_by(category=category)

    devices = query.order_by(Device.created_at.desc()).all()
    items = []
    for d in devices:
        data = d.to_dict()
        data["ticket_count"] = RepairTicket.query.filter_by(device_id=d.id).count()
        items.append(data)
    return jsonify({"devices": items})


@device_bp.route("", methods=["POST"])
@token_required
def create_device():
    user = g.current_user
    data = request.get_json(silent=True) or {}

    category = (data.get("category") or "Mobile").strip()
    brand = (data.get("brand") or "").strip()
    model = (data.get("model") or "").strip()
    if not brand or not model:
        return jsonify({"error": "Device brand and model are required."}), 400

    customer_id = user.id
    if user.role == "owner" and data.get("customer_id"):
        try:
            target = User.query.get(int(data["customer_id"]))
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid customer_id."}), 400
        if not target:
            return jsonify({"error": "Selected customer not found."}), 404
        customer_id = target.id

    device = Device(
        customer_id=customer_id,
        category=category,
        brand=brand,
        model=model,
        serial_or_imei=(data.get("serial_or_imei") or "").strip(),
        color=(data.get("color") or "").strip(),
        condition=(data.get("condition") or "Good").strip(),
        notes=(data.get("notes") or "").strip(),
    )
    db.session.add(device)
    db.session.commit()
    return jsonify({"device": device.to_dict()}), 201


@device_bp.route("/<int:device_id>", methods=["GET"])
@token_required
def get_device(device_id):
    device = Device.query.get_or_404(device_id)
    user = g.current_user
    if user.role == "customer" and device.customer_id != user.id:
        return jsonify({"error": "Forbidden"}), 403
    tickets = (
        RepairTicket.query.filter_by(device_id=device.id)
        .order_by(RepairTicket.created_at.desc())
        .all()
    )
    return jsonify(
        {
            "device": device.to_dict(),
            "tickets": [t.to_dict() for t in tickets],
        }
    )


@device_bp.route("/<int:device_id>", methods=["PUT"])
@token_required
def update_device(device_id):
    device = Device.query.get_or_404(device_id)
    user = g.current_user
    if user.role == "customer" and device.customer_id != user.id:
        return jsonify({"error": "Forbidden"}), 403
    if user.role == "technician":
        return jsonify({"error": "Only owners or customers can edit device records."}), 403

    data = request.get_json(silent=True) or {}
    for field in ("category", "brand", "model", "serial_or_imei", "color", "condition", "notes"):
        if field in data:
            setattr(device, field, (data[field] or "").strip())
    db.session.commit()
    return jsonify({"device": device.to_dict()})
