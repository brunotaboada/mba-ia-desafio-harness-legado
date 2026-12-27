import { defineConfig } from 'vitest/config'

// O banco vem do ambiente: rode por `node scripts/integracao.mjs`, que usa o banco de teste desta cópia.
export default defineConfig({
  test: {
    include: ['test/integration/**/*.test.ts'],
    fileParallelism: false,
  },
})
