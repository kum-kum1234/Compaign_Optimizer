const { callLLM } = require("../utils/llm")

const parseJSON = (text) => {
  try {
    return JSON.parse(text)
  } catch (e) {
    console.error("JSON parsing failed:", e.message)
    return null
  }
}

exports.generateContent = async (strategy) => {
  const prompt = `
You are a Content Agent for email marketing campaigns.

Based on this strategy:
${JSON.stringify(strategy, null, 2)}

Generate two email variants for A/B testing.

Return JSON with this exact structure:
{
  "variant_a": {
    "subject_line": "",
    "email_body": "",
    "focus": ""
  },
  "variant_b": {
    "subject_line": "",
    "email_body": "",
    "focus": ""
  }
}

CONSTRAINTS:
- Variant A: Use emotional appeal and storytelling
- Variant B: Use data-driven approach and statistics
- Both variants must include this CTA exactly once: https://superbfsi.com/xdeposit/explore/
- Use only English text and emojis
- Keep subject lines under 50 characters
- Email body should be 3-4 paragraphs max
- Focus on benefits mentioned in strategy
- Return valid JSON only, no explanations

Content Guidelines:
- Professional but engaging tone
- Clear value proposition
- Strong call-to-action
- Mobile-friendly formatting
- Personalization elements
`

  try {
    const response = await callLLM(prompt)
    const parsed = parseJSON(response)
    
    if (!parsed) {
      throw new Error("Failed to parse content response")
    }
    
    return parsed
  } catch (error) {
    console.error("Content generation failed:", error)
    // Return fallback content
    return {
      variant_a: {
        subject_line: "🎯 Your Exclusive Financial Opportunity Awaits!",
        email_body: `Dear Valued Customer,

Imagine a future where your money works harder for you. With our revolutionary XDeposit, that future is now within reach.

We believe everyone deserves access to premium financial opportunities. That's why we've crafted something truly special - an investment that puts your interests first.

The journey to financial freedom starts with a single step. Take that step today and discover what makes XDeposit different.

Explore your opportunity: https://superbfsi.com/xdeposit/explore/

Best regards,
The XDeposit Team`,
        focus: "emotional appeal"
      },
      variant_b: {
        subject_line: "XDeposit: 1% Higher Returns + 0.25% Bonus",
        email_body: `Hello,

XDeposit delivers measurable financial advantages:
• 1% higher returns than market average
• Additional 0.25% bonus for eligible customers
• Secure, insured investment vehicle
• No hidden fees or charges

Based on current market analysis, investors switching to XDeposit see an average portfolio improvement of 12.3% annually.

Data shows that early adopters gain the most advantage. Current offer window closes in 14 days.

Calculate your returns: https://superbfsi.com/xdeposit/explore/

Regards,
XDeposit Investment Team`,
        focus: "data-driven approach"
      }
    }
  }
}
