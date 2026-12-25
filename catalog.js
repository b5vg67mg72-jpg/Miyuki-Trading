const catalogEmail = 'yoichi.maegawa@gmail.com';
const catalogEmailCopy = 'maegawajehian@gmail.com';
const categories = ['hobby', 'matcha', 'japanese-knives', 'lamb'];
const categoryNames = { hobby: 'Hobby Products', matcha: 'Matcha', 'japanese-knives': 'Japanese Knives', lamb: 'Lamb' };
const cart = new Map();
let catalogProducts = [];
let page = 1;
const pageSize = 18;
const normalize = value => String(value || '').normalize('NFKC').toLowerCase();

const showSelectedCategory = () => {
  const requested = location.hash.slice(1);
  if (requested === 'order-summary') return;
  const active = categories.includes(requested) ? requested : 'hobby';
  document.querySelectorAll('.catalog-category').forEach(section => {
    section.hidden = section.dataset.category !== active;
    section.classList.toggle('is-active', !section.hidden);
  });
  document.querySelectorAll('.catalog-header nav a').forEach(link => {
    link.setAttribute('aria-current', link.getAttribute('href') === `#${active}` ? 'page' : 'false');
  });
  document.title = `${categoryNames[active]} Catalog | Miyuki Trading`;
};

const renderEmpty = grid => {
  grid.replaceChildren();
  const message = document.createElement('p');
  message.className = 'catalog-empty';
  message.textContent = 'New products coming soon. Contact us for enquiries.';
  grid.append(message);
};

const addToCart = product => {
  const current = cart.get(product.id);
  cart.set(product.id, { product, quantity: current ? current.quantity + 1 : 1 });
  renderCart();
};

const renderProducts = () => {
  const words = normalize(document.querySelector('#product-search').value).trim().split(/\s+/).filter(Boolean);
  const collection = document.querySelector('#collection-filter').value;
  const found = catalogProducts.filter(product =>
    (collection === 'all' || product.collection === collection) &&
    words.every(word => normalize([product.name, product.code, product.series, product.collectionName, product.searchName].join(' ')).includes(word))
  );
  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  page = Math.min(page, pages);
  const start = (page - 1) * pageSize;
  document.querySelector('#product-count').textContent = found.length
    ? `${start + 1}–${Math.min(start + pageSize, found.length)} of ${found.length} products`
    : 'No matching products. Try another name or product code.';
  const grid = document.querySelector('[data-product-grid="hobby"]');
  grid.replaceChildren();
  found.slice(start, start + pageSize).forEach(product => {
    const card = document.querySelector('#product-card-template').content.firstElementChild.cloneNode(true);
    const image = card.querySelector('img');
    image.src = product.image;
    image.alt = product.imageAlt || product.name;
    image.loading = 'lazy';
    card.querySelector('.product-code').textContent = `${product.collectionName} · ${product.code}`;
    card.querySelector('h3').textContent = product.name;
    card.querySelector('.product-description').textContent = product.description || '';
    card.querySelector('button').addEventListener('click', () => addToCart(product));
    grid.append(card);
  });
  const nav = document.querySelector('#product-pagination');
  nav.replaceChildren();
  nav.hidden = pages <= 1;
  const addPageButton = (label, target, disabled = false) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = label; button.disabled = disabled;
    if (label === String(page)) button.setAttribute('aria-current', 'page');
    button.setAttribute('aria-label', /^\d+$/.test(label) ? `Page ${label}` : `${label} page`);
    button.addEventListener('click', () => { page = target; renderProducts(); document.querySelector('.catalog-controls').scrollIntoView({block: 'start'}); });
    nav.append(button);
  };
  addPageButton('Previous', page - 1, page === 1);
  for (let number = 1; number <= pages; number++) addPageButton(String(number), number);
  addPageButton('Next', page + 1, page === pages);
};

