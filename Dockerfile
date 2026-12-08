# syntax=docker/dockerfile:1
FROM oven/bun:1.4.5 AS base
WORKDIR /app

# Production dependencies only.
FROM base AS prod-deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# Full dependencies, then the client and server build.
FROM base AS build
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY package.json server.ts ./
USER bun
EXPOSE 3000
CMD ["bun", "server.ts"]
