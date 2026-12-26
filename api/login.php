
<?php

header('Content-Type: application/json; charset=utf-8');

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'httponly' => true,
    'samesite' => 'Lax'
]);

session_start();

require_once __DIR__ . '/../config/database.php';

function response($success, $message, $user = null) {
    echo json_encode([
        'success' => $success,
        'message' => $message,
        'user' => $user
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// Принимаем данные
$data = json_decode(file_get_contents('php://input'), true);

if (!is_array($data)) {
    response(false, 'Некорректные данные');
}

$email = trim($data['email'] ?? '');
$password = $data['password'] ?? '';

if ($email === '' || $password === '') {
    response(false, 'Введите email и пароль');
}

try {
    // Ищем пользователя по email
    $stmt = $pdo->prepare(
        'SELECT id, login, email, pass
         FROM public.users
         WHERE email = :email'
    );

    $stmt->execute([
        ':email' => $email
    ]);

    $foundUser = $stmt->fetch();

    // Проверяем пароль
    if (!$foundUser || !password_verify($password, $foundUser['pass'])) {
        response(false, 'Неверный email или пароль');
    }

    // Создаём новую сессию
    session_regenerate_id(true);

    $_SESSION['user_id'] = $foundUser['id'];
    $_SESSION['user_login'] = $foundUser['login'];
    $_SESSION['user_email'] = $foundUser['email'];

    response(true, 'Вы успешно вошли!', [
        'id' => $foundUser['id'],
        'login' => $foundUser['login'],
        'email' => $foundUser['email']
    ]);

} catch (PDOException $e) {
    http_response_code(500);
    response(false, 'Ошибка сервера при входе');
}
