import http from 'http';

const loginData = JSON.stringify({ email: 'admin@dental.clinic', password: 'Admin@1234' });

const loginReq = http.request(
  {
    hostname: 'localhost',
    port: 3000,
    path: '/api/v1/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(loginData) }
  },
  (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      const token = JSON.parse(data).accessToken;
      http.get('http://localhost:3000/api/v1/staff?role=DENTIST&isActive=true', { headers: { Authorization: `Bearer ${token}` } }, (res2) => {
        let data2 = '';
        res2.on('data', chunk => data2 += chunk);
        res2.on('end', () => console.log('Response:', data2));
      });
    });
  }
);
loginReq.write(loginData);
loginReq.end();
