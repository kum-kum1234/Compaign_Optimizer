import { useState, useEffect } from "react"
import { campaignAPI } from "../services/campaignAPI"

export default function Config() {
  const [campaignxKey, setCampaignxKey] = useState("")
  const [geminiKey, setGeminiKey] = useState("")
  const [status, setStatus] = useState(null)
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchStatus()
  }, [])

  const fetchStatus = async () => {
    try {
      const res = await campaignAPI.getConfigStatus()
      setStatus(res.data)
    } catch (err) {
      console.error("Config status error:", err)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!campaignxKey.trim() || !geminiKey.trim()) {
      setMessage("❌ Both API keys are required")
      return
    }
    try {
      setLoading(true)
      await campaignAPI.setConfig(campaignxKey, geminiKey)
      setMessage("✅ API keys configured successfully!")
      await fetchStatus()
    } catch (err) {
      setMessage("❌ Failed to save configuration")
    } finally {
      setLoading(false)
      setTimeout(() => setMessage(""), 4000)
    }
  }

  const inputStyle = {
    width: "100%", background: "#0a0a0f", border: "1px solid #1a1a2e",
    borderRadius: "6px", padding: "12px", color: "#e2e8f0",
    fontSize: "12px", fontFamily: "inherit", outline: "none",
    boxSizing: "border-box"
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0f", color: "#e2e8f0", fontFamily: "'IBM Plex Mono', monospace", padding: "32px" }}>
      <div style={{ maxWidth: "600px", margin: "0 auto" }}>
        <button onClick={() => window.location.href = '/dashboard'} style={{ background: "transparent", color: "#4a5568", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "8px 16px", fontSize: "11px", cursor: "pointer", marginBottom: "24px" }}>← Dashboard</button>

        <div style={{ marginBottom: "28px" }}>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>○ Config</h1>
          <p style={{ fontSize: "12px", color: "#4a5568" }}>Manage API keys and system configuration</p>
        </div>

        {/* Status */}
        {status && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "20px" }}>
            {[
              { label: "CAMPAIGNX API", ok: status.campaignx_configured },
              { label: "GEMINI LLM", ok: status.gemini_configured }
            ].map((s, i) => (
              <div key={i} style={{ background: "#0d0d14", border: `1px solid ${s.ok ? "rgba(0,255,136,0.2)" : "rgba(255,68,68,0.2)"}`, borderRadius: "8px", padding: "16px", textAlign: "center" }}>
                <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "8px" }}>{s.label}</div>
                <div style={{ fontSize: "16px", fontWeight: "800", color: s.ok ? "#00ff88" : "#ff4444" }}>
                  {s.ok ? "✓ Configured" : "✗ Missing"}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Form */}
        <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "24px" }}>
          <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "20px" }}>API CONFIGURATION</div>

          <form onSubmit={handleSave}>
            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", display: "block", marginBottom: "8px" }}>CAMPAIGNX API KEY</label>
              <input
                type="password"
                value={campaignxKey}
                onChange={(e) => setCampaignxKey(e.target.value)}
                placeholder="nX6d7_..."
                style={inputStyle}
              />
              <div style={{ fontSize: "9px", color: "#374151", marginTop: "4px" }}>Get from campaignx.inxiteout.ai</div>
            </div>

            <div style={{ marginBottom: "24px" }}>
              <label style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", display: "block", marginBottom: "8px" }}>GEMINI API KEY</label>
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                style={inputStyle}
              />
              <div style={{ fontSize: "9px", color: "#374151", marginTop: "4px" }}>Get from aistudio.google.com/app/apikey</div>
            </div>

            {message && (
              <div style={{ padding: "10px 14px", background: message.includes("✅") ? "rgba(0,255,136,0.08)" : "rgba(255,68,68,0.08)", border: `1px solid ${message.includes("✅") ? "rgba(0,255,136,0.2)" : "rgba(255,68,68,0.2)"}`, borderRadius: "6px", fontSize: "11px", color: message.includes("✅") ? "#00ff88" : "#ff4444", marginBottom: "16px" }}>
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{ width: "100%", background: "#00ff88", color: "#000", border: "none", borderRadius: "8px", padding: "14px", fontSize: "13px", fontWeight: "700", cursor: "pointer", letterSpacing: "0.05em" }}
            >
              {loading ? "Saving..." : "💾 Save Configuration"}
            </button>
          </form>
        </div>

        {/* Info */}
        <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px", marginTop: "16px" }}>
          <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "12px" }}>SYSTEM INFO</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {[
              { label: "Backend URL", value: "http://localhost:8000" },
              { label: "LLM Model", value: "gemini-2.0-flash" },
              { label: "CampaignX API", value: "campaignx.inxiteout.ai" },
              { label: "Rate Limit", value: "15 req/min (free tier)" }
            ].map((item, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                <span style={{ color: "#4a5568" }}>{item.label}</span>
                <span style={{ color: "#6b7280" }}>{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}