# syntax=docker/dockerfile:1

FROM node:26-slim AS build
WORKDIR /repo
RUN npm install --global pnpm@12.21.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/contracts/package.json packages/contracts/
COPY packages/domain/package.json packages/domain/
COPY packages/seed-data/package.json packages/seed-data/
COPY packages/server-kit/package.json packages/server-kit/
RUN pnpm install --frozen-lockfile --filter @nexo/api...
COPY . .
RUN pnpm --filter @nexo/api build

FROM node:26-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=root:root /repo/apps/api/dist ./dist
COPY --from=build --chown=root:root /repo/apps/api/src/adapters/persistence/migrations ./dist/adapters/persistence/migrations
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
