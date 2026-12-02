import {
  CHECK_EVERY_MS,
  FRESH_MS,
  MIN_GAP_MS,
  UpdatePolicy,
  newerOnServer,
  runningMain,
  serverMain,
} from './update-policy';

describe('UpdatePolicy', () => {
  it('looks for a new version when the app starts and when it comes back to the screen', () => {
    const policy = new UpdatePolicy(0);
    expect(policy.started(0)).toBe(true);
    expect(policy.resumed(5 * 60_000)).toBe(true);
  });

  it('does not look twice in a row', () => {
    const policy = new UpdatePolicy(0);
    expect(policy.started(0)).toBe(true);
    expect(policy.resumed(1_000)).toBe(false);
    expect(policy.resumed(MIN_GAP_MS + 1)).toBe(true);
  });

  it('looks again every 15 minutes, only while the app is on screen', () => {
    const policy = new UpdatePolicy(0);
    policy.started(0);
    expect(policy.tick(CHECK_EVERY_MS - 1, true)).toBe(false);
    expect(policy.tick(CHECK_EVERY_MS, false)).toBe(false);
    expect(policy.tick(CHECK_EVERY_MS, true)).toBe(true);
    expect(policy.tick(CHECK_EVERY_MS + 60_000, true)).toBe(false);
  });

  it('takes a new version over at once when it is found just after opening', () => {
    const policy = new UpdatePolicy(0);
    expect(policy.ready(2_000, true)).toBe(true);
    // Woken up from the background later on: fresh again.
    const later = new UpdatePolicy(0);
    later.resumed(60 * 60_000);
    expect(later.ready(60 * 60_000 + 1_500, true)).toBe(true);
  });

  it('takes a new version over at once when the app is not on screen', () => {
    const policy = new UpdatePolicy(0);
    expect(policy.ready(10 * 60_000, false)).toBe(true);
  });

  it('waits for a good moment while the app is in use', () => {
    const policy = new UpdatePolicy(0);
    expect(policy.takeOver()).toBe(false);
    expect(policy.ready(FRESH_MS + 1, true)).toBe(false);
    expect(policy.pending).toBe(true);
    expect(policy.takeOver()).toBe(true); // the next link tap or return to the screen
  });
});

describe('version compare', () => {
  it('reads the main bundle from ngsw.json and from the page', () => {
    const manifest = { hashTable: { '/index.html': 'a', '/main-ABC123.js': 'b', '/x.css': 'c' } };
    expect(serverMain(manifest)).toBe('main-ABC123.js');
    expect(serverMain({})).toBe(null);
    expect(serverMain(null)).toBe(null);
    const scripts = [{ src: 'https://x.app/polyfills.js' }, { src: 'https://x.app/main-ABC123.js' }];
    expect(runningMain(scripts)).toBe('main-ABC123.js');
    expect(runningMain([])).toBe(null);
  });

  it('sees a newer version once, and never with missing information', () => {
    expect(newerOnServer('main-NEW.js', 'main-OLD.js', null)).toBe(true);
    expect(newerOnServer('main-NEW.js', 'main-NEW.js', null)).toBe(false);
    // A reload for it already happened and did not bring it: do not loop.
    expect(newerOnServer('main-NEW.js', 'main-OLD.js', 'main-NEW.js')).toBe(false);
    expect(newerOnServer(null, 'main-OLD.js', null)).toBe(false);
    expect(newerOnServer('main-NEW.js', null, null)).toBe(false);
  });
});
