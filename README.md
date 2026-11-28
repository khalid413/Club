# Gather — club management

A Laravel 13 + React 19 club application with an installable PWA, SQLite by default, and a responsive member/admin interface. The club timezone is **Africa/Casablanca**.

## Local start

Requires PHP 8.3+, Composer, and a Node version supported by Vite 8. Run from this project folder:

```sh
composer install
npm ci
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan storage:link
npm run build
php artisan club:admin
php artisan serve --host=127.0.0.1 --port=8000
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp` if needed. Do not replace an existing configured `.env`. In this Laragon workspace PHP and Composer are available at:

```powershell
& 'C:\laragon\bin\php\php-8.3.30-Win32-vs16-x64\php.exe' artisan serve --host=127.0.0.1 --port=8000
& 'C:\laragon\bin\php\php-8.3.30-Win32-vs16-x64\php.exe' 'C:\laragon\bin\composer\composer.phar' install
```

Open http://127.0.0.1:8000. For hot reload run `npm run dev` in a separate terminal. With Laragon virtual hosting, point the document root to `C:\laragon\www\club\public`, never the project root.

## Local demo

The current local workspace has sample members, check-ins and three events. To populate another local database:

```sh
php artisan db:seed --class=DemoSeeder
```

| Role | Email | Password |
| --- | --- | --- |
| Administrator | admin@gather.test | GatherAdmin!2026 |
| Member | amine@example.com | GatherMember!2026 |

All sample members use `GatherMember!2026`. The demo seeder only runs with `APP_ENV=local`. Use a fresh database and `php artisan club:admin` for a real deployment; demo credentials are for development only.

## Workflow

1. A new member selects **Join the club** and submits a photo, full name, email, and international phone number. A pending QR ticket is issued and can be downloaded. The pending ticket is also saved in that browser so it survives a reload.
2. An administrator opens **Account requests**, scans the ticket (camera, saved image, or token), or selects **Review**. They verify the details, choose Active, and set a password of at least eight characters. The administrator gives the member their email/phone and password directly.
3. The member signs in using their email or phone. **My space** includes their membership profile, recent visits and personal QR pass. The header and mobile navigation also open the pass.
4. The administrator scans the member’s pass on arrival. The server checks account status and records the day, hour and minute. A database constraint prevents more than one check-in per member per club day. Duplicate scans return the existing check-in status.
5. **Attendance** shows monthly activity and a searchable daily list, with CSV export. **Members** supports contact edits, password resets, suspension and reactivation.
6. Administrators create, edit and delete events with cover images, title, description, date/time, location, and optional capacity. Selecting no recipients makes an event general. Selected recipients make it private. Members reserve/cancel a place; the capacity bar uses actual reservations. Reducing capacity below existing bookings is rejected. Removing recipients also removes their reservations.

The QR includes the requested name, email and phone together with a random ticket token. The server uses the token to look up the member; edited QR contact fields cannot change the member’s identity. Keep the pass private. A static pass can be copied, so the manager should also check the member’s photo/name when needed.

## Phone installation

Deploy at the root of an **HTTPS** domain. Manifest icons, a standalone display mode, and a service worker are included. Android browsers can offer Install app; iPhone users use Safari → Share → Add to Home Screen. Desktop users also have an Install app button in the sidebar.

Camera scanning requires HTTPS or localhost. An HTTP LAN address is not a substitute for HTTPS on a phone. Image scanning and manual ticket entry are provided as alternatives. Camera permission and the native install experience still need verification on the actual target phones.

An internet connection is required for sign-in, passes, reservations and check-ins. Offline navigation shows a reconnect screen. Authenticated pages, API responses and member photos are not cached by the service worker. There is no offline attendance queue.

## Validation

```sh
php artisan test
npm run build
npx playwright test
```

Backend tests use an isolated in-memory SQLite database. Browser tests use Chrome, the running server at port 8000, and the seeded local demo. They cover desktop/mobile navigation, event creation/deletion, member login, displayed QR image scanning and the offline fallback. Screenshots are written to `test-results/` (gitignored). The browser event test creates and removes one temporary event. The QR test may record today's check-in for the sample member Sara.

## Production setup

- Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` to the HTTPS URL, and `SESSION_SECURE_COOKIE=true`.
- Configure a persistent database (SQLite for a small single-server installation, or MySQL), backups, and writable `storage` and `bootstrap/cache` directories.
- Run migrations, create the storage link, build the frontend, and create an administrator with `club:admin`. Keep the generated application key stable.
- Serve only the `public` directory. Use PHP-FPM/Apache or an equivalent production server rather than `artisan serve`.
- Run `php artisan optimize` after configuration is finalized.

Notifications are an intentional placeholder for the next version. Password delivery is manual; automated email, push notifications, email verification, and self-service password recovery are not part of this version. Attendance records are retained when an account is suspended.
