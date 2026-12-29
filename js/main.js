// Firebase initialization
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

const cardsContainer = document.getElementById('cards-container');
const catalogEmpty = document.getElementById('catalog-empty');
const pageLoader = document.getElementById('page-loader');
const pageLoadStartedAt = performance.now();

let allCategories = [];
let allCards = [];
let pageLoaderDismissal;

function hidePageLoader() {
  if (!pageLoader) return Promise.resolve();
  if (!pageLoaderDismissal) {
    const remainingTime = Math.max(0, 2000 - (performance.now() - pageLoadStartedAt));
    pageLoaderDismissal = new Promise(resolve => {
      window.setTimeout(() => {
        pageLoader.classList.add('is-hidden');
        pageLoader.setAttribute('aria-hidden', 'true');
        resolve();
      }, remainingTime);
    });
  }
  return pageLoaderDismissal;
}

async function loadCategoriesAndCards() {
  try {
    const [catSnap, cardSnap] = await Promise.all([
      db.collection('categories').orderBy('order').get(),
      db.collection('cards').orderBy('order').get()
    ]);
    allCategories = catSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    allCards = cardSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderCards();
  } catch (err) {
    console.error('Error al cargar:', err);
    catalogEmpty.classList.remove('hidden');
  } finally {
    await hidePageLoader();
  }
}

function normalizeImagePath(path) {
  if (typeof path !== 'string') return '';
  return /^https?:\/\//i.test(path) ? path : path.replace(/\\/g, '/');
}

function getOptimizedImagePath(path) {
  const normalized = normalizeImagePath(path);
  return normalized.replace(/^(src\/assets\/lib\/)(?!optimized\/)/i, '$1optimized/');
}

function setOptimizedImageSource(image, source) {
  const originalSource = normalizeImagePath(source);
  image.dataset.originalSrc = originalSource;
  image.dataset.optimizedSrc = getOptimizedImagePath(originalSource);
  image.dataset.fallbackAttempted = 'false';
  image.src = image.dataset.optimizedSrc;
}

function fallbackToOriginalImage(image) {
  if (image.dataset.optimizedSrc === image.dataset.originalSrc || image.dataset.fallbackAttempted === 'true') {
    return false;
  }
  image.dataset.fallbackAttempted = 'true';
  image.src = image.dataset.originalSrc;
  return true;
}

function renderCards() {
  cardsContainer.innerHTML = '';
  let sectionCount = 0;

  allCategories.forEach(category => {
    const categoryCards = allCards.filter(card => card.categoryId === category.id);
    cardsContainer.appendChild(createCategorySection(category.name, categoryCards, sectionCount));
    sectionCount += 1;
  });

  const uncategorizedCards = allCards.filter(card =>
    !allCategories.some(category => category.id === card.categoryId)
  );
  if (uncategorizedCards.length) {
    cardsContainer.appendChild(createCategorySection('Otros espacios', uncategorizedCards, sectionCount));
    sectionCount += 1;
  }

  catalogEmpty.classList.toggle('hidden', sectionCount > 0);
}

function createCategorySection(name, cards, index) {
  const section = document.createElement('section');
  section.className = 'category-section';
  section.setAttribute('aria-labelledby', `category-title-${index}`);

  const heading = document.createElement('header');
  heading.className = 'category-heading';

  const headingCopy = document.createElement('div');
  const eyebrow = document.createElement('span');
  eyebrow.className = 'category-eyebrow';
  eyebrow.textContent = `APARTADO ${String(index + 1).padStart(2, '0')}`;

  const title = document.createElement('h3');
  title.id = `category-title-${index}`;
  title.textContent = name;
  headingCopy.append(eyebrow, title);

  const count = document.createElement('span');
  count.className = 'category-count';
  count.textContent = `${cards.length} ${cards.length === 1 ? 'tarjeta' : 'tarjetas'}`;
  heading.append(headingCopy, count);
  section.appendChild(heading);

  if (cards.length) {
    const grid = document.createElement('div');
    grid.className = 'cards-grid';
    cards.forEach(card => grid.appendChild(createCardElement(card, name)));
    section.appendChild(grid);
  } else {
    const empty = document.createElement('p');
    empty.className = 'category-empty';
    empty.textContent = 'Estamos preparando contenido para este apartado.';
    section.appendChild(empty);
  }

  return section;
}

