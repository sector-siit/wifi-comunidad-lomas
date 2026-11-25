# -----------------------------------------------------------------------------
# Production Environment Dockerfile
# -----------------------------------------------------------------------------

FROM node:26-alpine AS base

RUN apk add --no-cache ca-certificates
COPY certs/ /usr/local/share/ca-certificates/
RUN update-ca-certificates

# Node 25+ ya no incluye corepack. Mantener la versión igual a "packageManager" de package.json.
RUN npm install -g pnpm@12.23.0

WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml .npmrc* ./
RUN pnpm install --frozen-lockfile --prod=false --ignore-scripts=false

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=4096 --use-system-ca"

# Las variables de ejecución llegan en .env.production (ver ci/write-env.sh), no como
# build-args. Las pruebas van antes del build: si fallan, no hay imagen.
RUN npx prisma generate && NODE_ENV=test pnpm test && NODE_ENV=production pnpm run build

FROM base AS runner
WORKDIR /app

# No declarar acá DATABASE_URL ni UNIFI_*: un ENV vacío taparía el valor de .env.production.
ENV NODE_OPTIONS="--use-system-ca"
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

CMD ["node", "server.js"]
