import type { Page, Route } from '@playwright/test';

/**
 * A guest's view of the API, filled with the content that breaks layouts: long
 * unbroken words and URLs, a wide Markdown table, a wide code block, many tags and
 * long names. The shapes mirror the real responses of each endpoint.
 */

const LONG_WORD = 'Supercalifragilisticexpialidociouslyunbreakablewordthatneverwraps';
const LONG_URL = 'https://example.com/a/very/long/path/that/keeps/going/and/going/without/any/natural/break/point/index.html';
const NOW = '2026-11-01T10:00:00Z';

const TABLE_MD = [
  '## Results by component',
  '',
  'The table below is wider than any phone. ' + LONG_URL,
  '',
  '| Component | Skeleton used | Text replaced | Notes about the change that run long |',
  '|---|---|---|---|',
  '| `features/settings/pages/settings-page/settings-page.component.ts` | SettingsSkeletonComponent | yes | ' + LONG_WORD + ' |',
  '| `features/communities/pages/community-detail/community-detail.component.ts` | CommunitySkeletonComponent | yes | wraps or scrolls |',
  '',
  '```',
  'const aVeryLongLineOfCode = someFunctionWithALongName(argumentNumberOne, argumentNumberTwo, argumentNumberThree);',
  '```',
  '',
  'Closing paragraph with ' + LONG_WORD + '.',
].join('\n');

function page<T>(content: T[]) {
  return {
    content, pageable: { pageNumber: 0, pageSize: 20, offset: 0, paged: true, unpaged: false,
      sort: { empty: true, sorted: false, unsorted: true } },
    last: true, first: true, totalElements: content.length, totalPages: 1, size: 20, number: 0,
    numberOfElements: content.length, empty: content.length === 0,
    sort: { empty: true, sorted: false, unsorted: true },
  };
}

const community = {
  id: 'c1', name: 'Robotics and embedded systems builders collective ' + LONG_WORD,
  description: 'Hardware, firmware and everything between. ' + LONG_WORD + ' ' + LONG_URL,
  visibility: 'PUBLIC', ownerId: 'u1', ownerUsername: 'stress_user', memberCount: 1234,
  isMember: false, role: 'NONE', avatarUrl: null, bannerUrl: null, slug: 'stress',
  createdAt: NOW, updatedAt: NOW,
};

function post(id: string, content: string, extra: Record<string, unknown> = {}) {
  return {
    id, title: 'A title with ' + LONG_WORD, content, postType: 'PROJECT',
    authorId: 'u1', authorUsername: 'stress_user_with_a_long_handle', authorDisplayName: 'Stress ' + LONG_WORD,
    authorAvatarUrl: null, isAnonymous: false, communityId: 'c1', communityName: community.name,
    communitySlug: 'stress', createdAt: NOW, updatedAt: NOW, commentCount: 12, upvoteCount: 120,
    downvoteCount: 3, userVote: 0, mediaUrls: [], isSaved: false, isPinned: false, status: 'PUBLISHED',
    tagId: 't1', tagName: 'Hardware ' + LONG_WORD, tagColor: '#3366cc', ...extra,
  };
}

const posts = [
  post('p-table', TABLE_MD),
  post('p-short', 'Short body. ' + LONG_URL, { isAnonymous: true, authorId: null, authorUsername: null,
    authorDisplayName: null, communityId: null, communityName: null, communitySlug: null, tagId: null, tagName: null }),
];

const question = {
  id: 'q1', title: 'How do I ' + LONG_WORD + '?', body: 'Asked with a long line: ' + LONG_URL + '\n\n' + TABLE_MD,
  authorId: 'u1', authorUsername: 'stress_user_with_a_long_handle', answerCount: 12, isAuthor: false,
  voteCount: 345, currentUserVote: null, createdAt: NOW, updatedAt: NOW,
};

const user = {
  id: 'u1', username: 'stress_user', displayName: 'Stress ' + LONG_WORD, bio: 'Bio with ' + LONG_URL,
  avatarUrl: null, coverUrl: null, website: LONG_URL, location: 'Somewhere ' + LONG_WORD, publicKey: null,
  role: 'USER', createdAt: NOW, followerCount: 12345, followingCount: 678, postCount: 2, commentCount: 9,
  isFollowing: null, isTotpEnabled: false, isMuted: false, email: null, emailVerified: true,
};

const tags = Array.from({ length: 9 }, (_, i) => ({
  id: 't' + i, communityId: 'c1', name: ['Hardware', 'Firmware', 'Showcase', 'Help wanted', 'Jobs',
    'Meetups', 'Papers', 'Tooling', 'Off topic'][i], color: '#3366cc', createdAt: NOW,
}));

const comments = [{
  id: 'cm1', postId: 'p-table', parentId: null, authorId: 'u1', authorUsername: 'stress_user',
  authorDisplayName: 'Stress', authorAvatarUrl: null, content: 'A comment with ' + LONG_URL,
  isAnonymous: false, isAuthor: false, createdAt: NOW, updatedAt: NOW, upvoteCount: 1, downvoteCount: 0,
  userVote: 0, replies: [],
}];

