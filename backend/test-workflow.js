const http = require('http');

async function testCampaign() {
    const data = JSON.stringify({
        brief: 'Launch XDeposit for senior citizens with 8% higher returns and 5% extra for female customers'
    });

    const options = {
        hostname: 'localhost',
        port: 8000,
        path: '/api/campaign/start',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(data)
        }
    };

    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    const response = JSON.parse(body);
                    console.log('✅ Campaign started:', response);
                    resolve(response);
                } catch (e) {
                    console.error('❌ Parse error:', e.message);
                    reject(e);
                }
            });
        });

        req.on('error', reject);
        req.write(data);
        req.end();
    });
}

async function testApprovals() {
    const options = {
        hostname: 'localhost',
        port: 8000,
        path: '/api/approvals',
        method: 'GET'
    };

    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    const response = JSON.parse(body);
                    console.log('✅ Approvals:', response.approvals?.length || 0, 'campaigns pending');
                    resolve(response);
                } catch (e) {
                    console.error('❌ Parse error:', e.message);
                    reject(e);
                }
            });
        });

        req.on('error', reject);
        req.end();
    });
}

async function runTests() {
    console.log('🧪 Testing CampaignX Multi-Agent System...');
    
    try {
        // Test 1: Start campaign
        console.log('\n1️⃣ Starting campaign...');
        await testCampaign();
        
        // Wait a bit for processing
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Test 2: Check approvals
        console.log('\n2️⃣ Checking approvals...');
        await testApprovals();
        
        console.log('\n✅ All tests completed successfully!');
        
    } catch (error) {
        console.error('\n❌ Test failed:', error.message);
    }
}

runTests();
