import axios from "axios"

const API = axios.create({
  baseURL: "http://localhost:8000/api",
  timeout: 30000,
  headers: {
    "Content-Type": "application/json"
  }
})

// Request interceptor for logging
API.interceptors.request.use(
  (config) => {
    console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`)
    if (config.data) {
      console.log("📤 Request data:", config.data)
    }
    return config
  },
  (error) => {
    console.error("❌ Request Error:", error)
    return Promise.reject(error)
  }
)

// Response interceptor for logging
API.interceptors.response.use(
  (response) => {
    console.log(`✅ API Response: ${response.config.method?.toUpperCase()} ${response.config.url} - ${response.status}`)
    if (response.data) {
      console.log("📥 Response data:", response.data)
    }
    return response
  },
  (error) => {
    console.error("❌ Response Error:", error.response?.data || error.message)
    return Promise.reject(error)
  }
)

export const campaignAPI = {
  // Campaign creation and management
createCampaign: (data) => API.post("/campaign/start", { brief: typeof data === "string" ? data : data.brief || JSON.stringify(data) }),
  // Approvals
  getApprovals: () => API.get("/approvals"),
  approveCampaign: (approvalId) => API.post("/approvals/decide", { approval_id: approvalId, approved: true }),
  rejectCampaign: (approvalId) => API.post("/approvals/decide", { approval_id: approvalId, approved: false }),

  // Campaigns
  getCampaigns: () => API.get("/campaigns"),

  // Analysis
  getAnalysis: () => API.get("/analysis"),

  // Logs
  getAgentLogs: () => API.get("/logs"),

  // Cohort
  getCohortSummary: () => API.get("/cohort/summary"),

  // Config
  setConfig: (campaignx_api_key, gemini_api_key) => API.post("/config", { campaignx_api_key, gemini_api_key }),
  getConfigStatus: () => API.get("/config/status"),

  // Health check
  healthCheck: () => API.get("/health"),

  // Additional utility methods
  startCampaign: (brief) => API.post("/campaign/start", { brief }),
  getPendingApprovals: () => API.get("/approvals"),
  submitApproval: (approvalId, approved) => API.post("/approvals/decide", { approval_id: approvalId, approved }),
  getOptimizationAnalysis: () => API.get("/analysis"),
  getRecentLogs: () => API.get("/logs")
}

export default campaignAPI
