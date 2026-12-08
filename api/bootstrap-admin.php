<?php
declare(strict_types=1);

// Create the first Administrator account for a fresh local installation.
// Run from the project root with: php api/bootstrap-admin.php admin "System Administrator"
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$username = $argv[1] ?? '';
$fullName = $argv[2] ?? '';
if ($username === '' || $fullName === '') {
    fwrite(STDERR, "Usage: php api/bootstrap-admin.php <username> <full name>\n");
    exit(2);
}
if (!preg_match('/^[A-Za-z0-9._@+-]{1,50}$/', $username)) {
    fwrite(STDERR, "Username may contain letters, numbers, dots, underscores, @, +, and hyphens.\n");
    exit(2);
}
if (mb_strlen($fullName) > 100) {
    fwrite(STDERR, "Full name must be at most 100 characters.\n");
    exit(2);
}

$config = require __DIR__ . '/config.php';
$dsn = sprintf(
    'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
    $config['db_host'],
    $config['db_port'],
    $config['db_name']
);
$pdo = new PDO($dsn, $config['db_user'], $config['db_password'], [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

$activeAdminCount = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'Administrator' AND is_active = TRUE")->fetchColumn();
if ($activeAdminCount > 0) {
    fwrite(STDERR, "An active Administrator already exists. Use the in-app account manager to add another account.\n");
    exit(1);
}

$password = rtrim(strtr(base64_encode(random_bytes(24)), '+/', '-_'), '=');
$statement = $pdo->prepare(
    "INSERT INTO users (username, password_hash, full_name, role, is_active)
     VALUES (:username, :password_hash, :full_name, 'Administrator', TRUE)"
);
$statement->execute([
    'username' => $username,
    'password_hash' => password_hash($password, PASSWORD_DEFAULT),
    'full_name' => $fullName,
]);

fwrite(STDOUT, "Administrator account created. Save this one-time password securely; it cannot be retrieved later.\n");
fwrite(STDOUT, "Username: {$username}\nPassword: {$password}\n");
