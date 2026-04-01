<?php
// ============================================================
// includes/config.php — Configuration DIY Tracker
// ESTIA 2026
// ============================================================

if ($_SERVER['HTTP_HOST'] === 'info') {
    define('DB_HOST', 'localhost');
    define('DB_USER', 'root');
    define('DB_PASS', '');
    define('DB_NAME', 'tai_etu_jonathan_elies');
} else {
    define('DB_HOST', 'localhost');
    define('DB_USER', 'tai_jonathan_elies_v2');
    define('DB_PASS', 'FPQM9MMYRV_v2');
    define('DB_NAME', 'tai_jonathan_elies_v2');
}
define('DB_CHARSET', 'utf8mb4');

define('BASE_URL', ($_SERVER['HTTP_HOST'] === 'info')
    ? 'http://info/projet_info'
    : 'https://devweb.estia.fr/tai/tai_jonathan_elies_v2/project');

session_start();

// ============================================================
// PDO Singleton
// ============================================================
function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=%s', DB_HOST, DB_NAME, DB_CHARSET);
        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (PDOException $e) {
            jsonError('Erreur de connexion à la base de données.', 500);
        }
    }
    return $pdo;
}

// ============================================================
// Helpers JSON
// ============================================================
function jsonOk(mixed $data, int $code = 200): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success' => true, 'data' => $data]);
    exit;
}

function jsonError(string $message, int $code = 400): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success' => false, 'error' => $message]);
    exit;
}

function body(): array {
    return json_decode(file_get_contents('php://input'), true) ?? [];
}

// ============================================================
// Auth helpers
// ============================================================
function currentUser(): ?array {
    return $_SESSION['user'] ?? null;
}

function requireAuth(): array {
    $u = currentUser();
    if (!$u) jsonError('Non authentifié.', 401);
    return $u;
}

function requireAdmin(): array {
    $u = requireAuth();
    if ($u['role'] !== 'admin') jsonError('Accès réservé aux administrateurs.', 403);
    return $u;
}

// ============================================================
// Notifications helper
// ============================================================
function addNotif(int $userId, string $type, string $titre, string $message, ?string $lien = null): void {
    $st = db()->prepare('INSERT INTO notifications (user_id,type,titre,message,lien) VALUES(?,?,?,?,?)');
    $st->execute([$userId, $type, $titre, $message, $lien]);
}

// ============================================================
// CORS
// ============================================================
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
