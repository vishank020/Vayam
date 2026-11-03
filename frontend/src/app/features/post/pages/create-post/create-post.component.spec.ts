import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { CreatePostComponent, formatSchedule } from './create-post.component';
import { PostService } from '../../../../core/post.service';
import { CommunityService } from '../../../../core/community.service';
import { AuthService } from '../../../../core/auth.service';
import { ANONYMITY_NOTE, SIGNED_NOTE } from '../../../../core/anonymity';

/** W5-05 (R-25, R-26, R-27, R-29): the composer validates, reports, and never duplicates a draft. */
describe('CreatePostComponent', () => {
  let fixture: ComponentFixture<CreatePostComponent>;
  let c: CreatePostComponent;
  let posts: jasmine.SpyObj<PostService>;
  let communities: jasmine.SpyObj<CommunityService>;
  let router: Router;
  const KEY = 'vayam.composer.u1';

  const community = (id: string, visibility: string, role: string) =>
    ({ id, name: 'C ' + id, slug: id, visibility, role, isMember: role !== 'NONE' }) as any;

  beforeEach(() => {
    localStorage.removeItem(KEY);
    posts = jasmine.createSpyObj<PostService>('PostService', ['createPost', 'updatePost', 'getDrafts']);
    posts.getDrafts.and.returnValue(of({ content: [] }));
    communities = jasmine.createSpyObj<CommunityService>('CommunityService', ['getMyCommunities', 'listPublic', 'getTags', 'getById', 'join']);
    communities.getMyCommunities.and.returnValue(of([community('mine', 'PUBLIC', 'MEMBER'), community('modonly', 'RESTRICTED', 'MEMBER')]));
    communities.listPublic.and.returnValue(of({ content: [community('mine', 'PUBLIC', 'NONE'), community('other', 'PUBLIC', 'NONE')] }));
    communities.getTags.and.returnValue(of([]));
    TestBed.configureTestingModule({
      imports: [CreatePostComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PostService, useValue: posts },
        { provide: CommunityService, useValue: communities },
        { provide: AuthService, useValue: { checkAuth: () => of({ id: 'u1' }) } },
      ],
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(CreatePostComponent);
    c = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.removeItem(KEY));

  const el = () => fixture.nativeElement as HTMLElement;

  it('stops an empty body before sending and focuses it', fakeAsync(() => {
    c.request.title = 'Only a title';
    c.submit();
    fixture.detectChanges();
    tick();
    expect(posts.createPost).not.toHaveBeenCalled();
    expect(el().querySelector('#content-error')?.textContent).toContain('Write something');
    expect(document.activeElement?.id).toBe('content');
  }));

  it('shows the server message beside the actions', () => {
    posts.createPost.and.returnValue(throwError(() => ({ error: { message: 'You must be a member to post in this community' } })));
    c.request.title = 'T';
    c.request.content = 'B';
    c.submit();
    fixture.detectChanges();
    expect(el().querySelector('.error-message')?.textContent).toContain('You must be a member to post in this community');
  });

  it('saves a draft once, then updates the same draft', () => {
    posts.createPost.and.returnValue(of({ id: 'd1' } as any));
    posts.updatePost.and.returnValue(of({ id: 'd1' } as any));
    c.request.title = 'Draft';
    c.saveDraft();
    c.request.content = 'More';
    c.saveDraft();
    expect(posts.createPost).toHaveBeenCalledTimes(1);
    expect(posts.updatePost).toHaveBeenCalledOnceWith('d1', jasmine.objectContaining({ saveAsDraft: true, content: 'More' }));
  });

  it('publishes a loaded draft with PUT and keeps its identity, tag and media', () => {
    posts.updatePost.and.returnValue(of({ id: 'd2' } as any));
    c.loadDraft({ id: 'd2', title: 'T', content: 'B', postType: 'GENERAL', communityId: 'mine', isAnonymous: true,
      tagId: 't1', mediaUrls: ['http://x/a.png'] } as any);
    c.submit();
    expect(posts.createPost).not.toHaveBeenCalled();
    expect(posts.updatePost).toHaveBeenCalledOnceWith('d2', jasmine.objectContaining({
      saveAsDraft: false, isAnonymous: true, tagId: 't1', communityId: 'mine', mediaUrls: ['http://x/a.png'],
    }));
    expect(router.navigate).toHaveBeenCalledWith(['/posts', 'd2']);
  });

  it('asks before a draft replaces typed text', () => {
    const confirm = spyOn(window, 'confirm').and.returnValue(false);
    c.request.title = 'Typed';
    c.onEdited();
    c.loadDraft({ id: 'd3', title: 'Draft', content: '', postType: 'GENERAL', isAnonymous: false } as any);
    expect(confirm).toHaveBeenCalled();
    expect(c.request.title).toBe('Typed');
    expect(c.draftId).toBeNull();
  });

  it('requires a future date when scheduling, and names the button after it', () => {
    posts.createPost.and.returnValue(of({ id: 'p1' } as any));
    c.request.title = 'T';
    c.request.content = 'B';
    c.scheduleEnabled = true;
    c.submit();
    expect(c.scheduleError).toContain('Choose a date');
    expect(posts.createPost).not.toHaveBeenCalled();

    const when = new Date(Date.now() + 2 * 24 * 3600 * 1000);
    when.setSeconds(0, 0);
    c.scheduleDate = `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}T${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`;
    fixture.detectChanges();
    expect(el().querySelector('.btn-submit')?.textContent?.trim()).toBe('Schedule for ' + formatSchedule(when));
    c.submit();
    expect(posts.createPost).toHaveBeenCalledWith(jasmine.objectContaining({ scheduledAt: when.toISOString() }));
  });

  it('lists your communities first, marks moderator-only ones, and offers the rest to join', () => {
    fixture.detectChanges();
    const groups = Array.from(el().querySelectorAll('#community optgroup')) as HTMLOptGroupElement[];
    expect(groups.map(g => g.label)).toEqual(['Your communities', 'Join to post']);
    const modOnly = Array.from(groups[0].querySelectorAll('option')).find(o => o.textContent!.includes('C modonly'))!;
    expect(modOnly.disabled).toBeTrue();
    expect(modOnly.textContent).toContain('moderators only');
    expect(groups[1].textContent).toContain('C other');
    expect(groups[1].textContent).not.toContain('C mine');

    c.request.communityId = 'other';
    c.request.title = 'T';
    c.request.content = 'B';
    c.submit();
    expect(posts.createPost).not.toHaveBeenCalled();
    expect(c.formError).toContain('Join c/other');
  });

  it('uploads a file as soon as it is chosen, and can retry a failure', () => {
    const http = TestBed.inject(HttpTestingController);
    const file = new File(['x'], 'pic.png', { type: 'image/png' });
    c.onFileSelect({ target: { files: [file], value: '' } } as unknown as Event);
    expect(c.media[0].state).toBe('uploading');

    http.expectOne(r => r.url.endsWith('/storage/upload')).flush({ message: 'Storage is full' }, { status: 500, statusText: 'Error' });
    expect(c.media[0].state).toBe('error');
    expect(c.media[0].error).toBe('Storage is full');

    c.retry(c.media[0]);
    http.expectOne(r => r.url.endsWith('/storage/upload')).flush({ objectName: 'o', url: 'http://x/pic.png' });
    expect(c.media[0].state).toBe('done');
    expect(c.media[0].url).toBe('http://x/pic.png');
    http.verify();
  });

  it('guards unsaved text, keeps it on this device for this user, and lets go after publishing', fakeAsync(() => {
    posts.createPost.and.returnValue(of({ id: 'p9' } as any));
    c.request.title = 'Unsaved';
    c.onEdited();
    tick(600);
    expect(c.hasUnsavedChanges()).toBeTrue();
    expect(JSON.parse(localStorage.getItem(KEY)!).request.title).toBe('Unsaved');

    c.request.content = 'Body';
    c.submit();
    expect(c.hasUnsavedChanges()).toBeFalse();
    expect(localStorage.getItem(KEY)).toBeNull();
  }));
  it('puts the identity switch beside Post and says what anonymous means', () => {
    fixture.detectChanges();
    const radios = el().querySelectorAll<HTMLInputElement>('.action-bar input[name="identity"]');
    expect(radios.length).toBe(2);
    expect(el().querySelector('#identity-note')?.textContent).toBe(SIGNED_NOTE);
    expect(el().querySelector('.btn-submit')?.textContent?.trim()).toBe('Post');

    c.request.isAnonymous = true;
    fixture.detectChanges();
    expect(el().querySelector('#identity-note')?.textContent).toBe(ANONYMITY_NOTE);
    expect(el().querySelector('.btn-submit')?.textContent?.trim()).toBe('Post anonymously');
    expect(el().querySelector('.btn-draft')).not.toBeNull();
  });

  it('offers the type as chips with a hint, and the destination first', () => {
    fixture.detectChanges();
    const chips = Array.from(el().querySelectorAll('.type-chips .chip')).map(ch => ch.textContent!.trim());
    expect(chips).toEqual(['General', 'Achievement', 'Project', 'Job']);
    c.request.postType = 'JOB';
    fixture.detectChanges();
    expect(el().querySelector('#type-hint')?.textContent).toContain('Job label');
    const fields = Array.from(el().querySelectorAll('form #community, form .type-chips, form #title, form #content'));
    expect(fields.map(f => f.id || f.className.split(' ')[1])).toEqual(['community', 'type-chips', 'title', 'content']);
  });
});

/** W5-09 (R-30, A-20): `/posts/:id/edit` is the same composer. */
describe('CreatePostComponent editing', () => {
  let posts: jasmine.SpyObj<PostService>;
  let router: Router;

  function render(over: Record<string, unknown>): { el: HTMLElement; c: CreatePostComponent; fixture: ComponentFixture<CreatePostComponent> } {
    posts = jasmine.createSpyObj<PostService>('PostService', ['getPost', 'createPost', 'updatePost', 'getDrafts']);
    posts.getDrafts.and.returnValue(of({ content: [] }));
    posts.getPost.and.returnValue(of({
      id: 'p1', title: 'T', content: 'C', postType: 'PROJECT', communityId: 'c1', communityName: 'Rust',
      communitySlug: 'rust', isAnonymous: false, status: 'PUBLISHED', tagId: 't1', mediaUrls: ['http://x/a.png'], ...over,
    } as any));
    const communities = jasmine.createSpyObj<CommunityService>('CommunityService', ['getMyCommunities', 'listPublic', 'getTags', 'getById', 'join']);
    communities.getMyCommunities.and.returnValue(of([]));
    communities.listPublic.and.returnValue(of({ content: [] }));
    communities.getTags.and.returnValue(of([{ id: 't1', name: 'Show' } as any]));
    TestBed.configureTestingModule({
      imports: [CreatePostComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PostService, useValue: posts },
        { provide: CommunityService, useValue: communities },
        { provide: AuthService, useValue: { checkAuth: () => of({ id: 'u1', username: 'ada', displayName: 'Ada Lovelace' }) } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'p1' }) }, queryParams: of({}) } },
      ],
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    const fixture = TestBed.createComponent(CreatePostComponent);
    fixture.detectChanges();
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, c: fixture.componentInstance, fixture };
  }

  it('shows a published post\'s identity read-only', () => {
    const { el } = render({ isAnonymous: true });
    expect(el.querySelector('input[name="identity"]')).toBeNull();
    expect(el.querySelector('.identity-locked')?.textContent).toContain('Posted anonymously');
  });

  it('locks a scheduled post too', () => {
    const { el } = render({ status: 'SCHEDULED' });
    expect(el.querySelector('input[name="identity"]')).toBeNull();
    expect(el.querySelector('.identity-locked')?.textContent).toContain('Posted as you');
  });

  it('lets a draft switch, and composes it like a new post', () => {
    const { el, c } = render({ status: 'DRAFT' });
    expect(el.querySelector('input[name="identity"]')).not.toBeNull();
    expect(el.querySelector('.identity-locked')).toBeNull();
    expect(c.draftId).toBe('p1');
    expect(el.querySelector('h1')?.textContent).toBe('Edit draft');
    expect(el.querySelector('.btn-draft')).not.toBeNull();
  });

  it('saves a published post with its tag, never as a draft, and keeps community and media fixed', () => {
    const { el, c } = render({});
    posts.updatePost.and.returnValue(of({ id: 'p1' } as any));
    expect(el.querySelector('h1')?.textContent).toBe('Edit post');
    expect(el.querySelector('#community')).toBeNull();
    expect(el.querySelector('.locked-community-display')?.textContent).toContain('Rust');
    expect(el.querySelector('.btn-draft')).toBeNull();
    expect(el.querySelector('#media-input')).toBeNull();
    expect(el.querySelector('.btn-submit')?.textContent?.trim()).toBe('Save changes');

    c.request.title = 'New title';
    c.submit();
    expect(posts.updatePost).toHaveBeenCalledOnceWith('p1', jasmine.objectContaining({
      title: 'New title', tagId: 't1', isAnonymous: false, saveAsDraft: false,
    }));
    expect(posts.updatePost.calls.mostRecent().args[1].mediaUrls).toBeUndefined();
    expect(router.navigate).toHaveBeenCalledWith(['/posts', 'p1']);
  });
});
