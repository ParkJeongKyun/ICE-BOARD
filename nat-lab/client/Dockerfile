FROM mcr.microsoft.com/playwright:v1.49.1-noble
RUN apt-get update && apt-get install -y --no-install-recommends iproute2 iptables && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN npm init -y >/dev/null && npm install playwright-core@1.49.1 >/dev/null
COPY entry.sh driver.mjs /app/
CMD ["sh", "/app/entry.sh"]
