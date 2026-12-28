from collections import Counter, defaultdict
from flask import Blueprint, g, jsonify
from app.auth import roles_required, token_required
from app.models import Device, Invoice, Part, Payment, RepairTicket, TicketPart, User
from app.utils import get_shop_settings

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


@analytics_bp.route("/dashboard", methods=["GET"])
@token_required
def dashboard_summary():
    user = g.current_user
    settings = get_shop_settings().to_dict()

    if user.role == "owner":
        tickets = RepairTicket.query.all()
        invoices = Invoice.query.all()
        parts = Part.query.all()
        total_revenue = sum(inv.amount_paid or 0.0 for inv in invoices)
        outstanding = sum(max(0.0, (inv.total_amount or 0.0) - (inv.amount_paid or 0.0)) for inv in invoices)
        completed = sum(1 for t in tickets if t.status in {"Quality Check", "Ready for Pickup", "Delivered"})
        pending = len(tickets) - completed
        low_stock = [p.to_dict() for p in parts if p.quantity <= p.reorder_level]
        awaiting_approval = sum(1 for t in tickets if t.status == "Estimate Awaiting Approval")
        recent = (
            RepairTicket.query.order_by(RepairTicket.created_at.desc()).limit(6).all()
        )
        return jsonify(
            {
                "role": "owner",
                "settings": settings,
                "kpis": {
                    "total_requests": len(tickets),
                    "completed_repairs": completed,
                    "pending_repairs": pending,
                    "awaiting_approval": awaiting_approval,
                    "total_revenue": round(total_revenue, 2),
                    "outstanding_balance": round(outstanding, 2),
                    "low_stock_count": len(low_stock),
                    "total_customers": User.query.filter_by(role="customer").count(),
                    "total_technicians": User.query.filter_by(role="technician").count(),
                },
                "low_stock_parts": low_stock[:5],
                "recent_tickets": [t.to_dict() for t in recent],
            }
        )

    if user.role == "technician":
        tickets = RepairTicket.query.filter_by(technician_id=user.id).order_by(RepairTicket.updated_at.desc()).all()
        active = [t for t in tickets if t.status != "Delivered"]
        in_progress = [t for t in tickets if t.status == "Repair In Progress"]
        completed = [t for t in tickets if t.status in {"Quality Check", "Ready for Pickup", "Delivered"}]
        inspection = [t for t in tickets if t.status in {"Device Received", "Under Inspection"}]
        return jsonify(
            {
                "role": "technician",
                "settings": settings,
                "kpis": {
                    "assigned_active": len(active),
                    "needs_inspection": len(inspection),
                    "in_progress": len(in_progress),
                    "completed_jobs": len(completed),
                },
                "assigned_tickets": [t.to_dict() for t in active],
            }
        )

    # Customer dashboard
    tickets = RepairTicket.query.filter_by(customer_id=user.id).order_by(RepairTicket.created_at.desc()).all()
    devices = Device.query.filter_by(customer_id=user.id).order_by(Device.created_at.desc()).all()
    invoices = Invoice.query.filter_by(customer_id=user.id).all()
    pending_approvals = [t for t in tickets if t.estimate_status == "shared"]
    active = [t for t in tickets if t.status != "Delivered"]
    return jsonify(
        {
            "role": "customer",
            "settings": settings,
            "kpis": {
                "total_devices": len(devices),
                "active_repairs": len(active),
                "pending_approvals": len(pending_approvals),
                "total_spent": round(sum(i.amount_paid or 0.0 for i in invoices), 2),
            },
            "pending_approval_tickets": [t.to_dict() for t in pending_approvals],
            "active_tickets": [t.to_dict() for t in active[:6]],
            "devices": [d.to_dict() for d in devices[:4]],
        }
    )


@analytics_bp.route("/reports", methods=["GET"])
@roles_required("owner")
def full_reports():
    tickets = RepairTicket.query.all()
    parts = Part.query.all()
    ticket_parts = TicketPart.query.all()
    invoices = Invoice.query.all()
    payments = Payment.query.all()
    technicians = User.query.filter_by(role="technician").all()

    status_counts = Counter(t.status for t in tickets)
    category_counts = Counter(t.device.category for t in tickets if t.device)
    issue_counts = Counter(t.ai_category or "Unclassified" for t in tickets)

    part_name_map = {p.id: p.name for p in parts}
    parts_usage = Counter()
    for tp in ticket_parts:
        parts_usage[part_name_map.get(tp.part_id, f"Part #{tp.part_id}")] += tp.quantity or 0

    tech_workload = []
    for tech in technicians:
        assigned = [t for t in tickets if t.technician_id == tech.id]
        tech_workload.append(
            {
                "name": tech.full_name,
                "active": sum(1 for t in assigned if t.status not in {"Quality Check", "Ready for Pickup", "Delivered"}),
                "completed": sum(1 for t in assigned if t.status in {"Quality Check", "Ready for Pickup", "Delivered"}),
                "total": len(assigned),
            }
        )

    revenue_by_month = defaultdict(float)
    for pay in payments:
        key = pay.paid_at.strftime("%Y-%m") if pay.paid_at else "Unknown"
        revenue_by_month[key] += float(pay.amount or 0.0)

    revenue_series = [
        {"month": k, "revenue": round(v, 2)} for k, v in sorted(revenue_by_month.items())
    ]

    total_billed = round(sum(i.total_amount or 0.0 for i in invoices), 2)
    total_collected = round(sum(i.amount_paid or 0.0 for i in invoices), 2)

    return jsonify(
        {
            "summary": {
                "total_tickets": len(tickets),
                "completed": sum(1 for t in tickets if t.status in {"Quality Check", "Ready for Pickup", "Delivered"}),
                "pending": sum(1 for t in tickets if t.status not in {"Quality Check", "Ready for Pickup", "Delivered"}),
                "total_billed": total_billed,
                "total_collected": total_collected,
                "outstanding": round(max(0.0, total_billed - total_collected), 2),
                "low_stock_items": sum(1 for p in parts if p.quantity <= p.reorder_level),
            },
            "by_status": [{"status": k, "count": v} for k, v in status_counts.most_common()],
            "by_category": [{"category": k, "count": v} for k, v in category_counts.most_common()],
            "common_problems": [{"problem": k, "count": v} for k, v in issue_counts.most_common(8)],
            "parts_usage": [{"part": k, "quantity": v} for k, v in parts_usage.most_common(8)],
            "technician_workload": tech_workload,
            "revenue_series": revenue_series,
        }
    )
