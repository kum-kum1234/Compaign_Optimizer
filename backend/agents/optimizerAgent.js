const { callLLM } = require("../utils/llm")

exports.optimizeCampaign = async (campaignData, performanceMetrics) => {
  const prompt = `
You are an email marketing optimization expert.

Given this campaign data:
${JSON.stringify(campaignData, null, 2)}

And these performance metrics:
${JSON.stringify(performanceMetrics, null, 2)}

Optimize the campaign to improve open rate and click rate.

Return JSON with:
{
  "optimized_strategy": {
    "target_segment": "",
    "campaign_goal": "",
    "best_send_time": "",
    "subject_line_ideas": ["", ""],
    "key_message_points": ["", ""]
  },
  "optimized_content": {
    "subject_line": "",
    "email_body": ""
  },
  "optimization_suggestions": ["", ""]
}

Focus only on email marketing. Return valid JSON only, no explanations.
`

  try {
    const response = await callLLM(prompt)
    return JSON.parse(response)
  } catch (error) {
    console.error("Campaign optimization failed, falling back to mock:", error)
    return {
      optimized_strategy: {
        target_segment: campaignData.strategy?.target_segment || "High-value customers",
        campaign_goal: "Increase engagement by 20%",
        best_send_time: "Wednesday 9:00 AM",
        subject_line_ideas: [
          "🎯 Exclusive Offer Just for You",
          "Don't Miss Out on Higher Returns"
        ],
        key_message_points: [
          "Limited time offer with enhanced returns",
          "Special benefits for senior citizens"
        ]
      },
      optimized_content: {
        subject_line: "🎯 Your Exclusive XDeposit Offer Inside",
        email_body: `Hello,

We have an exclusive opportunity for you with XDeposit - offering 1% higher returns than competitors plus an extra 0.25% for female senior citizens.

This limited-time offer is designed to maximize your returns while providing the security you deserve.

Take action now: https://superbfsi.com/xdeposit/explore/

Best regards,
The SuperBFSI Team`
      },
      optimization_suggestions: [
        "Send during mid-week for higher open rates",
        "Use urgency in subject lines to drive action"
      ]
    }
  }
}

exports.simulatePerformance = async (campaignData) => {
  // Mock performance simulation based on campaign characteristics
  const baseOpenRate = 0.15 // 15% base open rate
  const baseClickRate = 0.03 // 3% base click rate
  
  let openRate = baseOpenRate
  let clickRate = baseClickRate
  
  // Adjust based on subject line quality
  if (campaignData.content?.subject_line) {
    const subject = campaignData.content.subject_line.toLowerCase()
    if (subject.includes('exclusive') || subject.includes('limited')) {
      openRate += 0.05
    }
    if (subject.includes('🎯') || subject.includes('💰')) {
      openRate += 0.02
    }
  }
  
  // Adjust based on content quality
  if (campaignData.content?.email_body) {
    const body = campaignData.content.email_body.toLowerCase()
    if (body.includes('urgent') || body.includes('limited time')) {
      clickRate += 0.02
    }
  }
  
  // Add some randomness
  openRate += (Math.random() - 0.5) * 0.02
  clickRate += (Math.random() - 0.5) * 0.01
  
  // Ensure rates are within reasonable bounds
  openRate = Math.max(0.05, Math.min(0.35, openRate))
  clickRate = Math.max(0.01, Math.min(0.15, clickRate))
  
  return {
    open_rate: Math.round(openRate * 10000) / 100, // Round to 2 decimal places
    click_rate: Math.round(clickRate * 10000) / 100,
    projected_opens: Math.round(openRate * 10000), // Assuming 10,000 sends
    projected_clicks: Math.round(clickRate * 10000),
    confidence_level: "85%"
  }
}