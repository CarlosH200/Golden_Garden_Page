// ===== Panel de Administración (sin Storage, rutas de texto) =====
const adminModal = document.getElementById('admin-modal');
const adminBody = document.getElementById('admin-body');
const adminTitle = document.getElementById('admin-title');
const adminTrigger = document.getElementById('admin-trigger');
const modalClose = document.getElementById('modal-close');

let currentUser = null;
let editingCardId = null;
let cachedCategories = [];

auth.onAuthStateChanged(user => {
  currentUser = user;
  if (user) showAdminPanel();
  else showLoginForm();
});

adminTrigger.addEventListener('click', () => adminModal.classList.remove('hidden'));
modalClose.addEventListener('click', () => adminModal.classList.add('hidden'));
adminModal.addEventListener('click', e => {
  if (e.target === adminModal) adminModal.classList.add('hidden');
});

// ---------- Login ----------
function showLoginForm() {
  adminTitle.textContent = 'Iniciar sesión';
  adminBody.innerHTML = `
    <div class="admin-form">
      <input type="email" id="login-email" placeholder="Correo electrónico" style="margin-bottom:12px;">
      <input type="password" id="login-password" placeholder="Contraseña" style="margin-bottom:12px;">
      <button class="admin-btn" id="login-btn" style="width:100%;">Entrar</button>
      <p id="login-error" style="color:#c0392b;font-size:0.85rem;margin-top:8px;"></p>
    </div>`;
  document.getElementById('login-btn').addEventListener('click', async () => {
    const email = document.getElementById('login-email').value;
    const pass = document.getElementById('login-password').value;
    try {
      await auth.signInWithEmailAndPassword(email, pass);
    } catch (err) {
      document.getElementById('login-error').textContent = 'Credenciales incorrectas';
    }
  });
}

// ---------- Panel principal ----------
async function showAdminPanel() {
  adminTitle.textContent = 'Panel de Administración';
  adminBody.innerHTML = `
    <div style="display:flex;gap:12px;margin-bottom:20px;flex-wrap:wrap;">
      <button class="admin-btn" id="tab-categories">Clasificaciones</button>
      <button class="admin-btn" id="tab-cards">Tarjetas</button>
      <button class="admin-btn admin-btn-danger" id="logout-btn" style="margin-left:auto;">Cerrar sesión</button>
    </div>
    <div id="admin-content"></div>`;
  document.getElementById('logout-btn').addEventListener('click', () => auth.signOut());
  document.getElementById('tab-categories').addEventListener('click', renderCategories);
  document.getElementById('tab-cards').addEventListener('click', renderCardsList);
  renderCategories();
}

// ---------- Clasificaciones ----------
async function renderCategories() {
  const content = document.getElementById('admin-content');
  const snap = await db.collection('categories').orderBy('order').get();
  cachedCategories = snap.docs.map(d => ({ id: d.id, ...d.data() }));

  content.innerHTML = `
    <div class="admin-form" style="margin-bottom:16px;">
      <input type="text" id="new-cat-name" placeholder="Nombre de nueva clasificación" style="margin-bottom:8px;">
      <button class="admin-btn" id="add-cat-btn">Agregar clasificación</button>
    </div>
    <div class="admin-list">
      ${cachedCategories.map(c => `
        <div class="admin-item">
          <span>${c.name} (orden: ${c.order})</span>
          <div class="actions">
            <button class="admin-btn admin-btn-sm admin-btn-danger" data-del-cat="${c.id}">Eliminar</button>
          </div>
        </div>`).join('')}
    </div>`;

  document.getElementById('add-cat-btn').addEventListener('click', async () => {
    const name = document.getElementById('new-cat-name').value.trim();
    if (!name) return;
    await db.collection('categories').add({ name, order: cachedCategories.length + 1 });
    renderCategories();
  });

  content.querySelectorAll('[data-del-cat]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta clasificación? Las tarjetas asociadas quedarán huérfanas.')) return;
      await db.collection('categories').doc(btn.dataset.delCat).delete();
      renderCategories();
    });
  });
}

// ---------- Lista de tarjetas ----------
async function renderCardsList() {
  const content = document.getElementById('admin-content');
  const [catSnap, cardSnap] = await Promise.all([
    db.collection('categories').orderBy('order').get(),
    db.collection('cards').orderBy('order').get()
  ]);
  cachedCategories = catSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const cards = cardSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  content.innerHTML = `
    <div style="margin-bottom:16px;">
      <button class="admin-btn" id="new-card-btn">+ Nueva tarjeta</button>
    </div>
    <div class="admin-list">
      ${cards.map(c => {
        const cat = cachedCategories.find(x => x.id === c.categoryId);
        return `
          <div class="admin-item">
            <span>${c.title || '(sin título)'} — ${cat ? cat.name : 'sin clasificación'}</span>
            <div class="actions">
              <button class="admin-btn admin-btn-sm" data-edit-card="${c.id}">Editar</button>
              <button class="admin-btn admin-btn-sm admin-btn-danger" data-del-card="${c.id}">Eliminar</button>
            </div>
          </div>`;
      }).join('')}
    </div>`;

  document.getElementById('new-card-btn').addEventListener('click', () => renderCardEditor(null));

  content.querySelectorAll('[data-edit-card]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const doc = await db.collection('cards').doc(btn.dataset.editCard).get();
      renderCardEditor({ id: doc.id, ...doc.data() });
    });
  });

  content.querySelectorAll('[data-del-card]').forEach(btn => {
    btn.addEventListener('click', () => deleteCard(btn.dataset.delCard));
  });
}

