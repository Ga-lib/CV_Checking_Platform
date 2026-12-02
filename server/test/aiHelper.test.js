const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseAIResponse, truncateText, clampScore } = require('../utils/aiHelper');

test('parseAIResponse handles fences and text around the JSON', () => {
  assert.deepEqual(parseAIResponse('```json\n{"a": 1}\n```'), { a: 1 });
  assert.deepEqual(parseAIResponse('Sure! {"a": {"b": 2}} Hope that helps.'), { a: { b: 2 } });
});

test('parseAIResponse throws a 502 error when there is no JSON', () => {
  assert.throws(() => parseAIResponse('no json here'), (e) => e.status === 502);
  assert.throws(() => parseAIResponse(''), (e) => e.status === 502);
});

test('truncateText keeps short text and marks cut text', () => {
  assert.equal(truncateText('abc', 5), 'abc');
  assert.equal(truncateText('abcdef', 3), 'abc... [TRUNCATED DUE TO SIZE LIMITS]');
  assert.equal(truncateText(undefined), '');
});

test('clampScore rounds and limits to 0-100', () => {
  assert.equal(clampScore(55.6), 56);
  assert.equal(clampScore(-5), 0);
  assert.equal(clampScore('250'), 100);
  assert.equal(clampScore('n/a'), 0);
});
