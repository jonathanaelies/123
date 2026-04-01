<?php
// ============================================================
// api/auth.php — Connexion / Inscription / Déconnexion / Me
// ============================================================
require_once __DIR__ . '/../includes/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// POST login
if ($method === 'POST' && $action === 'login') {
    $b    = body();
    $email = trim($b['email'] ?? '');
    $pwd   = $b['password'] ?? '';
    if (!$email || !$pwd) jsonError('Email et mot de passe requis.');
    $st = db()->prepare('SELECT * FROM utilisateurs WHERE email = ? LIMIT 1');
    $st->execute([$email]);
    $user = $st->fetch();
    if (!$user || !password_verify($pwd, $user['password'])) jsonError('Identifiants incorrects.', 401);
    unset($user['password']);
    $_SESSION['user'] = $user;
    jsonOk($user);
}

// POST signup
if ($method === 'POST' && $action === 'signup') {
    $b     = body();
    $nom   = trim($b['nom'] ?? '');
    $email = trim($b['email'] ?? '');
    $pwd   = $b['password'] ?? '';
    if (!$nom)                                          jsonError('Le nom est obligatoire.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL))     jsonError('Email invalide.');
    if (strlen($pwd) < 8)                               jsonError('Mot de passe : 8 caractères minimum.');
    $st = db()->prepare('SELECT id FROM utilisateurs WHERE email = ?');
    $st->execute([$email]);
    if ($st->fetch()) jsonError('Cet email est déjà utilisé.');
    $hash = password_hash($pwd, PASSWORD_BCRYPT);
    db()->prepare('INSERT INTO utilisateurs (nom,email,password,role) VALUES (?,?,?,"user")')
        ->execute([$nom, $email, $hash]);
    $id   = (int)db()->lastInsertId();
    $user = ['id' => $id, 'nom' => $nom, 'email' => $email, 'role' => 'user'];
    $_SESSION['user'] = $user;
    addNotif($id, 'admin_action', 'Bienvenue sur DIY Tracker !', "Bonjour $nom, votre compte a bien été créé.");
    jsonOk($user, 201);
}

// POST logout
if ($method === 'POST' && $action === 'logout') {
    $_SESSION = [];
    session_destroy();
    jsonOk(['message' => 'Déconnecté.']);
}

// GET me
if ($method === 'GET' && $action === 'me') {
    $u = currentUser();
    if (!$u) jsonError('Non authentifié.', 401);
    jsonOk($u);
}

jsonError('Action inconnue.', 404);
