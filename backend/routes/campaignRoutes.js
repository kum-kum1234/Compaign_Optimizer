const express = require("express")
const router = express.Router()
const {
  createCampaign,
  approveCampaign,
  executeCampaign,
  analyzeCampaign,
  optimizeCampaign,
  launchOptimizedCampaign,
  getDashboard,
  getAgentLogs
} = require("../controllers/campaignController")

// Campaign creation and approval
router.post("/create", createCampaign)
router.post("/:campaignId/approve", approveCampaign)

// Campaign execution and analysis
router.post("/:campaignId/execute", executeCampaign)
router.get("/:campaignId/analyze", analyzeCampaign)

// Campaign optimization
router.post("/:campaignId/optimize", optimizeCampaign)
router.post("/:campaignId/launch-optimized", launchOptimizedCampaign)

// Dashboard and monitoring
router.get("/dashboard", getDashboard)
router.get("/:campaignId/logs", getAgentLogs)

module.exports = router