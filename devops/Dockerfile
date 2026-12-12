# syntax=docker/dockerfile:1
# Production-ready multi-stage Dockerfile compatible with Podman and Docker

# ---- Stage 1: Install Production Dependencies ----
FROM node:20-alpine AS deps

WORKDIR /app

COPY backend/package.json backend/package-lock.json* ./
RUN npm ci --omit=dev && npm cache clean --force

# ---- Stage 2: Production Runtime ----
FROM node:20-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

# Create non-root system group and user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Copy production dependencies from builder stage
COPY --from=deps /app/node_modules ./node_modules
COPY backend/package.json ./
COPY backend/server.js ./
COPY backend/config ./config
COPY backend/controllers ./controllers
COPY backend/middleware ./middleware
COPY backend/models ./models
COPY backend/routes ./routes
COPY backend/services ./services
COPY backend/utils ./utils

# Prepare writable uploads directory owned by non-root user
RUN mkdir -p /app/uploads && chown -R appuser:appgroup /app

USER appuser

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://localhost:5000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
