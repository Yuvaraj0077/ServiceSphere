import os
from collections import Counter
from datetime import datetime, timezone

try:
    import numpy as np
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import Pipeline

    SKLEARN_AVAILABLE = True
except ImportError:
    np = None
    SKLEARN_AVAILABLE = False

try:
    import cv2

    CV2_AVAILABLE = True
except ImportError:
    cv2 = None
    CV2_AVAILABLE = False

try:
    from PIL import Image, ImageStat

    PIL_AVAILABLE = True
except ImportError:
    Image = None
    ImageStat = None
    PIL_AVAILABLE = False


TRAINING_SAMPLES = [
    # Display
    ("cracked screen shattered glass touch not working display broken", "Display"),
    ("black screen phone vibrates but no display backlight dead", "Display"),
    ("green line flickering lcd oled dead pixels laptop display", "Display"),
    ("ghost touch screen unresponsive after dropping phone", "Display"),
    ("laptop hinge broke screen bezel cracked vertical lines", "Display"),
    ("monitor flickering dim screen discoloration pink tint", "Display"),
    ("tablet digitizer cracked glass only half touch responds", "Display"),
    ("display goes blank when opening laptop lid flex cable", "Display"),
    # Battery
    ("battery drains fast dies at 30 percent sudden shutdown", "Battery"),
    ("swollen battery pushing screen up bulging back panel", "Battery"),
    ("laptop battery not holding charge stays at 0 percent plugged in", "Battery"),
    ("phone turns off immediately when unplugged battery health low", "Battery"),
    ("battery percentage stuck drops rapidly overnight drain", "Battery"),
    ("macbook service battery warning short backup time", "Battery"),
    # Charging
    ("not charging loose charging port usb c cable wiggles", "Charging"),
    ("slow charging takes 6 hours moisture detected in port", "Charging"),
    ("laptop dc jack broken charger light off no power input", "Charging"),
    ("wireless charging works but wired lightning port dead", "Charging"),
    ("charging port sparks bent pins lint stuck inside", "Charging"),
    ("phone only charges at an angle stops charging constantly", "Charging"),
    # Overheating
    ("overheating phone gets very hot while charging or gaming", "Overheating"),
    ("laptop fan loud thermal throttling shuts down from heat", "Overheating"),
    ("cpu temperature 95 degrees dusty heatsink dried thermal paste", "Overheating"),
    ("hot back panel battery warming up even when idle", "Overheating"),
    ("cooling fan not spinning grinding noise overheating error", "Overheating"),
    ("device dims screen due to temperature warning too hot", "Overheating"),
    # Software
    ("boot loop stuck on logo after software update failed", "Software"),
    ("blue screen bsod windows crash driver error restart loop", "Software"),
    ("operating system slow malware popup ransomware virus", "Software"),
    ("forgot password factory reset frp locked os reinstall", "Software"),
    ("apps keep crashing freezing lag after ios android upgrade", "Software"),
    ("bios error no bootable device found corrupted partition", "Software"),
    # Water Damage
    ("dropped in water liquid spill coffee on keyboard", "Water Damage"),
    ("rain water entered speaker mic corrosion green residue", "Water Damage"),
    ("laptop keyboard shorted after tea spill won't turn on", "Water Damage"),
    ("condensation foggy camera lens water indicator red", "Water Damage"),
    ("phone fell in sink rice trick didnt work dead after water", "Water Damage"),
    ("soda spilled on trackpad sticky keys liquid damage", "Water Damage"),
    # Audio
    ("speaker muffled no sound crackling distorted audio", "Audio"),
    ("microphone not working people cannot hear me on calls", "Audio"),
    ("earpiece quiet during phone calls loud speaker works", "Audio"),
    ("headphone jack stuck detects headphones unplugged audio", "Audio"),
    ("laptop internal speakers buzzing no audio output driver", "Audio"),
    ("mic picks up static only bluetooth call audio drops", "Audio"),
    # Camera
    ("camera blurry won't focus lens glass cracked rear camera", "Camera"),
    ("camera app black screen error failed to launch selfie", "Camera"),
    ("ois shaking vibrating camera clicking noise video", "Camera"),
    ("webcam not detected laptop zoom black camera indicator", "Camera"),
    ("flash not turning on camera spots dust inside sensor", "Camera"),
    ("front camera fuzzy face id stopped working portrait", "Camera"),
    # Connectivity
    ("wifi disconnects weak signal bluetooth cannot pair", "Connectivity"),
    ("no service sim card not detected cellular network searching", "Connectivity"),
    ("gps not accurate nfc payment stopped working antenna", "Connectivity"),
    ("ethernet port no internet laptop network adapter missing", "Connectivity"),
    ("dropped calls weak signal after back glass replacement", "Connectivity"),
    ("hotspot fails wifi greyed out toggle stuck off", "Connectivity"),
    # Storage / Performance
    ("ssd failed hard drive clicking data recovery needed", "Storage / Performance"),
    ("laptop very slow freezing takes 5 minutes to boot upgrade ram", "Storage / Performance"),
    ("storage full cannot install apps corrupted nand memory", "Storage / Performance"),
    ("external drive not recognized partition raw bad sectors", "Storage / Performance"),
    ("nvme not detected in bios laptop restarts under load", "Storage / Performance"),
    ("computer lagging multitasking needs ssd and memory upgrade", "Storage / Performance"),
]

