import { sendEmail } from "../services/emailService.js";

// Dummy function — replace with your actual DB/service logic
const getCampaignByApprovalId = (approval_id) => {
  // 🔥 Replace this with real logic
  return global.campaigns?.find(c => c.approval_id === approval_id);
};

export const approveCampaign = async (req, res) => {
  try {
    const { approval_id } = req.body;

    // 🧠 Validate input
    if (!approval_id) {
      return res.status(400).json({ error: "approval_id is required" });
    }

    // 🔍 Fetch campaign
    const campaign = getCampaignByApprovalId(approval_id);

    if (!campaign) {
      return res.status(404).json({ error: "Campaign not found" });
    }

    // 👥 Map customers (TEMP: sending to your email only)
    const customers = campaign.customer_ids?.map(id => ({
      email: "kumkumgoyal2006@gmail.com"
    })) || [];

    console.log(`📧 Sending emails to ${customers.length} users`);

    // ⚠️ SAFE TEST MODE (only send to 2 users max)
    for (let user of customers.slice(0, 2)) {
      await sendEmail(
        user.email,
        campaign.subject,
        campaign.body
      );
    }

    // ✅ Mark campaign as sent
    campaign.status = "sent";

    console.log("✅ Emails sent successfully");

    return res.json({
      status: "sent",
      message: "Campaign emails sent successfully"
    });

  } catch (error) {
    console.error("❌ Email sending failed:", error);

    return res.status(500).json({
      error: "Email sending failed",
      details: error.message
    });
  }
};