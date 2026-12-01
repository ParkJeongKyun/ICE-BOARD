FROM alpine:3.20
RUN apk add --no-cache iptables iproute2
COPY entry.sh /entry.sh
CMD ["sh", "/entry.sh"]
