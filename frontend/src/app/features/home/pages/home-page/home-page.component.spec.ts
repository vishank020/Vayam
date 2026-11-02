import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomePageComponent } from './home-page.component';
import { routes } from '../../../../app.routes';

describe('HomePageComponent', () => {
  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [HomePageComponent],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(HomePageComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('offers exactly one call to action, into the public feed', () => {
    const el = render();
    const links = el.querySelectorAll('a');
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('/feed');
  });

  it('shows the signed and anonymous attributions once', () => {
    const el = render();
    expect(el.querySelectorAll('.by--signed').length).toBe(1);
    expect(el.querySelectorAll('.by--anon').length).toBe(1);
  });

  it('is the default route, and /feed stays its own route', () => {
    const root = routes.find(r => r.path === '');
    expect(root?.redirectTo).toBeUndefined();
    expect(root?.loadComponent).toBeDefined();
    expect(routes.some(r => r.path === 'feed')).toBeTrue();
  });
});
