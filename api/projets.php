<?php
// ============================================================
// api/projets.php — CRUD Projets
// ============================================================
require_once __DIR__ . '/../includes/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// GET list — tous les projets (catalogue)
if ($method === 'GET' && $action === 'list') {
    $q       = trim($_GET['q'] ?? '');
    $cat     = (int)($_GET['cat'] ?? 0);
    $statut  = $_GET['statut'] ?? '';
    $sql = '
        SELECT p.*, u.nom AS auteur_nom, c.nom AS categorie_nom, c.icone AS cat_icone,
               (SELECT COUNT(*) FROM etapes e WHERE e.projet_id = p.id) AS total_etapes,
               (SELECT COUNT(*) FROM etapes e WHERE e.projet_id = p.id AND e.est_terminee=1) AS etapes_done
        FROM projets p
        LEFT JOIN utilisateurs u ON u.id = p.auteur_id
        LEFT JOIN categories c ON c.id = p.categorie_id
        WHERE 1=1';
    $params = [];
    if ($q) { $sql .= ' AND (p.titre LIKE ? OR p.description LIKE ?)'; $params[] = "%$q%"; $params[] = "%$q%"; }
    if ($cat > 0) { $sql .= ' AND p.categorie_id = ?'; $params[] = $cat; }
    if (in_array($statut, ['idee','en_cours','termine','pause'])) { $sql .= ' AND p.statut = ?'; $params[] = $statut; }
    $sql .= ' ORDER BY p.updated_at DESC';
    $st = db()->prepare($sql);
    $st->execute($params);
    jsonOk($st->fetchAll());
}

// GET one
if ($method === 'GET' && $action === 'get') {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonError('ID manquant.');
    $st = db()->prepare('
        SELECT p.*, u.nom AS auteur_nom, c.nom AS categorie_nom, c.icone AS cat_icone
        FROM projets p
        LEFT JOIN utilisateurs u ON u.id = p.auteur_id
        LEFT JOIN categories c ON c.id = p.categorie_id
        WHERE p.id = ?');
    $st->execute([$id]);
    $p = $st->fetch();
    if (!$p) jsonError('Projet introuvable.', 404);
    jsonOk($p);
}

// POST create
if ($method === 'POST' && $action === 'create') {
    $u = requireAuth();
    $b = body();
    $titre  = trim($b['titre'] ?? '');
    $desc   = trim($b['description'] ?? '');
    $statut = in_array($b['statut'] ?? '', ['idee','en_cours','termine','pause']) ? $b['statut'] : 'idee';
    $cat    = (int)($b['categorie_id'] ?? 0) ?: null;
    if (!$titre) jsonError('Le titre est obligatoire.');
    db()->prepare('INSERT INTO projets (titre,description,statut,auteur_id,categorie_id) VALUES(?,?,?,?,?)')
        ->execute([$titre, $desc, $statut, $u['id'], $cat]);
    jsonOk(['id' => (int)db()->lastInsertId()], 201);
}

// PUT update
if ($method === 'PUT' && $action === 'update') {
    $u  = requireAuth();
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonError('ID manquant.');
    // Vérifier auteur ou admin ou membre
    $st = db()->prepare('SELECT auteur_id FROM projets WHERE id = ?');
    $st->execute([$id]);
    $p = $st->fetch();
    if (!$p) jsonError('Projet introuvable.', 404);
    $isMembre = false;
    $stM = db()->prepare('SELECT id FROM membres_projet WHERE projet_id=? AND user_id=? AND statut="accepted"');
    $stM->execute([$id, $u['id']]);
    if ($stM->fetch()) $isMembre = true;
    if ($p['auteur_id'] != $u['id'] && $u['role'] !== 'admin' && !$isMembre) jsonError('Accès refusé.', 403);
    $b = body();
    $titre  = trim($b['titre'] ?? '');
    $desc   = trim($b['description'] ?? '');
    $statut = in_array($b['statut'] ?? '', ['idee','en_cours','termine','pause']) ? $b['statut'] : 'idee';
    $cat    = (int)($b['categorie_id'] ?? 0) ?: null;
    if (!$titre) jsonError('Le titre est obligatoire.');
    db()->prepare('UPDATE projets SET titre=?,description=?,statut=?,categorie_id=? WHERE id=?')
        ->execute([$titre, $desc, $statut, $cat, $id]);
    jsonOk(['ok' => true]);
}

// DELETE
if ($method === 'DELETE' && $action === 'delete') {
    $u  = requireAuth();
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonError('ID manquant.');
    $st = db()->prepare('SELECT auteur_id, titre FROM projets WHERE id=?');
    $st->execute([$id]);
    $p = $st->fetch();
    if (!$p) jsonError('Projet introuvable.', 404);
    if ($p['auteur_id'] != $u['id'] && $u['role'] !== 'admin') jsonError('Accès refusé.', 403);
    // Notifier l'auteur si c'est un admin qui supprime
    if ($u['role'] === 'admin' && $p['auteur_id'] != $u['id']) {
        addNotif($p['auteur_id'], 'projet_supprime', 'Votre projet a été supprimé',
            "Le projet « {$p['titre']} » a été supprimé par un administrateur.");
    }
    db()->prepare('DELETE FROM projets WHERE id=?')->execute([$id]);
    jsonOk(['ok' => true]);
}

// GET stats
if ($method === 'GET' && $action === 'stats') {
    $row = db()->query('SELECT
        (SELECT COUNT(*) FROM projets) AS total_projets,
        (SELECT COUNT(*) FROM utilisateurs) AS total_users,
        (SELECT COUNT(*) FROM etapes) AS total_etapes')->fetch();
    jsonOk($row);
}

// GET mes projets
if ($method === 'GET' && $action === 'mes_projets') {
    $u = requireAuth();
    $st = db()->prepare('
        SELECT p.*, c.nom AS categorie_nom, c.icone AS cat_icone,
               (SELECT COUNT(*) FROM etapes e WHERE e.projet_id=p.id) AS total_etapes,
               (SELECT COUNT(*) FROM etapes e WHERE e.projet_id=p.id AND e.est_terminee=1) AS etapes_done
        FROM projets p
        LEFT JOIN categories c ON c.id=p.categorie_id
        WHERE p.auteur_id=?
        ORDER BY p.updated_at DESC');
    $st->execute([$u['id']]);
    jsonOk($st->fetchAll());
}

// GET projets où je suis membre
if ($method === 'GET' && $action === 'mes_collaborations') {
    $u = requireAuth();
    $st = db()->prepare('
        SELECT p.*, u2.nom AS auteur_nom, c.nom AS categorie_nom,
               (SELECT COUNT(*) FROM etapes e WHERE e.projet_id=p.id) AS total_etapes,
               (SELECT COUNT(*) FROM etapes e WHERE e.projet_id=p.id AND e.est_terminee=1) AS etapes_done
        FROM membres_projet m
        JOIN projets p ON p.id=m.projet_id
        LEFT JOIN utilisateurs u2 ON u2.id=p.auteur_id
        LEFT JOIN categories c ON c.id=p.categorie_id
        WHERE m.user_id=? AND m.statut="accepted"
        ORDER BY p.updated_at DESC');
    $st->execute([$u['id']]);
    jsonOk($st->fetchAll());
}

jsonError('Action inconnue.', 404);
