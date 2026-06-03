const fs = require('fs');
const path = require('path');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(function(file) {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(walk(file));
        } else if (file.endsWith('.js') || file.endsWith('.cjs') || file.endsWith('.mjs')) {
            results.push(file);
        }
    });
    return results;
}

const files = walk('node_modules/@web3auth');
files.forEach(f => {
  const content = fs.readFileSync(f, 'utf8');
  const lines = content.split('\n');
  lines.forEach((line, i) => {
    if (line.includes('.bind(')) {
      console.log(`${f}:${i+1}: ${line.trim()}`);
    }
  });
});
