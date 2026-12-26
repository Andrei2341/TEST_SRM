
<?php

$host = '127.0.0.1';
$port = '5432';
$dbname = 'RegisterUsers';
$user = 'postgres';
$password = 'Dantist555';

try {
    $pdo = new PDO(
        "pgsql:host=$host;port=$port;dbname=$dbname",
        $user,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
        ]
    );

} catch (PDOException $e) {
    http_response_code(500);
    exit('Ошибка подключения к базе данных');
}
