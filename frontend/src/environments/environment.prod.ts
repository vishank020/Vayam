/**
 * The production build served by frontend/nginx.conf (docker-compose.prod.yml): the API
 * and the WebSocket are on the page's own origin, so the session cookies are first-party
 * (SEC-25, H-03). The Vercel + Render deployment builds `--configuration render`.
 */
export const environment = {
  production: true,
  apiUrl: '/api',
  wsUrl: '/ws/websocket'
};
