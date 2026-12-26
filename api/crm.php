<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'httponly' => true,
    'samesite' => 'Lax'
]);
session_start();

function crmRespond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function crmReadJson($value, array $fallback = []): array
{
    if (is_array($value)) return $value;
    if (!is_string($value) || $value === '') return $fallback;
    $decoded = json_decode($value, true);
    return is_array($decoded) ? $decoded : $fallback;
}
function crmIsAdmin(): bool
{
    $email = strtolower(trim((string)($_SESSION['user_email'] ?? '')));
    return isset($_SESSION['user_id']) && in_array($email, [
        'kirillkirilenko837@gmail.com',
        'kastaenjoyer@gmail.com'
    ], true);
}
function crmSnapshot(PDO $pdo): array
{
    $state = $pdo->query('SELECT meta, revision FROM public.mobilograf_crm_state WHERE singleton = 1')->fetch();
    $rows = $pdo->query('SELECT order_data FROM public.mobilograf_crm_orders ORDER BY created_at, id')->fetchAll();
    $orders = [];
    foreach ($rows as $row) {
        $order = crmReadJson($row['order_data'] ?? null);
        if ($order) $orders[] = $order;
    }
    return [
        'orders' => $orders,
        'meta' => crmReadJson($state['meta'] ?? null),
        'revision' => (int)($state['revision'] ?? 0)
    ];
}

if (!crmIsAdmin()) {
    crmRespond(isset($_SESSION['user_id']) ? 403 : 401, [
        'success' => false,
        'message' => isset($_SESSION['user_id']) ? 'Нет доступа к CRM для этого аккаунта.' : 'Войди в аккаунт, чтобы открыть CRM.'
    ]);
}
require_once __DIR__ . '/../config/database.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'GET') {
    try {
        crmRespond(200, ['success' => true] + crmSnapshot($pdo));
    } catch (Throwable $error) {
        crmRespond(500, ['success' => false, 'message' => 'Не удалось загрузить данные CRM. Проверь миграцию базы данных.']);
    }
}
if ($method !== 'PUT') {
    header('Allow: GET, PUT');
    crmRespond(405, ['success' => false, 'message' => 'Метод не поддерживается.']);
}
$length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($length > 5 * 1024 * 1024) crmRespond(413, ['success' => false, 'message' => 'Слишком большой запрос.']);
try {
    $input = json_decode(file_get_contents('php://input') ?: '', true, 512, JSON_THROW_ON_ERROR);
} catch (Throwable $error) {
    crmRespond(400, ['success' => false, 'message' => 'Некорректный JSON.']);
}
$orders = $input['orders'] ?? null;
$meta = $input['meta'] ?? null;
$expectedRevision = filter_var($input['revision'] ?? null, FILTER_VALIDATE_INT);
if (!is_array($orders) || count($orders) > 5000 || !is_array($meta) || $expectedRevision === false || $expectedRevision === null) {
    crmRespond(400, ['success' => false, 'message' => 'Не переданы данные CRM или версия сохранения.']);
}
try {
    $pdo->beginTransaction();
    $currentRevision = (int)$pdo->query('SELECT revision FROM public.mobilograf_crm_state WHERE singleton = 1 FOR UPDATE')->fetchColumn();
    if ($currentRevision !== (int)$expectedRevision) {
        $pdo->rollBack();
        crmRespond(409, ['success' => false, 'message' => 'Данные уже изменились в другой сессии.', 'state' => crmSnapshot($pdo)]);
    }
    $upsert = $pdo->prepare(
        "INSERT INTO public.mobilograf_crm_orders (id, owner_email, order_data, created_at, updated_at)
         VALUES (:id, :owner_email, CAST(:order_data AS JSONB), COALESCE(NULLIF(:created_at, '')::timestamptz, NOW()), NOW())
         ON CONFLICT (id) DO UPDATE SET
             order_data = EXCLUDED.order_data,
             owner_email = COALESCE(public.mobilograf_crm_orders.owner_email, EXCLUDED.owner_email),
             updated_at = NOW()"
    );
    foreach ($orders as $order) {
        if (!is_array($order) || !isset($order['id']) || !is_scalar($order['id'])) continue;
        $id = trim((string)$order['id']);
        if ($id === '' || strlen($id) > 120) continue;
        $owner = strtolower(trim((string)($order['u'] ?? '')));
        if (!filter_var($owner, FILTER_VALIDATE_EMAIL)) $owner = null;
        $createdAt = isset($order['createdAt']) && is_string($order['createdAt']) ? $order['createdAt'] : '';
        $upsert->execute([
            ':id' => $id,
            ':owner_email' => $owner,
            ':order_data' => json_encode($order, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
            ':created_at' => $createdAt
        ]);
    }
    $saveState = $pdo->prepare(
        'UPDATE public.mobilograf_crm_state
         SET meta = CAST(:meta AS JSONB), revision = revision + 1, updated_at = NOW()
         WHERE singleton = 1 RETURNING revision'
    );
    $saveState->execute([':meta' => json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)]);
    $revision = (int)$saveState->fetchColumn();
    $pdo->commit();
    crmRespond(200, ['success' => true, 'revision' => $revision]);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    crmRespond(500, ['success' => false, 'message' => 'Не удалось сохранить данные CRM.']);
}