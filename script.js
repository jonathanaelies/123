// ============================================================
// script.js — DIY Tracker SPA — ESTIA 2026
// ============================================================

const API = window.location.hostname === 'info'
  ? 'http://info/projet_info/api'
  : 'https://devweb.estia.fr/tai/tai_jonathan_elies_v2/project/api';

// ============================================================
// ÉTAT GLOBAL
// ============================================================
const S = {
  user:           null,
  projets:        [],
  categories:     [],
  currentProjetId: null,
};

// ============================================================
// HELPERS
// ============================================================
const $ = id => document.getElementById(id);

async function api(endpoint, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' };
  if (body) opts.body = JSON.stringify(body);
  const r    = await fetch(`${API}/${endpoint}`, opts);
  const json = await r.json();
  if (!json.success) throw new Error(json.error || 'Erreur inconnue');
  return json.data;
}

function toast(msg, type = 'info') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${icons[type] || ''}</span> ${msg}`;
  $('toasts').appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0'; t.style.transform = 'translateX(20px)';
    t.style.transition = 'all .3s';
    setTimeout(() => t.remove(), 300);
  }, 3500);
}

function badge(statut) {
  const map = {
    idee:     ['badge-idea',     '💡 Idée'],
    en_cours: ['badge-progress', '🔨 En cours'],
    termine:  ['badge-done',     '✅ Terminé'],
    pause:    ['badge-pause',    '⏸ En pause'],
  };
  const [cls, label] = map[statut] || ['', statut];
  return `<span class="badge ${cls}">${label}</span>`;
}

function progBar(done, total) {
  if (!total) return '';
  const pct = Math.round((done / total) * 100);
  return `
    <div class="prog-wrap">
      <div class="prog-label"><span>Avancement</span><span>${done}/${total} · ${pct}%</span></div>
      <div class="prog-bar"><div class="prog-fill ${pct >= 100 ? 'done' : ''}" style="width:${pct}%"></div></div>
    </div>`;
}

function fmtDate(d) {
  return new Date(d).toLocaleDateString('fr-FR');
}

function fmtDateTime(d) {
  return new Date(d).toLocaleString('fr-FR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' });
}

function eur(n) {
  return parseFloat(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

function initials(nom) {
  return (nom || '?').charAt(0).toUpperCase();
}

// ============================================================
// NAVIGATION
// ============================================================
const pageTitles = {
  catalogue: 'Catalogue', dashboard: 'Mon espace',
  notifications: 'Notifications', auth: 'Connexion',
  admin: 'Administration', detail: '',
};

function navigate(page, opts = {}) {
  const restricted = ['dashboard', 'notifications'];
  if (restricted.includes(page) && !S.user) {
    toast('Connectez-vous pour accéder à cette page.', 'error');
    page = 'auth';
  }
  if (page === 'admin' && S.user?.role !== 'admin') {
    toast('Accès réservé aux administrateurs.', 'error');
    return;
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const el  = $('page-' + page);
  const nav = $('nav-' + page);
  if (el)  el.classList.add('active');
  if (nav) nav.classList.add('active');

  $('topbarTitle').textContent = pageTitles[page] || '';
  $('topbarActions').innerHTML = '';

  if (page === 'catalogue')     renderCatalogue();
  if (page === 'dashboard')     renderDashboard();
  if (page === 'notifications') renderNotifications();
  if (page === 'admin')         renderAdmin();
  if (page === 'detail' && opts.id) {
    S.currentProjetId = opts.id;
    renderDetail(opts.id);
  }
}

// ============================================================
// AUTH
// ============================================================
function switchAuthTab(tab) {
  $('tabLogin').classList.toggle('active', tab === 'login');
  $('tabSignup').classList.toggle('active', tab === 'signup');
  $('formLogin').style.display  = tab === 'login'  ? '' : 'none';
  $('formSignup').style.display = tab === 'signup' ? '' : 'none';
}

async function quickLogin(email, password) {
  $('loginEmail').value = email;
  $('loginPwd').value   = password;
  await doLogin();
}

async function doLogin() {
  const email = $('loginEmail').value.trim();
  const pwd   = $('loginPwd').value;
  if (!email || !pwd) { toast('Remplissez tous les champs.', 'error'); return; }
  try {
    S.user = await api('auth.php?action=login', 'POST', { email, password: pwd });
    onLogin();
    toast(`Bienvenue, ${S.user.nom} !`, 'success');
    navigate('dashboard');
  } catch (e) { toast(e.message, 'error'); }
}

async function doSignup() {
  const nom   = $('suNom').value.trim();
  const email = $('suEmail').value.trim();
  const pwd   = $('suPwd').value;
  if (!nom || !email || !pwd) { toast('Remplissez tous les champs.', 'error'); return; }
  try {
    S.user = await api('auth.php?action=signup', 'POST', { nom, email, password: pwd });
    onLogin();
    toast('Compte créé avec succès !', 'success');
    navigate('dashboard');
  } catch (e) { toast(e.message, 'error'); }
}

async function doLogout() {
  try { await api('auth.php?action=logout', 'POST'); } catch (_) {}
  S.user = null;
  onLogout();
  toast('Déconnecté.', 'info');
  navigate('catalogue');
}

function onLogin() {
  $('nav-auth-section').style.display = 'none';
  $('sidebarUser').style.display      = 'flex';
  $('sidebarAvatar').textContent       = initials(S.user.nom);
  $('sidebarName').textContent         = S.user.nom;
  $('sidebarRole').textContent         = S.user.role;
  if (S.user.role === 'admin') {
    $('nav-admin-section').style.display = '';
  }
  refreshNotifCount();
}

function onLogout() {
  $('nav-auth-section').style.display  = '';
  $('sidebarUser').style.display       = 'none';
  $('nav-admin-section').style.display = 'none';
  $('notifCount').style.display        = 'none';
}

// ============================================================
// CATALOGUE
// ============================================================
async function renderCatalogue() {
  // Stats
  try {
    const stats = await api('projets.php?action=stats');
    $('statProjets').textContent = stats.total_projets;
    $('statUsers').textContent   = stats.total_users;
    $('statEtapes').textContent  = stats.total_etapes;
  } catch (_) {}

  // Categories
  try {
    S.categories = await api('admin.php?action=categories');
    const sel = $('filterCat');
    sel.innerHTML = '<option value="">Toutes les catégories</option>';
    S.categories.forEach(c => {
      sel.innerHTML += `<option value="${c.id}">${c.nom}</option>`;
    });
  } catch (_) {}

  // Projets
  await loadProjets();

  // Topbar action
  if (S.user) {
    $('topbarActions').innerHTML = `
      <button class="btn btn-primary btn-sm" onclick="openModalNewProjet()">
        <i class="fa-solid fa-plus"></i> Nouveau projet
      </button>`;
  }
}

async function loadProjets() {
  const q      = $('searchInput')?.value || '';
  const statut = $('filterStatut')?.value || '';
  const cat    = $('filterCat')?.value || '';
  let url = `projets.php?action=list`;
  if (q)      url += `&q=${encodeURIComponent(q)}`;
  if (statut) url += `&statut=${statut}`;
  if (cat)    url += `&cat=${cat}`;
  try {
    S.projets = await api(url);
    renderProjetsGrid(S.projets, $('catalogueGrid'));
  } catch (e) { toast(e.message, 'error'); }
}

function filterCatalogue() { loadProjets(); }

function renderProjetsGrid(projets, container) {
  if (!projets.length) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon"><i class="fa-solid fa-box-open"></i></div>
        <h3>Aucun projet trouvé</h3>
        <p>Essayez d'autres mots-clés ou créez un nouveau projet.</p>
      </div>`;
    return;
  }
  container.innerHTML = projets.map(p => `
    <div class="card" onclick="navigate('detail',{id:${p.id}})">
      <div class="card-thumb">
        <i class="fa-solid ${p.cat_icone || 'fa-tools'}"></i>
      </div>
      <div class="card-body">
        <div class="card-badges">
          ${badge(p.statut)}
          ${p.categorie_nom ? `<span class="badge badge-cat">${p.categorie_nom}</span>` : ''}
        </div>
        <div class="card-title">${esc(p.titre)}</div>
        <div class="card-desc">${esc(p.description || '')}</div>
        ${progBar(p.etapes_done, p.total_etapes)}
      </div>
      <div class="card-footer">
        <span class="card-meta"><i class="fa-solid fa-user"></i> ${esc(p.auteur_nom)}</span>
        <span class="card-meta">${fmtDate(p.created_at)}</span>
      </div>
    </div>`).join('');
}

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ============================================================
// DÉTAIL PROJET
// ============================================================
async function renderDetail(id) {
  $('detailContent').innerHTML = `<div class="empty-state"><div class="empty-icon"><i class="fa-solid fa-spinner fa-spin"></i></div><p>Chargement…</p></div>`;

  try {
    const [projet, etapes, mats, coms, membres] = await Promise.all([
      api(`projets.php?action=get&id=${id}`),
      api(`etapes.php?action=list&projet_id=${id}`),
      api(`materiaux.php?action=list&projet_id=${id}`),
      api(`commentaires.php?action=list&projet_id=${id}`),
      api(`membres.php?action=list&projet_id=${id}`),
    ]);

    $('topbarTitle').textContent = projet.titre;

    const isOwner  = S.user && parseInt(S.user.id) === parseInt(projet.auteur_id);
    const isAdmin  = S.user?.role === 'admin';
    const isMembre = S.user && membres.some(m => parseInt(m.user_id) === parseInt(S.user.id) && m.statut === 'accepted');
    const canEdit  = isOwner || isAdmin || isMembre;
    const isPending = S.user && membres.some(m => parseInt(m.user_id) === parseInt(S.user.id) && m.statut === 'pending');

    // Topbar actions
    if (canEdit) {
      $('topbarActions').innerHTML = `
        <button class="btn btn-secondary btn-sm" onclick="openModalEditProjet(${id})">
          <i class="fa-solid fa-pen"></i> Modifier
        </button>`;
    }
    if (isOwner || isAdmin) {
      $('topbarActions').innerHTML += `
        <button class="btn btn-danger btn-sm" onclick="deleteProjet(${id})">
          <i class="fa-solid fa-trash"></i>
        </button>`;
    }

    // Coût total
    const coutTotal = mats.reduce((s, m) => s + (m.quantite * m.prix), 0);

    // Membres HTML
    const membresHTML = () => {
      let html = `
        <div class="membre-item author">
          <div class="membre-avatar">${initials(projet.auteur_nom)}</div>
          <div style="flex:1">
            <div class="membre-nom">${esc(projet.auteur_nom)}</div>
            <div class="membre-email">Auteur du projet</div>
          </div>
          <span class="badge" style="background:rgba(217,79,30,.12);color:var(--ember);">
            <i class="fa-solid fa-crown"></i> Auteur
          </span>
        </div>`;
      membres.forEach(m => {
        const actions = isOwner ? `
          ${m.statut === 'pending' ? `<button class="btn btn-primary btn-sm" onclick="accepterMembre(${id},${m.user_id})"><i class="fa-solid fa-check"></i></button>` : ''}
          <button class="btn btn-danger btn-sm" onclick="retirerMembre(${id},${m.user_id})"><i class="fa-solid fa-xmark"></i></button>` : '';
        html += `
          <div class="membre-item ${m.statut === 'pending' ? 'pending' : ''}">
            <div class="membre-avatar" style="opacity:${m.statut === 'pending' ? '.5' : '1'}">${initials(m.nom)}</div>
            <div style="flex:1">
              <div class="membre-nom">${esc(m.nom)}</div>
              <div class="membre-email">${esc(m.email)}</div>
            </div>
            ${m.statut === 'pending'
              ? `<span class="badge" style="background:rgba(251,191,36,.2);color:#92400e;">⏳ En attente</span>`
              : `<span class="badge badge-collab"><i class="fa-solid fa-users"></i> Membre</span>`}
            <div class="membre-actions">${actions}</div>
          </div>`;
      });
      return html;
    };

    // Étapes HTML
    const etapesHTML = etapes.map((e, i) => `
      <div class="step-item ${e.est_terminee ? 'done' : ''}" id="step-${e.id}">
        ${canEdit
          ? `<div class="step-check ${e.est_terminee ? 'checked' : ''}" onclick="toggleEtape(${e.id})">
               ${e.est_terminee ? '<i class="fa-solid fa-check"></i>' : ''}</div>`
          : `<div class="step-check ${e.est_terminee ? 'checked' : ''}">${e.est_terminee ? '<i class="fa-solid fa-check"></i>' : ''}</div>`}
        <div style="flex:1">
          <div class="step-title ${e.est_terminee ? 'done' : ''}">
            <span style="font-family:var(--font-mono);font-size:.7rem;color:var(--ink-soft);margin-right:.4rem;">${i+1}.</span>
            ${esc(e.titre)}
          </div>
          ${e.description ? `<div class="step-desc">${esc(e.description)}</div>` : ''}
        </div>
        ${canEdit ? `<button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="deleteEtape(${e.id})"><i class="fa-solid fa-trash"></i></button>` : ''}
      </div>`).join('') || '<p style="color:var(--ink-soft);font-size:.875rem;">Aucune étape définie.</p>';

    // Matériaux HTML
    const matsHTML = mats.map(m => `
      <div class="mat-item">
        <div>
          <div class="mat-name">${esc(m.nom)}</div>
          <div class="mat-qty">${m.quantite} ${esc(m.unite)} × ${eur(m.prix)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:.5rem">
          <span class="mat-price">${eur(m.quantite * m.prix)}</span>
          ${canEdit ? `<button class="btn btn-ghost btn-sm" style="color:var(--danger);padding:.2rem .4rem" onclick="deleteMat(${m.id})"><i class="fa-solid fa-xmark"></i></button>` : ''}
        </div>
      </div>`).join('') || '<p style="color:var(--ink-soft);font-size:.875rem;padding:.5rem">Aucun matériau.</p>';

    // Commentaires HTML
    const comsHTML = coms.map(c => `
      <div class="comment-item">
        <div class="comment-avatar">${initials(c.auteur_nom)}</div>
        <div class="comment-bubble">
          <span class="comment-author">${esc(c.auteur_nom)}</span>
          <span class="comment-time">${fmtDateTime(c.created_at)}</span>
          <div class="comment-text">${esc(c.contenu)}</div>
        </div>
        ${(S.user && (S.user.id == c.user_id || S.user.role === 'admin'))
          ? `<button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="deleteCom(${c.id})"><i class="fa-solid fa-xmark"></i></button>` : ''}
      </div>`).join('') || '<p style="color:var(--ink-soft);font-size:.875rem;">Aucun commentaire.</p>';

    // Bouton rejoindre/quitter
    let joinBtn = '';
    if (S.user && !isOwner && !isAdmin) {
      if (isMembre) {
        joinBtn = `<button class="btn btn-danger btn-sm" onclick="quitterProjet(${id})"><i class="fa-solid fa-right-from-bracket"></i> Quitter</button>`;
      } else if (isPending) {
        joinBtn = `<button class="btn btn-secondary btn-sm" disabled><i class="fa-solid fa-clock"></i> En attente…</button>`;
      } else {
        joinBtn = `<button class="btn btn-outline btn-sm" onclick="demandeRejoindre(${id})"><i class="fa-solid fa-hand-pointer"></i> Demander à rejoindre</button>`;
      }
    }

    $('detailContent').innerHTML = `
      <div class="detail-hero">
        <div style="display:flex;gap:.5rem;margin-bottom:.5rem;flex-wrap:wrap;">
          ${badge(projet.statut)}
          ${projet.categorie_nom ? `<span class="badge badge-cat">${esc(projet.categorie_nom)}</span>` : ''}
        </div>
        <h1>${esc(projet.titre)}</h1>
        ${projet.description ? `<p style="color:rgba(255,255,255,.65);font-size:.875rem;margin-bottom:.75rem;line-height:1.5">${esc(projet.description)}</p>` : ''}
        <div class="meta">
          <span><i class="fa-solid fa-user"></i> ${esc(projet.auteur_nom)}</span>
          <span><i class="fa-solid fa-calendar"></i> ${fmtDate(projet.created_at)}</span>
        </div>
        ${progBar(etapes.filter(e=>e.est_terminee).length, etapes.length)}
      </div>

      <div class="detail-layout">
        <!-- Colonne gauche -->
        <div>
          <!-- Étapes -->
          <div class="section-card">
            <div class="section-header">
              <div>
                <div class="section-label">Progression</div>
                <div class="section-title">Étapes</div>
              </div>
              ${canEdit ? `<button class="btn btn-outline btn-sm" onclick="openModalAddEtape(${id})"><i class="fa-solid fa-plus"></i> Ajouter</button>` : ''}
            </div>
            ${etapesHTML}
          </div>

          <!-- Membres -->
          <div class="section-card">
            <div class="section-header">
              <div>
                <div class="section-label">Collaboration</div>
                <div class="section-title">Membres</div>
              </div>
              <div style="display:flex;gap:.4rem;">
                ${joinBtn}
                ${(isOwner || isAdmin) ? `<button class="btn btn-primary btn-sm" onclick="openModalInviter(${id})"><i class="fa-solid fa-user-plus"></i> Inviter</button>` : ''}
              </div>
            </div>
            ${membresHTML()}
          </div>

          <!-- Commentaires -->
          <div class="section-card">
            <div class="section-header">
              <div>
                <div class="section-label">Discussion</div>
                <div class="section-title">Commentaires (${coms.length})</div>
              </div>
            </div>
            <div id="comsContainer">${comsHTML}</div>
            ${S.user ? `
              <div style="margin-top:1rem;display:flex;gap:.6rem;">
                <textarea id="newComInput" class="form-control" rows="2" placeholder="Votre commentaire…" style="resize:none;flex:1"></textarea>
                <button class="btn btn-primary btn-sm" onclick="addComment(${id})" style="align-self:flex-end">
                  <i class="fa-solid fa-paper-plane"></i>
                </button>
              </div>` : `<div class="alert alert-info" style="margin-top:.75rem"><i class="fa-solid fa-info-circle"></i> <a href="#" onclick="navigate('auth')" style="color:var(--info);font-weight:700">Connectez-vous</a> pour commenter.</div>`}
          </div>
        </div>

        <!-- Colonne droite : matériaux -->
        <div>
          <div class="section-card" style="position:sticky;top:1rem">
            <div class="section-header">
              <div>
                <div class="section-label">Budget</div>
                <div class="section-title">Matériaux</div>
              </div>
              ${canEdit ? `<button class="btn btn-outline btn-sm" onclick="openModalAddMat(${id})"><i class="fa-solid fa-plus"></i></button>` : ''}
            </div>
            ${matsHTML}
            <div class="total-bar">
              <span class="total-lbl"><i class="fa-solid fa-calculator"></i> Total</span>
              <span class="total-val">${eur(coutTotal)}</span>
            </div>
          </div>
        </div>
      </div>`;

  } catch (e) { toast(e.message, 'error'); }
}

