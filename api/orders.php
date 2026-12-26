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

function ordersRespond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
require_once __DIR__ . '/../config/database.php';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($method === 'GET') {
    if (!isset($_SESSION['user_id'], $_SESSION['user_email'])) {
        ordersRespond(401, ['success' => false, 'message' => 'Войди в аккаунт.']);
    }
    try {
        $query = $pdo->prepare('SELECT order_data FROM public.mobilograf_crm_orders WHERE LOWER(owner_email) = LOWER(:email) ORDER BY created_at DESC');
        $query->execute([':email' => (string)$_SESSION['user_email']]);
        $orders = [];
        foreach ($query->fetchAll() as $row) {
            $order = json_decode((string)$row['order_data'], true);
            if (is_array($order)) $orders[] = $order;
        }
        ordersRespond(200, ['success' => true, 'orders' => $orders]);
    } catch (Throwable $error) {
        ordersRespond(500, ['success' => false, 'message' => 'Не удалось загрузить заявки.']);
    }
}

if ($method !== 'POST') {
    header('Allow: GET, POST');
    ordersRespond(405, ['success' => false, 'message' => 'Метод не поддерживается.']);
}
$length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($length > 65536) ordersRespond(413, ['success' => false, 'message' => 'Слишком большой запрос.']);
try {
    $input = json_decode(file_get_contents('php://input') ?: '', true, 64, JSON_THROW_ON_ERROR);
} catch (Throwable $error) {
    ordersRespond(400, ['success' => false, 'message' => 'Некорректный JSON.']);
}
$order = $input['order'] ?? null;
if (!is_array($order) || !isset($order['id'], $order['client'], $order['contact'], $order['items']) || !is_array($order['items'])) {
    ordersRespond(400, ['success' => false, 'message' => 'Не хватает данных заявки.']);
}
$id = trim((string)$order['id']);
$contact = trim((string)$order['contact']);
if ($id === '' || strlen($id) > 120 || $contact === '' || strlen($contact) > 80 || count($order['items']) > 30) {
    ordersRespond(400, ['success' => false, 'message' => 'Проверь номер заявки, контакт и список услуг.']);
}
foreach (['client', 'fmt', 'date', 'slot', 'comment'] as $field) {
    if (isset($order[$field]) && (!is_string($order[$field]) || strlen($order[$field]) > 2000)) {
        ordersRespond(400, ['success' => false, 'message' => 'Слишком длинное поле заявки.']);
    }
}
$ownerEmail = isset($_SESSION['user_id'], $_SESSION['user_email']) ? strtolower(trim((string)$_SESSION['user_email'])) : null;
$order['u'] = $ownerEmail ?: $contact;
$order['contact'] = $contact;
$order['st'] = 'Новая';
$order['createdAt'] = isset($order['createdAt']) && is_string($order['createdAt']) ? $order['createdAt'] : gmdate(DATE_ATOM);
try {
    $pdo->beginTransaction();
    $insert = $pdo->prepare(
        'INSERT INTO public.mobilograf_crm_orders (id, owner_email, order_data)
         VALUES (:id, :owner_email, CAST(:order_data AS JSONB))
         ON CONFLICT (id) DO NOTHING'
    );
    $insert->execute([
        ':id' => $id,
        ':owner_email' => $ownerEmail,
        ':order_data' => json_encode($order, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)
    ]);
    if ($insert->rowCount() !== 1) {
        $pdo->rollBack();
        ordersRespond(409, ['success' => false, 'message' => 'Номер заявки уже занят. Оформи заявку ещё раз.']);
    }
    $pdo->exec('UPDATE public.mobilograf_crm_state SET revision = revision + 1, updated_at = NOW() WHERE singleton = 1');
    $pdo->commit();
    ordersRespond(201, ['success' => true, 'order' => $order]);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    ordersRespond(500, ['success' => false, 'message' => 'Не удалось сохранить заявку в CRM.']);
}