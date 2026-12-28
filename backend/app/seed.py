import json
from datetime import datetime, timedelta, timezone
from app.ai_engine import classify_issue
from app.auth import hash_password
from app.extensions import db
from app.models import (
    Device,
    Invoice,
    Notification,
    Part,
    PartTransaction,
    Payment,
    RepairTicket,
    ShopSetting,
    StatusHistory,
    TicketPart,
    User,
)
from app.utils import recompute_invoice


def seed_database():
    if User.query.first() is not None:
        return

    now = datetime.now(timezone.utc)

    # Shop settings
    settings = ShopSetting(
        shop_name="ServiceSphere Repair Center",
        tagline="One Platform. Every Repair. Better Management.",
        phone="+1 (555) 234-8910",
        email="support@servicesphere.local",
        address="420 Tech Park Avenue, Suite 200, Austin, TX",
        currency_symbol="$",
        tax_rate=8.5,
        default_labor_rate=49.0,
        warranty_days=90,
        ai_auto_classify=True,
        ai_image_assist=True,
    )
    db.session.add(settings)

    # Users (all demo passwords: Password123!)
    pw = hash_password("Password123!")
    owner = User(
        full_name="Arjun Mehta",
        email="owner@servicesphere.local",
        phone="+1 (555) 100-0001",
        password_hash=pw,
        role="owner",
        specialty="Shop Operations & QA",
        address="420 Tech Park Avenue",
    )
    tech1 = User(
        full_name="Alex Rivera",
        email="alex.tech@servicesphere.local",
        phone="+1 (555) 100-0011",
        password_hash=pw,
        role="technician",
        specialty="Mobile Displays & Micro-soldering",
    )
    tech2 = User(
        full_name="Priya Nair",
        email="priya.tech@servicesphere.local",
        phone="+1 (555) 100-0012",
        password_hash=pw,
        role="technician",
        specialty="Laptops, Thermals & Data Recovery",
    )
    cust1 = User(
        full_name="Maya Lin",
        email="maya.customer@servicesphere.local",
        phone="+1 (555) 200-1001",
        password_hash=pw,
        role="customer",
        address="742 Oakwood Lane, Apt 4B",
    )
    cust2 = User(
        full_name="Rohan Kapoor",
        email="rohan.customer@servicesphere.local",
        phone="+1 (555) 200-1002",
        password_hash=pw,
        role="customer",
        address="118 Cedar Ridge Dr",
    )
    cust3 = User(
        full_name="Elena Brooks",
        email="elena.customer@servicesphere.local",
        phone="+1 (555) 200-1003",
        password_hash=pw,
        role="customer",
        address="55 Harborview Terrace",
    )
    db.session.add_all([owner, tech1, tech2, cust1, cust2, cust3])
    db.session.flush()

    # Spare-parts inventory
    parts_data = [
        ("DSP-IP14P-OLED", "iPhone 14 Pro OLED Display Assembly", "Display", "Apple iPhone 14 Pro", 8, 4, 115.0, 189.0, "PrimeMobile Parts"),
        ("DSP-S23U-AMOLED", "Galaxy S23 Ultra AMOLED Panel", "Display", "Samsung Galaxy S23 Ultra", 3, 4, 128.0, 210.0, "PrimeMobile Parts"),
        ("BAT-IP13-OEM", "iPhone 13 Replacement Battery", "Battery", "Apple iPhone 13", 14, 5, 18.0, 48.0, "CellSource"),
        ("BAT-MBA-M1", "MacBook Air M1 Battery Pack", "Battery", "Apple MacBook Air M1", 2, 3, 52.0, 95.0, "MacCore Supply"),
        ("CHG-USBC-UNI", "USB-C Charging Port Sub-Board", "Charging", "Multi-Model Android/iPad", 16, 6, 9.5, 29.0, "ElectroHub"),
        ("THM-PASTE-MX", "High-Conductivity Thermal Paste 4g", "Thermal", "Laptops & Desktops", 22, 8, 4.0, 15.0, "CoolTech Supply"),
        ("FAN-DELL-XPS15", "Dell XPS 15 Dual Cooling Fan Kit", "Thermal", "Dell XPS 15 9520", 3, 4, 29.0, 62.0, "LapParts Direct"),
        ("STR-NVME-1TB", "1TB PCIe Gen4 NVMe SSD", "Storage", "Laptops & Desktops", 6, 3, 58.0, 112.0, "FlashDirect"),
        ("RAM-DDR5-16G", "16GB DDR5 4800MHz SODIMM", "Memory", "Laptops", 7, 3, 39.0, 79.0, "FlashDirect"),
        ("CAM-IP13-REAR", "iPhone 13 Dual Rear Camera Module", "Camera", "Apple iPhone 13", 2, 3, 46.0, 88.0, "PrimeMobile Parts"),
    ]
    parts = {}
    for sku, name, cat, compat, qty, reorder, cost, price, supplier in parts_data:
        part = Part(
            sku=sku,
            name=name,
            category=cat,
            device_compatibility=compat,
            quantity=qty,
            reorder_level=reorder,
            unit_cost=cost,
            unit_price=price,
            supplier=supplier,
        )
        db.session.add(part)
        db.session.flush()
        parts[sku] = part
        db.session.add(
            PartTransaction(
                part_id=part.id,
                change_qty=qty,
                tx_type="restock",
                note="Initial opening inventory",
                created_by_id=owner.id,
                created_at=now - timedelta(days=20),
            )
        )

    # Devices
    d1 = Device(
        customer_id=cust1.id,
        category="Mobile",
        brand="Apple",
        model="iPhone 14 Pro",
        serial_or_imei="356789104512341",
        color="Space Black",
        condition="Cracked front glass, minor corner scuff",
    )
    d2 = Device(
        customer_id=cust1.id,
        category="Laptop",
        brand="Apple",
        model="MacBook Air M1",
        serial_or_imei="C02Z91ABQ6L4",
        color="Silver",
        condition="Good exterior, keyboard clean",
    )
    d3 = Device(
        customer_id=cust2.id,
        category="Laptop",
        brand="Dell",
        model="XPS 15 9520",
        serial_or_imei="8HJK923",
        color="Platinum Silver",
        condition="Dust buildup near rear vents",
    )
    d4 = Device(
        customer_id=cust2.id,
        category="Mobile",
        brand="Samsung",
        model="Galaxy S23 Ultra",
        serial_or_imei="358912340987654",
        color="Phantom Black",
        condition="No physical dents, screen flickers green",
    )
    d5 = Device(
        customer_id=cust3.id,
        category="Mobile",
        brand="Apple",
        model="iPhone 13",
        serial_or_imei="354421987654321",
        color="Midnight",
        condition="Clean frame, camera glass intact",
    )
    d6 = Device(
        customer_id=cust3.id,
        category="Desktop",
        brand="HP",
        model="Pavilion Desktop TP01",
        serial_or_imei="2MO3124ABC",
        color="Black",
        condition="Moderate dust inside chassis",
    )
    db.session.add_all([d1, d2, d3, d4, d5, d6])
    db.session.flush()

    def make_ticket(
        number,
        customer,
        device,
        tech,
        title,
        problem,
        status,
        priority,
        days_ago,
        labor=0.0,
        parts_list=None,
        est_status="pending",
        inspection="",
        diagnosis="",
        repair_notes="",
        completed_hours=None,
        delivered_hours=None,
    ):
        ai = classify_issue(problem, device.category)
        created = now - timedelta(days=days_ago)
        parts_total = 0.0
        if parts_list:
            parts_total = sum(parts[sku].unit_price * qty for sku, qty in parts_list)
        ticket = RepairTicket(
            ticket_number=number,
            customer_id=customer.id,
            device_id=device.id,
            technician_id=tech.id if tech else None,
            title=title,
            reported_problem=problem,
            device_condition=device.condition,
            priority=priority,
            status=status,
            inspection_notes=inspection,
            diagnosis=diagnosis,
            repair_notes=repair_notes,
            estimated_labor=labor,
            estimated_parts=parts_total,
            estimated_total=labor + parts_total,
            estimate_status=est_status,
            ai_category=ai["category"],
            ai_confidence=ai["confidence"],
            ai_causes_json=json.dumps(ai["possible_causes"]),
            ai_recommendations_json=json.dumps(ai["recommendations"]),
            promised_date=created + timedelta(days=2),
            completed_at=(created + timedelta(hours=completed_hours)) if completed_hours else None,
            delivered_at=(created + timedelta(hours=delivered_hours)) if delivered_hours else None,
            created_at=created,
            updated_at=created + timedelta(hours=2),
        )
        db.session.add(ticket)
        db.session.flush()

        # Status history breadcrumbs
        db.session.add(
            StatusHistory(
                ticket_id=ticket.id,
                old_status="",
                new_status="Request Submitted",
                note="Repair request submitted online by customer.",
                changed_by_id=customer.id,
                created_at=created,
            )
        )
        if status != "Request Submitted":
            db.session.add(
                StatusHistory(
                    ticket_id=ticket.id,
                    old_status="Request Submitted",
                    new_status=status,
                    note=f"Current workflow stage: {status}",
                    changed_by_id=tech.id if tech else owner.id,
                    created_at=created + timedelta(hours=3),
                )
            )

        if parts_list:
            for sku, qty in parts_list:
                part = parts[sku]
                db.session.add(
                    TicketPart(
                        ticket_id=ticket.id,
                        part_id=part.id,
                        quantity=qty,
                        unit_price=part.unit_price,
                        added_by_id=tech.id if tech else owner.id,
                        created_at=created + timedelta(hours=4),
                    )
                )
                db.session.add(
                    PartTransaction(
                        part_id=part.id,
                        ticket_id=ticket.id,
                        change_qty=-qty,
                        tx_type="repair_use",
                        note=f"Used on {number}",
                        created_by_id=tech.id if tech else owner.id,
                        created_at=created + timedelta(hours=4),
                    )
                )
        return ticket

    t1 = make_ticket(
        "SS-2026-0001",
        cust1,
        d1,
        tech1,
        "Cracked iPhone 14 Pro screen",
        "Dropped my iPhone on concrete. Front screen is shattered and touch is unresponsive on the bottom half.",
        "Delivered",
        "high",
        12,
        labor=55.0,
        parts_list=[("DSP-IP14P-OLED", 1)],
        est_status="approved",
        inspection="Frame straight, True Tone chip intact, Face ID flex undamaged.",
        diagnosis="Damaged OLED digitizer assembly requiring full screen replacement.",
        repair_notes="Replaced OLED panel, transferred proximity/ambient sensor, calibrated True Tone and tested touch grid.",
        completed_hours=18,
        delivered_hours=26,
    )

    t2 = make_ticket(
        "SS-2026-0002",
        cust2,
        d3,
        tech2,
        "Dell XPS 15 overheating & loud fan",
        "Laptop gets extremely hot during video calls, fan spins very loud and shuts down from overheating.",
        "Ready for Pickup",
        "normal",
        5,
        labor=65.0,
        parts_list=[("FAN-DELL-XPS15", 1), ("THM-PASTE-MX", 1)],
        est_status="approved",
        inspection="Exhaust fins heavily clogged with dust; left cooling fan bearing grinding.",
        diagnosis="Thermal paste dried out and failing dual fan assembly causing CPU thermal shutdown.",
        repair_notes="Replaced fan kit, cleaned heatsink fins, applied fresh thermal paste. Stress test stabilized at 76°C.",
        completed_hours=22,
    )

    t3 = make_ticket(
        "SS-2026-0003",
        cust3,
        d5,
        tech1,
        "iPhone 13 battery draining rapidly",
        "Battery drains fast and phone dies at 30 percent even after charging overnight.",
        "Repair In Progress",
        "normal",
        2,
        labor=40.0,
        parts_list=[("BAT-IP13-OEM", 1)],
        est_status="approved",
        inspection="Battery health reads 71% with 785 charge cycles. No mainboard short detected.",
        diagnosis="Degraded lithium-ion cell requiring battery replacement.",
        repair_notes="Installing replacement cell and sealing adhesive gasket.",
    )

    t4 = make_ticket(
        "SS-2026-0004",
        cust1,
        d2,
        tech2,
        "MacBook Air M1 battery not holding charge",
        "Laptop battery stays at 0 percent plugged in and shows service battery warning.",
        "Estimate Awaiting Approval",
        "high",
        1,
        labor=59.0,
        parts_list=[("BAT-MBA-M1", 1)],
        est_status="shared",
        inspection="Charger supplies 30W normally; battery management chip reports high cycle count.",
        diagnosis="Internal battery pack failure; requires full battery pack replacement.",
    )

    t5 = make_ticket(
        "SS-2026-0005",
        cust2,
        d4,
        tech1,
        "Galaxy S23 Ultra green flickering screen",
        "Screen started flickering with a bright green tint and dead pixels along the right edge.",
        "Under Inspection",
        "high",
        1,
        labor=0.0,
        inspection="Checking display flex connector and OLED panel bias voltages.",
    )

    t6 = make_ticket(
        "SS-2026-0006",
        cust3,
        d6,
        None,
        "HP Desktop slow boot & SSD upgrade",
        "Computer is very slow and takes 5 minutes to boot Windows. Interested in SSD and RAM upgrade.",
        "Request Submitted",
        "low",
        0,
    )

    # Invoices & Payments
    inv1 = Invoice(
        invoice_number="INV-2026-0001",
        ticket_id=t1.id,
        customer_id=cust1.id,
        labor_amount=55.0,
        parts_amount=189.0,
        discount_amount=0.0,
        tax_rate=8.5,
        notes="Includes 90-day display warranty.",
        issued_at=now - timedelta(days=11),
    )
    db.session.add(inv1)
    db.session.flush()
    recompute_invoice(inv1)
    db.session.add(
        Payment(
            invoice_id=inv1.id,
            amount=inv1.total_amount,
            method="card",
            reference="TXN-88412",
            note="Paid on pickup",
            recorded_by_id=owner.id,
            paid_at=now - timedelta(days=11),
        )
    )
    recompute_invoice(inv1)

    inv2 = Invoice(
        invoice_number="INV-2026-0002",
        ticket_id=t2.id,
        customer_id=cust2.id,
        labor_amount=65.0,
        parts_amount=77.0,
        discount_amount=10.0,
        tax_rate=8.5,
        notes="Repeat customer discount applied.",
        issued_at=now - timedelta(days=4),
    )
    db.session.add(inv2)
    db.session.flush()
    recompute_invoice(inv2)
    db.session.add(
        Payment(
            invoice_id=inv2.id,
            amount=60.0,
            method="upi",
            reference="UPI-55201",
            note="Advance deposit",
            recorded_by_id=owner.id,
            paid_at=now - timedelta(days=4),
        )
    )
    recompute_invoice(inv2)

    # Notifications
    db.session.add_all(
        [
            Notification(
                user_id=owner.id,
                ticket_id=t6.id,
                title="New Repair Request",
                message="Elena Brooks submitted SS-2026-0006 (HP Desktop slow boot & SSD upgrade).",
                kind="info",
            ),
            Notification(
                user_id=owner.id,
                ticket_id=None,
                title="Low Stock Alert",
                message="4 spare parts are at or below reorder threshold (MacBook Air M1 Battery Pack, Galaxy S23 Ultra Panel, Dell XPS 15 Fan Kit, iPhone 13 Camera Module).",
                kind="alert",
            ),
            Notification(
                user_id=cust1.id,
                ticket_id=t4.id,
                title="Estimate Ready for Approval",
                message="Repair estimate ($154.00) is ready for SS-2026-0004 (MacBook Air M1).",
                kind="estimate",
            ),
            Notification(
                user_id=cust2.id,
                ticket_id=t2.id,
                title="Ready for Pickup",
                message="Your Dell XPS 15 (SS-2026-0002) passed quality check and is ready for pickup!",
                kind="ready",
            ),
            Notification(
                user_id=tech1.id,
                ticket_id=t5.id,
                title="New Job Assigned",
                message="You have been assigned SS-2026-0005 (Galaxy S23 Ultra green flickering screen).",
                kind="assignment",
            ),
            Notification(
                user_id=tech2.id,
                ticket_id=t4.id,
                title="Estimate Shared with Customer",
                message="Waiting for Maya Lin to approve the estimate for SS-2026-0004.",
                kind="estimate",
            ),
        ]
    )

    db.session.commit()
