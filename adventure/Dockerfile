FROM node:26-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages ./packages
COPY scripts ./scripts
RUN npm ci --ignore-scripts --no-audit --no-fund

COPY adventure ./adventure
RUN npm run build:adventure

FROM node:26-bookworm-slim
WORKDIR /app
ENV HOST=0.0.0.0
COPY --from=build /app/build/adventure ./build/adventure
COPY adventure/serve.mjs ./adventure/serve.mjs
USER node
EXPOSE 3000
CMD ["node", "adventure/serve.mjs"]
