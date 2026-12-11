FROM node:24.15.0-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY angular.json tsconfig*.json .postcssrc.json ./
COPY public/ ./public/
COPY src/ ./src/
RUN npm run build

FROM nginx:stable-alpine AS runtime

ENV ERP_API_UPSTREAM=host.docker.internal:8080
ENV NGINX_ENVSUBST_FILTER=^ERP_API_UPSTREAM$

COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/app/browser/ /usr/share/nginx/html/

EXPOSE 80
