
<?php

$host = "localhost";
$port = "5432";
$dbname = "RegisterUsers";
$username = "postgres";
$password = "Dantist555";

try {
    $conn = new PDO(
        "pgsql:host=$host;port=$port;dbname=$dbname",
        $username,
        $password
    );

    $conn->setAttribute(
        PDO::ATTR_ERRMODE,
        PDO::ERRMODE_EXCEPTION
    );

    echo "Подключение к базе данных успешно!";

} catch (PDOException $e) {
    die("Ошибка подключения: " . $e->getMessage());
}
