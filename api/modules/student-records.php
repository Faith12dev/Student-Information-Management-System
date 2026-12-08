<?php
declare(strict_types=1);

function requireStudentRecord(PDO $pdo, int $studentId, bool $lock = false): array
{
    $statement = $pdo->prepare(
        'SELECT student_id, school_level, status FROM students WHERE student_id = :student_id'
        . ($lock ? ' FOR UPDATE' : '')
    );
    $statement->execute(['student_id' => $studentId]);
    $student = $statement->fetch();
    if (!$student) {
        throw new ApiException('Student not found.', 404);
    }

    return $student;
}

function guardianFields(array $body, bool $partial = false): array
{
    $fields = [];
    foreach (['full_name' => 100, 'phone' => 20] as $field => $maxLength) {
        if (!$partial || array_key_exists($field, $body)) {
            $fields[$field] = requiredString($body, $field, $maxLength);
        }
    }
    if (!$partial || array_key_exists('relationship', $body)) {
        $fields['relationship'] = enumValue($body, 'relationship', ['Father', 'Mother', 'Guardian', 'Sponsor', 'Other']);
    }
    foreach (['alt_phone' => 20, 'email' => 100, 'occupation' => 60, 'address' => 150, 'national_id' => 30] as $field => $maxLength) {
        if (!$partial || array_key_exists($field, $body)) {
            $fields[$field] = optionalString($body, $field, $maxLength);
        }
    }

    return $fields;
}

function listStudentGuardians(PDO $pdo, int $studentId): array
{
    requireStudentRecord($pdo, $studentId);
    $statement = $pdo->prepare(
        'SELECT g.guardian_id, g.full_name, g.relationship, g.phone, g.alt_phone, g.email,
                g.occupation, g.address, g.national_id, sg.is_primary_contact, sg.is_fee_payer
         FROM student_guardians sg
         INNER JOIN guardians g ON g.guardian_id = sg.guardian_id
         WHERE sg.student_id = :student_id
         ORDER BY sg.is_primary_contact DESC, g.full_name'
    );
    $statement->execute(['student_id' => $studentId]);

    return $statement->fetchAll();
}

