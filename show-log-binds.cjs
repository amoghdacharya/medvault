const fs = require('fs');
const lines = fs.readFileSync('web3-binds.txt', 'utf8').split('\n');
let res = [];
lines.forEach(line => {
  if (line.includes('console.log') || line.includes('log.bind') || line.includes('warn.bind') || line.includes('error.bind') || line.includes('console')) {
    res.push(line);
  }
});
fs.writeFileSync('log-binds.txt', res.join('\n'));
