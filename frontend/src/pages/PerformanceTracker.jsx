import { useState, useEffect, useRef } from "react"
import { campaignAPI } from "../services/campaignAPI"

export default function PerformanceTracker() {
  const [campaigns, setCampaigns] = useState([])
  const [history, setHistory] = useState([])
  const [alerts, setAlerts] = useState([])
  const [lastUpdated, setLastUpdated] = useState(null)
  const [loading, setLoading] = useState(true)
  const intervalRef = useRef(null)

  useEffect(() => {
    fetchData()
    intervalRef.current = setInterval(fetchData, 10000)
    return () => clearInterval(intervalRef.current)
  }, [])

  const fetchData = async () => {
    try {
      const res = await campaignAPI.getCampaigns()
      const all = res.data.campaigns || []
      setCampaigns(all)
      setLastUpdated(new Date().toLocaleTimeString())

      const sent = all.filter(c => c.report)
      if (sent.length > 0) {
        const avgOpen = (sent.reduce((s, c) => s + (c.report?.open_rate || 0), 0) / sent.length).toFixed(1)
        const avgClick = (sent.reduce((s, c) => s + (c.report?.click_rate || 0), 0) / sent.length).toFixed(1)
        setHistory(prev => [...prev.slice(-12), { time: new Date().toLocaleTimeString(), avgOpen: parseFloat(avgOpen), avgClick: parseFloat(avgClick) }])
      }

      // Generate alerts
      const newAlerts = []
      sent.forEach(c => {
        if ((c.report?.open_rate || 0) < 10) newAlerts.push({ type: "danger", msg: `⚠️ Variant ${c.variant}: Open rate ${c.report.open_rate}% is below threshold` })
        if ((c.report?.open_rate || 0) > 35) newAlerts.push({ type: "success", msg: `🎉 Variant ${c.variant}: Excellent ${c.report.open_rate}% open rate!` })
        if ((c.report?.click_rate || 0) < 2) newAlerts.push({ type: "warning", msg: `🖱️ Variant ${c.variant}: Click rate ${c.report.click_rate}% needs improvement` })
      })
      setAlerts(newAlerts)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const maxOpen = Math.max(...history.map(h => h.avgOpen), 1)
  const maxClick = Math.max(...history.map(h => h.avgClick), 1)

  const MiniChart = ({ data, color, maxVal, label }) => (
    <div>
      <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "10px" }}>{label}</div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: "4px", height: "80px" }}>
        {data.map((d, i) => (
          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
            <div style={{ fontSize: "8px", color }}>
              {i === data.length - 1 ? `${d}%` : ""}
            </div>
            <div style={{
              width: "100%", borderRadius: "3px 3px 0 0",
              background: i === data.length - 1 ? color : `${color}55`,
              height: `${Math.max((d / maxVal) * 60, 3)}px`,
              transition: "height 0.4s"
            }} />
          </div>
        ))}
      </div>
    </div>
  )

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0f", color: "#e2e8f0", fontFamily: "'IBM Plex Mono', monospace", padding: "32px" }}>
      <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
        <button onClick={() => window.location.href = '/dashboard'} style={{ background: "transparent", color: "#4a5568", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "8px 16px", fontSize: "11px", cursor: "pointer", marginBottom: "24px" }}>← Dashboard</button>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "28px" }}>
          <div>
            <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>📊 Performance Tracker</h1>
            <p style={{ fontSize: "12px", color: "#4a5568" }}>Live metrics · Auto-refreshes every 10 seconds</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {lastUpdated && <span style={{ fontSize: "10px", color: "#374151" }}>Updated: {lastUpdated}</span>}
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#00ff88" }} />
              <span style={{ fontSize: "10px", color: "#00ff88" }}>LIVE</span>
            </div>
          </div>
        </div>

        {/* Alerts Bar */}
        {alerts.length > 0 && (
          <div style={{ marginBottom: "16px" }}>
            {alerts.map((a, i) => (
              <div key={i} style={{
                padding: "10px 14px", borderRadius: "8px", marginBottom: "6px", fontSize: "11px",
                background: a.type === "danger" ? "rgba(255,68,68,0.08)" : a.type === "success" ? "rgba(0,255,136,0.08)" : "rgba(255,170,0,0.08)",
                border: `1px solid ${a.type === "danger" ? "rgba(255,68,68,0.2)" : a.type === "success" ? "rgba(0,255,136,0.2)" : "rgba(255,170,0,0.2)"}`,
                color: a.type === "danger" ? "#ff4444" : a.type === "success" ? "#00ff88" : "#ffaa00"
              }}>{a.msg}</div>
            ))}
          </div>
        )}

        {/* Live Charts */}
        {history.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
            <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px" }}>
              <MiniChart data={history.map(h => h.avgOpen)} color="#ff6600" maxVal={maxOpen} label="AVG OPEN RATE TREND" />
            </div>
            <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px" }}>
              <MiniChart data={history.map(h => h.avgClick)} color="#aa00ff" maxVal={maxClick} label="AVG CLICK RATE TREND" />
            </div>
          </div>
        )}

        {/* Campaign Cards */}
        <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "22px" }}>
          <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "16px" }}>CAMPAIGN PERFORMANCE</div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "40px", color: "#374151" }}>Loading...</div>
          ) : campaigns.filter(c => c.report).length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px", color: "#374151", fontSize: "12px" }}>
              No campaigns yet. Launch one to track performance.
            </div>
          ) : (
            campaigns.filter(c => c.report).map((c) => {
              const openRate = c.report?.open_rate || 0
              const clickRate = c.report?.click_rate || 0
              const openColor = openRate > 30 ? "#00ff88" : openRate > 15 ? "#ffaa00" : "#ff4444"
              const clickColor = clickRate > 10 ? "#00ff88" : clickRate > 5 ? "#ffaa00" : "#ff4444"

              return (
                <div key={c.campaign_id} style={{ background: "#0a0a0f", borderRadius: "8px", padding: "18px", marginBottom: "12px", border: "1px solid #1a1a2e" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px" }}>
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: "700", color: c.variant === "A" ? "#00aaff" : "#00ff88" }}>Variant {c.variant}</div>
                      <div style={{ fontSize: "10px", color: "#4a5568" }}>{c.segment_name}</div>
                    </div>
                    <div style={{ textAlign: "right", fontSize: "9px", color: "#374151" }}>
                      <div>{c.report?.total_sent} sent</div>
                      <div>{new Date(c.sent_at).toLocaleString()}</div>
                    </div>
                  </div>

                  {/* Open Rate Bar */}
                  <div style={{ marginBottom: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
                      <span style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em" }}>OPEN RATE</span>
                      <span style={{ fontSize: "12px", fontWeight: "700", color: openColor }}>{openRate}%</span>
                    </div>
                    <div style={{ height: "8px", background: "#1a1a2e", borderRadius: "4px", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${Math.min(openRate, 100)}%`, background: `linear-gradient(90deg, ${openColor}88, ${openColor})`, borderRadius: "4px", transition: "width 0.6s" }} />
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: "3px", fontSize: "8px", color: "#374151" }}>
                      <span>0%</span>
                      <span>Industry avg: 18%</span>
                      <span>100%</span>
                    </div>
                  </div>

                  {/* Click Rate Bar */}
                  <div style={{ marginBottom: "14px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
                      <span style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em" }}>CLICK RATE</span>
                      <span style={{ fontSize: "12px", fontWeight: "700", color: clickColor }}>{clickRate}%</span>
                    </div>
                    <div style={{ height: "8px", background: "#1a1a2e", borderRadius: "4px", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${Math.min(clickRate, 100)}%`, background: `linear-gradient(90deg, ${clickColor}88, ${clickColor})`, borderRadius: "4px", transition: "width 0.6s" }} />
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: "3px", fontSize: "8px", color: "#374151" }}>
                      <span>0%</span>
                      <span>Industry avg: 3%</span>
                      <span>100%</span>
                    </div>
                  </div>

                  {/* Stats */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px" }}>
                    {[
                      { label: "Sent", value: c.report.total_sent, color: "#00aaff" },
                      { label: "Opens", value: c.report.total_opens, color: "#00ff88" },
                      { label: "Clicks", value: c.report.total_clicks, color: "#aa00ff" },
                      { label: "Unopened", value: c.report.total_sent - c.report.total_opens, color: "#374151" }
                    ].map((m, i) => (
                      <div key={i} style={{ background: "#0d0d14", borderRadius: "6px", padding: "10px", textAlign: "center" }}>
                        <div style={{ fontSize: "16px", fontWeight: "700", color: m.color }}>{m.value}</div>
                        <div style={{ fontSize: "8px", color: "#374151", letterSpacing: "0.05em", marginTop: "2px" }}>{m.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}