const axios = require('axios');
require('dotenv').config();

async function listModels() {
    console.log('🔍 Listing available Gemini models...');
    
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.log('❌ No Gemini API key found');
        return;
    }
    
    try {
        const url = `https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`;
        
        const response = await axios.get(url, { timeout: 30000 });
        
        console.log('✅ Available models:');
        response.data.models.forEach(model => {
            console.log(`  - ${model.name} (${model.displayName})`);
            console.log(`    Supported methods: ${model.supportedGenerationMethods?.join(', ') || 'None'}`);
        });
        
    } catch (error) {
        console.log('❌ Failed to list models:');
        console.log('  Status:', error.response?.status);
        console.log('  Message:', error.response?.data?.error?.message || error.message);
    }
}

listModels();
