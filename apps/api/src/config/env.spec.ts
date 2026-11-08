import { parseEnv } from './env';

const valid = {
  DATABASE_URL: 'postgres://localhost/db',
  JWT_SECRET: 's'.repeat(32),
};

describe('parseEnv', () => {
  it('applies defaults', () => {
    expect(parseEnv(valid)).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL: valid.DATABASE_URL,
      JWT_SECRET: valid.JWT_SECRET,
      ACCESS_TOKEN_TTL: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
      CORS_ORIGINS: [],
    });
  });

  it('splits CORS origins', () => {
    expect(
      parseEnv({
        ...valid,
        CORS_ORIGINS: 'https://a.example, https://b.example,',
      }).CORS_ORIGINS,
    ).toEqual(['https://a.example', 'https://b.example']);
  });

  it('lists every missing or weak setting at once', () => {
    expect(() => parseEnv({ JWT_SECRET: 'short' })).toThrow(
      /DATABASE_URL is required[\s\S]*JWT_SECRET/,
    );
  });

  it('reads API_PORT before PORT', () => {
    expect(parseEnv({ ...valid, API_PORT: '3100', PORT: '8080' }).PORT).toBe(3100);
    expect(parseEnv({ ...valid, PORT: '8080' }).PORT).toBe(8080);
  });

  it('rejects a non-numeric port', () => {
    expect(() => parseEnv({ ...valid, API_PORT: 'abc' })).toThrow(
      'API_PORT must be a positive integer',
    );
  });
});
