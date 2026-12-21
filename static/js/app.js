/**
 * TREADY SHOES - GLOBAL CLIENT LOGIC & NAVIGATION DRIVER
 * Powers sticky header, global search modal (Ctrl+K), mobile navigation drawer,
 * toast notifications, dynamic badge counters, and account menu.
 */

(function () {
  'use strict';

  // ------------------------------------------------------------------------
  // Helper: Format Currency (INR ₹)
  // ------------------------------------------------------------------------
  window.formatINR = function (amount) {
    if (isNaN(amount)) return '₹0';
    return '₹' + Number(amount).toLocaleString('en-IN');
  };

  // ------------------------------------------------------------------------
  // Helper: Toast Notifications
  // ------------------------------------------------------------------------
  window.showToast = function (message, type = 'info', duration = 3200) {
    let container = document.getElementById('global-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'global-toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let iconSvg = '';
    if (type === 'success') {
      iconSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1b7a48" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>';
    } else if (type === 'danger') {
      iconSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#c53030" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
    } else {
      iconSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1e3328" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
    }

    toast.innerHTML = `
      <div class="toast-message">
        ${iconSvg}
        <span>${message}</span>
      </div>
      <button class="toast-close" aria-label="Close notification">&times;</button>
    `;

    container.appendChild(toast);

    // Animate in
    requestAnimationFrame(() => {
      toast.classList.add('show');
    });

    const closeBtn = toast.querySelector('.toast-close');
    const dismiss = () => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    };

    closeBtn.addEventListener('click', dismiss);
    setTimeout(dismiss, duration);
  };

  // ------------------------------------------------------------------------
  // Helper: Render Standard Product Card HTML
  // ------------------------------------------------------------------------
  window.renderProductCardHTML = function (product) {
    const isWished = window.Store ? window.Store.isInWishlist(product.id) : false;
    const badgeHTML = product.badge
      ? `<span class="badge badge-${product.badge.toLowerCase()}">${product.badge}</span>`
      : '';

    const firstSize = (product.availableSizes && product.availableSizes.length > 0)
      ? product.availableSizes[0]
      : (product.sizes ? product.sizes[0] : 8);

    return `
      <article class="product-card" data-product-id="${product.id}">
        <div class="product-image-wrap">
          <div class="product-badges">${badgeHTML}</div>
          <button class="product-wishlist-btn ${isWished ? 'active' : ''}" data-id="${product.id}" aria-label="Save ${product.name} to wishlist">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="${isWished ? '#c53030' : 'none'}" stroke="currentColor" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>
          <a href="product.html?id=${product.id}" style="display:block; width:100%; height:100%;">
            <img src="${product.images[0]}" alt="${product.name}" loading="lazy" />
          </a>
        </div>
        <div class="product-content">
          <div class="product-brand">${product.brand}</div>
          <h3 class="product-title">
            <a href="product.html?id=${product.id}">${product.name}</a>
          </h3>
          <div class="product-colorway">${product.colorway || ''}</div>
          <div class="product-meta-row">
            <div class="product-price-wrap">
              <span class="product-price">${window.formatINR(product.sellingPrice)}</span>
              ${product.retailPrice && product.retailPrice !== product.sellingPrice
                ? `<span class="product-retail-price">Retail ${window.formatINR(product.retailPrice)}</span>`
                : ''}
            </div>
            <span class="product-size-indicator">UK ${firstSize}+</span>
          </div>
          <button class="btn btn-secondary btn-sm product-quick-add" data-id="${product.id}" data-size="${firstSize}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
            Add to cart
          </button>
        </div>
      </article>
    `;
  };

  // ------------------------------------------------------------------------
  // DOM Ready Initialization
  // ------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    initStickyHeader();
    initBadgeCounters();
    initUserMenu();
    initMobileDrawer();
    initGlobalSearch();
    initQuickInteractions();
  });

  // 1. Sticky Header
  function initStickyHeader() {
    const header = document.querySelector('.site-header');
    if (!header) return;

    window.addEventListener('scroll', () => {
      if (window.scrollY > 20) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    }, { passive: true });
  }

  // 2. Badge Counters Sync
  function initBadgeCounters() {
    function updateCounts() {
      const isUserLoggedIn = (window.serverUser && (window.serverUser.id || window.serverUser.dbId)) ||
                             document.querySelector('#userNavDropdownWrap') !== null;
      if (!isUserLoggedIn) {
        document.querySelectorAll('.nav-cart-count, .nav-wishlist-count').forEach(badge => {
          badge.style.display = 'none';
        });
        return;
      }

      const isAdmin = (window.serverUser && window.serverUser.role === 'admin') ||
                      (window.Store && window.Store.getUser() && window.Store.getUser().role === 'admin');

      const cartCount = isAdmin ? 0 : (window.Store ? window.Store.getCartCount() : 0);
      const wishCount = isAdmin ? 0 : (window.Store ? window.Store.getWishlistCount() : 0);

      const cartBadges = document.querySelectorAll('.nav-cart-count');
      const wishBadges = document.querySelectorAll('.nav-wishlist-count');

      cartBadges.forEach(badge => {
        badge.textContent = cartCount;
        badge.style.display = cartCount > 0 ? 'flex' : 'none';
      });

      wishBadges.forEach(badge => {
        badge.textContent = wishCount;
        badge.style.display = wishCount > 0 ? 'flex' : 'none';
      });
    }

    updateCounts();
    window.addEventListener('listedshoes:cart-changed', updateCounts);
    window.addEventListener('listedshoes:wishlist-changed', updateCounts);
    window.addEventListener('listedshoes:auth-changed', updateCounts);
  }

  // 3. User Menu Dropdown & Active Role
  function initUserMenu() {
    const avatarBtn = document.getElementById('user-menu-btn');
    const dropdown = document.getElementById('user-dropdown');
    if (!avatarBtn || !dropdown) return;

    function renderUserUI() {
      const user = window.Store ? window.Store.getUser() : null;
      const avatarEl = document.getElementById('user-avatar-text');
      const nameEl = document.getElementById('user-dropdown-name');
      const emailEl = document.getElementById('user-dropdown-email');
      const roleBadge = document.getElementById('user-role-badge');
      const switchRoleLink = document.getElementById('switch-role-btn');

      if (user) {
        if (avatarEl) avatarEl.textContent = user.avatar || user.fullName.slice(0, 2).toUpperCase();
        if (nameEl) nameEl.textContent = user.fullName;
        if (emailEl) emailEl.textContent = user.email;
        if (roleBadge) {
          roleBadge.textContent = user.role.toUpperCase();
          roleBadge.className = `badge badge-${user.role === 'seller' ? 'limited' : 'verified'}`;
        }
        if (switchRoleLink) {
          switchRoleLink.textContent = user.role === 'seller' ? 'Switch to Buyer Mode' : 'Switch to Seller Mode';
        }
      }
    }

    renderUserUI();
    window.addEventListener('listedshoes:auth-changed', renderUserUI);

    avatarBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('show');
    });

    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target) && !avatarBtn.contains(e.target)) {
        dropdown.classList.remove('show');
      }
    });

    // Handle Switch Role Demo Action
    const switchRoleBtn = document.getElementById('switch-role-btn');
    if (switchRoleBtn) {
      switchRoleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const user = window.Store.getUser();
        const newRole = user && user.role === 'seller' ? 'buyer' : 'seller';
        window.Store.switchRole(newRole);
        window.showToast(`Switched account mode to ${newRole.toUpperCase()}`, 'success');
        dropdown.classList.remove('show');
        if (newRole === 'seller' && window.location.pathname.includes('dashboard')) {
          window.location.href = 'seller-dashboard.html';
        } else if (newRole === 'buyer' && window.location.pathname.includes('seller')) {
          window.location.href = 'dashboard.html';
        }
      });
    }

    // Handle Logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        window.Store.logout();
        window.showToast('You have been signed out', 'info');
        setTimeout(() => {
          window.location.href = 'index.html';
        }, 600);
      });
    }
  }

  // 4. Mobile Drawer
  function initMobileDrawer() {
    const toggleBtn = document.getElementById('mobile-nav-toggle');
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    const closeBtn = document.getElementById('mobile-drawer-close');
    if (!toggleBtn || !backdrop) return;

    const openDrawer = () => backdrop.classList.add('active');
    const closeDrawer = () => backdrop.classList.remove('active');

    toggleBtn.addEventListener('click', openDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeDrawer();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && backdrop.classList.contains('active')) {
        closeDrawer();
      }
    });
  }

  // 5. Global Search Modal (Ctrl+K or /)
  function initGlobalSearch() {
    const searchTrigger = document.getElementById('global-search-trigger');
    const searchBackdrop = document.getElementById('search-modal-backdrop');
    const searchInput = document.getElementById('search-modal-input');
    const searchResults = document.getElementById('search-modal-results');
    const searchClose = document.getElementById('search-modal-close');

    if (!searchBackdrop || !searchInput) return;

    const openSearch = () => {
      searchBackdrop.classList.add('active');
      searchInput.value = '';
      renderSearchResults('');
      setTimeout(() => searchInput.focus(), 60);
    };

    const closeSearch = () => {
      searchBackdrop.classList.remove('active');
    };

    if (searchTrigger) searchTrigger.addEventListener('click', openSearch);
    if (searchClose) searchClose.addEventListener('click', closeSearch);

    searchBackdrop.addEventListener('click', (e) => {
      if (e.target === searchBackdrop) closeSearch();
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey && e.key === 'k') || (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA')) {
        e.preventDefault();
        openSearch();
      } else if (e.key === 'Escape' && searchBackdrop.classList.contains('active')) {
        closeSearch();
      }
    });

    searchInput.addEventListener('input', (e) => {
      renderSearchResults(e.target.value);
    });

    function renderSearchResults(query) {
      if (!searchResults) return;
      if (!query.trim()) {
        searchResults.innerHTML = `
          <div style="padding: 1.25rem 0.75rem; text-align: center; color: var(--color-text-muted);">
            <div style="font-size: var(--font-xs); font-weight:700; text-transform:uppercase; margin-bottom: 0.75rem;">Trending Searches</div>
            <div style="display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap;">
              <span class="chip" onclick="document.getElementById('search-modal-input').value='Jordan'; document.getElementById('search-modal-input').dispatchEvent(new Event('input'))">Jordan 1</span>
              <span class="chip" onclick="document.getElementById('search-modal-input').value='Samba'; document.getElementById('search-modal-input').dispatchEvent(new Event('input'))">Samba OG</span>
              <span class="chip" onclick="document.getElementById('search-modal-input').value='990v6'; document.getElementById('search-modal-input').dispatchEvent(new Event('input'))">New Balance 990</span>
              <span class="chip" onclick="document.getElementById('search-modal-input').value='GEL-Kayano'; document.getElementById('search-modal-input').dispatchEvent(new Event('input'))">ASICS Kayano</span>
            </div>
          </div>
        `;
        return;
      }

      const results = window.Store.searchGlobal(query);
      const hasAny = results.products.length > 0 || results.brands.length > 0 || results.shops.length > 0;

      if (!hasAny) {
        searchResults.innerHTML = `
          <div style="padding: 2.5rem 1rem; text-align:center; color: var(--color-text-secondary);">
            <p>No results found for "<strong>${escapeHtml(query)}</strong>"</p>
            <p style="font-size: var(--font-xs); color: var(--color-text-muted); margin-top: 0.25rem;">Try searching for Nike, Jordan, Samba, or New Balance.</p>
          </div>
        `;
        return;
      }

      let html = '';

      if (results.products.length > 0) {
        html += `<div class="search-result-category-title">Products (${results.products.length})</div>`;
        results.products.forEach(p => {
          html += `
            <a href="product.html?id=${p.id}" class="search-result-item">
              <img src="${p.images[0]}" alt="${p.name}" class="search-result-thumb" />
              <div style="flex: 1; overflow: hidden;">
                <div style="font-weight: 600; font-size: var(--font-sm); white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">${p.name}</div>
                <div style="font-size: var(--font-xs); color: var(--color-text-muted);">${p.brand} · ${p.colorway}</div>
              </div>
              <div style="font-weight: 700; font-size: var(--font-sm);">${window.formatINR(p.sellingPrice)}</div>
            </a>
          `;
        });
      }

      if (results.brands.length > 0) {
        html += `<div class="search-result-category-title">Brands (${results.brands.length})</div>`;
        results.brands.forEach(b => {
          html += `
            <a href="brand-detail.html?brand=${b.slug}" class="search-result-item">
              <div style="width: 36px; height: 36px; border-radius: 50%; background: var(--color-bg-alt); display:flex; align-items:center; justify-content:center; font-weight:800; font-size:10px;">${b.name.slice(0, 3)}</div>
              <div style="flex: 1;">
                <div style="font-weight: 600; font-size: var(--font-sm);">${b.name}</div>
                <div style="font-size: var(--font-xs); color: var(--color-text-muted);">${b.productCount} Shoes Available</div>
              </div>
            </a>
          `;
        });
      }

      if (results.shops.length > 0) {
        html += `<div class="search-result-category-title">Independent Shops (${results.shops.length})</div>`;
        results.shops.forEach(s => {
          html += `
            <a href="shop-detail.html?shop=${s.slug}" class="search-result-item">
              <div style="width: 36px; height: 36px; border-radius: var(--radius-xs); background: var(--color-accent); color: #fff; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:11px;">${s.avatar}</div>
              <div style="flex: 1;">
                <div style="font-weight: 600; font-size: var(--font-sm);">${s.name}</div>
                <div style="font-size: var(--font-xs); color: var(--color-text-muted);">${s.location} · ${s.shoeCount} Shoes</div>
              </div>
            </a>
          `;
        });
      }

      searchResults.innerHTML = html;
    }
  }

  // 6. Quick Card Interactions (Wishlist & Quick Add to Cart)
  function initQuickInteractions() {
    document.addEventListener('click', function (e) {
      // Wishlist Heart Click
      const wishlistBtn = e.target.closest('.product-wishlist-btn');
      if (wishlistBtn) {
        e.preventDefault();
        e.stopPropagation();
        if (!window.isUserLoggedIn && !(window.Store && typeof window.Store.isAuthenticated === 'function' && window.Store.isAuthenticated())) {
          if (typeof window.requireLoginRedirect === 'function') {
            window.requireLoginRedirect('Please sign in to save items to your wishlist.');
          }
          return;
        }
        const id = wishlistBtn.dataset.id;
        if (!id) return;

        const res = window.Store.toggleWishlist(id);
        const product = window.Store.getProductById(id);
        const shoeName = product ? product.name : 'Shoe';

        if (res.added) {
          wishlistBtn.classList.add('active');
          wishlistBtn.querySelector('svg').setAttribute('fill', '#c53030');
          window.showToast(`Saved "${shoeName}" to your wishlist`, 'success');
        } else {
          wishlistBtn.classList.remove('active');
          wishlistBtn.querySelector('svg').setAttribute('fill', 'none');
          window.showToast(`Removed "${shoeName}" from wishlist`, 'info');
        }
        return;
      }

      // Quick Add to Cart Click
      const quickAddBtn = e.target.closest('.product-quick-add');
      if (quickAddBtn) {
        e.preventDefault();
        e.stopPropagation();
        if (!window.isUserLoggedIn && !(window.Store && typeof window.Store.isAuthenticated === 'function' && window.Store.isAuthenticated())) {
          if (typeof window.requireLoginRedirect === 'function') {
            window.requireLoginRedirect('Please sign in to add items to your bag.');
          }
          return;
        }
        const id = quickAddBtn.dataset.id;
        const size = quickAddBtn.dataset.size || 8;
        if (!id) return;

        window.Store.addToCart(id, size, 1);
        const product = window.Store.getProductById(id);
        const name = product ? product.name : 'Shoe';

        // Animate button feedback
        const originalText = quickAddBtn.innerHTML;
        quickAddBtn.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          Added!
        `;
        quickAddBtn.style.backgroundColor = 'var(--color-accent)';
        quickAddBtn.style.color = '#fff';

        setTimeout(() => {
          quickAddBtn.innerHTML = originalText;
          quickAddBtn.style.backgroundColor = '';
          quickAddBtn.style.color = '';
        }, 1400);

        const sizeLabel = (window.Store && typeof window.Store.formatSizeLabel === 'function')
          ? window.Store.formatSizeLabel(size)
          : `UK ${String(size).replace(/^(?:UK\s*)+/i, '').trim()}`;
        window.showToast(`Added "${name}" (${sizeLabel}) to cart`, 'success');
      }
    });
  }

  function escapeHtml(str) {
    return str.replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }

})();
