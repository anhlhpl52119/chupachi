import stylistic from '@stylistic/eslint-plugin';
import { vueTsConfigs, withVueTs } from '@vue/eslint-config-typescript';
import pluginVue from 'eslint-plugin-vue';
import { globalIgnores } from 'eslint/config';

import linesBetweenCallableMembers from './eslint-rules/lines-between-callable-members.mjs';

export default withVueTs(
  { rootDir: import.meta.dirname },
  globalIgnores([
    '.agents/**',
    '**/dist/**',
    '**/dist-ssr/**',
    '**/build/**',
    '**/coverage/**',
    'apps/api/src/database/db.d.ts',
    'apps/web/src/lib/api/schema.d.ts',
  ]),
  {
    name: 'chupachi/typescript-and-vue',
    files: ['**/*.{ts,mts,cts,tsx,vue}'],
    extends: [vueTsConfigs.recommended],
    plugins: {
      '@stylistic': stylistic,
      chupachi: { rules: { 'lines-between-callable-members': linesBetweenCallableMembers } },
    },
    rules: {
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: 'function', next: '*' },
        { blankLine: 'always', prev: '*', next: 'function' },
      ],
      'chupachi/lines-between-callable-members': 'error',
      'no-nested-ternary': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ConditionalExpression > ConditionalExpression.test',
          message: 'Do not nest ternary expressions.',
        },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
  pluginVue.configs['flat/essential'],
  {
    name: 'chupachi/vue-template-readability',
    files: ['**/*.vue'],
    rules: {
      'vue/no-restricted-syntax': [
        'error',
        {
          selector:
            'ConditionalExpression > ConditionalExpression.test, ConditionalExpression > ConditionalExpression.consequent, ConditionalExpression > ConditionalExpression.alternate',
          message: 'Do not nest ternary expressions.',
        },
      ],
    },
  },
  {
    name: 'chupachi/api-typed-lint',
    files: ['apps/api/**/*.{ts,mts,cts,tsx}'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: 'if', next: '*' },
        { blankLine: 'always', prev: 'function', next: '*' },
        { blankLine: 'always', prev: '*', next: 'function' },
      ],
      '@typescript-eslint/no-floating-promises': [
        'error',
        {
          // The test runner tracks registered suites and tests and reports their failures.
          allowForKnownSafeCalls: [
            { from: 'package', package: 'node:test', name: ['describe', 'it'] },
          ],
        },
      ],
    },
  },
  {
    name: 'chupachi/api-schema-namespaces',
    files: ['apps/api/src/domain/*/schema.ts'],
    // Preserve the exported Data/RouteSchema grouping consumed by routes and schema registration.
    rules: { '@typescript-eslint/no-namespace': 'off' },
  },
  {
    name: 'chupachi/api-query-helpers',
    files: ['apps/api/src/database/helpers.ts'],
    // Existing helpers erase table types to operate on dynamic column names across queries.
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    // Keep the component names used by the shadcn-vue registry.
    name: 'chupachi/shadcn-vue-component-names',
    files: ['apps/web/src/components/ui/**/*.vue'],
    rules: { 'vue/multi-word-component-names': 'off' },
  },
);
