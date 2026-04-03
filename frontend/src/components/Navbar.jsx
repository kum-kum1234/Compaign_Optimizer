export default function Navbar(){
  return (
    <nav className="bg-gray-900 text-white py-4 px-6 shadow-lg">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-lg">CP</span>
          </div>
          <h1 className="text-xl font-bold">CampaignPilot AI</h1>
        </div>
        <div className="text-sm text-gray-300">
          Email Campaign Optimization System
        </div>
      </div>
    </nav>
  )
}