const { callLLM } = require("../utils/llm")
const executionAgent = require("./executionAgent")
const analyticsAgent = require("./analyticsAgent")

const parseJSON = (text) => {
  try {
    return JSON.parse(text)
  } catch (e) {
    console.error("JSON parsing failed:", e.message)
    return null
  }
}

class OptimizationAgent {
  constructor() {
    this.optimizationHistory = new Map()
  }

  async optimizeCampaign(campaignData, performanceData, originalStrategy) {
    console.log("🚀 Starting campaign optimization...")
    
    try {
      // Analyze performance and generate optimizations
      const optimizations = await this.generateOptimizations(
        campaignData, 
        performanceData, 
        originalStrategy
      )
      
      // Apply optimizations to create new campaign variants
      const optimizedCampaign = await this.applyOptimizations(
        campaignData,
        optimizations,
        originalStrategy
      )
      
      // Store optimization for tracking
      this.optimizationHistory.set(campaignData.campaign_id, {
        timestamp: new Date().toISOString(),
        original_performance: performanceData,
        optimizations: optimizations,
        optimized_campaign: optimizedCampaign
      })
      
      return {
        success: true,
        optimized_campaign: optimizedCampaign,
        optimizations: optimizations,
        expected_improvement: this.calculateExpectedImprovement(performanceData, optimizations),
        auto_relaunch_ready: true
      }
    } catch (error) {
      console.error("Optimization failed:", error)
      return {
        success: false,
        error: error.message,
        fallback_optimizations: this.getFallbackOptimizations(performanceData)
      }
    }
  }

  async generateOptimizations(campaignData, performanceData, originalStrategy) {
    const prompt = `
You are an Optimization Agent for email marketing campaigns.

Based on this performance data:
${JSON.stringify(performanceData, null, 2)}

And original campaign data:
${JSON.stringify(campaignData, null, 2)}

Generate specific optimizations to improve performance.

Return JSON with this exact structure:
{
  "subject_optimizations": {
    "variant_a": {
      "new_subject": "",
      "reasoning": "",
      "expected_lift": ""
    },
    "variant_b": {
      "new_subject": "",
      "reasoning": "",
      "expected_lift": ""
    }
  },
  "content_optimizations": {
    "variant_a": {
      "improvements": ["", ""],
      "new_body": "",
      "reasoning": ""
    },
    "variant_b": {
      "improvements": ["", ""],
      "new_body": "",
      "reasoning": ""
    }
  },
  "timing_optimization": {
    "new_send_time": "",
    "reasoning": "",
    "expected_impact": ""
  },
  "segment_optimization": {
    "new_target_segment": "",
    "reasoning": "",
    "expected_impact": ""
  }
}

OPTIMIZATION RULES:
- Analyze why winning variant performed better
- Identify specific improvements for losing variant
- Optimize send time based on engagement patterns
- Refine target segment if performance is low
- Keep CTA: https://superbfsi.com/xdeposit/explore/
- Make data-driven recommendations
- Focus on improving open rate and click rate
- Return valid JSON only, no explanations

Optimization Examples:
- Add urgency elements if open rate is low
- Include more specific benefits if click rate is low
- Change send time to Tuesday/Wednesday 10AM if engagement is low
- Narrow audience segment if conversion is poor
`

    try {
      const response = await callLLM(prompt)
      const parsed = parseJSON(response)
      
      if (!parsed) {
        throw new Error("Failed to parse optimization response")
      }
      
      return parsed
    } catch (error) {
      console.error("AI optimization failed, using fallback:", error)
      return this.getFallbackOptimizations(performanceData)
    }
  }

