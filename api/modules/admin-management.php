<?php
declare(strict_types=1);

const SIMS_USER_ROLES = ['Administrator', 'Head Teacher', 'Class Teacher', 'Records Officer'];

function listStaff(PDO $pdo): array
{
    return $pdo->query(
        'SELECT staff_id, staff_no, first_name, last_name, gender, phone, email, staff_type, status
         FROM staff ORDER BY last_name, first_name'
    )->fetchAll();
}

function staffPayload(array $body, bool $partial = false): array
{
    $fields = [];
    foreach (['staff_no' => 20, 'first_name' => 50, 'last_name' => 50] as $key => $max) {
        if (!$partial || array_key_exists($key, $body)) $fields[$key] = requiredString($body, $key, $max);
    }
    foreach (['phone' => 20, 'email' => 100] as $key => $max) {
        if (!$partial || array_key_exists($key, $body)) $fields[$key] = optionalString($body, $key, $max);
    }
    foreach ([
        'gender' => ['Male', 'Female'],
        'staff_type' => ['Teaching', 'Non-Teaching', 'Administration'],
        'status' => ['Active', 'On Leave', 'Suspended', 'Exited'],
    ] as $key => $allowed) {
        if (!$partial || array_key_exists($key, $body)) $fields[$key] = enumValue($body, $key, $allowed);
    }
    if (isset($fields['email']) && !filter_var($fields['email'], FILTER_VALIDATE_EMAIL)) {
        throw new ApiException('email must be a valid email address.');
    }
    return $fields;
}

