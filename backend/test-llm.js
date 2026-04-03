const axios = require('axios');
require('dotenv').config();

async function testLLM() {
    console.log('🤖 Testing Gemini API...');
    
    const apiKey = process.env.GEMINI_API_KEY;
    console.log('🔑 API Key configured:', !!apiKey);
    
    if (!apiKey) {
        console.log('❌ No Gemini API key found in .env');
        return false;
    }
    
    try {
        const url = `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
        
        const payload = { 
            contents: [{ 
                parts: [{ 
                    text: "Respond with only: {\"status\":\"ok\",\"message\":\"Gemini is working\"}" 
                }] 
            }] 
        };

        console.log('📡 Sending request to Gemini...');
        const response = await axios.post(url, payload, { 
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json'
            }
        });

        console.log('✅ Response status:', response.status);
        
        if (response.status === 200 && response.data.candidates) {
            let result = response.data.candidates[0].content.parts[0].text.trim();
            // Remove markdown code blocks
            result = result.replace(/```json/g, '').replace(/```/g, '').trim();
            
            console.log('📝 Response:', result);
            
            try {
                const parsed = JSON.parse(result);
                console.log('✅ LLM is working correctly!');
                return true;
            } catch (e) {
                console.log('⚠️ LLM responded but not valid JSON:', result);
                return false;
            }
        } else {
            console.log('❌ Unexpected response format:', response.data);
            return false;
        }
        
    } catch (error) {
        console.log('❌ LLM Test Failed:');
        console.log('  Status:', error.response?.status);
        console.log('  Message:', error.response?.data?.error?.message || error.message);
        
        if (error.response?.status === 403) {
            console.log('  🔑 This might be an invalid API key');
        } else if (error.response?.status === 429) {
            console.log('  ⏰ Rate limit exceeded');
        } else if (error.code === 'ECONNREFUSED') {
            console.log('  🌐 Network connection failed');
        }
        
        return false;
    }
}

testLLM().then(working => {
    console.log('\n🎯 Final Result:', working ? '✅ LLM Working' : '❌ LLM Not Working');
}).catch(err => {
    console.error('💥 Test crashed:', err.message);
});
