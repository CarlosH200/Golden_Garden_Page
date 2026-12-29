// Firebase 初始化
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

const cardsContainer = document.getElementById('cards-container');
const catalogEmpty = document.getElementById('catalog-empty');
const filterInner = document.querySelector('.filter-inner');

let allCategories = [];
let allCards = [];
let activeFilter = 'all';

async function loadCategoriesAndCards() {
  try {
    const [catSnap, cardSnap] = await Promise.all([
      db.collection('categories').orderBy('order').get(),
      db.collection('cards').orderBy('order').get()
    ]);
    allCategories = catSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    allCards = cardSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    renderFilterPills();
    renderCards();
  } catch (err) {
    console.error('Error al cargar:', err);
    catalogEmpty.classList.remove('hidden');
  }
}

function renderFilterPills() {
  filterInner.querySelectorAll('.filter-pill:not([data-filter="all"])').forEach(p => p.remove());
  allCategories.forEach(cat => {
    const btn = document.createElement('button');
    btn.className = 'filter-pill';
    btn.dataset.filter = cat.id;
    btn.textContent = cat.name;
    filterInner.appendChild(btn);
  });
  filterInner.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      filterInner.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderCards();
    });
  });
}

function renderCards() {
  const list = activeFilter === 'all'
    ? allCards
    : allCards.filter(c => c.categoryId === activeFilter);

  cardsContainer.innerHTML = '';
  catalogEmpty.classList.toggle('hidden', list.length > 0);

  list.forEach(card => {
    const category = allCategories.find(c => c.id === card.categoryId);
    const el = document.createElement('div');
    el.className = 'card';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `Ver detalles de ${card.title || 'este espacio'}`);
    el.innerHTML = `
      <div class="card-visual">
        <img class="card-cover" src="${card.coverImage || ''}" alt="${card.title || ''}" loading="lazy">
        <span class="card-category-badge">${category ? category.name : 'Golden Garden'}</span>
        <span class="card-visual-arrow"><i class="fa-solid fa-arrow-up-right-from-square"></i></span>
      </div>
      <div class="card-body">
        <h3>${card.title || ''}</h3>
        <p>${card.subtitle || ''}</p>
        <span class="card-more">Descubrir espacio <i class="fa-solid fa-arrow-right"></i></span>
      </div>
    `;
    const openDetails = () => openCardDetail(card);
    el.addEventListener('click', openDetails);
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDetails();
      }
    });
    cardsContainer.appendChild(el);
  });
}

function openCardDetail(card) {
  const modal = document.createElement('div');
  modal.className = 'card-detail-modal';
  modal.innerHTML = `
    <div class="card-detail-inner">
      <button class="close-detail">&times;</button>
      <h2>${card.title || ''}</h2>
      <p class="detail-subtitle">${card.subtitle || ''}</p>
      <div class="detail-blocks"></div>
    </div>
  `;
  const blocksContainer = modal.querySelector('.detail-blocks');

  (card.blocks || []).forEach(block => {
    const el = document.createElement('div');
    el.className = 'detail-block';
    if (block.type === 'heading') {
      el.innerHTML = `<h4>${block.value}</h4>`;
    } else if (block.type === 'paragraph') {
      el.innerHTML = `<p>${block.value}</p>`;
    } else if (block.type === 'image') {
      el.innerHTML = `<img src="${block.value}" alt="${block.caption || ''}" loading="lazy">`;
    } else if (block.type === 'video') {
      el.innerHTML = `<iframe src="${block.value}" allowfullscreen loading="lazy"></iframe>`;
    }
    blocksContainer.appendChild(el);
  });

  modal.querySelector('.close-detail').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
}

// Navegación
const header = document.getElementById('header');
const menuLinks = document.querySelectorAll('.menu a');

window.addEventListener('scroll', () => {
  if (window.scrollY > 50) header.classList.add('scrolled');
  else header.classList.remove('scrolled');

  const sections = document.querySelectorAll('section[id], main[id]');
  let current = '';
  sections.forEach(s => {
    const top = s.offsetTop - 150;
    if (window.scrollY >= top) current = s.id;
  });
  menuLinks.forEach(link => {
    link.classList.remove('active');
    if (link.getAttribute('href') === `#${current}`) link.classList.add('active');
  });
});

const menuToggle = document.getElementById('menu-toggle');
const menu = document.getElementById('menu');
menuToggle.addEventListener('click', () => menu.classList.toggle('active'));
menuLinks.forEach(link => {
  link.addEventListener('click', () => { if (window.innerWidth <= 768) menu.classList.remove('active'); });
});

// Formulario contacto
document.getElementById('contact-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const body = `Nombre: ${fd.get('nombre')}%0A Correo: ${fd.get('correo')}%0A Teléfono: ${fd.get('telefono')}%0A Tipo: ${fd.get('tipo_solicitud')}%0A Mensaje: ${fd.get('mensaje')}`;
  window.location.href = `mailto:goldengarden@gmail.com?subject=Consulta desde web&body=${body}`;
});

loadCategoriesAndCards();