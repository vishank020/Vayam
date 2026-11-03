import { AnonymousBrowsingService } from './anonymous-browsing.service';

/** A bad stored value must never stop the app from starting (found in W5-13). */
describe('AnonymousBrowsingService storage', () => {
  const key = 'cc-anonymous-browsing';

  afterEach(() => localStorage.removeItem(key));

  it('starts with the mode off when the stored value is not a boolean', () => {
    localStorage.setItem(key, 'undefined');
    expect(() => new AnonymousBrowsingService()).not.toThrow();
    expect(new AnonymousBrowsingService().isAnonymousMode).toBeFalse();
  });

  it('stores only true or false', () => {
    const service = new AnonymousBrowsingService();
    service.setAnonymousMode(undefined as unknown as boolean);
    expect(localStorage.getItem(key)).toBe('false');
    expect(service.isAnonymousMode).toBeFalse();
    service.setAnonymousMode(true);
    expect(localStorage.getItem(key)).toBe('true');
    expect(new AnonymousBrowsingService().isAnonymousMode).toBeTrue();
  });
});
