FROM node:22-bookworm-slim AS frontend-build
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PORT=10000
RUN apt-get update \
    && apt-get install -y --no-install-recommends nginx supervisor gettext-base \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install -r requirements.txt
COPY backend/app/ ./app/
COPY --from=frontend-build /build/frontend/dist/ /srv/market-quote/
COPY deploy/nginx.conf.template /etc/market-quote/nginx.conf.template
COPY deploy/supervisord.conf /etc/market-quote/supervisord.conf
COPY deploy/entrypoint.sh /usr/local/bin/market-quote
RUN chmod 755 /usr/local/bin/market-quote
EXPOSE 10000
CMD ["/usr/local/bin/market-quote"]
