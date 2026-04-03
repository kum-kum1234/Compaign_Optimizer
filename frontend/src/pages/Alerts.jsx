import { useState, useEffect } from "react"
import { campaignAPI } from "../services/campaignAPI"

export default function Alerts() {
  const [alerts, setAlerts] = useState([])
  const [dismissed, setDismissed] = useState([])
  const [notifPermission, setNotifPermission] = useState("default")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
  const isDisabled = localStorage.getItem("notifications_disabled")
  if (isDisabled) {
    setNotifPermission("denied")
  } else {
    setNotifPermission(Notification.permission)
  }
  fetchAndGenerateAlerts()
  const interval = setInterval(fetchAndGenerateAlerts, 15000)
  return () => clearInterval(interval)
}, [])

  const requestNotificationPermission = async () => {
    const permission = await Notification.requestPermission()
    setNotifPermission(permission)
    if (permission === "granted") {
      new Notification("CampaignX Alerts Enabled", {
        body: "You will now receive real-time campaign alerts!",
        icon: "/favicon.ico"
      })
    }
  }

  const sendBrowserNotification = (title, body) => {
    if (Notification.permission === "granted") {
      new Notification(title, { body, icon: "/favicon.ico" })
    }
  }

  const fetchAndGenerateAlerts = async () => {
    try {
      const [approvalsRes, campaignsRes, analysisRes] = await Promise.all([
        campaignAPI.getApprovals().catch(() => ({ data: { approvals: [] } })),
        campaignAPI.getCampaigns().catch(() => ({ data: { campaigns: [] } })),
        campaignAPI.getAnalysis().catch(() => ({ data: {} }))
      ])

      const approvals = approvalsRes.data.approvals || []
      const campaigns = campaignsRes.data.campaigns || []
      const analysis = analysisRes.data.analysis || null
      const newAlerts = []

      // Alert 1: Pending approvals
      const pending = approvals.filter(a => a.status === "pending")
      if (pending.length > 0) {
        newAlerts.push({
          id: "pending_approvals",
          type: "warning",
          icon: "⏳",
          title: `${pending.length} Campaign${pending.length > 1 ? "s" : ""} Awaiting Approval`,
          description: `${pending.map(a => `Variant ${a.variant} (${a.segment_name})`).join(", ")} need${pending.length === 1 ? "s" : ""} your review before sending.`,
          action: "Review Now",
          path: "/approvals",
          time: new Date().toLocaleTimeString(),
          severity: "high"
        })
        sendBrowserNotification("⏳ Campaign Approval Needed", `${pending.length} campaign(s) waiting for your approval`)
      }

      // Alert 2: Low open rate
      const lowOpen = campaigns.filter(c => c.report && c.report.open_rate < 10 && c.report.total_sent > 0)
      lowOpen.forEach(c => {
        newAlerts.push({
          id: `low_open_${c.campaign_id}`,
          type: "danger",
          icon: "📉",
          title: `Low Open Rate: Variant ${c.variant}`,
          description: `${c.segment_name} has only ${c.report.open_rate}% open rate — below the 10% threshold. Consider re-sending with a stronger subject line.`,
          action: "Re-launch",
          path: "/launch",
          time: new Date().toLocaleTimeString(),
          severity: "high"
        })
        sendBrowserNotification("📉 Low Open Rate Alert", `Variant ${c.variant} has only ${c.report.open_rate}% open rate`)
      })

      // Alert 3: Great performance
      const highOpen = campaigns.filter(c => c.report && c.report.open_rate > 35)
      highOpen.forEach(c => {
        newAlerts.push({
          id: `high_open_${c.campaign_id}`,
          type: "success",
          icon: "🎉",
          title: `Excellent Performance: Variant ${c.variant}`,
          description: `${c.segment_name} achieved ${c.report.open_rate}% open rate — well above the BFSI industry average of 18%!`,
          action: "View Analytics",
          path: "/analytics",
          time: new Date().toLocaleTimeString(),
          severity: "low"
        })
      })

      // Alert 4: AI recommends relaunch
      if (analysis?.should_relaunch) {
        newAlerts.push({
          id: "relaunch_recommended",
          type: "info",
          icon: "🔄",
          title: "AI Recommends Campaign Relaunch",
          description: analysis.relaunch_rationale || "Based on performance analysis, AI suggests launching an optimized campaign.",
          action: "Launch Optimized",
          path: "/launch",
          time: new Date().toLocaleTimeString(),
          severity: "medium"
        })
        sendBrowserNotification("🔄 AI Recommendation", "AI suggests relaunching your campaign with optimizations")
      }

      // Alert 5: No campaigns yet
      if (campaigns.length === 0) {
        newAlerts.push({
          id: "no_campaigns",
          type: "info",
          icon: "💡",
          title: "No Campaigns Launched Yet",
          description: "Get started by launching your first AI-powered email campaign. It takes less than 2 minutes!",
          action: "Launch First Campaign",
          path: "/launch",
          time: new Date().toLocaleTimeString(),
          severity: "low"
        })
      }

      // Alert 6: Click rate low
      const lowClick = campaigns.filter(c => c.report && c.report.click_rate < 2 && c.report.total_sent > 0)
      lowClick.forEach(c => {
        newAlerts.push({
          id: `low_click_${c.campaign_id}`,
          type: "warning",
          icon: "🖱️",
          title: `Low Click Rate: Variant ${c.variant}`,
          description: `${c.segment_name} has only ${c.report.click_rate}% click rate. Try a stronger CTA button or more compelling offer.`,
          action: "View Suggestions",
          path: "/suggestions",
          time: new Date().toLocaleTimeString(),
          severity: "medium"
        })
      })

      setAlerts(newAlerts)
    } catch (err) {
      console.error("Alerts error:", err)
    } finally {
      setLoading(false)
    }
  }

  const dismiss = (id) => setDismissed(prev => [...prev, id])
  const visibleAlerts = alerts.filter(a => !dismissed.includes(a.id))
  const highAlerts = visibleAlerts.filter(a => a.severity === "high")
  const mediumAlerts = visibleAlerts.filter(a => a.severity === "medium")
  const lowAlerts = visibleAlerts.filter(a => a.severity === "low")

  const typeStyle = {
    warning: { bg: "rgba(255,170,0,0.08)", border: "rgba(255,170,0,0.25)", color: "#ffaa00", dot: "#ffaa00" },
    danger: { bg: "rgba(255,68,68,0.08)", border: "rgba(255,68,68,0.25)", color: "#ff4444", dot: "#ff4444" },
    success: { bg: "rgba(0,255,136,0.08)", border: "rgba(0,255,136,0.25)", color: "#00ff88", dot: "#00ff88" },
    info: { bg: "rgba(0,170,255,0.08)", border: "rgba(0,170,255,0.25)", color: "#00aaff", dot: "#00aaff" }
  }

  const AlertCard = ({ alert }) => {
    const ts = typeStyle[alert.type]
    return (
      <div style={{ background: ts.bg, border: `1px solid ${ts.border}`, borderLeft: `3px solid ${ts.color}`, borderRadius: "10px", padding: "18px", marginBottom: "10px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
              <span style={{ fontSize: "18px" }}>{alert.icon}</span>
              <span style={{ fontSize: "13px", fontWeight: "700", color: ts.color }}>{alert.title}</span>
              <span style={{ fontSize: "9px", color: "#374151", marginLeft: "auto" }}>{alert.time}</span>
            </div>
            <p style={{ fontSize: "11px", color: "#6b7280", margin: "0 0 12px", lineHeight: "1.6" }}>{alert.description}</p>
            <div style={{ display: "flex", gap: "8px" }}>
              {alert.action && (
                <button onClick={() => window.location.href = alert.path} style={{ background: ts.color, color: "#000", border: "none", borderRadius: "6px", padding: "7px 16px", fontSize: "10px", fontWeight: "700", cursor: "pointer" }}>
                  {alert.action} →
                </button>
              )}
              <button onClick={() => dismiss(alert.id)} style={{ background: "transparent", color: "#4a5568", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "7px 16px", fontSize: "10px", cursor: "pointer" }}>
                Dismiss
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0f", color: "#e2e8f0", fontFamily: "'IBM Plex Mono', monospace", padding: "32px" }}>
      <div style={{ maxWidth: "800px", margin: "0 auto" }}>
        <button onClick={() => window.location.href = '/dashboard'} style={{ background: "transparent", color: "#4a5568", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "8px 16px", fontSize: "11px", cursor: "pointer", marginBottom: "24px" }}>← Dashboard</button>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "28px" }}>
          <div>
            <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>🚨 Smart Alerts</h1>
            <p style={{ fontSize: "12px", color: "#4a5568" }}>{visibleAlerts.length} active alerts · Refreshes every 15 seconds</p>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            {dismissed.length > 0 && (
              <button onClick={() => setDismissed([])} style={{ background: "transparent", color: "#4a5568", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "8px 14px", fontSize: "10px", cursor: "pointer" }}>
                Restore {dismissed.length} dismissed
              </button>
            )}
            <button
  onClick={() => {
    if (notifPermission === "granted") {
      setNotifPermission("denied")
      localStorage.setItem("notifications_disabled", "true")
    } else {
      localStorage.removeItem("notifications_disabled")
      requestNotificationPermission()
    }
  }}
  style={{
    background: notifPermission === "granted" ? "rgba(0,255,136,0.1)" : "rgba(255,68,68,0.1)",
    color: notifPermission === "granted" ? "#00ff88" : "#ff4444",
    border: `1px solid ${notifPermission === "granted" ? "rgba(0,255,136,0.3)" : "rgba(255,68,68,0.3)"}`,
    borderRadius: "6px", padding: "8px 16px", fontSize: "10px", fontWeight: "700", cursor: "pointer"
  }}
>
  {notifPermission === "granted" ? "🔔 Notifications ON — Click to Turn Off" : "🔕 Notifications OFF — Click to Turn On"}
</button>
          </div>
        </div>

        {/* Summary */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", marginBottom: "24px" }}>
          {[
            { label: "HIGH PRIORITY", count: highAlerts.length, color: "#ff4444" },
            { label: "MEDIUM PRIORITY", count: mediumAlerts.length, color: "#ffaa00" },
            { label: "LOW PRIORITY", count: lowAlerts.length, color: "#00aaff" }
          ].map((s, i) => (
            <div key={i} style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "8px", padding: "16px", textAlign: "center" }}>
              <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "8px" }}>{s.label}</div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: s.color }}>{s.count}</div>
            </div>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "60px", color: "#374151" }}>Checking for alerts...</div>
        ) : visibleAlerts.length === 0 ? (
          <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "60px", textAlign: "center" }}>
            <div style={{ fontSize: "40px", marginBottom: "12px" }}>✅</div>
            <div style={{ fontSize: "14px", color: "#00ff88", fontWeight: "700", marginBottom: "6px" }}>All Clear!</div>
            <div style={{ fontSize: "11px", color: "#4a5568" }}>No active alerts. Your campaigns are running smoothly.</div>
          </div>
        ) : (
          <div>
            {highAlerts.length > 0 && (
              <div style={{ marginBottom: "20px" }}>
                <div style={{ fontSize: "9px", color: "#ff4444", letterSpacing: "0.15em", marginBottom: "10px" }}>🔴 HIGH PRIORITY</div>
                {highAlerts.map(a => <AlertCard key={a.id} alert={a} />)}
              </div>
            )}
            {mediumAlerts.length > 0 && (
              <div style={{ marginBottom: "20px" }}>
                <div style={{ fontSize: "9px", color: "#ffaa00", letterSpacing: "0.15em", marginBottom: "10px" }}>🟡 MEDIUM PRIORITY</div>
                {mediumAlerts.map(a => <AlertCard key={a.id} alert={a} />)}
              </div>
            )}
            {lowAlerts.length > 0 && (
              <div style={{ marginBottom: "20px" }}>
                <div style={{ fontSize: "9px", color: "#00aaff", letterSpacing: "0.15em", marginBottom: "10px" }}>🔵 LOW PRIORITY</div>
                {lowAlerts.map(a => <AlertCard key={a.id} alert={a} />)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}