const renderCart = () => {
  const items = [...cart.values()];
  const container = document.querySelector('#order-items');
  document.querySelector('#header-cart-count').textContent = items.reduce((sum, item) => sum + item.quantity, 0);
  container.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('p'); empty.className = 'order-empty';
    empty.textContent = 'Add products, then choose your quantities and email your order to Miyuki Trading.';
    container.append(empty);
  }
  items.forEach(({ product, quantity }) => {
    const line = document.createElement('div'); line.className = 'order-line';
    const text = document.createElement('strong'); text.textContent = product.name;
    const code = document.createElement('span'); code.className = 'order-code'; code.textContent = product.code;
    const controls = document.createElement('div'); controls.className = 'quantity-controls';
    const decrease = document.createElement('button'); decrease.type = 'button'; decrease.textContent = '−';
    decrease.setAttribute('aria-label', `Decrease quantity for ${product.name}`); decrease.disabled = quantity <= 1;
    const label = document.createElement('label'); label.textContent = 'Qty';
    const input = document.createElement('input'); input.type = 'number'; input.min = '1'; input.step = '1'; input.value = quantity;
    input.setAttribute('aria-label', `Quantity for ${product.name}`);
    const updateQuantity = value => {
      if (!Number.isSafeInteger(value) || value < 1) { input.value = cart.get(product.id).quantity; return; }
      cart.set(product.id, { product, quantity: value }); renderCart();
    };
    input.addEventListener('input', () => {
      const value = Number(input.value);
      if (Number.isSafeInteger(value) && value >= 1) {
        cart.set(product.id, { product, quantity: value });
        decrease.disabled = value <= 1;
        updateOrderLinks();
      }
    });
    input.addEventListener('change', () => updateQuantity(Number(input.value)));
    input.addEventListener('blur', () => { input.value = cart.get(product.id)?.quantity || 1; });
    decrease.addEventListener('click', () => updateQuantity(cart.get(product.id).quantity - 1));
    const increase = document.createElement('button'); increase.type = 'button'; increase.textContent = '+';
    increase.setAttribute('aria-label', `Increase quantity for ${product.name}`);
    increase.addEventListener('click', () => updateQuantity(cart.get(product.id).quantity + 1));
    label.append(input); controls.append(decrease, label, increase);
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${product.name}`);
    remove.addEventListener('click', () => { cart.delete(product.id); renderCart(); });
    line.append(text, code, controls, remove); container.append(line);
  });
  updateOrderLinks();
};

const updateOrderLinks = () => {
  const items = [...cart.values()];
  document.querySelector('#header-cart-count').textContent = items.reduce((sum, item) => sum + item.quantity, 0);
  document.querySelector('#order-button').disabled = !items.length;
  document.querySelector('#order-mailto').disabled = !items.length;
};

const orderDate = new Date();
document.querySelector('#order-date').value = `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, '0')}-${String(orderDate.getDate()).padStart(2, '0')}`;
document.querySelector('#order-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!event.currentTarget.reportValidity() || !cart.size) return;
  const senderName = document.querySelector('#sender-name').value.trim();
  const senderEmail = document.querySelector('#sender-email').value.trim();
  if (!senderName) { document.querySelector('#sender-name').focus(); return; }
  const date = document.querySelector('#order-date').value;
  const lines = [...cart.values()].map(({ product, quantity }) => `- ${product.name} (${product.code}) — Quantity: ${quantity}`);
  const subject = `Miyuki Trading order request — ${date} — ${senderName}`;
  const body = `Hello Miyuki Trading,\n\nI would like to place the following order:\n\nOrder date: ${date}\nSender name: ${senderName}\nSender email: ${senderEmail}\n\n${lines.join('\n')}\n\nPlease confirm availability, delivery costs and the final total.\n\nDelivery address: \nPhone (optional): \nNotes: \n\nThank you,\n${senderName}`;
  if (event.submitter?.value === 'mailto') {
    location.href = `mailto:${catalogEmail}?${new URLSearchParams({ cc: catalogEmailCopy, subject, body }).toString().replace(/\+/g, '%20')}`;
  } else {
    const gmail = new URL('https://mail.google.com/mail/');
    gmail.search = new URLSearchParams({ view: 'cm', fs: '1', to: catalogEmail, cc: catalogEmailCopy, su: subject, body });
    window.open(gmail.href, '_blank', 'noopener');
  }
});

['#product-search', '#collection-filter'].forEach(selector => {
  document.querySelector(selector).addEventListener(selector === '#product-search' ? 'input' : 'change', () => { page = 1; renderProducts(); });
});
const hikarmoryCatalogBase = 'https://b5vg67mg72-jpg.github.io/HikarmoryToyShop/';
const sharedCollections = [
  { file: 'gunpla-products.json', collection: 'gunpla', collectionName: 'Gunpla Kits' },
  { file: 'figure-products.json', collection: 'figure', collectionName: 'Figures' },
  { file: 'tamiya-products.json', collection: 'tamiya', collectionName: 'Tamiya' },
  { file: 'beyblade-products.json', collection: 'beyblade', collectionName: 'Beyblade' },
  { file: 'others-products.json', collection: 'others', collectionName: 'Others' }
];

Promise.all(sharedCollections.map(async source => {
  const url = new URL(source.file, hikarmoryCatalogBase);
  url.searchParams.set('sync', Date.now().toString());
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Unable to load ${source.file}.`);
  const products = await response.json();
  if (!Array.isArray(products)) throw new Error(`Invalid catalog: ${source.file}.`);
  return products.map(product => ({
    id: `${source.collection}-${product.id}`,
    category: 'hobby',
    collection: source.collection,
    collectionName: source.collectionName,
    code: product.sku || product.id,
    name: product.name,
    description: `${product.price == null ? '' : `₱${Number(product.price).toLocaleString('en-PH')} · `}${Number(product.stock) > 0 ? `In stock: ${product.stock}` : 'Out of stock'}`,
    series: product.series || product.japaneseSeries || '',
    image: new URL(product.image, hikarmoryCatalogBase).href,
    imageAlt: product.name,
    searchName: product.japaneseName || ''
  }));
})).then(collections => {
  catalogProducts = collections.flat();
  renderProducts();
  categories.filter(category => category !== 'hobby').forEach(category => renderEmpty(document.querySelector(`[data-product-grid="${category}"]`)));
}).catch(() => {
  document.querySelector('#product-count').textContent = 'The catalog could not be loaded. Please refresh or contact Miyuki Trading.';
});
renderCart();
showSelectedCategory();
window.addEventListener('hashchange', showSelectedCategory);
