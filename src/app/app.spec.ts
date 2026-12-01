import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { ApiKeyStore } from './omdb/api-key.store';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('asks for an API key when none is stored', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-api-key-setup')).toBeTruthy();
  });

  it('shows the router outlet once a key is set', async () => {
    TestBed.inject(ApiKeyStore).set('abc12345');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-api-key-setup')).toBeNull();
    expect(el.querySelector('router-outlet')).toBeTruthy();
  });
});
