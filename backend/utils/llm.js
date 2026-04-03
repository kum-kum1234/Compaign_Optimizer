const axios = require("axios")

exports.callLLM = async (prompt) => {
  try {
    const response = await axios.post(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        model: "meta-llama/llama-3.3-70b-instruct:free",
        messages: [{ role: "user", content: prompt }],
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    )

    return response.data.choices[0].message.content
  } catch (error) {
    const status = error?.response?.status
    const data = error?.response?.data
    const message = error?.message || "LLM request failed"

    const err = new Error(
      `LLM request failed${status ? ` (status ${status})` : ""}: ${message}`
    )
    err.status = status
    err.data = data
    throw err
  }
}
