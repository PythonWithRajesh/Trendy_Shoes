/**
 * LISTED SHOES MARKETPLACE
 * Layout and filters matched to listedwines.com/marketplace.
 */
(function () {
  'use strict';

  const state = {
    search: '',
    categories: [],
    size: '',
    gender: '',
    brand: '',
    seller: '',
    year: '',
    lowestPrice: false,
    showSoldOut: false,
    sortBy: 'newest',
    currentPage: 1,
    itemsPerPage: 20
  };

  const optionCache = {
    categories: [],
    sizes: [],
    genders: [],
    brands: [],
    sellers: [],
    years: []
  };

  document.addEventListener('DOMContentLoaded', function () {
    if (!document.getElementById('marketplace-products-grid')) return;
    if (window.Store && typeof window.Store.init === 'function') window.Store.init();
    collectOptions();
    parseUrlParams();
    renderStaticFilters();
    bindEvents();
    renderFeatured();
    filterAndRender();
  });

  function allProducts() {
    return (window.Store && window.Store.getProducts()) || window.DEMO_PRODUCTS || [];
  }

  function sellerName(product) {
    if (product.seller && typeof product.seller === 'object') return product.seller.name || 'Listed Shop';
    return product.seller || 'Listed Shop';
  }

  function collectOptions() {
    const products = allProducts();
    const cats = new Set();
    const sizes = new Set();
    const genders = new Set();
    const brands = new Set();
    const sellers = new Set();
    const years = new Set();

    products.forEach((p) => {
      if (p.category) cats.add(p.category);
      (p.availableSizes || p.sizes || []).forEach((s) => sizes.add(String(s)));
      if (p.gender) genders.add(p.gender);
      if (p.brand) brands.add(p.brand);
      sellers.add(sellerName(p));
      if (p.releaseYear) years.add(String(p.releaseYear));
    });

    optionCache.categories = Array.from(cats).sort();
    optionCache.sizes = Array.from(sizes).sort((a, b) => Number(a) - Number(b));
    optionCache.genders = Array.from(genders).sort();
    optionCache.brands = Array.from(brands).sort();
    optionCache.sellers = Array.from(sellers).sort();
    optionCache.years = Array.from(years).sort((a, b) => Number(b) - Number(a));
  }

  function parseUrlParams() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('search') || params.get('q')) state.search = params.get('search') || params.get('q') || '';
    if (params.get('brand')) state.brand = params.get('brand');
    if (params.get('category')) state.categories = [params.get('category')];
    if (params.get('sort')) state.sortBy = params.get('sort');
    if (params.get('filter') === 'deals') state.lowestPrice = true;
  }

  function renderStaticFilters() {
    const catBox = document.getElementById('filter-categories-list');
    if (catBox) {
      catBox.innerHTML = optionCache.categories.map((cat) => `
        <label class="lw-check">
          <input type="checkbox" class="filter-cat-cb" value="${escapeHtml(cat)}" ${state.categories.includes(cat) ? 'checked' : ''}>
          <span>${escapeHtml(cat)}</span>
        </label>
      `).join('');
    }

    const sizeSelect = document.getElementById('filter-size-select');
    if (sizeSelect) {
      sizeSelect.innerHTML = '<option value="">All sizes</option>' +
        optionCache.sizes.map((s) => `<option value="${s}" ${state.size === s ? 'selected' : ''}>UK ${s}</option>`).join('');
    }

    const yearSelect = document.getElementById('filter-year-select');
    if (yearSelect) {
      yearSelect.innerHTML = '<option value="">All years</option>' +
        optionCache.years.map((y) => `<option value="${y}" ${state.year === y ? 'selected' : ''}>${y}</option>`).join('');
    }

    const searchInput = document.getElementById('marketplace-search-input');
    if (searchInput) searchInput.value = state.search;

    const sortSelect = document.getElementById('marketplace-sort-select');
    if (sortSelect) sortSelect.value = state.sortBy;

    const brandInput = document.getElementById('filter-brand-input');
    if (brandInput) brandInput.value = state.brand;

    const genderInput = document.getElementById('filter-gender-input');
    if (genderInput) genderInput.value = state.gender;

    const sellerInput = document.getElementById('filter-seller-input');
    if (sellerInput) sellerInput.value = state.seller;

    const lowest = document.getElementById('filter-lowest-price');
    if (lowest) lowest.checked = state.lowestPrice;

    const soldOut = document.getElementById('filter-show-sold-out');
    if (soldOut) soldOut.checked = state.showSoldOut;
  }

  function bindEvents() {
    const searchInput = document.getElementById('marketplace-search-input');
    if (searchInput) {
      let t;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(t);
        t = setTimeout(() => {
          state.search = e.target.value.trim();
          state.currentPage = 1;
          filterAndRender(true);
        }, 160);
      });
    }

    const sortSelect = document.getElementById('marketplace-sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        state.sortBy = e.target.value;
        state.currentPage = 1;
        filterAndRender(true);
      });
    }

    document.addEventListener('change', (e) => {
      if (e.target.classList.contains('filter-cat-cb')) {
        const val = e.target.value;
        if (e.target.checked) state.categories.push(val);
        else state.categories = state.categories.filter((c) => c !== val);
        state.currentPage = 1;
        filterAndRender(true);
      }
    });

    const sizeSelect = document.getElementById('filter-size-select');
    if (sizeSelect) {
      sizeSelect.addEventListener('change', (e) => {
        state.size = e.target.value;
        state.currentPage = 1;
        filterAndRender(true);
      });
    }

    const yearSelect = document.getElementById('filter-year-select');
    if (yearSelect) {
      yearSelect.addEventListener('change', (e) => {
        state.year = e.target.value;
        state.currentPage = 1;
        filterAndRender(true);
      });
    }

    const lowest = document.getElementById('filter-lowest-price');
    if (lowest) {
      lowest.addEventListener('change', (e) => {
        state.lowestPrice = e.target.checked;
        state.currentPage = 1;
        filterAndRender(true);
      });
    }

    const soldOut = document.getElementById('filter-show-sold-out');
    if (soldOut) {
      soldOut.addEventListener('change', (e) => {
        state.showSoldOut = e.target.checked;
        state.currentPage = 1;
        filterAndRender(true);
      });
    }

    setupTypeahead('filter-gender-input', 'filter-gender-suggest', optionCache.genders, 'gender');
    setupTypeahead('filter-brand-input', 'filter-brand-suggest', optionCache.brands, 'brand');
    setupTypeahead('filter-seller-input', 'filter-seller-suggest', optionCache.sellers, 'seller');

    const mobileBtn = document.getElementById('mobile-filter-drawer-btn');
    const sidebar = document.getElementById('lw-filters');
    if (mobileBtn && sidebar) {
      mobileBtn.addEventListener('click', () => sidebar.classList.toggle('is-open'));
    }

    const news = document.getElementById('lw-news');
    const hideNews = document.getElementById('lw-news-hide');
    if (hideNews && news) {
      hideNews.addEventListener('click', () => { news.style.display = 'none'; });
    }

    const newsForm = document.getElementById('lw-news-form');
    if (newsForm) {
      newsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (window.showToast) window.showToast('You are subscribed to new shoe drops.', 'success');
        newsForm.reset();
      });
    }

  }

  function setupTypeahead(inputId, suggestId, options, key) {
    const input = document.getElementById(inputId);
    const box = document.getElementById(suggestId);
    if (!input || !box) return;

    const close = () => { box.hidden = true; box.innerHTML = ''; };

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      state[key] = input.value.trim();
      state.currentPage = 1;
      filterAndRender(true);

      const matches = options.filter((o) => o.toLowerCase().includes(q)).slice(0, 12);
      if (!q || matches.length === 0) {
        close();
        return;
      }
      box.hidden = false;
      box.innerHTML = matches.map((o) => `<button type="button" data-value="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join('');
    });

    input.addEventListener('focus', () => {
      if (input.value.trim()) input.dispatchEvent(new Event('input'));
    });

    box.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      input.value = btn.dataset.value;
      state[key] = btn.dataset.value;
      state.currentPage = 1;
      close();
      filterAndRender(true);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest(`#${inputId}`) && !e.target.closest(`#${suggestId}`)) close();
    });
  }

  function applyFilters(items) {
    if (state.search) {
      const q = state.search.toLowerCase();
      items = items.filter((p) =>
        [p.name, p.brand, p.model, p.sku, p.colorway, p.category, sellerName(p)]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      );
    }

    if (state.categories.length) {
      items = items.filter((p) => state.categories.includes(p.category));
    }

    if (state.size) {
      items = items.filter((p) => (p.availableSizes || p.sizes || []).map(String).includes(state.size));
    }

    if (state.gender) {
      const g = state.gender.toLowerCase();
      items = items.filter((p) => (p.gender || '').toLowerCase().includes(g));
    }

    if (state.brand) {
      const b = state.brand.toLowerCase();
      items = items.filter((p) => (p.brand || '').toLowerCase().includes(b));
    }

    if (state.seller) {
      const s = state.seller.toLowerCase();
      items = items.filter((p) => sellerName(p).toLowerCase().includes(s));
    }

    if (state.year) {
      items = items.filter((p) => String(p.releaseYear) === state.year);
    }

    if (state.lowestPrice) {
      items = items.filter((p) => Number(p.sellingPrice) <= Number(p.retailPrice || p.sellingPrice));
    }

    if (!state.showSoldOut) {
      items = items.filter((p) => (p.stock || 0) > 0);
    }

    if (state.sortBy === 'price') items.sort((a, b) => a.sellingPrice - b.sellingPrice);
    else if (state.sortBy === 'price-desc') items.sort((a, b) => b.sellingPrice - a.sellingPrice);
    else if (state.sortBy === 'name') items.sort((a, b) => a.name.localeCompare(b.name));
    else if (state.sortBy === 'name-desc') items.sort((a, b) => b.name.localeCompare(a.name));
    else if (state.sortBy === 'year') items.sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0));
    else items.sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0) || String(b.id).localeCompare(String(a.id)));

    return items;
  }

  function renderFeatured() {
    const grid = document.getElementById('marketplace-featured-grid');
    if (!grid) return;
    const featured = allProducts().filter((p) => p.isFeatured).slice(0, 5);
    const fallback = featured.length ? featured : allProducts().slice(0, 5);
    grid.innerHTML = fallback.map((p) => renderCard(p, true)).join('');
  }

  function renderActiveFilters() {
    const bar = document.getElementById('marketplace-active-filters');
    if (!bar) return;

    const chips = [];
    if (state.search) {
      chips.push({ label: `Search: "${state.search}"`, key: 'search' });
    }
    state.categories.forEach((cat) => {
      chips.push({ label: `Category: ${cat}`, key: 'category', val: cat });
    });
    if (state.size) {
      chips.push({ label: `Size: UK ${state.size}`, key: 'size' });
    }
    if (state.brand) {
      chips.push({ label: `Brand: ${state.brand}`, key: 'brand' });
    }
    if (state.gender) {
      chips.push({ label: `Gender: ${state.gender}`, key: 'gender' });
    }
    if (state.seller) {
      chips.push({ label: `Seller: ${state.seller}`, key: 'seller' });
    }
    if (state.year) {
      chips.push({ label: `Year: ${state.year}`, key: 'year' });
    }
    if (state.lowestPrice) {
      chips.push({ label: 'Best Deals (Under Retail)', key: 'lowestPrice' });
    }
    if (state.showSoldOut) {
      chips.push({ label: 'Include Sold Out', key: 'showSoldOut' });
    }

    if (!chips.length) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }

    bar.style.display = 'flex';
    bar.innerHTML = `
      <span class="lw-active-filters-label">Active:</span>
      ${chips.map((c) => `
        <span class="lw-filter-chip">
          ${escapeHtml(c.label)}
          <button type="button" class="lw-remove-chip" data-key="${c.key}" ${c.val ? `data-val="${escapeHtml(c.val)}"` : ''} aria-label="Remove filter">&times;</button>
        </span>
      `).join('')}
      <button type="button" class="lw-filter-clear-all" id="lw-chips-clear-all">Clear All</button>
    `;

    // Chip remove event handlers
    bar.querySelectorAll('.lw-remove-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.key;
        const v = btn.dataset.val;
        if (k === 'category' && v) {
          state.categories = state.categories.filter((c) => c !== v);
          document.querySelectorAll('.filter-cat-cb').forEach((cb) => {
            if (cb.value === v) cb.checked = false;
          });
        } else if (k === 'search') {
          state.search = '';
          const sIn = document.getElementById('marketplace-search-input');
          if (sIn) sIn.value = '';
        } else if (k === 'size') {
          state.size = '';
          const sz = document.getElementById('filter-size-select');
          if (sz) sz.value = '';
        } else if (k === 'brand') {
          state.brand = '';
          const bIn = document.getElementById('filter-brand-input');
          if (bIn) bIn.value = '';
        } else if (k === 'gender') {
          state.gender = '';
          const gIn = document.getElementById('filter-gender-input');
          if (gIn) gIn.value = '';
        } else if (k === 'seller') {
          state.seller = '';
          const selIn = document.getElementById('filter-seller-input');
          if (selIn) selIn.value = '';
        } else if (k === 'year') {
          state.year = '';
          const yIn = document.getElementById('filter-year-select');
          if (yIn) yIn.value = '';
        } else if (k === 'lowestPrice') {
          state.lowestPrice = false;
          const lCb = document.getElementById('filter-lowest-price');
          if (lCb) lCb.checked = false;
        } else if (k === 'showSoldOut') {
          state.showSoldOut = false;
          const soCb = document.getElementById('filter-show-sold-out');
          if (soCb) soCb.checked = false;
        }
        state.currentPage = 1;
        filterAndRender();
      });
    });

    const clearAllBtn = document.getElementById('lw-chips-clear-all');
    if (clearAllBtn) clearAllBtn.addEventListener('click', resetFilters);
  }

  function getSkeletonCardsHtml(count) {
    let html = '';
    const total = count || 10;
    for (let i = 0; i < total; i++) {
      html += `
        <div class="lw-card-skeleton">
          <div class="lw-skel-media"></div>
          <div class="lw-skel-body">
            <div class="lw-skel-line" style="width: 78%; height: 16px;"></div>
            <div class="lw-skel-line" style="width: 45%; height: 18px; margin-top: 4px;"></div>
            <div class="lw-skel-line" style="width: 55%; height: 12px; margin-top: 6px;"></div>
          </div>
        </div>
      `;
    }
    return html;
  }

  function filterAndRender(showSkeleton = false) {
    renderActiveFilters();
    const items = applyFilters(allProducts().slice());
    const counter = document.getElementById('marketplace-results-count');

    const totalPages = Math.ceil(items.length / state.itemsPerPage) || 1;
    if (state.currentPage > totalPages) state.currentPage = 1;
    const start = (state.currentPage - 1) * state.itemsPerPage;
    const pageItems = items.slice(start, start + state.itemsPerPage);

    const grid = document.getElementById('marketplace-products-grid');
    if (!grid) return;

    function renderFinal() {
      if (counter) counter.textContent = `${items.length} shoe${items.length === 1 ? '' : 's'}`;
      if (!pageItems.length) {
        grid.innerHTML = `
          <div class="lw-empty" style="padding: 48px 24px; text-align: center; border: 1.5px dashed #ded8cc; border-radius: 12px; background: #ffffff;">
            <div style="font-size: 38px; margin-bottom: 12px;">👟🔍</div>
            <h3 style="font-size: 20px; font-weight: 800; color: #1c241e; margin-bottom: 6px;">No Matching Footwear Found</h3>
            <p style="font-size: 13.5px; color: #6d746e; max-width: 440px; margin: 0 auto 20px auto; line-height: 1.6;">
              We couldn't find any collectible sneakers matching your selected filters. Try clearing some filters or searching for another silhouette.
            </p>
            <button type="button" id="lw-clear-filters" style="background: #1b241d; color: #ffffff; padding: 10px 22px; border-radius: 8px; font-weight: 700; cursor: pointer; border: none; font-size: 13px;">
              Reset All Filters & View All Shoes
            </button>
          </div>
        `;
        const clearBtn = document.getElementById('lw-clear-filters');
        if (clearBtn) clearBtn.addEventListener('click', resetFilters);
      } else {
        grid.innerHTML = pageItems.map((p) => renderCard(p, false)).join('');
      }
      renderPagination(totalPages);
    }

    if (showSkeleton) {
      grid.innerHTML = getSkeletonCardsHtml(Math.min(pageItems.length || 10, 10));
      setTimeout(renderFinal, 120);
    } else {
      renderFinal();
    }
  }

  function renderCard(product, featured) {
    const img = (product.images && product.images[0]) || '/static/images/shoe-placeholder.png';
    const year = product.releaseYear || '';
    const producer = product.brand || sellerName(product);
    const price = window.formatINR ? window.formatINR(product.sellingPrice) : `₹${product.sellingPrice}`;
    const firstSize = (product.availableSizes && product.availableSizes[0]) || (product.sizes && product.sizes[0]) || 8;
    const count = product.stock || 1;
    const mark = sellerName(product);
    const vert = featured && (product.badge === 'Grail' || product.badge === 'Trending' || product.isTrending) ? 'Top pick' : '';
    const isNew = product.isNewArrival || product.badge === 'New';
    const sizeLabel = `UK ${firstSize}`;
    const langMatch = window.location.pathname.match(/^\/([a-z]{2})\//i);
    const lang = langMatch ? langMatch[1] : 'en';
    const productUrl = `/${lang}/product/?id=${encodeURIComponent(product.id)}`;

    return `
      <a class="lw-card${featured ? ' is-featured' : ''}" href="${productUrl}">
        <div class="lw-card-media">
          ${featured && vert ? `<span class="lw-vert-tag">${vert}</span>` : `<span class="lw-seller-mark">${escapeHtml(mark)}</span>`}
          ${!featured && isNew ? `<span class="lw-pill">New</span>` : ''}
          ${!featured ? `<span class="lw-size-pill">${sizeLabel}</span>` : ''}
          <img src="${img}" alt="${escapeHtml(product.name)}" loading="lazy" />
        </div>
        <div class="lw-card-body">
          <div class="lw-card-row">
            <h3 class="lw-card-title">${escapeHtml(product.name)}</h3>
            <div class="lw-card-price">${price}</div>
          </div>
          <div class="lw-card-meta">
            <span>${year ? year + ' · ' : ''}${escapeHtml(producer)}</span>
            <button type="button" class="lw-cart-count product-quick-add" data-id="${product.id}" data-size="${firstSize}" aria-label="Add to cart">${count}</button>
          </div>
        </div>
      </a>
    `;
  }

  function renderPagination(totalPages) {
    const nav = document.getElementById('marketplace-pagination');
    if (!nav) return;
    if (totalPages <= 1) {
      nav.innerHTML = '';
      return;
    }
    let html = '';
    for (let p = 1; p <= totalPages; p++) {
      html += `<button type="button" class="${p === state.currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`;
    }
    nav.innerHTML = html;
    nav.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.currentPage = Number(btn.dataset.page);
        filterAndRender();
        const grid = document.getElementById('marketplace-products-grid');
        if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function resetFilters() {
    state.search = '';
    state.categories = [];
    state.size = '';
    state.gender = '';
    state.brand = '';
    state.seller = '';
    state.year = '';
    state.lowestPrice = false;
    state.showSoldOut = false;
    state.sortBy = 'newest';
    state.currentPage = 1;
    renderStaticFilters();
    filterAndRender();
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  window.resetMarketplaceFilters = resetFilters;
})();
