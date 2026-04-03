const http = require('http');

function getAllLogs() {
    const options = {
        hostname: 'localhost',
        port: 8000,
        path: '/api/logs',
        method: 'GET'
    };

    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    const data = JSON.parse(body);
                    resolve(data);
                } catch (e) {
                    reject(e);
                }
            });
        });

        req.on('error', reject);
        req.end();
    });
}

getAllLogs().then(logs => {
    console.log(`📋 Total logs: ${logs.logs.length}`);
    console.log('📊 Agent Summary:');
    
    const agentCounts = {};
    logs.logs.forEach(log => {
        agentCounts[log.agent] = (agentCounts[log.agent] || 0) + 1;
    });
    
    Object.entries(agentCounts).forEach(([agent, count]) => {
        console.log(`  ${agent}: ${count} logs`);
    });
    
    console.log('\n🔍 Recent Activity:');
    logs.logs.slice(-10).forEach(log => {
        console.log(`[${log.timestamp}] [${log.agent}] ${log.message}`);
    });
    
    // Look for errors
    const errors = logs.logs.filter(log => log.message.includes('❌'));
    if (errors.length > 0) {
        console.log('\n❌ Errors Found:');
        errors.forEach(error => {
            console.log(`  [${error.timestamp}] [${error.agent}] ${error.message}`);
        });
    }
    
}).catch(err => console.error('Error:', err.message));
