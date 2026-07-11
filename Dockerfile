FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# /api/v1 is relative — nginx on the same host proxies it to Rails
RUN VITE_API_URL=/api/v1 npm run build:web

FROM nginx:alpine

COPY --from=builder /app/dist/web /usr/share/nginx/html

# nginx's stock entrypoint runs envsubst over *.template files on container
# start, resolving ${API_INTERNAL_URL} to wherever the API actually lives
# (docker-compose service name locally, Railway private-network hostname in
# prod). Only vars that are real OS env vars get substituted, so nginx's own
# runtime $variables (like $scheme, $remote_addr) are left untouched.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

EXPOSE 80
