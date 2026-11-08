// Creates an account from the command line. Mostly for bootstrapping: once a
// superadmin exists, `/api/admin` does the same over HTTP.
//
//   pnpm exec nx run api:create-account --email=ana@example.com --name="Ana Ruiz" --role=owner \
//     --org="Casa Ana"            # creates a new organization, or
//     --org-id=<uuid>             # adds the user to an existing one
//   Optional: --title="Pronare" --locations=ruzafa,cabanyal --superadmin
//   The password is read from ACCOUNT_PASSWORD, or prompted for.
//
//   pnpm exec nx run api:create-account --email=ana@example.com --superadmin
//     grants platform admin rights to an existing user (--revoke-superadmin removes them).
//     A superadmin still needs a membership to sign in.
import type { Role } from '@pm/models';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import {
  addMember,
  createOrganization,
  setSuperadmin,
} from '../accounts/accounts';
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
      superadmin: { type: 'boolean' },
      'revoke-superadmin': { type: 'boolean' },
    },
  });
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('DATABASE_URL is required');

  // Only change the flag of an existing user.
  if (!values.role && !values.org && !values['org-id']) {
    if (!values.email || values.superadmin === values['revoke-superadmin'])
      throw new Error(
        'Usage: --email and exactly one of --superadmin or --revoke-superadmin',
      );
    const { db, pool } = createDb(url);
    try {
      const grant = !!values.superadmin;
      if (!(await setSuperadmin(db, values.email, grant)))
        throw new Error(`No user with email ${values.email}`);
      console.log(
        `${values.email} is ${grant ? 'now' : 'no longer'} a superadmin`,
      );
    } finally {
      await pool.end();
    }
    return;
  }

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
    if (values.superadmin) await setSuperadmin(db, values.email, true);
    console.log(
      `Account ready: user ${userId} is ${role} in organization ${orgId}` +
        (values.superadmin ? ', and a superadmin' : ''),
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
