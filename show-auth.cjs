const fs = require('fs');
const content = fs.readFileSync('node_modules/@web3auth/auth/dist/auth.esm.js', 'utf8');
const lines = content.split('\n');
console.log(lines.slice(1000, 1100).join('\n'));
