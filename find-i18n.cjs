const fs = require('fs');
const content = fs.readFileSync('node_modules/@web3auth/ui/dist/ui.esm.js', 'utf8');
const lines = content.split('\n');
lines.forEach((line, i) => {
  if (line.includes('i18next')) {
    console.log(`${i+1}: ${line.trim()}`);
  }
});
