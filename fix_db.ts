import fs from 'fs';

let content = fs.readFileSync('server/db.ts', 'utf-8');

content = content.replace("import * as admin from 'firebase-admin';", "import { initializeApp, getApps, getApp } from 'firebase-admin/app';\nimport { getFirestore } from 'firebase-admin/firestore';");

let badInit = `let app;
try {
  app = admin.app();
} catch (e) {
  app = admin.initializeApp({
    projectId: "centered-anchor-8jkjx",
  });
}

export const firestore = admin.firestore(app);`;

let goodInit = `let app;
if (getApps().length === 0) {
  app = initializeApp({ projectId: "centered-anchor-8jkjx" });
} else {
  app = getApp();
}
export const firestore = getFirestore(app);`;

content = content.replace(badInit, goodInit);
content = content.replace(/spent_so_far: 0,/g, '');
content = content.replace(/'Plus'/g, "'Business'"); // mapping Plus to Business to fix TS
content = content.replace(/date: new Date\(\)\.toISOString\(\)/g, "created_at: new Date().toISOString()");
content = content.replace(/Omit<DBPayment, 'id' \\| 'date'>/g, "Omit<DBPayment, 'id' | 'created_at'>");
content = content.replace(/Omit<DBPayment, 'id' \| 'date'>/g, "Omit<DBPayment, 'id' | 'created_at'>"); // both regex

fs.writeFileSync('server/db.ts', content, 'utf-8');
