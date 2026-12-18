FROM node:24-bookworm-slim
WORKDIR /app/apps/web
ENV NEXT_TELEMETRY_DISABLED=1 API_URL=http://api:8080
COPY apps/web/package*.json ./
RUN npm ci
COPY packages/ui /app/packages/ui
COPY apps/web .
RUN npm run build
CMD ["npm","start"]
