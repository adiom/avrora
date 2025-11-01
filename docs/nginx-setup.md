# Настройка nginx для avrora.click

> Требуются права sudo. В текущей среде без sudo выполнить установку невозможно, но ниже полный чеклист.

## 1. Установка nginx и certbot

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx
```

Проверка:
```bash
nginx -v
sudo systemctl enable nginx
sudo systemctl start nginx
sudo systemctl status nginx
```

## 2. Базовый конфиг (HTTP → далее HTTPS)

Скопируй содержимое из `docs/nginx.conf` в файл:
```bash
sudo nano /etc/nginx/sites-available/avrora.click
```

Создай симлинк и отключи default:
```bash
sudo ln -s /etc/nginx/sites-available/avrora.click /etc/nginx/sites-enabled/avrora.click
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Проверка:
```bash
curl -I http://avrora.click
```

## 3. Запуск приложения (уже сделано локальным pm2)

Приложение слушает порт `3000`. Убедись:
```bash
ss -tulpn | grep 3000
```

Если хочешь автозапуск через systemd (pm2 resurrect):

Создай `/etc/systemd/system/pm2-adiom.service`:
```
[Unit]
Description=PM2 process manager
After=network.target

[Service]
Type=forking
User=adiom
LimitNOFILE=infinity
LimitNPROC=infinity
LimitCORE=infinity
Environment=PATH=/home/adiom/.local/share/pnpm:/usr/local/bin:/usr/bin:/bin
Environment=PNPM_HOME=/home/adiom/.local/share/pnpm
PIDFile=/home/adiom/.pm2/pm2.pid
ExecStart=/home/adiom/aurora-2/node_modules/.bin/pm2 resurrect
ExecReload=/home/adiom/aurora-2/node_modules/.bin/pm2 reload all
ExecStop=/home/adiom/aurora-2/node_modules/.bin/pm2 kill
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable pm2-adiom
sudo systemctl start pm2-adiom
```

## 4. Получение SSL сертификата (Let's Encrypt)

```bash
sudo certbot --nginx -d avrora.click -d www.avrora.click --agree-tos -m you@example.com --redirect
```

Проверка автообновления:
```bash
sudo systemctl list-timers | grep certbot
```

Тест принудительного обновления:
```bash
sudo certbot renew --dry-run
```

## 5. Усиление безопасности

Добавь в HTTPS-блок (certbot часть уже вставит):
```
add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
add_header X-Frame-Options DENY;
add_header X-Content-Type-Options nosniff;
add_header Referrer-Policy strict-origin-when-cross-origin;
add_header Permissions-Policy interest-cohort=();
```

Опционально:
```bash
sudo openssl dhparam -out /etc/ssl/certs/dhparam.pem 2048
```
Затем в сервере 443:
```
ssl_dhparam /etc/ssl/certs/dhparam.pem;
```

## 6. Логи и ротация

Nginx стандартно:
```
/var/log/nginx/access.log
/var/log/nginx/error.log
```
Ротация: `/etc/logrotate.d/nginx` (обычно уже настроено).

## 7. Быстрый rollback

Если после деплоя 502/503:
1. Проверить pm2:  
   ```bash
   /home/adiom/aurora-2/node_modules/.bin/pm2 status
   ```
2. Перезапустить:  
   ```bash
   /home/adiom/aurora-2/node_modules/.bin/pm2 restart aurora
   ```
3. Проверить nginx конфиг:  
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```

## 8. Чеклист перед продом

- [ ] DNS указывает на 176.108.254.114 (проверено dig)
- [ ] Приложение отвечает на http://176.108.254.114:3000
- [ ] Nginx reverse proxy отдаёт http://avrora.click (HTTP)
- [ ] Certbot выдан сертификат и настроен редирект на HTTPS
- [ ] pm2 resurrect настроен (systemd unit создан)
- [ ] Заголовки безопасности добавлены
- [ ] HSTS активирован (после тестирования)

## 9. Команды для быстрой диагностики

```bash
curl -I http://avrora.click
curl -I https://avrora.click
sudo tail -n 100 /var/log/nginx/error.log
sudo tail -n 200 /var/log/nginx/access.log | awk '{print $9}' | sort | uniq -c
/home/adiom/aurora-2/node_modules/.bin/pm2 logs aurora --lines 50
```

## 10. Альтернатива без nginx (если не получить sudo)

Можно временно использовать Cloudflare proxy + открыть порт 3000 (не рекомендовано для продакшена) или запустить Caddy в Docker (требует тоже доступ к порту 80/443 → обычно root).

---

Готово. После получения sudo выполните шаги 1–4 и приложение будет доступно по HTTPS.