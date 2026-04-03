const { analyzeBrief } = require("../agents/briefAnalyzer")
const { generateStrategy } = require("../agents/strategyAgent")
const { generateContent } = require("../agents/contentAgent")
const executionAgent = require("../agents/executionAgent")
const analyticsAgent = require("../agents/analyticsAgent")
const optimizationAgent = require("../agents/optimizationAgent")
const campaignXService = require("../services/campaignXService")

// In-memory storage
let activeCampaigns = new Map()
let campaignHistory = []

async function createCampaign(req, res) {
  try {
    const { brief, enableABTesting = true, enableOptimization = true } = req.body

    if (!brief || brief.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: "Campaign brief is required"
      })
    }

    console.log("🚀 Starting campaign creation process...")
    
    // Step 1: Brief Analysis
    console.log("📋 Analyzing campaign brief...")
    const briefAnalysis = await analyzeBrief(brief)
    
    if (!briefAnalysis) {
      return res.status(500).json({
        success: false,
        error: "Failed to analyze campaign brief"
      })
    }

    // Step 2: Strategy Generation
    console.log("🎯 Generating campaign strategy...")
    const strategy = await generateStrategy(briefAnalysis)
    
    // Step 3: Content Generation
    console.log("✍️ Generating email content...")
    const content = await generateContent(strategy)
    
    // Create campaign object
    const campaign = {
      id: `campaign_${Date.now()}`,
      brief,
      brief_analysis: briefAnalysis,
      strategy,
      content,
      status: 'draft',
      created_at: new Date().toISOString(),
      enableABTesting,
      enableOptimization,
      human_approval_required: true
    }

    // Store campaign
    activeCampaigns.set(campaign.id, campaign)
    
    console.log("✅ Campaign created successfully!")
    
    res.json({
      success: true,
      campaign,
      message: "Campaign created successfully. Ready for human approval."
    })

  } catch (error) {
    console.error("Campaign creation failed:", error)
    res.status(500).json({
      success: false,
      error: "Failed to create campaign",
      details: error.message
    })
  }
}

async function approveCampaign(req, res) {
  try {
    const { campaignId } = req.params
    
    if (!campaignId) {
      return res.status(400).json({
        success: false,
        error: "Campaign ID is required"
      })
    }

    const campaign = activeCampaigns.get(campaignId)
    
    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: "Campaign not found"
      })
    }

    if (campaign.status !== 'draft') {
      return res.status(400).json({
        success: false,
        error: "Campaign cannot be approved in current status"
      })
    }

    console.log(`✅ Campaign ${campaignId} approved by human`)
    
    // Update campaign status
    campaign.status = 'approved'
    campaign.approved_at = new Date().toISOString()
    campaign.approved_by = 'human_user'
    
    activeCampaigns.set(campaignId, campaign)
    
    res.json({
      success: true,
      campaign,
      message: "Campaign approved successfully. Ready for execution."
    })

  } catch (error) {
    console.error("Campaign approval failed:", error)
    res.status(500).json({
      success: false,
      error: "Failed to approve campaign",
      details: error.message
    })
  }
}

async function executeCampaign(req, res) {
  try {
    const { campaignId } = req.params
    
    if (!campaignId) {
      return res.status(400).json({
        success: false,
        error: "Campaign ID is required"
      })
    }

    const campaign = activeCampaigns.get(campaignId)
    
    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: "Campaign not found"
      })
    }

    if (campaign.status !== 'approved') {
      return res.status(400).json({
        success: false,
        error: "Campaign must be approved before execution"
      })
    }

    console.log(`🚀 Executing campaign ${campaignId}...`)
    
    // Prepare campaign data for execution
    const campaignData = {
      campaign_id: campaignId,
      variant_a: campaign.content.variant_a,
      variant_b: campaign.content.variant_b,
      send_time: campaign.strategy.best_send_time,
      target_segment: campaign.strategy.target_segment,
      product: campaign.brief_analysis.product
    }

    // Execute campaign
    const executionResult = await executionAgent.executeCampaign(campaignData)
    
    if (!executionResult.success) {
      return res.status(500).json({
        success: false,
        error: "Failed to execute campaign",
        details: executionResult.error
      })
    }

    // Update campaign status
    campaign.status = 'sent'
    campaign.sent_at = new Date().toISOString()
    campaign.execution_details = executionResult.execution_details
    
    activeCampaigns.set(campaignId, campaign)
    
    // Move to history
    campaignHistory.push({ ...campaign })
    
    console.log(`✅ Campaign ${campaignId} executed successfully!`)
    
    res.json({
      success: true,
      campaign,
      execution_result: executionResult,
      message: "Campaign executed successfully. Monitoring performance..."
    })

  } catch (error) {
    console.error("Campaign execution failed:", error)
    res.status(500).json({
      success: false,
      error: "Failed to execute campaign",
      details: error.message
    })
  }
}

