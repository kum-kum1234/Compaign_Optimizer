import axios from "axios"

const API = axios.create({
  baseURL: "http://localhost:5000/api",
  timeout: 30000, // 30 second timeout for AI processing
  headers: {
    "Content-Type": "application/json"
  }
})

// Add error handling
API.interceptors.response.use(
  response => response,
  error => {
    console.error("API Error:", error)
    return Promise.reject(error)
  }
)

export const createCampaign = (data) => API.post("/campaign/create", data)
export const optimizeCampaign = (data) => API.post("/campaign/optimize", data)