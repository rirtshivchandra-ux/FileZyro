# Multi-stage Dockerfile for FileZyro Angular SSR Web App
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app

FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/processing-core/package.json packages/processing-core/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter @filesetu/web...

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages ./packages
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY tsconfig.base.json ./
COPY packages/shared-types ./packages/shared-types
COPY packages/processing-core ./packages/processing-core
COPY apps/web ./apps/web
RUN pnpm --filter @filesetu/shared-types build \
 && pnpm --filter @filesetu/processing-core build \
 && pnpm --filter @filesetu/web build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

RUN addgroup -S filezyro && adduser -S filezyro -G filezyro

COPY --from=builder /app/apps/web/dist/web ./dist/web
RUN chown -R filezyro:filezyro /app

USER filezyro
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/ || exit 1

CMD ["node", "dist/web/server/server.mjs"]