KNOWLEDGE_BASE = {
    "Display": {
        "causes": [
            "Physical impact damaging the OLED/LCD panel or digitizer layer",
            "Loose, pinched, or torn display flex connector (eDP/MIPI)",
            "Damaged backlight IC or display driver circuit on the motherboard",
            "Hinge tension stressing the display cable on laptops",
        ],
        "recommendations": [
            "Inspect external glass, LCD panel, and frame alignment for bending.",
            "Test with a known-good display assembly or external monitor (for laptops).",
            "Reseat and inspect the display flex connector for bent pins or corrosion.",
            "Check backlight/display fuse continuity before ordering a panel.",
        ],
        "keywords": ["screen", "display", "lcd", "oled", "cracked", "shattered", "flicker", "touch", "pixel", "blank", "hinge", "digitizer"],
    },
    "Battery": {
        "causes": [
            "Natural lithium-ion cell degradation exceeding rated charge cycles",
            "Swollen cell caused by heat exposure or degraded electrolyte",
            "Faulty battery fuel gauge / BMS communication line",
            "Background parasitic current draw on the mainboard",
        ],
        "recommendations": [
            "Check battery cycle count, full-charge capacity, and cell voltage.",
            "Inspect chassis for swelling before applying heat or prying adhesive.",
            "Run idle current draw test using a bench DC power supply.",
            "Verify charging IC output voltage after fitting a replacement cell.",
        ],
        "keywords": ["battery", "drain", "swollen", "bulging", "unplugged", "shutdown", "charge cycle", "dies", "backup", "0 percent"],
    },
    "Charging": {
        "causes": [
            "Debris, pocket lint, or oxidation inside the USB-C / Lightning / DC port",
            "Worn solder joints or physically bent pins in the charging port",
            "Failed charging IC (Tristar/Hydra/BQ series) or USB-PD controller",
            "Damaged charging cable or under-rated power adapter",
        ],
        "recommendations": [
            "Test with a verified OEM cable and power adapter while checking wattage draw.",
            "Inspect the port under magnification and clean lint gently before replacement.",
            "Measure VBUS and CC/D+/D- diode-mode readings on the charging sub-board.",
            "Inspect DC-in jack solder pads for hairline cracks on laptops.",
        ],
        "keywords": ["charging", "charge", "charger", "port", "usb", "lightning", "dc jack", "cable", "watt", "adapter", "moisture"],
    },
    "Overheating": {
        "causes": [
            "Dust-clogged cooling fins or stalled/worn fan bearings",
            "Dried or poorly applied thermal paste between CPU/GPU and heatsink",
            "High background CPU load or rogue software processes",
            "Shorted component or power-delivery regulator generating excess heat",
        ],
        "recommendations": [
            "Clear dust from fan blades and exhaust vents and check fan RPM response.",
            "Clean old compound and reapply quality thermal paste / replace worn thermal pads.",
            "Run thermal stress logging to verify peak temperatures after servicing.",
            "For phones, inspect mainboard with a thermal camera for hot spots.",
        ],
        "keywords": ["overheat", "hot", "heat", "fan", "thermal", "paste", "loud", "throttl", "temperature", "cooling"],
    },
    "Software": {
        "causes": [
            "Corrupted operating system update or boot configuration",
            "Incompatible driver, kernel extension, or failing third-party app",
            "Malware, adware, or corrupted user profile",
            "Failing storage sector causing OS hangs and boot loops",
        ],
        "recommendations": [
            "Back up customer data before performing resets or OS reinstalls.",
            "Attempt safe-mode boot and check crash logs or SMART drive health.",
            "Run malware scan and driver/firmware updates after isolating hardware issues.",
            "Re-flash stock firmware cleanly if boot loop persists.",
        ],
        "keywords": ["software", "boot", "loop", "logo", "bsod", "blue screen", "crash", "virus", "malware", "update", "bios", "os", "windows", "ios", "android"],
    },
    "Water Damage": {
        "causes": [
            "Liquid ingress causing mineral corrosion and micro-shorts under IC shields",
            "Oxidized connectors for battery, display, keyboard, or speakers",
            "Shorted backlight or charging rail triggered while device was powered on",
        ],
        "recommendations": [
            "Disconnect battery immediately and avoid powering on before cleaning.",
            "Check liquid contact indicators (LCI) and inspect board under microscope.",
            "Perform ultrasonic/IPA cleaning of corroded zones and dry thoroughly.",
            "Inform customer of progressive corrosion risk even after initial recovery.",
        ],
        "keywords": ["water", "liquid", "spill", "coffee", "tea", "rain", "sink", "wet", "corrosion", "moisture", "soda"],
    },
    "Audio": {
        "causes": [
            "Debris or metallic dust obstructing speaker or earpiece mesh",
            "Damaged speaker diaphragm or blown internal audio amplifier",
            "Faulty microphone flex or debris inside headphone jack switch",
            "Corrupted audio driver or codec solder crack",
        ],
        "recommendations": [
            "Test earpiece, loudspeaker, microphone, and Bluetooth audio separately.",
            "Clean mesh grilles gently with ESD-safe brush and soft adhesive.",
            "Inspect speaker flex contacts and audio codec continuity.",
            "Verify OS sound output selection and reinstall audio drivers (laptops).",
        ],
        "keywords": ["speaker", "sound", "audio", "mic", "microphone", "earpiece", "headphone", "buzzing", "muffled", "crackling", "quiet"],
    },
    "Camera": {
        "causes": [
            "Scratched/cracked exterior camera glass or dust inside lens module",
            "Failed OIS (optical image stabilization) actuator or focus motor",
            "Loose camera FPC connector or damaged camera power rail",
            "Software permission glitch or webcam privacy shutter (laptops)",
        ],
        "recommendations": [
            "Check front, ultrawide, main, and telephoto lenses individually.",
            "Inspect protective glass clarity before replacing the sensor module.",
            "Reseat camera connector and verify driver detection in device manager.",
            "Run camera stabilization and autofocus calibration test post-repair.",
        ],
        "keywords": ["camera", "blurry", "focus", "lens", "webcam", "selfie", "ois", "face id", "flash", "photo", "video"],
    },
    "Connectivity": {
        "causes": [
            "Disconnected or pinched coaxial antenna cable inside chassis",
            "Damaged Wi-Fi/Bluetooth combo card or RF front-end IC",
            "Oxidized SIM tray contacts or baseband communication fault",
            "Corrupted network stack or outdated wireless drivers",
        ],
        "recommendations": [
            "Reset network settings and verify IMEI / Wi-Fi MAC address visibility.",
            "Check antenna snap connectors and chassis grounding contacts.",
            "Test with a known-good SIM card and alternate 2.4/5 GHz network.",
            "Replace M.2 Wi-Fi module on laptops if card drops from device manager.",
        ],
        "keywords": ["wifi", "wi-fi", "bluetooth", "network", "signal", "sim", "cellular", "no service", "gps", "nfc", "ethernet", "hotspot"],
    },
    "Storage / Performance": {
        "causes": [
            "Aging mechanical HDD or worn NAND flash SSD with bad sectors",
            "Insufficient RAM causing heavy swap usage and slow multitasking",
            "Corrupted filesystem or fragmented partition table",
            "Loose SATA/NVMe connector or failing storage controller",
        ],
        "recommendations": [
            "Run SMART diagnostics and clone healthy sectors immediately if failing.",
            "Check RAM utilization and offer SSD/memory upgrade if bottlenecked.",
            "Verify NVMe/SATA slot seating and inspect for thermal throttling.",
            "Advise customer on data recovery expectations before destructive repair.",
        ],
        "keywords": ["ssd", "hdd", "hard drive", "storage", "ram", "memory", "slow", "lag", "nvme", "data recovery", "partition", "full", "freeze"],
    },
}

