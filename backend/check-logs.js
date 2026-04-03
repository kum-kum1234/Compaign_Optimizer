const http = require('http');

function getLogs() {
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
                    const response = JSON.parse(body);
                    resolve(response);
                } catch (e) {
                    reject(e);
                }
            });
        });

        req.on('error', reject);
        req.end();
    });
}

getLogs().then(logs => {
    console.log('📋 Recent logs:');
    logs.logs.slice(-10).forEach(log => {
        console.log(`[${log.timestamp}] [${log.agent}] ${log.message}`);
        if (log.data) {
            console.log(`   Data:`, JSON.stringify(log.data, null, 2));
        }
    });
}).catch(err => {
    console.error('❌ Error fetching logs:', err.message);
});
