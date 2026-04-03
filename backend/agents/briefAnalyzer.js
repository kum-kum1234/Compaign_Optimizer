const { callLLM } = require("../utils/llm")

const parseJSON = (text) => {
  try {
    return JSON.parse(text)
  } catch (e) {
    console.error("JSON parsing failed:", e.message)
    return null
  }
}

exports.analyzeBrief = async (brief) => {
  // First try to extract using regex patterns as fallback
  const extractWithRegex = (text) => {
    const result = {
      product: "",
      target_audience: "",
      benefits: [],
      goal: ""
    }

    // Extract product (common patterns)
    const productPatterns = [
      /(\w+deposit|XDeposit|deposit|product|service|offering)/gi,
      /launching\s+(\w+)/gi,
      /introducing\s+(\w+)/gi
    ]
    
    for (const pattern of productPatterns) {
      const match = text.match(pattern)
      if (match) {
        result.product = match[0].trim()
        break
      }
    }

    // Extract target audience
    const audiencePatterns = [
      /for\s+(senior\s+citizens|customers|users|everyone|women|men|female|male)/gi,
      /targeting\s+(\w+)/gi,
      /audience:\s*(\w+)/gi
    ]
    
    for (const pattern of audiencePatterns) {
      const match = text.match(pattern)
      if (match) {
        result.target_audience = match[1] || match[0].replace(/for\s+|targeting\s+|audience:\s*/gi, '').trim()
        break
      }
    }

    // Extract benefits
    const benefitPatterns = [
      /(\d+%?\s+higher\s+returns?|\d+%?\s+extra\s+returns?|\d+%?\s+bonus|\d+%?\s+additional)/gi,
      /(higher\s+returns?|extra\s+returns?|bonus|additional|special|exclusive)/gi,
      /(\d+\.?\d*%?\s+interest|\d+\.?\d*%?\s+rate)/gi
    ]
    
    for (const pattern of benefitPatterns) {
      const matches = text.match(pattern)
      if (matches) {
        result.benefits = [...new Set(matches.map(m => m.trim()))]
        break
      }
    }

    // Extract goal
    const goalPatterns = [
      /(launch|promote|announce|introduce|market)/gi,
      /goal:\s*(\w+)/gi,
      /objective:\s*(\w+)/gi
    ]
    
    for (const pattern of goalPatterns) {
      const match = text.match(pattern)
      if (match) {
        result.goal = match[1] || match[0].trim()
        break
      }
    }

    return result
  }

  const prompt = `
You are a Brief Analyzer Agent for email marketing campaigns.

Analyze this campaign brief and extract ONLY the information present:

"${brief}"

Return JSON with this exact structure:
{
  "product": "",
  "target_audience": "", 
  "benefits": [],
  "goal": ""
}

RULES:
- Extract ONLY what is explicitly mentioned in the brief
- Do NOT assume or invent information
- Keep benefits as an array of strings
- If information is missing, use empty string or empty array
- Focus on email marketing context
- Return valid JSON only, no explanations

Examples:
If brief mentions "XDeposit for senior citizens with extra returns", extract:
- product: "XDeposit"
- target_audience: "senior citizens" 
- benefits: ["extra returns"]
- goal: "" (if not mentioned)
`

  try {
    const response = await callLLM(prompt)
    const parsed = parseJSON(response)
    
    if (!parsed) {
      throw new Error("Failed to parse LLM response")
    }
    
    // Validate that we got meaningful data
    if (parsed.product || parsed.target_audience || parsed.benefits.length > 0) {
      return parsed
    } else {
      // Fallback to regex extraction
      console.log("LLM returned empty data, using regex fallback...")
      return extractWithRegex(brief)
    }
  } catch (error) {
    console.error("Brief analysis failed:", error)
    console.log("Using regex fallback extraction...")
    return extractWithRegex(brief)
  }
}
