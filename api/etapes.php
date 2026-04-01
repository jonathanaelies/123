<?php
// ============================================================
// api/etapes.php — Étapes d'un projet
// ============================================================
require_once __DIR__ . '/../includes/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';
$pid    = (int)($_GET['projet_id'] ?? 0);

function canEditProjet(int $projetId, array $user): bool {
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
    if (!$pid) jsonError('projet_id manquant.');
    $st = db()->prepare('SELECT * FROM etapes WHERE projet_id=? ORDER BY ordre, id');
    $st->execute([$pid]);
    jsonOk($st->fetchAll());
}

// POST add
if ($method === 'POST' && $action === 'add') {
    $u = requireAuth();
    $b = body();
    $pid = (int)($b['projet_id'] ?? 0);
    if (!$pid) jsonError('projet_id manquant.');
    if (!canEditProjet($pid, $u)) jsonError('Accès refusé.', 403);
    $titre = trim($b['titre'] ?? '');
    $desc  = trim($b['description'] ?? '');
    if (!$titre) jsonError('Le titre est obligatoire.');
    $max = db()->prepare('SELECT COALESCE(MAX(ordre),0)+1 FROM etapes WHERE projet_id=?');
    $max->execute([$pid]);
    $ordre = (int)$max->fetchColumn();
    db()->prepare('INSERT INTO etapes (projet_id,titre,description,ordre) VALUES(?,?,?,?)')
        ->execute([$pid, $titre, $desc, $ordre]);
    jsonOk(['id' => (int)db()->lastInsertId()], 201);
}

// POST toggle
if ($method === 'POST' && $action === 'toggle') {
    $u = requireAuth();
    $b = body();
    $eid = (int)($b['etape_id'] ?? 0);
    if (!$eid) jsonError('etape_id manquant.');
    $st = db()->prepare('SELECT e.*, p.auteur_id, p.titre AS projet_titre FROM etapes e JOIN projets p ON p.id=e.projet_id WHERE e.id=?');
    $st->execute([$eid]);
    $e = $st->fetch();
    if (!$e) jsonError('Étape introuvable.', 404);
    if (!canEditProjet($e['projet_id'], $u)) jsonError('Accès refusé.', 403);
    $new = $e['est_terminee'] ? 0 : 1;
    db()->prepare('UPDATE etapes SET est_terminee=? WHERE id=?')->execute([$new, $eid]);
    // Notifier l'auteur si c'est quelqu'un d'autre
    if ($new === 1 && $e['auteur_id'] != $u['id']) {
        addNotif($e['auteur_id'], 'etape', 'Étape complétée',
            "L'étape « {$e['titre']} » a été cochée sur « {$e['projet_titre']} ».",
            "projet:{$e['projet_id']}");
    }
    jsonOk(['est_terminee' => $new]);
}

// DELETE
if ($method === 'DELETE' && $action === 'delete') {
    $u   = requireAuth();
    $eid = (int)($_GET['id'] ?? 0);
    if (!$eid) jsonError('id manquant.');
    $st = db()->prepare('SELECT projet_id FROM etapes WHERE id=?');
    $st->execute([$eid]);
    $e = $st->fetch();
    if (!$e) jsonError('Étape introuvable.', 404);
    if (!canEditProjet($e['projet_id'], $u)) jsonError('Accès refusé.', 403);
    db()->prepare('DELETE FROM etapes WHERE id=?')->execute([$eid]);
    jsonOk(['ok' => true]);
}

jsonError('Action inconnue.', 404);
