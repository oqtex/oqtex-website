#!/usr/bin/env bash
# Collects only the public website files into dist/, which is what Cloudflare serves.
# README, LICENSE, CNAME and the workflow files stay out of the public site.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf dist
mkdir dist
cp -R index.html 404.html _headers css js fonts images dist/
