const axios = require("axios")
const { v4: uuidv4 } = require("uuid")
const campaignService = require("../services/campaignService")

class ExecutionAgent {
  constructor() {
    this.baseURL = "https://campaignx.inxiteout.ai/api/v1"
    this.apiKey = process.env.CAMPAIGNX_API_KEY
  }

  async fetchCustomerCohort() {
    try {
      console.log("📊 Fetching real customer cohort from CampaignX API...")
      const result = await campaignService.getCustomers()
      
      if (!result) {
        throw new Error("No customer data received")
      }
      
      // Extract customer IDs from the response
      const customers = result.customers || result.data?.customers || []
      const customerIds = customers.map(c => c.customer_id).filter(id => id)
      
      console.log(`✅ Fetched ${customerIds.length} real customers from API`)
      
      return {
        success: true,
        data: result,
        customer_ids: customerIds
      }
    } catch (error) {
      console.error("Failed to fetch customer cohort:", error.message)
      throw new Error(`Failed to fetch customers: ${error.message}`)
    }
  }

  selectRelevantCustomers(cohortData) {
    // Dynamic customer selection based on campaign criteria
    if (!cohortData || !cohortData.customers) {
      console.log("⚠️ No customer data available, using minimal customer set")
      return Array.from({ length: 10 }, (_, i) => `customer_${i + 1}`)
    }

    // Select customers based on engagement, recency, and relevance
    const customers = cohortData.customers
      .filter(customer => {
        // Filter for active and engaged customers
        return (customer.status === 'active' || !customer.status) && 
               (customer.last_activity_days <= 30 || !customer.last_activity_days) &&
               (customer.email_engagement_rate >= 0.1 || !customer.email_engagement_rate)
      })
      .sort((a, b) => (b.email_engagement_rate || 0) - (a.email_engagement_rate || 0))
      .slice(0, 1000) // Limit to 1000 for A/B testing

    const selectedIds = customers.map(c => c.customer_id).filter(id => id)
    console.log(`🎯 Selected ${selectedIds.length} relevant customers from ${cohortData.customers.length} total`)
    
    return selectedIds.length > 0 ? selectedIds : Array.from({ length: 10 }, (_, i) => `customer_${i + 1}`)
  }

  async sendCampaign(campaignData, customerIds) {
    const campaignId = campaignData.campaign_id || uuidv4()
    
    try {
      console.log("📧 Sending campaign via CampaignX API...")
      
      // Split customers for A/B testing
      const midpoint = Math.floor(customerIds.length / 2)
      const variantACustomers = customerIds.slice(0, midpoint)
      const variantBCustomers = customerIds.slice(midpoint)

      const campaignPayload = {
        campaign_id: campaignId,
        variant_a: {
          subject: campaignData.variant_a.subject_line,
          body: campaignData.variant_a.email_body,
          customer_ids: variantACustomers
        },
        variant_b: {
          subject: campaignData.variant_b.subject_line,
          body: campaignData.variant_b.email_body,
          customer_ids: variantBCustomers
        },
        send_time: campaignData.send_time || new Date().toISOString(),
        metadata: {
          product: campaignData.product,
          target_segment: campaignData.target_segment,
          ab_test_enabled: true
        }
      }

      const result = await campaignService.sendCampaign(campaignPayload)
      
      console.log(`✅ Campaign sent successfully! ID: ${campaignId}`)
      console.log(`📊 Variant A: ${variantACustomers.length} customers`)
      console.log(`📊 Variant B: ${variantBCustomers.length} customers`)
      
      return {
        success: true,
        campaign_id: campaignId,
        data: result,
        variant_a_customers: variantACustomers.length,
        variant_b_customers: variantBCustomers.length,
        total_customers: customerIds.length
      }
    } catch (error) {
      console.error("Failed to send campaign:", error.message)
      throw new Error(`Failed to send campaign: ${error.message}`)
    }
  }

  getMockCampaignResponse(campaignId, customerCount) {
    const midpoint = Math.floor(customerCount / 2)
    return {
      campaign_id: campaignId,
      status: 'sent',
      sent_at: new Date().toISOString(),
      variant_a: {
        customers_sent: midpoint,
        status: 'sent'
      },
      variant_b: {
        customers_sent: customerCount - midpoint,
        status: 'sent'
      },
      total_sent: customerCount
    }
  }

  async executeCampaign(campaignData) {
    console.log("🚀 Starting campaign execution...")
    
    // Step 1: Fetch customer cohort
    console.log("📊 Fetching customer cohort...")
    const cohortResult = await this.fetchCustomerCohort()
    
    if (!cohortResult.success) {
      throw new Error(`Failed to fetch customers: ${cohortResult.error}`)
    }

    // Step 2: Select relevant customers
    console.log(`🎯 Selected ${cohortResult.customer_ids.length} relevant customers`)
    
    // Step 3: Send campaign
    console.log("📧 Sending campaign...")
    const sendResult = await this.sendCampaign(campaignData, cohortResult.customer_ids)
    
    if (!sendResult.success) {
      throw new Error(`Failed to send campaign: ${sendResult.error}`)
    }

    console.log(`✅ Campaign sent successfully! ID: ${sendResult.campaign_id}`)
    
    return {
      success: true,
      campaign_id: sendResult.campaign_id,
      execution_details: {
        customers_selected: cohortResult.customer_ids.length,
        customers_sent: sendResult.total_customers,
        variant_a_sent: sendResult.variant_a_customers,
        variant_b_sent: sendResult.variant_b_customers,
        sent_at: new Date().toISOString(),
        status: 'sent'
      }
    }
  }
}

module.exports = new ExecutionAgent()
