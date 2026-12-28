from flask import Blueprint, g, jsonify, request
from app.auth import roles_required, token_required
from app.extensions import db
from app.models import Invoice, Payment, RepairTicket
from app.utils import create_notification, generate_invoice_number, get_shop_settings, recompute_invoice

billing_bp = Blueprint("billing", __name__, url_prefix="/api/billing")


@billing_bp.route("/invoices", methods=["GET"])
@token_required
def list_invoices():
    user = g.current_user
    query = Invoice.query
    if user.role == "customer":
        query = query.filter_by(customer_id=user.id)
    elif user.role == "technician":
        ticket_ids = [t.id for t in RepairTicket.query.filter_by(technician_id=user.id).all()]
        query = query.filter(Invoice.ticket_id.in_(ticket_ids)) if ticket_ids else query.filter(False)

    status = (request.args.get("status") or "").strip().lower()
    if status:
        query = query.filter_by(status=status)

    invoices = query.order_by(Invoice.issued_at.desc()).all()
    return jsonify({"invoices": [inv.to_dict(include_payments=True) for inv in invoices]})


@billing_bp.route("/invoices/<int:invoice_id>", methods=["GET"])
@token_required
def get_invoice(invoice_id):
    invoice = Invoice.query.get_or_404(invoice_id)
    user = g.current_user
    if user.role == "customer" and invoice.customer_id != user.id:
        return jsonify({"error": "Forbidden"}), 403
    if user.role == "technician" and (not invoice.ticket or invoice.ticket.technician_id != user.id):
        return jsonify({"error": "Forbidden"}), 403
    return jsonify({"invoice": invoice.to_dict(include_payments=True)})


@billing_bp.route("/invoices/generate/<int:ticket_id>", methods=["POST"])
@roles_required("owner")
def generate_invoice(ticket_id):
    ticket = RepairTicket.query.get_or_404(ticket_id)
    data = request.get_json(silent=True) or {}
    settings = get_shop_settings()

    parts_sum = sum((tp.quantity or 0) * (tp.unit_price or 0.0) for tp in ticket.parts_used.all())
    try:
        labor_amount = max(0.0, float(data.get("labor_amount", ticket.estimated_labor or settings.default_labor_rate)))
        parts_amount = max(0.0, float(data.get("parts_amount", parts_sum or ticket.estimated_parts or 0.0)))
        discount_amount = max(0.0, float(data.get("discount_amount", 0.0)))
        tax_rate = max(0.0, float(data.get("tax_rate", settings.tax_rate)))
    except (TypeError, ValueError):
        return jsonify({"error": "Invoice amounts and tax rate must be valid numbers."}), 400
    notes = (data.get("notes") or f"Standard {settings.warranty_days}-day repair warranty applies.").strip()

    invoice = Invoice.query.filter_by(ticket_id=ticket.id).first()
    if invoice:
        invoice.labor_amount = labor_amount
        invoice.parts_amount = parts_amount
        invoice.discount_amount = discount_amount
        invoice.tax_rate = tax_rate
        invoice.notes = notes
    else:
        invoice = Invoice(
            invoice_number=generate_invoice_number(),
            ticket_id=ticket.id,
            customer_id=ticket.customer_id,
            labor_amount=labor_amount,
            parts_amount=parts_amount,
            discount_amount=discount_amount,
            tax_rate=tax_rate,
            notes=notes,
        )
        db.session.add(invoice)
        db.session.flush()

    recompute_invoice(invoice)
    create_notification(
        ticket.customer_id,
        "Invoice Generated",
        f"Invoice {invoice.invoice_number} ({settings.currency_symbol}{invoice.total_amount:.2f}) is available for {ticket.ticket_number}.",
        kind="estimate",
        ticket_id=ticket.id,
    )
    db.session.commit()
    return jsonify({"invoice": invoice.to_dict(include_payments=True)}), 201


@billing_bp.route("/invoices/<int:invoice_id>/payments", methods=["POST"])
@roles_required("owner")
def record_payment(invoice_id):
    invoice = Invoice.query.get_or_404(invoice_id)
    data = request.get_json(silent=True) or {}
    try:
        amount = float(data.get("amount", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid payment amount."}), 400
    if amount <= 0:
        return jsonify({"error": "Payment amount must be greater than zero."}), 400

    balance_due = max(0.0, (invoice.total_amount or 0.0) - (invoice.amount_paid or 0.0))
    if invoice.total_amount > 0 and amount > balance_due + 0.01:
        return (
            jsonify(
                {
                    "error": f"Payment exceeds remaining balance due ({balance_due:.2f})."
                }
            ),
            400,
        )

    method = (data.get("method") or "card").strip().lower()
    payment = Payment(
        invoice_id=invoice.id,
        amount=amount,
        method=method,
        reference=(data.get("reference") or "").strip(),
        note=(data.get("note") or "").strip(),
        recorded_by_id=g.current_user.id,
    )
    db.session.add(payment)
    db.session.flush()
    recompute_invoice(invoice)
    settings = get_shop_settings()

    create_notification(
        invoice.customer_id,
        "Payment Recorded",
        f"Received {settings.currency_symbol}{amount:.2f} via {method.upper()} for {invoice.invoice_number}.",
        kind="info",
        ticket_id=invoice.ticket_id,
    )
    db.session.commit()
    return jsonify({"invoice": invoice.to_dict(include_payments=True), "payment": payment.to_dict()}), 201
