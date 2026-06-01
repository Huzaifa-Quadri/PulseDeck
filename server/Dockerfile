# ---- build stage ----
FROM node:20-alpine AS build
WORKDIR /app

# Install all deps (incl. dev) needed to compile TypeScript
COPY package*.json ./
RUN npm ci

# Compile src/ -> dist/
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- runtime stage ----
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Only production deps in the final image
COPY package*.json ./
RUN npm ci --omit=dev

# Bring compiled output from the build stage
COPY --from=build /app/dist ./dist

# Render injects PORT; config.ts reads it (defaults to 4000)
EXPOSE 4000

# Run as the built-in non-root user
USER node

CMD ["node", "dist/index.js"]
