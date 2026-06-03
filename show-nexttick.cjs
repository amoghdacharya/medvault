const fs = require('fs');
const bindsList = fs.readFileSync('web3-binds.txt', 'utf8').split('\n');
const processNextTickBinds = bindsList.filter(l => l.includes('nextTick'));
fs.writeFileSync('nexttick-binds.txt', processNextTickBinds.map(l => l.substring(0, 100)).join('\n'));
