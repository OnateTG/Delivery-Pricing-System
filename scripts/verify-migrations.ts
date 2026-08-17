#!/usr/bin/env node
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const migrationsDir = join(process.cwd(), 'infra/db/migrations');
const schemaDir = join(process.cwd(), 'src/infrastructure/database/schema');

function checkMigrationFiles() {
  const files = readdirSync(migrationsDir).filter((f) => f.endsWith('.sql'));
  const prefixes = new Set<string>();
  const duplicates: string[] = [];

  for (const file of files) {
    const prefix = file.split('_')[0];
    if (prefixes.has(prefix)) {
      duplicates.push(file);
    }
    prefixes.add(prefix);
  }

  if (duplicates.length > 0) {
    console.error('Duplicate migration prefixes found:', duplicates);
    process.exit(1);
  }

  console.log(`✓ Migration prefixes are unique (${files.length} migrations)`);
}

function checkSchemaExports() {
  const schemaFiles = readdirSync(schemaDir).filter((f) => f.endsWith('.ts') && f !== 'index.ts');
  const indexContent = readFileSync(join(schemaDir, 'index.ts'), 'utf-8');

  const missing: string[] = [];
  for (const file of schemaFiles) {
    const tableName = file.replace('.ts', '');
    const exportName = tableName.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
    if (!indexContent.includes(`export { ${exportName} }`)) {
      missing.push(file);
    }
  }

  if (missing.length > 0) {
    console.error('Schema files not exported from index:', missing);
    process.exit(1);
  }

  console.log(`✓ All schema files exported from index (${schemaFiles.length} tables)`);
}

checkMigrationFiles();
checkSchemaExports();
console.log('✓ Migration verification passed');
