<?php
// ============================================================
// api/materiaux.php — Matériaux d'un projet
// ============================================================
require_once __DIR__ . '/../includes/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

function canEdit(int $projetId, array $user): bool {
    if ($user['role'] === 'admin') return true;
    $st = db()->prepare('SELECT auteur_id FROM projets WHERE id=?');
    $st->execute([$projetId]);
    $p = $st->fetch();
    if ($p && $p['auteur_id'] == $user['id']) return true;
    $st2 = db()->prepare('SELECT id FROM membres_projet WHERE projet_id=? AND user_id=? AND statut="accepted"');
    $st2->execute([$projetId, $user['id']]);
    return (bool)$st2->fetch();
}

// GET list
if ($method === 'GET' && $action === 'list') {
    $pid = (int)($_GET['projet_id'] ?? 0);
    if (!$pid) jsonError('projet_id manquant.');
    $st = db()->prepare('SELECT * FROM materiaux WHERE projet_id=? ORDER BY id');
    $st->execute([$pid]);
    jsonOk($st->fetchAll());
}

// POST add
if ($method === 'POST' && $action === 'add') {
    $u  = requireAuth();
    $b  = body();
    $pid = (int)($b['projet_id'] ?? 0);
    if (!$pid) jsonError('projet_id manquant.');
    if (!canEdit($pid, $u)) jsonError('Accès refusé.', 403);
    $nom   = trim($b['nom'] ?? '');
    $qte   = (float)($b['quantite'] ?? 1);
    $unite = trim($b['unite'] ?? 'pièce');
    $prix  = (float)($b['prix'] ?? 0);
    if (!$nom) jsonError('Le nom est obligatoire.');
    db()->prepare('INSERT INTO materiaux (projet_id,nom,quantite,unite,prix) VALUES(?,?,?,?,?)')
        ->execute([$pid, $nom, $qte, $unite, $prix]);
    jsonOk(['id' => (int)db()->lastInsertId()], 201);
}

// DELETE
if ($method === 'DELETE' && $action === 'delete') {
    $u   = requireAuth();
    $mid = (int)($_GET['id'] ?? 0);
    if (!$mid) jsonError('id manquant.');
    $st = db()->prepare('SELECT projet_id FROM materiaux WHERE id=?');
    $st->execute([$mid]);
    $m = $st->fetch();
    if (!$m) jsonError('Matériau introuvable.', 404);
    if (!canEdit($m['projet_id'], $u)) jsonError('Accès refusé.', 403);
    db()->prepare('DELETE FROM materiaux WHERE id=?')->execute([$mid]);
    jsonOk(['ok' => true]);
}

jsonError('Action inconnue.', 404);
