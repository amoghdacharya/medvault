const fs = require('fs');
const lines = fs.readFileSync('web3-binds.txt', 'utf8').split('\n');
console.log(lines.slice(0, 15).join('\n'));
