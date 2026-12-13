import { describe, test, expect } from 'vitest';
import { problemWithDatabaseUrl } from './open.ts';

const GOOD =
  'postgresql://user:secret-pw@ep-cool-123.us-east-1.aws.neon.tech/neondb?sslmode=require';

describe('problemWithDatabaseUrl', () => {
  test('a proper connection string is fine', () => {
    expect(problemWithDatabaseUrl(GOOD)).toBe(null);
  });

  test('explains the common copy-paste mistakes', () => {
    expect(problemWithDatabaseUrl(`psql '${GOOD}'`)).toMatch(/must start with/);
    expect(problemWithDatabaseUrl(`DATABASE_URL=${GOOD}`)).toMatch(
      /must start with/,
    );
    expect(problemWithDatabaseUrl(`"${GOOD}"`)).toMatch(/must start with/);
    expect(problemWithDatabaseUrl(`${GOOD}\n`)).toMatch(
      /spaces or line breaks/,
    );
    expect(problemWithDatabaseUrl('postgresql://user:pw@base/db')).toMatch(
      /isn't a real address/,
    );
  });

  test('NEVER repeats the password in its message', () => {
    for (const bad of [
      `psql '${GOOD}'`,
      `${GOOD} `,
      'postgresql://u:secret-pw@base/db',
    ]) {
      expect(problemWithDatabaseUrl(bad) ?? '').not.toContain('secret-pw');
    }
  });
});
