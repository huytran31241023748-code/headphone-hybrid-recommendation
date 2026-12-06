import { parse } from 'csv-parse/sync';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readConfig } from '../config/env.js';
import { openExistingDatabase } from './connection.js';
import { importLocalUsersAndRatings, localImportColumns, summarizeLocalImport } from './local-user-import.js';
import { MOCK_HEADPHONES } from '../../public/js/core/mock-data.js';

export function parseCsvContents(contents, expectedColumns) {
  const candidates = [];
  for (const delimiter of [',', ';']) {
    try {
      const records = parse(contents, {
        bom: true,
        delimiter,
        skip_empty_lines: true,
        trim: false,
        relax_column_count: false,
      });
      const [header, ...data] = records;
      if (Array.isArray(header)
          && header.length === expectedColumns.length
          && new Set(header).size === expectedColumns.length
          && expectedColumns.every((column) => header.includes(column))) {
        candidates.push({ header, data });
      }
    } catch {
      // Parser errors can include input fragments; only expose sanitized categories.
    }
  }
  if (candidates.length !== 1) throw new Error('invalid_columns');
  const { header, data } = candidates[0];
  return data.map((record) => Object.fromEntries(header.map((column, index) => [column, record[index]])));
}

function readCsv(filename, expectedColumns) {
  return parseCsvContents(readFileSync(filename, 'utf8'), expectedColumns);
}

function parseArguments(args) {
  const options = new Map();
  for (let index = 0; index < args.length; index++) {
    const option = args[index];
    if (!['--users-file', '--ratings-file', '--dry-run', '--write', '--include-demo-products'].includes(option)
        || options.has(option)) {
      throw new Error('invalid_arguments');
    }
    if (option === '--dry-run' || option === '--write' || option === '--include-demo-products') {
      options.set(option, true);
    }
    else {
      const value = args[++index];
      if (!value || value.startsWith('--')) throw new Error('invalid_arguments');
      options.set(option, value);
    }
  }
  if (options.has('--dry-run') === options.has('--write')
      || !options.has('--users-file') || !options.has('--ratings-file')) {
    throw new Error('invalid_arguments');
  }
  return options;
}

export async function runLocalImportCli(args = process.argv.slice(2)) {
  let mode = args.includes('--write') ? 'write' : 'dry-run';
  let db;
  try {
    const options = parseArguments(args);
    mode = options.has('--dry-run') ? 'dry-run' : 'write';
    const usersFile = options.get('--users-file');
    const ratingsFile = options.get('--ratings-file');
    const products = options.has('--include-demo-products')
      ? MOCK_HEADPHONES.map((product) => ({
        ...product,
        source_url: null,
        checked_date: null,
        data_origin: 'simulated',
      }))
      : [];
    if (path.extname(usersFile).toLowerCase() !== '.csv'
        || path.extname(ratingsFile).toLowerCase() !== '.csv') {
      throw new Error('invalid_file_type');
    }
    const users = readCsv(usersFile, localImportColumns.users);
    const ratings = readCsv(ratingsFile, localImportColumns.ratings);
    const { dbPath } = readConfig();
    db = openExistingDatabase(dbPath, { readOnly: mode === 'dry-run' });
    const summary = mode === 'dry-run'
      ? summarizeLocalImport(db, { users, ratings, products })
      : await importLocalUsersAndRatings(db, { users, ratings, products });
    console.log(JSON.stringify({ mode, ...summary }));
    return summary.issueTotal === 0;
  } catch (error) {
    const category = error.message === 'invalid_columns' ? 'invalid_csv_columns'
      : error.message === 'invalid_file_type' ? 'invalid_file_type'
        : error.message === 'invalid_arguments' ? 'invalid_arguments'
          : 'input_or_database_unavailable';
    console.log(JSON.stringify({
      mode,
      inputCounts: { products: 0, users: 0, ratings: 0 },
      wouldImport: { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 },
      issueCounts: { [category]: 1 },
      issueTotal: 1,
    }));
    return false;
  } finally {
    db?.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runLocalImportCli().then((success) => {
    if (!success) process.exitCode = 1;
  });
}
