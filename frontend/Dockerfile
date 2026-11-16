FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The production configuration: same-origin /api and /ws, served by this image's nginx (H-03).
RUN npx ng build --configuration production
# The CSP names the built index.html's inline code by hash (deploy/csp.mjs, H-03).
RUN node deploy/csp.mjs dist/frontend/browser/index.html nginx.conf > /tmp/default.conf

FROM nginx:alpine
COPY --from=builder /tmp/default.conf /etc/nginx/conf.d/default.conf
# The application builder writes the site to dist/frontend/browser; copying dist/frontend
# put index.html one folder too deep, so the image never served the app (found in H-01e).
COPY --from=builder /app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
