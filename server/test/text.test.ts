import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { noDashes } from '../src/text.ts';

describe('no dashes in shown text', () => {
  test('year ranges get a plain hyphen', () => {
    assert.equal(noDashes('2008–2013'), '2008-2013');
    assert.equal(noDashes('2022–'), '2022-');
  });

  test('a dash between words becomes a comma', () => {
    assert.equal(noDashes('a farmer — and pilot — is'), 'a farmer, and pilot, is');
    assert.equal(noDashes('Cooper—a pilot.'), 'Cooper, a pilot.');
    assert.equal(noDashes('the end —.'), 'the end.');
  });

  test('leaves other text alone', () => {
    assert.equal(noDashes('Spider-Man: Into the Spider-Verse'), 'Spider-Man: Into the Spider-Verse');
    assert.equal(noDashes(null), null);
  });
});
