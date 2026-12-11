FROM node:24.15.0-bookworm-slim AS build

WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN npm ci

COPY app/ ./
RUN npm run build

FROM nginx:stable-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/app/browser/ /usr/share/nginx/html/

EXPOSE 80
