<?php
// ============================================================
// api/admin.php — Administration
// ============================================================
require_once __DIR__ . '/../includes/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// GET users
if ($method === 'GET' && $action === 'users') {
    requireAdmin();
    $st = db()->query('SELECT u.*, (SELECT COUNT(*) FROM projets p WHERE p.auteur_id=u.id) AS nb_projets FROM utilisateurs u ORDER BY u.created_at DESC');
    jsonOk($st->fetchAll());
}

// GET categories
if ($method === 'GET' && $action === 'categories') {
    $st = db()->query('SELECT c.*, (SELECT COUNT(*) FROM projets p WHERE p.categorie_id=c.id) AS nb_projets FROM categories c ORDER BY c.nom');
    jsonOk($st->fetchAll());
}

// GET all projets (admin)
if ($method === 'GET' && $action === 'projets') {
    requireAdmin();
    $st = db()->query('SELECT p.*, u.nom AS auteur_nom, c.nom AS categorie_nom FROM projets p LEFT JOIN utilisateurs u ON u.id=p.auteur_id LEFT JOIN categories c ON c.id=p.categorie_id ORDER BY p.updated_at DESC');
    jsonOk($st->fetchAll());
}

// POST create user
if ($method === 'POST' && $action === 'create_user') {
    requireAdmin();
    $b    = body();
    $nom  = trim($b['nom'] ?? '');
    $email= trim($b['email'] ?? '');
    $pwd  = $b['password'] ?? '';
    $role = in_array($b['role'] ?? '', ['admin','manager','user']) ? $b['role'] : 'user';
    if (!$nom || !$email || strlen($pwd) < 6) jsonError('Données invalides.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) jsonError('Email invalide.');
    $chk = db()->prepare('SELECT id FROM utilisateurs WHERE email=?');
    $chk->execute([$email]);
    if ($chk->fetch()) jsonError('Email déjà utilisé.');
    db()->prepare('INSERT INTO utilisateurs (nom,email,password,role) VALUES(?,?,?,?)')
        ->execute([$nom, $email, password_hash($pwd, PASSWORD_BCRYPT), $role]);
    jsonOk(['id' => (int)db()->lastInsertId()], 201);
}

// PUT update role
if ($method === 'PUT' && $action === 'update_role') {
    $admin = requireAdmin();
    $b     = body();
    $uid   = (int)($b['user_id'] ?? 0);
    $role  = $b['role'] ?? '';
    if ($uid == $admin['id']) jsonError('Vous ne pouvez pas modifier votre propre rôle.');
    if (!in_array($role, ['admin','manager','user'])) jsonError('Rôle invalide.');
    db()->prepare('UPDATE utilisateurs SET role=? WHERE id=?')->execute([$role, $uid]);
    addNotif($uid, 'admin_action', 'Votre rôle a été modifié', "Un administrateur a modifié votre rôle en : $role.");
    jsonOk(['ok' => true]);
}

// DELETE user
if ($method === 'DELETE' && $action === 'delete_user') {
    $admin = requireAdmin();
    $uid   = (int)($_GET['id'] ?? 0);
    if ($uid == $admin['id']) jsonError('Vous ne pouvez pas vous supprimer.');
    db()->prepare('DELETE FROM utilisateurs WHERE id=?')->execute([$uid]);
    jsonOk(['ok' => true]);
}

// POST create category
if ($method === 'POST' && $action === 'create_cat') {
    requireAdmin();
    $b    = body();
    $nom  = trim($b['nom'] ?? '');
    $ico  = trim($b['icone'] ?? 'fa-tools');
    if (!$nom) jsonError('Le nom est obligatoire.');
    db()->prepare('INSERT INTO categories (nom,icone) VALUES(?,?)')->execute([$nom, $ico]);
    jsonOk(['id' => (int)db()->lastInsertId()], 201);
}

// PUT update category
if ($method === 'PUT' && $action === 'update_cat') {
    requireAdmin();
    $b   = body();
    $cid = (int)($b['id'] ?? 0);
    $nom = trim($b['nom'] ?? '');
    $ico = trim($b['icone'] ?? 'fa-tools');
    if (!$nom) jsonError('Le nom est obligatoire.');
    db()->prepare('UPDATE categories SET nom=?,icone=? WHERE id=?')->execute([$nom, $ico, $cid]);
    jsonOk(['ok' => true]);
}

// DELETE category
if ($method === 'DELETE' && $action === 'delete_cat') {
    requireAdmin();
    $cid = (int)($_GET['id'] ?? 0);
    db()->prepare('DELETE FROM categories WHERE id=?')->execute([$cid]);
    jsonOk(['ok' => true]);
}

jsonError('Action inconnue.', 404);
