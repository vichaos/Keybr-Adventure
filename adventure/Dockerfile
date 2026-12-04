FROM node:26-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages ./packages
COPY scripts ./scripts
RUN npm ci --ignore-scripts --no-audit --no-fund

COPY . .
RUN npm run build:adventure

FROM node:26-bookworm-slim
WORKDIR /app
ENV HOST=0.0.0.0 KEYBR_DATA_DIR=/data
COPY --from=build /app/build/adventure ./build/adventure
COPY adventure/serve.mjs adventure/progress-api.mjs adventure/profiles.mjs adventure/game.mjs adventure/story.mjs adventure/access.mjs adventure/admin-password.mjs ./adventure/
USER node
EXPOSE 3000
CMD ["node", "adventure/serve.mjs"]
