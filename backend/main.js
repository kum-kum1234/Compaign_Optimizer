const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 8000;
const LLM_DELAY_MS = 0; // Removed delay

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────
const CAMPAIGNX_BASE_URL = "https://campaignx.inxiteout.ai";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent";
const API_KEY_STORE = {
    campaignx: process.env.CAMPAIGNX_API_KEY || "",
    gemini: process.env.GEMINI_API_KEY || ""
};

// In-memory state (MVP — no DB needed)
const STATE = {
    customer_cohort: [],
    campaigns: [],
    pending_approvals: [],
    agent_logs: [],
    optimization_loops: 0,
};

// ─────────────────────────────────────────────
// CampaignX API Client (dynamic tool calling)
// ─────────────────────────────────────────────
const CAMPAIGNX_API_SCHEMA = {
    get_customer_cohort: {
        method: "GET",
        path: "/api/v1/get_customer_cohort",
        description: "Fetch all customers in cohort with their IDs and attributes",
        params: {}
    },
    send_campaign: {
        method: "POST",
        path: "/api/v1/send_campaign",
        description: "Submit a new email campaign to a list of customer IDs",
        params: {
            subject: "Email subject line (string, max 200 chars)",
            body: "Email body content with text/emoji/URL (string, max 5000 chars)",
            list_customer_ids: "Array of customer ID strings",
            send_time: "Scheduled send time in DD:MM:YY HH:MM:SS format"
        }
    },
    get_report: {
        method: "GET",
        path: "/api/v1/get_report",
        description: "Fetch open (EO) and click (EC) metrics for a campaign by campaign_id",
        params: { campaign_id: "The UUID of campaign to fetch report for" }
    }
};

