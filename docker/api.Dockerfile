# Multi-stage Dockerfile for FileZyro NestJS API
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app

FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/processing-core/package.json packages/processing-core/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @filesetu/api...

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages ./packages
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY tsconfig.base.json ./
COPY packages/shared-types ./packages/shared-types
COPY packages/processing-core ./packages/processing-core
COPY apps/api ./apps/api
RUN pnpm --filter @filesetu/shared-types build \
 && pnpm --filter @filesetu/processing-core build \
 && pnpm --filter @filesetu/api build

FROM node:22-alpine AS runner
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app
ENV NODE_ENV=production
ENV API_PORT=3001
ENV TEMP_DIR=/tmp/filezyro

# Create non-root user & writable temp directory
RUN addgroup -S filezyro && adduser -S filezyro -G filezyro \
 && mkdir -p /tmp/filezyro && chown -R filezyro:filezyro /app /tmp/filezyro

COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml ./
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/packages/processing-core/package.json ./packages/processing-core/
COPY --from=builder /app/packages/processing-core/dist ./packages/processing-core/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/apps/api/dist ./apps/api/dist

RUN pnpm install --prod --frozen-lockfile --filter @filesetu/api... \
 && chown -R filezyro:filezyro /app

USER filezyro
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/api/v1/health || exit 1

CMD ["node", "apps/api/dist/main.js"]
