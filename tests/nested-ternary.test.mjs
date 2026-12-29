import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ESLint } from 'eslint';

const eslint = new ESLint();
const expressions = [
  { name: 'consequent', code: 'a ? (b ? c : d) : e' },
  { name: 'alternate', code: 'a ? b : (c ? d : e)' },
  { name: 'test', code: '(a ? b : c) ? d : e' },
];
const contexts = [
  {
    name: 'TypeScript',
    filePath: 'apps/web/src/main.ts',
    source: (expression) => `export const value = ${expression};`,
    ruleIds: ['no-nested-ternary', 'no-restricted-syntax'],
  },
  {
    name: 'API TypeScript',
    filePath: 'apps/api/src/config/index.ts',
    source: (expression) => `export const value = ${expression};`,
    ruleIds: ['no-nested-ternary', 'no-restricted-syntax'],
  },
  {
    name: 'Vue script',
    filePath: 'apps/web/src/LintRegression.vue',
    source: (expression) =>
      `<script setup lang="ts">\nconst value = ${expression};\n</script>\n<template><div>{{ value }}</div></template>`,
    ruleIds: ['no-nested-ternary', 'no-restricted-syntax'],
  },
  {
    name: 'Vue template',
    filePath: 'apps/web/src/LintRegression.vue',
    source: (expression) =>
      `<template><div :title="${expression}">{{ ${expression} }}</div></template>`,
    ruleIds: ['vue/no-restricted-syntax'],
    expectedErrors: 2,
  },
];

for (const context of contexts) {
  for (const expression of expressions) {
    test(`${context.name} rejects nested ternary in ${expression.name}`, async () => {
      const [result] = await eslint.lintText(context.source(expression.code), {
        filePath: context.filePath,
      });
      assert.equal(
        result.messages.filter((message) => context.ruleIds.includes(message.ruleId)).length,
        context.expectedErrors ?? 1,
        JSON.stringify(result.messages),
      );
      assert.equal(result.errorCount, context.expectedErrors ?? 1, JSON.stringify(result.messages));
    });
  }

  test(`${context.name} allows a single ternary`, async () => {
    const [result] = await eslint.lintText(context.source('a ? b : c'), {
      filePath: context.filePath,
    });
    assert.deepEqual(result.messages, []);
  });
}