_PIPELINE = None


def _get_pipeline():
    global _PIPELINE
    if not SKLEARN_AVAILABLE:
        return None
    if _PIPELINE is None:
        texts = [t for t, _ in TRAINING_SAMPLES]
        labels = [l for _, l in TRAINING_SAMPLES]
        pipe = Pipeline(
            [
                ("tfidf", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, stop_words="english")),
                ("clf", LogisticRegression(C=3.0, max_iter=500)),
            ]
        )
        pipe.fit(texts, labels)
        _PIPELINE = pipe
    return _PIPELINE


def classify_issue(text: str, device_category: str = ""):
    combined = f"{device_category} {text or ''}".strip()
    if not combined:
        return {
            "category": "Software",
            "confidence": 0.0,
            "engine": "empty",
            "probabilities": [],
            "possible_causes": [],
            "recommendations": [],
            "disclaimer": "AI suggestions assist technicians and do not replace professional diagnosis.",
        }

    pipe = _get_pipeline()
    if pipe is not None:
        probs = pipe.predict_proba([combined])[0]
        classes = list(pipe.classes_)
        ranked = sorted(zip(classes, probs), key=lambda x: x[1], reverse=True)
        top_cat, top_prob = ranked[0]
        # Scale confidence slightly for UX clarity while remaining grounded in model probabilities
        probabilities = [
            {"category": cat, "score": round(float(prob) * 100, 1)}
            for cat, prob in ranked[:4]
        ]
        confidence = round(min(98.0, float(top_prob) * 100), 1)
        engine = "scikit-learn (TF-IDF + LogisticRegression)"
    else:
        low = combined.lower()
        scores = Counter()
        for cat, meta in KNOWLEDGE_BASE.items():
            for kw in meta["keywords"]:
                if kw in low:
                    scores[cat] += 1
        if not scores:
            top_cat = "Display"
            confidence = 30.0
            probabilities = [{"category": top_cat, "score": 30.0}]
        else:
            total = sum(scores.values())
            ranked = scores.most_common(4)
            top_cat = ranked[0][0]
            confidence = round((ranked[0][1] / total) * 100, 1)
            probabilities = [
                {"category": cat, "score": round((cnt / total) * 100, 1)}
                for cat, cnt in ranked
            ]
        engine = "keyword-fallback"

    meta = KNOWLEDGE_BASE.get(top_cat, KNOWLEDGE_BASE["Display"])
    return {
        "category": top_cat,
        "confidence": confidence,
        "engine": engine,
        "probabilities": probabilities,
        "possible_causes": meta["causes"],
        "recommendations": meta["recommendations"],
        "disclaimer": "AI suggestions support technicians and do not replace professional physical diagnosis.",
    }


