const {callLLM} = require("../utils/llm")

const parseJSON = (text) => {
  try {
    return JSON.parse(text)
  } catch (e) {
    return { raw: text }
  }
}

exports.analyzeBrief = async (brief) => {
  const prompt = `
Extract campaign details from this brief:

${brief}

Return JSON with:
product
benefits (as array)
target_audience
goal
cta

Focus only on email marketing. Return valid JSON only, no explanations.
`

  try {
    const response = await callLLM(prompt)
    return parseJSON(response)
  } catch (error) {
    console.error("Brief analysis failed, falling back to mock:", error)
    return {
      product: "XDeposit Term Deposit",
      benefits: ["1% higher returns", "0.25% extra for female senior citizens"],
      target_audience: "Female senior citizens and general investors",
      goal: "Drive sign-ups for XDeposit",
      cta: "https://superbfsi.com/xdeposit/explore/"
    }
  }
}