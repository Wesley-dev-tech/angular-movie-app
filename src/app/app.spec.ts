import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders the Filmkompas shell with logo and router outlet', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')?.textContent).toContain('Filmkompas');
    expect(el.querySelector('app-logo')).toBeTruthy();
    expect(el.querySelector('router-outlet')).toBeTruthy();
  });

  it('never renders an API key on the page', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent?.toLowerCase()).not.toMatch(/api[ -]?(key|sleutel)/);
    expect(el.querySelector('input#apikey')).toBeNull();
  });
});