def analyze_device_image(image_path: str, output_dir: str = None, annotated_prefix: str = "annotated_"):
    if not os.path.exists(image_path):
        return {"error": "Image file not found", "findings": [], "quality": "unknown"}

    if not CV2_AVAILABLE:
        quality = "good"
        brightness = 128.0
        resolution = "unknown"
        if PIL_AVAILABLE:
            with Image.open(image_path) as im:
                resolution = f"{im.width}x{im.height}"
                gray = im.convert("L")
                stat = ImageStat.Stat(gray)
                brightness = round(stat.mean[0], 1)
                if brightness < 45:
                    quality = "dark"
                elif brightness > 225:
                    quality = "overexposed"
        return {
            "engine": "pillow-fallback (OpenCV not installed)",
            "resolution": resolution,
            "quality": quality,
            "brightness": brightness,
            "sharpness_score": None,
            "crack_line_count": 0,
            "anomaly_regions": 0,
            "damage_severity": "review_required",
            "findings": [
                "Image uploaded successfully. Install opencv-python-headless for full edge/crack annotation.",
                f"Average brightness: {brightness} ({quality}).",
            ],
            "annotated_filename": None,
            "disclaimer": "Automated image screening highlights visual cues only; verify physically during inspection.",
        }

    img = cv2.imread(image_path)
    if img is None:
        return {"error": "Unable to decode uploaded image", "findings": [], "quality": "invalid"}

    height, width = img.shape[:2]
    # Resize a working copy if image is huge to keep analysis fast and consistent
    max_dim = 1000
    scale = min(1.0, max_dim / max(height, width))
    work = cv2.resize(img, (int(width * scale), int(height * scale))) if scale < 1.0 else img.copy()
    wh, ww = work.shape[:2]

    gray = cv2.cvtColor(work, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(work, cv2.COLOR_BGR2HSV)

    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())

    findings = []
    if sharpness < 60:
        quality = "blurry"
        findings.append("Low image sharpness detected (blur). Consider requesting a clearer photo in good lighting.")
    elif brightness < 50:
        quality = "dark"
        findings.append("Image appears underexposed/dark, which can obscure hairline cracks or corrosion.")
    elif brightness > 225:
        quality = "overexposed"
        findings.append("High glare or overexposure detected; reflections may trigger false edge detections.")
    else:
        quality = "good"
        findings.append("Image lighting and sharpness are suitable for preliminary visual screening.")

    annotated = work.copy()

    # 1. Edge & crack-like line screening
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blurred, 65, 165)
    min_len = max(35, int(min(wh, ww) * 0.12))
    lines = cv2.HoughLinesP(edges, 1, np.pi / 180, threshold=70, minLineLength=min_len, maxLineGap=12)

    crack_lines = 0
    if lines is not None:
        for line in lines[:45]:
            x1, y1, x2, y2 = line[0]
            # Ignore lines hugging the outermost border of the frame
            margin = 8
            if (x1 < margin and x2 < margin) or (x1 > ww - margin and x2 > ww - margin):
                continue
            if (y1 < margin and y2 < margin) or (y1 > wh - margin and y2 > wh - margin):
                continue
            crack_lines += 1
            if crack_lines <= 25:
                cv2.line(annotated, (x1, y1), (x2, y2), (0, 102, 255), 2)

    # 2. Dark spot / potential LCD dead zone / dent region detection
    dark_mask = cv2.inRange(gray, 0, 32)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    dark_mask = cv2.morphologyEx(dark_mask, cv2.MORPH_OPEN, kernel)
    contours, _ = cv2.findContours(dark_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    min_area = (wh * ww) * 0.008
    max_area = (wh * ww) * 0.45

    anomaly_regions = 0
    for cnt in contours:
        area = cv2.contourArea(cnt)
        if min_area <= area <= max_area:
            x, y, cw, ch = cv2.boundingRect(cnt)
            anomaly_regions += 1
            cv2.rectangle(annotated, (x, y), (x + cw, y + ch), (36, 36, 235), 2)
            cv2.putText(
                annotated,
                "Dark Region",
                (x, max(16, y - 6)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.48,
                (36, 36, 235),
                1,
                cv2.LINE_AA,
            )

    # 3. Color discoloration / tint variance check
    sat_std = float(np.std(hsv[:, :, 1]))
    hue_std = float(np.std(hsv[:, :, 0]))
    discoloration_flag = sat_std > 62 and hue_std > 48

    if crack_lines >= 12:
        findings.append(f"Detected {crack_lines} prominent linear edge features — consistent with possible glass cracks or scratches.")
    elif crack_lines >= 4:
        findings.append(f"Detected {crack_lines} linear edge features — could indicate minor surface scratches or housing seams.")
    else:
        findings.append("No dense crack-like line clusters detected in this frame.")

    if anomaly_regions > 0:
        findings.append(f"Identified {anomaly_regions} dark region(s) — check for possible LCD ink bleed, dead pixels, or shadow occlusion.")

    if discoloration_flag:
        findings.append("High color saturation variance detected — inspect for possible screen tinting, burn-in, or liquid discoloration.")

    # Compute qualitative severity hint
    score = 0
    if crack_lines >= 12:
        score += 2
    elif crack_lines >= 4:
        score += 1
    if anomaly_regions >= 2:
        score += 2
    elif anomaly_regions == 1:
        score += 1
    if discoloration_flag:
        score += 1

    if score >= 4:
        damage_severity = "high"
    elif score >= 2:
        damage_severity = "moderate"
    elif score == 1:
        damage_severity = "low"
    else:
        damage_severity = "minimal"

    # Overlay subtle corner banner on annotated output
    label = f"ServiceSphere AI | Quality: {quality.upper()} | Severity Hint: {damage_severity.upper()}"
    cv2.rectangle(annotated, (0, 0), (ww, 30), (15, 23, 42), -1)
    cv2.putText(annotated, label, (10, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (248, 250, 252), 1, cv2.LINE_AA)

    annotated_filename = None
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        base = os.path.basename(image_path)
        annotated_filename = f"{annotated_prefix}{base}"
        cv2.imwrite(os.path.join(output_dir, annotated_filename), annotated)

    return {
        "engine": "OpenCV (Canny + HoughLinesP + Contour/HSV Analysis)",
        "resolution": f"{width}x{height}",
        "quality": quality,
        "brightness": round(brightness, 1),
        "contrast": round(contrast, 1),
        "sharpness_score": round(sharpness, 1),
        "crack_line_count": crack_lines,
        "anomaly_regions": anomaly_regions,
        "discoloration_flag": discoloration_flag,
        "damage_severity": damage_severity,
        "findings": findings,
        "annotated_filename": annotated_filename,
        "disclaimer": "Automated image screening highlights visual cues only; confirm all damage during physical inspection.",
    }


def generate_business_insights(tickets, parts, ticket_parts):
    insights = []
    issue_counts = Counter()
    category_counts = Counter()
    brand_counts = Counter()
    status_counts = Counter()
    turnaround_hours = []

    for t in tickets:
        issue = t.ai_category or "Unclassified"
        issue_counts[issue] += 1
        status_counts[t.status] += 1
        if t.device:
            category_counts[t.device.category] += 1
            brand_counts[t.device.brand] += 1
        if t.completed_at and t.created_at:
            delta = (t.completed_at - t.created_at).total_seconds() / 3600.0
            if delta >= 0:
                turnaround_hours.append(delta)

    part_usage = Counter()
    part_names = {p.id: p.name for p in parts}
    for tp in ticket_parts:
        part_usage[part_names.get(tp.part_id, f"Part #{tp.part_id}")] += tp.quantity or 0

    low_stock = [p for p in parts if p.quantity <= p.reorder_level]

    if issue_counts:
        top_issue, top_count = issue_counts.most_common(1)[0]
        share = round((top_count / max(1, len(tickets))) * 100, 1)
        insights.append(
            {
                "type": "trend",
                "severity": "info",
                "title": f"Top recurring problem: {top_issue}",
                "detail": f"{top_count} of {len(tickets)} repair requests ({share}%) relate to {top_issue}. Consider creating a standard flat-rate bundle and keeping buffer stock for this category.",
            }
        )

    if part_usage:
        top_part, used_qty = part_usage.most_common(1)[0]
        insights.append(
            {
                "type": "inventory",
                "severity": "info",
                "title": f"Most consumed spare part: {top_part}",
                "detail": f"{used_qty} units consumed across recent jobs. Track lead times closely to prevent repair bottlenecks.",
            }
        )

    if low_stock:
        names = ", ".join(p.name for p in low_stock[:3])
        extra = f" (+{len(low_stock) - 3} more)" if len(low_stock) > 3 else ""
        insights.append(
            {
                "type": "alert",
                "severity": "warning",
                "title": f"{len(low_stock)} spare part(s) at or below reorder threshold",
                "detail": f"Restock recommended for: {names}{extra}.",
            }
        )

    awaiting_approval = status_counts.get("Estimate Awaiting Approval", 0)
    if awaiting_approval > 0:
        insights.append(
            {
                "type": "workflow",
                "severity": "warning",
                "title": f"{awaiting_approval} ticket(s) waiting on customer estimate approval",
                "detail": "Follow up with customers to keep bench turnover fast and avoid shelf congestion.",
            }
        )

    unassigned = sum(1 for t in tickets if not t.technician_id and t.status not in {"Delivered"})
    if unassigned > 0:
        insights.append(
            {
                "type": "workload",
                "severity": "warning",
                "title": f"{unassigned} active ticket(s) not yet assigned to a technician",
                "detail": "Assign incoming requests early to improve first-response and diagnosis times.",
            }
        )

    avg_turnaround = round(sum(turnaround_hours) / len(turnaround_hours), 1) if turnaround_hours else None
    if avg_turnaround is not None:
        insights.append(
            {
                "type": "performance",
                "severity": "positive",
                "title": f"Average completion turnaround: {avg_turnaround} hrs",
                "detail": "Measured from request submission to completion/quality check across finished tickets.",
            }
        )

    if brand_counts:
        top_brand, b_count = brand_counts.most_common(1)[0]
        insights.append(
            {
                "type": "demand",
                "severity": "info",
                "title": f"Highest volume brand: {top_brand}",
                "detail": f"{b_count} devices serviced from {top_brand}. Prioritize OEM-grade supplier pricing for {top_brand} parts.",
            }
        )

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total_tickets_analyzed": len(tickets),
        "avg_turnaround_hours": avg_turnaround,
        "top_issues": [{"issue": k, "count": v} for k, v in issue_counts.most_common(6)],
        "top_categories": [{"category": k, "count": v} for k, v in category_counts.most_common(5)],
        "top_brands": [{"brand": k, "count": v} for k, v in brand_counts.most_common(5)],
        "top_parts_used": [{"part": k, "quantity": v} for k, v in part_usage.most_common(6)],
        "low_stock_count": len(low_stock),
        "insights": insights,
    }