async function analyzeCampaign(req, res) {
  try {
    const { campaignId } = req.params
    
    if (!campaignId) {
      return res.status(400).json({
        success: false,
        error: "Campaign ID is required"
      })
    }

    console.log(`📊 Analyzing campaign ${campaignId}...`)
    
    // Get campaign performance
    const performance = await analyticsAgent.analyzeCampaign(campaignId)
    
    res.json({
      success: true,
      campaign_id: campaignId,
      performance,
      message: "Campaign analysis completed"
    })

  } catch (error) {
    console.error("Campaign analysis failed:", error)
    res.status(500).json({
      success: false,
      error: "Failed to analyze campaign",
      details: error.message
    })
  }
}

async function optimizeCampaign(req, res) {
  try {
    const { campaignId } = req.params
    
    if (!campaignId) {
      return res.status(400).json({
        success: false,
        error: "Campaign ID is required"
      })
    }

    const campaign = campaignHistory.find(c => c.id === campaignId)
    
    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: "Campaign not found in history"
      })
    }

    console.log(`🚀 Starting optimization for campaign ${campaignId}...`)
    
    // Get current performance
    const performance = await analyticsAgent.analyzeCampaign(campaignId)
    
    // Generate optimizations
    const optimizationResult = await optimizationAgent.optimizeCampaign(
      campaign,
      performance,
      campaign.strategy
    )
    
    if (!optimizationResult.success) {
      return res.status(500).json({
        success: false,
        error: "Failed to optimize campaign",
        details: optimizationResult.error
      })
    }

    // Store optimized campaign
    const optimizedCampaign = {
      ...optimizationResult.optimized_campaign,
      id: `${campaignId}_optimized_${Date.now()}`,
      original_campaign_id: campaignId,
      status: 'optimized',
      optimized_at: new Date().toISOString()
    }

    activeCampaigns.set(optimizedCampaign.id, optimizedCampaign)
    
    console.log(`✅ Campaign ${campaignId} optimized successfully!`)
    
    res.json({
      success: true,
      original_campaign: campaign,
      optimized_campaign: optimizedCampaign,
      optimizations: optimizationResult.optimizations,
      expected_improvement: optimizationResult.expected_improvement,
      message: "Campaign optimized successfully. Ready for approval."
    })

  } catch (error) {
    console.error("Campaign optimization failed:", error)
    res.status(500).json({
      success: false,
      error: "Failed to optimize campaign",
      details: error.message
    })
  }
}

async function launchOptimizedCampaign(req, res) {
  try {
    const { campaignId } = req.params
    
    if (!campaignId) {
      return res.status(400).json({
        success: false,
        error: "Campaign ID is required"
      })
    }

    const campaign = activeCampaigns.get(campaignId)
    
    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: "Optimized campaign not found"
      })
    }

    console.log(`🚀 Launching optimized campaign ${campaignId}...`)
    
    // Execute optimized campaign
    const campaignData = {
      campaign_id: campaignId,
      variant_a: campaign.variant_a,
      variant_b: campaign.variant_b,
      send_time: campaign.send_time,
      target_segment: campaign.target_segment,
      product: campaign.product
    }

    const executionResult = await executionAgent.executeCampaign(campaignData)
    
    if (!executionResult.success) {
      return res.status(500).json({
        success: false,
        error: "Failed to launch optimized campaign",
        details: executionResult.error
      })
    }

    // Update campaign
    campaign.status = 'relaunched'
    campaign.relaunched_at = new Date().toISOString()
    campaign.execution_details = executionResult.execution_details
    
    activeCampaigns.set(campaignId, campaign)
    campaignHistory.push({ ...campaign })
    
    console.log(`✅ Optimized campaign ${campaignId} launched successfully!`)
    
    res.json({
      success: true,
      campaign,
      execution_result: executionResult,
      message: "Optimized campaign launched successfully"
    })

  } catch (error) {
    console.error("Optimized campaign launch failed:", error)
    res.status(500).json({
      success: false,
      error: "Failed to launch optimized campaign",
      details: error.message
    })
  }
}

