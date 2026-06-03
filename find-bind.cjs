const fs = require('fs');
const content = fs.readFileSync('dist-test/test-web3auth.js', 'utf8');
const lines = content.split('\n');
lines.forEach((line, i) => {
  if (line.includes('.bind(')) {
    console.log(`${i+1}: ${line.trim()}`);
  }
});
