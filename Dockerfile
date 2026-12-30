FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN npm install --omit=dev --no-audit --no-fund ws@8
COPY icons/ ./icons/
COPY manifest.webmanifest apple-touch-icon.png ./
COPY assets47/ ./assets47/
COPY kart.html kart56.png pista57.png index.html peerjs.min.js arena/ ./
USER node
EXPOSE 10000
CMD ["node","server.js"]
