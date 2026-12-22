// Runs on every Vercel deploy (see vercel.json).
// Writes documents/index.json, the list the Resources section reads.
const fs = require('fs');
const path = require('path');

const folder = path.join(__dirname, '..', 'documents');
fs.mkdirSync(folder, { recursive: true });

const files = fs.readdirSync(folder, { withFileTypes: true })
  .filter((entry) => entry.isFile() && !entry.name.startsWith('.') && entry.name !== 'index.json')
  .map((entry) => ({
    name: entry.name,
    size: fs.statSync(path.join(folder, entry.name)).size,
    type: 'file',
  }));

fs.writeFileSync(path.join(folder, 'index.json'), `${JSON.stringify(files, null, 2)}\n`);
console.log(`Listed ${files.length} document(s).`);
