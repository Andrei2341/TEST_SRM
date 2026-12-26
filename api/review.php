<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function reviewRespond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function reviewMeta($value): array
{
    if (is_array($value)) return $value;
    if (!is_string($value) || $value === '') return [];
    $decoded = json_decode($value, true);
    return is_array($decoded) ? $decoded : [];
}
function reviewMaterials(array $project): array
{
    return array_values(array_filter($project['materials'] ?? [], function ($item) {
        if (!is_array($item) || !in_array($item['type'] ?? '', ['Черновик', 'Готовое'], true)) return false;
        $url = (string)($item['url'] ?? '');
        $scheme = strtolower((string)parse_url($url, PHP_URL_SCHEME));
        return filter_var($url, FILTER_VALIDATE_URL) && in_array($scheme, ['http', 'https'], true);
    }));
}
function reviewAccess(array $meta, string $id, string $token): ?array
{
    $project = $meta['projects'][$id] ?? null;
    if (!is_array($project) || !isset($project['reviewToken']) || !is_string($project['reviewToken'])) return null;
    return hash_equals($project['reviewToken'], $token) ? $project : null;
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    reviewRespond(405, ['success' => false, 'message' => 'Метод не поддерживается.']);
}
if ($method === 'GET') {
    $id = trim((string)($_GET['id'] ?? ''));
    $token = trim((string)($_GET['token'] ?? ''));
} else {
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 65536) reviewRespond(413, ['success' => false, 'message' => 'Слишком большой запрос.']);
    try {
        $input = json_decode(file_get_contents('php://input') ?: '', true, 64, JSON_THROW_ON_ERROR);
    } catch (Throwable $error) {
        reviewRespond(400, ['success' => false, 'message' => 'Некорректный запрос.']);
    }
    $id = trim((string)($input['id'] ?? ''));
    $token = trim((string)($input['token'] ?? ''));
}
if ($id === '' || strlen($id) > 120 || strlen($token) < 32 || strlen($token) > 160) {
    reviewRespond(403, ['success' => false, 'message' => 'Ссылка согласования недействительна.']);
}

require_once __DIR__ . '/../config/database.php';

if ($method === 'GET') {
    try {
        $state = $pdo->query('SELECT meta FROM public.mobilograf_crm_state WHERE singleton = 1')->fetch();
        $meta = reviewMeta($state['meta'] ?? null);
        $project = reviewAccess($meta, $id, $token);
        if (!$project) reviewRespond(403, ['success' => false, 'message' => 'Ссылка согласования недействительна.']);
        $materials = reviewMaterials($project);
        $publicMaterials = array_map(function ($item) {
            return ['name' => (string)($item['name'] ?? 'Видео'), 'version' => (string)($item['version'] ?? ''), 'url' => (string)($item['url'] ?? '')];
        }, $materials);
        reviewRespond(200, [
            'success' => true,
            'id' => $id,
            'materials' => $publicMaterials,
            'approval' => (string)($project['approval'] ?? 'Не отправлено')
        ]);
    } catch (Throwable $error) {
        reviewRespond(500, ['success' => false, 'message' => 'Не удалось загрузить согласование.']);
    }
}

$decision = trim((string)($input['decision'] ?? ''));
$comment = trim((string)($input['comment'] ?? ''));
$materialIndex = filter_var($input['materialIndex'] ?? null, FILTER_VALIDATE_INT);
if (!in_array($decision, ['Принято', 'Нужны правки'], true) || $materialIndex === false || $materialIndex === null || strlen($comment) > 4000 || ($decision === 'Нужны правки' && $comment === '')) {
    reviewRespond(400, ['success' => false, 'message' => 'Проверь решение и комментарий.']);
}
try {
    $pdo->beginTransaction();
    $state = $pdo->query('SELECT meta FROM public.mobilograf_crm_state WHERE singleton = 1 FOR UPDATE')->fetch();
    $meta = reviewMeta($state['meta'] ?? null);
    $project = reviewAccess($meta, $id, $token);
    if (!$project) {
        $pdo->rollBack();
        reviewRespond(403, ['success' => false, 'message' => 'Ссылка согласования недействительна.']);
    }
    $materials = reviewMaterials($project);
    if (!isset($materials[$materialIndex])) {
        $pdo->rollBack();
        reviewRespond(400, ['success' => false, 'message' => 'Выбранная версия больше недоступна.']);
    }
    $material = $materials[$materialIndex];
    $project['approval'] = $decision;
    $project['feedback'] = $comment;
    $project['reviews'] = is_array($project['reviews'] ?? null) ? $project['reviews'] : [];
    $project['reviews'][] = [
        'at' => gmdate(DATE_ATOM),
        'decision' => $decision,
        'version' => (string)($material['version'] ?? ''),
        'comment' => $comment
    ];
    $meta['projects'][$id] = $project;
    $save = $pdo->prepare('UPDATE public.mobilograf_crm_state SET meta = CAST(:meta AS JSONB), revision = revision + 1, updated_at = NOW() WHERE singleton = 1');
    $save->execute([':meta' => json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)]);
    $pdo->commit();
    reviewRespond(200, ['success' => true, 'approval' => $decision]);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    reviewRespond(500, ['success' => false, 'message' => 'Не удалось сохранить решение.']);
}