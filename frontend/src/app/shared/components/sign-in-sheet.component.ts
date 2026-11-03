import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ActionSheetComponent } from './action-sheet/action-sheet.component';
import { SignInService } from '../../core/sign-in.service';

/**
 * The phone "Sign in to vote" sheet (W5-04, R-15). A guest's vote, save or follow
 * opens it instead of leaving the page; Sign in and Sign up both come back here.
 */
@Component({
  selector: 'app-sign-in-sheet',
  standalone: true,
  imports: [CommonModule, RouterLink, ActionSheetComponent],
  template: `
    <app-action-sheet [open]="!!signIn.prompt" label="Sign in" (dismissed)="signIn.close()">
      <p class="sheet-note">Sign in to {{ signIn.prompt }}.</p>
      <a class="menu-item" routerLink="/login" [queryParams]="{ redirectUrl: signIn.returnUrl }" (click)="signIn.close()">Sign in</a>
      <a class="menu-item" routerLink="/register" [queryParams]="{ redirectUrl: signIn.returnUrl }" (click)="signIn.close()">Sign up</a>
    </app-action-sheet>
  `,
  styles: [`
    .sheet-note { margin: 0; padding: var(--sp-sm) var(--sp-lg) var(--sp-md); color: var(--muted); font-size: var(--fs-base); }
    .menu-item { display: flex; width: 100%; padding: var(--sp-md) var(--sp-lg); color: var(--ink); font-size: var(--fs-lg); font-weight: 500; text-decoration: none; }
    .menu-item:hover { background-color: var(--hover); }
  `],
})
export class SignInSheetComponent {
  constructor(public signIn: SignInService) {}
}
