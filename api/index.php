<?php
declare(strict_types=1);

final class ApiException extends RuntimeException
{
    public function __construct(string $message, public readonly int $statusCode = 400)
    {
        parent::__construct($message);
    }
}

function respond(array $payload, int $statusCode = 200): void
{
    http_response_code($statusCode);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function fail(string $message, int $statusCode): never
{
    respond(['success' => false, 'error' => $message], $statusCode);
}

function database(array $config): PDO
{
    static $connection;

    if (!$connection instanceof PDO) {
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $config['db_host'],
            $config['db_port'],
            $config['db_name']
        );
        $connection = new PDO($dsn, $config['db_user'], $config['db_password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }

    return $connection;
}

function requestBody(): array
{
    $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($contentLength > 1_048_576) {
        throw new ApiException('Request body must not exceed 1 MB.', 413);
    }

    $rawBody = file_get_contents('php://input');
    if ($rawBody === false || trim($rawBody) === '') {
        return [];
    }

    try {
        $decoded = json_decode($rawBody, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        throw new ApiException('Request body must contain valid JSON.', 400);
    }

    if (!$decoded instanceof stdClass) {
        throw new ApiException('Request body must be a JSON object.', 400);
    }

    return json_decode($rawBody, true, 512, JSON_THROW_ON_ERROR);
}

function requiredString(array $data, string $field, int $maxLength): string
{
    $value = $data[$field] ?? null;
    if (!is_string($value) || trim($value) === '' || mb_strlen(trim($value)) > $maxLength) {
        throw new ApiException(sprintf('%s is required and must be at most %d characters.', $field, $maxLength));
    }

    return trim($value);
}

function optionalString(array $data, string $field, int $maxLength): ?string
{
    $value = $data[$field] ?? null;
    if ($value === null || $value === '') {
        return null;
    }
    if (!is_string($value) || mb_strlen(trim($value)) > $maxLength) {
        throw new ApiException(sprintf('%s must be at most %d characters.', $field, $maxLength));
    }

    return trim($value);
}

function enumValue(array $data, string $field, array $allowed): string
{
    $value = $data[$field] ?? null;
    if (!is_string($value) || !in_array($value, $allowed, true)) {
        throw new ApiException(sprintf('%s must be one of: %s.', $field, implode(', ', $allowed)));
    }

    return $value;
}

function optionalId(array $data, string $field): ?int
{
    $value = $data[$field] ?? null;
    if ($value === null || $value === '') {
        return null;
    }
    if (
        (!is_int($value) && !is_string($value))
        || filter_var($value, FILTER_VALIDATE_INT) === false
        || (int) $value < 1
    ) {
        throw new ApiException(sprintf('%s must be a positive integer or null.', $field));
    }

    return (int) $value;
}

function requiredDate(array $data, string $field): string
{
    $value = $data[$field] ?? null;
    if (!is_string($value)) {
        throw new ApiException(sprintf('%s must be a valid date in YYYY-MM-DD format.', $field));
    }

    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if ($date === false || $date->format('Y-m-d') !== $value) {
        throw new ApiException(sprintf('%s must be a valid date in YYYY-MM-DD format.', $field));
    }

    return $value;
}

function token(array $user, string $secret, int $ttl): string
{
    $header = ['alg' => 'HS256', 'typ' => 'JWT'];
    $payload = [
        'sub' => (int) $user['user_id'],
        'iat' => time(),
        'exp' => time() + $ttl,
    ];
    $encodedHeader = base64UrlEncode(json_encode($header, JSON_THROW_ON_ERROR));
    $encodedPayload = base64UrlEncode(json_encode($payload, JSON_THROW_ON_ERROR));
    $message = $encodedHeader . '.' . $encodedPayload;
    $signature = base64UrlEncode(hash_hmac('sha256', $message, $secret, true));

    return $message . '.' . $signature;
}

function base64UrlEncode(string $value): string
{
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}

function base64UrlDecode(string $value): string|false
{
    $padded = strtr($value, '-_', '+/');
    $padded .= str_repeat('=', (4 - strlen($padded) % 4) % 4);

    return base64_decode($padded, true);
}

function currentUser(PDO $pdo, string $secret): array
{
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $authorization = $headers['Authorization'] ?? $headers['authorization'] ?? $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!is_string($authorization) || !preg_match('/^Bearer\s+(.+)$/i', $authorization, $matches)) {
        throw new ApiException('A valid bearer token is required.', 401);
    }

    $parts = explode('.', $matches[1]);
    if (count($parts) !== 3) {
        throw new ApiException('Invalid or expired bearer token.', 401);
    }
    [$encodedHeader, $encodedPayload, $providedSignature] = $parts;

    $headerJson = base64UrlDecode($encodedHeader);
    $payloadJson = base64UrlDecode($encodedPayload);
    $signature = base64UrlDecode($providedSignature);
    if ($headerJson === false || $payloadJson === false || $signature === false) {
        throw new ApiException('Invalid or expired bearer token.', 401);
    }

    try {
        $header = json_decode($headerJson, true, 512, JSON_THROW_ON_ERROR);
        $payload = json_decode($payloadJson, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        throw new ApiException('Invalid or expired bearer token.', 401);
    }

    $expectedSignature = hash_hmac('sha256', $encodedHeader . '.' . $encodedPayload, $secret, true);
    if (
        !is_array($header)
        || ($header['alg'] ?? null) !== 'HS256'
        || !is_array($payload)
        || !hash_equals($expectedSignature, $signature)
        || !isset($payload['sub'], $payload['exp'])
        || !is_numeric($payload['sub'])
        || (int) $payload['exp'] <= time()
    ) {
        throw new ApiException('Invalid or expired bearer token.', 401);
    }

    $statement = $pdo->prepare(
        'SELECT user_id, username, full_name, role, linked_id, is_active
         FROM users
         WHERE user_id = :user_id'
    );
    $statement->execute(['user_id' => (int) $payload['sub']]);
    $user = $statement->fetch();
    if (!$user || !(bool) $user['is_active']) {
        throw new ApiException('This user account is inactive or no longer exists.', 401);
    }

    return $user;
}

function requireRole(array $user, array $allowedRoles): void
{
    if (!in_array($user['role'], $allowedRoles, true)) {
        throw new ApiException('Your role is not allowed to perform this action.', 403);
    }
}

function assertStudentAccess(PDO $pdo, int $studentId, array $user): void
{
    if (($user['role'] ?? '') !== 'Class Teacher') return;
    $staffId = filter_var($user['linked_id'] ?? null, FILTER_VALIDATE_INT);
    if ($staffId === false || $staffId === null || $staffId < 1) {
        throw new ApiException('This class-teacher account is not linked to a staff record.', 403);
    }
    $statement = $pdo->prepare(
        'SELECT 1 FROM students s
         INNER JOIN classes c ON c.class_id = s.class_id
         WHERE s.student_id = :student_id AND c.class_teacher_id = :staff_id'
    );
    $statement->execute(['student_id' => $studentId, 'staff_id' => $staffId]);
    if (!$statement->fetchColumn()) throw new ApiException('This student is outside your assigned class.', 403);
}

function audit(PDO $pdo, int $userId, string $action, string $table, int $recordId, string $details): void
{
    $statement = $pdo->prepare(
        'INSERT INTO audit_log (user_id, action, table_affected, record_id, details)
         VALUES (:user_id, :action, :table_affected, :record_id, :details)'
    );
    $statement->execute([
        'user_id' => $userId,
        'action' => $action,
        'table_affected' => $table,
        'record_id' => (string) $recordId,
        'details' => $details,
    ]);
}

function studentPayload(array $body, bool $partial = false): array
{
    $fields = [];
    $strings = [
        'admission_no' => 20,
        'first_name' => 50,
        'last_name' => 50,
        'nationality' => 40,
        'religion' => 30,
        'home_address' => 150,
        'photo_path' => 255,
    ];
    foreach ($strings as $field => $maxLength) {
        if (!$partial || array_key_exists($field, $body)) {
            $fields[$field] = in_array($field, ['admission_no', 'first_name', 'last_name'], true)
                ? requiredString($body, $field, $maxLength)
                : optionalString($body, $field, $maxLength);
        }
    }

    $enums = [
        'gender' => ['Male', 'Female'],
        'school_level' => ['Nursery', 'Primary', 'Secondary'],
        'status' => ['Active', 'Graduated', 'Withdrawn'],
    ];
    foreach ($enums as $field => $allowed) {
        if (!$partial || array_key_exists($field, $body)) {
            $fields[$field] = enumValue($body, $field, $allowed);
        }
    }

    foreach (['date_of_birth', 'admission_date'] as $field) {
        if (!$partial || array_key_exists($field, $body)) {
            $fields[$field] = requiredDate($body, $field);
        }
    }

    foreach (['class_id', 'term_id'] as $field) {
        if (!$partial || array_key_exists($field, $body)) {
            $fields[$field] = optionalId($body, $field);
        }
    }

    return $fields;
}

function createStudent(PDO $pdo, array $body, array $user): array
{
    // The temporary value satisfies the schema's NOT NULL/UNIQUE constraint
    // until the generated admission number can include the new student ID.
    $body['admission_no'] = 'TMP' . bin2hex(random_bytes(8));
    $fields = studentPayload($body);
    $guardians = $body['guardians'] ?? null;
    if (!is_array($guardians) || !array_is_list($guardians) || count($guardians) === 0) {
        throw new ApiException('At least one guardian is required.');
    }

    $primaryCount = 0;
    foreach ($guardians as $guardian) {
        if (!is_array($guardian)) {
            throw new ApiException('Each guardian must be a JSON object.');
        }
        requiredString($guardian, 'full_name', 100);
        requiredString($guardian, 'phone', 20);
        enumValue($guardian, 'relationship', ['Father', 'Mother', 'Guardian', 'Sponsor', 'Other']);
        if (!isset($guardian['is_primary_contact']) || !is_bool($guardian['is_primary_contact'])) {
            throw new ApiException('Each guardian must include a boolean is_primary_contact value.');
        }
        if ($guardian['is_primary_contact']) {
            $primaryCount++;
        }
    }
    if ($primaryCount !== 1) {
        throw new ApiException('Exactly one guardian must be marked as the primary contact.');
    }

    $pdo->beginTransaction();
    try {
        $columns = array_keys($fields);
        $placeholders = array_map(static fn (string $column): string => ':' . $column, $columns);
        $statement = $pdo->prepare(sprintf(
            'INSERT INTO students (%s) VALUES (%s)',
            implode(', ', $columns),
            implode(', ', $placeholders)
        ));
        $statement->execute($fields);
        $studentId = (int) $pdo->lastInsertId();
        $admissionYear = substr($fields['admission_date'], 0, 4);
        $admissionNo = sprintf('SIMS-%s-%06d', $admissionYear, $studentId);
        $pdo->prepare('UPDATE students SET admission_no = :admission_no WHERE student_id = :student_id')
            ->execute(['admission_no' => $admissionNo, 'student_id' => $studentId]);

        $guardianStatement = $pdo->prepare(
            'INSERT INTO guardians
                (full_name, relationship, phone, alt_phone, email, occupation, address, national_id)
             VALUES
                (:full_name, :relationship, :phone, :alt_phone, :email, :occupation, :address, :national_id)'
        );
        $linkStatement = $pdo->prepare(
            'INSERT INTO student_guardians (student_id, guardian_id, is_primary_contact, is_fee_payer)
             VALUES (:student_id, :guardian_id, :is_primary_contact, :is_fee_payer)'
        );

        foreach ($guardians as $guardian) {
            $guardianStatement->execute([
                'full_name' => requiredString($guardian, 'full_name', 100),
                'relationship' => enumValue($guardian, 'relationship', ['Father', 'Mother', 'Guardian', 'Sponsor', 'Other']),
                'phone' => requiredString($guardian, 'phone', 20),
                'alt_phone' => optionalString($guardian, 'alt_phone', 20),
                'email' => optionalString($guardian, 'email', 100),
                'occupation' => optionalString($guardian, 'occupation', 60),
                'address' => optionalString($guardian, 'address', 150),
                'national_id' => optionalString($guardian, 'national_id', 30),
            ]);
            $linkStatement->execute([
                'student_id' => $studentId,
                'guardian_id' => (int) $pdo->lastInsertId(),
                'is_primary_contact' => $guardian['is_primary_contact'] ? 1 : 0,
                'is_fee_payer' => isset($guardian['is_fee_payer']) && $guardian['is_fee_payer'] === true ? 1 : 0,
            ]);
        }

        if ($fields['class_id'] !== null && $fields['term_id'] !== null) {
            $classCheck = $pdo->prepare('SELECT school_level FROM classes WHERE class_id = :class_id');
            $classCheck->execute(['class_id' => $fields['class_id']]);
            $classLevel = $classCheck->fetchColumn();
            if ($classLevel === false) throw new ApiException('Selected class was not found.', 404);
            if ($classLevel !== $fields['school_level']) throw new ApiException('The selected class must match the student school level.');
            $enrolment = $pdo->prepare(
                "INSERT INTO student_enrolments (student_id, class_id, term_id, outcome)
                 VALUES (:student_id, :class_id, :term_id, 'Pending')"
            );
            $enrolment->execute(['student_id' => $studentId, 'class_id' => $fields['class_id'], 'term_id' => $fields['term_id']]);
            audit($pdo, (int) $user['user_id'], 'INSERT', 'student_enrolments', (int) $pdo->lastInsertId(), 'Initial student enrolment created.');
        }

        audit($pdo, (int) $user['user_id'], 'INSERT', 'students', $studentId, 'Student record created with admission number ' . $admissionNo . '.');
        $pdo->commit();

        return ['student_id' => $studentId, 'admission_no' => $admissionNo];
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

function getStudent(PDO $pdo, int $studentId): array
{
    $statement = $pdo->prepare(
        'SELECT s.*, c.class_name, c.stream, t.academic_year, t.term_name
         FROM students s
         LEFT JOIN classes c ON c.class_id = s.class_id
         LEFT JOIN terms t ON t.term_id = s.term_id
         WHERE s.student_id = :student_id'
    );
    $statement->execute(['student_id' => $studentId]);
    $student = $statement->fetch();
    if (!$student) {
        throw new ApiException('Student not found.', 404);
    }

    $student['guardians'] = listStudentGuardians($pdo, $studentId);

    $transferStatement = $pdo->prepare(
        'SELECT transfer_id, transfer_date, destination_school, reason, cleared_by
         FROM student_transfers
         WHERE student_id = :student_id
         ORDER BY transfer_date DESC, transfer_id DESC'
    );
    $transferStatement->execute(['student_id' => $studentId]);
    $student['transfers'] = $transferStatement->fetchAll();

    $student['previous_schools'] = listPreviousSchools($pdo, $studentId);
    $student['enrolments'] = listStudentEnrolments($pdo, $studentId);
    $student['activities'] = listStudentActivities($pdo, $studentId);
    $student['documents'] = listStudentDocuments($pdo, $studentId);

    return $student;
}

function updateStudent(PDO $pdo, int $studentId, array $body, array $user): void
{
    if (array_key_exists('admission_no', $body)) {
        throw new ApiException('Admission numbers are generated automatically and cannot be changed.');
    }
    if (array_key_exists('class_id', $body) || array_key_exists('term_id', $body)) {
        throw new ApiException('Change class placement through the student enrolment endpoint so history is preserved.');
    }
    $fields = studentPayload($body, true);
    if ($fields === []) {
        throw new ApiException('Provide at least one student field to update.');
    }

    $pdo->beginTransaction();
    try {
        $check = $pdo->prepare('SELECT student_id FROM students WHERE student_id = :student_id FOR UPDATE');
        $check->execute(['student_id' => $studentId]);
        if (!$check->fetch()) {
            throw new ApiException('Student not found.', 404);
        }
        if (isset($fields['school_level'])) {
            $currentClass = $pdo->prepare('SELECT c.school_level FROM students s LEFT JOIN classes c ON c.class_id = s.class_id WHERE s.student_id = :student_id');
            $currentClass->execute(['student_id' => $studentId]);
            $currentLevel = $currentClass->fetchColumn();
            if ($currentLevel !== false && $currentLevel !== null && $currentLevel !== $fields['school_level']) {
                throw new ApiException('Change the student school level through a new class enrolment so history is preserved.');
            }
        }

        $assignments = array_map(static fn (string $column): string => $column . ' = :' . $column, array_keys($fields));
        $fields['updated_at'] = date('Y-m-d H:i:s');
        $fields['student_id'] = $studentId;
        $statement = $pdo->prepare(sprintf(
            'UPDATE students SET %s, updated_at = :updated_at WHERE student_id = :student_id',
            implode(', ', $assignments)
        ));
        $statement->execute($fields);
        audit($pdo, (int) $user['user_id'], 'UPDATE', 'students', $studentId, 'Student record updated.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

function archiveStudent(PDO $pdo, int $studentId, array $user): void
{
    $pdo->beginTransaction();
    try {
        $currentTerm = $pdo->prepare('SELECT term_id FROM students WHERE student_id = :student_id FOR UPDATE');
        $currentTerm->execute(['student_id' => $studentId]);
        $currentTermId = $currentTerm->fetchColumn();
        if ($currentTermId === false) {
            throw new ApiException('Student not found.', 404);
        }
        $statement = $pdo->prepare(
            "UPDATE students SET status = 'Withdrawn', updated_at = CURRENT_TIMESTAMP
             WHERE student_id = :student_id AND status <> 'Withdrawn'"
        );
        $statement->execute(['student_id' => $studentId]);
        if ($statement->rowCount() === 0) {
            $check = $pdo->prepare('SELECT student_id FROM students WHERE student_id = :student_id');
            $check->execute(['student_id' => $studentId]);
            if (!$check->fetch()) {
                throw new ApiException('Student not found.', 404);
            }
            throw new ApiException('Student is already archived.', 409);
        }

        if ($currentTermId !== null) {
            $pdo->prepare("UPDATE student_enrolments SET outcome = 'Left', updated_at = CURRENT_TIMESTAMP WHERE student_id = :student_id AND term_id = :term_id")
                ->execute(['student_id' => $studentId, 'term_id' => $currentTermId]);
        }
        $pdo->prepare('UPDATE students SET class_id = NULL WHERE student_id = :student_id')
            ->execute(['student_id' => $studentId]);

        audit($pdo, (int) $user['user_id'], 'UPDATE', 'students', $studentId, 'Student archived as Withdrawn; current class released.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

function transferStudent(PDO $pdo, int $studentId, array $body, array $user): int
{
    $transferDate = requiredDate($body, 'transfer_date');
    $destinationSchool = optionalString($body, 'destination_school', 120);
    $reason = optionalString($body, 'reason', 200);
    $clearedBy = optionalId($body, 'cleared_by');

    $pdo->beginTransaction();
    try {
        $studentStatement = $pdo->prepare(
            'SELECT status, term_id FROM students WHERE student_id = :student_id FOR UPDATE'
        );
        $studentStatement->execute(['student_id' => $studentId]);
        $student = $studentStatement->fetch();
        if (!$student) {
            throw new ApiException('Student not found.', 404);
        }
        if ($student['status'] !== 'Active') {
            throw new ApiException('Only active students can be transferred.', 409);
        }

        $transferStatement = $pdo->prepare(
            'INSERT INTO student_transfers
                (student_id, transfer_date, destination_school, reason, cleared_by)
             VALUES
                (:student_id, :transfer_date, :destination_school, :reason, :cleared_by)'
        );
        $transferStatement->execute([
            'student_id' => $studentId,
            'transfer_date' => $transferDate,
            'destination_school' => $destinationSchool,
            'reason' => $reason,
            'cleared_by' => $clearedBy,
        ]);
        $transferId = (int) $pdo->lastInsertId();

        if ($student['term_id'] !== null) {
            $pdo->prepare("UPDATE student_enrolments SET outcome = 'Left', updated_at = CURRENT_TIMESTAMP WHERE student_id = :student_id AND term_id = :term_id")
                ->execute(['student_id' => $studentId, 'term_id' => $student['term_id']]);
        }

        $pdo->prepare(
            "UPDATE students
             SET status = 'Transferred', class_id = NULL, updated_at = CURRENT_TIMESTAMP
             WHERE student_id = :student_id"
        )->execute(['student_id' => $studentId]);

        audit($pdo, (int) $user['user_id'], 'INSERT', 'student_transfers', $transferId, 'Student transfer recorded.');
        audit($pdo, (int) $user['user_id'], 'UPDATE', 'students', $studentId, 'Student transferred; current class released.');
        $pdo->commit();

        return $transferId;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

require_once __DIR__ . '/modules/student-records.php';
require_once __DIR__ . '/modules/admin-management.php';

function routePath(): string
{
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    if (!is_string($path)) {
        return '/';
    }

    $basePath = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    if ($basePath !== '' && str_starts_with($path, $basePath . '/')) {
        $path = substr($path, strlen($basePath));
    }

    return '/' . trim($path, '/');
}

try {
    $config = require __DIR__ . '/config.php';
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '') {
        if (!in_array($origin, $config['cors_origins'], true)) {
            fail('This origin is not allowed.', 403);
        }
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
    }

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Authorization, Content-Type');
        header('Access-Control-Max-Age: 600');
        http_response_code(204);
        exit;
    }

    if (!is_string($config['api_secret']) || strlen($config['api_secret']) < 32) {
        throw new RuntimeException('Set SIMS_API_SECRET to a random secret of at least 32 characters.');
    }

    $pdo = database($config);
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $path = routePath();

    if ($path === '/health' && $method === 'GET') {
        respond(['success' => true, 'data' => ['status' => 'ok']]);
    }

    if ($path === '/auth/login' && $method === 'POST') {
        $body = requestBody();
        $username = requiredString($body, 'username', 50);
        $password = $body['password'] ?? null;
        if (!is_string($password) || $password === '') {
            throw new ApiException('password is required.');
        }

        $statement = $pdo->prepare(
            'SELECT user_id, username, password_hash, full_name, role, is_active
             FROM users
             WHERE username = :username'
        );
        $statement->execute(['username' => $username]);
        $user = $statement->fetch();
        if (!$user || !(bool) $user['is_active'] || !password_verify($password, $user['password_hash'])) {
            throw new ApiException('Invalid username or password.', 401);
        }

        $pdo->prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE user_id = :user_id')
            ->execute(['user_id' => $user['user_id']]);
        unset($user['password_hash'], $user['is_active']);

        respond([
            'success' => true,
            'data' => [
                'token' => token($user, $config['api_secret'], $config['token_ttl']),
                'token_type' => 'Bearer',
                'expires_in' => $config['token_ttl'],
                'user' => $user,
            ],
        ]);
    }

    $user = currentUser($pdo, $config['api_secret']);
    if ($path === '/auth/me' && $method === 'GET') {
        unset($user['is_active']);
        respond(['success' => true, 'data' => $user]);
    }

    if ($path === '/admin/staff' && $method === 'GET') {
        requireRole($user, ['Administrator']);
        respond(['success' => true, 'data' => listStaff($pdo)]);
    }
    if ($path === '/admin/staff' && $method === 'POST') {
        requireRole($user, ['Administrator']);
        $id = createStaff($pdo, requestBody(), $user);
        respond(['success' => true, 'data' => ['staff_id' => $id, 'staff' => listStaff($pdo)]], 201);
    }
    if (preg_match('#^/admin/staff/([1-9][0-9]*)$#', $path, $matches) && $method === 'PATCH') {
        requireRole($user, ['Administrator']);
        updateStaff($pdo, (int) $matches[1], requestBody(), $user);
        respond(['success' => true, 'data' => listStaff($pdo)]);
    }
    if ($path === '/admin/users' && $method === 'GET') {
        requireRole($user, ['Administrator']);
        respond(['success' => true, 'data' => listManagedUsers($pdo)]);
    }
    if ($path === '/admin/users' && $method === 'POST') {
        requireRole($user, ['Administrator']);
        $id = createManagedUser($pdo, requestBody(), $user);
        respond(['success' => true, 'data' => ['user_id' => $id, 'users' => listManagedUsers($pdo)]], 201);
    }
    if (preg_match('#^/admin/users/([1-9][0-9]*)$#', $path, $matches) && $method === 'PATCH') {
        requireRole($user, ['Administrator']);
        updateManagedUser($pdo, (int) $matches[1], requestBody(), $user);
        respond(['success' => true, 'data' => listManagedUsers($pdo)]);
    }
    if (preg_match('#^/admin/classes/([1-9][0-9]*)/teacher$#', $path, $matches) && $method === 'PATCH') {
        requireRole($user, ['Administrator']);
        assignClassTeacher($pdo, (int) $matches[1], requestBody(), $user);
        $classes = $pdo->query('SELECT class_id, class_name, stream, school_level, class_teacher_id, capacity FROM classes ORDER BY school_level, class_name, stream')->fetchAll();
        respond(['success' => true, 'data' => $classes]);
    }

    if ($path === '/classes' && $method === 'GET') {
        if (($user['role'] ?? '') === 'Class Teacher') {
            $staffId = filter_var($user['linked_id'] ?? null, FILTER_VALIDATE_INT);
            if ($staffId === false || $staffId === null || $staffId < 1) {
                throw new ApiException('This class-teacher account is not linked to a staff record.', 403);
            }
            $statement = $pdo->prepare(
                'SELECT class_id, class_name, stream, school_level, class_teacher_id, capacity
                 FROM classes WHERE class_teacher_id = :staff_id
                 ORDER BY school_level, class_name, stream'
            );
            $statement->execute(['staff_id' => $staffId]);
        } else {
            $statement = $pdo->query(
            'SELECT class_id, class_name, stream, school_level, class_teacher_id, capacity
             FROM classes
             ORDER BY school_level, class_name, stream'
            );
        }
        respond(['success' => true, 'data' => $statement->fetchAll()]);
    }

    if ($path === '/terms' && $method === 'GET') {
        $statement = $pdo->query(
            'SELECT term_id, academic_year, term_name, start_date, end_date, is_current
             FROM terms
             ORDER BY academic_year DESC, term_name'
        );
        respond(['success' => true, 'data' => $statement->fetchAll()]);
    }

    if (preg_match('#^/students/([1-9][0-9]*)/guardians$#', $path, $matches)) {
        $studentId = (int) $matches[1];
        if ($method === 'GET') {
            assertStudentAccess($pdo, $studentId, $user);
            respond(['success' => true, 'data' => listStudentGuardians($pdo, $studentId)]);
        }
        if ($method === 'POST') {
            requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
            $id = addStudentGuardian($pdo, $studentId, requestBody(), $user);
            respond(['success' => true, 'data' => ['guardian_id' => $id]], 201);
        }
    }

    if (preg_match('#^/students/([1-9][0-9]*)/guardians/([1-9][0-9]*)$#', $path, $matches)) {
        $studentId = (int) $matches[1];
        $guardianId = (int) $matches[2];
        requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
        if ($method === 'PATCH') {
            updateStudentGuardian($pdo, $studentId, $guardianId, requestBody(), $user);
            respond(['success' => true, 'data' => listStudentGuardians($pdo, $studentId)]);
        }
        if ($method === 'DELETE') {
            deleteStudentGuardian($pdo, $studentId, $guardianId, $user);
            respond(['success' => true, 'data' => listStudentGuardians($pdo, $studentId)]);
        }
    }

    if (preg_match('#^/students/([1-9][0-9]*)/previous-schools$#', $path, $matches)) {
        $studentId = (int) $matches[1];
        if ($method === 'GET') {
            assertStudentAccess($pdo, $studentId, $user);
            respond(['success' => true, 'data' => listPreviousSchools($pdo, $studentId)]);
        }
        if ($method === 'POST') {
            requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
            $id = savePreviousSchool($pdo, $studentId, requestBody(), $user);
            respond(['success' => true, 'data' => ['history_id' => $id]], 201);
        }
    }

    if (preg_match('#^/students/([1-9][0-9]*)/previous-schools/([1-9][0-9]*)$#', $path, $matches)) {
        $studentId = (int) $matches[1];
        $historyId = (int) $matches[2];
        requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
        if ($method === 'PATCH') {
            updatePreviousSchool($pdo, $studentId, $historyId, requestBody(), $user);
            respond(['success' => true, 'data' => listPreviousSchools($pdo, $studentId)]);
        }
        if ($method === 'DELETE') {
            deletePreviousSchool($pdo, $studentId, $historyId, $user);
            respond(['success' => true, 'data' => listPreviousSchools($pdo, $studentId)]);
        }
    }

    if (preg_match('#^/students/([1-9][0-9]*)/enrolments$#', $path, $matches)) {
        $studentId = (int) $matches[1];
        if ($method === 'GET') {
            assertStudentAccess($pdo, $studentId, $user);
            respond(['success' => true, 'data' => listStudentEnrolments($pdo, $studentId)]);
        }
        if ($method === 'POST') {
            requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
            $id = createStudentEnrolment($pdo, $studentId, requestBody(), $user);
            respond(['success' => true, 'data' => ['enrolment_id' => $id]], 201);
        }
    }

    if (preg_match('#^/students/([1-9][0-9]*)/enrolments/([1-9][0-9]*)$#', $path, $matches) && $method === 'PATCH') {
        requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
        updateStudentEnrolment($pdo, (int) $matches[1], (int) $matches[2], requestBody(), $user);
        respond(['success' => true, 'data' => listStudentEnrolments($pdo, (int) $matches[1])]);
    }

    if (preg_match('#^/students/([1-9][0-9]*)/activities$#', $path, $matches)) {
        $studentId = (int) $matches[1];
        if ($method === 'GET') {
            assertStudentAccess($pdo, $studentId, $user);
            respond(['success' => true, 'data' => listStudentActivities($pdo, $studentId)]);
        }
        if ($method === 'POST') {
            requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer', 'Class Teacher']);
            assertStudentAccess($pdo, $studentId, $user);
            $id = createStudentActivity($pdo, $studentId, requestBody(), $user);
            respond(['success' => true, 'data' => ['activity_id' => $id]], 201);
        }
    }

    if (preg_match('#^/students/([1-9][0-9]*)/activities/([1-9][0-9]*)$#', $path, $matches)) {
        $studentId = (int) $matches[1];
        $activityId = (int) $matches[2];
        requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer', 'Class Teacher']);
        assertStudentAccess($pdo, $studentId, $user);
        if ($method === 'PATCH') {
            updateStudentActivity($pdo, $studentId, $activityId, requestBody(), $user);
            respond(['success' => true, 'data' => listStudentActivities($pdo, $studentId)]);
        }
        if ($method === 'DELETE') {
            deleteStudentActivity($pdo, $studentId, $activityId, $user);
            respond(['success' => true, 'data' => listStudentActivities($pdo, $studentId)]);
        }
    }

    if (preg_match('#^/students/([1-9][0-9]*)/documents$#', $path, $matches)) {
        $studentId = (int) $matches[1];
        if ($method === 'GET') {
            assertStudentAccess($pdo, $studentId, $user);
            respond(['success' => true, 'data' => listStudentDocuments($pdo, $studentId)]);
        }
        if ($method === 'POST') {
            requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
            $id = uploadStudentDocument($pdo, $config, $studentId, $user);
            respond(['success' => true, 'data' => ['document_id' => $id]], 201);
        }
    }

    if (preg_match('#^/students/([1-9][0-9]*)/documents/([1-9][0-9]*)/download$#', $path, $matches) && $method === 'GET') {
        assertStudentAccess($pdo, (int) $matches[1], $user);
        streamStudentDocument($pdo, $config, (int) $matches[1], (int) $matches[2]);
    }

    if (preg_match('#^/students/([1-9][0-9]*)/documents/([1-9][0-9]*)$#', $path, $matches) && $method === 'DELETE') {
        requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
        deleteStudentDocument($pdo, $config, (int) $matches[1], (int) $matches[2], $user);
        respond(['success' => true, 'data' => listStudentDocuments($pdo, (int) $matches[1])]);
    }

    if ($path === '/students' && $method === 'GET') {
        $limit = filter_input(INPUT_GET, 'limit', FILTER_VALIDATE_INT);
        $offset = filter_input(INPUT_GET, 'offset', FILTER_VALIDATE_INT);
        $limit = $limit === false || $limit === null ? 25 : max(1, min(100, $limit));
        $offset = $offset === false || $offset === null ? 0 : max(0, $offset);
        $conditions = [];
        $parameters = [];

        if (isset($_GET['search']) && $_GET['search'] !== '') {
            $conditions[] = '(s.admission_no LIKE :search_admission OR s.first_name LIKE :search_first OR s.last_name LIKE :search_last)';
            $search = '%' . trim((string) $_GET['search']) . '%';
            $parameters['search_admission'] = $search;
            $parameters['search_first'] = $search;
            $parameters['search_last'] = $search;
        }
        if (isset($_GET['status']) && $_GET['status'] !== '') {
            $conditions[] = 's.status = :status';
            $parameters['status'] = enumValue($_GET, 'status', ['Active', 'Transferred', 'Graduated', 'Withdrawn']);
        }
        if (isset($_GET['class_id']) && $_GET['class_id'] !== '') {
            $classId = filter_var($_GET['class_id'], FILTER_VALIDATE_INT);
            if ($classId === false || $classId < 1) {
                throw new ApiException('class_id must be a positive integer.');
            }
            $conditions[] = 's.class_id = :class_id';
            $parameters['class_id'] = $classId;
        }
        if (($user['role'] ?? '') === 'Class Teacher') {
            $staffId = filter_var($user['linked_id'] ?? null, FILTER_VALIDATE_INT);
            if ($staffId === false || $staffId === null || $staffId < 1) {
                throw new ApiException('This class-teacher account is not linked to a staff record.', 403);
            }
            $conditions[] = 's.class_id IN (SELECT class_id FROM classes WHERE class_teacher_id = :teacher_staff_id)';
            $parameters['teacher_staff_id'] = $staffId;
        }

        $where = $conditions === [] ? '' : ' WHERE ' . implode(' AND ', $conditions);
        $countStatement = $pdo->prepare('SELECT COUNT(*) FROM students s' . $where);
        $countStatement->execute($parameters);
        $total = (int) $countStatement->fetchColumn();

        $statement = $pdo->prepare(
            'SELECT s.student_id, s.admission_no, s.first_name, s.last_name, s.date_of_birth,
                    s.gender, s.school_level, s.class_id, s.status, s.admission_date, s.term_id,
                    c.class_name, c.stream
             FROM students s
             LEFT JOIN classes c ON c.class_id = s.class_id'
             . $where .
            ' ORDER BY s.last_name, s.first_name
             LIMIT :limit OFFSET :offset'
        );
        foreach ($parameters as $key => $value) {
            $statement->bindValue(':' . $key, $value);
        }
        $statement->bindValue(':limit', $limit, PDO::PARAM_INT);
        $statement->bindValue(':offset', $offset, PDO::PARAM_INT);
        $statement->execute();

        respond([
            'success' => true,
            'data' => $statement->fetchAll(),
            'pagination' => ['total' => $total, 'limit' => $limit, 'offset' => $offset],
        ]);
    }

    if (preg_match('#^/students/([1-9][0-9]*)$#', $path, $matches)) {
        $studentId = (int) $matches[1];
        if ($method === 'GET') {
            assertStudentAccess($pdo, $studentId, $user);
            respond(['success' => true, 'data' => getStudent($pdo, $studentId)]);
        }
        if ($method === 'PATCH') {
            requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
            updateStudent($pdo, $studentId, requestBody(), $user);
            respond(['success' => true, 'data' => getStudent($pdo, $studentId)]);
        }
        if ($method === 'DELETE') {
            requireRole($user, ['Administrator', 'Head Teacher']);
            archiveStudent($pdo, $studentId, $user);
            respond(['success' => true, 'data' => ['student_id' => $studentId, 'status' => 'Withdrawn']]);
        }
    }

    if (preg_match('#^/students/([1-9][0-9]*)/transfer$#', $path, $matches) && $method === 'POST') {
        requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
        $transferId = transferStudent($pdo, (int) $matches[1], requestBody(), $user);
        respond(['success' => true, 'data' => ['transfer_id' => $transferId]], 201);
    }

    if ($path === '/students' && $method === 'POST') {
        requireRole($user, ['Administrator', 'Head Teacher', 'Records Officer']);
        $result = createStudent($pdo, requestBody(), $user);
        respond(['success' => true, 'data' => $result], 201);
    }

    throw new ApiException('Endpoint not found.', 404);
} catch (ApiException $error) {
    fail($error->getMessage(), $error->statusCode);
} catch (Throwable $error) {
    error_log(sprintf('[SIMS API] %s in %s:%d', $error->getMessage(), $error->getFile(), $error->getLine()));
    fail('An internal server error occurred. Check the PHP error log for details.', 500);
}
