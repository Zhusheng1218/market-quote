#!/bin/sh
set -eu

export PORT="${PORT:-10000}"
envsubst '$PORT' < /etc/market-quote/nginx.conf.template > /run/market-quote-nginx.conf
nginx -t -c /run/market-quote-nginx.conf
exec supervisord -c /etc/market-quote/supervisord.conf