async function getDashboard(req, res) {
  try {
    console.log('getDashboard called')
    console.log('activeCampaigns:', activeCampaigns)
    console.log('campaignHistory:', campaignHistory)
    
    const campaigns = Array.from(activeCampaigns?.values() || []).concat(campaignHistory || [])
    
    // Get performance data for active campaigns
    const dashboardData = {
      total_campaigns: campaigns.length,
      active_campaigns: campaigns.filter(c => c.status === 'sent').length,
      draft_campaigns: campaigns.filter(c => c.status === 'draft').length,
      approved_campaigns: campaigns.filter(c => c.status === 'approved').length,
      recent_campaigns: campaigns
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 10),
      performance_summary: await getPerformanceSummary(campaigns)
    }
    
    res.json({
      success: true,
      dashboard: dashboardData
    })

  } catch (error) {
    console.error("Dashboard fetch failed:", error)
    res.status(500).json({
      success: false,
      error: "Failed to fetch dashboard data",
      details: error.message
    })
  }
}

async function getPerformanceSummary(campaigns) {
  const sentCampaigns = campaigns.filter(c => c.status === 'sent' || c.status === 'relaunched')
  
  if (sentCampaigns.length === 0) {
    return {
      total_sent: 0,
      total_opens: 0,
      total_clicks: 0,
      avg_open_rate: 0,
      avg_click_rate: 0
    }
  }

  let totalSent = 0
  let totalOpens = 0
  let totalClicks = 0

  for (const campaign of sentCampaigns) {
    try {
      const performance = await analyticsAgent.analyzeCampaign(campaign.id)
      totalSent += performance.performance_summary.total_sent
      totalOpens += performance.performance_summary.total_opens
      totalClicks += performance.performance_summary.total_clicks
    } catch (error) {
      console.error(`Failed to get performance for campaign ${campaign.id}:`, error.message)
    }
  }

  return {
    total_sent: totalSent,
    total_opens: totalOpens,
    total_clicks: totalClicks,
    avg_open_rate: totalSent > 0 ? Math.round((totalOpens / totalSent) * 10000) / 100 : 0,
    avg_click_rate: totalSent > 0 ? Math.round((totalClicks / totalSent) * 10000) / 100 : 0
  }
}

async function getAgentLogs(req, res) {
  try {
    const { campaignId } = req.params
    
    if (!campaignId) {
      return res.status(400).json({
        success: false,
        error: "Campaign ID is required"
      })
    }

    const campaign = activeCampaigns.get(campaignId) || 
                   campaignHistory.find(c => c.id === campaignId)
    
    if (!campaign) {
      return res.status(404).json({
        success: false,
        error: "Campaign not found"
      })
    }

    const logs = {
      campaign_id: campaignId,
      brief_analysis: {
        agent: "Brief Analyzer",
        input: campaign.brief,
        output: campaign.brief_analysis,
        timestamp: campaign.created_at
      },
      strategy_generation: {
        agent: "Strategy Agent",
        input: campaign.brief_analysis,
        output: campaign.strategy,
        timestamp: campaign.created_at
      },
      content_generation: {
        agent: "Content Agent",
        input: campaign.strategy,
        output: campaign.content,
        timestamp: campaign.created_at
      }
    }

    if (campaign.execution_details) {
      logs.execution = {
        agent: "Execution Agent",
        input: "Campaign data",
        output: campaign.execution_details,
        timestamp: campaign.sent_at
      }
    }

    // Get optimization history if available
    const optimizationHistory = optimizationAgent.getOptimizationHistory(campaignId)
    if (optimizationHistory) {
      logs.optimization = {
        agent: "Optimization Agent",
        input: optimizationHistory.original_performance,
        output: optimizationHistory.optimizations,
        timestamp: optimizationHistory.timestamp
      }
    }

    res.json({
      success: true,
      logs
    })

  } catch (error) {
    console.error("Failed to get agent logs:", error)
    res.status(500).json({
      success: false,
      error: "Failed to get agent logs",
      details: error.message
    })
  }
}

module.exports = {
  createCampaign,
  approveCampaign,
  executeCampaign,
  analyzeCampaign,
  optimizeCampaign,
  launchOptimizedCampaign,
  getDashboard,
  getAgentLogs
}
