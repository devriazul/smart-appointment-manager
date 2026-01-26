const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const prismaClientPath = path.join(__dirname, '../node_modules/.prisma/client');
const defaultJsPath = path.join(prismaClientPath, 'default.js');

// Create a simple default.js that exports PrismaClient from the TypeScript file
// Next.js will handle TypeScript compilation at runtime
const defaultJsContent = `// This file bridges @prisma/client to the generated client
// Prisma 7 generates TypeScript files, so we export from the TS file
// Next.js will compile TypeScript at runtime

// For CommonJS (Node.js require)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = require('./client');
}

// For ESM (if needed)
if (typeof exports !== 'undefined') {
  exports.PrismaClient = require('./client').PrismaClient;
}
`;

try {
  // Check if client.ts exists
  const clientTsPath = path.join(prismaClientPath, 'client.ts');
  if (fs.existsSync(clientTsPath)) {
    fs.writeFileSync(defaultJsPath, defaultJsContent);
    console.log('✓ Created Prisma client bridge file');
  }
} catch (error) {
  console.warn('Warning: Could not create Prisma bridge file:', error.message);
}
