import assert from 'node:assert/strict';
import {
  isScoreFieldFilled,
  parseScoreValue,
  sanitizeScoreInput,
  toggleScoreSign,
} from './scoreInput.ts';

function run() {
  // sanitize
  assert.equal(sanitizeScoreInput(''), '');
  assert.equal(sanitizeScoreInput('-'), '-');
  assert.equal(sanitizeScoreInput('12'), '12');
  assert.equal(sanitizeScoreInput('-12'), '-12');
  assert.equal(sanitizeScoreInput('12a'), '12');
  assert.equal(sanitizeScoreInput('-12a3'), '-123');
  assert.equal(sanitizeScoreInput('5-'), '5');
  assert.equal(sanitizeScoreInput('--5'), '-5');

  // toggle
  assert.equal(toggleScoreSign(''), '-');
  assert.equal(toggleScoreSign('-'), '');
  assert.equal(toggleScoreSign('0'), '-');
  assert.equal(toggleScoreSign('5'), '-5');
  assert.equal(toggleScoreSign('-5'), '5');
  assert.equal(toggleScoreSign('12'), '-12');
  assert.equal(toggleScoreSign('-12'), '12');

  // parse / filled
  assert.equal(isScoreFieldFilled(''), false);
  assert.equal(isScoreFieldFilled('-'), false);
  assert.equal(isScoreFieldFilled('0'), true);
  assert.equal(isScoreFieldFilled('-3'), true);
  assert.equal(parseScoreValue(''), 0);
  assert.equal(parseScoreValue('-'), 0);
  assert.equal(parseScoreValue('7'), 7);
  assert.equal(parseScoreValue('-7'), -7);

  console.log('scoreInput.test.ts: all assertions passed');
}

run();
