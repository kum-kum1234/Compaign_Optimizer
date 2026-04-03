import { useState, useEffect } from "react"

export default function Scheduler() {
  const [scheduled, setScheduled] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [selectedDate, setSelectedDate] = useState(null)
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [form, setForm] = useState({ brief: "", date: "", time: "10:00", segment: "senior_citizens" })
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem("scheduled_campaigns") || "[]")
    setScheduled(stored)
  }, [])

  const saveScheduled = (items) => {
    setScheduled(items)
    localStorage.setItem("scheduled_campaigns", JSON.stringify(items))
  }

  const handleSchedule = (e) => {
    e.preventDefault()
    const newItem = {
      id: Date.now(),
      brief: form.brief,
      date: form.date,
      time: form.time,
      segment: form.segment,
      status: "scheduled",
      createdAt: new Date().toISOString()
    }
    const updated = [...scheduled, newItem]
    saveScheduled(updated)
    setShowForm(false)
    setForm({ brief: "", date: "", time: "10:00", segment: "senior_citizens" })
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  const deleteScheduled = (id) => {
    saveScheduled(scheduled.filter(s => s.id !== id))
  }

  // Calendar logic
  const getDaysInMonth = (date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    return { firstDay, daysInMonth }
  }

  const { firstDay, daysInMonth } = getDaysInMonth(currentMonth)
  const today = new Date()

  const getScheduledForDay = (day) => {
    const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    return scheduled.filter(s => s.date === dateStr)
  }

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  const segmentOptions = [
    { value: "senior_citizens", label: "Senior Citizens" },
    { value: "female_customers", label: "Female Customers" },
    { value: "young_professionals", label: "Young Professionals" },
    { value: "high_net_worth", label: "High Net Worth" },
    { value: "all_customers", label: "All Customers" }
  ]

  const inputStyle = { width: "100%", background: "#0a0a0f", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "10px 12px", color: "#e2e8f0", fontSize: "12px", fontFamily: "inherit", outline: "none", boxSizing: "border-box" }

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0f", color: "#e2e8f0", fontFamily: "'IBM Plex Mono', monospace", padding: "32px" }}>
      <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
        <button onClick={() => window.location.href = '/dashboard'} style={{ background: "transparent", color: "#4a5568", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "8px 16px", fontSize: "11px", cursor: "pointer", marginBottom: "24px" }}>← Dashboard</button>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "28px" }}>
          <div>
            <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>📅 Campaign Scheduler</h1>
            <p style={{ fontSize: "12px", color: "#4a5568" }}>Plan and schedule campaigns in advance</p>
          </div>
          <button onClick={() => setShowForm(!showForm)} style={{ background: "#00ff88", color: "#000", border: "none", borderRadius: "8px", padding: "10px 20px", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>
            {showForm ? "✕ Cancel" : "+ Schedule Campaign"}
          </button>
        </div>

        {saved && (
          <div style={{ background: "rgba(0,255,136,0.08)", border: "1px solid rgba(0,255,136,0.2)", borderRadius: "8px", padding: "12px 16px", marginBottom: "16px", fontSize: "12px", color: "#00ff88" }}>
            ✅ Campaign scheduled successfully!
          </div>
        )}

        {/* Schedule Form */}
        {showForm && (
          <div style={{ background: "#0d0d14", border: "1px solid rgba(0,255,136,0.2)", borderRadius: "10px", padding: "24px", marginBottom: "20px" }}>
            <div style={{ fontSize: "9px", color: "#00ff88", letterSpacing: "0.15em", marginBottom: "16px" }}>NEW SCHEDULED CAMPAIGN</div>
            <form onSubmit={handleSchedule}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
                <div>
                  <label style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", display: "block", marginBottom: "6px" }}>SEND DATE</label>
                  <input type="date" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} required style={inputStyle} min={new Date().toISOString().split("T")[0]} />
                </div>
                <div>
                  <label style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", display: "block", marginBottom: "6px" }}>SEND TIME (IST)</label>
                  <input type="time" value={form.time} onChange={e => setForm(p => ({ ...p, time: e.target.value }))} required style={inputStyle} />
                </div>
                <div>
                  <label style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", display: "block", marginBottom: "6px" }}>TARGET SEGMENT</label>
                  <select value={form.segment} onChange={e => setForm(p => ({ ...p, segment: e.target.value }))} style={inputStyle}>
                    {segmentOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ marginBottom: "16px" }}>
                <label style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", display: "block", marginBottom: "6px" }}>CAMPAIGN BRIEF</label>
                <textarea rows={3} value={form.brief} onChange={e => setForm(p => ({ ...p, brief: e.target.value }))} required placeholder="Describe your campaign..." style={{ ...inputStyle, resize: "vertical" }} />
              </div>
              <button type="submit" style={{ background: "#00ff88", color: "#000", border: "none", borderRadius: "8px", padding: "12px 24px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>
                📅 Schedule Campaign
              </button>
            </form>
          </div>
        )}

        {/* Calendar */}
        <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "22px", marginBottom: "20px" }}>
          {/* Calendar Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}
              style={{ background: "transparent", color: "#6b7280", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "6px 12px", cursor: "pointer", fontSize: "12px" }}>‹</button>
            <div style={{ fontSize: "14px", fontWeight: "700", color: "#fff" }}>
              {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
            </div>
            <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}
              style={{ background: "transparent", color: "#6b7280", border: "1px solid #1a1a2e", borderRadius: "6px", padding: "6px 12px", cursor: "pointer", fontSize: "12px" }}>›</button>
          </div>

          {/* Day Names */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px", marginBottom: "8px" }}>
            {dayNames.map(d => (
              <div key={d} style={{ textAlign: "center", fontSize: "9px", color: "#4a5568", letterSpacing: "0.1em", padding: "6px 0" }}>{d}</div>
            ))}
          </div>

          {/* Calendar Days */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px" }}>
            {Array(firstDay).fill(null).map((_, i) => <div key={`empty-${i}`} />)}
            {Array(daysInMonth).fill(null).map((_, i) => {
              const day = i + 1
              const isToday = today.getDate() === day && today.getMonth() === currentMonth.getMonth() && today.getFullYear() === currentMonth.getFullYear()
              const dayScheduled = getScheduledForDay(day)
              const hasCampaign = dayScheduled.length > 0

              return (
                <div
                  key={day}
                  onClick={() => {
                    const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
                    setForm(p => ({ ...p, date: dateStr }))
                    setShowForm(true)
                  }}
                  style={{
                    padding: "8px 4px", borderRadius: "6px", textAlign: "center", cursor: "pointer",
                    background: isToday ? "rgba(0,255,136,0.15)" : hasCampaign ? "rgba(0,170,255,0.1)" : "transparent",
                    border: isToday ? "1px solid rgba(0,255,136,0.4)" : hasCampaign ? "1px solid rgba(0,170,255,0.3)" : "1px solid transparent",
                    transition: "all 0.15s"
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"}
                  onMouseLeave={e => e.currentTarget.style.background = isToday ? "rgba(0,255,136,0.15)" : hasCampaign ? "rgba(0,170,255,0.1)" : "transparent"}
                >
                  <div style={{ fontSize: "12px", color: isToday ? "#00ff88" : "#9ca3af", fontWeight: isToday ? "700" : "400" }}>{day}</div>
                  {hasCampaign && (
                    <div style={{ marginTop: "3px" }}>
                      {dayScheduled.slice(0, 2).map((_, idx) => (
                        <div key={idx} style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#00aaff", margin: "1px auto" }} />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div style={{ display: "flex", gap: "16px", marginTop: "16px", paddingTop: "16px", borderTop: "1px solid #1a1a2e" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <div style={{ width: "10px", height: "10px", borderRadius: "2px", background: "rgba(0,255,136,0.15)", border: "1px solid rgba(0,255,136,0.4)" }} />
              <span style={{ fontSize: "9px", color: "#4a5568" }}>Today</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <div style={{ width: "10px", height: "10px", borderRadius: "2px", background: "rgba(0,170,255,0.1)", border: "1px solid rgba(0,170,255,0.3)" }} />
              <span style={{ fontSize: "9px", color: "#4a5568" }}>Has campaign</span>
            </div>
            <span style={{ fontSize: "9px", color: "#374151", marginLeft: "auto" }}>Click any date to schedule</span>
          </div>
        </div>

        {/* Scheduled List */}
        <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e", borderRadius: "10px", padding: "22px" }}>
          <div style={{ fontSize: "9px", color: "#4a5568", letterSpacing: "0.15em", marginBottom: "16px" }}>
            SCHEDULED CAMPAIGNS ({scheduled.length})
          </div>

          {scheduled.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px", color: "#374151", fontSize: "12px" }}>
              No scheduled campaigns yet. Click "+ Schedule Campaign" to plan ahead.
            </div>
          ) : (
            scheduled.sort((a, b) => new Date(a.date + " " + a.time) - new Date(b.date + " " + b.time)).map(item => {
              const isPast = new Date(item.date + " " + item.time) < new Date()
              return (
                <div key={item.id} style={{ background: "#0a0a0f", border: `1px solid ${isPast ? "#1a1a2e" : "rgba(0,170,255,0.2)"}`, borderRadius: "8px", padding: "14px", marginBottom: "10px", opacity: isPast ? 0.5 : 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                        <span style={{ fontSize: "9px", padding: "2px 8px", background: isPast ? "rgba(100,100,100,0.2)" : "rgba(0,170,255,0.1)", color: isPast ? "#4a5568" : "#00aaff", borderRadius: "4px" }}>
                          {isPast ? "past" : "scheduled"}
                        </span>
                        <span style={{ fontSize: "12px", fontWeight: "700", color: "#e2e8f0" }}>
                          {item.date} at {item.time} IST
                        </span>
                      </div>
                      <div style={{ fontSize: "10px", color: "#6b7280", marginBottom: "4px" }}>
                        Segment: {segmentOptions.find(s => s.value === item.segment)?.label}
                      </div>
                      <div style={{ fontSize: "10px", color: "#4a5568", fontStyle: "italic" }}>
                        "{item.brief.substring(0, 80)}..."
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexShrink: 0, marginLeft: "16px" }}>
                      {!isPast && (
                        <button
                          onClick={() => { window.location.href = `/launch?brief=${encodeURIComponent(item.brief)}` }}
                          style={{ background: "#00ff88", color: "#000", border: "none", borderRadius: "5px", padding: "6px 12px", fontSize: "9px", fontWeight: "700", cursor: "pointer" }}
                        >Launch Now</button>
                      )}
                      <button onClick={() => deleteScheduled(item.id)} style={{ background: "transparent", color: "#ff4444", border: "1px solid rgba(255,68,68,0.3)", borderRadius: "5px", padding: "6px 12px", fontSize: "9px", cursor: "pointer" }}>Delete</button>
                    </div>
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