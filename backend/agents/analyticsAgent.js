const axios = require("axios")
const campaignService = require("../services/campaignService")

class AnalyticsAgent {
  constructor() {
    this.baseURL = "https://campaignx.inxiteout.ai/api/v1"
    this.apiKey = process.env.CAMPAIGNX_API_KEY
  }

  async getCampaignReport(campaignId) {
    try {
      console.log("📊 Fetching real campaign report from CampaignX API...")
      const result = await campaignService.getReport(campaignId)
      
      if (!result) {
        throw new Error("No report data received")
      }
      
      console.log(`✅ Fetched real performance data for campaign ${campaignId}`)
      return this.processReportData(result)
    } catch (error) {
      console.error("Failed to fetch campaign report:", error.message)
      throw new Error(`Failed to get campaign report: ${error.message}`)
    }
  }

  processReportData(rawData) {
    // Process real API data
    const metrics = {
      campaign_id: rawData.campaign_id,
      total_sent: rawData.total_sent || 0,
      total_opens: rawData.total_opens || 0,
      total_clicks: rawData.total_clicks || 0,
      variant_a: {
        sent: rawData.variant_a?.sent || 0,
        opens: rawData.variant_a?.opens || 0,
        clicks: rawData.variant_a?.clicks || 0
      },
      variant_b: {
        sent: rawData.variant_b?.sent || 0,
        opens: rawData.variant_b?.opens || 0,
        clicks: rawData.variant_b?.clicks || 0
      }
    }

    return this.calculatePerformanceMetrics(metrics)
  }

  getMockReportData(campaignId) {
    // Simulate realistic campaign performance data
    const baseOpenRate = 0.22 // 22% base open rate
    const baseClickRate = 0.035 // 3.5% base click rate
    
    // Add some randomness for realism
    const randomFactor = 0.8 + Math.random() * 0.4 // 0.8 to 1.2
    
    const totalSent = 500 + Math.floor(Math.random() * 1000) // 500-1500 emails
    const variantASent = Math.floor(totalSent / 2)
    const variantBSent = totalSent - variantASent
    
    // Simulate A/B test performance difference
    const variantAPerformance = 1.0 + (Math.random() - 0.5) * 0.3 // ±15%
    const variantBPerformance = 1.0 + (Math.random() - 0.5) * 0.3 // ±15%
    
    const variantAOpens = Math.floor(variantASent * baseOpenRate * variantAPerformance * randomFactor)
    const variantBOpens = Math.floor(variantBSent * baseOpenRate * variantBPerformance * randomFactor)
    const variantAClicks = Math.floor(variantAOpens * baseClickRate * randomFactor)
    const variantBClicks = Math.floor(variantBOpens * baseClickRate * randomFactor)

    const metrics = {
      campaign_id: campaignId,
      total_sent: totalSent,
      total_opens: variantAOpens + variantBOpens,
      total_clicks: variantAClicks + variantBClicks,
      variant_a: {
        sent: variantASent,
        opens: variantAOpens,
        clicks: variantAClicks
      },
      variant_b: {
        sent: variantBSent,
        opens: variantBOpens,
        clicks: variantBClicks
      }
    }

    return this.calculatePerformanceMetrics(metrics)
  }

