<?php
declare(strict_types=1);

$localConfigPath = __DIR__ . '/config.local.php';
$localConfig = is_file($localConfigPath) ? require $localConfigPath : [];

if (!is_array($localConfig)) {
    throw new RuntimeException('api/config.local.php must return an array.');
}

$value = static function (string $environmentName, string $key, mixed $default = null) use ($localConfig): mixed {
    $environmentValue = getenv($environmentName);

    return $environmentValue !== false
        ? $environmentValue
        : ($localConfig[$key] ?? $default);
};

$origins = $value('SIMS_CORS_ORIGINS', 'cors_origins', []);
if (is_string($origins)) {
    $origins = array_filter(array_map('trim', explode(',', $origins)));
}

return [
    'db_host' => $value('SIMS_DB_HOST', 'db_host', '127.0.0.1'),
    'db_port' => (int) $value('SIMS_DB_PORT', 'db_port', 3306),
    'db_name' => $value('SIMS_DB_NAME', 'db_name', 'school_student_info_db'),
    'db_user' => $value('SIMS_DB_USER', 'db_user', 'root'),
    'db_password' => $value('SIMS_DB_PASSWORD', 'db_password', ''),
    'api_secret' => $value('SIMS_API_SECRET', 'api_secret', ''),
    'cors_origins' => $origins,
    'token_ttl' => (int) $value('SIMS_TOKEN_TTL', 'token_ttl', 3600),
    'document_storage_dir' => $value('SIMS_DOCUMENT_STORAGE_DIR', 'document_storage_dir', __DIR__ . '/private_documents'),
];
