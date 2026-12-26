
<?php

header('Content-Type: application/json; charset=utf-8');

// Настройки сессии
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'httponly' => true,
    'samesite' => 'Lax'
]);

session_start();

// Подключение к PostgreSQL
require_once __DIR__ . '/../config/database.php';

// Ответ сервера в формате JSON
function response($success, $message, $user = null) {
    echo json_encode([
        'success' => $success,
        'message' => $message,
        'user' => $user
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// Получаем данные от JavaScript
$data = json_decode(file_get_contents('php://input'), true);

if (!is_array($data)) {
    response(false, 'Некорректные данные');
}

$login = trim($data['login'] ?? '');
$email = trim($data['email'] ?? '');
$password = $data['password'] ?? '';

// Проверка данных
if ($login === '' || $email === '' || $password === '') {
    response(false, 'Заполните все поля');
}

if (mb_strlen($login) > 50) {
    response(false, 'Имя слишком длинное');
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    response(false, 'Введите корректный email');
}

if (strlen($password) < 8) {
    response(false, 'Пароль должен содержать минимум 8 символов');
}

// Хешируем пароль
$hashedPassword = password_hash($password, PASSWORD_DEFAULT);

try {
    // Создаём пользователя
    $stmt = $pdo->prepare(
        'INSERT INTO public.users (login, email, pass)
         VALUES (:login, :email, :pass)
         RETURNING id, login, email'
    );

    $stmt->execute([
        ':login' => $login,
        ':email' => $email,
        ':pass' => $hashedPassword
    ]);

    $newUser = $stmt->fetch();

    // Автоматическая авторизация
    session_regenerate_id(true);

    $_SESSION['user_id'] = $newUser['id'];
    $_SESSION['user_login'] = $newUser['login'];
    $_SESSION['user_email'] = $newUser['email'];

    response(true, 'Регистрация успешна!', [
        'id' => $newUser['id'],
        'login' => $newUser['login'],
        'email' => $newUser['email']
    ]);

} catch (PDOException $e) {

    // Email уже зарегистрирован
    if ($e->getCode() === '23505') {
        response(false, 'Этот email уже зарегистрирован');
    }

    http_response_code(500);
    response(false, 'Ошибка сервера при регистрации');
}
