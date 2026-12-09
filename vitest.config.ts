import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.spec.ts', 'tests/**/*.spec.tsx'],
    environment: 'node',
    pool: 'forks',
    // The real Loader composition spawns a plain-Node process; on this
    // filesystem the alpha.4 session seam pushes a run past vitest's 5s default.
    testTimeout: 30_000,
  },
})
