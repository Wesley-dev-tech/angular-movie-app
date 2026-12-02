import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DeepLError, RotatingTranslator, deeplFromEnv, type Translator } from '../src/translate.ts';

/** A fake DeepL key: answers, or fails with the given HTTP status. */
function fakeKey(failWith?: number) {
  let calls = 0;
  const translator: Translator = {
    name: 'DeepL',
    async translate(texts) {
      calls++;
      if (failWith) throw new DeepLError(failWith);
      return texts.map((t) => `nl:${t}`);
    },
  };
  return { translator, calls: () => calls };
}

describe('several DeepL keys', () => {
  test('the first key translates while it can', async () => {
    const a = fakeKey();
    const b = fakeKey();
    const deepl = new RotatingTranslator([a.translator, b.translator]);
    assert.deepEqual(await deepl.translate(['Hello']), ['nl:Hello']);
    assert.equal(a.calls(), 1);
    assert.equal(b.calls(), 0);
  });

  test('a key out of quota (456) rests, the next one takes over', async () => {
    let now = 0;
    const a = fakeKey(456);
    const b = fakeKey();
    const deepl = new RotatingTranslator([a.translator, b.translator], () => now);
    assert.deepEqual(await deepl.translate(['Hi']), ['nl:Hi']);
    await deepl.translate(['Hi again']);
    assert.equal(a.calls(), 1); // not asked again while it rests
    assert.equal(b.calls(), 2);
    now = 86_400_001; // a day later it is tried again
    await deepl.translate(['Tomorrow']);
    assert.equal(a.calls(), 2);
  });

  test('a refused key (403) is skipped too; other errors are passed on', async () => {
    const refused = fakeKey(403);
    const ok = fakeKey();
    assert.deepEqual(
      await new RotatingTranslator([refused.translator, ok.translator]).translate(['x']),
      ['nl:x'],
    );
    const broken = fakeKey(500);
    const both = new RotatingTranslator([broken.translator, ok.translator]);
    await assert.rejects(both.translate(['x']));
  });

  test('all keys used up: the last error is passed on', async () => {
    const deepl = new RotatingTranslator([fakeKey(456).translator, fakeKey(456).translator]);
    await assert.rejects(deepl.translate(['x']), /456/);
  });

  test('keys from the environment: DEEPL_API_KEY, _1, _2 ...; none means no translator', () => {
    assert.equal(deeplFromEnv({}), undefined);
    assert.equal(deeplFromEnv({ DEEPL_API_KEY: ' ' }), undefined);
    assert.ok(deeplFromEnv({ DEEPL_API_KEY_1: 'a:fx', DEEPL_API_KEY_2: 'b:fx' }));
  });
});
