# ------------------------------------------------------------------------------
# roleculus server — Express + Playwright (Chromium)
#
# We start from Microsoft's official Playwright image, which already ships:
#   - Node.js 20
#   - Chromium + every Linux system library it needs (fonts, audio libs, etc.)
# That saves us from a 50-line `apt-get install` block we'd otherwise need on a
# vanilla node:20 base.
# ------------------------------------------------------------------------------
FROM mcr.microsoft.com/playwright:v1.45.0-jammy

# All work happens here.
WORKDIR /app

# Run as the unprivileged user provided by the Playwright image (`pwuser`).
# Copy package manifests first so `npm ci` is cached as long as deps don't change.
COPY package*.json ./

# `npm ci` = clean, reproducible install from package-lock.json. `--omit=dev`
# skips devDependencies for a smaller image.
RUN npm ci --omit=dev

# Copy the rest of the source. Anything in .dockerignore is excluded.
COPY . .

# The Express app reads PORT (default 5174). We expose it for `docker run -p`.
ENV NODE_ENV=production \
    PORT=5174

EXPOSE 5174

# Drop root for runtime.
USER pwuser

# Note: server/src/index.js loads .env via `node --env-file=.env` in dev only.
# In the container, env vars are injected by docker / compose, so we call node
# directly without --env-file.
CMD ["node", "src/index.js"]