function createStaff(PDO $pdo, array $body, array $user): int
{
    $fields = staffPayload($body);
    $pdo->beginTransaction();
    try {
        $columns = array_keys($fields);
        $statement = $pdo->prepare('INSERT INTO staff (' . implode(', ', $columns) . ') VALUES (:' . implode(', :', $columns) . ')');
        $statement->execute($fields);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, (int) $user['user_id'], 'INSERT', 'staff', $id, 'Staff record created.');
        $pdo->commit();
        return $id;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function updateStaff(PDO $pdo, int $staffId, array $body, array $user): void
{
    $fields = staffPayload($body, true);
    if ($fields === []) throw new ApiException('Provide at least one staff field to update.');
    if (($fields['status'] ?? 'Active') !== 'Active') {
        $check = $pdo->prepare(
            'SELECT (SELECT COUNT(*) FROM classes WHERE class_teacher_id = :class_staff_id)
                  + (SELECT COUNT(*) FROM users WHERE linked_id = :user_staff_id AND role = "Class Teacher" AND is_active = TRUE)'
        );
        $check->execute(['class_staff_id' => $staffId, 'user_staff_id' => $staffId]);
        if ((int) $check->fetchColumn() > 0) {
            throw new ApiException('Reassign this staff member’s classes and disable their teacher account before changing their status.', 409);
        }
    }
    $assignments = array_map(static fn (string $field): string => $field . ' = :' . $field, array_keys($fields));
    $fields['updated_at'] = date('Y-m-d H:i:s');
    $fields['staff_id'] = $staffId;
    $assignments[] = 'updated_at = :updated_at';
    $statement = $pdo->prepare('UPDATE staff SET ' . implode(', ', $assignments) . ' WHERE staff_id = :staff_id');
    $statement->execute($fields);
    if ($statement->rowCount() === 0) {
        $check = $pdo->prepare('SELECT staff_id FROM staff WHERE staff_id = :staff_id');
        $check->execute(['staff_id' => $staffId]);
        if (!$check->fetch()) throw new ApiException('Staff record not found.', 404);
    }
    audit($pdo, (int) $user['user_id'], 'UPDATE', 'staff', $staffId, 'Staff record updated.');
}

function listManagedUsers(PDO $pdo): array
{
    return $pdo->query(
        'SELECT u.user_id, u.username, u.full_name, u.role, u.linked_id, u.is_active, u.last_login,
                s.staff_no, s.first_name AS staff_first_name, s.last_name AS staff_last_name
         FROM users u LEFT JOIN staff s ON s.staff_id = u.linked_id
         ORDER BY u.full_name, u.username'
    )->fetchAll();
}

function validatedUserFields(PDO $pdo, array $body, bool $partial = false): array
{
    $fields = [];
    if (!$partial || array_key_exists('username', $body)) {
        $fields['username'] = requiredString($body, 'username', 50);
        if (!preg_match('/^[A-Za-z0-9._@+-]+$/', $fields['username'])) {
            throw new ApiException('Username may contain letters, numbers, dots, underscores, @, +, and hyphens.');
        }
    }
    if (!$partial || array_key_exists('full_name', $body)) $fields['full_name'] = requiredString($body, 'full_name', 100);
    if (!$partial || array_key_exists('role', $body)) $fields['role'] = enumValue($body, 'role', SIMS_USER_ROLES);
    if (!$partial || array_key_exists('linked_id', $body)) $fields['linked_id'] = optionalId($body, 'linked_id');
    if (!$partial || array_key_exists('is_active', $body)) {
        if (!isset($body['is_active']) || !is_bool($body['is_active'])) throw new ApiException('is_active must be a boolean.');
        $fields['is_active'] = $body['is_active'] ? 1 : 0;
    }
    if (array_key_exists('password', $body) && $body['password'] !== '') {
        if (!is_string($body['password']) || mb_strlen($body['password']) < 12 || mb_strlen($body['password']) > 200) {
            throw new ApiException('Password must be between 12 and 200 characters.');
        }
        $fields['password_hash'] = password_hash($body['password'], PASSWORD_DEFAULT);
    } elseif (!$partial) {
        throw new ApiException('A password of at least 12 characters is required.');
    }
    if (($fields['role'] ?? null) === 'Class Teacher') {
        $staffId = $fields['linked_id'] ?? null;
        if ($staffId === null) throw new ApiException('A Class Teacher account must be linked to a staff record.');
        $staff = $pdo->prepare("SELECT staff_id FROM staff WHERE staff_id = :id AND staff_type = 'Teaching' AND status = 'Active'");
        $staff->execute(['id' => $staffId]);
        if (!$staff->fetch()) throw new ApiException('Choose an active teaching staff member for a Class Teacher account.');
    } elseif (array_key_exists('role', $fields) && ($fields['linked_id'] ?? null) !== null) {
        throw new ApiException('Only Class Teacher accounts can be linked to a staff record.');
    }
    return $fields;
}

function createManagedUser(PDO $pdo, array $body, array $user): int
{
    $fields = validatedUserFields($pdo, $body);
    $fields['is_active'] = 1;
    $pdo->beginTransaction();
    try {
        $statement = $pdo->prepare(
            'INSERT INTO users (username, full_name, role, linked_id, password_hash, is_active)
             VALUES (:username, :full_name, :role, :linked_id, :password_hash, :is_active)'
        );
        $statement->execute($fields);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, (int) $user['user_id'], 'INSERT', 'users', $id, 'User account created with role ' . $fields['role'] . '.');
        $pdo->commit();
        return $id;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function updateManagedUser(PDO $pdo, int $userId, array $body, array $actor): void
{
    $fields = validatedUserFields($pdo, $body, true);
    if ($fields === []) throw new ApiException('Provide account fields to update.');
    $pdo->beginTransaction();
    try {
        $current = $pdo->prepare('SELECT user_id, role, is_active FROM users WHERE user_id = :id FOR UPDATE');
        $current->execute(['id' => $userId]);
        $old = $current->fetch();
        if (!$old) throw new ApiException('User account not found.', 404);
        $nextRole = $fields['role'] ?? $old['role'];
        $nextActive = $fields['is_active'] ?? (int) $old['is_active'];
        if ((int) $actor['user_id'] === $userId && ($nextRole !== 'Administrator' || (int) $nextActive !== 1)) {
            throw new ApiException('You cannot disable or demote your own Administrator account.', 409);
        }
        if ($old['role'] === 'Administrator' && (int) $old['is_active'] === 1 && ($nextRole !== 'Administrator' || (int) $nextActive !== 1)) {
            $others = $pdo->query("SELECT user_id FROM users WHERE role = 'Administrator' AND is_active = TRUE FOR UPDATE")->fetchAll();
            if (count($others) <= 1) throw new ApiException('The last active Administrator account cannot be disabled or demoted.', 409);
        }
        $assignments = [];
        foreach (['full_name', 'role', 'linked_id', 'is_active', 'password_hash'] as $field) {
            if (array_key_exists($field, $fields)) $assignments[] = $field . ' = :' . $field;
        }
        $assignments[] = 'updated_at = CURRENT_TIMESTAMP';
        $fields['user_id'] = $userId;
        $statement = $pdo->prepare('UPDATE users SET ' . implode(', ', $assignments) . ' WHERE user_id = :user_id');
        $statement->execute($fields);
        audit($pdo, (int) $actor['user_id'], 'UPDATE', 'users', $userId, 'User account details or access changed.');
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

function assignClassTeacher(PDO $pdo, int $classId, array $body, array $user): void
{
    $staffId = optionalId($body, 'class_teacher_id');
    if ($staffId !== null) {
        $staff = $pdo->prepare("SELECT staff_id FROM staff WHERE staff_id = :id AND staff_type = 'Teaching' AND status = 'Active'");
        $staff->execute(['id' => $staffId]);
        if (!$staff->fetch()) throw new ApiException('Choose an active teaching staff member.');
    }
    $statement = $pdo->prepare('UPDATE classes SET class_teacher_id = :staff_id, updated_at = CURRENT_TIMESTAMP WHERE class_id = :class_id');
    $statement->execute(['staff_id' => $staffId, 'class_id' => $classId]);
    if ($statement->rowCount() === 0) {
        $check = $pdo->prepare('SELECT class_id FROM classes WHERE class_id = :class_id');
        $check->execute(['class_id' => $classId]);
        if (!$check->fetch()) throw new ApiException('Class not found.', 404);
    }
    audit($pdo, (int) $user['user_id'], 'UPDATE', 'classes', $classId, 'Class teacher assignment updated.');
}
