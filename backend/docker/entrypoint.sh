#!/bin/sh
set -e

# Đảm bảo các thư mục lưu trữ cần thiết tồn tại
mkdir -p /var/www/backend/storage/app/public/uploads \
         /var/www/backend/storage/framework/cache/data \
         /var/www/backend/storage/framework/sessions \
         /var/www/backend/storage/framework/views \
         /var/www/backend/storage/logs \
         /var/www/backend/bootstrap/cache

# Tạo storage link nếu chưa có
php artisan storage:link || true

# Phân quyền cho storage và cache
chown -R www-data:www-data /var/www/backend/storage /var/www/backend/bootstrap/cache || true
chmod -R 775 /var/www/backend/storage /var/www/backend/bootstrap/cache || true

exec "$@"
