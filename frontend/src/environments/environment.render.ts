/**
 * The Vercel + Render deployment (vercel.json: `ng build --configuration render`): the SPA
 * on Vercel calls the API and the WebSocket on the Render host directly (SEC-25, H-03).
 */
export const environment = {
  production: true,
  apiUrl: 'https://vayam-backend.onrender.com/api',
  wsUrl: 'wss://vayam-backend.onrender.com/ws/websocket'
};