function addStudentGuardian(PDO $pdo, int $studentId, array $body, array $user): int
{
    $fields = guardianFields($body);
    $primary = $body['is_primary_contact'] ?? false;
    $feePayer = $body['is_fee_payer'] ?? false;
    if (!is_bool($primary) || !is_bool($feePayer)) {
        throw new ApiException('Guardian contact flags must be true or false.');
    }

    $pdo->beginTransaction();
    try {
        requireStudentRecord($pdo, $studentId, true);
        $count = $pdo->prepare('SELECT COUNT(*) FROM student_guardians WHERE student_id = :student_id');
        $count->execute(['student_id' => $studentId]);
        if ((int) $count->fetchColumn() === 0 && !$primary) {
            throw new ApiException('The first guardian must be the primary contact.');
        }
        if ($primary) {
            $pdo->prepare('UPDATE student_guardians SET is_primary_contact = 0 WHERE student_id = :student_id')
                ->execute(['student_id' => $studentId]);
        }

        $statement = $pdo->prepare(
            'INSERT INTO guardians (full_name, relationship, phone, alt_phone, email, occupation, address, national_id)
             VALUES (:full_name, :relationship, :phone, :alt_phone, :email, :occupation, :address, :national_id)'
        );
        $statement->execute($fields);
        $guardianId = (int) $pdo->lastInsertId();
        $link = $pdo->prepare(
            'INSERT INTO student_guardians (student_id, guardian_id, is_primary_contact, is_fee_payer)
             VALUES (:student_id, :guardian_id, :is_primary_contact, :is_fee_payer)'
        );
        $link->execute([
            'student_id' => $studentId,
            'guardian_id' => $guardianId,
            'is_primary_contact' => $primary ? 1 : 0,
            'is_fee_payer' => $feePayer ? 1 : 0,
        ]);
        audit($pdo, (int) $user['user_id'], 'INSERT', 'guardians', $guardianId, 'Guardian linked to student ' . $studentId . '.');
        $pdo->commit();

        return $guardianId;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function updateStudentGuardian(PDO $pdo, int $studentId, int $guardianId, array $body, array $user): void
{
    $fields = guardianFields($body, true);
    $hasPrimary = array_key_exists('is_primary_contact', $body);
    $hasFeePayer = array_key_exists('is_fee_payer', $body);
    if (isset($body['is_primary_contact']) && !is_bool($body['is_primary_contact'])) {
        throw new ApiException('is_primary_contact must be true or false.');
    }
    if (isset($body['is_fee_payer']) && !is_bool($body['is_fee_payer'])) {
        throw new ApiException('is_fee_payer must be true or false.');
    }
    if ($fields === [] && !$hasPrimary && !$hasFeePayer) {
        throw new ApiException('Provide at least one guardian field to update.');
    }

    $pdo->beginTransaction();
    try {
        requireStudentRecord($pdo, $studentId, true);
        $linkCheck = $pdo->prepare(
            'SELECT is_primary_contact FROM student_guardians
             WHERE student_id = :student_id AND guardian_id = :guardian_id FOR UPDATE'
        );
        $linkCheck->execute(['student_id' => $studentId, 'guardian_id' => $guardianId]);
        $link = $linkCheck->fetch();
        if (!$link) throw new ApiException('Guardian is not linked to this student.', 404);

        if (($body['is_primary_contact'] ?? null) === false && (bool) $link['is_primary_contact']) {
            throw new ApiException('Choose another primary contact before removing this flag.');
        }
        if (($body['is_primary_contact'] ?? false) === true) {
            $pdo->prepare('UPDATE student_guardians SET is_primary_contact = 0 WHERE student_id = :student_id')
                ->execute(['student_id' => $studentId]);
        }

        if ($fields !== []) {
            $fields['guardian_id'] = $guardianId;
            $fields['updated_at'] = date('Y-m-d H:i:s');
            $assignments = array_map(static fn (string $field): string => $field . ' = :' . $field, array_keys(guardianFields($body, true)));
            $assignments[] = 'updated_at = :updated_at';
            $pdo->prepare('UPDATE guardians SET ' . implode(', ', $assignments) . ' WHERE guardian_id = :guardian_id')
                ->execute($fields);
        }
        if ($hasPrimary || $hasFeePayer) {
            $linkFields = ['student_id' => $studentId, 'guardian_id' => $guardianId];
            $assignments = [];
            foreach (['is_primary_contact', 'is_fee_payer'] as $field) {
                if (array_key_exists($field, $body)) {
                    $assignments[] = $field . ' = :' . $field;
                    $linkFields[$field] = $body[$field] ? 1 : 0;
                }
            }
            $pdo->prepare('UPDATE student_guardians SET ' . implode(', ', $assignments) . ', updated_at = :updated_at WHERE student_id = :student_id AND guardian_id = :guardian_id')
                ->execute($linkFields + ['updated_at' => date('Y-m-d H:i:s')]);
        }
        audit($pdo, (int) $user['user_id'], 'UPDATE', 'guardians', $guardianId, 'Guardian details updated for student ' . $studentId . '.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function deleteStudentGuardian(PDO $pdo, int $studentId, int $guardianId, array $user): void
{
    $pdo->beginTransaction();
    try {
        requireStudentRecord($pdo, $studentId, true);
        $statement = $pdo->prepare(
            'SELECT is_primary_contact FROM student_guardians
             WHERE student_id = :student_id AND guardian_id = :guardian_id FOR UPDATE'
        );
        $statement->execute(['student_id' => $studentId, 'guardian_id' => $guardianId]);
        $link = $statement->fetch();
        if (!$link) throw new ApiException('Guardian is not linked to this student.', 404);

        $count = $pdo->prepare('SELECT COUNT(*) FROM student_guardians WHERE student_id = :student_id');
        $count->execute(['student_id' => $studentId]);
        if ((int) $count->fetchColumn() <= 1) {
            throw new ApiException('A student must keep at least one guardian.');
        }

        $pdo->prepare('DELETE FROM student_guardians WHERE student_id = :student_id AND guardian_id = :guardian_id')
            ->execute(['student_id' => $studentId, 'guardian_id' => $guardianId]);
        if ((bool) $link['is_primary_contact']) {
            $next = $pdo->prepare('SELECT guardian_id FROM student_guardians WHERE student_id = :student_id ORDER BY link_id LIMIT 1');
            $next->execute(['student_id' => $studentId]);
            $nextId = $next->fetchColumn();
            $pdo->prepare('UPDATE student_guardians SET is_primary_contact = (guardian_id = :guardian_id) WHERE student_id = :student_id')
                ->execute(['guardian_id' => $nextId, 'student_id' => $studentId]);
        }
        audit($pdo, (int) $user['user_id'], 'DELETE', 'student_guardians', $guardianId, 'Guardian link removed from student ' . $studentId . '.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function previousSchoolFields(array $body, bool $partial = false): array
{
    $fields = [];
    if (!$partial || array_key_exists('school_name', $body)) $fields['school_name'] = requiredString($body, 'school_name', 120);
    foreach (['class_left' => 30, 'year_left' => 9, 'reason_for_leaving' => 150] as $field => $max) {
        if (!$partial || array_key_exists($field, $body)) $fields[$field] = optionalString($body, $field, $max);
    }
    return $fields;
}

function listPreviousSchools(PDO $pdo, int $studentId): array
{
    requireStudentRecord($pdo, $studentId);
    $statement = $pdo->prepare('SELECT history_id, school_name, class_left, year_left, reason_for_leaving FROM previous_schools WHERE student_id = :student_id ORDER BY year_left DESC, history_id DESC');
    $statement->execute(['student_id' => $studentId]);
    return $statement->fetchAll();
}

function savePreviousSchool(PDO $pdo, int $studentId, array $body, array $user): int
{
    $fields = previousSchoolFields($body);
    $pdo->beginTransaction();
    try {
        requireStudentRecord($pdo, $studentId, true);
        $fields['student_id'] = $studentId;
        $statement = $pdo->prepare('INSERT INTO previous_schools (student_id, school_name, class_left, year_left, reason_for_leaving) VALUES (:student_id, :school_name, :class_left, :year_left, :reason_for_leaving)');
        $statement->execute($fields);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, (int) $user['user_id'], 'INSERT', 'previous_schools', $id, 'Previous school added for student ' . $studentId . '.');
        $pdo->commit();
        return $id;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function updatePreviousSchool(PDO $pdo, int $studentId, int $historyId, array $body, array $user): void
{
    $fields = previousSchoolFields($body, true);
    if ($fields === []) throw new ApiException('Provide at least one previous-school field to update.');
    $fields['updated_at'] = date('Y-m-d H:i:s');
    $fields['history_id'] = $historyId;
    $fields['student_id'] = $studentId;
    $assignments = array_map(static fn (string $field): string => $field . ' = :' . $field, array_keys(previousSchoolFields($body, true)));
    $assignments[] = 'updated_at = :updated_at';
    $pdo->beginTransaction();
    try {
        $statement = $pdo->prepare('UPDATE previous_schools SET ' . implode(', ', $assignments) . ' WHERE history_id = :history_id AND student_id = :student_id');
        $statement->execute($fields);
        if ($statement->rowCount() === 0) {
            $check = $pdo->prepare('SELECT history_id FROM previous_schools WHERE history_id = :id AND student_id = :student_id');
            $check->execute(['id' => $historyId, 'student_id' => $studentId]);
            if (!$check->fetch()) throw new ApiException('Previous-school record not found.', 404);
        }
        audit($pdo, (int) $user['user_id'], 'UPDATE', 'previous_schools', $historyId, 'Previous-school record updated.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function deletePreviousSchool(PDO $pdo, int $studentId, int $historyId, array $user): void
{
    $pdo->beginTransaction();
    try {
        $statement = $pdo->prepare('DELETE FROM previous_schools WHERE history_id = :id AND student_id = :student_id');
        $statement->execute(['id' => $historyId, 'student_id' => $studentId]);
        if ($statement->rowCount() === 0) throw new ApiException('Previous-school record not found.', 404);
        audit($pdo, (int) $user['user_id'], 'DELETE', 'previous_schools', $historyId, 'Previous-school record removed.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function listStudentEnrolments(PDO $pdo, int $studentId): array
{
    requireStudentRecord($pdo, $studentId);
    $statement = $pdo->prepare(
        'SELECT e.enrolment_id, e.class_id, e.term_id, e.roll_number, e.outcome,
                c.class_name, c.stream, c.school_level, t.academic_year, t.term_name,
                t.start_date, t.end_date
         FROM student_enrolments e
         INNER JOIN classes c ON c.class_id = e.class_id
         INNER JOIN terms t ON t.term_id = e.term_id
         WHERE e.student_id = :student_id
         ORDER BY t.start_date DESC, e.enrolment_id DESC'
    );
    $statement->execute(['student_id' => $studentId]);
    return $statement->fetchAll();
}

function createStudentEnrolment(PDO $pdo, int $studentId, array $body, array $user): int
{
    $classId = optionalId($body, 'class_id');
    $termId = optionalId($body, 'term_id');
    if ($classId === null || $termId === null) throw new ApiException('class_id and term_id are required for enrolment.');
    $rollNumber = optionalString($body, 'roll_number', 15);
    $outcome = isset($body['outcome']) ? enumValue($body, 'outcome', ['Promoted', 'Repeated', 'Pending', 'Left']) : 'Pending';

    $pdo->beginTransaction();
    try {
        $student = requireStudentRecord($pdo, $studentId, true);
        if ($student['status'] !== 'Active') throw new ApiException('Only active students can be enrolled.', 409);
        $class = $pdo->prepare('SELECT class_id, school_level FROM classes WHERE class_id = :class_id');
        $class->execute(['class_id' => $classId]);
        $classRow = $class->fetch();
        if (!$classRow) throw new ApiException('Class not found.', 404);
        $term = $pdo->prepare('SELECT term_id FROM terms WHERE term_id = :term_id');
        $term->execute(['term_id' => $termId]);
        if (!$term->fetch()) throw new ApiException('Term not found.', 404);
        $duplicate = $pdo->prepare('SELECT enrolment_id FROM student_enrolments WHERE student_id = :student_id AND term_id = :term_id LIMIT 1');
        $duplicate->execute(['student_id' => $studentId, 'term_id' => $termId]);
        if ($duplicate->fetch()) throw new ApiException('This student already has an enrolment for that term.', 409);

        $insert = $pdo->prepare('INSERT INTO student_enrolments (student_id, class_id, term_id, roll_number, outcome) VALUES (:student_id, :class_id, :term_id, :roll_number, :outcome)');
        $insert->execute(['student_id' => $studentId, 'class_id' => $classId, 'term_id' => $termId, 'roll_number' => $rollNumber, 'outcome' => $outcome]);
        $enrolmentId = (int) $pdo->lastInsertId();
        $pdo->prepare('UPDATE students SET school_level = :school_level, class_id = :class_id, term_id = :term_id, updated_at = CURRENT_TIMESTAMP WHERE student_id = :student_id')
            ->execute(['school_level' => $classRow['school_level'], 'class_id' => $classId, 'term_id' => $termId, 'student_id' => $studentId]);
        audit($pdo, (int) $user['user_id'], 'INSERT', 'student_enrolments', $enrolmentId, 'Student enrolled in class ' . $classId . ' for term ' . $termId . '.');
        audit($pdo, (int) $user['user_id'], 'UPDATE', 'students', $studentId, 'Current school level, class, and term updated from enrolment.');
        $pdo->commit();
        return $enrolmentId;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function updateStudentEnrolment(PDO $pdo, int $studentId, int $enrolmentId, array $body, array $user): void
{
    $fields = [];
    if (array_key_exists('outcome', $body)) $fields['outcome'] = enumValue($body, 'outcome', ['Promoted', 'Repeated', 'Pending', 'Left']);
    if (array_key_exists('roll_number', $body)) $fields['roll_number'] = optionalString($body, 'roll_number', 15);
    if ($fields === []) throw new ApiException('Provide an outcome or roll number to update.');
    $fields['updated_at'] = date('Y-m-d H:i:s');
    $fields['enrolment_id'] = $enrolmentId;
    $fields['student_id'] = $studentId;
    $allowed = array_filter(array_keys($fields), static fn (string $key): bool => !in_array($key, ['updated_at', 'enrolment_id', 'student_id'], true));
    $assignments = array_map(static fn (string $field): string => $field . ' = :' . $field, $allowed);
    $assignments[] = 'updated_at = :updated_at';
    $pdo->beginTransaction();
    try {
        $statement = $pdo->prepare('UPDATE student_enrolments SET ' . implode(', ', $assignments) . ' WHERE enrolment_id = :enrolment_id AND student_id = :student_id');
        $statement->execute($fields);
        if ($statement->rowCount() === 0) {
            $check = $pdo->prepare('SELECT enrolment_id FROM student_enrolments WHERE enrolment_id = :id AND student_id = :student_id');
            $check->execute(['id' => $enrolmentId, 'student_id' => $studentId]);
            if (!$check->fetch()) throw new ApiException('Enrolment record not found.', 404);
        }
        audit($pdo, (int) $user['user_id'], 'UPDATE', 'student_enrolments', $enrolmentId, 'Enrolment outcome or roll number updated.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function activityFields(array $body, bool $partial = false): array
{
    $fields = [];
    if (!$partial || array_key_exists('activity_name', $body)) $fields['activity_name'] = requiredString($body, 'activity_name', 80);
    if (!$partial || array_key_exists('role_played', $body)) $fields['role_played'] = optionalString($body, 'role_played', 50);
    if (!$partial || array_key_exists('term_id', $body)) $fields['term_id'] = optionalId($body, 'term_id');
    if (!$partial || array_key_exists('remarks', $body)) $fields['remarks'] = optionalString($body, 'remarks', 200);
    return $fields;
}

function listStudentActivities(PDO $pdo, int $studentId): array
{
    requireStudentRecord($pdo, $studentId);
    $statement = $pdo->prepare(
        'SELECT a.activity_id, a.activity_name, a.role_played, a.term_id, a.remarks, t.academic_year, t.term_name
         FROM student_activities a LEFT JOIN terms t ON t.term_id = a.term_id
         WHERE a.student_id = :student_id ORDER BY t.start_date DESC, a.activity_id DESC'
    );
    $statement->execute(['student_id' => $studentId]);
    return $statement->fetchAll();
}

function createStudentActivity(PDO $pdo, int $studentId, array $body, array $user): int
{
    $fields = activityFields($body);
    $pdo->beginTransaction();
    try {
        requireStudentRecord($pdo, $studentId, true);
        $fields['student_id'] = $studentId;
        $statement = $pdo->prepare('INSERT INTO student_activities (student_id, activity_name, role_played, term_id, remarks) VALUES (:student_id, :activity_name, :role_played, :term_id, :remarks)');
        $statement->execute($fields);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, (int) $user['user_id'], 'INSERT', 'student_activities', $id, 'Student activity added.');
        $pdo->commit();
        return $id;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function updateStudentActivity(PDO $pdo, int $studentId, int $activityId, array $body, array $user): void
{
    $fields = activityFields($body, true);
    if ($fields === []) throw new ApiException('Provide at least one activity field to update.');
    $keys = array_keys($fields);
    $fields['updated_at'] = date('Y-m-d H:i:s');
    $fields['activity_id'] = $activityId;
    $fields['student_id'] = $studentId;
    $assignments = array_map(static fn (string $field): string => $field . ' = :' . $field, $keys);
    $assignments[] = 'updated_at = :updated_at';
    $pdo->beginTransaction();
    try {
        $statement = $pdo->prepare('UPDATE student_activities SET ' . implode(', ', $assignments) . ' WHERE activity_id = :activity_id AND student_id = :student_id');
        $statement->execute($fields);
        if ($statement->rowCount() === 0) {
            $check = $pdo->prepare('SELECT activity_id FROM student_activities WHERE activity_id = :id AND student_id = :student_id');
            $check->execute(['id' => $activityId, 'student_id' => $studentId]);
            if (!$check->fetch()) throw new ApiException('Activity record not found.', 404);
        }
        audit($pdo, (int) $user['user_id'], 'UPDATE', 'student_activities', $activityId, 'Student activity updated.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function deleteStudentActivity(PDO $pdo, int $studentId, int $activityId, array $user): void
{
    $pdo->beginTransaction();
    try {
        $statement = $pdo->prepare('DELETE FROM student_activities WHERE activity_id = :id AND student_id = :student_id');
        $statement->execute(['id' => $activityId, 'student_id' => $studentId]);
        if ($statement->rowCount() === 0) throw new ApiException('Activity record not found.', 404);
        audit($pdo, (int) $user['user_id'], 'DELETE', 'student_activities', $activityId, 'Student activity removed.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function listStudentDocuments(PDO $pdo, int $studentId): array
{
    requireStudentRecord($pdo, $studentId);
    $statement = $pdo->prepare("SELECT document_id, document_type, issued_date, LOWER(SUBSTRING_INDEX(file_path, '.', -1)) AS file_extension, created_at FROM student_documents WHERE student_id = :student_id ORDER BY created_at DESC, document_id DESC");
    $statement->execute(['student_id' => $studentId]);
    return $statement->fetchAll();
}

function uploadStudentDocument(PDO $pdo, array $config, int $studentId, array $user): int
{
    requireStudentRecord($pdo, $studentId);
    $type = enumValue($_POST, 'document_type', ['Birth Certificate', 'Report Card', 'Transfer Letter', 'Medical Form', 'Photo', 'Other']);
    $issuedDate = null;
    if (isset($_POST['issued_date']) && $_POST['issued_date'] !== '') $issuedDate = requiredDate($_POST, 'issued_date');
    $file = $_FILES['file'] ?? null;
    if (is_array($file) && in_array($file['error'] ?? UPLOAD_ERR_OK, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
        throw new ApiException('The server rejected this file because it exceeds PHP upload limits. Increase upload_max_filesize and post_max_size in php.ini, restart Apache, and try again.', 413);
    }
    if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'] ?? '')) {
        throw new ApiException('Choose a document file and try again.');
    }
    if (($file['size'] ?? 0) < 1 || $file['size'] > 10 * 1024 * 1024) throw new ApiException('Documents must be smaller than 10 MB.', 413);
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    $extensions = ['application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png'];
    if (!is_string($mime) || !isset($extensions[$mime])) throw new ApiException('Only PDF, JPEG, and PNG documents are supported.');

    $directory = rtrim((string) $config['document_storage_dir'], DIRECTORY_SEPARATOR);
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Document storage directory could not be created.');
    }
    if (!is_writable($directory)) throw new RuntimeException('Document storage directory is not writable.');
    $fileName = bin2hex(random_bytes(20)) . '.' . $extensions[$mime];
    $target = $directory . DIRECTORY_SEPARATOR . $fileName;
    if (!move_uploaded_file($file['tmp_name'], $target)) throw new RuntimeException('Uploaded document could not be stored.');

    $pdo->beginTransaction();
    try {
        $statement = $pdo->prepare('INSERT INTO student_documents (student_id, document_type, file_path, issued_date, uploaded_by) VALUES (:student_id, :document_type, :file_path, :issued_date, :uploaded_by)');
        $statement->execute([
            'student_id' => $studentId,
            'document_type' => $type,
            'file_path' => $fileName,
            'issued_date' => $issuedDate,
            'uploaded_by' => (int) $user['user_id'],
        ]);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, (int) $user['user_id'], 'INSERT', 'student_documents', $id, 'Student document uploaded.');
        $pdo->commit();
        return $id;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        if (is_file($target)) unlink($target);
        throw $error;
    }
}

function streamStudentDocument(PDO $pdo, array $config, int $studentId, int $documentId): never
{
    $statement = $pdo->prepare('SELECT document_type, file_path FROM student_documents WHERE document_id = :id AND student_id = :student_id');
    $statement->execute(['id' => $documentId, 'student_id' => $studentId]);
    $document = $statement->fetch();
    if (!$document) throw new ApiException('Document not found.', 404);
    $fileName = (string) $document['file_path'];
    if ($fileName === '' || basename($fileName) !== $fileName) throw new RuntimeException('Stored document path is invalid.');
    $path = rtrim((string) $config['document_storage_dir'], DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . $fileName;
    if (!is_file($path)) throw new ApiException('The document file is missing from storage.', 404);
    $mime = match (strtolower(pathinfo($path, PATHINFO_EXTENSION))) {
        'pdf' => 'application/pdf', 'jpg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', default => 'application/octet-stream',
    };
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . filesize($path));
    header('Content-Disposition: attachment; filename="student-document-' . $documentId . '.' . pathinfo($path, PATHINFO_EXTENSION) . '"');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    readfile($path);
    exit;
}

function deleteStudentDocument(PDO $pdo, array $config, int $studentId, int $documentId, array $user): void
{
    $pdo->beginTransaction();
    try {
        $statement = $pdo->prepare('SELECT file_path FROM student_documents WHERE document_id = :id AND student_id = :student_id FOR UPDATE');
        $statement->execute(['id' => $documentId, 'student_id' => $studentId]);
        $document = $statement->fetch();
        if (!$document) throw new ApiException('Document not found.', 404);
        $pdo->prepare('DELETE FROM student_documents WHERE document_id = :id AND student_id = :student_id')
            ->execute(['id' => $documentId, 'student_id' => $studentId]);
        audit($pdo, (int) $user['user_id'], 'DELETE', 'student_documents', $documentId, 'Student document removed.');
        $pdo->commit();

        $fileName = (string) $document['file_path'];
        if ($fileName !== '' && basename($fileName) === $fileName) {
            $path = rtrim((string) $config['document_storage_dir'], DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . $fileName;
            if (is_file($path) && !unlink($path)) error_log('[SIMS API] Could not remove stored document ' . $documentId . '.');
        }
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}
