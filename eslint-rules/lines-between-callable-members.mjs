// Separate behavior in classes without forcing blank lines between ordinary data fields.
export default {
  meta: {
    type: 'layout',
    fixable: 'whitespace',
    schema: [],
    messages: { expected: 'Expected a blank line between callable class members.' },
  },
  create(context) {
    const source = context.sourceCode;
    const isCallable = (member) =>
      member.type === 'MethodDefinition' ||
      member.type === 'TSAbstractMethodDefinition' ||
      (member.type === 'PropertyDefinition' &&
        ['ArrowFunctionExpression', 'FunctionExpression'].includes(member.value?.type));
    const isOverload = (member) => member.value?.type === 'TSEmptyBodyFunctionExpression';

    return {
      ClassBody({ body }) {
        for (let index = 1; index < body.length; index++) {
          const previous = body[index - 1];
          const next = body[index];
          if ((!isCallable(previous) && !isCallable(next)) || isOverload(previous)) continue;

          // Treat adjacent comments as attached to the member on the same side of the gap.
          let before = source.getLastToken(previous);
          let after = source.getFirstToken(next);
          let token = source.getTokenBefore(after, { includeComments: true });
          while (
            token !== before &&
            token.loc.start.line > before.loc.end.line &&
            after.loc.start.line - token.loc.end.line <= 1
          ) {
            after = token;
            token = source.getTokenBefore(after, { includeComments: true });
          }
          token = source.getTokenAfter(before, { includeComments: true });
          while (token !== after && token.loc.start.line === before.loc.end.line) {
            before = token;
            token = source.getTokenAfter(before, { includeComments: true });
          }
          if (after.loc.start.line - before.loc.end.line > 1) continue;

          context.report({
            node: next,
            messageId: 'expected',
            fix: (fixer) => fixer.insertTextAfter(before, '\n'),
          });
        }
      },
    };
  },
};
