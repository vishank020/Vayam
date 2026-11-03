import { CanDeactivateFn } from '@angular/router';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/** Asks before leaving a page with work that has not been saved or published (W5-05, R-26). */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = component =>
  !component.hasUnsavedChanges() ||
  window.confirm('Leave without publishing? Your text stays on this device and is offered when you come back.');
