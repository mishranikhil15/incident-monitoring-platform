FROM node:20-alpine AS builder

RUN apk add --no-cache tini

WORKDIR /home/node/app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["npm", "run", "start"]


FROM node:20-alpine AS production

RUN apk add --no-cache tini

WORKDIR /home/node/app

ENV NODE_ENV=production

COPY package*.json ./
RUN npm install --omit=dev

COPY --from=builder /home/node/app/dist ./dist
COPY --from=builder /home/node/app/migrations ./migrations
COPY --from=builder /home/node/app/seeders ./seeders
COPY --from=builder /home/node/app/.sequelizerc ./
COPY --from=builder /home/node/app/sequelize.config.js ./

USER node

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["npm", "run", "start"]
