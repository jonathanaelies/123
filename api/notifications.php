<?php
// ============================================================
// api/notifications.php — Notifications
// ============================================================
require_once __DIR__ . '/../includes/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// GET list
if ($method === 'GET' && $action === 'list') {
    $u  = requireAuth();
    $st = db()->prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50');
    $st->execute([$u['id']]);
    jsonOk($st->fetchAll());
}

// GET count unread
if ($method === 'GET' && $action === 'unread') {
    $u  = requireAuth();
    $st = db()->prepare('SELECT COUNT(*) FROM notifications WHERE user_id=? AND est_lue=0');
    $st->execute([$u['id']]);
    jsonOk(['count' => (int)$st->fetchColumn()]);
}

// POST mark_all_read
if ($method === 'POST' && $action === 'mark_read') {
    $u = requireAuth();
    db()->prepare('UPDATE notifications SET est_lue=1 WHERE user_id=?')->execute([$u['id']]);
    jsonOk(['ok' => true]);
}

// DELETE one
if ($method === 'DELETE' && $action === 'delete') {
    $u   = requireAuth();
    $nid = (int)($_GET['id'] ?? 0);
    db()->prepare('DELETE FROM notifications WHERE id=? AND user_id=?')->execute([$nid, $u['id']]);
    jsonOk(['ok' => true]);
}

// DELETE all
if ($method === 'DELETE' && $action === 'delete_all') {
    $u = requireAuth();
    db()->prepare('DELETE FROM notifications WHERE user_id=?')->execute([$u['id']]);
    jsonOk(['ok' => true]);
}

jsonError('Action inconnue.', 404);
