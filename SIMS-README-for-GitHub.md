# SIMS — Student Information Management System

SIMS is a school records management application built with Expo and React Native, with a PHP and MySQL API. It runs on iOS and Android through Expo Go and can also be opened as a web application.

## What SIMS can do

- Register students and automatically generate admission numbers
- Search and filter student records, view profiles, and update student information
- Maintain guardian contacts and previous-school history
- Record class and academic-term enrolments, roll numbers, and outcomes
- Record co-curricular activities
- Upload, view, download, and remove student documents
- Record student transfers and archive withdrawn records
- Apply role-based access for Administrators, Head Teachers, Records Officers, and Class Teachers
- Let Administrators manage staff accounts, user accounts, and class-teacher assignments
- Organize classes across Nursery, Primary, and Secondary levels

## Technology

- Expo and React Native
- PHP 8.1+ API
- MySQL or MariaDB database
- XAMPP for local development on Windows

## Requirements

- Node.js 20.19 or newer and npm
- PHP 8.1 or newer with `pdo_mysql` and `mbstring` enabled
- MySQL 8.0 or MariaDB 10.6
- Expo Go on a physical iPhone or Android phone for mobile demonstrations

## Set up the database and API

1. Start Apache and MySQL from the XAMPP Control Panel.
2. Open phpMyAdmin and import the original SIMS database export supplied with this project. Import it into a clean database, and note the database name used by the export.
3. Copy `api/config.local.php.example` to `api/config.local.php`.
4. In `api/config.local.php`, enter the local MySQL host, database name, username, and password. Set a private API secret of at least 32 characters.
5. Confirm Apache has `mod_rewrite` enabled.
6. Open the API health page in a browser. For this XAMPP folder layout, use:

   ```text
   http://localhost/SIMS/SIMS/api/health
   ```

   A healthy API returns a JSON response with `"success": true` and status `"ok"`.

## Run SIMS

Open PowerShell in the project folder:

```powershell
npm install
npm.cmd start
```

For the web application, run:

```powershell
npm.cmd run web
```

For an iPhone or Android demonstration, install Expo Go, scan the QR code shown by Expo, and keep the development server running.

## Connect the app to the API

On the computer, the API address is:

```text
http://localhost/SIMS/SIMS/api
```

On a phone, use the computer's reachable network IP address in place of `localhost`, while keeping `/SIMS/SIMS/api`. Open the corresponding `/health` URL in the phone's browser to confirm the connection. The phone and computer need network access to each other, and Windows Firewall must allow Apache on the active private network.

For Expo web, add the Expo origin (usually `http://localhost:8081`) to `cors_origins` in `api/config.local.php`.

## User roles

- **Administrator:** manages staff, accounts, and class-teacher assignments, and can access student record workflows.
- **Head Teacher:** reviews and manages student records, including archive and transfer workflows.
- **Records Officer:** handles student registration and day-to-day student record updates.
- **Class Teacher:** accesses students enrolled in assigned classes.

Class Teacher accounts are linked to active Teaching staff records and assigned classes. Student enrolment determines which class students appear in.

## Demonstration

Use the [manual test checklist](docs/manual-test-checklist.md) to demonstrate the app's student, enrolment, document, transfer, and role workflows. The [API guide](api/README.md) lists the available endpoints and setup details.

## Project structure

```text
SIMS/
├── api/        PHP API, configuration example, and API documentation
├── assets/     App icons and images
├── docs/       Demonstration checklist
├── src/        Reusable screens, form controls, and API services
├── App.js      Main application and navigation flow
└── README.md   Project overview and setup guide
```
