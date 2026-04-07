const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const dns = require('dns').promises;
require("dotenv").config();
const { sendEmail } = require('./services/emailService');
const realCustomers = require('./data/customers.json');

const app = express();
const PORT = process.env.PORT || 8000;
const APP_BASE_URL = process.env.APP_BASE_URL || `http://localhost:${PORT}`;
const LLM_DELAY_MS = 0; // Removed delay

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────
const CAMPAIGNX_BASE_URL = process.env.CAMPAIGNX_BASE_URL || "https://campaignx.inxiteout.ai";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent";
const API_KEY_STORE = {
    campaignx: process.env.CAMPAIGNX_API_KEY || "",
    gemini: process.env.GEMINI_API_KEY || ""
};
let CAMPAIGNX_USE_MOCK = false;

async function checkCampaignXAvailability() {
    try {
        const host = new URL(CAMPAIGNX_BASE_URL).hostname;
        await dns.lookup(host);
        return false;
    } catch (error) {
        // Silently detect unavailability - mock mode will be used
        return true;
    }
}


// In-memory state (MVP — no DB needed)
const EMAIL_RESULTS_FILE = path.join(__dirname, 'data', 'results.json');
const CAMPAIGN_RESULTS_FILE = path.join(__dirname, 'data', 'campaign_results.json');
const DEFAULT_EMAIL_RESULTS = { sent: 0, opens: 0, clicks: 0 };

const STATE = {
    customer_cohort: [],
    campaigns: [],
    pending_approvals: [],
    agent_logs: [],
    optimization_loops: 0,
    clicks: {}, // Track clicks: { campaign_id: count }
};

function loadEmailResults() {
    try {
        if (!fs.existsSync(EMAIL_RESULTS_FILE)) {
            fs.writeFileSync(EMAIL_RESULTS_FILE, JSON.stringify(DEFAULT_EMAIL_RESULTS, null, 2));
            return { ...DEFAULT_EMAIL_RESULTS };
        }
        const raw = fs.readFileSync(EMAIL_RESULTS_FILE, 'utf8');
        return JSON.parse(raw);
    } catch (error) {
        console.error('Failed to load email results:', error.message);
        return { ...DEFAULT_EMAIL_RESULTS };
    }
}

function saveEmailResults(results) {
    try {
        fs.writeFileSync(EMAIL_RESULTS_FILE, JSON.stringify(results, null, 2));
        return results;
    } catch (error) {
        console.error('Failed to save email results:', error.message);
        return results;
    }
}

function incrementEmailResults(field) {
    const results = loadEmailResults();
    if (typeof results[field] === 'number') {
        results[field] += 1;
    }
    return saveEmailResults(results);
}

function getEmailMetrics() {
    const results = loadEmailResults();
    const sent = results.sent || 0;
    const opens = results.opens || 0;
    const clicks = results.clicks || 0;
    return {
        sent,
        opens,
        clicks,
        open_rate: sent > 0 ? Math.round((opens / sent) * 10000) / 100 : 0,
        click_rate: sent > 0 ? Math.round((clicks / sent) * 10000) / 100 : 0
    };
}

function loadCampaignResults() {
    try {
        if (!fs.existsSync(CAMPAIGN_RESULTS_FILE)) {
            fs.writeFileSync(CAMPAIGN_RESULTS_FILE, JSON.stringify([], null, 2));
            return [];
        }
        const raw = fs.readFileSync(CAMPAIGN_RESULTS_FILE, 'utf8');
        return JSON.parse(raw);
    } catch (error) {
        console.error('Failed to load campaign results:', error.message);
        return [];
    }
}

function appendCampaignResult(result) {
    try {
        const results = loadCampaignResults();
        results.push(result);
        fs.writeFileSync(CAMPAIGN_RESULTS_FILE, JSON.stringify(results, null, 2));
        logAgent("STRATEGY", `📈 Appended campaign result for ${result.subject_type} / ${result.segment}`);
    } catch (error) {
        logAgent("STRATEGY", `❌ Failed to persist campaign result: ${error.message}`);
    }
}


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

