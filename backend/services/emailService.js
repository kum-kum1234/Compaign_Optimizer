const sgMail = require("@sendgrid/mail");

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
const SENDGRID_FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || "noreply@campaignpilot.com";
let sendGridConfigured = false;

if (SENDGRID_API_KEY && SENDGRID_API_KEY.startsWith("SG.")) {
  sgMail.setApiKey(SENDGRID_API_KEY);
  sendGridConfigured = true;
} else {
  console.warn("SendGrid API key is missing or invalid. Email sending is disabled.");
}

const sendEmail = async (to, subject, html) => {
  if (!sendGridConfigured) {
    const errorMessage = "SendGrid is not configured. Email send skipped.";
    console.warn(errorMessage, { to, subject });
    return { success: false, error: errorMessage };
  }

  const msg = {
    to,
    from: SENDGRID_FROM_EMAIL,
    subject,
    html
  };

  try {
    await sgMail.send(msg);
    return { success: true, message: "Email sent successfully" };
  } catch (error) {
    console.error("SendGrid Error:", error.message);
    return { success: false, error: error.message };
  }
};

module.exports = { sendEmail };

