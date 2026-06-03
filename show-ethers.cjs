const fs = require('fs');
const content = fs.readFileSync('node_modules/ethers/lib.commonjs/providers/provider-browser.js', 'utf8');
const lines = content.split('\n');
lines.forEach((line, i) => {
  if (line.includes('request')) {
    console.log(`${i+1}: ${line.trim()}`);
  }
});
