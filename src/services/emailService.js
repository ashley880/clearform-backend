
const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

const formatDate = (date) => {
  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "long",
    timeZone: "Africa/Nairobi"
  }).format(new Date(date));
};


/* =========================================================
   PAYMENT RECEIPT
========================================================= */

const sendPaymentReceipt = async ({
  to,
  plan,
  billingCycle,
  amountKes,
  reference,
  paidAt,
  periodEnd,
  paymentChannel
}) => {

  if (!process.env.RESEND_API_KEY) {
    throw new Error("Resend API key is not configured");
  }

  if (!process.env.EMAIL_FROM) {
    throw new Error("Email sender is not configured");
  }

  const planName =
    plan.charAt(0).toUpperCase() + plan.slice(1);

  const billingName =
    billingCycle === "annual" ? "Annual" : "Monthly";

  const formattedAmount = new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2
  }).format(amountKes);

  const paymentDate = formatDate(paidAt);
  const expiryDate = formatDate(periodEnd);

  const safePlan = escapeHtml(planName);
  const safeReference = escapeHtml(reference);
  const safeChannel = escapeHtml(paymentChannel || "Not specified");
  const safeAmount = escapeHtml(formattedAmount);
  const safePaymentDate = escapeHtml(paymentDate);
  const safeExpiryDate = escapeHtml(expiryDate);

  const { data, error } = await resend.emails.send(
    {
      from: process.env.EMAIL_FROM,
      to: [to],
      subject: `Payment receipt – Clearform ${planName} Plan`,

      text: `
Hello,

Your Clearform subscription payment was successful.

Plan: ${planName}
Billing cycle: ${billingName}
Amount paid: ${formattedAmount}
Payment date: ${paymentDate}
Payment method: ${paymentChannel || "Not specified"}
Transaction reference: ${reference}
Subscription valid until: ${expiryDate}

Thank you for choosing Clearform.

Clearform
https://clearform.co.ke
      `,

      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Clearform Payment Confirmation</title>
</head>

<body style="margin:0;padding:30px 15px;background:#f8f6f4;font-family:'Inter',Arial,sans-serif;color:#24201f;">

  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e5dfdb;">

    <div style="background:#852501;padding:35px 25px;text-align:center;border-bottom:5px solid #e99e1c;">
      <h1 style="margin:0;color:#ffffff;font-family:'Manrope',Arial,sans-serif;font-size:32px;font-weight:800;">Clearform</h1>
      <p style="margin:9px 0 0;color:#fdcbb4;font-size:15px;">Payment confirmation</p>
    </div>

    <div style="padding:35px 32px;">

      <div style="display:inline-block;background:#e8f3e8;color:#2e7d32;padding:7px 13px;border-radius:20px;font-size:12px;font-weight:700;margin-bottom:15px;">
        PAYMENT SUCCESSFUL
      </div>

      <h2 style="margin:0 0 12px;color:#852501;font-family:'Manrope',Arial,sans-serif;font-size:24px;font-weight:800;">
        Payment successful!
      </h2>

      <p style="margin:0 0 25px;color:#716b68;font-size:15px;line-height:1.7;">
        Your subscription payment has been received and your plan is active.
      </p>

      <div style="background:#f8f6f4;border:1px solid #e5dfdb;border-left:4px solid #e99e1c;padding:22px;border-radius:8px;margin-bottom:28px;">
        <p style="margin:0;color:#716b68;font-size:14px;">Amount paid</p>
        <h1 style="margin:9px 0;color:#852501;font-family:'Manrope',Arial,sans-serif;font-size:30px;font-weight:800;">${safeAmount}</h1>
        <p style="margin:0;color:#61196e;font-size:14px;font-weight:600;">${safePlan} Plan · ${billingName} billing</p>
      </div>

      <h3 style="margin:0 0 15px;color:#24201f;font-family:'Manrope',Arial,sans-serif;font-size:17px;">Payment details</h3>

      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:12px 0;color:#716b68;border-bottom:1px solid #e5dfdb;">Payment date</td><td style="padding:12px 0;text-align:right;border-bottom:1px solid #e5dfdb;">${safePaymentDate}</td></tr>
        <tr><td style="padding:12px 0;color:#716b68;border-bottom:1px solid #e5dfdb;">Payment method</td><td style="padding:12px 0;text-align:right;border-bottom:1px solid #e5dfdb;">${safeChannel}</td></tr>
        <tr><td style="padding:12px 0;color:#716b68;border-bottom:1px solid #e5dfdb;">Reference</td><td style="padding:12px 0;text-align:right;font-size:12px;word-break:break-all;border-bottom:1px solid #e5dfdb;">${safeReference}</td></tr>
        <tr><td style="padding:12px 0;color:#716b68;">Valid until</td><td style="padding:12px 0;text-align:right;color:#852501;font-weight:700;">${safeExpiryDate}</td></tr>
      </table>

      <p style="margin:30px 0 0;font-size:14px;line-height:1.7;">Thank you for choosing Clearform to manage your business.</p>
      <p style="margin:20px 0 0;color:#716b68;font-size:12px;">This is an automatic payment confirmation email. Please keep it for your records.</p>

    </div>

    <div style="background:#f8f6f4;border-top:1px solid #e5dfdb;padding:24px 20px;text-align:center;">
      <p style="margin:0 0 8px;color:#852501;font-family:'Manrope',Arial,sans-serif;font-size:16px;font-weight:800;">Clearform</p>
      <a href="https://clearform.co.ke" style="color:#61196e;font-size:13px;text-decoration:none;font-weight:600;">clearform.co.ke</a>
      <p style="margin:15px 0 0;color:#716b68;font-size:11px;">© ${new Date().getFullYear()} Clearform. All rights reserved.</p>
    </div>

  </div>

</body>
</html>
      `
    },
    {
      idempotencyKey: `clearform-receipt-${reference}`
    }
  );

  if (error) throw error;

  return data;
};


/* =========================================================
   SUBSCRIPTION RENEWAL AND EXPIRY REMINDERS
========================================================= */

const sendSubscriptionReminder = async ({
  to,
  fullName,
  plan,
  reminderType,
  expiryDate
}) => {

  if (!process.env.RESEND_API_KEY) {
    throw new Error("Resend API key is not configured");
  }

  if (!process.env.EMAIL_FROM) {
    throw new Error("Email sender is not configured");
  }

  const planName =
    plan.charAt(0).toUpperCase() + plan.slice(1);

  const formattedExpiry = formatDate(expiryDate);

  const safeName = escapeHtml(fullName || "there");
  const safePlan = escapeHtml(planName);
  const safeExpiry = escapeHtml(formattedExpiry);

  const isTrial = reminderType.startsWith("trial_");

  const isExpired =
    reminderType === "expired" ||
    reminderType === "trial_expired";

  const daysRemaining = {
    "7_day": 7,
    "3_day": 3,
    "1_day": 1,
    "trial_7_day": 7,
    "trial_3_day": 3,
    "trial_1_day": 1
  }[reminderType];

  const duration = daysRemaining === 1 ? "1 day" : `${daysRemaining} days`;

  let subject;
  let heading;
  let message;
  let label;

  if (isExpired) {

    subject = isTrial
      ? "Your Clearform free trial has ended"
      : "Your Clearform subscription has expired";

    heading = isTrial
      ? "Your free trial has ended"
      : "Your subscription has expired";

    message = isTrial
      ? "Your Clearform trial has ended. Choose a subscription plan to continue enjoying Clearform features."
      : "Your Clearform subscription has expired. Renew your plan to restore access to restricted features.";

    label = "SUBSCRIPTION EXPIRED";

  } else {

    subject = isTrial
      ? `Your Clearform free trial ends in ${duration}`
      : `Your Clearform subscription expires in ${duration}`;

    heading = isTrial
      ? `Your free trial ends in ${duration}`
      : `Your subscription expires in ${duration}`;

    message = isTrial
      ? "Your Clearform Premium trial is ending soon. Choose a subscription plan before your trial ends to continue enjoying your features."
      : `Your ${planName} subscription is approaching its expiry date. Renew before it expires to keep using your Clearform features without interruption.`;

    label = isTrial
      ? "TRIAL EXPIRY REMINDER"
      : "RENEWAL REMINDER";
  }

  const text = `
Hello ${fullName || "there"},

${heading}

${message}

Plan: ${planName}
Expiry date: ${formattedExpiry}

Visit Clearform to manage your subscription:
https://clearform.co.ke

Thank you for choosing Clearform.

Clearform
  `;

  const { data, error } = await resend.emails.send(
    {
      from: process.env.EMAIL_FROM,
      to: [to],
      subject,

      text,

      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>

<body style="margin:0;padding:30px 15px;background:#f8f6f4;font-family:'Inter',Arial,sans-serif;color:#24201f;">

  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e5dfdb;">

    <div style="background:#852501;padding:35px 25px;text-align:center;border-bottom:5px solid #e99e1c;">
      <h1 style="margin:0;color:#ffffff;font-family:'Manrope',Arial,sans-serif;font-size:32px;font-weight:800;">Clearform</h1>
      <p style="margin:9px 0 0;color:#fdcbb4;font-size:15px;">Subscription update</p>
    </div>

    <div style="padding:35px 32px;">

      <div style="display:inline-block;background:#fdcbb4;color:#852501;padding:7px 13px;border-radius:20px;font-size:12px;font-weight:700;margin-bottom:18px;">
        ${label}
      </div>

      <h2 style="margin:0 0 15px;color:#852501;font-family:'Manrope',Arial,sans-serif;font-size:24px;font-weight:800;">
        ${escapeHtml(heading)}
      </h2>

      <p style="margin:0 0 25px;color:#716b68;font-size:15px;line-height:1.8;">
        Hello ${safeName},<br><br>
        ${escapeHtml(message)}
      </p>

      <div style="background:#f8f6f4;border:1px solid #e5dfdb;border-left:4px solid #e99e1c;padding:22px;border-radius:8px;margin-bottom:28px;">

        <p style="margin:0 0 8px;color:#716b68;font-size:13px;">
          YOUR SUBSCRIPTION
        </p>

        <h3 style="margin:0 0 12px;color:#852501;font-family:'Manrope',Arial,sans-serif;font-size:21px;">
          ${safePlan} Plan
        </h3>

        <p style="margin:0;color:#24201f;font-size:14px;">
          Expiry date: <strong>${safeExpiry}</strong>
        </p>

      </div>

      <p style="margin:0 0 25px;color:#716b68;font-size:14px;line-height:1.7;">
        ${isExpired
          ? "Your existing records remain available, but some features may be restricted until you renew."
          : "We recommend renewing early to avoid interruption to your business activities."
        }
      </p>

      <div style="text-align:center;margin:30px 0;">

        <a
          href="https://clearform.co.ke"
          style="
            display:inline-block;
            background:#852501;
            color:#ffffff;
            padding:14px 28px;
            border-radius:6px;
            text-decoration:none;
            font-family:'Manrope',Arial,sans-serif;
            font-size:14px;
            font-weight:700;
          "
        >
          ${isExpired ? "Renew Subscription" : "Manage Subscription"}
        </a>

      </div>

      <p style="margin:25px 0 0;color:#716b68;font-size:12px;line-height:1.7;">
        Thank you for choosing Clearform to manage your business.
      </p>

    </div>

    <div style="background:#f8f6f4;border-top:1px solid #e5dfdb;padding:24px 20px;text-align:center;">

      <p style="margin:0 0 8px;color:#852501;font-family:'Manrope',Arial,sans-serif;font-size:16px;font-weight:800;">
        Clearform
      </p>

      <a href="https://clearform.co.ke" style="color:#61196e;font-size:13px;text-decoration:none;font-weight:600;">
        clearform.co.ke
      </a>

      <p style="margin:15px 0 0;color:#716b68;font-size:11px;">
        © ${new Date().getFullYear()} Clearform. All rights reserved.
      </p>

    </div>

  </div>

</body>
</html>
      `
    },
    {
      idempotencyKey: `clearform-reminder-${reminderType}-${to}-${expiryDate}`
    }
  );

  if (error) throw error;

  return data;
};