  getFallbackOptimizations(performanceData) {
    const winningVariant = performanceData.analysis.winning_variant
    const openRate = performanceData.performance_summary.overall_open_rate
    const clickRate = performanceData.performance_summary.overall_click_rate
    
    const optimizations = {
      subject_optimizations: {},
      content_optimizations: {},
      timing_optimization: {},
      segment_optimization: {}
    }

    // Subject line optimizations
    if (openRate < 20) {
      optimizations.subject_optimizations = {
        variant_a: {
          new_subject: "🔥 Last Chance: Exclusive Offer Inside!",
          reasoning: "Low open rate - adding urgency and emoji to increase curiosity",
          expected_lift: "15-25% improvement in open rate"
        },
        variant_b: {
          new_subject: "You Won't Believe This Returns Rate 📈",
          reasoning: "Low open rate - using curiosity gap and benefit focus",
          expected_lift: "20-30% improvement in open rate"
        }
      }
    }

    // Content optimizations
    if (clickRate < 3) {
      optimizations.content_optimizations = {
        variant_a: {
          improvements: ["Added scarcity element", "Stronger CTA placement"],
          new_body: `Limited time offer! Secure your higher returns today before this opportunity expires.

Act now to lock in your exclusive rate: https://superbfsi.com/xdeposit/explore/

This offer won't last long - don't miss out!`,
          reasoning: "Low click rate - adding urgency and clearer CTA"
        },
        variant_b: {
          improvements: ["Added social proof", "Benefit breakdown"],
          new_body: `Join thousands who've already switched to better returns.

See why customers choose us:
• Higher returns than competitors
• Secure, insured investments
• No hidden fees

Start today: https://superbfsi.com/xdeposit/explore/`,
          reasoning: "Low click rate - adding credibility and clear benefits"
        }
      }
    }

    // Timing optimization
    optimizations.timing_optimization = {
      new_send_time: "Wednesday 2:00 PM",
      reasoning: "Optimizing for mid-week afternoon engagement when email activity peaks",
      expected_impact: "10-15% improvement in open rates"
    }

    // Segment optimization
    if (openRate < 25) {
      optimizations.segment_optimization = {
        new_target_segment: "High-engagement customers only",
        reasoning: "Focusing on customers with higher engagement rates to improve overall performance",
        expected_impact: "20-30% improvement in conversion rates"
      }
    }

    return optimizations
  }

  async applyOptimizations(campaignData, optimizations, originalStrategy) {
    // Extract variant data from campaign content
    const variantA = campaignData.content?.variant_a || campaignData.variant_a || {}
    const variantB = campaignData.content?.variant_b || campaignData.variant_b || {}
    
    const optimizedCampaign = {
      campaign_id: campaignData.campaign_id || campaignData.id,
      optimization_iteration: (campaignData.optimization_iteration || 0) + 1,
      original_strategy: originalStrategy,
      applied_optimizations: optimizations,
      variant_a: {
        subject_line: optimizations.subject_optimizations.variant_a?.new_subject || variantA.subject_line,
        email_body: optimizations.content_optimizations.variant_a?.new_body || variantA.email_body,
        focus: variantA.focus || 'emotional',
        optimizations_applied: optimizations.content_optimizations.variant_a?.improvements || []
      },
      variant_b: {
        subject_line: optimizations.subject_optimizations.variant_b?.new_subject || variantB.subject_line,
        email_body: optimizations.content_optimizations.variant_b?.new_body || variantB.email_body,
        focus: variantB.focus || 'data-driven',
        optimizations_applied: optimizations.content_optimizations.variant_b?.improvements || []
      },
      send_time: optimizations.timing_optimization?.new_send_time || campaignData.send_time || campaignData.strategy?.best_send_time,
      target_segment: optimizations.segment_optimization?.new_target_segment || campaignData.target_segment || campaignData.strategy?.target_segment,
      product: campaignData.product || campaignData.brief_analysis?.product,
      optimization_reasoning: {
        subject_changes: optimizations.subject_optimizations,
        content_changes: optimizations.content_optimizations,
        timing_changes: optimizations.timing_optimization,
        segment_changes: optimizations.segment_optimization
      }
    }

    return optimizedCampaign
  }

  calculateExpectedImprovement(performanceData, optimizations) {
    const currentOpenRate = performanceData.performance_summary.overall_open_rate
    const currentClickRate = performanceData.performance_summary.overall_click_rate
    
    let expectedOpenLift = 0
    let expectedClickLift = 0

    // Calculate expected improvements from optimizations
    if (optimizations.subject_optimizations.variant_a) {
      expectedOpenLift = Math.max(expectedOpenLift, 20) // At least 20% improvement
    }
    
    if (optimizations.content_optimizations.variant_a) {
      expectedClickLift = Math.max(expectedClickLift, 15) // At least 15% improvement
    }

    if (optimizations.timing_optimization.new_send_time) {
      expectedOpenLift = Math.max(expectedOpenLift, 10) // Additional 10% from timing
    }

    return {
      current_metrics: {
        open_rate: currentOpenRate,
        click_rate: currentClickRate
      },
      expected_metrics: {
        open_rate: Math.round(currentOpenRate * (1 + expectedOpenLift / 100) * 100) / 100,
        click_rate: Math.round(currentClickRate * (1 + expectedClickLift / 100) * 100) / 100
      },
      improvement_potential: {
        open_rate_lift: `${expectedOpenLift}%`,
        click_rate_lift: `${expectedClickLift}%`,
        overall_confidence: this.calculateOptimizationConfidence(performanceData)
      }
    }
  }

