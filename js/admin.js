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
  adminModal.classList.remove('admin-mode');
  adminTitle.textContent = 'Iniciar sesión';
  adminBody.innerHTML = `
    <div class="admin-login">
      <span class="admin-login-mark"><i class="fa-solid fa-lock"></i></span>
      <h4>Bienvenido</h4>
      <p>Inicia sesión para administrar las clasificaciones y tarjetas del catálogo.</p>
      <div class="admin-form">
        <label for="login-email">Correo electrónico</label>
        <input type="email" id="login-email" placeholder="nombre@ejemplo.com" autocomplete="username">
        <label for="login-password">Contraseña</label>
        <input type="password" id="login-password" placeholder="Tu contraseña" autocomplete="current-password">
        <button class="admin-btn" id="login-btn">Entrar al panel</button>
        <p id="login-error" class="admin-login-error" role="alert"></p>
      </div>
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
  adminModal.classList.add('admin-mode');
  adminTitle.textContent = 'Administración';
  adminBody.innerHTML = `
    <div class="admin-workspace">
      <aside class="admin-sidebar">
        <div class="admin-brand">
          <span class="admin-brand-icon"><i class="fa-solid fa-leaf"></i></span>
          <div><strong>Golden Garden</strong><small>Gestión del sitio</small></div>
        </div>
        <p class="admin-nav-label">MENÚ PRINCIPAL</p>
        <nav class="admin-tabs" aria-label="Secciones de administración">
          <button class="admin-tab active" id="tab-categories">
            <i class="fa-solid fa-layer-group"></i><span>Clasificaciones</span>
          </button>
          <button class="admin-tab" id="tab-cards">
            <i class="fa-regular fa-images"></i><span>Tarjetas</span>
          </button>
        </nav>
        <div class="admin-sidebar-bottom">
          <div class="admin-session"><span class="admin-session-dot"></span>Sesión iniciada</div>
          <button class="admin-logout" id="logout-btn"><i class="fa-solid fa-arrow-right-from-bracket"></i>Cerrar sesión</button>
        </div>
      </aside>
      <main class="admin-main">
        <div id="admin-content"></div>
      </main>
    </div>
  `;
  document.getElementById('logout-btn').addEventListener('click', () => auth.signOut());
  document.getElementById('tab-categories').addEventListener('click', () => {
    setActiveAdminTab('tab-categories');
    renderCategories();
  });
  document.getElementById('tab-cards').addEventListener('click', () => {
    setActiveAdminTab('tab-cards');
    renderCardsList();
  });
  renderCategories();
}

function setActiveAdminTab(activeId) {
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.classList.toggle('active', tab.id === activeId);
  });
}

// ---------- Clasificaciones ----------
async function renderCategories() {
  const content = document.getElementById('admin-content');
  const snap = await db.collection('categories').orderBy('order').get();
  cachedCategories = snap.docs.map(d => ({ id: d.id, ...d.data() }));

  content.innerHTML = `
    <div class="admin-page-header">
      <div>
        <span class="admin-eyebrow">ORGANIZACIÓN DEL CATÁLOGO</span>
        <h2>Clasificaciones</h2>
        <p>Agrupa las tarjetas para que tus visitantes encuentren fácilmente cada espacio.</p>
      </div>
      <div class="admin-stat"><i class="fa-solid fa-layer-group"></i><span><strong>${cachedCategories.length}</strong> ${cachedCategories.length === 1 ? 'clasificación' : 'clasificaciones'}</span></div>
    </div>
    <section class="admin-panel">
      <div class="admin-panel-heading">
        <span class="admin-panel-icon"><i class="fa-solid fa-plus"></i></span>
        <div><h3>Crear clasificación</h3><p>Por ejemplo: Jardines, Salones o Servicios.</p></div>
      </div>
      <div class="admin-create-form">
        <label for="new-cat-name">Nombre</label>
        <input type="text" id="new-cat-name" placeholder="Ej. Jardines" maxlength="80">
        <button class="admin-btn" id="add-cat-btn"><i class="fa-solid fa-plus"></i> Agregar</button>
      </div>
    </section>
    <section class="admin-panel">
      <div class="admin-panel-heading admin-panel-heading-spread">
        <div><h3>Tus clasificaciones</h3><p>Estas aparecen como filtros en el catálogo.</p></div>
        <span class="admin-total">${cachedCategories.length}</span>
      </div>
      <div class="admin-list">
        ${cachedCategories.length ? cachedCategories.map(c => `
          <div class="admin-item">
            <div class="admin-item-leading">
              <span class="admin-order">${String(c.order).padStart(2, '0')}</span>
              <div class="admin-item-copy"><strong>${c.name}</strong><span>Orden de aparición: ${c.order}</span></div>
            </div>
            <div class="actions">
              <button class="admin-btn admin-btn-sm admin-btn-danger" data-del-cat="${c.id}"><i class="fa-regular fa-trash-can"></i> Eliminar</button>
            </div>
          </div>
        `).join('') : '<p class="admin-empty">Todavía no tienes clasificaciones. Crea una arriba para empezar a organizar tus tarjetas.</p>'}
      </div>
    </section>`;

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
  const renderAdminCard = c => {
    const blockCount = Array.isArray(c.blocks) ? c.blocks.length : 0;
    return `
      <article class="admin-card">
        <div class="admin-card-visual">
          ${c.coverImage
            ? `<img data-image-source="${c.coverImage}" alt="" loading="lazy" decoding="async">`
            : '<span><i class="fa-regular fa-image"></i></span>'}
          <span class="admin-card-order">#${c.order || 1}</span>
        </div>
        <div class="admin-card-info">
          <h4>${c.title || '(sin título)'}</h4>
          <p>${c.subtitle || 'Sin descripción'}</p>
          <span class="admin-card-meta"><i class="fa-regular fa-square-plus"></i> ${blockCount} ${blockCount === 1 ? 'elemento' : 'elementos'} de contenido</span>
          <div class="admin-card-actions">
            <button class="admin-btn admin-btn-sm" data-edit-card="${c.id}"><i class="fa-regular fa-pen-to-square"></i> Editar</button>
            <button class="admin-icon-btn" data-del-card="${c.id}" aria-label="Eliminar ${c.title || 'tarjeta'}" title="Eliminar tarjeta"><i class="fa-regular fa-trash-can"></i></button>
          </div>
        </div>
      </article>`;
  };
  const categorySections = cachedCategories.map(category => {
    const categoryCards = cards.filter(c => c.categoryId === category.id);
    return `
      <section class="admin-category-group">
        <div class="admin-category-heading">
          <div>
            <span class="admin-eyebrow">APARTADO DEL CATÁLOGO</span>
            <h3>${category.name}</h3>
          </div>
          <div class="admin-category-actions">
            <span class="admin-total">${categoryCards.length} ${categoryCards.length === 1 ? 'tarjeta' : 'tarjetas'}</span>
            <button class="admin-btn admin-btn-sm" data-new-card-for="${category.id}"><i class="fa-solid fa-plus"></i> Agregar aquí</button>
          </div>
        </div>
        ${categoryCards.length
          ? `<div class="admin-card-grid">${categoryCards.map(renderAdminCard).join('')}</div>`
          : '<p class="admin-empty">Este apartado aún no tiene tarjetas. Puedes agregar una aquí.</p>'}
      </section>`;
  }).join('');
  const uncategorizedCards = cards.filter(c => !cachedCategories.some(category => category.id === c.categoryId));

  content.innerHTML = `
    <div class="admin-page-header">
      <div>
        <span class="admin-eyebrow">CONTENIDO DEL SITIO</span>
        <h2>Tarjetas</h2>
        <p>Administra las imágenes y la información que se muestra en el catálogo.</p>
      </div>
      <button class="admin-btn admin-primary-action" id="new-card-btn"><i class="fa-solid fa-plus"></i> Nueva tarjeta</button>
    </div>
    <div class="admin-panel admin-cards-panel">
      <div class="admin-panel-heading admin-panel-heading-spread">
        <div><h3>Tarjetas por apartado</h3><p>Encuentra y administra cada tarjeta dentro de su clasificación.</p></div>
        <span class="admin-total">${cards.length}</span>
      </div>
      ${categorySections || ''}
      ${uncategorizedCards.length ? `
        <section class="admin-category-group">
          <div class="admin-category-heading">
            <div><span class="admin-eyebrow">SIN CLASIFICACIÓN</span><h3>Otros contenidos</h3></div>
            <span class="admin-total">${uncategorizedCards.length} ${uncategorizedCards.length === 1 ? 'tarjeta' : 'tarjetas'}</span>
          </div>
          <div class="admin-card-grid">${uncategorizedCards.map(renderAdminCard).join('')}</div>
        </section>` : ''}
      ${!cachedCategories.length && !cards.length ? '<p class="admin-empty">Crea una clasificación para organizar tus tarjetas.</p>' : ''}
    </div>`;

  content.querySelectorAll('.admin-card-visual img[data-image-source]').forEach(image => {
    const visual = image.closest('.admin-card-visual');
    visual.classList.add('is-loading');
    image.addEventListener('load', () => {
      visual.classList.remove('is-loading', 'image-unavailable');
      image.classList.add('is-loaded');
    });
    image.addEventListener('error', () => {
      if (fallbackToOriginalImage(image)) return;
      visual.classList.remove('is-loading');
      visual.classList.add('image-unavailable');
    });
    setOptimizedImageSource(image, image.dataset.imageSource);
  });

  document.getElementById('new-card-btn').addEventListener('click', () => renderCardEditor(null));
  content.querySelectorAll('[data-new-card-for]').forEach(btn => {
    btn.addEventListener('click', () => renderCardEditor(null, btn.dataset.newCardFor));
  });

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
async function renderCardEditor(card, categoryId = '') {
  const content = document.getElementById('admin-content');
  editingCardId = card ? card.id : null;
  const blocks = card && card.blocks ? JSON.parse(JSON.stringify(card.blocks)) : [];

  content.innerHTML = `
    <div class="admin-page-header admin-editor-header">
      <div>
        <button class="admin-back" id="back-card-list-btn"><i class="fa-solid fa-arrow-left"></i> Volver a tarjetas</button>
        <span class="admin-eyebrow">${card ? 'EDICIÓN DE CONTENIDO' : 'NUEVO CONTENIDO'}</span>
        <h2>${card ? 'Editar tarjeta' : 'Crear tarjeta'}</h2>
        <p>Completa los datos y organiza el contenido que verán tus visitantes.</p>
      </div>
    </div>
    <section class="admin-panel">
      <div class="admin-panel-heading">
        <span class="admin-step">01</span>
        <div><h3>Información principal</h3><p>Identifica esta tarjeta y dónde aparecerá.</p></div>
      </div>
      <div class="admin-form admin-fields-grid">
        <div class="admin-field">
          <label for="card-title">Título</label>
          <input type="text" id="card-title" placeholder="Ej. Jardín principal" value="${card ? card.title || '' : ''}">
        </div>
        <div class="admin-field">
          <label for="card-subtitle">Descripción breve</label>
          <input type="text" id="card-subtitle" placeholder="Una frase sobre este espacio" value="${card ? card.subtitle || '' : ''}">
        </div>
        <div class="admin-field">
          <label for="card-category">Clasificación</label>
          <select id="card-category">
            ${cachedCategories.map(c => `<option value="${c.id}" ${card ? card.categoryId === c.id ? 'selected' : '' : categoryId === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
          </select>
        </div>
        <div class="admin-field">
          <label for="card-order">Orden de aparición</label>
          <input type="number" id="card-order" min="1" placeholder="1" value="${card ? card.order || 1 : 1}">
        </div>
        <div class="admin-field admin-field-full">
          <label for="cover-url">Imagen de portada</label>
          <input type="text" id="cover-url" placeholder="src/assets/lib/nombre-imagen.jpg" value="${card ? card.coverImage || '' : 'src/assets/lib/'}">
          <small class="admin-help">Escribe la ruta de una imagen del proyecto. Para fotos nuevas, ejecuta scripts/optimize-images.ps1; conserva el nombre original.</small>
        </div>
      </div>
    </section>
    <section class="admin-panel">
      <div class="admin-panel-heading">
        <span class="admin-step">02</span>
        <div><h3>Contenido de la tarjeta</h3><p>Añade encabezados, texto, imágenes o videos en el orden deseado.</p></div>
      </div>
      <div id="blocks-container"></div>
      <div class="admin-add-block">
        <select id="block-type-select" aria-label="Tipo de contenido">
          <option value="" selected disabled>Selecciona un tipo de contenido</option>
          <option value="heading">Encabezado</option>
          <option value="paragraph">Texto</option>
          <option value="image">Imagen</option>
          <option value="video">Video</option>
        </select>
        <button class="admin-btn" id="add-block-btn" disabled>+ Agregar contenido</button>
      </div>
    </section>
    <div class="admin-form-actions">
      <button class="admin-btn admin-btn-save" id="save-card-btn"><i class="fa-regular fa-floppy-disk"></i> Guardar tarjeta</button>
      <button class="admin-cancel" id="cancel-card-btn">Cancelar</button>
    </div>`;

  const blocksContainer = document.getElementById('blocks-container');
  const blockTypeSelect = document.getElementById('block-type-select');
  const addBlockButton = document.getElementById('add-block-btn');
  const blockLabels = {
    heading: 'Encabezado',
    paragraph: 'Texto',
    image: 'Imagen',
    video: 'Video'
  };

  function renderBlocks() {
    blocksContainer.innerHTML = '';
    if (!blocks.length) {
      blocksContainer.innerHTML = '<p class="admin-empty">Todavía no hay contenido. Selecciona un tipo y agrégalo.</p>';
      return;
    }

    blocks.forEach((b, idx) => {
      const div = document.createElement('div');
      div.className = 'block-editor';
      div.innerHTML = `
        <div class="block-editor-heading">
          <div class="block-type">${blockLabels[b.type] || b.type}</div>
          <button type="button" class="remove-block" data-remove="${idx}" aria-label="Eliminar ${blockLabels[b.type] || 'bloque'}">Eliminar</button>
        </div>
        <div class="block-field"></div>
      `;
      const field = div.querySelector('.block-field');
      if (b.type === 'heading' || b.type === 'paragraph') {
        const textarea = document.createElement('textarea');
        textarea.rows = b.type === 'paragraph' ? 3 : 1;
        textarea.placeholder = b.type === 'heading' ? 'Escribe el encabezado' : 'Escribe el texto';
        textarea.value = b.value || '';
        textarea.dataset.blockInput = idx;
        field.appendChild(textarea);
      } else {
        const input = document.createElement('input');
        input.type = 'text';
        input.dataset.blockInput = idx;
        input.placeholder = b.type === 'video'
          ? 'https://www.youtube.com/embed/VIDEO_ID'
          : 'src/assets/lib/nombre-imagen.jpg';
        input.value = b.value || '';
        field.appendChild(input);
      }
      blocksContainer.appendChild(div);
    });

    blocksContainer.querySelectorAll('[data-block-input]').forEach(input => {
      input.addEventListener('input', e => {
        blocks[e.target.dataset.blockInput].value = e.target.value;
      });
    });
    blocksContainer.querySelectorAll('[data-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        blocks.splice(Number(btn.dataset.remove), 1);
        renderBlocks();
      });
    });
  }

  renderBlocks();

  blockTypeSelect.addEventListener('change', () => {
    addBlockButton.disabled = !blockTypeSelect.value;
  });
  addBlockButton.addEventListener('click', () => {
    const type = blockTypeSelect.value;
    if (!['heading', 'paragraph', 'image', 'video'].includes(type)) return;
    const value = type === 'image' ? 'src/assets/lib/' : type === 'video' ? 'https://www.youtube.com/embed/' : '';
    blocks.push({ type, value });
    blockTypeSelect.value = '';
    addBlockButton.disabled = true;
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

  document.getElementById('back-card-list-btn').addEventListener('click', renderCardsList);
  document.getElementById('cancel-card-btn').addEventListener('click', renderCardsList);
}