function getCampaignXMockResponse(toolName, params = null) {
    if (toolName === "get_customer_cohort") {
        return {
            data: {
                customers: realCustomers.map(c => ({
                    customer_id: `CUST${String(c.id).padStart(4, '0')}`,
                    name: c.name,
                    email: c.email,
                    age: c.age,
                    segment: c.segment,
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
            customers_sent: params?.list_customer_ids?.length || 0
        };
    }

    if (toolName === "get_report") {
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

    return { data: {} };
}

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

        if (CAMPAIGNX_USE_MOCK) {
            return getCampaignXMockResponse(toolName, params);
        }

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
        
        // Fallback to mock data when API is unavailable or DNS resolution fails
        const isNetworkFailure = [
            'ENOTFOUND',
            'ECONNREFUSED',
            'EAI_AGAIN',
            'ENETUNREACH',
            'ETIMEDOUT',
            'ECONNABORTED'
        ].includes(error.code) || error.message?.includes('getaddrinfo ENOTFOUND');

        if (isNetworkFailure) {
            CAMPAIGNX_USE_MOCK = true;
            return getCampaignXMockResponse(toolName, params);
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
    const shuffledIds = allIds.sort(() => 0.5 - Math.random());
    const mid = Math.floor(shuffledIds.length / 2);

    const resultSegments = [];
    segments.segments.forEach((seg, i) => {
        const ids = i === 0 ? shuffledIds.slice(0, mid) : shuffledIds.slice(mid);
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
    const subjectStyle = String(variant || "A").startsWith("A") ? "short" : "long";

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
- Body: text + emojis + personalization placeholders {{CUSTOMER_NAME}}, {{CUSTOMER_EMAIL}}, {{CUSTOMER_ID}}
- Only use URL: /api/track/click?cid={{CAMPAIGN_ID}}&uid={{CUSTOMER_ID}}&email={{CUSTOMER_EMAIL}}&target={{CTA_URL}} for CTA
- No images except the required tracking pixel
- Include strategic bold/italic using HTML tags
- Add relevant emojis where impactful
- End with a clear CTA
- For senior citizens: emphasize 0.25% extra returns

Return JSON:
{
  "subject": "email subject line",
  "body": "full HTML email body with {{PLACEHOLDERS}}",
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
        
        const fallbackSubject = subjectStyle === "short"
            ? `🌟 Earn ${(briefData.key_benefits || ["higher returns"])[0]} with ${briefData.product_name || "XDeposit"}!`
            : `Secure higher returns with ${briefData.product_name || "XDeposit"} in 2026 - ideal for senior depositors.`;

        const fallback = {
            subject: fallbackSubject,
            body: `<p>Dear {{CUSTOMER_NAME}},</p><p>Invest in <b>${briefData.product_name || "XDeposit"}</b> and enjoy <b>${(briefData.key_benefits || ["higher returns"]).join(", ")}</b>. Especially beneficial for senior citizens with 0.25% extra returns.</p><p><a href="https://localhost:8000/api/track/click?cid={{CAMPAIGN_ID}}&uid={{CUSTOMER_ID}}&email={{CUSTOMER_EMAIL}}&target=${encodeURIComponent(briefData.cta_url || 'https://superbfsi.com/xdeposit/explore/')}" target="_blank">Explore Now →</a></p>`,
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

    const campaignResults = loadCampaignResults();
    if (campaignResults.length > 0) {
        const bestSubject = campaignResults.reduce((best, curr) => {
            return curr.open_rate > best.open_rate ? curr : best;
        }, campaignResults[0]);

        strategy.best_subject_type = bestSubject.subject_type;
        strategy.strategy_note = `Use ${bestSubject.subject_type} subject line based on past performance for ${bestSubject.segment}`;
        strategy.rationale = strategy.rationale || strategy.strategy_note;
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
                    subject_type: String(variant || "A").startsWith("A") ? "short" : "long",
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

                if (campaign.report.total_sent > 0) {
                    appendCampaignResult({
                        subject_type: campaign.subject_type || (String(campaign.variant || "A").startsWith("A") ? "short" : "long"),
                        segment: campaign.segment_name || "unknown",
                        open_rate: campaign.report.open_rate,
                        click_rate: campaign.report.click_rate
                    });
                }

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
                        subject_type: String(variant || "A").startsWith("A") ? "short" : "long",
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

// Helper function to personalize email body
function personalizeEmailBody(template, customer, campaignId) {
    return template
        .replace(/{{CUSTOMER_NAME}}/g, customer.name || customer.email || '')
        .replace(/{{CUSTOMER_EMAIL}}/g, customer.email || '')
        .replace(/{{CUSTOMER_ID}}/g, customer.customer_id || customer.id || '')
        .replace(/{{CAMPAIGN_ID}}/g, campaignId);
}

function addEmailTracking(template, customer, campaignId) {
    const personalized = personalizeEmailBody(template, customer, campaignId);
    const trackerUrl = `${APP_BASE_URL}/api/track/open?cid=${encodeURIComponent(campaignId)}&uid=${encodeURIComponent(customer.customer_id || customer.id || '')}&email=${encodeURIComponent(customer.email || '')}`;
    const pixel = `<img src="${trackerUrl}" width="1" height="1" style="display:none;" alt=""/>`;
    return personalized.includes('/api/track/open') ? personalized : `${personalized}${pixel}`;
}

app.post('/api/approvals/decide', async (req, res) => {
    try {
        const { approval_id, approved } = req.body;

        const approval = STATE.pending_approvals.find(a => a.approval_id === approval_id);
        if (!approval) {
            return res.status(404).json({ error: "Approval not found" });
        }

        if (approved) {
            const campaignId = uuidv4();
            
            // Personalize email body for each customer
            const customerIds = approval.customer_ids || [];
            const personalizedEmails = customerIds.map(customerId => {
                const customer = STATE.customer_cohort.find(c => c.customer_id === customerId);
                if (customer) {
                    return {
                        customer_id: customerId,
                        email: customer.email,
                        name: customer.name,
                        body: personalizeEmailBody(approval.body, customer, campaignId)
                    };
                }
                return { customer_id: customerId };
            });

            const sampleRecipients = personalizedEmails.slice(0, 2).filter(e => e.email);
            const sendResults = [];
            for (const recipient of sampleRecipients) {
                const trackedBody = addEmailTracking(approval.body, recipient, campaignId);
                const sendResponse = await sendEmail(recipient.email, approval.subject, trackedBody);

                if (sendResponse.success) {
                    incrementEmailResults('sent');
                    sendResults.push({ email: recipient.email, success: true, message: sendResponse.message || 'sent' });
                } else {
                    sendResults.push({ email: recipient.email, success: false, error: sendResponse.error || 'send failed' });
                }
            }

            const result = await callCampaignXAPI("send_campaign", {
                subject: approval.subject,
                body: approval.body,
                list_customer_ids: approval.customer_ids,
                send_time: approval.send_time
            });

            const campaignRecord = {
                ...approval,
                campaign_id: result.campaign_id || campaignId,
                status: "sent",
                sent_at: new Date().toISOString(),
                personalized_emails: personalizedEmails,
                send_results: sendResults
            };
            STATE.campaigns.push(campaignRecord);
            approval.status = "approved";

            runOptimizationLoop([result.campaign_id || campaignId]).catch(error => {
                logAgent("OPTIMIZER", `Background optimization error: ${error.message}`);
            });

            logAgent("HUMAN_APPROVAL", `✅ Campaign approved and sent to ${customerIds.length} customers: ${result.campaign_id || campaignId}`);
            res.json({ status: "sent", campaign_id: result.campaign_id || campaignId });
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

app.get('/api/metrics', (req, res) => {
    res.json(getEmailMetrics());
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

// Click tracking endpoint
app.get('/api/track/click', (req, res) => {
    const { cid, uid, email, target } = req.query;
    
    if (cid) {
        STATE.clicks[cid] = (STATE.clicks[cid] || 0) + 1;
        incrementEmailResults('clicks');
        logAgent("TRACKING", `📊 Click tracked for campaign ${cid} (Total: ${STATE.clicks[cid]})`, { uid, email, target });
    }

    const redirectUrl = target || process.env.DEFAULT_CTA_URL || 'https://superbfsi.com/xdeposit/explore/';
    if (redirectUrl) {
        return res.redirect(302, redirectUrl);
    }

    res.status(200).send('Click recorded.');
});

app.get('/api/track/open', (req, res) => {
    const { cid, uid, email } = req.query;
    if (cid) {
        incrementEmailResults('opens');
        logAgent("TRACKING", `👁️ Open tracked for campaign ${cid}`, { uid, email });
    }

    const pixel = Buffer.from(
        'R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
        'base64'
    );
    res.set('Content-Type', 'image/gif');
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.send(pixel);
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

async function init() {
    CAMPAIGNX_USE_MOCK = await checkCampaignXAvailability();
    startServer(PORT);
}

init();