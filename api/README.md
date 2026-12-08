# SIMS PHP API

This API connects the Expo app to MySQL. For a fresh install, create the schema with `api/schema.sql`; the API itself does not create or migrate tables. The database name defaults to `school_student_info_db`.

## Setup in XAMPP

The API requires PHP 8.1 or newer with the `pdo_mysql` and `mbstring` extensions enabled.

1. For the complete coursework demo in one import, use `database/sims-coursework-demo.sql` from the project root. It creates the schema, lookup rows, and fictional demonstration records. Alternatively, create `school_student_info_db` and import `api/schema.sql` in phpMyAdmin. Import only into a new/empty database; these are not migration scripts.
2. Copy `api/config.local.php.example` to `api/config.local.php`.
3. Set the database credentials and a private random `api_secret` of at least 32 characters. `config.local.php` is ignored by Git.
4. To create the first Administrator on a fresh database, run from the project root: `php api/bootstrap-admin.php admin "System Administrator"`. Save the one-time password printed by the script. It refuses to run if an active Administrator already exists.
5. Run `api/seed-classes.sql` and `api/seed-terms-2026.sql` in phpMyAdmin if you need the sample class and 2026 term records. Verify the dates against your school's calendar.
6. Confirm Apache's `mod_rewrite` is enabled, then open the health URL. For a project installed as `htdocs/SIMS/SIMS`, it is `http://localhost/SIMS/SIMS/api/health`.

Use the `SIMS_CORS_ORIGINS` environment variable or `cors_origins` in the local config to allow the Expo web origin, for example `http://localhost:8081`. Native Expo clients do not send a browser origin header. Do not expose a local XAMPP server to the internet without HTTPS and appropriate deployment hardening.

On a phone, the app uses the Expo development server's LAN address for the API when available. Keep the phone and computer on the same Wi-Fi network and ensure the computer's firewall allows incoming connections to Apache. Otherwise, enter the computer's Wi-Fi IP address in the API address field; `localhost` on a phone refers to the phone itself.

## Authentication

`POST /auth/login` accepts `{"username":"...","password":"..."}` and returns a short-lived bearer token. The first Administrator is created by the CLI bootstrap script; other users can be provisioned by an Administrator in the app. Passwords are stored with PHP `password_hash()`, and the API never exposes password hashes.

Include the returned token on protected requests:

```http
Authorization: Bearer <token>
```

`GET /auth/me` returns the current active user. Tokens are signed with `api_secret` and become invalid when the user account is disabled or removed.

## Endpoints

All responses are JSON. Successful responses use `{"success":true,"data":...}`; list responses also include pagination metadata.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Verify database connectivity |
| POST | `/auth/login` | Sign in and receive a bearer token |
| GET | `/auth/me` | Return the signed-in user |
| GET | `/classes` | List classes for selection |
| GET | `/terms` | List academic terms |
| GET/POST | `/admin/staff` | Administrator: list or create staff records |
| PATCH | `/admin/staff/{staffId}` | Administrator: update a staff record |
| GET/POST | `/admin/users` | Administrator: list accounts without password hashes or create an account |
| PATCH | `/admin/users/{userId}` | Administrator: update a role, linked staff, active state, or password |
| PATCH | `/admin/classes/{classId}/teacher` | Administrator: assign or unassign an active teaching staff member |
| GET | `/students?search=&status=&class_id=&limit=&offset=` | Search and page through students |
| GET | `/students/{id}` | Get a student with class, term, guardians, prior schools, enrolments, activities, documents, and transfers |
| POST | `/students` | Create a student and their guardian records |
| PATCH | `/students/{id}` | Update supplied student fields |
| POST | `/students/{id}/transfer` | Record a transfer and release the student's current class |
| DELETE | `/students/{id}` | Archive as `Withdrawn`; records are not physically deleted |
| GET/POST | `/students/{id}/guardians` | List or link a guardian to the student |
| PATCH/DELETE | `/students/{id}/guardians/{guardianId}` | Update or unlink a guardian |
| GET/POST | `/students/{id}/previous-schools` | List or record previous-school history |
| PATCH/DELETE | `/students/{id}/previous-schools/{historyId}` | Update or remove previous-school history |
| GET/POST | `/students/{id}/enrolments` | List or record a class placement for a term |
| PATCH | `/students/{id}/enrolments/{enrolmentId}` | Update the outcome or roll number |
| GET/POST | `/students/{id}/activities` | List or record co-curricular participation |
| PATCH/DELETE | `/students/{id}/activities/{activityId}` | Update or remove an activity record |
| GET/POST | `/students/{id}/documents` | List documents or upload a PDF/JPEG/PNG (maximum 10 MB) |
| GET | `/students/{id}/documents/{documentId}/download` | Download a document through authenticated API access |
| DELETE | `/students/{id}/documents/{documentId}` | Delete a document record and its stored file |

Creating a student requires the student fields in the schema and a non-empty `guardians` array. The API generates the admission number in the format `SIMS-{admission year}-{student ID}` (for example, `SIMS-2026-000123`); it is returned in the creation response and cannot be changed. Each guardian needs `full_name`, `relationship`, `phone`, and a boolean `is_primary_contact`; exactly one guardian must be marked primary. Creation and guardian linking are transactional.

Student changes are recorded in `audit_log`. The API restricts student creation and updates to administrators, head teachers, and records officers; only administrators and head teachers may archive records. All other student reads and lookup endpoints require a valid signed-in user.

The app's **Staff & accounts** screen is Administrator-only. Class Teacher accounts must be linked to an active teaching staff record, and classes must be assigned to that staff member before they can see students in the class. New passwords must contain at least 12 characters and are hashed on the server. The API never returns stored password hashes, and it prevents disabling or demoting the last active Administrator.

A transfer request requires `transfer_date` and may include `destination_school`, `reason`, and `cleared_by`. The API records the transfer, changes the student's status to `Transferred`, clears the current class, and audits both records in one transaction. Set the transfer status through this endpoint rather than a student update.

Enrolment records are the source of truth for class placement history. Use the enrolment endpoint to change class or school level; editing a student's profile does not change enrolment placement. Transferred and archived students have their current class released and current enrolment marked `Left`.

Uploaded student files are stored outside the public web path by default in `api/private_documents`, which denies direct web requests. Back up this directory with the database. `document_storage_dir` can point to a protected folder outside `htdocs` in `config.local.php`. Attendance and discipline are not implemented because the supplied schema has no tables for them.

## Example: create a student

```json
{
  "first_name": "Amina",
  "last_name": "Example",
  "date_of_birth": "2018-04-12",
  "gender": "Female",
  "school_level": "Primary",
  "class_id": 1,
  "status": "Active",
  "admission_date": "2026-01-12",
  "term_id": 1,
  "guardians": [
    {
      "full_name": "Guardian Example",
      "relationship": "Mother",
      "phone": "0700000000",
      "is_primary_contact": true,
      "is_fee_payer": true
    }
  ]
}
```
