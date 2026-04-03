const { callLLM } = require("../utils/llm")

const parseJSON = (text) => {
  try {
    return JSON.parse(text)
  } catch (e) {
    console.error("JSON parsing failed:", e.message)
    return null
  }
}

exports.generateStrategy = async (briefAnalysis) => {
  const prompt = `
You are a Strategy Agent for email marketing campaigns.

Based on this brief analysis:
${JSON.stringify(briefAnalysis, null, 2)}

Generate a comprehensive email campaign strategy using A/B testing methodology.

Return JSON with this exact structure:
{
  "target_segment": "",
  "campaign_goal": "",
  "best_send_time": "",
  "subject_line_ideas": ["", ""],
  "key_message_points": ["", ""],
  "ab_test_strategy": {
    "variant_a_focus": "",
    "variant_b_focus": ""
  }
}

RULES:
- Create specific, actionable target segment
- Define measurable campaign goal
- Suggest optimal send time (day and time)
- Generate 2 different subject line ideas for A/B testing
- Extract 3-4 key message points from benefits
- Design A/B test strategy with different focuses
- Focus on email marketing optimization
- Return valid JSON only, no explanations

A/B Test Strategy Examples:
- Variant A: Emotional appeal, Variant B: Data-driven approach
- Variant A: Urgency-focused, Variant B: Benefit-focused
- Variant A: Short & punchy, Variant B: Detailed & informative
`

  try {
    const response = await callLLM(prompt)
    const parsed = parseJSON(response)
    
    if (!parsed) {
      throw new Error("Failed to parse strategy response")
    }
    
    return parsed
  } catch (error) {
    console.error("Strategy generation failed:", error)
    // Return fallback strategy
    return {
      target_segment: briefAnalysis.target_audience || "General customers",
      campaign_goal: briefAnalysis.goal || "Increase product awareness",
      best_send_time: "Tuesday 10:00 AM",
      subject_line_ideas: [
        `Introducing ${briefAnalysis.product || "Our New Product"}`,
        `Special Offer Inside: ${briefAnalysis.product || "Limited Time"}`
      ],
      key_message_points: briefAnalysis.benefits || ["Great benefits", "Excellent value"],
      ab_test_strategy: {
        variant_a_focus: "emotional appeal",
        variant_b_focus: "data-driven approach"
      }
    }
  }
}
