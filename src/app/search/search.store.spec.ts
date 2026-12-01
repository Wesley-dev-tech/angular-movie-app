import { TestBed } from '@angular/core/testing';
import { SearchStore } from './search.store';

describe('SearchStore', () => {
  let store: SearchStore;

  beforeEach(() => {
    store = TestBed.inject(SearchStore);
  });

  it('starts on the home view', () => {
    expect(store.mode()).toBe('home');
  });

  it('searches once a title has at least 2 characters', () => {
    store.query.set('b');
    expect(store.mode()).toBe('home');
    expect(store.tooShort()).toBe(true);

    store.query.set('ba');
    expect(store.mode()).toBe('search');
  });

  it('browses (discover) with only a type or a year', () => {
    store.type.set('series');
    expect(store.mode()).toBe('discover');

    store.type.set('');
    store.year.set('20');
    expect(store.mode()).toBe('home'); // not a full year yet

    store.year.set('2008');
    expect(store.mode()).toBe('discover');
  });

  it('goes back to page 1 when the query or a filter changes', () => {
    store.query.set('batman');
    store.page.set(3);
    store.type.set('movie');
    expect(store.page()).toBe(1);
  });

  it('picks a theme from the type dropdown, even with text typed', () => {
    store.query.set('the');
    store.theme.set('horror');
    expect(store.mode()).toBe('theme');
    expect(store.themeCollection()?.title).toBe('Horror');
    store.clearFilters();
    expect(store.mode()).toBe('search');
  });

  it('ignores an unknown theme id', () => {
    store.theme.set('does-not-exist');
    expect(store.mode()).toBe('home');
  });

  it('reset() clears title and filters', () => {
    store.query.set('alien');
    store.type.set('movie');
    store.year.set('1979');
    store.theme.set('horror');
    store.reset();
    expect(store.mode()).toBe('home');
    expect([store.query(), store.type(), store.year()]).toEqual(['', '', '']);
  });
});
