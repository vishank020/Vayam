import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActionSheetComponent } from './action-sheet.component';

@Component({
  standalone: true,
  imports: [ActionSheetComponent],
  template: `
    <app-action-sheet [open]="open" (dismissed)="open = false; dismissals = dismissals + 1">
      <button class="item" (click)="open = false">Choose</button>
    </app-action-sheet>`,
})
class HostComponent {
  open = false;
  dismissals = 0;
}

describe('ActionSheetComponent', () => {
  let phone = true;

  beforeEach(() => {
    phone = true;
    spyOn(window, 'matchMedia').and.callFake((q: string) => ({ matches: phone, media: q } as MediaQueryList));
    spyOn(history, 'pushState').and.stub();
    spyOn(history, 'replaceState').and.stub();
    spyOn(history, 'back').and.stub();
    TestBed.configureTestingModule({ imports: [HostComponent] });
  });

  function openSheet() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    fixture.componentInstance.open = true;
    fixture.detectChanges();
    return fixture;
  }

  it('on a phone, joins the back stack and locks page scroll while open', () => {
    const fixture = openSheet();
    expect(history.pushState).toHaveBeenCalled();
    expect(document.body.style.overflow).toBe('hidden');
    expect(fixture.nativeElement.querySelector('.sheet-cancel')).not.toBeNull();
  });

  it('Escape dismisses and goes back once', () => {
    const fixture = openSheet();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.dismissals).toBe(1);
    expect(fixture.componentInstance.open).toBeFalse();
    expect(history.back).toHaveBeenCalledTimes(1);
    expect(document.body.style.overflow).toBe('');
  });

  it('the scrim and Cancel dismiss', () => {
    const fixture = openSheet();
    (fixture.nativeElement.querySelector('.sheet-scrim') as HTMLElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.dismissals).toBe(1);

    fixture.componentInstance.open = true;
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.sheet-cancel') as HTMLElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.dismissals).toBe(2);
  });

  it('the back gesture closes it without going back a second time', () => {
    const fixture = openSheet();
    window.dispatchEvent(new PopStateEvent('popstate'));
    fixture.detectChanges();
    expect(fixture.componentInstance.open).toBeFalse();
    expect(history.back).not.toHaveBeenCalled();
  });

  it('choosing an item keeps the navigation: replaces the entry instead of going back', () => {
    const fixture = openSheet();
    (fixture.nativeElement.querySelector('.item') as HTMLElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.dismissals).toBe(0);
    expect(history.back).not.toHaveBeenCalled();
    expect(history.replaceState).toHaveBeenCalled();
  });

  it('on a wide screen it is a dropdown that does not touch history', () => {
    phone = false;
    const fixture = openSheet();
    expect(history.pushState).not.toHaveBeenCalled();
    expect(document.body.style.overflow).toBe('');
    fixture.componentInstance.open = false;
    fixture.detectChanges();
  });
});