function createCardElement(card, categoryName) {
  const element = document.createElement('div');
  element.className = 'card';
  element.tabIndex = 0;
  element.setAttribute('role', 'button');
  element.setAttribute('aria-label', `Ver detalles de ${card.title || 'este espacio'}`);

  const visual = document.createElement('div');
  visual.className = 'card-visual';

  const placeholder = document.createElement('span');
  placeholder.className = 'card-image-placeholder';
  placeholder.innerHTML = '<i class="fa-regular fa-image" aria-hidden="true"></i>';
  visual.appendChild(placeholder);

  const imagePath = normalizeImagePath(card.coverImage);
  if (imagePath) {
    const image = document.createElement('img');
    image.className = 'card-cover';
    image.alt = card.title || '';
    image.loading = 'lazy';
    image.decoding = 'async';
    visual.classList.add('is-loading');
    image.addEventListener('load', () => {
      visual.classList.remove('is-loading');
      visual.classList.add('has-image');
    });
    image.addEventListener('error', () => {
      if (fallbackToOriginalImage(image)) return;
      visual.classList.remove('is-loading');
      visual.classList.add('image-unavailable');
      visual.classList.remove('has-image');
    });
    setOptimizedImageSource(image, imagePath);
    visual.appendChild(image);
  } else {
    visual.classList.add('image-unavailable');
  }

  const categoryBadge = document.createElement('span');
  categoryBadge.className = 'card-category-badge';
  categoryBadge.textContent = categoryName || 'Golden Garden';

  const arrow = document.createElement('span');
  arrow.className = 'card-visual-arrow';
  arrow.innerHTML = '<i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>';
  visual.append(categoryBadge, arrow);

  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('h4');
  title.textContent = card.title || '';
  const subtitle = document.createElement('p');
  subtitle.textContent = card.subtitle || '';
  const more = document.createElement('span');
  more.className = 'card-more';
  more.innerHTML = 'Descubrir espacio <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>';
  body.append(title, subtitle, more);

  element.append(visual, body);
  const openDetails = () => openCardDetail(card);
  element.addEventListener('click', openDetails);
  element.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openDetails();
    }
  });
  return element;
}

