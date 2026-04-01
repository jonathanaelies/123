<?php
// ============================================================
// api/membres.php — Membres collaborateurs + Invitations
// ============================================================
require_once __DIR__ . '/../includes/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// GET membres d'un projet
if ($method === 'GET' && $action === 'list') {
    $pid = (int)($_GET['projet_id'] ?? 0);
    if (!$pid) jsonError('projet_id manquant.');
    $st = db()->prepare('
        SELECT m.*, u.nom, u.email,
               inv.nom AS invite_par_nom
        FROM membres_projet m
        JOIN utilisateurs u ON u.id=m.user_id
        LEFT JOIN utilisateurs inv ON inv.id=m.invite_par
        WHERE m.projet_id=?
        ORDER BY m.statut DESC, m.created_at ASC');
    $st->execute([$pid]);
    jsonOk($st->fetchAll());
}

// POST demander à rejoindre
if ($method === 'POST' && $action === 'demande') {
    $u   = requireAuth();
    $b   = body();
    $pid = (int)($b['projet_id'] ?? 0);
    if (!$pid) jsonError('projet_id manquant.');
    $st = db()->prepare('SELECT auteur_id, titre FROM projets WHERE id=?');
    $st->execute([$pid]);
    $p = $st->fetch();
    if (!$p) jsonError('Projet introuvable.', 404);
    if ($p['auteur_id'] == $u['id']) jsonError('Vous êtes déjà l\'auteur.');
    // Vérifier si déjà membre ou demande en cours
    $chk = db()->prepare('SELECT id FROM membres_projet WHERE projet_id=? AND user_id=?');
    $chk->execute([$pid, $u['id']]);
    if ($chk->fetch()) jsonError('Demande déjà envoyée ou déjà membre.');
    db()->prepare('INSERT INTO membres_projet (projet_id,user_id,statut) VALUES(?,?,"pending")')
        ->execute([$pid, $u['id']]);
    addNotif($p['auteur_id'], 'admin_action', '🤝 Demande de collaboration',
        "{$u['nom']} souhaite rejoindre votre projet « {$p['titre']} ».",
        "projet:{$pid}:demande:{$u['id']}");
    jsonOk(['ok' => true]);
}

// POST inviter un utilisateur
if ($method === 'POST' && $action === 'inviter') {
    $u   = requireAuth();
    $b   = body();
    $pid = (int)($b['projet_id'] ?? 0);
    $q   = trim($b['search'] ?? '');
    if (!$pid || !$q) jsonError('Données manquantes.');
    $st = db()->prepare('SELECT auteur_id, titre FROM projets WHERE id=?');
    $st->execute([$pid]);
    $p = $st->fetch();
    if (!$p) jsonError('Projet introuvable.', 404);
    if ($p['auteur_id'] != $u['id'] && $u['role'] !== 'admin') jsonError('Accès refusé.', 403);
    // Chercher l'utilisateur
    $stU = db()->prepare('SELECT id,nom,email FROM utilisateurs WHERE email=? OR nom LIKE ? LIMIT 1');
    $stU->execute([$q, "%$q%"]);
    $invite = $stU->fetch();
    if (!$invite) jsonError('Utilisateur introuvable.');
    if ($invite['id'] == $p['auteur_id']) jsonError('Impossible d\'inviter l\'auteur.');
    $chk = db()->prepare('SELECT id FROM membres_projet WHERE projet_id=? AND user_id=?');
    $chk->execute([$pid, $invite['id']]);
    if ($chk->fetch()) jsonError("{$invite['nom']} est déjà membre ou a une demande en attente.");
    db()->prepare('INSERT INTO membres_projet (projet_id,user_id,statut,invite_par) VALUES(?,?,"pending",?)')
        ->execute([$pid, $invite['id'], $u['id']]);
    addNotif($invite['id'], 'admin_action', '📬 Invitation à un projet',
        "{$u['nom']} vous invite à rejoindre le projet « {$p['titre']} ».",
        "projet:{$pid}:invitation");
    jsonOk(['nom' => $invite['nom']]);
}

// POST accepter
if ($method === 'POST' && $action === 'accepter') {
    $u   = requireAuth();
    $b   = body();
    $pid = (int)($b['projet_id'] ?? 0);
    $mid = (int)($b['user_id'] ?? 0);
    $st  = db()->prepare('SELECT auteur_id, titre FROM projets WHERE id=?');
    $st->execute([$pid]);
    $p = $st->fetch();
    if (!$p) jsonError('Projet introuvable.', 404);

    // L'auteur accepte une demande OU l'invité accepte sa propre invitation
    $isAuteur  = ($p['auteur_id'] == $u['id'] || $u['role'] === 'admin');
    $isSelf    = ($mid == $u['id']); // L'invité accepte pour lui-même

    if (!$isAuteur && !$isSelf) jsonError('Accès refusé.', 403);

    db()->prepare('UPDATE membres_projet SET statut="accepted" WHERE projet_id=? AND user_id=?')
        ->execute([$pid, $mid]);

    // Notifier l'utilisateur accepté (seulement si c'est l'auteur qui accepte)
    if ($isAuteur && !$isSelf) {
        addNotif($mid, 'admin_action', '✅ Demande acceptée !',
            "Vous avez été accepté comme collaborateur sur « {$p['titre']} ».",
            "projet:{$pid}");
    }
    jsonOk(['ok' => true]);
}

// DELETE retirer/refuser
if ($method === 'DELETE' && $action === 'retirer') {
    $u   = requireAuth();
    $pid = (int)($_GET['projet_id'] ?? 0);
    $mid = (int)($_GET['user_id'] ?? 0);
    $st  = db()->prepare('SELECT auteur_id, titre FROM projets WHERE id=?');
    $st->execute([$pid]);
    $p = $st->fetch();
    if (!$p || $p['auteur_id'] != $u['id']) jsonError('Accès refusé.', 403);
    db()->prepare('DELETE FROM membres_projet WHERE projet_id=? AND user_id=?')->execute([$pid, $mid]);
    addNotif($mid, 'projet_modifie', 'Retrait du projet',
        "Vous avez été retiré du projet « {$p['titre']} ».");
    jsonOk(['ok' => true]);
}

// DELETE quitter
if ($method === 'DELETE' && $action === 'quitter') {
    $u   = requireAuth();
    $pid = (int)($_GET['projet_id'] ?? 0);
    db()->prepare('DELETE FROM membres_projet WHERE projet_id=? AND user_id=?')->execute([$pid, $u['id']]);
    jsonOk(['ok' => true]);
}

jsonError('Action inconnue.', 404);
