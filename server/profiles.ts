// profiles.ts — phone profiles: who you are, without passwords.
// The first time a phone plays, it gets a profile: a public id plus a long
// random secret, which the phone keeps. The database stores only a HASH of
// the secret — a one-way scramble — so even a stolen copy of the database
// wouldn't let anyone pretend to be a player.

import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import type { Db } from './db/migrate.ts';

// What a UUID looks like, e.g. 7f3a9c1e-4b2d-4e8f-9a1b-2c3d4e5f6a7b.
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The one-way scramble. SHA-256 is right here because the secrets are long
// and random (impossible to guess). Passwords that PEOPLE choose would need a
// deliberately slow hash instead, like bcrypt — they're easy to guess.
export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

// A brand-new profile. The secret is returned ONCE — to send to the phone —
// and never stored anywhere on the server.
export async function createProfile(
  db: Db,
  name: string,
): Promise<{ id: string; secret: string }> {
  const id = randomUUID();
  const secret = randomBytes(32).toString('base64url'); // 256 random bits
  await db.query(
    'INSERT INTO profiles (id, secret_hash, name) VALUES ($1, $2, $3)',
    [id, hashSecret(secret), name],
  );
  return { id, secret };
}

// Does this secret really belong to this profile? Both arrive from a phone,
// so they're `unknown` until checked.
export async function verifyProfile(
  db: Db,
  id: unknown,
  secret: unknown,
): Promise<boolean> {
  if (typeof id !== 'string' || typeof secret !== 'string') return false;
  if (!UUID_PATTERN.test(id)) return false; // Postgres would reject it anyway

  const result = await db.query<{ secret_hash: string }>(
    'SELECT secret_hash FROM profiles WHERE id = $1',
    [id],
  );
  if (result.rows.length === 0) return false;

  // We can't un-scramble the stored hash — instead, scramble what the phone
  // sent the same way, and compare the two scrambles.
  const stored = Buffer.from(result.rows[0].secret_hash, 'hex');
  const given = Buffer.from(hashSecret(secret), 'hex');
  // timingSafeEqual takes the same time whether the first or last character
  // differs, so an attacker can't learn anything from how long it takes.
  return timingSafeEqual(stored, given);
}

// Your display name can change; your profile (and your stats) stay the same.
export async function renameProfile(db: Db, id: string, name: string) {
  await db.query('UPDATE profiles SET name = $1 WHERE id = $2', [name, id]);
}
