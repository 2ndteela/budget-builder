FROM alpine:3.22
RUN apk add --no-cache sqlite
COPY backup.sh /usr/local/bin/backup.sh
# Same UID as the app, so any -shm/-wal file SQLite creates while reading stays writable by it.
USER 1654:1654
ENTRYPOINT ["/usr/local/bin/backup.sh"]
