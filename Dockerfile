# Build stage
FROM node:20-alpine AS builder

ARG GIT_SHA=dev
ARG APP_VERSION=0.0.0

WORKDIR /app

RUN apk add --no-cache libc6-compat python3 make g++

ENV NODE_OPTIONS=--max-old-space-size=2048

COPY package.json package-lock.json .npmrc ./
RUN npm ci --legacy-peer-deps

COPY . .

RUN npm run build
RUN npm run build:server

# Runtime stage
FROM node:20-alpine

ARG GIT_SHA=dev
ARG APP_VERSION=0.0.0
ENV GIT_SHA=$GIT_SHA APP_VERSION=$APP_VERSION

WORKDIR /app

RUN apk add --no-cache libc6-compat wget python3 make g++

COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --legacy-peer-deps

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.js ./server.js

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost:3000/api/health || exit 1

CMD ["node", "server.js"]