function openCardDetail(card) {
  const category = allCategories.find(item => item.id === card.categoryId);
  const blocks = Array.isArray(card.blocks) ? card.blocks : [];
  const imageCandidates = [];

  if (card.coverImage) {
    imageCandidates.push({ src: card.coverImage, caption: '' });
  }
  blocks.forEach(block => {
    if (block.type === 'image' && block.value) {
      imageCandidates.push({ src: block.value, caption: block.caption || '' });
    }
  });

  const seenImages = new Set();
  const slides = [];
  imageCandidates.forEach(image => {
    const src = normalizeImagePath(image.src);
    if (!src || seenImages.has(src)) return;
    seenImages.add(src);
    slides.push({ ...image, src });
  });

  const modal = document.createElement('div');
  modal.className = 'card-detail-modal';
  modal.tabIndex = -1;
  modal.innerHTML = `
    <article class="card-detail-inner" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <button type="button" class="close-detail" aria-label="Cerrar detalles">&times;</button>
      <div class="detail-gallery"></div>
      <div class="detail-body">
        <span class="detail-category"></span>
        <h2 id="detail-title"></h2>
        <p class="detail-subtitle"></p>
        <div class="detail-content"></div>
      </div>
    </article>
  `;

  const gallery = modal.querySelector('.detail-gallery');
  if (slides.length) {
    const image = document.createElement('img');
    image.className = 'detail-image';
    image.loading = 'eager';
    image.decoding = 'async';
    image.addEventListener('error', () => {
      if (fallbackToOriginalImage(image)) return;
      gallery.classList.remove('detail-gallery-loading');
      gallery.classList.add('detail-gallery-unavailable');
    });
    image.addEventListener('load', () => {
      gallery.classList.remove('detail-gallery-loading', 'detail-gallery-unavailable');
      image.classList.add('is-loaded');
    });
    gallery.appendChild(image);

    const caption = document.createElement('p');
    caption.className = 'detail-image-caption';
    gallery.appendChild(caption);

    const counter = document.createElement('span');
    counter.className = 'detail-counter';
    counter.setAttribute('aria-live', 'polite');
    gallery.appendChild(counter);

    let activeSlide = 0;
    const indicators = document.createElement('div');
    indicators.className = 'detail-indicators';

    const showSlide = index => {
      activeSlide = (index + slides.length) % slides.length;
      const slide = slides[activeSlide];
      image.classList.remove('is-loaded');
      gallery.classList.add('detail-gallery-loading');
      image.alt = slide.caption || card.title || '';
      setOptimizedImageSource(image, slide.src);
      caption.textContent = slide.caption;
      caption.hidden = !slide.caption;
      counter.textContent = `${activeSlide + 1} / ${slides.length}`;
      indicators.querySelectorAll('button').forEach((button, buttonIndex) => {
        button.classList.toggle('active', buttonIndex === activeSlide);
        button.setAttribute('aria-current', buttonIndex === activeSlide ? 'true' : 'false');
      });
    };

    if (slides.length > 1) {
      const previous = document.createElement('button');
      previous.type = 'button';
      previous.className = 'detail-arrow detail-previous';
      previous.setAttribute('aria-label', 'Ver imagen anterior');
      previous.innerHTML = '<i class="fa-solid fa-chevron-left" aria-hidden="true"></i>';
      previous.addEventListener('click', () => showSlide(activeSlide - 1));

      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'detail-arrow detail-next';
      next.setAttribute('aria-label', 'Ver imagen siguiente');
      next.innerHTML = '<i class="fa-solid fa-chevron-right" aria-hidden="true"></i>';
      next.addEventListener('click', () => showSlide(activeSlide + 1));

      slides.forEach((slide, index) => {
        const indicator = document.createElement('button');
        indicator.type = 'button';
        indicator.className = 'detail-indicator';
        indicator.setAttribute('aria-label', `Mostrar imagen ${index + 1}`);
        indicator.addEventListener('click', () => showSlide(index));
        indicators.appendChild(indicator);
      });
      gallery.append(previous, next, indicators);
    }

    showSlide(0);
  } else {
    gallery.classList.add('detail-gallery-empty');
    gallery.innerHTML = '<i class="fa-regular fa-image" aria-hidden="true"></i><span>Sin imágenes adicionales</span>';
  }

  modal.querySelector('.detail-category').textContent = category ? category.name : 'Golden Garden';
  modal.querySelector('#detail-title').textContent = card.title || 'Detalles del espacio';
  const subtitle = modal.querySelector('.detail-subtitle');
  subtitle.textContent = card.subtitle || '';
  subtitle.hidden = !card.subtitle;

  const content = modal.querySelector('.detail-content');
  blocks.forEach(block => {
    if (block.type === 'image') return;

    const item = document.createElement('div');
    item.className = 'detail-block';
    if (block.type === 'heading') {
      const heading = document.createElement('h3');
      heading.textContent = block.value || '';
      item.appendChild(heading);
    } else if (block.type === 'paragraph') {
      const paragraph = document.createElement('p');
      paragraph.textContent = block.value || '';
      item.appendChild(paragraph);
    } else if (block.type === 'video' && block.value) {
      const video = document.createElement('iframe');
      video.src = block.value;
      video.title = `Video de ${card.title || 'Golden Garden'}`;
      video.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      video.allowFullscreen = true;
      video.loading = 'lazy';
      item.appendChild(video);
    } else {
      return;
    }
    content.appendChild(item);
  });

  const previousFocus = document.activeElement;
  const previousOverflow = document.body.style.overflow;
  const closeModal = () => {
    modal.remove();
    document.body.style.overflow = previousOverflow;
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  };

  modal.querySelector('.close-detail').addEventListener('click', closeModal);
  modal.addEventListener('click', event => {
    if (event.target === modal) closeModal();
  });
  modal.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeModal();
    if (slides.length > 1 && event.key === 'ArrowLeft') {
      modal.querySelector('.detail-previous').click();
    }
    if (slides.length > 1 && event.key === 'ArrowRight') {
      modal.querySelector('.detail-next').click();
    }
  });

  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
  modal.querySelector('.close-detail').focus();
}

// Navegación
const header = document.getElementById('header');
const menuLinks = document.querySelectorAll('.menu a');

window.addEventListener('scroll', () => {
  if (window.scrollY > 50) header.classList.add('scrolled');
  else header.classList.remove('scrolled');

  const sections = document.querySelectorAll('section[id], main[id]');
  let current = '';
  sections.forEach(section => {
    const top = section.offsetTop - 150;
    if (window.scrollY >= top) current = section.id;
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
  link.addEventListener('click', () => {
    if (window.innerWidth <= 768) menu.classList.remove('active');
  });
});

// Formulario contacto
document.getElementById('contact-form').addEventListener('submit', event => {
  event.preventDefault();
  const formData = new FormData(event.target);
  const body = `Nombre: ${formData.get('nombre')}%0A Correo: ${formData.get('correo')}%0A Teléfono: ${formData.get('telefono')}%0A Tipo: ${formData.get('tipo_solicitud')}%0A Mensaje: ${formData.get('mensaje')}`;
  window.location.href = `mailto:goldengarden@gmail.com?subject=Consulta desde web&body=${body}`;
});

loadCategoriesAndCards();
