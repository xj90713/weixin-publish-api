FROM node:22-bookworm-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

RUN corepack enable

FROM base AS deps

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches
COPY scripts ./scripts

RUN pnpm install --frozen-lockfile

FROM deps AS prod-deps

WORKDIR /app

RUN pnpm prune --prod

FROM base AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PUBLISH_API_HOST=0.0.0.0
ENV PUBLISH_API_PORT=8787
ENV PUBLISH_API_DATA_DIR=/data

RUN groupadd --system appuser \
  && useradd --system --gid appuser --create-home --home-dir /home/appuser appuser \
  && mkdir -p /data \
  && chown appuser:appuser /data

COPY --from=deps --chown=appuser:appuser /app/node_modules ./node_modules
COPY --chown=appuser:appuser package.json ./
COPY --chown=appuser:appuser run.mjs ./
COPY --chown=appuser:appuser tsconfig.json tsconfig.base.json ./
COPY --chown=appuser:appuser src ./src
COPY --chown=appuser:appuser public ./public

USER appuser

EXPOSE 8787

CMD ["node", "--import", "tsx/esm", "run.mjs"]
