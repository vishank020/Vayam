import { of, throwError } from 'rxjs';
import {
  SavablePost,
  VotablePost,
  optimisticToggleSave,
  optimisticToggleVote,
} from './post-interaction.util';
import { PostService } from './post.service';

/**
 * The vote/save helpers update the UI first and revert on a failed request.
 * Every branch here is shared by the feed, post detail, community feed,
 * profile and Q&A, so a regression changes counts on several screens at once.
 */
describe('post-interaction.util', () => {
  type InteractionService = Pick<PostService, 'votePost' | 'savePost' | 'unsavePost'>;

  function event(): Event {
    return jasmine.createSpyObj<Event>('Event', ['stopPropagation', 'preventDefault']);
  }

  function serviceStub(): jasmine.SpyObj<InteractionService> {
    return jasmine.createSpyObj<InteractionService>('PostService', [
      'votePost',
      'savePost',
      'unsavePost',
    ]);
  }

  function votable(overrides: Partial<VotablePost> = {}): VotablePost {
    return { id: 'post-1', userVote: 0, upvoteCount: 0, downvoteCount: 0, ...overrides };
  }

  function savable(overrides: Partial<SavablePost> = {}): SavablePost {
    return { id: 'post-1', isSaved: false, ...overrides };
  }

  describe('optimisticToggleVote', () => {
    it('upvotes from no vote and sends direction 1', () => {
      const post = votable({ upvoteCount: 2, downvoteCount: 1 });
      const service = serviceStub();
      service.votePost.and.returnValue(of(void 0));
      const click = event();

      optimisticToggleVote(click, post, 1, service as unknown as PostService);

      expect(post.userVote).toBe(1);
      expect(post.upvoteCount).toBe(3);
      expect(post.downvoteCount).toBe(1);
      expect(service.votePost).toHaveBeenCalledOnceWith('post-1', 1);
      expect(click.stopPropagation).toHaveBeenCalled();
      expect(click.preventDefault).toHaveBeenCalled();
    });

    it('retracts an upvote when upvoting again', () => {
      const post = votable({ userVote: 1, upvoteCount: 3, downvoteCount: 1 });
      const service = serviceStub();
      service.votePost.and.returnValue(of(void 0));

      optimisticToggleVote(event(), post, 1, service as unknown as PostService);

      expect(post.userVote).toBe(0);
      expect(post.upvoteCount).toBe(2);
      expect(post.downvoteCount).toBe(1);
      expect(service.votePost).toHaveBeenCalledOnceWith('post-1', 0);
    });

    it('switches an upvote to a downvote without leaving a stale count', () => {
      const post = votable({ userVote: 1, upvoteCount: 3, downvoteCount: 1 });
      const service = serviceStub();
      service.votePost.and.returnValue(of(void 0));

      optimisticToggleVote(event(), post, -1, service as unknown as PostService);

      expect(post.userVote).toBe(-1);
      expect(post.upvoteCount).toBe(2);
      expect(post.downvoteCount).toBe(2);
      expect(service.votePost).toHaveBeenCalledOnceWith('post-1', -1);
    });

    it('switches a downvote to an upvote', () => {
      const post = votable({ userVote: -1, upvoteCount: 3, downvoteCount: 2 });
      const service = serviceStub();
      service.votePost.and.returnValue(of(void 0));

      optimisticToggleVote(event(), post, 1, service as unknown as PostService);

      expect(post.userVote).toBe(1);
      expect(post.upvoteCount).toBe(4);
      expect(post.downvoteCount).toBe(1);
    });

    it('retracts a downvote when downvoting again', () => {
      const post = votable({ userVote: -1, upvoteCount: 3, downvoteCount: 2 });
      const service = serviceStub();
      service.votePost.and.returnValue(of(void 0));

      optimisticToggleVote(event(), post, -1, service as unknown as PostService);

      expect(post.userVote).toBe(0);
      expect(post.upvoteCount).toBe(3);
      expect(post.downvoteCount).toBe(1);
    });

    it('reverts an upvote when the request fails', () => {
      const post = votable({ upvoteCount: 2, downvoteCount: 1 });
      const service = serviceStub();
      service.votePost.and.returnValue(throwError(() => new Error('offline')));

      optimisticToggleVote(event(), post, 1, service as unknown as PostService);

      expect(post.userVote).toBe(0);
      expect(post.upvoteCount).toBe(2);
      expect(post.downvoteCount).toBe(1);
    });

    it('reverts a downvote switch, restoring both counts', () => {
      const post = votable({ userVote: 1, upvoteCount: 3, downvoteCount: 1 });
      const service = serviceStub();
      service.votePost.and.returnValue(throwError(() => new Error('offline')));

      optimisticToggleVote(event(), post, -1, service as unknown as PostService);

      expect(post.userVote).toBe(1);
      expect(post.upvoteCount).toBe(3);
      expect(post.downvoteCount).toBe(1);
    });

    it('never lets a count go below zero', () => {
      // Defensive: the server should never pair a vote with a zero count, but
      // a stale optimistic update must not render "-1".
      const post = votable({ userVote: 1, upvoteCount: 0, downvoteCount: 0 });
      const service = serviceStub();
      service.votePost.and.returnValue(of(void 0));

      optimisticToggleVote(event(), post, 1, service as unknown as PostService);

      expect(post.userVote).toBe(0);
      expect(post.upvoteCount).toBe(0);
    });
  });

  describe('optimisticToggleSave', () => {
    it('saves an unsaved post and sends savePost', () => {
      const post = savable({ isSaved: false });
      const service = serviceStub();
      service.savePost.and.returnValue(of(void 0));
      const click = event();

      optimisticToggleSave(click, post, service as unknown as PostService);

      expect(post.isSaved).toBeTrue();
      expect(service.savePost).toHaveBeenCalledOnceWith('post-1');
      expect(service.unsavePost).not.toHaveBeenCalled();
      expect(click.stopPropagation).toHaveBeenCalled();
      expect(click.preventDefault).toHaveBeenCalled();
    });

    it('unsaves a saved post and sends unsavePost', () => {
      const post = savable({ isSaved: true });
      const service = serviceStub();
      service.unsavePost.and.returnValue(of(void 0));

      optimisticToggleSave(event(), post, service as unknown as PostService);

      expect(post.isSaved).toBeFalse();
      expect(service.unsavePost).toHaveBeenCalledOnceWith('post-1');
      expect(service.savePost).not.toHaveBeenCalled();
    });

    it('reverts to unsaved when saving fails', () => {
      const post = savable({ isSaved: false });
      const service = serviceStub();
      service.savePost.and.returnValue(throwError(() => new Error('offline')));

      optimisticToggleSave(event(), post, service as unknown as PostService);

      expect(post.isSaved).toBeFalse();
    });

    it('reverts to saved when unsaving fails', () => {
      const post = savable({ isSaved: true });
      const service = serviceStub();
      service.unsavePost.and.returnValue(throwError(() => new Error('offline')));

      optimisticToggleSave(event(), post, service as unknown as PostService);

      expect(post.isSaved).toBeTrue();
    });
  });
});
