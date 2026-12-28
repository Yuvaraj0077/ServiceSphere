from flask import Blueprint, current_app, jsonify, request
from app.ai_engine import analyze_device_image, classify_issue, generate_business_insights
from app.auth import roles_required, token_required
from app.models import Part, RepairTicket, TicketPart
from app.utils import allowed_file, save_uploaded_file

ai_bp = Blueprint("ai", __name__, url_prefix="/api/ai")


@ai_bp.route("/classify", methods=["POST"])
@token_required
def ai_classify():
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or data.get("problem") or "").strip()
    device_category = (data.get("device_category") or "").strip()
    result = classify_issue(text, device_category)
    return jsonify(result)


@ai_bp.route("/analyze-image", methods=["POST"])
@token_required
def ai_analyze_image():
    if "file" not in request.files:
        return jsonify({"error": "Please upload a device image file."}), 400
    file_obj = request.files["file"]
    if not file_obj.filename or not allowed_file(file_obj.filename):
        return jsonify({"error": "Only PNG, JPG, JPEG, and WEBP images are supported."}), 400

    stored_name, original_name, full_path = save_uploaded_file(file_obj)
    result = analyze_device_image(full_path, output_dir=current_app.config["UPLOAD_FOLDER"])
    result["original_name"] = original_name
    result["image_url"] = f"/uploads/{stored_name}"
    result["annotated_url"] = (
        f"/uploads/{result['annotated_filename']}" if result.get("annotated_filename") else None
    )
    return jsonify(result)


@ai_bp.route("/insights", methods=["GET"])
@roles_required("owner", "technician")
def ai_insights():
    tickets = RepairTicket.query.all()
    parts = Part.query.all()
    ticket_parts = TicketPart.query.all()
    return jsonify(generate_business_insights(tickets, parts, ticket_parts))
