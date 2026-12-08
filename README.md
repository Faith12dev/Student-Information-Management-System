# SIMS — Student Information Management System

SIMS is a school student-record app built with Expo / React Native and a PHP/MySQL API. It supports Android, iOS through Expo Go, and the web during local development.

## Features

- Student registration with automatically generated admission numbers, profile editing, search, status filters, and pagination
- Guardian contacts, previous-school history, class and term enrolments, co-curricular activities, and student documents
- Student transfers and archive-as-withdrawn workflow
- Role-based access for Administrators, Head Teachers, Records Officers, and Class Teachers
- Administrator tools for staff accounts, user accounts, and class-teacher assignments

Attendance and discipline are not included because the supplied database design has no tables for them. The app does not yet provide report or audit-log screens, or screens for maintaining class and term records.

## Requirements

- Node.js 20.19 or newer and npm
- PHP 8.1 or newer with `pdo_mysql` and `mbstring`
- MySQL 8.0 or MariaDB 10.6
- XAMPP is a convenient local Windows setup

## Database and API setup

1. Start Apache and MySQL.
2. In phpMyAdmin, import [`database/sims-coursework-demo.sql`](database/sims-coursework-demo.sql) to create the database, tables, lookup rows, and fictional demo records in one step. Import only into a fresh database; it is not a migration script. The separate schema and seed files are also available under `api/`.
3. Copy `api/config.local.php.example` to `api/config.local.php`. Set the database credentials and replace the example API secret with a private random value of at least 32 characters. Do not commit `config.local.php`.
4. If you imported only `api/schema.sql`, run the repeatable sample-data scripts in phpMyAdmin to add class and term choices:
   - `api/seed-classes.sql` adds Baby, Middle, and Top Class; P.1–P.7; and S.1–S.6.
   - `api/seed-terms-2026.sql` adds Uganda's 2026 term records if missing. Check dates against your school's calendar before using them for official records.
5. From the project root, create the first admin account in a new database:

   ```powershell
   php api/bootstrap-admin.php admin "System Administrator"
   ```

   The script prints a randomly generated one-time password. Save it securely, sign in, and change it. It refuses to create another bootstrap account when an active Administrator already exists.
6. Open the API health endpoint in a browser. If your checkout is under `htdocs/SIMS/SIMS`, use `http://localhost/SIMS/SIMS/api/health`. It should return `{"success":true,"data":{"status":"ok"}}`.

Uploaded documents are stored in `api/private_documents` by default and that folder denies direct web access. Back it up separately from the database. The application limit is 10 MB; PHP's `upload_max_filesize` and `post_max_size` must also allow the upload size.

The coursework SQL bundle contains fictional sample records. It does not export the current local database, user accounts/password hashes, uploaded files, or real student information. Create the Administrator separately using the CLI bootstrap step above.

## Run the app

From the project root:

```powershell
npm install
npm.cmd start
```

For the web version, run `npm.cmd run web` and open the local URL printed by Expo. For iPhone or Android, install Expo Go, scan the QR code, and keep the Expo server running.

The sign-in screen's API address must point to this computer's API. On the computer use `http://localhost/SIMS/SIMS/api`. On a phone, replace `localhost` with the computer's reachable IP address and keep the `/SIMS/SIMS/api` path. Confirm `.../api/health` opens in the phone's browser before signing in. The phone and computer must be able to reach one another over the network, and Windows Firewall must allow Apache on the private network.

If you install the project at a different Apache path, set `EXPO_PUBLIC_API_PATH` in a root `.env` file to the path ending in `/api` (for example `/SIMS/api`). The app uses this as its default API path; you can still change the full API address on the sign-in screen.

For Expo web, allow its local origin (usually `http://localhost:8081`) in `cors_origins` in `api/config.local.php`.

## Role setup

Use the Administrator-only **Manage staff & accounts** screen to create staff and user records. A Class Teacher account needs an active Teaching staff record and a class assignment. Students must be enrolled in that class to appear for that teacher.

## Repository safety

Do not commit credentials, `api/config.local.php`, private uploaded files, database exports containing real people, or real student records. Use fictional data for demonstrations. Review `git status` and the staged diff before pushing.

See [`api/README.md`](api/README.md) for API endpoints, roles, and additional setup details.
Use [`docs/manual-test-checklist.md`](docs/manual-test-checklist.md) as a concise demonstration checklist.
