FROM node:22-alpine
WORKDIR /app
# PeerJS 시그널링 서버 (방 번호로 연결: 공개 서버 0.peerjs.com 대신)
RUN npm init -y >/dev/null && npm install peer@1.0.2 >/dev/null
COPY server.mjs /app/server.mjs
CMD ["node", "/app/server.mjs"]
