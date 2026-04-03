import { useState, useEffect } from "react"
import { campaignAPI } from "../services/campaignAPI"

export default function CampaignInput() {
  const [brief, setBrief] = useState("")
  const [enableABTesting, setEnableABTesting] = useState(true)
  const [enableOptimization, setEnableOptimization] = useState(true)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState("")
  const [approvals, setApprovals] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [logs, setLogs] = useState([])
  const [polling, setPolling] = useState(false)
  const [briefData, setBriefData] = useState(null)
  const [analysis, setAnalysis] = useState(null)

  const exampleBrief = "Launch XDeposit campaign targeting senior citizens with 8% higher returns and female customers with 5% extra returns. Goal is to maximize open rates. CTA: https://superbfsi.com/xdeposit/explore/"

  useEffect(() => {
    let interval
    if (polling) {
      interval = setInterval(async () => {
        try {
          const [approvalsRes, logsRes] = await Promise.all([
            campaignAPI.getApprovals(),
            campaignAPI.getAgentLogs()
          ])
          const newApprovals = approvalsRes.data.approvals || []
          setApprovals(newApprovals)
          setLogs((logsRes.data.logs || []).slice(-15))

          // Extract brief_data from first approval (deduplicated)
          if (newApprovals.length > 0 && newApprovals[0].brief_data) {
            setBriefData(newApprovals[0].brief_data)
          }

          // Stop polling once approvals appear
          if (newApprovals.filter(a => a.status === "pending").length > 0) {
            setPolling(false)
          }
        } catch (err) {
          console.error("Polling error:", err)
        }
      }, 5000)
    }
    return () => clearInterval(interval)
  }, [polling])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!brief.trim()) { setError("Campaign brief is required"); return }

    setLoading(true)
    setError("")
    setResult(null)
    setApprovals([])
    setLogs([])
    setBriefData(null)
    setCampaigns([])
    setAnalysis(null)

    try {
      const response = await campaignAPI.createCampaign({ brief, enableABTesting, enableOptimization })
      if (response.data.status === "started") {
        setResult({ status: "started", message: response.data.message })
        setPolling(true)
      } else {
        setError(response.data.error || "Failed to create campaign")
      }
    } catch (err) {
      setError("Network error. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleApprove = async (approvalId) => {
    try {
      setLoading(true)
      const response = await campaignAPI.approveCampaign(approvalId)
      if (response.data.status === "sent") {
        // Wait a moment for optimization loop to run
        setTimeout(async () => {
          const [approvalsRes, campaignsRes, analysisRes] = await Promise.all([
            campaignAPI.getApprovals(),
            campaignAPI.getCampaigns(),
            campaignAPI.getAnalysis()
          ])
          setApprovals(approvalsRes.data.approvals || [])
          setCampaigns(campaignsRes.data.campaigns || [])
          setAnalysis(analysisRes.data.analysis || null)
        }, 5000)
      } else {
        setError("Failed to approve campaign")
      }
    } catch (err) {
      setError("Network error. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleReject = async (approvalId) => {
    try {
      setLoading(true)
      await campaignAPI.rejectCampaign(approvalId)
      const approvalsRes = await campaignAPI.getApprovals()
      setApprovals(approvalsRes.data.approvals || [])
    } catch (err) {
      setError("Network error. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  // Deduplicate approvals by approval_id
  const uniqueApprovals = approvals.filter((a, index, self) =>
    index === self.findIndex(b => b.approval_id === a.approval_id)
  )
  const pendingApprovals = uniqueApprovals.filter(a => a.status === "pending")
  const sentCampaigns = campaigns.filter(c => c.status === "sent")

  // Determine winner
  const winner = sentCampaigns.length >= 2
    ? sentCampaigns.reduce((a, b) => (a.report?.open_rate || 0) > (b.report?.open_rate || 0) ? a : b)
    : null

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0f", color: "#e2e8f0", fontFamily: "'IBM Plex Mono', monospace", padding: "32px" }}>
      <div style={{ maxWidth: "900px", margin: "0 auto" }}>

        {/* Back to Dashboard */}
        <button
          onClick={() => window.location.href = '/dashboard'}
          style={{
            background: "transparent", color: "#4a5568", border: "1px solid #1a1a2e",
            borderRadius: "6px", padding: "8px 16px", fontSize: "11px",
            cursor: "pointer", marginBottom: "24px", letterSpacing: "0.05em"
          }}
        >← Dashboard</button>

        {/* Header */}
        <div style={{ marginBottom: "28px" }}>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>
            ⚡ Launch Campaign
          </h1>
          <p style={{ fontSize: "12px", color: "#4a5568" }}>
            Understand → Plan → Generate → Execute → Analyze → Optimize
          </p>
        </div>

        {/* Campaign Form */}
        <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "24px", marginBottom: "20px" }}>
          <h2 style={{ fontSize: "14px", fontWeight: "600", color: "#00ff88", letterSpacing: "0.1em", marginBottom: "20px" }}>
            📝 CAMPAIGN BRIEF
          </h2>
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "11px", color: "#4a5568", letterSpacing: "0.1em", display: "block", marginBottom: "8px" }}>
                BRIEF
              </label>
              <textarea
                rows={4}
                placeholder="Describe your campaign goals, target audience, and key messaging..."
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                required
                style={{
                  width: "100%", background: "#0a0a0f", border: "1px solid #1a1a2e",
                  borderRadius: "6px", padding: "12px", color: "#e2e8f0",
                  fontSize: "12px", fontFamily: "inherit", resize: "vertical",
                  outline: "none", boxSizing: "border-box"
                }}
              />
              <button
                type="button"
                onClick={() => setBrief(exampleBrief)}
                style={{
                  marginTop: "8px", background: "transparent", border: "none",
                  color: "#00ff88", fontSize: "10px", cursor: "pointer", letterSpacing: "0.05em"
                }}
              >+ Use Example Brief</button>
            </div>

            <div style={{ display: "flex", gap: "24px", marginBottom: "20px" }}>
              {[
                { label: "Enable A/B Testing", state: enableABTesting, set: setEnableABTesting },
                { label: "Enable AI Optimization", state: enableOptimization, set: setEnableOptimization }
              ].map((item, i) => (
                <label key={i} style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "11px", color: "#6b7280" }}>
                  <input
                    type="checkbox"
                    checked={item.state}
                    onChange={(e) => item.set(e.target.checked)}
                    style={{ accentColor: "#00ff88" }}
                  />
                  {item.label}
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading || !brief.trim()}
              style={{
                width: "100%", background: loading ? "#1a2e1a" : "#00ff88",
                color: loading ? "#4a5568" : "#000", border: "none",
                borderRadius: "8px", padding: "14px",
                fontSize: "13px", fontWeight: "700", cursor: loading ? "not-allowed" : "pointer",
                letterSpacing: "0.05em", transition: "all 0.15s"
              }}
            >
              {loading ? "🤖 AI Agents Working..." : "🚀 Create Campaign"}
            </button>
          </form>

          {error && (
            <div style={{ marginTop: "12px", padding: "12px", background: "rgba(255,68,68,0.1)", border: "1px solid rgba(255,68,68,0.2)", borderRadius: "6px", fontSize: "12px", color: "#ff4444" }}>
              {error}
            </div>
          )}
        </div>

        {/* Campaign Started */}
        {result?.status === "started" && (
          <div style={{ background: "rgba(0,255,136,0.05)", border: "1px solid rgba(0,255,136,0.2)", borderRadius: "10px", padding: "20px", marginBottom: "20px", textAlign: "center" }}>
            <div style={{ fontSize: "20px", marginBottom: "8px" }}>🎉</div>
            <div style={{ fontSize: "14px", fontWeight: "700", color: "#00ff88", marginBottom: "4px" }}>Campaign Started Successfully!</div>
            <div style={{ fontSize: "11px", color: "#4a5568" }}>⏳ AI agents working... checking every 5 seconds</div>
          </div>
        )}

        {/* Agent Logs */}
        {logs.length > 0 && (
          <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px", marginBottom: "20px" }}>
            <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "12px" }}>AGENT ACTIVITY</div>
            <div style={{ background: "#000", borderRadius: "6px", padding: "14px", maxHeight: "180px", overflowY: "auto" }}>
              {logs.map((log, idx) => (
                <div key={idx} style={{ fontSize: "10px", fontFamily: "monospace", marginBottom: "4px" }}>
                  <span style={{ color: "#374151" }}>[{log.agent}]</span>{" "}
                  <span style={{ color: log.message.includes("❌") ? "#ff4444" : log.message.includes("✅") ? "#00ff88" : log.message.includes("⚠️") ? "#ffaa00" : "#6b7280" }}>
                    {log.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Brief Analysis */}
        {briefData && (
          <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px", marginBottom: "20px" }}>
            <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "16px" }}>📋 BRIEF ANALYSIS</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
              {[
                { label: "Product", value: briefData.product_name },
                { label: "Goal", value: briefData.optimization_goal },
                { label: "Tone", value: briefData.tone },
              ].map((item, i) => (
                <div key={i} style={{ background: "#0a0a0f", borderRadius: "6px", padding: "12px" }}>
                  <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "6px" }}>{item.label.toUpperCase()}</div>
                  <div style={{ fontSize: "12px", color: "#e2e8f0", textTransform: "capitalize" }}>{item.value}</div>
                </div>
              ))}
              <div style={{ background: "#0a0a0f", borderRadius: "6px", padding: "12px" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "6px" }}>TARGET SEGMENTS</div>
                {(briefData.target_segments || []).map((s, i) => (
                  <div key={i} style={{ fontSize: "11px", color: "#00ff88", marginBottom: "2px" }}>• {s}</div>
                ))}
              </div>
              <div style={{ background: "#0a0a0f", borderRadius: "6px", padding: "12px", gridColumn: "span 2" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "6px" }}>KEY BENEFITS</div>
                {(briefData.key_benefits || []).map((b, i) => (
                  <div key={i} style={{ fontSize: "11px", color: "#e2e8f0", marginBottom: "2px" }}>✓ {b}</div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Campaign Strategy - deduplicated */}
        {uniqueApprovals.length > 0 && (
          <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px", marginBottom: "20px" }}>
            <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "16px" }}>🎯 CAMPAIGN STRATEGY</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              {uniqueApprovals.slice(0, 2).map((approval, idx) => (
                <div key={idx} style={{
                  background: "#0a0a0f", borderRadius: "6px", padding: "14px",
                  borderLeft: `3px solid ${approval.variant === "A" ? "#00aaff" : "#00ff88"}`
                }}>
                  <div style={{ fontSize: "12px", fontWeight: "700", color: approval.variant === "A" ? "#00aaff" : "#00ff88", marginBottom: "8px" }}>
                    Variant {approval.variant}
                  </div>
                  <div style={{ fontSize: "10px", color: "#6b7280", marginBottom: "4px" }}>{approval.segment_name}</div>
                  <div style={{ fontSize: "10px", color: "#4a5568" }}>📅 {approval.send_time}</div>
                  <div style={{ fontSize: "10px", color: "#4a5568" }}>👥 {approval.customer_ids?.length || 0} customers</div>
                  {approval.strategy_rationale && (
                    <div style={{ fontSize: "10px", color: "#374151", marginTop: "8px", fontStyle: "italic" }}>
                      {approval.strategy_rationale}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* A/B Test Variants */}
        {pendingApprovals.length > 0 && (
          <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px", marginBottom: "20px" }}>
            <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "16px" }}>🧪 A/B TEST VARIANTS</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              {pendingApprovals.slice(0, 2).map((approval) => (
                <div key={approval.approval_id} style={{
                  background: "#0a0a0f", border: `1px solid ${approval.variant === "A" ? "rgba(0,170,255,0.3)" : "rgba(0,255,136,0.3)"}`,
                  borderRadius: "8px", padding: "16px"
                }}>
                  <div style={{ fontSize: "13px", fontWeight: "700", color: approval.variant === "A" ? "#00aaff" : "#00ff88", marginBottom: "12px" }}>
                    Variant {approval.variant} — {approval.segment_name}
                  </div>
                  <div style={{ marginBottom: "10px" }}>
                    <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "6px" }}>SUBJECT LINE</div>
                    <div style={{
                      background: "#0d0d14", borderRadius: "6px", padding: "10px",
                      fontSize: "12px", color: "#e2e8f0", fontWeight: "600"
                    }}>{approval.subject}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "6px" }}>EMAIL BODY</div>
                    <div
                      style={{
                        background: "#0d0d14", borderRadius: "6px", padding: "10px",
                        fontSize: "11px", color: "#9ca3af", maxHeight: "150px", overflowY: "auto"
                      }}
                      dangerouslySetInnerHTML={{ __html: approval.body }}
                    />
                  </div>
                  {approval.design_rationale && (
                    <div style={{ fontSize: "10px", color: "#374151", marginTop: "8px", fontStyle: "italic" }}>
                      💡 {approval.design_rationale}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Approval Buttons */}
        {pendingApprovals.length > 0 && (
          <div style={{ background: "#0d0d14", border: "1px solid rgba(255,170,0,0.2)", borderRadius: "10px", padding: "20px", marginBottom: "20px" }}>
            <div style={{ fontSize: "9px", color: "#ffaa00", letterSpacing: "0.15em", marginBottom: "16px" }}>✅ HUMAN APPROVAL REQUIRED</div>
            <p style={{ fontSize: "11px", color: "#6b7280", marginBottom: "16px" }}>
              Review the variants above and approve or reject each campaign.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {pendingApprovals.slice(0, 2).map((approval) => (
                <div key={approval.approval_id} style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  background: "#0a0a0f", borderRadius: "8px", padding: "14px"
                }}>
                  <div>
                    <span style={{ fontSize: "12px", fontWeight: "600", color: "#e2e8f0" }}>Variant {approval.variant}</span>
                    <span style={{ fontSize: "11px", color: "#4a5568", marginLeft: "8px" }}>— {approval.segment_name}</span>
                    <span style={{ fontSize: "10px", color: "#374151", marginLeft: "8px" }}>({approval.customer_ids?.length || 0} customers)</span>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      onClick={() => handleApprove(approval.approval_id)}
                      disabled={loading}
                      style={{
                        background: "#00ff88", color: "#000", border: "none",
                        borderRadius: "6px", padding: "8px 18px",
                        fontSize: "11px", fontWeight: "700", cursor: "pointer"
                      }}
                    >{loading ? "⏳" : "✅ Approve & Send"}</button>
                    <button
                      onClick={() => handleReject(approval.approval_id)}
                      disabled={loading}
                      style={{
                        background: "transparent", color: "#ff4444",
                        border: "1px solid rgba(255,68,68,0.3)",
                        borderRadius: "6px", padding: "8px 18px",
                        fontSize: "11px", cursor: "pointer"
                      }}
                    >❌ Reject</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Campaign Results */}
        {sentCampaigns.length > 0 && (
          <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px", marginBottom: "20px" }}>
            <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "16px" }}>📊 CAMPAIGN RESULTS</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
              {sentCampaigns.slice(0, 2).map((campaign) => (
                <div key={campaign.campaign_id} style={{
                  background: "#0a0a0f", borderRadius: "8px", padding: "16px",
                  borderLeft: `3px solid ${campaign.variant === "A" ? "#00aaff" : "#00ff88"}`
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                    <div>
                      <div style={{ fontSize: "12px", fontWeight: "700", color: "#e2e8f0" }}>Variant {campaign.variant}</div>
                      <div style={{ fontSize: "10px", color: "#4a5568" }}>{campaign.segment_name}</div>
                    </div>
                    <span style={{ fontSize: "9px", color: "#00ff88", background: "rgba(0,255,136,0.1)", padding: "3px 8px", borderRadius: "4px" }}>✓ sent</span>
                  </div>
                  {campaign.report && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                      {[
                        { label: "SENT", value: campaign.report.total_sent, color: "#00aaff" },
                        { label: "OPENS", value: campaign.report.total_opens, color: "#00ff88" },
                        { label: "OPEN RATE", value: `${campaign.report.open_rate}%`, color: "#ff6600" },
                        { label: "CLICK RATE", value: `${campaign.report.click_rate}%`, color: "#aa00ff" }
                      ].map((m, i) => (
                        <div key={i} style={{ background: "#0d0d14", borderRadius: "6px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "16px", fontWeight: "800", color: m.color }}>{m.value}</div>
                          <div style={{ fontSize: "8px", color: "#374151", letterSpacing: "0.1em", marginTop: "2px" }}>{m.label}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Winner Banner */}
            {winner && sentCampaigns.length >= 2 && (
              <div style={{
                background: "rgba(0,255,136,0.05)", border: "1px solid rgba(0,255,136,0.2)",
                borderRadius: "8px", padding: "16px", textAlign: "center"
              }}>
                <div style={{ fontSize: "18px", marginBottom: "6px" }}>🏆</div>
                <div style={{ fontSize: "13px", fontWeight: "700", color: "#00ff88" }}>
                  Winner: Variant {winner.variant} — {winner.segment_name}
                </div>
                <div style={{ fontSize: "11px", color: "#4a5568", marginTop: "4px" }}>
                  Highest open rate: {winner.report?.open_rate}%
                </div>
              </div>
            )}

            {/* AI Analysis */}
            {analysis && !analysis.winner_reason?.includes("N/A") && (
              <div style={{ marginTop: "16px", background: "#0a0a0f", borderRadius: "8px", padding: "16px" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "12px" }}>🤖 AI ANALYSIS</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div>
                    <div style={{ fontSize: "10px", color: "#6b7280", marginBottom: "4px" }}>Open Rate Analysis</div>
                    <div style={{ fontSize: "11px", color: "#9ca3af" }}>{analysis.open_rate_analysis}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "10px", color: "#6b7280", marginBottom: "4px" }}>Click Rate Analysis</div>
                    <div style={{ fontSize: "11px", color: "#9ca3af" }}>{analysis.click_rate_analysis}</div>
                  </div>
                  <div style={{ gridColumn: "span 2" }}>
                    <div style={{ fontSize: "10px", color: "#6b7280", marginBottom: "4px" }}>Recommended Adjustments</div>
                    <div style={{ fontSize: "11px", color: "#9ca3af" }}>
                      Content: {analysis.recommended_adjustments?.content}<br />
                      Timing: {analysis.recommended_adjustments?.timing}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  )
}