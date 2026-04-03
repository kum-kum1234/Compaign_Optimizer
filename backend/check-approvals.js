const http = require('http');

function checkApprovals() {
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
                    const data = JSON.parse(body);
                    console.log('Pending approvals:', data.approvals.length);
                    if (data.approvals.length > 0) {
                        console.log('First approval:');
                        console.log(JSON.stringify(data.approvals[0], null, 2));
                    }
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

checkApprovals().catch(err => console.error('Error:', err.message));
