import { TestBed } from '@angular/core/testing';
import { ShareService } from './share.service';
import { ToastService } from './toast.service';

/** W5-04 / R-16: the system share sheet where there is one, otherwise Copy link. */
describe('ShareService', () => {
  let service: ShareService;
  let toast: jasmine.SpyObj<ToastService>;
  let writeText: jasmine.Spy;
  const original = Object.getOwnPropertyDescriptor(navigator, 'share');

  function setShare(fn: ((data: ShareData) => Promise<void>) | undefined): void {
    Object.defineProperty(navigator, 'share', { value: fn, configurable: true, writable: true });
  }

  beforeEach(() => {
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['showSuccess', 'showError']);
    TestBed.configureTestingModule({ providers: [{ provide: ToastService, useValue: toast }] });
    service = TestBed.inject(ShareService);
    writeText = spyOn(navigator.clipboard, 'writeText').and.resolveTo();
  });

  afterEach(() => {
    if (original) Object.defineProperty(navigator, 'share', original);
    else delete (navigator as { share?: unknown }).share;
  });

  it('opens the system share sheet with the title and URL', async () => {
    const share = jasmine.createSpy('share').and.resolveTo();
    setShare(share);
    await service.share('A post', 'https://vayam.test/posts/1');
    expect(share).toHaveBeenCalledWith({ title: 'A post', url: 'https://vayam.test/posts/1' });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link when there is no share sheet', async () => {
    setShare(undefined);
    await service.share('A post', 'https://vayam.test/posts/1');
    expect(writeText).toHaveBeenCalledWith('https://vayam.test/posts/1');
    expect(toast.showSuccess).toHaveBeenCalledWith('Link copied.');
  });

  it('does nothing when the user closes the share sheet', async () => {
    setShare(() => Promise.reject(new DOMException('cancelled', 'AbortError')));
    await service.share('A post', 'https://vayam.test/posts/1');
    expect(writeText).not.toHaveBeenCalled();
    expect(toast.showError).not.toHaveBeenCalled();
  });
});
