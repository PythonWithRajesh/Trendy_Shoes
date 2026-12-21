/**
 * TREADY SHOES - WISHLIST CONTROLLER
 * Real-time sync, dynamic filtering, table/grid switching, and bag movements.
 */

(function () {
  "use strict";

  // Global state cache (deduplicated by canonical DB ID)
  function dedupeWishlistItems(items) {
    const seen = new Set();
    const out = [];
    (Array.isArray(items) ? items : []).forEach(item => {
      if (!item) return;
      const shoeId = item.id || (item.shoe ? item.shoe.id : '');
      const rawId = String(shoeId).replace(/^db-/, '').trim();
      if (!rawId || seen.has(rawId)) return;
      seen.add(rawId);
      out.push(item);
    });
    return out;
  }

  let wishlistData = dedupeWishlistItems(window.serverWishlistShoes);
  let activeFilterBrand = 'all';
  let activeFilterStock = 'all';
  let activeSearchQuery = '';
  let activeSort = 'date-desc';
  let currentView = 'grid'; // 'grid' | 'table'

  // DOM Elements
  const gridContainer = document.getElementById('wl-products-grid');
  const tableWrap = document.getElementById('wl-table-wrap');
  const tableBody = document.getElementById('wl-table-body');
  const emptyCard = document.getElementById('wl-empty-state');
  const toolbar = document.getElementById('wl-toolbar');
  const kpiCount = document.getElementById('kpi-count');
  const kpiValuation = document.getElementById('kpi-valuation');
  const kpiInstock = document.getElementById('kpi-instock');
  const kpiAvg = document.getElementById('kpi-avg');
  const headerWishCount = document.getElementById('header-wishlist-count');
  const searchInput = document.getElementById('wl-search-input');
  const brandFilter = document.getElementById('wl-brand-filter');
  const stockFilter = document.getElementById('wl-stock-filter');
  const sortSelect = document.getElementById('wl-sort-select');
  const viewGridBtn = document.getElementById('view-grid-btn');
  const viewTableBtn = document.getElementById('view-table-btn');
  const clearBtn = document.getElementById('clear-wishlist-btn');
  const moveAllBagBtn = document.getElementById('move-all-bag-btn');

  const langMatch = window.location.pathname.match(/^\/([a-z]{2})\//i);
  const apiBase = langMatch ? `/${langMatch[1]}` : '';

  function escapeHtml(val) {
    return String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCsrfToken() {
    const input = document.querySelector('[name=csrfmiddlewaretoken]');
    if (input && input.value) return input.value;
    const match = document.cookie.match(/csrftoken=([^;]+)/);
    return match ? match[1] : '';
  }

  function showToast(msg, type = 'success') {
    if (typeof window.showToast === 'function') {
      window.showToast(msg, type);
      return;
    }
    const toast = document.getElementById('wl-toast');
    const msgEl = document.getElementById('wl-toast-msg');
    if (!toast || !msgEl) return;
    msgEl.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3500);
  }

  function formatINR(amount) {
    const num = Math.round(Number(amount) || 0);
    return '₹' + num.toLocaleString('en-IN');
  }

  function formatSizeLabel(raw) {
    if (window.Store && typeof window.Store.formatSizeLabel === 'function') {
      return window.Store.formatSizeLabel(raw);
    }
    const clean = String(raw || '8').replace(/^(?:UK\s*)+/i, '').trim() || '8';
    return `UK ${clean}`;
  }

  function getItemSizeOptions(item) {
    const rawSizes = (item.availableSizes && item.availableSizes.length)
      ? item.availableSizes
      : ((item.sizes && item.sizes.length) ? item.sizes : [7, 8, 9, 10, 11]);
    const labels = [];
    const seen = new Set();
    rawSizes.forEach(s => {
      const label = formatSizeLabel(s);
      if (!seen.has(label)) {
        seen.add(label);
        labels.push(label);
      }
    });
    return labels.length ? labels : ['UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'];
  }

  function syncLocalWishlistFromState() {
    const ids = wishlistData.map(it => {
      const rawId = String(it.id || (it.shoe ? it.shoe.id : '')).replace(/^db-/, '').trim();
      return rawId ? `db-${rawId}` : '';
    }).filter(Boolean);
    if (window.Store && typeof window.Store.setWishlist === 'function') {
      window.Store.setWishlist(ids);
    }
    updateTrendingButtonsState();
  }

  function updateTrendingButtonsState() {
    const savedSet = new Set(wishlistData.map(it => String(it.id || '').replace(/^db-/, '').trim()));
    document.querySelectorAll('[data-trending-save]').forEach(btn => {
      const tid = String(btn.getAttribute('data-trending-save') || '').replace(/^db-/, '').trim();
      const isSaved = savedSet.has(tid);
      btn.disabled = isSaved;
      btn.style.opacity = isSaved ? '0.65' : '1';
      btn.innerHTML = isSaved
        ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg> Saved`
        : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg> Save to Wishlist`;
    });
  }

  function populateBrandFilter() {
    if (!brandFilter) return;
    const brands = new Set();
    wishlistData.forEach(it => {
      const b = (it.brand || (it.shoe ? it.shoe.brand : '') || '').trim();
      if (b) brands.add(b);
    });
    const sorted = Array.from(brands).sort((a, b) => a.localeCompare(b));
    const current = activeFilterBrand;
    brandFilter.innerHTML = '<option value="all">All Brands</option>' +
      sorted.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
    if (current !== 'all' && sorted.some(b => b.toLowerCase() === current.toLowerCase())) {
      brandFilter.value = sorted.find(b => b.toLowerCase() === current.toLowerCase());
    } else {
      activeFilterBrand = 'all';
      brandFilter.value = 'all';
    }
  }

  // Update KPI metrics
  function updateKPIs() {
    const total = wishlistData.length;
    let sumVal = 0;
    let inStock = 0;

    wishlistData.forEach(item => {
      const p = Number(item.price || item.sellingPrice || (item.shoe ? item.shoe.price : 0));
      const s = Number(item.stock !== undefined ? item.stock : (item.shoe ? item.shoe.stock : 1));
      sumVal += p;
      if (s > 0) inStock++;
    });

    const avg = total > 0 ? (sumVal / total) : 0;

    if (kpiCount) kpiCount.textContent = total;
    if (kpiValuation) kpiValuation.textContent = formatINR(sumVal);
    if (kpiInstock) kpiInstock.textContent = inStock;
    if (kpiAvg) kpiAvg.textContent = formatINR(avg);

    if (headerWishCount) {
      headerWishCount.textContent = total;
      headerWishCount.style.display = total > 0 ? 'flex' : 'none';
    }

    populateBrandFilter();
    updateTrendingButtonsState();

    // Toggle toolbar and empty state visibility
    if (total === 0) {
      if (toolbar) toolbar.style.display = 'none';
      if (gridContainer) gridContainer.style.display = 'none';
      if (tableWrap) tableWrap.style.display = 'none';
      if (emptyCard) emptyCard.style.display = 'block';
      if (clearBtn) clearBtn.style.display = 'none';
      if (moveAllBagBtn) moveAllBagBtn.style.display = 'none';
    } else {
      if (toolbar) toolbar.style.display = 'flex';
      if (emptyCard) emptyCard.style.display = 'none';
      if (clearBtn) clearBtn.style.display = 'inline-flex';
      if (moveAllBagBtn) moveAllBagBtn.style.display = 'inline-flex';
      if (currentView === 'grid') {
        if (gridContainer) gridContainer.style.display = 'grid';
        if (tableWrap) tableWrap.style.display = 'none';
      } else {
        if (gridContainer) gridContainer.style.display = 'none';
        if (tableWrap) tableWrap.style.display = 'block';
      }
    }
  }

  // Render Wishlist Cards and Table rows
  function renderWishlistUI() {
    if (!gridContainer || !tableBody) return;

    // Filter and Sort
    let list = [...wishlistData];

    if (activeSearchQuery) {
      const q = activeSearchQuery.toLowerCase();
      list = list.filter(item => {
        const name = (item.name || '').toLowerCase();
        const brand = (item.brand || '').toLowerCase();
        const colorway = (item.colorway || '').toLowerCase();
        return name.includes(q) || brand.includes(q) || colorway.includes(q);
      });
    }

    if (activeFilterBrand !== 'all') {
      list = list.filter(item => (item.brand || '').toLowerCase() === activeFilterBrand.toLowerCase());
    }

    if (activeFilterStock === 'instock') {
      list = list.filter(item => Number(item.stock || 0) > 0);
    }

    // Sorting
    list.sort((a, b) => {
      const priceA = Number(a.price || a.sellingPrice || 0);
      const priceB = Number(b.price || b.sellingPrice || 0);
      if (activeSort === 'price-asc') return priceA - priceB;
      if (activeSort === 'price-desc') return priceB - priceA;
      if (activeSort === 'name-asc') return (a.name || '').localeCompare(b.name || '');
      return 0; // date-desc default preserve order
    });

    if (list.length === 0 && wishlistData.length > 0) {
      gridContainer.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 40px; text-align: center; color: var(--wl-muted); background:#fff; border-radius:12px; border:1px solid var(--wl-border);">
          <p style="font-size:15px; font-weight:600; margin:0 0 6px 0;">No matching footwear found</p>
          <p style="font-size:13px; margin:0;">Try adjusting your search query or brand filter.</p>
        </div>
      `;
      tableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:30px; color:var(--wl-muted);">No matching footwear found.</td></tr>`;
      return;
    }

    // 1. Grid View HTML
    gridContainer.innerHTML = list.map(item => {
      const shoeId = item.id || (item.shoe ? item.shoe.id : '');
      const rawId = String(shoeId).replace(/^db-/, '');
      const name = escapeHtml(item.name || (item.shoe ? item.shoe.name : 'Footwear'));
      const brand = escapeHtml(item.brand || (item.shoe ? item.shoe.brand : 'Brand'));
      const price = Number(item.price || item.sellingPrice || (item.shoe ? item.shoe.price : 0));
      const retail = Number(item.retailPrice || item.retail_price || 0);
      const stock = Number(item.stock !== undefined ? item.stock : (item.shoe ? item.shoe.stock : 1));
      const isAvailable = stock > 0;
      const image = item.image || (item.images && item.images[0]) || (item.shoe ? item.shoe.image : 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80');
      const addedDate = escapeHtml(item.wishlist_added_at || 'Recently Saved');
      const sellerName = escapeHtml((item.seller && item.seller.name) ? item.seller.name : 'Certified Seller');
      const sizes = getItemSizeOptions(item);
      const defaultSize = sizes.includes('UK 8') ? 'UK 8' : sizes[0];
      const sizeOptsHtml = sizes.map(sz => `<option value="${escapeHtml(sz)}" ${sz === defaultSize ? 'selected' : ''}>${escapeHtml(sz)}</option>`).join('');

      return `
        <div class="wl-card" id="wl-card-db-${rawId}">
          <a href="${apiBase}/product/?id=db-${rawId}" class="wl-card-image-wrap">
            <img src="${image}" alt="${name}" class="wl-card-image" loading="lazy" />
            <button type="button" class="wl-card-remove-badge" title="Remove from Wishlist" onclick="event.preventDefault(); event.stopPropagation(); window.removeWishlistItem('db-${rawId}');" aria-label="Remove">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
            <div class="wl-card-stock-pill ${isAvailable ? 'instock' : 'outstock'}">
              <span class="wl-pulse-dot" style="background:${isAvailable ? '#10b981' : '#ef4444'};"></span>
              ${isAvailable ? 'In Stock' : 'Sold Out'}
            </div>
          </a>

          <div class="wl-card-body">
            <div class="wl-card-meta">
              <span class="wl-card-brand">${brand}</span>
              <span class="wl-card-date">${addedDate}</span>
            </div>

            <a href="${apiBase}/product/?id=db-${rawId}" class="wl-card-title">${name}</a>

            <div class="wl-card-seller">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              ${sellerName}
            </div>

            <div class="wl-card-price-row">
              <span class="wl-card-price">${formatINR(price)}</span>
              ${retail && retail > price ? `<span class="wl-card-retail">${formatINR(retail)}</span>` : ''}
            </div>

            <div class="wl-card-controls">
              <select class="wl-size-select" id="size-select-db-${rawId}">
                ${sizeOptsHtml}
              </select>

              <button type="button" class="wl-btn-bag" onclick="window.moveToBag('db-${rawId}')" ${!isAvailable ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
                Move to Bag
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // 2. Table View HTML
    tableBody.innerHTML = list.map(item => {
      const shoeId = item.id || (item.shoe ? item.shoe.id : '');
      const rawId = String(shoeId).replace(/^db-/, '');
      const name = escapeHtml(item.name || (item.shoe ? item.shoe.name : 'Footwear'));
      const brand = escapeHtml(item.brand || (item.shoe ? item.shoe.brand : 'Brand'));
      const price = Number(item.price || item.sellingPrice || (item.shoe ? item.shoe.price : 0));
      const stock = Number(item.stock !== undefined ? item.stock : (item.shoe ? item.shoe.stock : 1));
      const isAvailable = stock > 0;
      const image = item.image || (item.images && item.images[0]) || (item.shoe ? item.shoe.image : 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80');
      const sellerName = escapeHtml((item.seller && item.seller.name) ? item.seller.name : 'Certified Seller');
      const sizes = getItemSizeOptions(item);
      const defaultSize = sizes.includes('UK 8') ? 'UK 8' : sizes[0];
      const sizeOptsHtml = sizes.map(sz => `<option value="${escapeHtml(sz)}" ${sz === defaultSize ? 'selected' : ''}>${escapeHtml(sz)}</option>`).join('');

      return `
        <tr id="wl-row-db-${rawId}">
          <td>
            <div class="wl-table-shoe">
              <img src="${image}" alt="${name}" class="wl-table-thumb" />
              <div>
                <a href="${apiBase}/product/?id=db-${rawId}" style="font-weight:700; color:var(--wl-ink); text-decoration:none;">${name}</a>
                <div style="font-size:12px; color:var(--wl-muted);">${brand}</div>
              </div>
            </div>
          </td>
          <td>${sellerName}</td>
          <td>
            <span class="wl-card-stock-pill ${isAvailable ? 'instock' : 'outstock'}" style="position:static; display:inline-flex;">
              <span class="wl-pulse-dot" style="background:${isAvailable ? '#10b981' : '#ef4444'};"></span>
              ${isAvailable ? 'In Stock' : 'Sold Out'}
            </span>
          </td>
          <td style="font-weight:700; font-size:15px;">${formatINR(price)}</td>
          <td>
            <select class="wl-size-select" id="size-table-db-${rawId}">
              ${sizeOptsHtml}
            </select>
          </td>
          <td style="text-align: right;">
            <div style="display:inline-flex; gap:8px; align-items:center;">
              <button type="button" class="wl-btn wl-btn-primary" style="height:34px; padding:0 12px; font-size:12px;" onclick="window.moveToBag('db-${rawId}')" ${!isAvailable ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>
                Move to Bag
              </button>
              <button type="button" class="wl-card-remove-badge" style="position:static;" title="Remove" onclick="window.removeWishlistItem('db-${rawId}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  // Remove Item Handler
  window.removeWishlistItem = async function (shoeId) {
    const rawId = String(shoeId).replace(/^db-/, '');
    const targetShoe = wishlistData.find(item => String(item.id).replace(/^db-/, '') === rawId);
    const shoeName = targetShoe ? targetShoe.name : 'Footwear';

    wishlistData = wishlistData.filter(item => String(item.id).replace(/^db-/, '') !== rawId);
    syncLocalWishlistFromState();
    updateKPIs();
    renderWishlistUI();
    showToast(`Removed "${shoeName}" from wishlist`, 'info');

    try {
      await fetch(`${apiBase}/wishlist/remove/${encodeURIComponent(shoeId)}/`, {
        method: 'POST',
        headers: {
          'X-CSRFToken': getCsrfToken(),
          'X-Requested-With': 'XMLHttpRequest'
        }
      });
    } catch (e) {
      console.warn('Backend remove sync error:', e);
    }
  };

  // Move to Bag Handler (single backend move call + single toast)
  window.moveToBag = async function (shoeId) {
    const rawId = String(shoeId).replace(/^db-/, '');
    const targetShoe = wishlistData.find(item => String(item.id).replace(/^db-/, '') === rawId);
    if (!targetShoe) return;

    const sizeSelect = currentView === 'table'
      ? (document.getElementById(`size-table-db-${rawId}`) || document.getElementById(`size-select-db-${rawId}`))
      : (document.getElementById(`size-select-db-${rawId}`) || document.getElementById(`size-table-db-${rawId}`));
    const selectedSize = formatSizeLabel(sizeSelect ? sizeSelect.value : 'UK 8');

    // 1. Add to Bag (Store.addToCart handles localStorage + /api/cart/add/)
    if (window.Store && typeof window.Store.addToCart === 'function') {
      window.Store.addToCart(`db-${rawId}`, selectedSize, 1);
    }

    // 2. Remove from wishlist state & storage
    wishlistData = wishlistData.filter(item => String(item.id).replace(/^db-/, '') !== rawId);
    syncLocalWishlistFromState();
    updateKPIs();
    renderWishlistUI();
    showToast(`Moved "${targetShoe.name}" (${selectedSize}) to Shopping Bag`);

    // 3. Remove from Wishlist in Django DB
    try {
      await fetch(`${apiBase}/wishlist/move-to-cart/${encodeURIComponent(`db-${rawId}`)}/`, {
        method: 'POST',
        headers: {
          'X-CSRFToken': getCsrfToken(),
          'X-Requested-With': 'XMLHttpRequest'
        }
      });
    } catch (e) {
      console.warn('Backend move-to-cart error:', e);
    }
  };

  // Clear Wishlist Handler
  if (clearBtn) {
    clearBtn.addEventListener('click', async function () {
      if (!confirm(`Are you sure you want to clear all ${wishlistData.length} items from your wishlist?`)) return;

      wishlistData = [];
      syncLocalWishlistFromState();
      updateKPIs();
      renderWishlistUI();
      showToast('Wishlist has been cleared', 'info');

      try {
        await fetch(`${apiBase}/wishlist/clear/`, {
          method: 'POST',
          headers: {
            'X-CSRFToken': getCsrfToken(),
            'X-Requested-With': 'XMLHttpRequest'
          }
        });
      } catch (e) {
        console.warn('Backend clear error:', e);
      }
    });
  }

  // Move All In-Stock to Bag (also clears moved items from DB wishlist!)
  if (moveAllBagBtn) {
    moveAllBagBtn.addEventListener('click', async function () {
      const inStockItems = wishlistData.filter(item => Number(item.stock || 0) > 0);
      if (inStockItems.length === 0) {
        showToast('No in-stock pairs currently available to move.', 'info');
        return;
      }

      const movedIds = [];
      inStockItems.forEach(item => {
        const rawId = String(item.id || '').replace(/^db-/, '').trim();
        if (!rawId) return;
        const dbId = `db-${rawId}`;
        const sizeSelect = document.getElementById(`size-select-db-${rawId}`) || document.getElementById(`size-table-db-${rawId}`);
        const size = formatSizeLabel(sizeSelect ? sizeSelect.value : getItemSizeOptions(item)[0]);
        if (window.Store && typeof window.Store.addToCart === 'function') {
          window.Store.addToCart(dbId, size, 1);
        }
        movedIds.push(rawId);
      });

      const movedSet = new Set(movedIds);
      wishlistData = wishlistData.filter(it => !movedSet.has(String(it.id).replace(/^db-/, '').trim()));
      syncLocalWishlistFromState();
      updateKPIs();
      renderWishlistUI();
      showToast(`Moved ${movedIds.length} in-stock pair${movedIds.length === 1 ? '' : 's'} to your Shopping Bag!`);

      // Persist wishlist removals on server
      await Promise.all(movedIds.map(rawId =>
        fetch(`${apiBase}/wishlist/move-to-cart/${encodeURIComponent(`db-${rawId}`)}/`, {
          method: 'POST',
          headers: {
            'X-CSRFToken': getCsrfToken(),
            'X-Requested-With': 'XMLHttpRequest'
          }
        }).catch(() => {})
      ));
    });
  }

  // Save Trending to Wishlist Handler (single backend toggle, no double-toggle!)
  window.saveTrendingToWishlist = async function (shoeId) {
    const rawId = String(shoeId).replace(/^db-/, '').trim();
    const exists = wishlistData.some(it => String(it.id).replace(/^db-/, '').trim() === rawId);
    if (exists) {
      showToast('This pair is already in your wishlist', 'info');
      return;
    }

    const found = (window.serverShoes || []).find(s => String(s.id).replace(/^db-/, '').trim() === rawId);
    if (found) {
      wishlistData.unshift({
        ...found,
        wishlist_added_at: 'Just now'
      });
      syncLocalWishlistFromState();
      updateKPIs();
      renderWishlistUI();
      showToast(`Saved "${found.name}" to your wishlist`);
    }

    try {
      const res = await fetch(`${apiBase}/wishlist/toggle/${encodeURIComponent(`db-${rawId}`)}/`, {
        method: 'POST',
        headers: {
          'X-CSRFToken': getCsrfToken(),
          'X-Requested-With': 'XMLHttpRequest'
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.status === 'success' && !data.added) {
          // If server says it was toggled off (already existed in DB), toggle once more to ensure it stays saved
          await fetch(`${apiBase}/wishlist/toggle/${encodeURIComponent(`db-${rawId}`)}/`, {
            method: 'POST',
            headers: {
              'X-CSRFToken': getCsrfToken(),
              'X-Requested-With': 'XMLHttpRequest'
            }
          });
        }
      }
    } catch (e) {
      console.warn('Backend save wishlist error:', e);
    }
  };

  // Filter and Search Event Listeners
  if (searchInput) {
    searchInput.addEventListener('input', function (e) {
      activeSearchQuery = e.target.value.trim();
      renderWishlistUI();
    });
  }

  if (brandFilter) {
    brandFilter.addEventListener('change', function (e) {
      activeFilterBrand = e.target.value;
      renderWishlistUI();
    });
  }

  if (stockFilter) {
    stockFilter.addEventListener('change', function (e) {
      activeFilterStock = e.target.value;
      renderWishlistUI();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', function (e) {
      activeSort = e.target.value;
      renderWishlistUI();
    });
  }

  // View switcher
  if (viewGridBtn && viewTableBtn) {
    viewGridBtn.addEventListener('click', function () {
      currentView = 'grid';
      viewGridBtn.classList.add('active');
      viewTableBtn.classList.remove('active');
      if (wishlistData.length > 0) {
        if (gridContainer) gridContainer.style.display = 'grid';
        if (tableWrap) tableWrap.style.display = 'none';
      }
    });

    viewTableBtn.addEventListener('click', function () {
      currentView = 'table';
      viewTableBtn.classList.add('active');
      viewGridBtn.classList.remove('active');
      if (wishlistData.length > 0) {
        if (gridContainer) gridContainer.style.display = 'none';
        if (tableWrap) tableWrap.style.display = 'block';
      }
    });
  }

  // Initial synchronization on load (server is authoritative; push only genuine guest/local additions)
  function initSync() {
    if (!window.Store) return;
    const localIds = window.Store.getWishlist() || [];
    const serverDbIds = new Set(wishlistData.map(it => `db-${String(it.id).replace(/^db-/, '')}`));
    const missingOnServer = localIds.filter(id => {
      const clean = String(id).replace(/^db-/, '');
      return !serverDbIds.has(`db-${clean}`);
    });

    if (missingOnServer.length > 0 && wishlistData.length === 0) {
      // Only push localStorage wishlist to DB if DB wishlist is currently empty (e.g. guest items before login)
      fetch(`${apiBase}/wishlist/sync/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCsrfToken(),
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({ ids: missingOnServer })
      })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (data && data.items && data.items.length > 0) {
            const newShoes = data.items.map(it => it.shoe).filter(Boolean);
            wishlistData = dedupeWishlistItems([...wishlistData, ...newShoes]);
            syncLocalWishlistFromState();
            updateKPIs();
            renderWishlistUI();
          }
        })
        .catch(() => {});
    } else {
      syncLocalWishlistFromState();
    }
  }

  // Run on DOM ready
  document.addEventListener('DOMContentLoaded', function () {
    updateKPIs();
    renderWishlistUI();
    initSync();
  });

})();