type Handler = (url: URL) => unknown;
const ROUTES: [RegExp, Handler][] = [
  [/^\/api\/auth\/me$/, () => ({ status: 401 })],
  [/^\/api\/posts\/communities\/[^/]+\/posts$/, () => page(posts)],
  [/^\/api\/posts\/user\/[^/]+$/, () => page(posts)],
  [/^\/api\/posts\/[^/]+\/comments$/, () => comments],
  [/^\/api\/posts\/p-short$/, () => posts[1]],
  [/^\/api\/posts\/[^/]+$/, () => posts[0]],
  [/^\/api\/posts$/, () => page(posts)],
  [/^\/api\/communities\/by-slug\/[^/]+$/, () => community],
  [/^\/api\/communities\/[^/]+\/rules$/, () => [{ id: 'r1', communityId: 'c1', title: 'Be kind ' + LONG_WORD,
    description: LONG_URL, position: 0, createdAt: NOW }]],
  [/^\/api\/communities\/[^/]+\/tags$/, () => tags],
  // Public, as in SecurityConfig (GET /api/communities/** is permitAll). A 401 here sent the
  // guest to /login, so the /c/:slug checks measured the sign-in page until W5-15.
  [/^\/api\/communities\/[^/]+\/members$/, () => []],
  [/^\/api\/communities$/, () => page([community, { ...community, id: 'c2', slug: 'other' }])],
  [/^\/api\/questions\/[^/]+$/, () => ({ ...question, answers: [{ id: 'a1', questionId: 'q1',
    body: 'An answer with ' + LONG_URL, authorId: 'u1', authorUsername: 'stress_user', isAuthor: false,
    isAccepted: false, voteCount: 2, currentUserVote: null, createdAt: NOW, updatedAt: NOW }] })],
  [/^\/api\/questions$/, () => page([{ ...question, answers: null }])],
  [/^\/api\/users\/by-username\/[^/]+$/, () => user],
  [/^\/api\/search$/, () => ({ results: [
    { id: 'p-table', type: 'POST', title: 'A title with ' + LONG_WORD, description: LONG_URL, url: '/posts/p-table', avatarUrl: null },
    { id: 'c1', type: 'COMMUNITY', title: community.name, description: community.description, url: '/c/stress', avatarUrl: null },
    { id: 'u1', type: 'USER', title: 'stress_user', description: user.bio, url: '/u/stress_user', avatarUrl: null },
  ], total: 3, page: 0, size: 20 })],
];

/**
 * A guest's answer for one /api request. Also served over HTTP by perf/lighthouse.mjs
 * (H-02), so the Lighthouse runs load the same content the layout checks do.
 */
export function guestApiResponse(method: string, url: URL): { status: number; json: unknown } {
  if (method !== 'GET') {
    return { status: 401, json: { status: 401, message: 'Authentication required' } };
  }
  for (const [re, handler] of ROUTES) {
    if (re.test(url.pathname)) {
      const body = handler(url) as { status?: number };
      if (body && typeof body === 'object' && 'status' in body && Object.keys(body).length === 1) {
        return { status: body.status!, json: { status: body.status, message: 'Unauthorized' } };
      }
      return { status: 200, json: body };
    }
  }
  return { status: 404, json: { status: 404, message: 'Not mocked: ' + url.pathname } };
}

/** Route every /api request of a guest session to the fixtures above. */
export async function mockGuestApi(p: Page): Promise<void> {
  await p.route('**/api/**', async (route: Route) => {
    const answer = guestApiResponse(route.request().method(), new URL(route.request().url()));
    return route.fulfill({ status: answer.status, json: answer.json });
  });
}

// --- A signed-in member (W5-08, W5-09) ---------------------------------------

const me = { id: 'u1', username: 'ada', displayName: 'Ada', email: 'ada@example.com', avatarUrl: null,
  role: 'USER', emailVerified: true, isTotpEnabled: false, createdAt: NOW };
const messages = Array.from({ length: 40 }, (_, i) => ({
  id: 'm' + i, conversationId: 'c1', senderId: i % 2 ? 'u1' : 'u2', senderUsername: i % 2 ? 'ada' : 'bo',
  body: 'Message number ' + i, sentAt: NOW, readAt: null, isDeleted: false, isEdited: false,
}));

/** A signed-in session with one long conversation; other reads fall back to the guest fixtures, then empty. */
export async function mockMemberApi(page: Page): Promise<void> {
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/me') return route.fulfill({ json: me });
    if (path === '/api/conversations/unread-count') return route.fulfill({ json: { unreadCount: 0 } });
    if (path === '/api/conversations/c1/messages') {
      return route.fulfill({ json: { content: messages, last: true, totalElements: messages.length } });
    }
    if (path === '/api/settings') return route.fulfill({ json: { theme: 'light', accentColor: null, anonymousBrowsing: false } });
    if (/unread-count$/.test(path)) return route.fulfill({ json: { count: 0, unreadCount: 0 } });
    // Reads the guest fixtures cover (posts, comments, communities) answer the same for a member.
    if (route.request().method() === 'GET') {
      const hit = ROUTES.find(([re]) => re.test(path));
      const body = hit ? hit[1](new URL(route.request().url())) as { status?: number } : null;
      if (body && !(typeof body === 'object' && 'status' in body && Object.keys(body).length === 1)) {
        return route.fulfill({ json: body });
      }
    }
    return route.fulfill({ json: route.request().method() === 'GET' ? [] : {} });
  });
}
