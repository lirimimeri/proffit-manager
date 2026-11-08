// Creates an account until the admin dashboard exists.
//
//   pnpm exec nx run api:create-account --email=ana@example.com --name="Ana Ruiz" --role=owner \
//     --org="Casa Ana"            # creates a new organization, or
//     --org-id=<uuid>             # adds the user to an existing one
//   Optional: --title="Pronare" --locations=ruzafa,cabanyal
//   The password is read from ACCOUNT_PASSWORD, or prompted for.
import type { Role } from '@pm/models';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { addMember, createOrganization } from '../accounts/accounts';
import { loadDotEnv } from '../config/env';
import { createDb } from '../db/db';

const ROLES: Role[] = ['owner', 'manager', 'employee'];

async function readPassword(): Promise<string> {
  if (process.env['ACCOUNT_PASSWORD']) return process.env['ACCOUNT_PASSWORD'];
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question('Password: ');
  } finally {
    rl.close();
  }
}

async function main() {
  loadDotEnv();
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      name: { type: 'string' },
      role: { type: 'string' },
      org: { type: 'string' },
      'org-id': { type: 'string' },
      title: { type: 'string' },
      locations: { type: 'string' },
    },
  });
  const role = values.role as Role;
  if (
    !values.email ||
    !values.name ||
    !ROLES.includes(role) ||
    !!values.org === !!values['org-id']
  ) {
    throw new Error(
      'Usage: --email --name --role=owner|manager|employee and exactly one of --org or --org-id',
    );
  }
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('DATABASE_URL is required');

  const password = await readPassword();
  const { db, pool } = createDb(url);
  try {
    const orgId =
      values['org-id'] ?? (await createOrganization(db, values.org as string));
    const userId = await addMember(
      db,
      orgId,
      { email: values.email, password, name: values.name },
      {
        role,
        title: values.title,
        locationIds: values.locations?.split(',').map((s) => s.trim()),
      },
    );
    console.log(
      `Account ready: user ${userId} is ${role} in organization ${orgId}`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
