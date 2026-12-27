import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default defineConfig([
  // Só saída de build e dependências. Nada de api/src nem de web/src pode entrar aqui.
  globalIgnores(['api/dist/', 'web/dist/', 'blackbox/', 'kit-gates/']),
  {
    files: ['**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    // Comentário eslint-disable não tem efeito, e ainda gera aviso.
    linterOptions: { noInlineConfig: true },
    rules: {
      // O TypeScript já acusa nome que não existe, e conhece os globais de cada pasta.
      'no-undef': 'off',
      '@typescript-eslint/no-explicit-any': 'error',
      // Só parâmetro pode ficar sem uso, com `_` na frente: o Express conta os do tratador de erro.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['web/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
])
