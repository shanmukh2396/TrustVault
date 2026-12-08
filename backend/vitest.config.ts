import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    testTimeout: 45000,
    hookTimeout: 120000,
    fileParallelism: false,
    sequence: {
      concurrent: false,
    },
  },
});
