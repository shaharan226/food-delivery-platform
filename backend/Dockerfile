FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build
ENV NODE_ENV=production
EXPOSE 5001
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/server.js"]