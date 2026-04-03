const axios = require('axios');

async function testServer() {
    try {
        console.log('Testing server...');
        const response = await axios.get('http://localhost:8000/api/health');
        console.log('✅ Server is working!');
        console.log('Response:', response.data);
    } catch (error) {
        console.error('❌ Server error:', error.message);
        if (error.code === 'ECONNREFUSED') {
            console.log('Server is not running or port is blocked');
        }
    }
}

testServer();
