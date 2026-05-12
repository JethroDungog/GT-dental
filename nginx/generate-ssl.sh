#!/bin/bash
# generate-ssl.sh — Generates a self-signed certificate for local HTTPS
# Run once: bash nginx/generate-ssl.sh

mkdir -p nginx/ssl

openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
  -keyout nginx/ssl/key.pem \
  -out nginx/ssl/cert.pem \
  -subj "/C=PH/ST=Metro Manila/L=Makati/O=Dental Clinic/CN=dental.local" \
  -addext "subjectAltName=IP:192.168.1.1,DNS:localhost,DNS:dental.local"

echo "✅ Self-signed SSL certificate generated at nginx/ssl/"
echo "   cert.pem — certificate"
echo "   key.pem  — private key"
echo ""
echo "📌 Import cert.pem into your browser/OS trust store to avoid HTTPS warnings."
