import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { CommentComponent } from './comment.component';
import { CommentService } from '../../../core/comment.service';

/** W5-11 (R-20, R-21, R-22): comment meta, vote states and mentions. */
describe('CommentComponent', () => {
  let fixture: ComponentFixture<CommentComponent>;
  let comments: jasmine.SpyObj<CommentService>;

  function render(over: Record<string, unknown> = {}): HTMLElement {
    comments = jasmine.createSpyObj<CommentService>('CommentService', ['voteComment', 'createComment', 'updateComment', 'deleteComment']);
    comments.voteComment.and.returnValue(of({} as any));
    TestBed.configureTestingModule({
      imports: [CommentComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: CommentService, useValue: comments }],
    });
    fixture = TestBed.createComponent(CommentComponent);
    fixture.componentInstance.comment = {
      id: 'c1', postId: 'p1', authorId: 'u2', authorUsername: 'bo', authorDisplayName: 'Bo', authorAvatarUrl: null,
      content: 'Hi', isAnonymous: false, isAuthor: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      upvoteCount: 1, downvoteCount: 0, userVote: 0, replies: [], ...over,
    } as any;
    fixture.componentInstance.postId = 'p1';
    fixture.componentInstance.isLoggedIn = true;
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('uses the post action pills, named and pressed like the post bar', () => {
    const el = render();
    const [like, dislike] = Array.from(el.querySelectorAll<HTMLButtonElement>('.btn-vote'));
    expect(like.classList).toContain('action-pill');
    expect(like.getAttribute('aria-label')).toBe('Like, 1 like');
    expect(dislike.getAttribute('aria-label')).toBe('Dislike, 0 dislikes');
    expect(like.getAttribute('aria-pressed')).toBe('false');

    like.click();
    fixture.detectChanges();
    expect(like.classList).toContain('active-like');
    expect(like.getAttribute('aria-pressed')).toBe('true');
    expect(like.getAttribute('aria-label')).toBe('Like, 2 likes');
    expect(comments.voteComment).toHaveBeenCalledWith('p1', 'c1', 1);
  });

  it('shows the time in the meta line without the bullet or a monospace face', () => {
    const el = render();
    const time = el.querySelector('.comment-time')!;
    expect(time.textContent).not.toContain('•');
    expect(getComputedStyle(time).fontFamily).not.toContain('monospace');
  });

  it('opens the mention list when the reply ends in @name', () => {
    render();
    const c = fixture.componentInstance;
    c.replyContent = 'Hi @ad';
    c.onValueChange();
    expect(c.showMentions).toBeTrue();
    expect(c.mentionSearchTerm).toBe('ad');
    c.replyContent = 'Hi there';
    c.onValueChange();
    expect(c.showMentions).toBeFalse();
  });
});
