const fs = require('fs');
const content = fs.readFileSync('dist-test/test-web3auth.js', 'utf8');
const lines = content.split('\n');
console.log(lines.slice(31990, 32068).join('\n'));
