# ANGKASAPURA DISPLAY — production image (bun + Next.js + prisma + worker)
FROM oven/bun:1-slim

WORKDIR /app
ENV NODE_ENV=production

# 1) Dependencies (cached layer)
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# 2) Source
COPY prisma ./prisma
COPY prisma.config.ts ./
COPY src ./src
COPY worker ./worker
COPY scripts ./scripts
COPY public ./public
COPY next.config.ts tsconfig.json eslint.config.mjs ./

# 3) Prisma client + Next build
RUN bun run db:generate
RUN bun run build

EXPOSE 3000
CMD ["bun", "run", "start"]
