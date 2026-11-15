import { Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { Router, provideRouter } from '@angular/router';
import { OverlayDirective } from './overlay.directive';

@Component({
  standalone: true,
  imports: [CommonModule, OverlayDirective],
  template: `
    <div class="a" *ngIf="a" appOverlay (appOverlayClose)="a = false; closedA = closedA + 1"></div>
    <div class="b" *ngIf="b" appOverlay (appOverlayClose)="b = false; closedB = closedB + 1"></div>
  `,
})
class HostComponent {
  a = false;
  b = false;
  closedA = 0;
  closedB = 0;
}

/** W5-13 (R-11): every overlay closes on Escape and on the back gesture. */
describe('OverlayDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let back: jasmine.Spy;
  let push: jasmine.Spy;

  beforeEach(() => {
    // The directive keeps one overlay stack and one count of its own back() calls for the
    // whole page. An overlay left open by an earlier spec (here or in a component spec) is
    // destroyed at teardown and schedules a real back() for later, which bumped that count
    // and made this spec's popstate look like one of ours, so it was ignored. Start clean.
    const shared = OverlayDirective as unknown as { stack: unknown[]; ownBacks: number };
    shared.stack = [];
    shared.ownBacks = 0;
    TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideRouter([])] });
    push = spyOn(history, 'pushState').and.callFake(() => {});
    // Like a browser: going back fires popstate a moment later.
    back = spyOn(history, 'back').and.callFake(() => { setTimeout(() => window.dispatchEvent(new PopStateEvent('popstate'))); });
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  const open = (which: 'a' | 'b') => { host[which] = true; fixture.detectChanges(); };
  const popstate = () => { window.dispatchEvent(new PopStateEvent('popstate')); fixture.detectChanges(); };

  it('owns a history entry and locks page scroll while open', fakeAsync(() => {
    open('a');
    expect(push).toHaveBeenCalledTimes(1);
    expect(document.body.style.overflow).toBe('hidden');
    // Close it here, so its back() and popstate run inside this test, not after it.
    host.a = false;
    fixture.detectChanges();
    tick();
    tick();
    expect(back).toHaveBeenCalledTimes(1);
    expect(document.body.style.overflow).toBe('');
  }));

  it('closes on the back gesture without going back again', fakeAsync(() => {
    open('a');
    popstate();
    tick();
    expect(host.closedA).toBe(1);
    expect(back).not.toHaveBeenCalled();
    expect(document.body.style.overflow).toBe('');
  }));

  it('takes its entry back off when its own control closes it', fakeAsync(() => {
    open('a');
    open('b');
    host.a = false;
    fixture.detectChanges();
    tick();
    expect(back).toHaveBeenCalledTimes(1);
    tick();
    // The popstate that back() caused was not taken for a back gesture on the other overlay.
    expect(host.closedB).toBe(0);
    popstate();
    expect(host.closedB).toBe(1);
    tick();
    tick();
  }));

  it('does not go back when closing led to a navigation', fakeAsync(() => {
    const router = TestBed.inject(Router);
    open('a');
    host.a = false;
    fixture.detectChanges();
    spyOnProperty(router, 'url', 'get').and.returnValue('/elsewhere');
    tick();
    expect(back).not.toHaveBeenCalled();
  }));

  it('lets only the topmost overlay answer Escape and back', fakeAsync(() => {
    open('a');
    open('b');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(host.closedB).toBe(1);
    expect(host.closedA).toBe(0);
    tick();
    tick();
    host.a = false;
    fixture.detectChanges();
    tick();
    tick();
  }));
});
