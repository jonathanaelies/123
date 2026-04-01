<?php
// ============================================================
// api/commentaires.php — Commentaires
// ============================================================
require_once __DIR__ . '/../includes/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// GET list
if ($method === 'GET' && $action === 'list') {
    $pid = (int)($_GET['projet_id'] ?? 0);
    if (!$pid) jsonError('projet_id manquant.');
    $st = db()->prepare('
        SELECT c.*, u.nom AS auteur_nom
        FROM commentaires c
        JOIN utilisateurs u ON u.id = c.user_id
        WHERE c.projet_id=?
        ORDER BY c.created_at ASC');
    $st->execute([$pid]);
    jsonOk($st->fetchAll());
}

// POST add
if ($method === 'POST' && $action === 'add') {
    $u = requireAuth();
    $b = body();
    $pid     = (int)($b['projet_id'] ?? 0);
    $contenu = trim($b['contenu'] ?? '');
    if (!$pid)    jsonError('projet_id manquant.');
    if (!$contenu) jsonError('Le commentaire ne peut pas être vide.');
    if (strlen($contenu) > 2000) jsonError('Commentaire trop long (max 2000 caractères).');
    db()->prepare('INSERT INTO commentaires (projet_id,user_id,contenu) VALUES(?,?,?)')
        ->execute([$pid, $u['id'], $contenu]);
    $cid = (int)db()->lastInsertId();
    // Notifier l'auteur du projet
    $st = db()->prepare('SELECT auteur_id, titre FROM projets WHERE id=?');
    $st->execute([$pid]);
    $p = $st->fetch();
    if ($p && $p['auteur_id'] != $u['id']) {
        addNotif($p['auteur_id'], 'commentaire',
            'Nouveau commentaire sur votre projet',
            "{$u['nom']} a commenté « {$p['titre']} ».",
            "projet:{$pid}");
    }
    jsonOk(['id' => $cid, 'auteur_nom' => $u['nom'], 'created_at' => date('Y-m-d H:i:s'), 'contenu' => $contenu], 201);
}

// DELETE
if ($method === 'DELETE' && $action === 'delete') {
    $u   = requireAuth();
    $cid = (int)($_GET['id'] ?? 0);
    if (!$cid) jsonError('id manquant.');
    $st = db()->prepare('SELECT user_id FROM commentaires WHERE id=?');
    $st->execute([$cid]);
    $c = $st->fetch();
    if (!$c) jsonError('Commentaire introuvable.', 404);
    if ($c['user_id'] != $u['id'] && $u['role'] !== 'admin') jsonError('Accès refusé.', 403);
    db()->prepare('DELETE FROM commentaires WHERE id=?')->execute([$cid]);
    jsonOk(['ok' => true]);
}

jsonError('Action inconnue.', 404);
