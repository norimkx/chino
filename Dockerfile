FROM node:24-alpine

WORKDIR /app
RUN chown node:node /app

USER node

COPY --chown=node:node package*.json .
RUN npm ci

COPY --chown=node:node . .
RUN DATABASE_URL="postgresql://dummy" npx prisma generate && npm run build

CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/index.js"]
