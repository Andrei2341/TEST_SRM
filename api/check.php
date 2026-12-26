
<?php

header('Content-Type: application/json; charset=utf-8');

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'httponly' => true,
    'samesite' => 'Lax'
]);

session_start();

if (isset($_SESSION['user_id'])) {

    echo json_encode([
        'success' => true,
        'loggedIn' => true,
        'user' => [
            'id' => $_SESSION['user_id'],
            'login' => $_SESSION['user_login'],
            'email' => $_SESSION['user_email']
        ]
    ], JSON_UNESCAPED_UNICODE);

} else {

    echo json_encode([
        'success' => true,
        'loggedIn' => false,
        'user' => null
    ], JSON_UNESCAPED_UNICODE);

}
