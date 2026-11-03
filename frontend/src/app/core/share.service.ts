import { Injectable } from '@angular/core';
import { ToastService } from './toast.service';

/**
 * Share a link (W5-04, R-16): the system share sheet where the browser has one,
 * otherwise copy the link. Needs no account.
 */
@Injectable({ providedIn: 'root' })
export class ShareService {
  /** The post whose share modal is open; the app shell renders it (one overlay, never nested in a card). */
  messageShare: { postId: string; title: string } | null = null;

  constructor(private toastService: ToastService) {}

  openMessageShare(postId: string, title: string): void {
    this.messageShare = { postId, title };
  }

  closeMessageShare(): void {
    this.messageShare = null;
  }

  get canShareNatively(): boolean {
    return typeof navigator.share === 'function';
  }

  postUrl(postId: string): string {
    return `${window.location.origin}/posts/${postId}`;
  }

  share(title: string, url: string): Promise<void> {
    if (!this.canShareNatively) return this.copyLink(url);
    return navigator.share({ title, url }).catch((err: unknown) => {
      // The user closed the share sheet: nothing to do.
      if (err instanceof DOMException && err.name === 'AbortError') return;
      return this.copyLink(url);
    });
  }

  copyLink(url: string): Promise<void> {
    return navigator.clipboard.writeText(url).then(
      () => this.toastService.showSuccess('Link copied.'),
      () => this.toastService.showError('Could not copy the link.'),
    );
  }
}
