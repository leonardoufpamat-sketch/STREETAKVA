FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium patch && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN npm install --omit=dev --no-audit --no-fund ws@8
COPY index.html peerjs.min.js arena/ ./
RUN mv index.html arena.html && patch arena.html < game.patch
USER node
EXPOSE 10000
CMD ["node","server.js"]
