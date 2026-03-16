FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# /api/v1 is relative — nginx on the same host proxies it to Rails
RUN VITE_API_URL=/api/v1 npm run build:web

FROM nginx:alpine

COPY --from=builder /app/dist/web /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
