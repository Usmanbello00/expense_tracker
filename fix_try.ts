import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf-8');

// Replace standard route beginnings
content = content.replace(/app\.([a-z]+)\((['"`]\/api\/[^'"`]+['"`]),\s*async\s*\((req,\s*res)\)\s*=>\s*\{/g, 
  "app.$1($2, async ($3) => {\n    try {");

// We need a more robust way to find the end of the route
// Let's just do it manually with edit_file.
fs.writeFileSync('server.ts', content, 'utf-8');