// ---------- Eliminar tarjeta (solo Firestore; las imágenes del repo se limpian manualmente) ----------
async function deleteCard(cardId) {
  if (!confirm('¿Eliminar esta tarjeta? (Las imágenes en el repositorio no se borran automáticamente)')) return;
  await db.collection('cards').doc(cardId).delete();
  renderCardsList();
}

// ---------- Editor de tarjeta ----------
async function renderCardEditor(card) {
  const content = document.getElementById('admin-content');
  editingCardId = card ? card.id : null;
  const blocks = card && card.blocks ? JSON.parse(JSON.stringify(card.blocks)) : [];

  content.innerHTML = `
    <div class="admin-form">
      <h4 style="color:var(--gold);margin-bottom:12px;">${card ? 'Editar tarjeta' : 'Nueva tarjeta'}</h4>
      <input type="text" id="card-title" placeholder="Título" value="${card ? card.title || '' : ''}" style="margin-bottom:8px;">
      <input type="text" id="card-subtitle" placeholder="Subtítulo" value="${card ? card.subtitle || '' : ''}" style="margin-bottom:8px;">
      <select id="card-category" style="margin-bottom:8px;">
        ${cachedCategories.map(c => `<option value="${c.id}" ${card && card.categoryId === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
      </select>
      <input type="number" id="card-order" placeholder="Orden" value="${card ? card.order || 1 : 1}" style="margin-bottom:12px;">

      <label style="display:block;color:var(--gold);font-size:0.85rem;margin-bottom:6px;">Ruta de imagen de portada</label>
      <input type="text" id="cover-url" placeholder="Ej: src/assets/lib/imggg01.jpg" value="${card ? card.coverImage || '' : ''}" style="margin-bottom:12px;">

      <h4 style="color:var(--gold);margin:20px 0 10px;">Bloques de contenido</h4>
      <div id="blocks-container"></div>
      <button class="admin-btn admin-btn-sm" id="add-block-btn" style="margin-bottom:16px;">+ Agregar bloque</button>

      <div style="display:flex;gap:10px;margin-top:16px;">
        <button class="admin-btn" id="save-card-btn">Guardar</button>
        <button class="admin-btn admin-btn-danger" id="cancel-card-btn">Cancelar</button>
      </div>
    </div>`;

  const blocksContainer = document.getElementById('blocks-container');

  function renderBlocks() {
    blocksContainer.innerHTML = '';
    blocks.forEach((b, idx) => {
      const div = document.createElement('div');
      div.className = 'block-editor';
      div.innerHTML = `
        <button class="remove-block" data-remove="${idx}">&times;</button>
        <div class="block-type">${b.type}</div>
        ${b.type === 'heading' || b.type === 'paragraph'
          ? `<textarea rows="${b.type === 'paragraph' ? 3 : 1}" data-block-input="${idx}">${b.value || ''}</textarea>`
          : b.type === 'video'
            ? `<input type="text" data-block-input="${idx}" placeholder="URL de YouTube/Vimeo" value="${b.value || ''}">`
            : `<input type="text" data-block-input="${idx}" placeholder="Ruta de imagen, ej: src/assets/lib/foto.jpg" value="${b.value || ''}">`
        }
      `;
      blocksContainer.appendChild(div);
    });

    blocksContainer.querySelectorAll('[data-block-input]').forEach(input => {
      input.addEventListener('input', e => {
        blocks[e.target.dataset.blockInput].value = e.target.value;
      });
    });
    blocksContainer.querySelectorAll('[data-remove]').forEach(btn => {
      btn.addEventListener('click', e => {
        blocks.splice(e.target.dataset.remove, 1);
        renderBlocks();
      });
    });
  }

  renderBlocks();

  document.getElementById('add-block-btn').addEventListener('click', () => {
    const type = prompt('Tipo de bloque: heading, paragraph, image, video');
    if (!['heading', 'paragraph', 'image', 'video'].includes(type)) return;
    blocks.push({ type, value: '' });
    renderBlocks();
  });

  document.getElementById('save-card-btn').addEventListener('click', async () => {
    const title = document.getElementById('card-title').value.trim();
    const subtitle = document.getElementById('card-subtitle').value.trim();
    const categoryId = document.getElementById('card-category').value;
    const order = Number(document.getElementById('card-order').value) || 1;
    const coverImage = document.getElementById('cover-url').value.trim();

    const data = {
      title, subtitle, categoryId, order,
      coverImage,
      blocks,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    if (editingCardId) {
      await db.collection('cards').doc(editingCardId).update(data);
    } else {
      data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
      await db.collection('cards').add(data);
    }
    renderCardsList();
  });

  document.getElementById('cancel-card-btn').addEventListener('click', renderCardsList);
}