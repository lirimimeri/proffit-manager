// The HTTP contract between the app and the API: request DTOs (validated by the API's
// ValidationPipe) and response shapes. The app imports these with `import type` only,
// so class-validator never reaches the browser bundle (enforced by apps/app lint).
export * from './lib/admin';
export * from './lib/auth';
export * from './lib/menu';
export * from './lib/purchasing';
export * from './lib/alerts';