  calculatePerformanceMetrics(metrics) {
    const totalOpenRate = metrics.total_sent > 0 ? (metrics.total_opens / metrics.total_sent) * 100 : 0
    const totalClickRate = metrics.total_sent > 0 ? (metrics.total_clicks / metrics.total_sent) * 100 : 0
    
    const variantAOpenRate = metrics.variant_a.sent > 0 ? (metrics.variant_a.opens / metrics.variant_a.sent) * 100 : 0
    const variantBOpenRate = metrics.variant_b.sent > 0 ? (metrics.variant_b.opens / metrics.variant_b.sent) * 100 : 0
    const variantAClickRate = metrics.variant_a.sent > 0 ? (metrics.variant_a.clicks / metrics.variant_a.sent) * 100 : 0
    const variantBClickRate = metrics.variant_b.sent > 0 ? (metrics.variant_b.clicks / metrics.variant_b.sent) * 100 : 0

    // Determine winning variant
    const variantAScore = variantAOpenRate * 0.6 + variantAClickRate * 0.4 // Weighted score
    const variantBScore = variantBOpenRate * 0.6 + variantBClickRate * 0.4
    const winningVariant = variantAScore > variantBScore ? 'variant_a' : 'variant_b'
    const improvement = Math.abs(((variantAScore - variantBScore) / Math.min(variantAScore, variantBScore)) * 100)

    return {
      campaign_id: metrics.campaign_id,
      performance_summary: {
        total_sent: metrics.total_sent,
        total_opens: metrics.total_opens,
        total_clicks: metrics.total_clicks,
        overall_open_rate: Math.round(totalOpenRate * 100) / 100,
        overall_click_rate: Math.round(totalClickRate * 100) / 100
      },
      variant_performance: {
        variant_a: {
          sent: metrics.variant_a.sent,
          opens: metrics.variant_a.opens,
          clicks: metrics.variant_a.clicks,
          open_rate: Math.round(variantAOpenRate * 100) / 100,
          click_rate: Math.round(variantAClickRate * 100) / 100,
          score: Math.round(variantAScore * 100) / 100
        },
        variant_b: {
          sent: metrics.variant_b.sent,
          opens: metrics.variant_b.opens,
          clicks: metrics.variant_b.clicks,
          open_rate: Math.round(variantBOpenRate * 100) / 100,
          click_rate: Math.round(variantBClickRate * 100) / 100,
          score: Math.round(variantBScore * 100) / 100
        }
      },
      analysis: {
        winning_variant: winningVariant,
        improvement_percentage: Math.round(improvement * 100) / 100,
        statistical_significance: this.calculateSignificance(metrics),
        confidence_level: this.calculateConfidence(metrics),
        recommendations: this.generateRecommendations(winningVariant, variantAScore, variantBScore)
      }
    }
  }

  calculateSignificance(metrics) {
    // Simplified statistical significance calculation
    const totalConversions = metrics.total_clicks
    const totalTrials = metrics.total_sent
    
    if (totalConversions < 30 || totalTrials < 100) {
      return 'insufficient_data'
    }
    
    // Basic chi-square approximation for A/B test significance
    const rateDiff = Math.abs(
      (metrics.variant_a.clicks / metrics.variant_a.sent) - 
      (metrics.variant_b.clicks / metrics.variant_b.sent)
    )
    
    if (rateDiff > 0.02) return 'high'
    if (rateDiff > 0.01) return 'medium'
    return 'low'
  }

  calculateConfidence(metrics) {
    const totalSent = metrics.total_sent
    if (totalSent < 500) return 'low'
    if (totalSent < 1500) return 'medium'
    return 'high'
  }

  generateRecommendations(winningVariant, scoreA, scoreB) {
    const recommendations = []
    
    if (winningVariant === 'variant_a') {
      recommendations.push('Variant A (emotional appeal) performed better - consider emotional messaging in future campaigns')
      if (scoreA > scoreB * 1.1) {
        recommendations.push('Strong performance difference - consider scaling winning approach')
      }
    } else {
      recommendations.push('Variant B (data-driven) performed better - focus on statistics and benefits in future')
      if (scoreB > scoreA * 1.1) {
        recommendations.push('Significant performance improvement detected')
      }
    }
    
    const avgScore = (scoreA + scoreB) / 2
    if (avgScore < 3.0) {
      recommendations.push('Overall performance below benchmark - consider testing new approaches')
    }
    
    return recommendations
  }

  async analyzeCampaign(campaignId) {
    console.log(`📊 Analyzing campaign performance for ID: ${campaignId}`)
    
    const report = await this.getCampaignReport(campaignId)
    
    console.log(`✅ Analysis complete. Winning variant: ${report.analysis.winning_variant}`)
    
    return report
  }
}

module.exports = new AnalyticsAgent()
