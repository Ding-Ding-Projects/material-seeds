FROM nginxinc/nginx-unprivileged:1.28-alpine
COPY site/ /usr/share/nginx/html/
EXPOSE 8080
