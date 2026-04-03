import { useState, useEffect } from "react"
import { campaignAPI } from "../services/campaignAPI"

export default function Analytics() {
  const [campaigns, setCampaigns] = useState([])
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [campaignsRes, analysisRes] = await Promise.all([
        campaignAPI.getCampaigns(),
        campaignAPI.getAnalysis()
      ])
      setCampaigns(campaignsRes.data.campaigns || [])
      setAnalysis(analysisRes.data.analysis || null)
    } catch (err) {
      console.error("Analytics fetch error:", err)
    } finally {
      setLoading(false)
    }
  }

  const sentCampaigns = campaigns.filter(c => c.report)
  const totalSent = sentCampaigns.reduce((sum, c) => sum + (c.report?.total_sent || 0), 0)
  const totalOpens = sentCampaigns.reduce((sum, c) => sum + (c.report?.total_opens || 0), 0)
  const totalClicks = sentCampaigns.reduce((sum, c) => sum + (c.report?.total_clicks || 0), 0)
  const avgOpenRate = sentCampaigns.length > 0 ? (sentCampaigns.reduce((sum, c) => sum + (c.report?.open_rate || 0), 0) / sentCampaigns.length).toFixed(1) : 0
  const avgClickRate = sentCampaigns.length > 0 ? (sentCampaigns.reduce((sum, c) => sum + (c.report?.click_rate || 0), 0) / sentCampaigns.length).toFixed(1) : 0

  const pageStyle = { minHeight: "100vh", background: "#0a0a0f", color: "#e2e8f0", fontFamily: "'IBM Plex Mono', monospace", padding: "32px" }
  const cardStyle = { background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px", marginBottom: "16px" }

  return (
    <div style={pageStyle}>
      <div style={{ maxWidth: "900px", margin: "0 auto" }}>
        <button onClick={() => window.location.href = '/dashboard'} style={{ background: "transparent", color: "#4a5568", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "8px 16px", fontSize: "11px", cursor: "pointer", marginBottom: "24px" }}>← Dashboard</button>

        <div style={{ marginBottom: "28px" }}>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>⊙ Analytics</h1>
          <p style={{ fontSize: "12px", color: "#4a5568" }}>Campaign performance metrics and AI analysis</p>
        </div>

        {/* Summary Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "12px", marginBottom: "16px" }}>
          {[
            { label: "CAMPAIGNS", value: sentCampaigns.length, color: "#00ff88" },
            { label: "TOTAL SENT", value: totalSent.toLocaleString(), color: "#00aaff" },
            { label: "TOTAL OPENS", value: totalOpens.toLocaleString(), color: "#ff6600" },
            { label: "AVG OPEN %", value: `${avgOpenRate}%`, color: "#ff6600" },
            { label: "AVG CLICK %", value: `${avgClickRate}%`, color: "#aa00ff" },
          ].map((stat, i) => (
            <div key={i} style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "16px", textAlign: "center" }}>
              <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "8px" }}>{stat.label}</div>
              <div style={{ fontSize: "22px", fontWeight: "800", color: stat.color }}>{stat.value || "—"}</div>
            </div>
          ))}
        </div>

        {/* Per Campaign */}
        <div style={cardStyle}>
          <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "16px" }}>CAMPAIGN BREAKDOWN</div>
          {sentCampaigns.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px", color: "#374151", fontSize: "12px" }}>
              No campaigns sent yet. Launch a campaign to see analytics.
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #1a1a2e" }}>
                  {["VARIANT", "SEGMENT", "SENT", "OPENS", "CLICKS", "OPEN %", "CLICK %"].map(h => (
                    <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sentCampaigns.map((c) => (
                  <tr key={c.campaign_id} style={{ borderBottom: "1px solid #1a1a2e" }}>
                    <td style={{ padding: "12px", color: c.variant === "A" ? "#00aaff" : "#00ff88", fontWeight: "700" }}>
                      {c.variant}
                    </td>
                    <td style={{ padding: "12px", color: "#6b7280" }}>{c.segment_name}</td>
                    <td style={{ padding: "12px", color: "#e2e8f0" }}>{c.report?.total_sent}</td>
                    <td style={{ padding: "12px", color: "#e2e8f0" }}>{c.report?.total_opens}</td>
                    <td style={{ padding: "12px", color: "#e2e8f0" }}>{c.report?.total_clicks}</td>
                    <td style={{ padding: "12px", color: "#ff6600", fontWeight: "700" }}>{c.report?.open_rate}%</td>
                    <td style={{ padding: "12px", color: "#aa00ff", fontWeight: "700" }}>{c.report?.click_rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* AI Analysis */}
        {analysis && (
          <div style={cardStyle}>
            <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "16px" }}>🤖 AI ANALYSIS</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div style={{ background: "#0a0a0f", borderRadius: "8px", padding: "14px" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", marginBottom: "6px" }}>WINNER VARIANT</div>
                <div style={{ fontSize: "16px", fontWeight: "800", color: "#00ff88" }}>{analysis.winner_variant?.toUpperCase() || "—"}</div>
                <div style={{ fontSize: "10px", color: "#6b7280", marginTop: "6px" }}>{analysis.winner_reason}</div>
              </div>
              <div style={{ background: "#0a0a0f", borderRadius: "8px", padding: "14px" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", marginBottom: "6px" }}>RELAUNCH RECOMMENDED</div>
                <div style={{ fontSize: "16px", fontWeight: "800", color: analysis.should_relaunch ? "#ff6600" : "#00ff88" }}>
                  {analysis.should_relaunch ? "YES" : "NO"}
                </div>
                <div style={{ fontSize: "10px", color: "#6b7280", marginTop: "6px" }}>{analysis.relaunch_rationale}</div>
              </div>
              <div style={{ background: "#0a0a0f", borderRadius: "8px", padding: "14px" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", marginBottom: "6px" }}>OPEN RATE ANALYSIS</div>
                <div style={{ fontSize: "11px", color: "#9ca3af" }}>{analysis.open_rate_analysis || "N/A"}</div>
              </div>
              <div style={{ background: "#0a0a0f", borderRadius: "8px", padding: "14px" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", marginBottom: "6px" }}>CLICK RATE ANALYSIS</div>
                <div style={{ fontSize: "11px", color: "#9ca3af" }}>{analysis.click_rate_analysis || "N/A"}</div>
              </div>
              <div style={{ background: "#0a0a0f", borderRadius: "8px", padding: "14px", gridColumn: "span 2" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", marginBottom: "8px" }}>RECOMMENDED ADJUSTMENTS</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                  {["content", "timing", "targeting"].map(key => (
                    <div key={key}>
                      <div style={{ fontSize: "9px", color: "#374151", marginBottom: "4px", textTransform: "uppercase" }}>{key}</div>
                      <div style={{ fontSize: "10px", color: "#6b7280" }}>{analysis.recommended_adjustments?.[key] || "N/A"}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}