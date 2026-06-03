const fs = require('fs');
const lines = fs.readFileSync('binds.txt', 'utf8').split('\n');
console.log(lines.slice(30, 90).join('\n'));
