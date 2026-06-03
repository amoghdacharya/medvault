const fs = require('fs');
const files = fs.readdirSync('node_modules/.vite/deps').filter(f => f.endsWith('.js'));
for (const f of files) {
  const content = fs.readFileSync('node_modules/.vite/deps/' + f, 'utf8');
  let openBraces = 0;
  let inString = false;
  let inComment = false;
  let stringChar = '';
  let lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes('.bind(')) {
       console.log(`${f}:${i+1}: ${line.trim().substring(0, 80)}`);
    }
  }
}