/* =========================================================
   PASSWORD RESET OTP
========================================================= */

const sendPasswordResetOtp = async ({
  to,
  fullName,
  otp
}) => {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("Resend API key is not configured");
  }

  const safeName = escapeHtml(fullName || "there");
  const safeOtp = escapeHtml(otp);

  const { data, error } = await resend.emails.send({
    from: "Clearform Support <support@clearform.co.ke>",
    to: [to],
    subject: "Your Clearform password reset code",

    text: `
Hello ${fullName || "there"},

We received a request to reset your Clearform password.

Your verification code is:

${otp}

This code expires in 10 minutes.

If you did not request a password reset, you can safely ignore this email.

Clearform Support
https://clearform.co.ke
    `,

    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Clearform Password Reset</title>
</head>

<body style="margin:0;padding:30px 15px;background:#f8f6f4;font-family:'Inter',Arial,sans-serif;color:#24201f;">

  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e5dfdb;">

    <div style="background:#852501;padding:35px 25px;text-align:center;border-bottom:5px solid #e99e1c;">
      <h1 style="margin:0;color:#ffffff;font-family:'Manrope',Arial,sans-serif;font-size:32px;font-weight:800;">
        Clearform
      </h1>
      <p style="margin:9px 0 0;color:#fdcbb4;font-size:15px;">
        Password reset verification
      </p>
    </div>

    <div style="padding:35px 32px;">

      <h2 style="margin:0 0 15px;color:#852501;font-family:'Manrope',Arial,sans-serif;font-size:24px;font-weight:800;">
        Reset your password
      </h2>

      <p style="margin:0 0 20px;color:#716b68;font-size:15px;line-height:1.8;">
        Hello ${safeName},<br><br>
        We received a request to reset the password for your Clearform account.
        Enter the verification code below to continue.
      </p>

      <div style="background:#f8f6f4;border:1px solid #e5dfdb;border-left:4px solid #e99e1c;padding:25px 20px;border-radius:8px;text-align:center;margin:25px 0;">

        <p style="margin:0 0 12px;color:#716b68;font-size:13px;font-weight:600;">
          YOUR VERIFICATION CODE
        </p>

        <h1 style="margin:0;color:#852501;font-family:'Manrope',Arial,sans-serif;font-size:36px;font-weight:800;letter-spacing:8px;">
          ${safeOtp}
        </h1>

        <p style="margin:15px 0 0;color:#716b68;font-size:13px;">
          This code expires in <strong>10 minutes</strong>.
        </p>

      </div>

      <p style="margin:20px 0 0;color:#716b68;font-size:14px;line-height:1.8;">
        If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
      </p>

      <p style="margin:25px 0 0;color:#24201f;font-size:14px;line-height:1.7;">
        Regards,<br>
        <strong style="color:#852501;">Clearform Support</strong>
      </p>

    </div>

    <div style="background:#f8f6f4;border-top:1px solid #e5dfdb;padding:24px 20px;text-align:center;">

      <p style="margin:0 0 8px;color:#852501;font-family:'Manrope',Arial,sans-serif;font-size:16px;font-weight:800;">
        Clearform
      </p>

      <a href="https://clearform.co.ke" style="color:#61196e;font-size:13px;text-decoration:none;font-weight:600;">
        clearform.co.ke
      </a>

      <p style="margin:15px 0 0;color:#716b68;font-size:11px;">
        © ${new Date().getFullYear()} Clearform. All rights reserved.
      </p>

    </div>

  </div>

</body>
</html>
    `
  });

  if (error) throw error;

  return data;
};


//send documents email
const sendInvoiceEmail = async ({
  to,
  invoiceNumber,
  customerName,
  businessName,
  pdfBuffer,
  documentType = "Invoice"
}) => {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    throw new Error("Email service is not properly configured.");
  }

  if (!to) {
    throw new Error("Customer email address is missing.");
  }

  if (!pdfBuffer) {
    throw new Error(`${documentType} PDF could not be generated.`);
  }

  const safeCustomerName = escapeHtml(customerName || "Customer");
  const safeBusinessName = escapeHtml(businessName || "Clearform");
  const safeInvoiceNumber = escapeHtml(invoiceNumber || "");
  const safeDocumentType = escapeHtml(documentType);

  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject: `${safeDocumentType} ${safeInvoiceNumber} from ${safeBusinessName}`,
    html: `
      <p>Hello ${safeCustomerName},</p>
      <p>Please find attached ${safeDocumentType.toLowerCase()} <strong>${safeInvoiceNumber}</strong> from ${safeBusinessName}.</p>
      <p>Thank you for your business.</p>
    `,
    text: `Hello ${customerName || "Customer"}, please find attached ${documentType.toLowerCase()} ${invoiceNumber} from ${businessName || "Clearform"}. Thank you for your business.`,
    attachments: [
      {
        filename: `${invoiceNumber || documentType.toLowerCase()}.pdf`,
        content: pdfBuffer
      }
    ]
  });

  if (error) {
    throw new Error(error.message || `Failed to send ${documentType.toLowerCase()} email.`);
  }

  return data;
};

module.exports = {
  sendPaymentReceipt,
  sendSubscriptionReminder,
  sendPasswordResetOtp,
  sendInvoiceEmail
};