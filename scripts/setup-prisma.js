const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const prismaClientPath = path.join(__dirname, '../node_modules/.prisma/client');

console.log('Setting up Prisma client bridge...');

// Create default.d.ts
const defaultDts = `export { PrismaClient } from './client';`;
fs.writeFileSync(path.join(prismaClientPath, 'default.d.ts'), defaultDts);

// Create default.js that uses ts-node for runtime TypeScript support
const defaultJs = `// Prisma Client default export
// Use ts-node to handle TypeScript files at runtime
'use strict';

let PrismaClient;
try {
  // Try to use ts-node if available
  require('ts-node/register');
  const client = require('./client.ts');
  PrismaClient = client.PrismaClient;
} catch (e) {
  // Fallback: Next.js will handle this during build
  // Create a proxy that will be resolved by Next.js
  PrismaClient = class {
    constructor() {
      throw new Error('PrismaClient not initialized. Please ensure ts-node is installed or Next.js has compiled the client.');
    }
  };
}

module.exports = { PrismaClient };
`;

fs.writeFileSync(path.join(prismaClientPath, 'default.js'), defaultJs);
console.log('✓ Prisma client bridge files created');
