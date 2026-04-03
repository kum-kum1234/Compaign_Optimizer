import { useState, useEffect } from "react"
import { campaignAPI } from "../services/campaignAPI"

export default function Approvals() {
  const [approvals, setApprovals] = useState([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")

  useEffect(() => {
    fetchApprovals()
    const interval = setInterval(fetchApprovals, 8000)
    return () => clearInterval(interval)
  }, [])

  const fetchApprovals = async () => {
    try {
      const res = await campaignAPI.getApprovals()
      const all = res.data.approvals || []
      // Deduplicate
      const unique = all.filter((a, i, self) => i === self.findIndex(b => b.approval_id === a.approval_id))
      setApprovals(unique)
    } catch (err) {
      console.error("Fetch approvals error:", err)
    }
  }

  const handleApprove = async (approvalId) => {
    try {
      setLoading(true)
      const res = await campaignAPI.approveCampaign(approvalId)
      if (res.data.status === "sent") {
        setMessage("✅ Campaign approved and sent!")
        await fetchApprovals()
      }
    } catch (err) {
      setMessage("❌ Error approving campaign")
    } finally {
      setLoading(false)
      setTimeout(() => setMessage(""), 3000)
    }
  }

  const handleReject = async (approvalId) => {
    try {
      setLoading(true)
      await campaignAPI.rejectCampaign(approvalId)
      setMessage("Campaign rejected")
      await fetchApprovals()
    } catch (err) {
      setMessage("❌ Error rejecting campaign")
    } finally {
      setLoading(false)
      setTimeout(() => setMessage(""), 3000)
    }
  }

  const pending = approvals.filter(a => a.status === "pending")
  const approved = approvals.filter(a => a.status === "approved")
  const rejected = approvals.filter(a => a.status === "rejected")

  const pageStyle = { minHeight: "100vh", background: "#0a0a0f", color: "#e2e8f0", fontFamily: "'IBM Plex Mono', monospace", padding: "32px" }
  const cardStyle = { background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "20px", marginBottom: "16px" }
  const labelStyle = { fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "16px", display: "block" }

  return (
    <div style={pageStyle}>
      <div style={{ maxWidth: "900px", margin: "0 auto" }}>
        <button onClick={() => window.location.href = '/dashboard'} style={{ background: "transparent", color: "#4a5568", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "8px 16px", fontSize: "11px", cursor: "pointer", marginBottom: "24px" }}>← Dashboard</button>

        <div style={{ marginBottom: "28px" }}>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>+ Approvals</h1>
          <p style={{ fontSize: "12px", color: "#4a5568" }}>Review and approve AI-generated campaigns before sending</p>
        </div>

        {message && (
          <div style={{ padding: "12px 16px", background: "rgba(0,255,136,0.08)", border: "1px solid rgba(0,255,136,0.2)", borderRadius: "8px", fontSize: "12px", color: "#00ff88", marginBottom: "16px" }}>
            {message}
          </div>
        )}

        {/* Pending */}
        <div style={cardStyle}>
          <span style={labelStyle}>PENDING APPROVALS ({pending.length})</span>
          {pending.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px", color: "#374151", fontSize: "12px" }}>No pending approvals</div>
          ) : (
            pending.map((approval) => (
              <div key={approval.approval_id} style={{ background: "#0a0a0f", border: "1px solid rgba(255,170,0,0.2)", borderRadius: "8px", padding: "16px", marginBottom: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: "700", color: approval.variant === "A" ? "#00aaff" : "#00ff88" }}>
                      Variant {approval.variant} — {approval.segment_name}
                    </div>
                    <div style={{ fontSize: "10px", color: "#4a5568", marginTop: "3px" }}>
                      {approval.customer_ids?.length || 0} customers · Send: {approval.send_time}
                    </div>
                  </div>
                  <span style={{ fontSize: "9px", padding: "3px 10px", background: "rgba(255,170,0,0.1)", color: "#ffaa00", border: "1px solid rgba(255,170,0,0.2)", borderRadius: "4px" }}>pending</span>
                </div>

                <div style={{ marginBottom: "10px" }}>
                  <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "6px" }}>SUBJECT</div>
                  <div style={{ background: "#0d0d14", borderRadius: "6px", padding: "10px", fontSize: "12px", color: "#e2e8f0", fontWeight: "600" }}>{approval.subject}</div>
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", marginBottom: "6px" }}>EMAIL BODY</div>
                  <div
                    style={{ background: "#0d0d14", borderRadius: "6px", padding: "10px", fontSize: "11px", color: "#9ca3af", maxHeight: "120px", overflowY: "auto" }}
                    dangerouslySetInnerHTML={{ __html: approval.body }}
                  />
                </div>

                <div style={{ display: "flex", gap: "10px" }}>
                  <button onClick={() => handleApprove(approval.approval_id)} disabled={loading} style={{ background: "#00ff88", color: "#000", border: "none", borderRadius: "6px", padding: "10px 20px", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>
                    {loading ? "⏳" : "✅ Approve & Send"}
                  </button>
                  <button onClick={() => handleReject(approval.approval_id)} disabled={loading} style={{ background: "transparent", color: "#ff4444", border: "1px solid rgba(255,68,68,0.3)", borderRadius: "6px", padding: "10px 20px", fontSize: "11px", cursor: "pointer" }}>
                    ❌ Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Approved */}
        {approved.length > 0 && (
          <div style={cardStyle}>
            <span style={labelStyle}>APPROVED ({approved.length})</span>
            {approved.map((a) => (
              <div key={a.approval_id} style={{ background: "#0a0a0f", border: "1px solid rgba(0,255,136,0.15)", borderRadius: "8px", padding: "12px", marginBottom: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: "12px", color: "#e2e8f0" }}>Variant {a.variant} — {a.segment_name}</div>
                  <div style={{ fontSize: "10px", color: "#4a5568" }}>{a.subject?.substring(0, 50)}...</div>
                </div>
                <span style={{ fontSize: "9px", color: "#00ff88", background: "rgba(0,255,136,0.1)", padding: "3px 10px", borderRadius: "4px" }}>✓ sent</span>
              </div>
            ))}
          </div>
        )}

        {/* Rejected */}
        {rejected.length > 0 && (
          <div style={cardStyle}>
            <span style={labelStyle}>REJECTED ({rejected.length})</span>
            {rejected.map((a) => (
              <div key={a.approval_id} style={{ background: "#0a0a0f", border: "1px solid rgba(255,68,68,0.15)", borderRadius: "8px", padding: "12px", marginBottom: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: "12px", color: "#e2e8f0" }}>Variant {a.variant} — {a.segment_name}</div>
                  <div style={{ fontSize: "10px", color: "#4a5568" }}>{a.subject?.substring(0, 50)}...</div>
                </div>
                <span style={{ fontSize: "9px", color: "#ff4444", background: "rgba(255,68,68,0.1)", padding: "3px 10px", borderRadius: "4px" }}>✗ rejected</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}