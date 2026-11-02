import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EditPostComponent } from './edit-post.component';
import { PostService } from '../../../../core/post.service';
import { SeoService } from '../../../../core/seo.service';

/** A-20: anonymity is fixed once a post is published or scheduled. */
describe('EditPostComponent identity', () => {
  function render(status: string, isAnonymous: boolean): HTMLElement {
    const postService = jasmine.createSpyObj<PostService>('PostService', ['getPost', 'updatePost']);
    postService.getPost.and.returnValue(of({
      id: 'p1', title: 'T', content: 'C', postType: 'GENERAL', communityId: null,
      isAnonymous, status,
    } as any));
    TestBed.configureTestingModule({
      imports: [EditPostComponent],
      providers: [
        provideRouter([]),
        { provide: PostService, useValue: postService },
        { provide: SeoService, useValue: jasmine.createSpyObj('SeoService', ['updateMeta']) },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'p1' }) } } },
      ],
    });
    const fixture = TestBed.createComponent(EditPostComponent);
    fixture.detectChanges();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows a published post\'s identity read-only', () => {
    const el = render('PUBLISHED', true);
    expect(el.querySelector('input[name="isAnonymous"]')).toBeNull();
    expect(el.querySelector('.identity-locked')?.textContent).toContain('Posted anonymously');
  });

  it('locks a scheduled post too', () => {
    const el = render('SCHEDULED', false);
    expect(el.querySelector('input[name="isAnonymous"]')).toBeNull();
    expect(el.querySelector('.identity-locked')?.textContent).toContain('Posted as you');
  });

  it('lets a draft switch', () => {
    const el = render('DRAFT', false);
    expect(el.querySelector('input[name="isAnonymous"]')).not.toBeNull();
    expect(el.querySelector('.identity-locked')).toBeNull();
  });
});
