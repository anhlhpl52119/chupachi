FROM oven/bun:1.4.4 AS build
WORKDIR /app

COPY package.json bun.lock ./
COPY apps/web/package.json apps/web/package.json
# The root prepare script installs Git hooks, which are not needed in an image.
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --filter web --frozen-lockfile --ignore-scripts

COPY apps/web/ apps/web/

# Vite embeds this public URL in the frontend bundle at build time.
ARG VITE_API_BASE_URL
RUN bun run --cwd apps/web --bun build --outDir /app/dist

FROM nginx:alpine AS production
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 80
