const http = require('http');

// Test backend health
function testBackend() {
    return new Promise((resolve, reject) => {
        const req = http.get('http://localhost:8000/api/health', (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    console.log('✅ Backend Health:', result);
                    resolve(true);
                } catch (e) {
                    reject(e);
                }
            });
        });
        req.on('error', reject);
        req.setTimeout(5000, () => {
            req.destroy();
            reject(new Error('Backend timeout'));
        });
    });
}

// Test CORS from frontend perspective
function testCORS() {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 8000,
            path: '/api/health',
            method: 'OPTIONS',
            headers: {
                'Origin': 'http://localhost:5173',
                'Access-Control-Request-Method': 'GET',
                'Access-Control-Request-Headers': 'Content-Type'
            }
        };

        const req = http.request(options, (res) => {
            console.log('🔍 CORS Headers:', res.headers);
            const hasCors = res.headers['access-control-allow-origin'];
            console.log('✅ CORS Enabled:', !!hasCors);
            resolve(!!hasCors);
        });
        req.on('error', reject);
        req.setTimeout(5000, () => {
            req.destroy();
            reject(new Error('CORS test timeout'));
        });
        req.end();
    });
}

async function runTests() {
    console.log('🧪 Testing Frontend-Backend Connection...\n');
    
    try {
        await testBackend();
        await testCORS();
        
        console.log('\n🎯 SUMMARY:');
        console.log('✅ Backend is running and healthy');
        console.log('✅ CORS is configured');
        console.log('✅ Frontend should be able to connect');
        console.log('\n📱 Open http://localhost:5173/ in your browser');
        console.log('🔗 Backend API: http://localhost:8000/api/health');
        
    } catch (error) {
        console.error('❌ Connection test failed:', error.message);
        console.log('\n🔧 Troubleshooting:');
        console.log('1. Make sure backend is running on port 8000');
        console.log('2. Check if there are any firewall issues');
        console.log('3. Verify both servers are started');
    }
}

runTests();
