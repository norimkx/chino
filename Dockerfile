FROM node:22-alpine

RUN apk add --no-cache openssl

WORKDIR /app
RUN chown node:node /app

USER node

COPY --chown=node:node package*.json .
RUN npm ci

COPY --chown=node:node . .
RUN npx prisma generate && npm run build

CMD ["npm", "start"]
