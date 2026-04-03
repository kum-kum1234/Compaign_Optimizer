const express = require("express")
const cors = require("cors")
require("dotenv").config()

const campaignRoutes = require("./routes/campaignRoutes")

const app = express()

app.use(cors())
app.use(express.json())

// Health check endpoint
app.get("/", (req, res) => {
  res.json({
    message: "CampaignPilot AI Backend Running",
    version: "2.0.0",
    status: "healthy",
    timestamp: new Date().toISOString()
  })
})

app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  })
})

// API routes
app.use("/api/campaign", campaignRoutes)

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Server error:", err)
  res.status(500).json({
    success: false,
    error: "Internal server error",
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  })
})

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "Endpoint not found"
  })
})

const PORT = process.env.PORT || 5000

app.listen(PORT, () => {
  console.log(`🚀 CampaignPilot AI Server running on port ${PORT}`)
  console.log(`📊 Dashboard: http://localhost:${PORT}/api/campaign/dashboard`)
  console.log(`🔗 Health: http://localhost:${PORT}/health`)
})