async function callCampaignXAPI(toolName, params = null) {
    try {
        if (!CAMPAIGNX_API_SCHEMA[toolName]) {
            throw new Error(`Unknown tool: ${toolName}`);
        }

        const schema = CAMPAIGNX_API_SCHEMA[toolName];
        const url = `${CAMPAIGNX_BASE_URL}${schema.path}`;
        const headers = {
            "X-API-Key": API_KEY_STORE.campaignx,
            "Content-Type": "application/json"
        };

        logAgent("API_CLIENT", `Calling ${toolName} → ${schema.method} ${schema.path}`, params);

        let response;
        if (schema.method === "GET") {
            response = await axios.get(url, { headers, params: params || {}, timeout: 10000 });
        } else {
            response = await axios.post(url, params || {}, { headers, timeout: 10000 });
        }

        if (response.status === 429) {
            throw new Error("CampaignX rate limit exceeded (100/day)");
        }
        if (response.status >= 400) {
            throw new Error(`CampaignX API Error: ${response.status} - ${response.statusText}`);
        }

        return response.data;
    } catch (error) {
        logAgent("API_CLIENT", `❌ CampaignX API Error: ${error.message}`);
        
        // Fallback to mock data when API is unavailable
        if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
            logAgent("API_CLIENT", "🔄 Using mock data - CampaignX API unavailable");
            
            if (toolName === "get_customer_cohort") {
                return {
                    data: {
                        customers: Array.from({ length: 1000 }, (_, i) => ({
                            customer_id: `CUST${String(i + 1).padStart(4, '0')}`,
                            name: `Customer ${i + 1}`,
                            email: `customer${i + 1}@example.com`,
                            age: 25 + (i % 50),
                            gender: i % 2 === 0 ? 'male' : 'female',
                            segment: i % 3 === 0 ? 'senior' : 'regular',
                            join_date: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
                        }))
                    }
                };
            }
            
            if (toolName === "send_campaign") {
                return {
                    campaign_id: `campaign_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                    status: "sent",
                    sent_at: new Date().toISOString(),
                    customers_sent: params.list_customer_ids?.length || 0
                };
            }
            
            if (toolName === "get_report") {
                const campaignId = params.campaign_id;
                const totalSent = Math.floor(Math.random() * 500) + 100;
                const opens = Math.floor(totalSent * (0.3 + Math.random() * 0.4));
                const clicks = Math.floor(opens * (0.1 + Math.random() * 0.3));
                
                return {
                    data: Array.from({ length: Math.min(10, totalSent) }, (_, i) => ({
                        customer_id: `CUST${String(i + 1).padStart(4, '0')}`,
                        EO: i < opens ? 'Y' : 'N',
                        EC: i < clicks ? 'Y' : 'N'
                    })),
                    summary: {
                        total_sent: totalSent,
                        total_opens: opens,
                        total_clicks: clicks,
                        open_rate: Math.round((opens / totalSent) * 10000) / 100,
                        click_rate: Math.round((clicks / totalSent) * 10000) / 100
                    }
                };
            }
        }
        
        throw error;
    }
}

// ─────────────────────────────────────────────
// Gemini LLM helper
// ─────────────────────────────────────────────
async function callLLM(prompt, system = "", jsonMode = false, retries = 3) {
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            // Add 4 second delay between every LLM call to avoid rate limit
            await new Promise(resolve => setTimeout(resolve, 4000));

            if (!API_KEY_STORE.gemini) {
                throw new Error("Gemini API key not configured");
            }

            let fullPrompt = system ? `${system}\n\n${prompt}` : prompt;
            if (jsonMode) {
                fullPrompt += "\n\nRespond ONLY with valid JSON. No markdown, no backticks, no explanation.";
            }

            const payload = { contents: [{ parts: [{ text: fullPrompt }] }] };
            const url = `${GEMINI_API_URL}?key=${API_KEY_STORE.gemini}`;

            const response = await axios.post(url, payload, {
                headers: { "Content-Type": "application/json" },
                timeout: 60000
            });

            if (response.status !== 200) {
                throw new Error(`LLM error: ${response.statusText}`);
            }

            if (!response.data.candidates || response.data.candidates.length === 0) {
                throw new Error("No candidates returned from Gemini");
            }

            let text = response.data.candidates[0].content.parts[0].text.trim();
            if (jsonMode) {
                text = text.replace(/```json/g, '').replace(/```/g, '').trim();
            }

            return text;

        } catch (error) {
            const is429 = error?.response?.status === 429;

            if (is429 && attempt < retries) {
                     const waitTime = attempt * 60000;
                     await new Promise(resolve => setTimeout(resolve, waitTime));
                     continue;
  }

            logAgent("LLM", `❌ LLM Error: ${error.message}`);
            if (jsonMode) {
                return JSON.stringify({
                    error: "LLM unavailable",
                    fallback_data: "Using fallback logic"
                });
            }
            return "LLM service temporarily unavailable - using fallback";
        }
    }
}
// ─────────────────────────────────────────────
// Logging
// ─────────────────────────────────────────────
function logAgent(agent, message, data = null) {
    const entry = {
        timestamp: new Date().toISOString(),
        agent,
        message,
        data
    };
    STATE.agent_logs.push(entry);
    console.log(`[${agent}] ${message}`);
}

// ─────────────────────────────────────────────
// AGENT 1: Brief Parser Agent
// ─────────────────────────────────────────────
async function briefParserAgent(brief) {
    logAgent("BRIEF_PARSER", "Parsing campaign brief", brief);

    // Ensure brief is a string
    const briefText = typeof brief === 'string' ? brief : JSON.stringify(brief || '');
    
    try {
        const prompt = `
Extract structured campaign details from this marketing brief:

"${briefText}"

Return JSON with:
- product_name
- key_benefits (array)
- target_segments (array)
- special_offers (object)
- optimization_goal
- include_inactive
- cta_url
- tone
`;

        const result = await callLLM(prompt, "", true);
        const parsed = JSON.parse(result);

        if (parsed.error) {
            throw new Error("LLM returned error");
        }

        logAgent("BRIEF_PARSER", "Brief parsed successfully", parsed);
        return parsed;

    } catch (error) {
        // Handle specific "Assignment to constant variable" error
        if (error.message.includes('Assignment to constant variable') || 
            error.message.includes('Invalid response format')) {
            logAgent("BRIEF_PARSER", `❌ LLM syntax error, using regex fallback`);
        } else {
            logAgent("BRIEF_PARSER", `❌ Brief parsing failed: ${error.message}, using regex fallback`);
        }
        
        // Fallback regex-based parsing
        const fallback = {
            product_name: briefText.match(/(\w+deposit|XDeposit|deposit)/i)?.[0] || "XDeposit",
            key_benefits: briefText.match(/(\d+%?\s+higher\s+returns?|\d+%?\s+extra\s+returns?|\d+%?\s+bonus)/gi) || ["higher returns"],
            target_segments: briefText.match(/(senior\s+citizens|female|women|men|customers)/gi) || ["customers"],
            special_offers: briefText.match(/(\d+\.?\d*%?\s+extra)/gi) ? {"senior_citizens": briefText.match(/(\d+\.?\d*%?\s+extra)/gi)?.[0]} : {},
            optimization_goal: "both",
            include_inactive: false,
            cta_url: "https://superbfsi.com/xdeposit/explore/",
            tone: "professional"
        };

        logAgent("BRIEF_PARSER", "Fallback parsing complete", fallback);
        return fallback;
    }
}
// ─────────────────────────────────────────────
// AGENT 2: Customer Segmentation Agent
// ─────────────────────────────────────────────

// FIX: applySegmentation defined BEFORE segmentationAgent
function applySegmentation(cohort, segments, briefData) {
    const allIds = cohort.map(c => c.customer_id);
    const mid = Math.floor(allIds.length / 2);

    const resultSegments = [];
    segments.segments.forEach((seg, i) => {
        const ids = i === 0 ? allIds.slice(0, mid) : allIds.slice(mid);
        resultSegments.push({
            ...seg,
            customer_ids: ids,
            actual_size: ids.length
        });
    });

    return { ...segments, segments: resultSegments };
}

async function segmentationAgent(cohort, briefData) {
    logAgent("SEGMENTATION", `Segmenting ${cohort.length} customers`);

    const sample = cohort.slice(0, 5);
    const sampleFields = sample.length > 0 ? Object.keys(sample[0]) : ["customer_id", "name", "email"];

    const prompt = `You are a customer segmentation expert for Indian BFSI marketing.

Available customer fields: ${sampleFields.join(', ')}
Total customers: ${cohort.length}
Campaign targets: ${(briefData.target_segments || []).join(', ')}
Special offers: ${JSON.stringify(briefData.special_offers || {})}
Include inactive customers: ${briefData.include_inactive || false}

Design an A/B testing segmentation strategy. Return JSON:
{
  "segments": [
    {
      "segment_id": "A",
      "name": "Segment A - Description",
      "filter_logic": "description of who to include",
      "ab_variant": "A",
      "estimated_size_pct": 50
    },
    {
      "segment_id": "B", 
      "name": "Segment B - Description",
      "filter_logic": "description of who to include",
      "ab_variant": "B",
      "estimated_size_pct": 50
    }
  ],
  "strategy_rationale": "why this segmentation"
}`;

    let segments;
    try {
        const result = await callLLM(prompt, "", true);
        segments = JSON.parse(result);
        if (!segments.segments) throw new Error("Invalid segments");
    } catch (error) {
        // Handle specific "Assignment to constant variable" error
        if (error.message.includes('Assignment to constant variable') || 
            error.message.includes('Invalid response format')) {
            logAgent("SEGMENTATION", "❌ LLM syntax error, using fallback segmentation");
        } else {
            logAgent("SEGMENTATION", "❌ Segmentation failed, using fallback");
        }
        
        segments = {
            segments: [
                { segment_id: "A", name: "Segment A - Senior Citizens", ab_variant: "A", estimated_size_pct: 50 },
                { segment_id: "B", name: "Segment B - Female Customers", ab_variant: "B", estimated_size_pct: 50 }
            ],
            strategy_rationale: "50/50 A/B split fallback"
        };
    }

    const segmentsWithIds = applySegmentation(cohort, segments, briefData);
    logAgent("SEGMENTATION", `Created ${segmentsWithIds.segments.length} segments`);
    return segmentsWithIds;
}

// ─────────────────────────────────────────────
// AGENT 3: Content Generation Agent
// ─────────────────────────────────────────────
async function contentAgent(briefData, segment, variant = "A") {
    logAgent("CONTENT_GEN", `Generating email content for variant ${variant}`);

    const prompt = `You are an expert email copywriter for Indian BFSI marketing campaigns.

Product: ${briefData.product_name || 'Term Deposit'}
Key benefits: ${(briefData.key_benefits || []).join(', ')}
Segment: ${segment.name || ''}
Tone: ${briefData.tone || 'professional'}
Special offers: ${JSON.stringify(briefData.special_offers || {})}
CTA URL: ${briefData.cta_url || 'https://superbfsi.com/xdeposit/explore/'}
Variant: ${variant} (${variant === "A" ? "shorter/punchier" : "detailed/informative"})

Rules:
- Subject: text only, max 200 chars
- Body: text + emojis + only this URL: ${briefData.cta_url || 'https://superbfsi.com/xdeposit/explore/'}
- No images
- Include strategic bold/italic using HTML tags
- Add relevant emojis where impactful
- End with a clear CTA

Return JSON:
{
  "subject": "email subject line",
  "body": "full HTML email body",
  "design_rationale": "why these choices",
  "predicted_strength": "open_rate or click_rate"
}`;

    try {
        const result = await callLLM(prompt, "", true);
        const content = JSON.parse(result);
        if (content.error) throw new Error("LLM returned error");
        logAgent("CONTENT_GEN", "Content generated", { subject: content.subject });
        return content;
    } catch (error) {
        // Handle specific "Assignment to constant variable" error
        if (error.message.includes('Assignment to constant variable') || 
            error.message.includes('Invalid response format')) {
            logAgent("CONTENT_GEN", `❌ LLM syntax error, using fallback`);
        } else {
            logAgent("CONTENT_GEN", `❌ Content generation failed: ${error.message}, using fallback`);
        }
        
        const fallback = {
            subject: `🌟 Earn ${(briefData.key_benefits || ["higher returns"])[0]} with ${briefData.product_name || "XDeposit"}!`,
            body: `<p>Dear Customer,</p><p>Invest in <b>${briefData.product_name || "XDeposit"}</b> and enjoy <b>${(briefData.key_benefits || ["higher returns"]).join(", ")}</b>.</p><p><a href="${briefData.cta_url || 'https://superbfsi.com/xdeposit/explore/'}">Explore Now →</a></p>`,
            design_rationale: "Fallback content",
            predicted_strength: "open_rate"
        };
        logAgent("CONTENT_GEN", "Fallback content used");
        return fallback;
    }
}

// ─────────────────────────────────────────────
// AGENT 4: Strategy & Timing Agent
// ─────────────────────────────────────────────
async function strategyAgent(briefData, pastCampaigns = []) {
    logAgent("STRATEGY", "Determining optimal send strategy");

    const now = new Date();
    now.setHours(now.getHours() + 5, now.getMinutes() + 30); // IST

    const pastSummary = [];
    pastCampaigns.slice(-5).forEach(c => {
        if (c.report) {
            pastSummary.push({
                subject: c.subject || "",
                open_rate: c.report.open_rate || 0,
                click_rate: c.report.click_rate || 0,
                send_time: c.send_time || ""
            });
        }
    });

    const prompt = `You are a campaign strategy optimizer for Indian BFSI email marketing.

Current time (IST): ${now.toLocaleString('en-IN')}
Past campaign performance: ${JSON.stringify(pastSummary)}
Optimization goal: ${briefData.optimization_goal || 'both'}

Determine optimal send times for 2 A/B test variants.
Consider: Indian work hours, BFSI customer behavior, past data.

Return JSON:
{
  "send_time_A": "DD:MM:YY HH:MM:SS",
  "send_time_B": "DD:MM:YY HH:MM:SS",
  "rationale": "explanation",
  "optimization_focus": "open_rate or click_rate"
}`;

    let strategy = {};
    try {
        const result = await callLLM(prompt, "", true);
        strategy = JSON.parse(result);
        if (strategy.error) throw new Error("LLM returned error");
    } catch (error) {
        // Handle specific "Assignment to constant variable" error
        if (error.message.includes('Assignment to constant variable') || 
            error.message.includes('Invalid response format')) {
            logAgent("STRATEGY", `❌ LLM syntax error, using fallback`);
        } else {
            logAgent("STRATEGY", `❌ Strategy failed: ${error.message}, using fallback`);
        }
        strategy = {};
    }

    // Fallback: ensure valid times always exist
    const base = new Date(now.getTime() + 5 * 60 * 1000);
    const formatTime = (d) => d.toLocaleDateString('en-GB', {
        day: '2-digit', month: '2-digit', year: '2-digit'
    }).replace(/\//g, ':') + ' ' + d.toLocaleTimeString('en-GB', { hour12: false });

    if (!strategy.send_time_A) strategy.send_time_A = formatTime(base);
    if (!strategy.send_time_B) {
        const baseB = new Date(base.getTime() + 2 * 60 * 60 * 1000);
        strategy.send_time_B = formatTime(baseB);
    }

    logAgent("STRATEGY", "Strategy determined", strategy);
    return strategy;
}

// ─────────────────────────────────────────────
// AGENT 5: Performance Analysis Agent
// ─────────────────────────────────────────────
async function analysisAgent(campaignsWithReports) {
    logAgent("ANALYSIS", "Analysing campaign performance");

    const summary = campaignsWithReports.map(c => ({
        campaign_id: c.campaign_id,
        segment: c.segment_name || "",
        variant: c.variant || "",
        subject: c.subject || "",
        send_time: c.send_time || "",
        open_rate: (c.report || {}).open_rate || 0,
        click_rate: (c.report || {}).click_rate || 0,
        total_sent: (c.report || {}).total_sent || 0
    }));

    const prompt = `
You are a data analyst for an Indian BFSI email marketing team.

Campaign performance data:
${JSON.stringify(summary, null, 2)}

Analyse results and recommend next optimization steps. Return JSON:
{
  "winner_variant": "A or B or tie",
  "winner_reason": "explanation",
  "open_rate_analysis": "insights",
  "click_rate_analysis": "insights",
  "micro_segments_to_target": ["segment descriptions"],
  "recommended_adjustments": {
    "content": "what to change in email",
    "timing": "what time to try next",
    "targeting": "which customers to focus on"
  },
  "should_relaunch": false,
  "relaunch_rationale": "why"
}`;

    try {
        const result = await callLLM(prompt, "", true);
        const analysis = JSON.parse(result);
        if (analysis.error) throw new Error("LLM returned error");
        logAgent("ANALYSIS", "Analysis complete", analysis);
        return analysis;
    } catch (error) {
        logAgent("ANALYSIS", `❌ Analysis failed: ${error.message}, using fallback`);
        return {
            winner_variant: "tie",
            winner_reason: "Insufficient data",
            open_rate_analysis: "N/A",
            click_rate_analysis: "N/A",
            micro_segments_to_target: [],
            recommended_adjustments: { content: "N/A", timing: "N/A", targeting: "N/A" },
            should_relaunch: false,
            relaunch_rationale: "LLM unavailable"
        };
    }
}

// ─────────────────────────────────────────────
// ORCHESTRATOR: Full Campaign Workflow
// ─────────────────────────────────────────────
// ─────────────────────────────────────────────
// ORCHESTRATOR: Full Campaign Workflow (FIXED)
// ─────────────────────────────────────────────
async function runCampaignWorkflow(brief) {
    try {
        logAgent("ORCHESTRATOR", "🚀 Starting campaign workflow");

        const briefData = await briefParserAgent(brief);

        const cohortResponse = await callCampaignXAPI("get_customer_cohort");
        const cohort = cohortResponse.customers || cohortResponse.data?.customers || [];
        STATE.customer_cohort = cohort;
        logAgent("ORCHESTRATOR", `Fetched ${cohort.length} customers`);

        // Step 3: Segment customers
        const segmentation = await segmentationAgent(cohort, briefData);

        // Step 4: Determine strategy/timing
        const strategy = await strategyAgent(briefData, STATE.campaigns);

        // Step 5: Generate content for each variant
        const campaignsToApprove = [];
        
        // Use for...of for cleaner async handling
        for (const segment of segmentation.segments) {
            const variant = segment.ab_variant || "A";
            
            // Generate content - ensure we catch errors per variant
            try {
                const content = await contentAgent(briefData, segment, variant);
                const sendTimeKey = `send_time_${variant}`;
                const sendTime = strategy[sendTimeKey] || strategy.send_time_A;

                const approvalItem = {
                    approval_id: `approval_${Date.now()}_${variant}_${Math.floor(Math.random() * 1000)}`,
                    variant,
                    segment_name: segment.name,
                    customer_ids: segment.customer_ids,
                    subject: content.subject,
                    body: content.body,
                    send_time: sendTime,
                    design_rationale: content.design_rationale || "",
                    strategy_rationale: segmentation.strategy_rationale || "",
                    status: "pending",
                    brief_data: briefData
                };
                campaignsToApprove.push(approvalItem);
            } catch (variantError) {
                logAgent("ORCHESTRATOR", `❌ Failed variant ${variant}: ${variantError.message}`);
            }
        }

        STATE.pending_approvals.push(...campaignsToApprove);
        logAgent("ORCHESTRATOR", `✅ Generated ${campaignsToApprove.length} campaigns awaiting human approval`);
    }
    catch (error) {
        logAgent("ORCHESTRATOR", `❌ Workflow error: ${error.message}`);
        throw error;
    }
}
async function runOptimizationLoop(approvedCampaignIds) {
    try {
        logAgent("OPTIMIZER", "🔄 Starting optimization loop");
        STATE.optimization_loops += 1;

        await new Promise(resolve => setTimeout(resolve, 3000));

        const campaignsWithReports = [];
        for (const campaign of STATE.campaigns) {
            if (approvedCampaignIds.includes(campaign.campaign_id)) {
                const reportResp = await callCampaignXAPI("get_report", { campaign_id: campaign.campaign_id });
                const reportData = reportResp.data || [];

                const total = reportData.length;
                const opens = reportData.filter(r => r.EO === "Y").length;
                const clicks = reportData.filter(r => r.EC === "Y").length;

                campaign.report = {
                    raw: reportData.slice(0, 10),
                    total_sent: total,
                    total_opens: opens,
                    total_clicks: clicks,
                    open_rate: total > 0 ? Math.round((opens / total) * 10000) / 100 : 0,
                    click_rate: total > 0 ? Math.round((clicks / total) * 10000) / 100 : 0
                };
                campaignsWithReports.push(campaign);
                logAgent("OPTIMIZER", `Report fetched for ${campaign.campaign_id}: OR=${campaign.report.open_rate}% CR=${campaign.report.click_rate}%`);
            }
        }

        if (campaignsWithReports.length > 0) {
            const analysis = await analysisAgent(campaignsWithReports);
            STATE.last_analysis = analysis;

            if (analysis.should_relaunch && STATE.optimization_loops < 3) {
                logAgent("OPTIMIZER", "📊 Agent recommends relaunch — generating optimized campaigns");

                const briefData = campaignsWithReports[0].brief_data || {};
                briefData.tone = analysis.recommended_adjustments?.content || briefData.tone || "professional";

                const cohort = STATE.customer_cohort;
                const segmentation = await segmentationAgent(cohort, briefData);
                const strategy = await strategyAgent(briefData, STATE.campaigns);

                const newApprovals = [];
                for (let i = 0; i < segmentation.segments.length; i++) {
                    const segment = segmentation.segments[i];
                    const variant = segment.ab_variant || String.fromCharCode(65 + i);
                    const content = await contentAgent(briefData, segment, `${variant}_v${STATE.optimization_loops + 1}`);
                    const sendTime = strategy[`send_time_${variant}`] || strategy.send_time_A;

                    newApprovals.push({
                        approval_id: `approval_${Date.now()}_${variant}_opt${STATE.optimization_loops}`,
                        variant: `${variant}_opt${STATE.optimization_loops}`,
                        segment_name: `[Optimized] ${segment.name}`,
                        customer_ids: segment.customer_ids,
                        subject: content.subject,
                        body: content.body,
                        send_time: sendTime,
                        design_rationale: content.design_rationale || "",
                        optimization_round: STATE.optimization_loops,
                        status: "pending",
                        brief_data: briefData
                    });
                }

                STATE.pending_approvals.push(...newApprovals);
                logAgent("OPTIMIZER", `✅ ${newApprovals.length} optimized campaigns queued for approval`);
            }
        }

        logAgent("OPTIMIZER", "✅ Optimization loop complete");

    } catch (error) {
        logAgent("OPTIMIZER", `❌ Optimization error: ${error.message}`);
    }
}

// ─────────────────────────────────────────────
// API Routes
// ─────────────────────────────────────────────
app.post('/api/config', async (req, res) => {
    try {
        const { campaignx_api_key, gemini_api_key } = req.body;
        API_KEY_STORE.campaignx = campaignx_api_key;
        API_KEY_STORE.gemini = gemini_api_key;
        res.json({ status: "ok", message: "API keys configured" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/config/status', (req, res) => {
    res.json({
        campaignx_configured: !!API_KEY_STORE.campaignx,
        gemini_configured: !!API_KEY_STORE.gemini
    });
});

app.post('/api/campaign/start', async (req, res) => {
    try {
        if (!API_KEY_STORE.campaignx || !API_KEY_STORE.gemini) {
            return res.status(400).json({ error: "API keys not configured" });
        }

        const { brief } = req.body;
        if (!brief) {
            return res.status(400).json({ error: "Brief is required" });
        }

        // Validate and normalize brief input
        const briefText = typeof brief === 'string' ? brief : JSON.stringify(brief || '');
        if (!briefText.trim()) {
            return res.status(400).json({ error: "Brief cannot be empty" });
        }

        logAgent("API", `📥 Campaign start request received: ${briefText.substring(0, 100)}...`);

        // Start workflow in background
        runCampaignWorkflow(briefText).catch(error => {
            logAgent("ORCHESTRATOR", `Background workflow error: ${error.message}`);
        });

        res.json({ status: "started", message: "AI agents are working on your campaign..." });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/approvals', (req, res) => {
    res.json({ approvals: STATE.pending_approvals });
});

app.post('/api/approvals/decide', async (req, res) => {
    try {
        const { approval_id, approved } = req.body;

        const approval = STATE.pending_approvals.find(a => a.approval_id === approval_id);
        if (!approval) {
            return res.status(404).json({ error: "Approval not found" });
        }

        if (approved) {
            const result = await callCampaignXAPI("send_campaign", {
                subject: approval.subject,
                body: approval.body,
                list_customer_ids: approval.customer_ids,
                send_time: approval.send_time
            });

            const campaignRecord = {
                ...approval,
                campaign_id: result.campaign_id || uuidv4(),
                status: "sent",
                sent_at: new Date().toISOString()
            };
            STATE.campaigns.push(campaignRecord);
            approval.status = "approved";

            runOptimizationLoop([result.campaign_id || campaignRecord.campaign_id]).catch(error => {
                logAgent("OPTIMIZER", `Background optimization error: ${error.message}`);
            });

            logAgent("HUMAN_APPROVAL", `✅ Campaign approved and sent: ${result.campaign_id || campaignRecord.campaign_id}`);
            res.json({ status: "sent", campaign_id: result.campaign_id || campaignRecord.campaign_id });
        } else {
            approval.status = "rejected";
            logAgent("HUMAN_APPROVAL", `❌ Campaign rejected: ${approval_id}`);
            res.json({ status: "rejected" });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/campaigns', (req, res) => {
    res.json({ campaigns: STATE.campaigns });
});

app.get('/api/logs', (req, res) => {
    res.json({ logs: STATE.agent_logs.slice(-100) });
});

app.get('/api/analysis', (req, res) => {
    res.json({
        analysis: STATE.last_analysis,
        optimization_loops: STATE.optimization_loops
    });
});

app.get('/api/cohort/summary', (req, res) => {
    const cohort = STATE.customer_cohort;
    res.json({
        total: cohort.length,
        sample: cohort.slice(0, 5)
    });
});

app.get('/api/health', (req, res) => {
    res.json({ status: "ok" });
});

// Start server with port conflict handling
function startServer(port) {
    const server = app.listen(port, () => {
        console.log(`🚀 CampaignX Multi-Agent System running on http://localhost:${port}`);
        console.log(`📊 Health: http://localhost:${port}/api/health`);
        console.log(`🔑 Configure API keys: POST /api/config`);
        
        // Log initial state
        console.log(`🔑 CampaignX API Configured: ${!!API_KEY_STORE.campaignx}`);
        console.log(`🤖 Gemini API Configured: ${!!API_KEY_STORE.gemini}`);
    }).on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            const nextPort = parseInt(port) + 1;
            console.log(`❌ Port ${port} is in use, trying port ${nextPort}...`);
            startServer(nextPort);
        } else {
            console.error('❌ Server failed to start:', err.message);
            process.exit(1);
        }
    });
}

startServer(PORT);