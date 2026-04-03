# CampaignPilot AI - Email Campaign Optimization System

A full-stack AI-powered email campaign optimization system that automatically plans, generates, executes, and optimizes email marketing campaigns.

## 🚀 Features

### Core Features
- **AI-Powered Campaign Brief Analysis**: Extract structured data from natural language campaign briefs
- **Intelligent Strategy Generation**: Generate target segments, campaign goals, optimal send times, and key messaging
- **Automated Content Creation**: Generate compelling email subject lines and body content
- **Real-time API Integration**: Seamless backend-frontend communication

### Bonus Features (Hackathon-Ready)
- **A/B Testing**: Generate 2 subject lines and 2 email variants for testing
- **Performance Simulation**: Mock open rate and click rate predictions
- **AI Optimization Agent**: Improve campaign performance based on insights
- **Beautiful UI**: Modern, responsive interface with Tailwind CSS

## 🛠 Tech Stack

### Frontend
- **React (Vite)**: Modern, fast development environment
- **Tailwind CSS**: Utility-first CSS framework for beautiful UI
- **Axios**: HTTP client for API communication

### Backend
- **Node.js**: JavaScript runtime
- **Express.js**: Web framework
- **OpenRouter API**: AI model integration

### AI Model
- **meta-llama/llama-3.3-70b-instruct:free**: Advanced language model for content generation

## 📁 Project Structure

```
AI Campaign Optimizer/
├── backend/
│   ├── agents/                 # AI Agent System
│   │   ├── briefAgent.js      # Campaign brief analysis
│   │   ├── strategyAgent.js   # Strategy generation
│   │   ├── contentAgent.js    # Content generation & A/B testing
│   │   └── optimizerAgent.js  # Performance optimization
│   ├── controllers/
│   │   └── campaignController.js
│   ├── routes/
│   │   └── campaignRoutes.js
│   ├── utils/
│   │   └── llm.js            # OpenRouter API integration
│   ├── .env                  # Environment variables
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── Navbar.jsx
│   │   ├── pages/
│   │   │   └── CampaignForm.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vite.config.js
│   └── package.json
└── README.md
```

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn
- OpenRouter API key

### Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd "AI Campaign Optimizer"
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   ```

3. **Configure Environment Variables**
   Create a `.env` file in the backend directory:
   ```env
   OPENROUTER_API_KEY=your_openrouter_api_key_here
   PORT=5000
   ```

4. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   ```

5. **Start the Development Servers**

   - **Backend** (Terminal 1):
     ```bash
     cd backend
     npm run dev
     ```

   - **Frontend** (Terminal 2):
     ```bash
     cd frontend
     npm run dev
     ```

6. **Access the Application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:5000

## 📖 Usage

### Basic Campaign Generation
1. Enter your campaign brief in natural language
2. Click "Generate Campaign"
3. View the AI-generated strategy and content

### Advanced Features
- **Enable A/B Testing**: Generate 2 variants for testing
- **Enable AI Optimization**: Get performance predictions and optimization suggestions

### Example Campaign Brief
```
Run email campaign for launching XDeposit offering 1% higher returns and 0.25% extra for female senior citizens.
```

## 🔧 API Endpoints

### POST /api/campaign/create
Creates a new email campaign with AI-generated content.

**Request Body:**
```json
{
  "brief": "string",
  "enableABTest": "boolean",
  "enableOptimization": "boolean"
}
```

**Response:**
```json
{
  "strategy": {
    "target_segment": "string",
    "campaign_goal": "string",
    "best_send_time": "string",
    "subject_line_ideas": ["string"],
    "key_message_points": ["string"]
  },
  "content": {
    "subject_line": "string",
    "email_body": "string"
  },
  "ab_test_variants": {
    "variant_a": { "subject_line": "string", "email_body": "string" },
    "variant_b": { "subject_line": "string", "email_body": "string" }
  },
  "performance_simulation": {
    "open_rate": "number",
    "click_rate": "number",
    "projected_opens": "number",
    "projected_clicks": "number",
    "confidence_level": "string"
  },
  "optimization": {
    "optimized_strategy": {...},
    "optimized_content": {...},
    "optimization_suggestions": ["string"]
  }
}
```

### POST /api/campaign/optimize
Optimizes an existing campaign based on performance data.

## 🤖 AI Agent System

### Brief Analyzer Agent
- Extracts product, benefits, target audience, and goals from natural language
- Structures unstructured campaign briefs into actionable data

### Strategy Generator Agent
- Creates comprehensive email marketing strategy
- Optimizes for open rates and click rates
- Suggests optimal send times and messaging

### Content Generator Agent
- Generates compelling email copy
- Creates A/B test variants
- Ensures brand consistency and CTA inclusion

### Optimization Agent
- Simulates campaign performance
- Provides data-driven optimization suggestions
- Improves content based on predicted metrics

## 🎯 Key Features

### Smart Content Generation
- Financial product expertise
- Compliance-aware messaging
- Brand voice consistency

### Performance Insights
- Open rate predictions
- Click-through rate estimates
- Confidence scoring

### A/B Testing Support
- Variant generation
- Performance comparison
- Statistical significance

## 🔒 Security & Best Practices

- API key management through environment variables
- Input validation and sanitization
- Error handling and logging
- Request timeout management
- CORS configuration

## 🚀 Deployment

### Frontend (Vercel/Netlify)
```bash
cd frontend
npm run build
# Deploy dist/ folder
```

### Backend (Heroku/Railway)
```bash
cd backend
npm start
# Deploy with environment variables
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License.

## 🆘 Support

For issues and questions:
- Check the API documentation
- Review the error logs
- Verify environment configuration
- Test with the example campaign brief

## 🎉 Hackathon Tips

- **Focus on the AI Integration**: The core value is the AI-powered campaign generation
- **Demonstrate A/B Testing**: Show both variants and performance predictions
- **Highlight Optimization**: Emphasize the AI optimization suggestions
- **Use Real Data**: Test with actual financial product scenarios
- **Show the Full Flow**: From brief to optimized campaign

---

**Built with ❤️ for hackathon success**
