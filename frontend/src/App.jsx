import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom"
import Dashboard from "./pages/Dashboard"
import CampaignInput from "./pages/CampaignInput"
import Approvals from "./pages/Approvals"
import Analytics from "./pages/Analytics"
import AgentLogs from "./pages/Agentlogs"
import Config from "./pages/Config"
import Alerts from "./pages/Alerts"
import Scheduler from "./pages/Scheduler"
import PerformanceTracker from "./pages/PerformanceTracker"

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/launch" element={<CampaignInput />} />
        <Route path="/approvals" element={<Approvals />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/logs" element={<AgentLogs />} />
        <Route path="/config" element={<Config />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/scheduler" element={<Scheduler />} />
        <Route path="/performance" element={<PerformanceTracker />} />
      </Routes>
    </Router>
  )
}

export default App