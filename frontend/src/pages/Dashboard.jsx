import { useState, useEffect } from "react"
import { campaignAPI } from "../services/campaignAPI"

export default function Dashboard() {
  const [stats, setStats] = useState({ totalCustomers: 0, campaignsSent: 0, avgOpenRate: 0, avgClickRate: 0, optimizationLoops: 0 })
  const [approvals, setApprovals] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [apiConnected, setApiConnected] = useState(false)
  const [llmReady, setLlmReady] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
    const interval = setInterval(fetchDashboardData, 8000)
    return () => clearInterval(interval)
  }, [])

  const fetchDashboardData = async () => {
    try {
      try { await campaignAPI.healthCheck(); setApiConnected(true) } catch { setApiConnected(false) }
      try {
  const r = await campaignAPI.getConfigStatus();
  // Only show ready if BOTH keys are configured
  setLlmReady(r?.data?.gemini_configured && r?.data?.campaignx_configured || false)
} catch {}
      try { const r = await campaignAPI.getCohortSummary(); setStats(p => ({ ...p, totalCustomers: r.data.total || 0 })) } catch {}
      try { const r = await campaignAPI.getApprovals(); setApprovals(r.data.approvals || []) } catch {}
      try {
        const r = await campaignAPI.getCampaigns()
        const all = r.data.campaigns || []
        setCampaigns(all)
        const sent = all.filter(c => c.report)
        const avgOpen = sent.length > 0 ? (sent.reduce((s, c) => s + (c.report?.open_rate || 0), 0) / sent.length).toFixed(1) : 0
        const avgClick = sent.length > 0 ? (sent.reduce((s, c) => s + (c.report?.click_rate || 0), 0) / sent.length).toFixed(1) : 0
        setStats(p => ({ ...p, campaignsSent: all.length, avgOpenRate: avgOpen, avgClickRate: avgClick }))
      } catch {}
      try { const r = await campaignAPI.getAnalysis(); setStats(p => ({ ...p, optimizationLoops: r.data.optimization_loops || 0 })) } catch {}
    } catch (err) {
      console.error("Dashboard error:", err)
    } finally {
      setLoading(false)
    }
  }

  const navigate = (path) => { window.location.href = path }

  const navItems = [
  { name: "Dashboard", icon: "◆", path: "/dashboard" },
  { name: "Launch Campaign", icon: "⚡", path: "/launch" },
  { name: "Approvals", icon: "+", path: "/approvals", badge: approvals.filter(a => a.status === "pending").length },
  { name: "Analytics", icon: "⊙", path: "/analytics" },
  { name: "Performance", icon: "📊", path: "/performance" },
  { name: "Alerts", icon: "🚨", path: "/alerts" },
  { name: "Scheduler", icon: "📅", path: "/scheduler" },
  { name: "Agent Logs", icon: "▸", path: "/logs" },
  { name: "Config", icon: "○", path: "/config" }
]

  const activePath = "/dashboard"
  const pendingApprovals = approvals.filter(a => a.status === "pending")

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#0a0a0f", fontFamily: "'IBM Plex Mono', 'Courier New', monospace", color: "#e2e8f0" }}>

      {/* Sidebar */}
      <div style={{ width: "200px", background: "#0d0d14", borderRight: "1px solid #1a1a2e", display: "flex", flexDirection: "column", padding: "24px 0", flexShrink: 0, position: "fixed", height: "100vh", overflowY: "auto" }}>
        <div style={{ padding: "0 20px 32px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <div style={{ width: "32px", height: "32px", background: "linear-gradient(135deg, #00ff88, #00cc66)", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", fontWeight: "bold", color: "#000" }}>C</div>
            <span style={{ fontSize: "14px", fontWeight: "700", color: "#fff", letterSpacing: "0.05em" }}>CampaignX</span>
          </div>
          <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", paddingLeft: "40px" }}>AI AGENT SYSTEM</div>
        </div>

        <nav style={{ flex: 1 }}>
          {navItems.map((item) => {
            const isActive = window.location.pathname === item.path
            return (
              <div
                key={item.name}
                onClick={() => navigate(item.path)}
                style={{
                  display: "flex", alignItems: "center", gap: "10px",
                  padding: "11px 20px", cursor: "pointer",
                  background: isActive ? "rgba(0,255,136,0.08)" : "transparent",
                  borderLeft: isActive ? "2px solid #00ff88" : "2px solid transparent",
                  color: isActive ? "#00ff88" : "#6b7280",
                  fontSize: "11px", fontWeight: isActive ? "600" : "400",
                  letterSpacing: "0.03em", transition: "all 0.15s"
                }}
                onMouseEnter={e => { if (!isActive) e.currentTarget.style.color = "#9ca3af" }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.color = "#6b7280" }}
              >
                <span style={{ fontSize: "13px", minWidth: "16px" }}>{item.icon}</span>
                <span>{item.name}</span>
                {item.badge > 0 && (
                  <span style={{ marginLeft: "auto", background: "#ff4444", color: "#fff", borderRadius: "10px", padding: "1px 7px", fontSize: "9px", fontWeight: "700" }}>{item.badge}</span>
                )}
              </div>
            )
          })}
        </nav>

        <div style={{ padding: "16px 20px", borderTop: "1px solid #1a1a2e" }}>
          <div style={{ fontSize: "9px", color: "#374151" }}>SuperBFSI · InXiteOut</div>
          <div style={{ fontSize: "9px", color: "#374151" }}>FrontHack 2026</div>
        </div>
      </div>

      {/* Main */}
      <div style={{ flex: 1, marginLeft: "200px", display: "flex", flexDirection: "column" }}>

        {/* Top Bar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 32px", borderBottom: "1px solid #1a1a2e", background: "#0d0d14", position: "sticky", top: 0, zIndex: 10 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ color: "#00ff88", fontSize: "18px" }}>◆</span>
              <h1 style={{ fontSize: "22px", fontWeight: "700", color: "#fff", margin: 0 }}>Dashboard</h1>
            </div>
            <div style={{ fontSize: "11px", color: "#4a5568", marginTop: "3px" }}>CampaignX Multi-Agent System · SuperBFSI</div>
          </div>
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            {loading && <span style={{ fontSize: "10px", color: "#4a5568" }}>Refreshing...</span>}
            {[
              { label: `API ${apiConnected ? "Connected" : "Disconnected"}`, ok: apiConnected },
              { label: `LLM ${llmReady ? "Ready" : "Check Config"}`, ok: llmReady }
            ].map((s, i) => (
              <span key={i} style={{ fontSize: "10px", padding: "5px 12px", borderRadius: "20px", background: s.ok ? "rgba(0,255,136,0.1)" : "rgba(255,68,68,0.1)", color: s.ok ? "#00ff88" : "#ff4444", border: `1px solid ${s.ok ? "rgba(0,255,136,0.3)" : "rgba(255,68,68,0.3)"}`, letterSpacing: "0.05em" }}>
                {s.ok ? "✓" : "✗"} {s.label}
              </span>
            ))}
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: "28px 32px", flex: 1 }}>

          {/* Stats */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "24px" }}>
            {[
              { label: "TOTAL CUSTOMERS", value: stats.totalCustomers > 0 ? stats.totalCustomers.toLocaleString() : "—", sub: "in active cohort", color: "#00ff88" },
              { label: "CAMPAIGNS SENT", value: stats.campaignsSent, sub: `${stats.optimizationLoops} optimization loops`, color: "#00aaff" },
              { label: "AVG OPEN RATE", value: stats.avgOpenRate > 0 ? `${stats.avgOpenRate}%` : "—", sub: "across all campaigns", color: "#ff6600" },
              { label: "AVG CLICK RATE", value: stats.avgClickRate > 0 ? `${stats.avgClickRate}%` : "—", sub: "70% weight in scoring", color: "#aa00ff" }
            ].map((stat, i) => (
              <div key={i} style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "22px", position: "relative", overflow: "hidden" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "14px" }}>{stat.label}</div>
                <div style={{ fontSize: "34px", fontWeight: "800", color: stat.color, lineHeight: 1, marginBottom: "10px" }}>{stat.value}</div>
                <div style={{ fontSize: "10px", color: "#374151" }}>{stat.sub}</div>
                <div style={{ position: "absolute", top: 0, right: 0, width: "3px", height: "100%", background: stat.color, opacity: 0.4 }} />
              </div>
            ))}
          </div>

          {/* Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>

            {/* Pending Approvals */}
            <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "22px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "18px" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em" }}>PENDING APPROVALS</div>
                {pendingApprovals.length > 0 && (
                  <span style={{ background: "#00ff88", color: "#000", fontSize: "9px", fontWeight: "700", padding: "3px 10px", borderRadius: "4px", letterSpacing: "0.05em", cursor: "pointer" }}
                    onClick={() => navigate('/approvals')}>
                    REVIEW {pendingApprovals.length}
                  </span>
                )}
              </div>
              {pendingApprovals.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px 0", color: "#374151", fontSize: "12px" }}>No pending approvals</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {pendingApprovals.map((approval) => (
                    <div key={approval.approval_id} style={{ background: "#0a0a0f", border: "1px solid #1a1a2e", borderRadius: "8px", padding: "14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px" }}>
                        <div>
                          <div style={{ fontSize: "12px", fontWeight: "600", color: "#e2e8f0" }}>{approval.segment_name}</div>
                          <div style={{ fontSize: "10px", color: "#4a5568", marginTop: "3px" }}>{approval.subject?.substring(0, 40)}...</div>
                          <div style={{ fontSize: "10px", color: "#374151" }}>{approval.customer_ids?.length || 0} customers</div>
                        </div>
                        <span style={{ fontSize: "9px", padding: "3px 8px", background: "rgba(255,170,0,0.1)", color: "#ffaa00", border: "1px solid rgba(255,170,0,0.2)", borderRadius: "4px" }}>pending</span>
                      </div>
                      <button onClick={() => navigate('/approvals')} style={{ background: "#00ff88", color: "#000", border: "none", borderRadius: "5px", padding: "6px 14px", fontSize: "10px", fontWeight: "700", cursor: "pointer" }}>
                        Review →
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Campaigns */}
            <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "22px" }}>
              <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "18px" }}>RECENT CAMPAIGNS</div>
              {campaigns.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px 0" }}>
                  <div style={{ fontSize: "36px", marginBottom: "10px" }}>⚡</div>
                  <div style={{ fontSize: "12px", color: "#374151" }}>No campaigns sent yet</div>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {campaigns.slice(-3).reverse().map((campaign) => (
                    <div key={campaign.campaign_id} style={{ background: "#0a0a0f", border: "1px solid #1a1a2e", borderRadius: "8px", padding: "14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                        <div>
                          <div style={{ fontSize: "11px", fontWeight: "600", color: "#e2e8f0" }}>Variant {campaign.variant}</div>
                          <div style={{ fontSize: "10px", color: "#4a5568" }}>{campaign.segment_name}</div>
                        </div>
                        <span style={{ fontSize: "9px", color: "#00ff88", background: "rgba(0,255,136,0.1)", border: "1px solid rgba(0,255,136,0.2)", padding: "2px 8px", borderRadius: "4px" }}>✓ sent</span>
                      </div>
                      {campaign.report && (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "6px" }}>
                          {[
                            { label: "Sent", value: campaign.report.total_sent, color: "#00aaff" },
                            { label: "Opens", value: campaign.report.total_opens, color: "#00ff88" },
                            { label: "Open %", value: `${campaign.report.open_rate}%`, color: "#ff6600" },
                            { label: "Click %", value: `${campaign.report.click_rate}%`, color: "#aa00ff" }
                          ].map((m, i) => (
                            <div key={i} style={{ textAlign: "center", background: "#0d0d14", borderRadius: "6px", padding: "6px 4px" }}>
                              <div style={{ fontSize: "13px", fontWeight: "700", color: m.color }}>{m.value}</div>
                              <div style={{ fontSize: "9px", color: "#374151" }}>{m.label}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Launch */}
          <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "22px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "6px" }}>QUICK LAUNCH</div>
              <div style={{ fontSize: "13px", color: "#6b7280" }}>Start a new AI-powered campaign with a natural language brief</div>
            </div>
            <button onClick={() => navigate('/launch')} style={{ background: "#00ff88", color: "#000", border: "none", borderRadius: "8px", padding: "12px 24px", fontSize: "12px", fontWeight: "700", cursor: "pointer", letterSpacing: "0.05em" }}>
              ⚡ Launch Campaign
            </button>
          </div>

        </div>
      </div>
    </div>
  )
}