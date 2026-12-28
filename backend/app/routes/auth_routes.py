from flask import Blueprint, g, jsonify, request
from app.auth import create_access_token, hash_password, roles_required, token_required, verify_password
from app.extensions import db
from app.models import RepairTicket, User
from app.utils import get_shop_settings

auth_bp = Blueprint("auth", __name__, url_prefix="/api")


@auth_bp.route("/auth/setup-status", methods=["GET"])
def setup_status():
    has_owner = User.query.filter_by(role="owner").first() is not None
    return jsonify({"needs_setup": not has_owner})


@auth_bp.route("/auth/setup", methods=["POST"])
def initial_owner_setup():
    if User.query.filter_by(role="owner").first() is not None:
        return jsonify({"error": "Initial setup has already been completed."}), 403

    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    shop_name = (data.get("shop_name") or "").strip()
    phone = (data.get("phone") or "").strip()
    address = (data.get("address") or "").strip()

    if not full_name or not email or not password:
        return jsonify({"error": "Full name, email, and password are required."}), 400
    if len(password) < 8:
        return jsonify({"error": "Administrator password must be at least 8 characters."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    latitude = None
    longitude = None
    if data.get("latitude") not in (None, ""):
        try:
            latitude = float(data["latitude"])
        except (TypeError, ValueError):
            latitude = None
    if data.get("longitude") not in (None, ""):
        try:
            longitude = float(data["longitude"])
        except (TypeError, ValueError):
            longitude = None

    owner = User(
        full_name=full_name,
        email=email,
        phone=phone,
        address=address,
        latitude=latitude,
        longitude=longitude,
        password_hash=hash_password(password),
        role="owner",
        specialty="Shop Operations & Administration",
        is_active=True,
    )
    db.session.add(owner)

    settings = get_shop_settings()
    if shop_name:
        settings.shop_name = shop_name
    if phone:
        settings.phone = phone
    if email:
        settings.email = email
    if address:
        settings.address = address
    if latitude is not None:
        settings.latitude = latitude
    if longitude is not None:
        settings.longitude = longitude

    db.session.commit()
    token = create_access_token(owner)
    return jsonify({"token": token, "user": owner.to_dict(), "settings": settings.to_dict()}), 201


@auth_bp.route("/auth/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    phone = (data.get("phone") or "").strip()
    address = (data.get("address") or "").strip()

    if not full_name or not email or not password:
        return jsonify({"error": "Full name, email, and password are required."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    # Public registration always creates a customer account for safety
    latitude = None
    longitude = None
    if data.get("latitude") not in (None, ""):
        try:
            latitude = float(data["latitude"])
        except (TypeError, ValueError):
            latitude = None
    if data.get("longitude") not in (None, ""):
        try:
            longitude = float(data["longitude"])
        except (TypeError, ValueError):
            longitude = None

    user = User(
        full_name=full_name,
        email=email,
        phone=phone,
        address=address,
        latitude=latitude,
        longitude=longitude,
        password_hash=hash_password(password),
        role="customer",
        is_active=True,
    )
    db.session.add(user)
    db.session.commit()

    token = create_access_token(user)
    return jsonify({"token": token, "user": user.to_dict()}), 201


@auth_bp.route("/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    expected_role = (data.get("expected_role") or "").strip().lower()

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not verify_password(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401
    if not user.is_active:
        return jsonify({"error": "Your account has been deactivated. Contact the shop owner."}), 403

    if expected_role in {"owner", "technician", "customer"} and user.role != expected_role:
        role_names = {
            "owner": "Shop Owner",
            "technician": "Technician",
            "customer": "Customer",
        }
        return (
            jsonify(
                {
                    "error": f"This account is registered as a {role_names.get(user.role, user.role)}. Please switch to the {role_names.get(user.role, user.role)} portal to sign in."
                }
            ),
            403,
        )

    token = create_access_token(user)
    return jsonify({"token": token, "user": user.to_dict()})


@auth_bp.route("/auth/me", methods=["GET"])
@token_required
def me():
    return jsonify({"user": g.current_user.to_dict(), "settings": get_shop_settings().to_dict()})


@auth_bp.route("/users", methods=["GET"])
@roles_required("owner")
def list_users():
    role_filter = (request.args.get("role") or "").strip().lower()
    query = User.query
    if role_filter:
        query = query.filter_by(role=role_filter)
    users = query.order_by(User.created_at.desc()).all()

    result = []
    for u in users:
        item = u.to_dict()
        if u.role == "technician":
            assigned = RepairTicket.query.filter_by(technician_id=u.id).all()
            item["active_jobs"] = sum(1 for t in assigned if t.status != "Delivered")
            item["completed_jobs"] = sum(
                1 for t in assigned if t.status in {"Quality Check", "Ready for Pickup", "Delivered"}
            )
            item["total_jobs"] = len(assigned)
        elif u.role == "customer":
            item["total_tickets"] = RepairTicket.query.filter_by(customer_id=u.id).count()
        result.append(item)
    return jsonify({"users": result})


@auth_bp.route("/users/technicians", methods=["GET"])
@roles_required("owner", "technician")
def list_technicians():
    techs = User.query.filter_by(role="technician", is_active=True).order_by(User.full_name.asc()).all()
    items = []
    for tech in techs:
        data = tech.to_dict()
        data["active_jobs"] = RepairTicket.query.filter(
            RepairTicket.technician_id == tech.id,
            RepairTicket.status != "Delivered",
        ).count()
        items.append(data)
    return jsonify({"technicians": items})


@auth_bp.route("/users", methods=["POST"])
@roles_required("owner")
def create_user():
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    role = (data.get("role") or "technician").strip().lower()
    password = data.get("password") or ""

    if role not in {"owner", "technician", "customer"}:
        return jsonify({"error": "Invalid role."}), 400
    if not full_name or not email or not password:
        return jsonify({"error": "Full name, email, and password are required."}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already exists."}), 409

    user = User(
        full_name=full_name,
        email=email,
        phone=(data.get("phone") or "").strip(),
        specialty=(data.get("specialty") or "").strip(),
        address=(data.get("address") or "").strip(),
        role=role,
        password_hash=hash_password(password),
        is_active=True,
    )
    db.session.add(user)
    db.session.commit()
    return jsonify({"user": user.to_dict()}), 201


@auth_bp.route("/users/<int:user_id>", methods=["PUT"])
@roles_required("owner")
def update_user(user_id):
    user = User.query.get_or_404(user_id)
    data = request.get_json(silent=True) or {}
    if "full_name" in data and data["full_name"].strip():
        user.full_name = data["full_name"].strip()
    if "phone" in data:
        user.phone = (data["phone"] or "").strip()
    if "specialty" in data:
        user.specialty = (data["specialty"] or "").strip()
    if "address" in data:
        user.address = (data["address"] or "").strip()
    if "role" in data and data["role"] in {"owner", "technician", "customer"}:
        user.role = data["role"]
    if "is_active" in data:
        if user.id == g.current_user.id and not data["is_active"]:
            return jsonify({"error": "You cannot deactivate your own account."}), 400
        user.is_active = bool(data["is_active"])
    if data.get("password"):
        if len(str(data["password"])) < 8:
            return jsonify({"error": "Password must be at least 8 characters."}), 400
        user.password_hash = hash_password(str(data["password"]))

    db.session.commit()
    return jsonify({"user": user.to_dict()})


@auth_bp.route("/settings", methods=["GET"])
@token_required
def get_settings():
    return jsonify({"settings": get_shop_settings().to_dict()})


@auth_bp.route("/settings", methods=["PUT"])
@roles_required("owner")
def update_settings():
    settings = get_shop_settings()
    data = request.get_json(silent=True) or {}
    for field in ("shop_name", "tagline", "phone", "email", "address", "currency_symbol"):
        if field in data:
            setattr(settings, field, str(data[field] or "").strip())
    for num_field in ("tax_rate", "default_labor_rate"):
        if num_field in data:
            try:
                setattr(settings, num_field, max(0.0, float(data[num_field])))
            except (TypeError, ValueError):
                pass
    if "warranty_days" in data:
        try:
            settings.warranty_days = max(0, int(data["warranty_days"]))
        except (TypeError, ValueError):
            pass
    for bool_field in ("ai_auto_classify", "ai_image_assist"):
        if bool_field in data:
            setattr(settings, bool_field, bool(data[bool_field]))
    for coord_field in ("latitude", "longitude"):
        if coord_field in data:
            val = data[coord_field]
            if val in (None, ""):
                setattr(settings, coord_field, None)
            else:
                try:
                    setattr(settings, coord_field, float(val))
                except (TypeError, ValueError):
                    pass

    db.session.commit()
    return jsonify({"settings": settings.to_dict()})
