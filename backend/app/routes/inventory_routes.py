from flask import Blueprint, g, jsonify, request
from app.auth import roles_required
from app.extensions import db
from app.models import Part, PartTransaction

inventory_bp = Blueprint("inventory", __name__, url_prefix="/api/inventory")


@inventory_bp.route("/parts", methods=["GET"])
@roles_required("owner", "technician")
def list_parts():
    query = Part.query
    search = (request.args.get("search") or "").strip().lower()
    category = (request.args.get("category") or "").strip()
    low_only = request.args.get("low_stock") == "true"

    if category:
        query = query.filter_by(category=category)
    parts = query.order_by(Part.name.asc()).all()

    if search:
        parts = [
            p
            for p in parts
            if search in p.name.lower()
            or search in p.sku.lower()
            or search in (p.device_compatibility or "").lower()
            or search in p.category.lower()
        ]
    if low_only:
        parts = [p for p in parts if p.quantity <= p.reorder_level]

    low_stock_count = sum(1 for p in Part.query.all() if p.quantity <= p.reorder_level)
    return jsonify({"parts": [p.to_dict() for p in parts], "low_stock_count": low_stock_count})


@inventory_bp.route("/parts", methods=["POST"])
@roles_required("owner")
def create_part():
    data = request.get_json(silent=True) or {}
    sku = (data.get("sku") or "").strip().upper()
    name = (data.get("name") or "").strip()
    category = (data.get("category") or "Other").strip()

    if not sku or not name:
        return jsonify({"error": "SKU and part name are required."}), 400
    if Part.query.filter_by(sku=sku).first():
        return jsonify({"error": "A part with this SKU already exists."}), 409

    try:
        quantity = max(0, int(data.get("quantity", 0)))
        reorder_level = max(0, int(data.get("reorder_level", 5)))
        unit_cost = max(0.0, float(data.get("unit_cost", 0.0)))
        unit_price = max(0.0, float(data.get("unit_price", 0.0)))
    except (TypeError, ValueError):
        return jsonify({"error": "Numeric fields must be valid numbers."}), 400

    part = Part(
        sku=sku,
        name=name,
        category=category,
        device_compatibility=(data.get("device_compatibility") or "Universal").strip(),
        quantity=quantity,
        reorder_level=reorder_level,
        unit_cost=unit_cost,
        unit_price=unit_price,
        supplier=(data.get("supplier") or "").strip(),
    )
    db.session.add(part)
    db.session.flush()

    if quantity > 0:
        db.session.add(
            PartTransaction(
                part_id=part.id,
                change_qty=quantity,
                tx_type="restock",
                note="Initial stock added",
                created_by_id=g.current_user.id,
            )
        )
    db.session.commit()
    return jsonify({"part": part.to_dict()}), 201


@inventory_bp.route("/parts/<int:part_id>", methods=["PUT"])
@roles_required("owner")
def update_part(part_id):
    part = Part.query.get_or_404(part_id)
    data = request.get_json(silent=True) or {}

    for field in ("name", "category", "device_compatibility", "supplier"):
        if field in data:
            setattr(part, field, (data[field] or "").strip())
    try:
        if "reorder_level" in data:
            part.reorder_level = max(0, int(data["reorder_level"]))
        if "unit_cost" in data:
            part.unit_cost = max(0.0, float(data["unit_cost"]))
        if "unit_price" in data:
            part.unit_price = max(0.0, float(data["unit_price"]))
    except (TypeError, ValueError):
        return jsonify({"error": "Numeric fields must be valid numbers."}), 400

    db.session.commit()
    return jsonify({"part": part.to_dict()})


@inventory_bp.route("/parts/<int:part_id>/adjust", methods=["POST"])
@roles_required("owner")
def adjust_stock(part_id):
    part = Part.query.get_or_404(part_id)
    data = request.get_json(silent=True) or {}
    try:
        change_qty = int(data.get("change_qty", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Quantity change must be an integer."}), 400
    if change_qty == 0:
        return jsonify({"error": "Quantity change cannot be zero."}), 400
    if part.quantity + change_qty < 0:
        return jsonify({"error": "Stock cannot drop below zero."}), 400

    tx_type = (data.get("tx_type") or ("restock" if change_qty > 0 else "adjustment")).strip()
    note = (data.get("note") or "").strip()

    part.quantity += change_qty
    tx = PartTransaction(
        part_id=part.id,
        change_qty=change_qty,
        tx_type=tx_type,
        note=note or f"Manual {tx_type}",
        created_by_id=g.current_user.id,
    )
    db.session.add(tx)
    db.session.commit()
    return jsonify({"part": part.to_dict(), "transaction": tx.to_dict()})


@inventory_bp.route("/transactions", methods=["GET"])
@roles_required("owner", "technician")
def list_transactions():
    part_id = request.args.get("part_id")
    query = PartTransaction.query
    if part_id:
        try:
            query = query.filter_by(part_id=int(part_id))
        except ValueError:
            return jsonify({"error": "Invalid part_id parameter."}), 400
    txs = query.order_by(PartTransaction.created_at.desc()).limit(100).all()
    return jsonify({"transactions": [t.to_dict() for t in txs]})
