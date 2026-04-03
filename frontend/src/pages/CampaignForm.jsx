import { useState } from "react"
import { campaignAPI } from "../services/campaignAPI"

export default function CampaignForm() {
  const [brief, setBrief] = useState("")
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState("")

  const exampleBrief = "Run email campaign for launching XDeposit offering 1% higher returns and 0.25% extra for female senior citizens."

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!brief.trim()) {
      setError("Campaign brief is required")
      return
    }

    setLoading(true)
    setError("")
    setResult(null)

    try {
      const response = await campaignAPI.createCampaign(brief)

      if (response.data.status === "started") {
        setResult({ 
          status: "started", 
          message: response.data.message 
        })
        console.log("✅ Campaign started successfully!")
      } else {
        setError(response.data.error || "Failed to create campaign")
      }
    } catch (err) {
      console.error("Campaign creation error:", err)
      setError("Network error. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-4xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            CampaignPilot AI
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            AI-Powered Email Campaign Automation System
          </p>
        </div>

        {/* Campaign Form Card */}
        <div className="bg-white rounded-xl shadow-lg p-8">
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Create New Campaign
            </h2>
            <p className="text-gray-600">
              Provide your campaign brief and let our AI agents handle the rest
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Campaign Brief Input */}
            <div>
              <label htmlFor="brief" className="block text-sm font-medium text-gray-700 mb-2">
                Campaign Brief
              </label>
              <div className="relative">
                <textarea
                  id="brief"
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder={exampleBrief}
                  rows={6}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
                  disabled={loading}
                />
                <div className="absolute bottom-3 right-3 text-gray-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 0L15 7.586V5a2 2 0 00-2-2h-2M5 5h14a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2V5z" />
                  </svg>
                </div>
              </div>
              <p className="mt-2 text-sm text-gray-500">
                Example: {exampleBrief}
              </p>
            </div>

            {/* Submit Button */}
            <div className="flex justify-center">
              <button
                type="submit"
                disabled={loading || !brief.trim()}
                className="bg-indigo-600 text-white px-8 py-3 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm transition-colors duration-200 flex items-center space-x-2"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Creating Campaign...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10v7H4v-7h9z" />
                    </svg>
                    Create Campaign
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mt-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex">
              <svg className="w-5 h-5 text-red-400 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-red-700">{error}</p>
            </div>
          </div>
        )}

        {/* Success Result */}
        {result && result.status === 'started' && (
          <div className="mt-6 bg-green-50 border border-green-200 rounded-lg p-6">
            <div className="flex">
              <svg className="w-6 h-6 text-green-500 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <h3 className="text-green-800 font-medium mb-2">
                  Campaign Started Successfully!
                </h3>
                <p className="text-green-700">
                  {result.message}
                </p>
                <p className="text-green-600 text-sm mt-2">
                  🔄 Your campaign is being processed by AI agents. Check the Approvals tab to review and approve generated campaigns.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
