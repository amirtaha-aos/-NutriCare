FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir /data && chown node:node /data
COPY *.cjs reference-foods.json ./
USER node
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3001 CARE_DATA_FILE=/data/care.enc
EXPOSE 3001
CMD ["node", "server.cjs"]
