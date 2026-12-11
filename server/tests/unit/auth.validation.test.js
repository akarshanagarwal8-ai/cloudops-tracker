import { createHmac } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { loginSchema, registerSchema } from '../../src/validators/auth.validator.js';
import { signAccessToken, verifyAccessToken } from '../../src/utils/token.js';
import { toPublicUser } from '../../src/services/auth.service.js';

describe('authentication validation and token utilities', () => {
  test('normalizes registration name and email', () => {
    expect(registerSchema.parse({
      name: '  Demo User  ',
      email: '  DEMO@EXAMPLE.COM ',
      password: 'a-secure-demo-password',
    })).toEqual({ name: 'Demo User', email: 'demo@example.com', password: 'a-secure-demo-password' });
  });

  test.each([
    [{ name: '', email: 'demo@example.com', password: 'password' }],
    [{ name: 'Demo', email: 'not-an-email', password: 'password' }],
    [{ name: 'Demo', email: 'demo@example.com', password: '1234567' }],
    [{ name: 'Demo', email: 'demo@example.com', password: 'x'.repeat(73) }],
    [{ name: 'Demo', email: 'demo@example.com', password: String.fromCodePoint(0x1f642).repeat(19) }],
  ])('rejects invalid registration input', (input) => {
    expect(registerSchema.safeParse(input).success).toBe(false);
  });

  test('accepts the 72-byte UTF-8 password boundary and rejects 76 bytes', () => {
    expect(registerSchema.safeParse({
      name: 'Demo', email: 'demo@example.com', password: String.fromCodePoint(0x1f642).repeat(18),
    }).success).toBe(true);
    expect(registerSchema.safeParse({
      name: 'Demo', email: 'demo@example.com', password: String.fromCodePoint(0x1f642).repeat(19),
    }).success).toBe(false);
  });

  test('login schema normalizes email and rejects a password beyond bcrypt byte limit', () => {
    expect(loginSchema.parse({ email: ' LOGIN@EXAMPLE.COM ', password: 'secret' }).email)
      .toBe('login@example.com');
    expect(loginSchema.safeParse({ email: 'login@example.com', password: 'x'.repeat(73) }).success)
      .toBe(false);
  });

  test('signs HS256 with user subject and 24-hour expiry; rejects wrong algorithm, signature and expiry', () => {
    const token = signAccessToken('64a000000000000000000001');
    const decoded = jwt.decode(token);
    expect(decoded.sub).toBe('64a000000000000000000001');
    expect(decoded.exp - decoded.iat).toBe(24 * 60 * 60);
    expect(verifyAccessToken(token).sub).toBe(decoded.sub);
    expect(() => verifyAccessToken(jwt.sign({ sub: decoded.sub }, 'wrong-secret-value-long-enough', {
      algorithm: 'HS256',
    }))).toThrow();
    expect(() => verifyAccessToken(jwt.sign({ sub: decoded.sub }, process.env.JWT_SECRET, {
      algorithm: 'HS384',
    }))).toThrow();
    expect(() => verifyAccessToken(jwt.sign({ sub: decoded.sub }, process.env.JWT_SECRET, {
      algorithm: 'HS256', expiresIn: -1,
    }))).toThrow();
  });

  test('rejects signed access tokens with missing/malformed expiry or missing/invalid subject', () => {
    const secret = process.env.JWT_SECRET;
    const validSubject = '64a000000000000000000001';
    const noExpiry = jwt.sign({ sub: validSubject }, secret, { algorithm: 'HS256' });
    const noSubject = jwt.sign({}, secret, { algorithm: 'HS256', expiresIn: '24h' });
    const invalidSubject = jwt.sign({ sub: 'not-an-object-id' }, secret, {
      algorithm: 'HS256', expiresIn: '24h',
    });
    const overlongExpiry = jwt.sign({ sub: validSubject }, secret, {
      algorithm: 'HS256', expiresIn: '25h',
    });
    const futureIssuedAt = jwt.sign({ sub: validSubject, iat: Math.floor(Date.now() / 1000) + 60 }, secret, {
      algorithm: 'HS256', expiresIn: '24h',
    });
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: validSubject, iat: 1, exp: 'tomorrow' }))
      .toString('base64url');
    const unsigned = `${header}.${payload}`;
    const malformedExpiry = `${unsigned}.${createHmac('sha256', secret).update(unsigned).digest('base64url')}`;

    for (const token of [noExpiry, noSubject, invalidSubject, malformedExpiry, overlongExpiry, futureIssuedAt]) {
      expect(() => verifyAccessToken(token)).toThrow();
    }
  });

  test('public user projection excludes passwordHash and credential fields', () => {
    const publicUser = toPublicUser({
      _id: '64a000000000000000000001',
      name: 'Demo',
      email: 'demo@example.com',
      passwordHash: 'never-return-this',
      createdAt: new Date(0),
      updatedAt: new Date(0),
    });
    expect(Object.keys(publicUser)).toEqual(['id', 'name', 'email', 'createdAt', 'updatedAt']);
    expect(JSON.stringify(publicUser)).not.toContain('never-return-this');
  });
});
