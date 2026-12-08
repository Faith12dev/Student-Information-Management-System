# SIMS manual demonstration checklist

Use fictional names and contact details. Start Apache and MySQL, confirm the API health URL returns `success: true`, start Expo, then sign in with the local Administrator account.

## Administrator

- Open the student list; search by name/admission number and try the status and class filters.
- Register a student without entering an admission number. Confirm the generated number appears in the saved profile.
- Edit the student, then add a guardian, previous school, term enrolment, and co-curricular activity. Reopen the profile to confirm each record persists.
- Upload a small PDF or image, download it, then remove it and confirm it no longer appears.
- Record a transfer and confirm the student status and class placement update. Separately archive a test student and confirm it is marked withdrawn.
- Create a staff record and a user account. Assign a class to a Teaching staff member and link a Class Teacher account to that staff member.
- Sign out, then sign in as each created role and confirm the available actions follow that role's access.

## Role checks

- Records Officer: can create and edit student records, but cannot use Administrator account management or archive students.
- Head Teacher: can review and edit student records and archive them, but cannot manage Administrator-only accounts.
- Class Teacher: must be linked to active Teaching staff and assigned a class; confirm only students enrolled in the assigned class appear.

## Known scope limits

Attendance and discipline are not available because the supplied schema has no tables for them. Class and term maintenance, reports, and audit-log viewing are also not provided as app screens. Seed classes and terms through the SQL scripts for this demonstration.

## Phone and web

- Web: open the local URL printed by Expo and sign in using the computer API address.
- Expo Go: scan the Expo QR code. On the phone, open the API health URL in Safari before signing in. If it does not load, troubleshoot network reachability first; the app and API cannot communicate until that URL is reachable.
