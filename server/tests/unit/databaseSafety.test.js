import {
  assertActiveTestDatabaseMatches,
  createTestDatabaseName,
  validateTestDatabaseUri,
} from '../helpers/database.js';

describe('isolated MongoDB target validation', () => {
  test('creates unique test names and requires explicit loopback host, port, and test database', () => {
    const first = createTestDatabaseName();
    const second = createTestDatabaseName();
    expect(first).toMatch(/^cloudops_test_[a-f\d]{32}$/);
    expect(second).not.toBe(first);
    expect(validateTestDatabaseUri(`mongodb://127.0.0.1:27017/${first}`)).toEqual({
      databaseName: first, host: '127.0.0.1', port: 27017,
    });
  });

  test.each([
    'mongodb+srv://localhost/cloudops_test_0123456789abcdef0123456789abcdef',
    'mongodb://atlas.example.test:27017/cloudops_test_0123456789abcdef0123456789abcdef',
    'mongodb://127.0.0.1/cloudops_test_0123456789abcdef0123456789abcdef',
    'mongodb://user:password@127.0.0.1:27017/cloudops_test_0123456789abcdef0123456789abcdef',
    'mongodb://127.0.0.1:27017/production',
  ])('rejects unsafe database URI %s', (uri) => {
    expect(() => validateTestDatabaseUri(uri)).toThrow();
  });

  test('refuses destructive cleanup when active name, host, port, or state differs', () => {
    const databaseName = 'cloudops_test_0123456789abcdef0123456789abcdef';
    const connection = {
      readyState: 1,
      name: databaseName,
      host: '127.0.0.1',
      port: 27017,
    };
    expect(assertActiveTestDatabaseMatches(`mongodb://127.0.0.1:27017/${databaseName}`, connection))
      .toMatchObject({ databaseName, host: '127.0.0.1', port: 27017 });
    for (const mismatch of [
      { ...connection, name: 'cloudops_test_ffffffffffffffffffffffffffffffff' },
      { ...connection, host: 'localhost' },
      { ...connection, port: 27018 },
      { ...connection, readyState: 0 },
    ]) {
      expect(() => assertActiveTestDatabaseMatches(`mongodb://127.0.0.1:27017/${databaseName}`, mismatch))
        .toThrow(/Refusing cleanup/);
    }
  });
});