// ============================================================
// ÉTAPES
// ============================================================
async function toggleEtape(eid) {
  try {
    await api('etapes.php?action=toggle', 'POST', { etape_id: eid });
    renderDetail(S.currentProjetId);
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteEtape(eid) {
  if (!confirm('Supprimer cette étape ?')) return;
  try {
    await api(`etapes.php?action=delete&id=${eid}`, 'DELETE');
    toast('Étape supprimée.', 'success');
    renderDetail(S.currentProjetId);
  } catch (e) { toast(e.message, 'error'); }
}

function openModalAddEtape(pid) {
  openModal('Nouvelle étape', `
    <div class="form-group">
      <label class="form-label">Titre *</label>
      <input type="text" id="etapeTitre" class="form-control" placeholder="Ex : Poncer les surfaces">
    </div>
    <div class="form-group">
      <label class="form-label">Description</label>
      <textarea id="etapeDesc" class="form-control" rows="2" placeholder="Détails…"></textarea>
    </div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Annuler</button>
     <button class="btn btn-primary" onclick="submitAddEtape(${pid})"><i class="fa-solid fa-floppy-disk"></i> Ajouter</button>`
  );
}

async function submitAddEtape(pid) {
  const titre = $('etapeTitre').value.trim();
  const desc  = $('etapeDesc').value.trim();
  if (!titre) { toast('Titre obligatoire.', 'error'); return; }
  try {
    await api('etapes.php?action=add', 'POST', { projet_id: pid, titre, description: desc });
    toast('Étape ajoutée !', 'success');
    closeModal();
    renderDetail(pid);
  } catch (e) { toast(e.message, 'error'); }
}

// ============================================================
// MATÉRIAUX
// ============================================================
async function deleteMat(mid) {
  if (!confirm('Supprimer ce matériau ?')) return;
  try {
    await api(`materiaux.php?action=delete&id=${mid}`, 'DELETE');
    toast('Matériau supprimé.', 'success');
    renderDetail(S.currentProjetId);
  } catch (e) { toast(e.message, 'error'); }
}

function openModalAddMat(pid) {
  openModal('Ajouter un matériau', `
    <div class="form-group">
      <label class="form-label">Nom *</label>
      <input type="text" id="matNom" class="form-control" placeholder="Ex : Vis 4×40mm">
    </div>
    <div class="form-grid-2">
      <div class="form-group">
        <label class="form-label">Quantité</label>
        <input type="number" id="matQte" class="form-control" value="1" min="0.01" step="0.01">
      </div>
      <div class="form-group">
        <label class="form-label">Unité</label>
        <select id="matUnite" class="form-control">
          <option>pièce</option><option>m</option><option>m²</option>
          <option>kg</option><option>g</option><option>L</option>
          <option>pot</option><option>sachet</option><option>rouleau</option>
        </select>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Prix unitaire (€)</label>
      <input type="number" id="matPrix" class="form-control" value="0.00" min="0" step="0.01">
    </div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Annuler</button>
     <button class="btn btn-primary" onclick="submitAddMat(${pid})"><i class="fa-solid fa-floppy-disk"></i> Ajouter</button>`
  );
}

async function submitAddMat(pid) {
  const nom     = $('matNom').value.trim();
  const quantite = parseFloat($('matQte').value) || 1;
  const unite   = $('matUnite').value;
  const prix    = parseFloat($('matPrix').value) || 0;
  if (!nom) { toast('Nom obligatoire.', 'error'); return; }
  try {
    await api('materiaux.php?action=add', 'POST', { projet_id: pid, nom, quantite, unite, prix });
    toast('Matériau ajouté !', 'success');
    closeModal();
    renderDetail(pid);
  } catch (e) { toast(e.message, 'error'); }
}

// ============================================================
// COMMENTAIRES
// ============================================================
async function addComment(pid) {
  const contenu = $('newComInput').value.trim();
  if (!contenu) return;
  try {
    await api('commentaires.php?action=add', 'POST', { projet_id: pid, contenu });
    toast('Commentaire publié !', 'success');
    renderDetail(pid);
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteCom(cid) {
  if (!confirm('Supprimer ce commentaire ?')) return;
  try {
    await api(`commentaires.php?action=delete&id=${cid}`, 'DELETE');
    toast('Commentaire supprimé.', 'success');
    renderDetail(S.currentProjetId);
  } catch (e) { toast(e.message, 'error'); }
}

// ============================================================
// PROJETS — CRUD
// ============================================================
function openModalNewProjet() {
  openModal('Nouveau projet', projetFormHTML(),
    `<button class="btn btn-secondary" onclick="closeModal()">Annuler</button>
     <button class="btn btn-primary" onclick="submitNewProjet()"><i class="fa-solid fa-floppy-disk"></i> Créer</button>`
  );
}

function openModalEditProjet(id) {
  const p = S.projets.find(x => x.id == id) || {};
  openModal('Modifier le projet', projetFormHTML(p),
    `<button class="btn btn-secondary" onclick="closeModal()">Annuler</button>
     <button class="btn btn-primary" onclick="submitEditProjet(${id})"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`
  );
}

function projetFormHTML(p = {}) {
  const cats = S.categories.map(c =>
    `<option value="${c.id}" ${p.categorie_id == c.id ? 'selected' : ''}>${c.nom}</option>`
  ).join('');
  return `
    <div class="form-group">
      <label class="form-label">Titre *</label>
      <input type="text" id="pTitre" class="form-control" value="${esc(p.titre || '')}" placeholder="Ex : Table basse en palettes">
    </div>
    <div class="form-group">
      <label class="form-label">Description</label>
      <textarea id="pDesc" class="form-control" rows="3">${esc(p.description || '')}</textarea>
    </div>
    <div class="form-grid-2">
      <div class="form-group">
        <label class="form-label">Statut</label>
        <select id="pStatut" class="form-control">
          <option value="idee" ${p.statut==='idee'?'selected':''}>💡 Idée</option>
          <option value="en_cours" ${p.statut==='en_cours'?'selected':''}>🔨 En cours</option>
          <option value="termine" ${p.statut==='termine'?'selected':''}>✅ Terminé</option>
          <option value="pause" ${p.statut==='pause'?'selected':''}>⏸ En pause</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Catégorie</label>
        <select id="pCat" class="form-control">
          <option value="">— Sans catégorie —</option>
          ${cats}
        </select>
      </div>
    </div>`;
}

async function submitNewProjet() {
  const data = {
    titre:       $('pTitre').value.trim(),
    description: $('pDesc').value.trim(),
    statut:      $('pStatut').value,
    categorie_id: $('pCat').value || null,
  };
  if (!data.titre) { toast('Titre obligatoire.', 'error'); return; }
  try {
    const res = await api('projets.php?action=create', 'POST', data);
    toast('Projet créé !', 'success');
    closeModal();
    navigate('detail', { id: res.id });
  } catch (e) { toast(e.message, 'error'); }
}

async function submitEditProjet(id) {
  const data = {
    titre:       $('pTitre').value.trim(),
    description: $('pDesc').value.trim(),
    statut:      $('pStatut').value,
    categorie_id: $('pCat').value || null,
  };
  if (!data.titre) { toast('Titre obligatoire.', 'error'); return; }
  try {
    await api(`projets.php?action=update&id=${id}`, 'PUT', data);
    toast('Projet mis à jour !', 'success');
    closeModal();
    renderDetail(id);
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteProjet(id) {
  if (!confirm('Supprimer ce projet ? Cette action est irréversible.')) return;
  try {
    await api(`projets.php?action=delete&id=${id}`, 'DELETE');
    toast('Projet supprimé.', 'success');
    navigate('catalogue');
  } catch (e) { toast(e.message, 'error'); }
}

// ============================================================
// MEMBRES
// ============================================================
async function demandeRejoindre(pid) {
  try {
    await api('membres.php?action=demande', 'POST', { projet_id: pid });
    toast('Demande envoyée à l\'auteur !', 'success');
    renderDetail(pid);
  } catch (e) { toast(e.message, 'error'); }
}

async function accepterMembre(pid, uid) {
  try {
    await api('membres.php?action=accepter', 'POST', { projet_id: pid, user_id: uid });
    toast('Membre accepté !', 'success');
    renderDetail(pid);
  } catch (e) { toast(e.message, 'error'); }
}

async function retirerMembre(pid, uid) {
  if (!confirm('Retirer ce membre ?')) return;
  try {
    await api(`membres.php?action=retirer&projet_id=${pid}&user_id=${uid}`, 'DELETE');
    toast('Membre retiré.', 'success');
    renderDetail(pid);
  } catch (e) { toast(e.message, 'error'); }
}

async function quitterProjet(pid) {
  if (!confirm('Quitter ce projet ?')) return;
  try {
    await api(`membres.php?action=quitter&projet_id=${pid}`, 'DELETE');
    toast('Vous avez quitté le projet.', 'info');
    navigate('catalogue');
  } catch (e) { toast(e.message, 'error'); }
}

function openModalInviter(pid) {
  openModal('Inviter un collaborateur', `
    <div class="alert alert-info">
      <i class="fa-solid fa-circle-info"></i>
      L'utilisateur pourra modifier, ajouter des étapes, matériaux et commenter.
    </div>
    <div class="form-group">
      <label class="form-label">Nom ou e-mail *</label>
      <input type="text" id="inviteSearch" class="form-control" placeholder="Ex : alice ou alice@estia.fr">
      <div class="form-hint">L'utilisateur recevra une notification.</div>
    </div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Annuler</button>
     <button class="btn btn-primary" onclick="submitInviter(${pid})"><i class="fa-solid fa-paper-plane"></i> Inviter</button>`
  );
}

async function submitInviter(pid) {
  const search = $('inviteSearch').value.trim();
  if (!search) { toast('Saisissez un nom ou un e-mail.', 'error'); return; }
  try {
    const res = await api('membres.php?action=inviter', 'POST', { projet_id: pid, search });
    toast(`${res.nom} a été invité !`, 'success');
    closeModal();
    renderDetail(pid);
  } catch (e) { toast(e.message, 'error'); }
}

// ============================================================
// DASHBOARD
// ============================================================
async function renderDashboard() {
  $('dashboardContent').innerHTML = `<div class="empty-state"><div class="empty-icon"><i class="fa-solid fa-spinner fa-spin"></i></div><p>Chargement…</p></div>`;
  try {
    const [mesProjets, collabs] = await Promise.all([
      api('projets.php?action=mes_projets'),
      api('projets.php?action=mes_collaborations'),
    ]);

    const done    = mesProjets.filter(p => p.statut === 'termine').length;
    const enCours = mesProjets.filter(p => p.statut === 'en_cours').length;
    const cout    = mesProjets.reduce((s, p) => s, 0); // simplifié

    $('topbarActions').innerHTML = `
      <button class="btn btn-primary btn-sm" onclick="openModalNewProjet()">
        <i class="fa-solid fa-plus"></i> Nouveau projet
      </button>`;

    const projetsRows = (list, isCollab = false) => list.length === 0
      ? `<div class="empty-state" style="padding:2rem">
           <div class="empty-icon"><i class="fa-solid fa-toolbox"></i></div>
           <h3>${isCollab ? 'Aucune collaboration' : 'Aucun projet'}</h3>
           <p>${isCollab ? '' : '<button class="btn btn-primary btn-sm" onclick="openModalNewProjet()">Créer mon premier projet</button>'}</p>
         </div>`
      : list.map(p => `
          <div class="project-row" style="${isCollab ? 'border-left:4px solid var(--info)' : ''}">
            <div class="project-row-body">
              <div style="display:flex;gap:.4rem;margin-bottom:.4rem;flex-wrap:wrap;">
                ${badge(p.statut)}
                ${isCollab ? `<span class="badge badge-collab"><i class="fa-solid fa-users"></i> Collaborateur</span>` : ''}
                ${p.categorie_nom ? `<span class="badge badge-cat">${esc(p.categorie_nom)}</span>` : ''}
              </div>
              <div style="font-family:var(--font-display);font-weight:700;margin-bottom:.3rem;cursor:pointer" onclick="navigate('detail',{id:${p.id}})">${esc(p.titre)}</div>
              ${isCollab ? `<div style="font-size:.75rem;color:var(--ink-soft)">Par ${esc(p.auteur_nom)}</div>` : ''}
              ${progBar(p.etapes_done, p.total_etapes)}
            </div>
            <div class="project-row-actions">
              <button class="btn btn-outline btn-sm" onclick="navigate('detail',{id:${p.id}})"><i class="fa-solid fa-eye"></i> Voir</button>
              ${!isCollab ? `<button class="btn btn-secondary btn-sm" onclick="openModalEditProjet(${p.id})"><i class="fa-solid fa-pen"></i></button>` : ''}
            </div>
          </div>`).join('');

    $('dashboardContent').innerHTML = `
      <div class="dashboard-stats">
        <div class="stat-card">
          <div class="stat-icon orange"><i class="fa-solid fa-folder-open"></i></div>
          <div><div class="stat-val">${mesProjets.length}</div><div class="stat-lbl2">Projets total</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green"><i class="fa-solid fa-circle-check"></i></div>
          <div><div class="stat-val">${done}</div><div class="stat-lbl2">Terminés</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon blue"><i class="fa-solid fa-spinner"></i></div>
          <div><div class="stat-val">${enCours}</div><div class="stat-lbl2">En cours</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon wood"><i class="fa-solid fa-users"></i></div>
          <div><div class="stat-val">${collabs.length}</div><div class="stat-lbl2">Collaborations</div></div>
        </div>
      </div>

      <div style="margin-bottom:1rem">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:.75rem">
          <div>
            <div class="section-label">Mes réalisations</div>
            <h2 style="font-family:var(--font-display);font-size:1.2rem;font-weight:800">Mes projets</h2>
          </div>
        </div>
        ${projetsRows(mesProjets)}
      </div>

      ${collabs.length > 0 ? `
        <div>
          <div style="margin-bottom:.75rem">
            <div class="section-label">Collaborations</div>
            <h2 style="font-family:var(--font-display);font-size:1.2rem;font-weight:800">Projets auxquels je participe</h2>
          </div>
          ${projetsRows(collabs, true)}
        </div>` : ''}`;

  } catch (e) { toast(e.message, 'error'); $('dashboardContent').innerHTML = `<div class="alert alert-error"><i class="fa-solid fa-circle-exclamation"></i> ${e.message}</div>`; }
}

// ============================================================
// NOTIFICATIONS
// ============================================================
async function refreshNotifCount() {
  if (!S.user) return;
  try {
    const res = await api('notifications.php?action=unread');
    const cnt = res.count;
    const el  = $('notifCount');
    if (cnt > 0) { el.textContent = cnt > 9 ? '9+' : cnt; el.style.display = ''; }
    else el.style.display = 'none';
  } catch (_) {}
}

const notifColors = {
  commentaire: '#2563eb', etape: '#2d6a4f',
  projet_modifie: '#d97706', projet_supprime: '#dc2626', admin_action: '#e84c1e',
};
const notifIcons = {
  commentaire: 'fa-comment', etape: 'fa-list-check',
  projet_modifie: 'fa-pen', projet_supprime: 'fa-trash', admin_action: 'fa-shield-halved',
};

async function renderNotifications() {
  $('notifContent').innerHTML = `<div class="empty-state"><div class="empty-icon"><i class="fa-solid fa-spinner fa-spin"></i></div></div>`;
  try {
    const notifs = await api('notifications.php?action=list');
    await api('notifications.php?action=mark_read', 'POST');
    $('notifCount').style.display = 'none';

    $('topbarActions').innerHTML = notifs.length
      ? `<button class="btn btn-danger btn-sm" onclick="deleteAllNotifs()"><i class="fa-solid fa-trash"></i> Tout supprimer</button>`
      : '';

    if (!notifs.length) {
      $('notifContent').innerHTML = `
        <div class="empty-state">
          <div class="empty-icon"><i class="fa-solid fa-bell-slash"></i></div>
          <h3>Aucune notification</h3>
          <p>Vous êtes à jour !</p>
        </div>`;
      return;
    }

    $('notifContent').innerHTML = notifs.map(n => {
      const color = notifColors[n.type] || '#6b7280';
      const icon  = notifIcons[n.type]  || 'fa-bell';

      // Analyser le lien : "projet:ID", "projet:ID:demande:UID", "projet:ID:invitation"
      let actionBtn = '';
      let clickable = false;
      let projetId  = null;
      let demandeUid = null;
      let isInvitation = false;

      if (n.lien) {
        const parts = n.lien.split(':');
        if (parts[0] === 'projet') {
          projetId  = parts[1];
          clickable = true;
          if (parts[2] === 'demande' && parts[3]) {
            // C'est une demande de rejoindre → boutons Accepter/Refuser pour l'auteur
            demandeUid = parts[3];
            actionBtn = `
              <div style="display:flex;gap:.4rem;margin-top:.5rem;">
                <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();accepterNotif(${projetId},${demandeUid},${n.id})">
                  <i class="fa-solid fa-check"></i> Accepter
                </button>
                <button class="btn btn-danger btn-sm" onclick="event.stopPropagation();refuserNotif(${projetId},${demandeUid},${n.id})">
                  <i class="fa-solid fa-xmark"></i> Refuser
                </button>
              </div>`;
          } else if (parts[2] === 'invitation') {
            // C'est une invitation → boutons Accepter/Refuser pour l'invité
            isInvitation = true;
            actionBtn = `
              <div style="display:flex;gap:.4rem;margin-top:.5rem;">
                <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();accepterInvitNotif(${projetId},${n.id})">
                  <i class="fa-solid fa-check"></i> Accepter
                </button>
                <button class="btn btn-danger btn-sm" onclick="event.stopPropagation();refuserInvitNotif(${projetId},${n.id})">
                  <i class="fa-solid fa-xmark"></i> Refuser
                </button>
              </div>`;
          }
        }
      }

      return `
        <div class="notif-item ${!n.est_lue ? 'unread' : ''}"
             style="${clickable ? 'cursor:pointer;' : ''}"
             onclick="${clickable ? `navigateNotif(${projetId})` : ''}">
          <div class="notif-icon" style="background:${color}18;color:${color}">
            <i class="fa-solid ${icon}"></i>
          </div>
          <div class="notif-body" style="flex:1">
            <div class="notif-title">${esc(n.titre)}</div>
            <div class="notif-msg">${esc(n.message)}</div>
            <div class="notif-time"><i class="fa-regular fa-clock"></i> ${fmtDateTime(n.created_at)}</div>
            ${actionBtn}
          </div>
          <div style="display:flex;flex-direction:column;gap:.25rem;align-items:flex-end;flex-shrink:0">
            ${clickable ? `<span style="font-size:.72rem;color:var(--ember);font-weight:600;font-family:var(--font-mono)">Voir →</span>` : ''}
            <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="event.stopPropagation();deleteNotif(${n.id})">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>`;
    }).join('');
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteNotif(id) {
  try {
    await api(`notifications.php?action=delete&id=${id}`, 'DELETE');
    renderNotifications();
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteAllNotifs() {
  if (!confirm('Supprimer toutes les notifications ?')) return;
  try {
    await api('notifications.php?action=delete_all', 'DELETE');
    toast('Notifications supprimées.', 'success');
    renderNotifications();
  } catch (e) { toast(e.message, 'error'); }
}

// Naviguer vers un projet depuis une notification
function navigateNotif(projetId) {
  navigate('detail', { id: projetId });
}

// Accepter une demande de rejoindre (l'auteur reçoit la notif)
async function accepterNotif(projetId, userId, notifId) {
  try {
    await api('membres.php?action=accepter', 'POST', { projet_id: projetId, user_id: userId });
    await api(`notifications.php?action=delete&id=${notifId}`, 'DELETE');
    toast('Membre accepté !', 'success');
    renderNotifications();
  } catch (e) { toast(e.message, 'error'); }
}

// Refuser une demande de rejoindre
async function refuserNotif(projetId, userId, notifId) {
  try {
    await api(`membres.php?action=retirer&projet_id=${projetId}&user_id=${userId}`, 'DELETE');
    await api(`notifications.php?action=delete&id=${notifId}`, 'DELETE');
    toast('Demande refusée.', 'info');
    renderNotifications();
  } catch (e) { toast(e.message, 'error'); }
}

// Accepter une invitation (l'invité reçoit la notif)
async function accepterInvitNotif(projetId, notifId) {
  try {
    await api('membres.php?action=accepter', 'POST', {
      projet_id: projetId,
      user_id: S.user.id
    });
    await api(`notifications.php?action=delete&id=${notifId}`, 'DELETE');
    toast('Invitation acceptée ! Vous êtes maintenant membre.', 'success');
    renderNotifications();
  } catch (e) { toast(e.message, 'error'); }
}

// Refuser une invitation
async function refuserInvitNotif(projetId, notifId) {
  try {
    await api(`membres.php?action=retirer&projet_id=${projetId}&user_id=${S.user.id}`, 'DELETE');
    await api(`notifications.php?action=delete&id=${notifId}`, 'DELETE');
    toast('Invitation refusée.', 'info');
    renderNotifications();
  } catch (e) { toast(e.message, 'error'); }
}

// ============================================================
// ADMIN
// ============================================================
async function renderAdmin() {
  $('adminContent').innerHTML = `
    <div class="admin-tabs">
      <button class="admin-tab active" id="atab-users"    onclick="switchAdminTab('users')">
        <i class="fa-solid fa-users"></i> Utilisateurs
      </button>
      <button class="admin-tab" id="atab-cats" onclick="switchAdminTab('cats')">
        <i class="fa-solid fa-tags"></i> Catégories
      </button>
      <button class="admin-tab" id="atab-projets" onclick="switchAdminTab('projets')">
        <i class="fa-solid fa-folder-open"></i> Projets
      </button>
    </div>
    <div id="adminTabContent"></div>`;
  switchAdminTab('users');
}

function switchAdminTab(tab) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  const btn = $('atab-' + tab);
  if (btn) btn.classList.add('active');
  if (tab === 'users')   renderAdminUsers();
  if (tab === 'cats')    renderAdminCats();
  if (tab === 'projets') renderAdminProjets();
}

async function renderAdminUsers() {
  try {
    const users = await api('admin.php?action=users');
    const rows  = users.map(u => `
      <tr>
        <td><strong>${esc(u.nom)}</strong></td>
        <td style="font-family:var(--font-mono);font-size:.8rem">${esc(u.email)}</td>
        <td>
          <select class="filter-select" style="font-size:.8rem;padding:.3rem .5rem" onchange="updateRole(${u.id},this.value)" ${u.id == S.user?.id ? 'disabled' : ''}>
            <option ${u.role==='user'?'selected':''}>user</option>
            <option ${u.role==='manager'?'selected':''}>manager</option>
            <option ${u.role==='admin'?'selected':''}>admin</option>
          </select>
        </td>
        <td>${u.nb_projets}</td>
        <td>${new Date(u.created_at).toLocaleDateString('fr-FR')}</td>
        <td>
          ${u.id != S.user?.id ? `<button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})"><i class="fa-solid fa-trash"></i></button>` : '—'}
        </td>
      </tr>`).join('');

    $('adminTabContent').innerHTML = `
      <div style="display:flex;justify-content:flex-end;margin-bottom:.75rem">
        <button class="btn btn-primary btn-sm" onclick="openModalCreateUser()"><i class="fa-solid fa-user-plus"></i> Créer</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Projets</th><th>Inscrit</th><th>Actions</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  } catch (e) { toast(e.message, 'error'); }
}

async function updateRole(uid, role) {
  try {
    await api('admin.php?action=update_role', 'PUT', { user_id: uid, role });
    toast('Rôle mis à jour.', 'success');
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteUser(uid) {
  if (!confirm('Supprimer cet utilisateur et tous ses projets ?')) return;
  try {
    await api(`admin.php?action=delete_user&id=${uid}`, 'DELETE');
    toast('Utilisateur supprimé.', 'success');
    renderAdminUsers();
  } catch (e) { toast(e.message, 'error'); }
}

function openModalCreateUser() {
  openModal('Créer un utilisateur', `
    <div class="form-group"><label class="form-label">Nom *</label><input type="text" id="uNom" class="form-control"></div>
    <div class="form-group"><label class="form-label">Email *</label><input type="email" id="uEmail" class="form-control"></div>
    <div class="form-grid-2">
      <div class="form-group"><label class="form-label">Mot de passe *</label><input type="password" id="uPwd" class="form-control"></div>
      <div class="form-group"><label class="form-label">Rôle</label>
        <select id="uRole" class="form-control"><option>user</option><option>manager</option><option>admin</option></select>
      </div>
    </div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Annuler</button>
     <button class="btn btn-primary" onclick="submitCreateUser()"><i class="fa-solid fa-floppy-disk"></i> Créer</button>`
  );
}

async function submitCreateUser() {
  try {
    await api('admin.php?action=create_user', 'POST', {
      nom: $('uNom').value.trim(), email: $('uEmail').value.trim(),
      password: $('uPwd').value, role: $('uRole').value,
    });
    toast('Utilisateur créé !', 'success');
    closeModal();
    renderAdminUsers();
  } catch (e) { toast(e.message, 'error'); }
}

async function renderAdminCats() {
  try {
    const cats = await api('admin.php?action=categories');
    const grid = cats.map(c => `
      <div style="background:#fff;border:1px solid var(--paper-warm);border-radius:var(--radius-lg);padding:1rem;display:flex;align-items:center;gap:.75rem">
        <div style="width:44px;height:44px;background:rgba(139,94,60,.1);border-radius:var(--radius);display:flex;align-items:center;justify-content:center;font-size:1.1rem;color:var(--wood)">
          <i class="fa-solid ${esc(c.icone)}"></i>
        </div>
        <div style="flex:1">
          <div style="font-weight:700">${esc(c.nom)}</div>
          <div style="font-size:.75rem;color:var(--ink-soft)">${c.nb_projets} projet(s)</div>
        </div>
        <div style="display:flex;gap:.35rem">
          <button class="btn btn-secondary btn-sm" onclick="openModalEditCat(${c.id},'${esc(c.nom)}','${esc(c.icone)}')"><i class="fa-solid fa-pen"></i></button>
          <button class="btn btn-danger btn-sm" onclick="deleteCat(${c.id})"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>`).join('');

    $('adminTabContent').innerHTML = `
      <div style="display:flex;justify-content:flex-end;margin-bottom:.75rem">
        <button class="btn btn-primary btn-sm" onclick="openModalCreateCat()"><i class="fa-solid fa-plus"></i> Nouvelle catégorie</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:.75rem">${grid}</div>`;
  } catch (e) { toast(e.message, 'error'); }
}

const FA_ICONS = ['fa-hammer','fa-bolt','fa-scissors','fa-seedling','fa-paint-brush','fa-cube','fa-tools','fa-car','fa-home','fa-music','fa-book','fa-code'];

function iconSelect(selected = 'fa-tools', id = 'catIcone') {
  return `<select id="${id}" class="form-control">${FA_ICONS.map(i => `<option value="${i}" ${i===selected?'selected':''}>${i}</option>`).join('')}</select>`;
}

function openModalCreateCat() {
  openModal('Nouvelle catégorie', `
    <div class="form-group"><label class="form-label">Nom *</label><input type="text" id="catNom" class="form-control"></div>
    <div class="form-group"><label class="form-label">Icône FontAwesome</label>${iconSelect()}</div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Annuler</button>
     <button class="btn btn-primary" onclick="submitCreateCat()"><i class="fa-solid fa-floppy-disk"></i> Créer</button>`
  );
}

function openModalEditCat(id, nom, icone) {
  openModal('Modifier la catégorie', `
    <div class="form-group"><label class="form-label">Nom *</label><input type="text" id="catNom" class="form-control" value="${esc(nom)}"></div>
    <div class="form-group"><label class="form-label">Icône</label>${iconSelect(icone)}</div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Annuler</button>
     <button class="btn btn-primary" onclick="submitEditCat(${id})"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`
  );
}

async function submitCreateCat() {
  try {
    await api('admin.php?action=create_cat', 'POST', { nom: $('catNom').value.trim(), icone: $('catIcone').value });
    toast('Catégorie créée !', 'success');
    closeModal();
    renderAdminCats();
  } catch (e) { toast(e.message, 'error'); }
}

async function submitEditCat(id) {
  try {
    await api('admin.php?action=update_cat', 'PUT', { id, nom: $('catNom').value.trim(), icone: $('catIcone').value });
    toast('Catégorie mise à jour.', 'success');
    closeModal();
    renderAdminCats();
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteCat(id) {
  if (!confirm('Supprimer cette catégorie ?')) return;
  try {
    await api(`admin.php?action=delete_cat&id=${id}`, 'DELETE');
    toast('Catégorie supprimée.', 'success');
    renderAdminCats();
  } catch (e) { toast(e.message, 'error'); }
}

async function renderAdminProjets() {
  try {
    const projets = await api('admin.php?action=projets');
    const rows    = projets.map(p => `
      <tr>
        <td><span style="font-weight:600;cursor:pointer;color:var(--ember)" onclick="navigate('detail',{id:${p.id}})">${esc(p.titre)}</span></td>
        <td>${esc(p.auteur_nom)}</td>
        <td>${esc(p.categorie_nom || '—')}</td>
        <td>${badge(p.statut)}</td>
        <td>${new Date(p.updated_at).toLocaleDateString('fr-FR')}</td>
        <td>
          <div style="display:flex;gap:.35rem">
            <button class="btn btn-secondary btn-sm" onclick="openModalEditProjet_admin(${p.id})"><i class="fa-solid fa-pen"></i></button>
            <button class="btn btn-danger btn-sm" onclick="deleteProjet(${p.id})"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>`).join('');

    $('adminTabContent').innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Titre</th><th>Auteur</th><th>Catégorie</th><th>Statut</th><th>Mis à jour</th><th>Actions</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  } catch (e) { toast(e.message, 'error'); }
}

async function openModalEditProjet_admin(id) {
  try {
    const p = await api(`projets.php?action=get&id=${id}`);
    openModal('Modifier le projet', projetFormHTML(p),
      `<button class="btn btn-secondary" onclick="closeModal()">Annuler</button>
       <button class="btn btn-primary" onclick="submitEditProjet(${id});renderAdminProjets()"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`
    );
  } catch (e) { toast(e.message, 'error'); }
}

// ============================================================
// MODAL
// ============================================================
function openModal(title, bodyHTML, footerHTML = '') {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML    = bodyHTML;
  $('modalFooter').innerHTML  = footerHTML;
  $('modalOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  $('modalOverlay').classList.remove('open');
  document.body.style.overflow = '';
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

// ============================================================
// INIT
// ============================================================
(async function init() {
  // Vérifier si déjà connecté
  try {
    S.user = await api('auth.php?action=me');
    onLogin();
  } catch (_) {}

  // Charger catégories pour les filtres
  try {
    S.categories = await api('admin.php?action=categories');
    const sel = $('filterCat');
    if (sel) {
      sel.innerHTML = '<option value="">Toutes les catégories</option>';
      S.categories.forEach(c => {
        sel.innerHTML += `<option value="${c.id}">${c.nom}</option>`;
      });
    }
  } catch (_) {}

  navigate('catalogue');
})();
