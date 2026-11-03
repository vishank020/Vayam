import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { CommentListComponent } from './comment-list.component';
import { CommentService } from '../../../core/comment.service';
import { AuthService } from '../../../core/auth.service';

/** W5-11 (R-20): the comment composer and the guest prompt. */
describe('CommentListComponent', () => {
  let fixture: ComponentFixture<CommentListComponent>;

  function render(user: unknown): HTMLElement {
    const comments = jasmine.createSpyObj<CommentService>('CommentService', ['getComments', 'createComment']);
    comments.getComments.and.returnValue(of([]));
    comments.createComment.and.returnValue(of({ id: 'n1', content: 'Hello' } as any));
    TestBed.configureTestingModule({
      imports: [CommentListComponent],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: CommentService, useValue: comments },
        { provide: AuthService, useValue: { checkAuth: () => of(user) } },
      ],
    });
    fixture = TestBed.createComponent(CommentListComponent);
    fixture.componentInstance.postId = 'p1';
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('asks a guest to sign in, not log in', () => {
    const el = render(null);
    expect(el.querySelector('.login-prompt a')?.textContent?.trim()).toBe('Sign in');
    expect(el.querySelector('.comment-form')).toBeNull();
  });

  it('starts collapsed, opens on tap, and collapses again after posting', fakeAsync(() => {
    const el = render({ id: 'u1', username: 'ada' });
    const form = el.querySelector('.comment-form')!;
    expect(form.classList).not.toContain('open');
    (el.querySelector('.composer-collapsed') as HTMLButtonElement).click();
    fixture.detectChanges();
    tick();
    expect(form.classList).toContain('open');

    const c = fixture.componentInstance;
    c.newComment = 'Hello';
    c.addComment();
    fixture.detectChanges();
    expect(c.composerOpen).toBeFalse();
    expect(form.classList).not.toContain('open');
  }));

  it('opens the mention list on @name', () => {
    render({ id: 'u1', username: 'ada' });
    const c = fixture.componentInstance;
    c.newComment = 'cc @bo';
    // The editor reads the cursor from its textarea, so the text has to be rendered first.
    fixture.detectChanges();
    c.onValueChange();
    expect(c.showMentions).toBeTrue();
    expect(c.mentionSearchTerm).toBe('bo');
  });
});
