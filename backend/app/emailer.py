import os
import smtplib
from email.message import EmailMessage


def is_email_configured() -> bool:
    return bool(
        os.getenv("SMTP_HOST", "").strip()
        and os.getenv("SMTP_USER", "").strip()
        and os.getenv("SMTP_PASSWORD", "").strip()
    )


def send_email(to_email: str, subject: str, body_text: str, body_html: str = None) -> tuple[bool, str]:
    if not is_email_configured():
        return False, "SMTP email service is not configured on the server yet."

    host = os.getenv("SMTP_HOST", "").strip()
    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER", "").strip()
    password = os.getenv("SMTP_PASSWORD", "").strip()
    from_addr = os.getenv("SMTP_FROM", user).strip()

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = from_addr
    msg["To"] = to_email
    msg.set_content(body_text)
    if body_html:
        msg.add_alternative(body_html, subtype="html")

    try:
        if port == 465:
            with smtplib.SMTP_SSL(host, port, timeout=15) as server:
                server.login(user, password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(host, port, timeout=15) as server:
                server.starttls()
                server.login(user, password)
                server.send_message(msg)
        return True, "sent"
    except Exception as exc:
        return False, str(exc)


def send_otp_email(to_email: str, code: str, purpose: str, shop_name: str = "ServiceSphere", ticket_number: str = ""):
    if purpose == "pickup":
        subject = f"{shop_name} — Pickup Verification OTP ({ticket_number})"
        headline = f"Your device ({ticket_number}) is ready for pickup"
        sub = "Share this 6-digit Pickup OTP with the repair desk when collecting your device."
        expiry = "Valid until your device is marked Delivered."
    elif purpose == "reset_password":
        subject = f"{shop_name} — Password Reset OTP"
        headline = "Reset your password"
        sub = "Use this 6-digit verification code to set a new password for your account."
        expiry = "This code expires in 10 minutes and can only be used once."
    else:
        subject = f"{shop_name} — Your Sign-In OTP Code"
        headline = "One-time sign-in code"
        sub = "Enter this 6-digit verification code to sign in securely to your portal."
        expiry = "This code expires in 10 minutes and can only be used once."

    text = f"{headline}\n\n{sub}\n\nOTP Code: {code}\n\n{expiry}\nIf you did not request this, you can safely ignore this email."
    html = f"""
    <div style="font-family: Inter, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #0f172a; margin: 0 0 8px;">{shop_name}</h2>
      <p style="color: #334155; font-size: 15px; font-weight: 600; margin: 0 0 8px;">{headline}</p>
      <p style="color: #64748b; font-size: 13px; margin: 0 0 20px;">{sub}</p>
      <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 18px;">
        <span style="font-size: 30px; font-weight: 800; letter-spacing: 8px; color: #1d4ed8;">{code}</span>
      </div>
      <p style="color: #94a3b8; font-size: 12px; margin: 0;">{expiry}</p>
    </div>
    """
    return send_email(to_email, subject, text, html)