  calculateOptimizationConfidence(performanceData) {
    const significance = performanceData.analysis.statistical_significance
    const confidence = performanceData.analysis.confidence_level
    
    if (significance === 'high' && confidence === 'high') return 'very_high'
    if (significance === 'medium' || confidence === 'medium') return 'high'
    if (significance === 'low' || confidence === 'low') return 'medium'
    return 'low'
  }

  async executeOptimizationLoop(campaignData, originalStrategy, maxIterations = 3) {
    console.log(`🔄 Starting optimization loop (max ${maxIterations} iterations)`)
    
    let currentCampaign = campaignData
    let performanceHistory = []
    
    for (let iteration = 1; iteration <= maxIterations; iteration++) {
      console.log(`\n--- Optimization Iteration ${iteration} ---`)
      
      // Wait for campaign results (simulate waiting period)
      if (iteration > 1) {
        console.log("⏳ Waiting for campaign results...")
        await this.waitForResults()
      }
      
      // Analyze current performance
      const performance = await analyticsAgent.analyzeCampaign(currentCampaign.campaign_id)
      performanceHistory.push({
        iteration: iteration - 1,
        performance: performance,
        campaign: currentCampaign
      })
      
      // Check if optimization is needed
      if (performance.analysis.winning_variant && performance.analysis.improvement_percentage < 5) {
        console.log("✅ Campaign performance is optimal - stopping optimization loop")
        break
      }
      
      // Generate optimizations
      const optimizationResult = await this.optimizeCampaign(
        currentCampaign,
        performance,
        originalStrategy
      )
      
      if (!optimizationResult.success) {
        console.error("❌ Optimization failed:", optimizationResult.error)
        break
      }
      
      // Execute optimized campaign
      console.log("🚀 Executing optimized campaign...")
      const executionResult = await executionAgent.executeCampaign(
        optimizationResult.optimized_campaign
      )
      
      if (!executionResult.success) {
        console.error("❌ Campaign execution failed:", executionResult.error)
        break
      }
      
      currentCampaign = {
        ...optimizationResult.optimized_campaign,
        campaign_id: executionResult.campaign_id
      }
      
      console.log(`✅ Iteration ${iteration} complete. New campaign ID: ${executionResult.campaign_id}`)
    }
    
    return {
      success: true,
      total_iterations: performanceHistory.length,
      performance_history: performanceHistory,
      final_campaign: currentCampaign,
      optimization_summary: this.generateOptimizationSummary(performanceHistory)
    }
  }

  async waitForResults() {
    // Simulate waiting for campaign results (24-48 hours in real scenario)
    return new Promise(resolve => setTimeout(resolve, 2000)) // 2 seconds for demo
  }

  generateOptimizationSummary(performanceHistory) {
    if (performanceHistory.length === 0) return null
    
    const firstPerformance = performanceHistory[0].performance.performance_summary
    const lastPerformance = performanceHistory[performanceHistory.length - 1].performance.performance_summary
    
    const openRateImprovement = ((lastPerformance.overall_open_rate - firstPerformance.overall_open_rate) / firstPerformance.overall_open_rate) * 100
    const clickRateImprovement = ((lastPerformance.overall_click_rate - firstPerformance.overall_click_rate) / firstPerformance.overall_click_rate) * 100
    
    return {
      iterations: performanceHistory.length,
      initial_performance: firstPerformance,
      final_performance: lastPerformance,
      improvements: {
        open_rate_improvement: Math.round(openRateImprovement * 100) / 100,
        click_rate_improvement: Math.round(clickRateImprovement * 100) / 100
      },
      optimization_effectiveness: openRateImprovement > 10 || clickRateImprovement > 15 ? 'high' : 'moderate'
    }
  }

  getOptimizationHistory(campaignId) {
    return this.optimizationHistory.get(campaignId) || null
  }
}

module.exports = new OptimizationAgent()
