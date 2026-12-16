/**
 * LISTED SHOES - UNIFIED LOCAL STORAGE STATE STORE
 * Manages reactive client state: Products CRUD, Shopping Cart, Wishlist,
 * User Session (Buyer / Seller), Orders, and Coupons.
 */

const Store = {
  KEYS: {
    PRODUCTS: 'listedshoes_products',
    CART: 'listedshoes_cart',
    WISHLIST: 'listedshoes_wishlist',
    AUTH: 'listedshoes_auth_user',
    ORDERS: 'listedshoes_orders',
    COUPON: 'listedshoes_applied_coupon',
    RECENT_SEARCHES: 'listedshoes_recent_searches'
  },

  _memStore: {},

  safeGet(key) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const val = window.localStorage.getItem(key);
        if (val !== null) return val;
      }
    } catch (e) {}
    return this._memStore[key] || null;
  },

  safeSet(key, val) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, val);
      }
    } catch (e) {}
    this._memStore[key] = val;
  },

  safeRemove(key) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch (e) {}
    delete this._memStore[key];
  },

  isAuthenticated() {
    return Boolean(
      window.isUserLoggedIn === true ||
      (window.serverUser && (window.serverUser.id || window.serverUser.dbId))
    );
  },

  getCsrfToken() {
    if (window.csrfToken) return window.csrfToken;
    const match = document.cookie.match(/csrftoken=([^;]+)/);
    return match ? match[1] : '';
  },

  // ------------------------------------------------------------------------
  // Account Scoping (Prevents cart & wishlist bleed between Admin & Buyer)
  // ------------------------------------------------------------------------
  getUserScope() {
    if (window.serverUser) {
      const role = String(window.serverUser.role || 'buyer').toLowerCase();
      const id = String(window.serverUser.dbId || window.serverUser.id || 'default');
      return `${role}_${id}`;
    }
    const auth = this.getUser();
    if (auth && auth.id) {
      const cleanId = String(auth.id).replace(/[^a-zA-Z0-9_-]/g, '');
      const role = String(auth.role || 'buyer').toLowerCase();
      return `${role}_${cleanId}`;
    }
    return 'guest';
  },

  getCartStorageKey() {
    return `${this.KEYS.CART}_${this.getUserScope()}`;
  },

  getWishlistStorageKey() {
    return `${this.KEYS.WISHLIST}_${this.getUserScope()}`;
  },

  // ------------------------------------------------------------------------
  // Initialization
  // ------------------------------------------------------------------------
  init() {
    // 1. Products: Prioritize real server database shoes
    if (window.serverShoes && Array.isArray(window.serverShoes) && window.serverShoes.length > 0) {
      this.safeSet(this.KEYS.PRODUCTS, JSON.stringify(window.serverShoes));
    } else {
      const raw = this.safeGet(this.KEYS.PRODUCTS);
      let parsed = [];
      try { parsed = JSON.parse(raw); } catch (e) {}
      if (!raw || !Array.isArray(parsed) || !parsed.length) {
        if (window.DEMO_PRODUCTS && window.DEMO_PRODUCTS.length) {
          this.safeSet(this.KEYS.PRODUCTS, JSON.stringify(window.DEMO_PRODUCTS));
        }
      }
    }

    // 2. Check for clear_client_cart signal from logout
    const hasClearCookie = document.cookie.includes('clear_client_cart=true');
    if (hasClearCookie) {
      this.safeRemove(this.KEYS.CART);
      this.safeRemove(`${this.KEYS.CART}_guest`);
      this.safeRemove(this.KEYS.AUTH);
      document.cookie = 'clear_client_cart=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    }

    // Auth: Sync with logged-in Django user if available
    if (window.serverUser && (window.serverUser.id || window.serverUser.dbId)) {
      this.safeSet(this.KEYS.AUTH, JSON.stringify(window.serverUser));
    } else {
      this.safeRemove(this.KEYS.AUTH);
      // Clean guest cart on logged-out state so it never bleeds into other users
      if (hasClearCookie) {
        this.safeRemove(this.getCartStorageKey());
      }
    }
    // Remove legacy un-scoped orders so past session data never bleeds into new accounts
    this.safeRemove(this.KEYS.ORDERS);

    // 3. Migrate and isolate legacy un-scoped shared cart & wishlist
    const legacyCart = this.safeGet(this.KEYS.CART);
    if (legacyCart) {
      const targetCartKey = this.getCartStorageKey();
      // If current user is not admin and doesn't have a scoped cart yet, keep it for them
      if (!this.getUserScope().startsWith('admin') && !this.safeGet(targetCartKey)) {
        this.safeSet(targetCartKey, legacyCart);
      }
      this.safeRemove(this.KEYS.CART);
    }

    const legacyWishlist = this.safeGet(this.KEYS.WISHLIST);
    if (legacyWishlist) {
      const targetWishKey = this.getWishlistStorageKey();
      if (!this.getUserScope().startsWith('admin') && !this.safeGet(targetWishKey)) {
        this.safeSet(targetWishKey, legacyWishlist);
      }
      this.safeRemove(this.KEYS.WISHLIST);
    }

    // 4. Orders: Clean out obsolete fake demo orders
    const rawOrders = this.safeGet(this.KEYS.ORDERS);
    if (rawOrders && (rawOrders.includes('LS-2026-9812') || rawOrders.includes('LS-2026-9884'))) {
      try {
        const parsedOrders = JSON.parse(rawOrders);
        const realOnly = parsedOrders.filter(o => o.id !== 'LS-2026-9812' && o.id !== 'LS-2026-9884');
        this.safeSet(this.KEYS.ORDERS, JSON.stringify(realOnly));
      } catch (e) {
        this.safeSet(this.KEYS.ORDERS, JSON.stringify([]));
      }
    }

    // 5. Sync cart with server database asynchronously (only when signed in & not admin)
    if (this.isAuthenticated() && !this.getUserScope().startsWith('admin')) {
      setTimeout(() => {
        this.syncCartWithServer();
      }, 150);
    }
  },

  // ------------------------------------------------------------------------
  // Product Operations
  // ------------------------------------------------------------------------
  _dedupeProducts(list) {
    if (!Array.isArray(list)) return [];
    const seenIds = new Set();
    const seenSkus = new Set();
    const seenNames = new Set();
    const result = [];

    list.forEach(p => {
      if (!p) return;
      const pid = p.id !== undefined && p.id !== null ? String(p.id).trim().toLowerCase() : '';
      const sku = p.sku ? String(p.sku).trim().toLowerCase() : '';
      const name = p.name ? String(p.name).trim().toLowerCase() : '';

      if (pid && seenIds.has(pid)) return;
      if (sku && seenSkus.has(sku)) return;
      if (name && seenNames.has(name)) return;

      if (pid) seenIds.add(pid);
      if (sku) seenSkus.add(sku);
      if (name) seenNames.add(name);
      result.push(p);
    });
    return result;
  },

  getProducts() {
    try {
      // Prioritize real database shoes from server without re-appending duplicate DEMO_PRODUCTS
      if (window.serverShoes && Array.isArray(window.serverShoes) && window.serverShoes.length > 0) {
        return this._dedupeProducts(window.serverShoes);
      }

      let products = [];
      const data = this.safeGet(this.KEYS.PRODUCTS);
      if (data) {
        try { products = JSON.parse(data); } catch(e) { products = []; }
      }
      if (Array.isArray(products) && products.length > 0) {
        return this._dedupeProducts(products);
      }
      return this._dedupeProducts(window.DEMO_PRODUCTS || []);
    } catch (e) {
      return (window.serverShoes && window.serverShoes.length)
        ? this._dedupeProducts(window.serverShoes)
        : this._dedupeProducts(window.DEMO_PRODUCTS || []);
    }
  },

  getProductById(id) {
    if (!id) return null;
    const strId = String(id).trim();
    const cleanId = strId.toLowerCase();

    // If serverProduct is explicitly loaded on page
    if (window.serverProduct && (
      String(window.serverProduct.id) === strId ||
      String(window.serverProduct.dbId) === strId ||
      `db-${window.serverProduct.dbId}` === strId ||
      String(window.serverProduct.id).toLowerCase() === cleanId ||
      String(window.serverProduct.requestedId || '').toLowerCase() === cleanId ||
      String(window.serverProduct.sku || '').toLowerCase() === cleanId ||
      String(window.serverProduct.name || '').toLowerCase() === cleanId
    )) {
      return window.serverProduct;
    }

    const products = this.getProducts();
    let found = products.find(p => 
      String(p.id).toLowerCase() === cleanId ||
      String(p.id) === strId || 
      String(p.dbId) === strId || 
      `db-${p.dbId}` === strId ||
      String(p.id).replace('db-', '') === strId.replace('db-', '') ||
      (p.requestedId && String(p.requestedId).toLowerCase() === cleanId) ||
      (p.slug && String(p.slug).toLowerCase() === cleanId) ||
      (p.sku && String(p.sku).toLowerCase() === cleanId) ||
      (p.name && String(p.name).toLowerCase() === cleanId)
    );

    if (found) return found;

    if (window.DEMO_PRODUCTS && Array.isArray(window.DEMO_PRODUCTS)) {
      found = window.DEMO_PRODUCTS.find(p => 
        String(p.id).toLowerCase() === cleanId ||
        (p.slug && String(p.slug).toLowerCase() === cleanId) ||
        (p.sku && String(p.sku).toLowerCase() === cleanId) ||
        (p.name && String(p.name).toLowerCase() === cleanId)
      );
    }
    return found || null;
  },

  addProduct(newShoe) {
    const products = this.getProducts();
    const shoe = {
      id: 'ls-' + Date.now().toString().slice(-6),
      isPublished: true,
      createdAt: new Date().toISOString(),
      ...newShoe
    };
    products.unshift(shoe);
    this.safeSet(this.KEYS.PRODUCTS, JSON.stringify(products));
    this.emitEvent('products-changed');
    return shoe;
  },

  updateProduct(id, updatedFields) {
    const products = this.getProducts();
    const index = products.findIndex(p => p.id === id);
    if (index !== -1) {
      products[index] = { ...products[index], ...updatedFields };
      this.safeSet(this.KEYS.PRODUCTS, JSON.stringify(products));
      this.emitEvent('products-changed');
      return products[index];
    }
    return null;
  },

  deleteProduct(id) {
    const products = this.getProducts();
    const filtered = products.filter(p => p.id !== id);
    this.safeSet(this.KEYS.PRODUCTS, JSON.stringify(filtered));
    this.emitEvent('products-changed');
    return true;
  },

  toggleFeatured(id) {
    const product = this.getProductById(id);
    if (product) {
      return this.updateProduct(id, { isFeatured: !product.isFeatured });
    }
    return null;
  },

  // ------------------------------------------------------------------------
  // Cart Operations
  // ------------------------------------------------------------------------
  normalizeSize(size) {
    let raw = String(size || '8').trim();
    raw = raw.replace(/^(?:UK\s*)+/i, '').trim();
    if (!raw) raw = '8';
    return `UK ${raw}`;
  },

  formatSizeLabel(size) {
    return this.normalizeSize(size);
  },

  _canonicalProductKey(productId) {
    const p = this.getProductById(productId);
    if (p && p.id) return String(p.id).trim();
    return String(productId || '').trim();
  },

  _normalizeCartItems(items) {
    if (!Array.isArray(items)) return [];
    const merged = [];
    items.forEach(rawItem => {
      if (!rawItem || !rawItem.productId) return;
      const pid = this._canonicalProductKey(rawItem.productId);
      const normSize = this.normalizeSize(rawItem.size);
      const qty = Math.min(5, Math.max(1, Number(rawItem.quantity) || 1));
      const existing = merged.find(i =>
        String(i.productId).toLowerCase() === pid.toLowerCase() &&
        this.normalizeSize(i.size) === normSize
      );
      if (existing) {
        existing.quantity = Math.min(5, existing.quantity + qty);
      } else {
        merged.push({ productId: pid, size: normSize, quantity: qty });
      }
    });
    return merged;
  },

  getCart() {
    try {
      // Admin accounts do not maintain a buyer shopping cart
      if (window.serverUser && window.serverUser.role === 'admin') {
        return [];
      }
      const raw = this.safeGet(this.getCartStorageKey());
      const parsed = raw ? JSON.parse(raw) : [];
      return this._normalizeCartItems(parsed);
    } catch (e) {
      return [];
    }
  },

  _applyServerCartItems(serverItems) {
    if (!Array.isArray(serverItems)) return;
    const syncedCart = this._normalizeCartItems(serverItems.map(it => ({
      productId: it.productId || (it.shoeId ? `db-${it.shoeId}` : it.id),
      size: it.size,
      quantity: it.quantity
    })));
    this.safeSet(this.getCartStorageKey(), JSON.stringify(syncedCart));
    this.emitEvent('cart-changed');
  },

  addToCart(productId, size, quantity = 1) {
    if (!this.isAuthenticated()) {
      if (typeof window.requireLoginRedirect === 'function') {
        window.requireLoginRedirect('Please sign in to add shoes to your bag.');
      }
      return this.getCart();
    }
    const cart = this.getCart();
    const pid = this._canonicalProductKey(productId);
    const normSize = this.normalizeSize(size);
    const qty = Math.min(5, Math.max(1, Number(quantity) || 1));
    const existingIndex = cart.findIndex(item =>
      String(item.productId).toLowerCase() === pid.toLowerCase() &&
      this.normalizeSize(item.size) === normSize
    );

    if (existingIndex > -1) {
      cart[existingIndex].quantity = Math.min(5, cart[existingIndex].quantity + qty);
    } else {
      cart.push({ productId: pid, size: normSize, quantity: qty });
    }

    this.safeSet(this.getCartStorageKey(), JSON.stringify(cart));
    this.emitEvent('cart-changed');

    // Single authoritative Async Database Sync
    fetch('/api/cart/add/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': this.getCsrfToken()
      },
      body: JSON.stringify({ productId: pid, size: normSize, quantity: qty })
    })
      .then(async r => {
        if (r.status === 401 && typeof window.requireLoginRedirect === 'function') {
          window.requireLoginRedirect('Please sign in to add shoes to your bag.');
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then(data => {
        if (data && data.status === 'success' && Array.isArray(data.items)) {
          this._applyServerCartItems(data.items);
        }
      })
      .catch(() => {});

    return cart;
  },

  updateCartQuantity(productId, size, quantity) {
    let cart = this.getCart();
    const pid = this._canonicalProductKey(productId);
    const normSize = this.normalizeSize(size);
    if (quantity <= 0) {
      cart = cart.filter(item => !(String(item.productId).toLowerCase() === pid.toLowerCase() && this.normalizeSize(item.size) === normSize));
    } else {
      const capped = Math.min(5, Math.max(1, Number(quantity) || 1));
      const item = cart.find(i => String(i.productId).toLowerCase() === pid.toLowerCase() && this.normalizeSize(i.size) === normSize);
      if (item) item.quantity = capped;
    }
    this.safeSet(this.getCartStorageKey(), JSON.stringify(cart));
    this.emitEvent('cart-changed');

    // Async Database Sync
    fetch('/api/cart/update/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': this.getCsrfToken()
      },
      body: JSON.stringify({ productId: pid, size: normSize, quantity })
    })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && data.status === 'success' && Array.isArray(data.items)) {
          this._applyServerCartItems(data.items);
        }
      })
      .catch(() => {});

    return cart;
  },

  removeFromCart(productId, size) {
    let cart = this.getCart();
    const pid = this._canonicalProductKey(productId);
    const normSize = this.normalizeSize(size);
    cart = cart.filter(item => !(String(item.productId).toLowerCase() === pid.toLowerCase() && this.normalizeSize(item.size) === normSize));
    this.safeSet(this.getCartStorageKey(), JSON.stringify(cart));
    this.emitEvent('cart-changed');

    // Async Database Sync
    fetch('/api/cart/remove/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': this.getCsrfToken()
      },
      body: JSON.stringify({ productId: pid, size: normSize })
    })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && data.status === 'success' && Array.isArray(data.items)) {
          this._applyServerCartItems(data.items);
        }
      })
      .catch(() => {});

    return cart;
  },

  clearCart() {
    this.safeRemove(this.getCartStorageKey());
    this.emitEvent('cart-changed');

    // Async Database Sync
    fetch('/api/cart/clear/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': this.getCsrfToken()
      }
    }).catch(() => {});
  },

  async syncCartWithServer() {
    try {
      const localCart = this.getCart();
      const res = await fetch('/api/cart/sync/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': this.getCsrfToken()
        },
        body: JSON.stringify({ items: localCart })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'success' && Array.isArray(data.items)) {
          const syncedCart = data.items.map(it => ({
            productId: it.productId || (it.shoeId ? `db-${it.shoeId}` : it.id),
            size: it.size,
            quantity: Math.min(5, Math.max(1, Number(it.quantity) || 1))
          }));
          this.safeSet(this.getCartStorageKey(), JSON.stringify(syncedCart));
          this.emitEvent('cart-changed');
        }
      }
    } catch (e) {
      // Fallback silently to offline local cart
    }
  },

  getCartCount() {
    const cart = this.getCart();
    return cart.reduce((total, item) => total + Math.min(5, Math.max(1, Number(item.quantity) || 1)), 0);
  },

  getCartDetailed() {
    const cart = this.getCart();
    return cart.map(item => {
      let product = this.getProductById(item.productId);
      if (!product && window.DEMO_PRODUCTS && Array.isArray(window.DEMO_PRODUCTS)) {
        product = window.DEMO_PRODUCTS.find(p => String(p.id).toLowerCase() === String(item.productId).toLowerCase());
      }
      if (!product) {
        const all = this.getProducts();
        product = (all && all.length) ? all[0] : {
          name: 'Authentic Footwear',
          brand: 'Listed Shoes',
          sellingPrice: 9499,
          price: 9499,
          images: ['https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80']
        };
      }
      const price = Number(product.sellingPrice || product.price || 9499);
      if (!product.images || !Array.isArray(product.images) || !product.images.length) {
        product.images = [product.image || product.img || product.thumbnail || 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80'];
      }
      return {
        ...item,
        product,
        lineTotal: price * item.quantity
      };
    });
  },

  getCartSubtotal() {
    const detailed = this.getCartDetailed();
    return detailed.reduce((sum, item) => sum + item.lineTotal, 0);
  },

  getAppliedCoupon() {
    try {
      const coupon = this.safeGet(this.KEYS.COUPON);
      return coupon ? JSON.parse(coupon) : null;
    } catch (e) {
      return null;
    }
  },

  applyCoupon(code) {
    const cleanCode = (code || '').trim().toUpperCase();
    let coupon = null;

    if (cleanCode === 'WELCOME10') {
      coupon = { code: 'WELCOME10', discountPercent: 10, description: '10% Welcome Discount for New Collectors' };
    } else if (cleanCode === 'SNEAKERHEAD') {
      coupon = { code: 'SNEAKERHEAD', discountFlat: 1000, description: '₹1,000 Off Exclusive Deadstock Drop' };
    } else if (cleanCode === 'VIP20') {
      coupon = { code: 'VIP20', discountPercent: 20, description: '20% VIP Vault Club Savings' };
    } else if (cleanCode === 'FIRSTPAIR') {
      coupon = { code: 'FIRSTPAIR', discountFlat: 500, description: '₹500 Off Your First Sneaker Order' };
    } else {
      return { success: false, message: 'Invalid promo code. Try "WELCOME10", "SNEAKERHEAD", or "VIP20"' };
    }

    this.safeSet(this.KEYS.COUPON, JSON.stringify(coupon));
    this.emitEvent('cart-changed');
    return { success: true, coupon };
  },

  async applyCouponAsync(code, subtotal) {
    const cleanCode = (code || '').trim().toUpperCase();
    if (!cleanCode) {
      return { success: false, message: 'Please enter a coupon code.' };
    }
    try {
      const resp = await fetch('/api/coupons/apply/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': this.getCsrfToken()
        },
        body: JSON.stringify({ code: cleanCode, subtotal: subtotal || this.getCartSubtotal() })
      });
      const data = await resp.json();
      if (data.status === 'success') {
        this.safeSet(this.KEYS.COUPON, JSON.stringify(data.coupon));
        this.emitEvent('cart-changed');
        return { success: true, coupon: data.coupon, discount: data.discount, message: data.message };
      } else {
        return { success: false, message: data.message || 'Invalid coupon code.' };
      }
    } catch (err) {
      // Fallback to local synchronous check if network is offline
      return this.applyCoupon(cleanCode);
    }
  },

  removeCoupon() {
    this.safeRemove(this.KEYS.COUPON);
    this.emitEvent('cart-changed');
  },

  getCartCalculations() {
    const subtotal = this.getCartSubtotal();
    const coupon = this.getAppliedCoupon();
    let discount = 0;

    if (coupon && subtotal > 0) {
      const minOrder = Number(coupon.minOrderAmount || 0);
      if (!minOrder || subtotal >= minOrder) {
        if (coupon.discountPercent) {
          discount = Math.round((subtotal * Number(coupon.discountPercent)) / 100);
          const maxDisc = Number(coupon.maxDiscount || 0);
          if (maxDisc > 0 && discount > maxDisc) {
            discount = maxDisc;
          }
        } else if (coupon.discountFlat) {
          discount = Math.min(Number(coupon.discountFlat), subtotal);
        }
      }
    }

    const shipping = subtotal > 15000 || subtotal === 0 ? 0 : 499;
    const total = Math.max(0, subtotal - discount + shipping);

    return {
      subtotal,
      discount,
      shipping,
      total,
      coupon
    };
  },

  // ------------------------------------------------------------------------
  // Wishlist Operations
  // ------------------------------------------------------------------------
  getWishlist() {
    try {
      // Admin accounts do not maintain a buyer wishlist
      if (window.serverUser && window.serverUser.role === 'admin') {
        return [];
      }
      const raw = this.safeGet(this.getWishlistStorageKey());
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  },

  setWishlist(ids) {
    const unique = [];
    const seen = new Set();
    (Array.isArray(ids) ? ids : []).forEach(id => {
      if (!id) return;
      const raw = String(id).trim();
      const clean = raw.replace(/^db-/, '').toLowerCase();
      if (!seen.has(clean)) {
        seen.add(clean);
        unique.push(raw);
      }
    });
    this.safeSet(this.getWishlistStorageKey(), JSON.stringify(unique));
    this.emitEvent('wishlist-changed');
    return unique;
  },

  isInWishlist(productId) {
    const wishlist = this.getWishlist();
    if (wishlist.includes(productId)) return true;
    const clean = String(productId).replace('db-', '');
    return wishlist.some(id => String(id) === clean || String(id) === `db-${clean}`);
  },

  toggleWishlist(productId, onSynced) {
    if (!this.isAuthenticated()) {
      if (typeof window.requireLoginRedirect === 'function') {
        window.requireLoginRedirect('Please sign in to save shoes to your wishlist.');
      }
      return { added: false, count: 0, loginRequired: true };
    }
    let wishlist = this.getWishlist();
    let added = false;
    const clean = String(productId).replace('db-', '');
    const existingIndex = wishlist.findIndex(id => String(id) === String(productId) || String(id).replace('db-', '') === clean);
    if (existingIndex > -1) {
      wishlist.splice(existingIndex, 1);
      added = false;
    } else {
      wishlist.push(productId);
      added = true;
    }
    this.safeSet(this.getWishlistStorageKey(), JSON.stringify(wishlist));
    this.emitEvent('wishlist-changed');

    // Single authoritative Async Database Sync with Backend
    fetch(`/api/wishlist/toggle/${encodeURIComponent(productId)}/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': this.getCsrfToken()
      }
    })
      .then(async r => {
        if (r.status === 401 && typeof window.requireLoginRedirect === 'function') {
          window.requireLoginRedirect('Please sign in to save shoes to your wishlist.');
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then(data => {
        if (data && data.status === 'success') {
          if (data.count !== undefined) {
            document.querySelectorAll('.nav-wishlist-count, #nav-wishlist-badge').forEach(b => {
              b.textContent = data.count;
              b.style.display = data.count > 0 ? 'inline-flex' : 'none';
            });
          }
          if (typeof onSynced === 'function') {
            onSynced(data);
          }
        }
      })
      .catch(() => {});

    return { added, count: wishlist.length };
  },

  getWishlistCount() {
    return this.getWishlist().length;
  },

  // ------------------------------------------------------------------------
  // User Authentication & Roles (Buyer / Seller)
  // ------------------------------------------------------------------------
  getUser() {
    try {
      const raw = this.safeGet(this.KEYS.AUTH);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  login(email, password, role = 'buyer') {
    const user = {
      id: 'usr-' + Date.now().toString().slice(-4),
      fullName: email.split('@')[0].replace('.', ' '),
      email: email,
      role: role,
      shopName: role === 'seller' ? 'My Shoe Boutique' : null,
      avatar: email.slice(0, 2).toUpperCase()
    };
    this.safeSet(this.KEYS.AUTH, JSON.stringify(user));
    this.emitEvent('auth-changed');
    return user;
  },

  register(userData) {
    const user = {
      id: 'usr-' + Date.now().toString().slice(-4),
      fullName: userData.fullName || 'Shoe Collector',
      email: userData.email,
      role: userData.role || 'buyer',
      shopName: userData.role === 'seller' ? (userData.shopName || 'Independent Sneaker Shop') : null,
      avatar: (userData.fullName || 'U').slice(0, 2).toUpperCase()
    };
    this.safeSet(this.KEYS.AUTH, JSON.stringify(user));
    this.emitEvent('auth-changed');
    return user;
  },

  switchRole(targetRole) {
    const user = this.getUser();
    if (user) {
      user.role = targetRole;
      if (targetRole === 'seller' && !user.shopName) {
        user.shopName = 'Sole Artisans';
      }
      this.safeSet(this.KEYS.AUTH, JSON.stringify(user));
      this.emitEvent('auth-changed');
      return user;
    }
    return null;
  },

  logout() {
    this.safeRemove(this.KEYS.AUTH);
    this.emitEvent('auth-changed');
    this.emitEvent('cart-changed');
    this.emitEvent('wishlist-changed');
  },

  // ------------------------------------------------------------------------
  // Orders Operations
  // ------------------------------------------------------------------------
  getOrdersStorageKey() {
    return `${this.KEYS.ORDERS}_${this.getUserScope()}`;
  },

  getOrders() {
    try {
      // If server provided orders list (even empty []), trust the server authoritative data for logged user
      if (window.serverOrders !== undefined && Array.isArray(window.serverOrders)) {
        if (this.getUserScope() !== 'guest') {
          return window.serverOrders;
        }
      }
      const raw = this.safeGet(this.getOrdersStorageKey());
      let localOrders = raw ? JSON.parse(raw) : [];
      if (window.serverOrders && Array.isArray(window.serverOrders) && window.serverOrders.length > 0) {
        const serverIds = new Set(window.serverOrders.map(o => String(o.id)));
        const uniqueLocal = localOrders.filter(o => !serverIds.has(String(o.id)));
        return [...window.serverOrders, ...uniqueLocal];
      }
      return localOrders;
    } catch (e) {
      return window.serverOrders || [];
    }
  },

  async cancelOrder(orderId, reason) {
    try {
      const resp = await fetch(`/api/orders/${orderId}/cancel/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': window.csrfToken || this.getCsrfToken() || ''
        },
        body: JSON.stringify({ reason: reason || 'Customer requested cancellation' })
      });
      const data = await resp.json();
      if (data.status === 'success') {
        const orders = this.getOrders().map(o => o.id === orderId ? { ...o, ...data.order } : o);
        this.safeSet(this.KEYS.ORDERS, JSON.stringify(orders));
        this.emitEvent('orders-changed', { orderId, order: data.order });
        return { success: true, order: data.order, message: data.message };
      }
      return { success: false, message: data.message || 'Failed to cancel order' };
    } catch (err) {
      return { success: false, message: err.message };
    }
  },

  async returnOrder(orderId, reason) {
    try {
      const resp = await fetch(`/api/orders/${orderId}/return/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': window.csrfToken || this.getCsrfToken() || ''
        },
        body: JSON.stringify({ reason: reason || 'Size / Fit issue' })
      });
      const data = await resp.json();
      if (data.status === 'success') {
        const orders = this.getOrders().map(o => o.id === orderId ? { ...o, ...data.order } : o);
        this.safeSet(this.KEYS.ORDERS, JSON.stringify(orders));
        this.emitEvent('orders-changed', { orderId, order: data.order });
        return { success: true, order: data.order, message: data.message };
      }
      return { success: false, message: data.message || 'Failed to request return' };
    } catch (err) {
      return { success: false, message: err.message };
    }
  },

  async getOrderTracking(orderId) {
    try {
      const resp = await fetch(`/api/orders/${orderId}/tracking/`);
      const data = await resp.json();
      return data;
    } catch (err) {
      return { status: 'error', message: err.message };
    }
  },

  createOrder(orderData) {
    const orders = this.getOrders();
    const newOrder = {
      id: orderData.id || ('LS-2026-' + Math.floor(1000 + Math.random() * 9000)),
      date: new Date().toISOString().split('T')[0],
      status: 'Confirmed',
      paymentStatus: 'Paid',
      ...orderData
    };
    orders.unshift(newOrder);
    this.safeSet(this.KEYS.ORDERS, JSON.stringify(orders));
    this.clearCart();
    this.removeCoupon();
    this.emitEvent('orders-changed');
    return newOrder;
  },

  // ------------------------------------------------------------------------
  // Global Search Engine
  // ------------------------------------------------------------------------
  searchGlobal(query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return { products: [], brands: [], shops: [] };

    const products = this.getProducts().filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.model.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.colorway.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    ).slice(0, 6);

    const brands = (window.DEMO_BRANDS || []).filter(b =>
      b.name.toLowerCase().includes(q) ||
      b.description.toLowerCase().includes(q)
    ).slice(0, 4);

    const shops = (window.DEMO_SHOPS || []).filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.bio.toLowerCase().includes(q) ||
      s.location.toLowerCase().includes(q)
    ).slice(0, 4);

    return { products, brands, shops };
  },

  // ------------------------------------------------------------------------
  // Event Dispatcher for Cross-Component Sync
  // ------------------------------------------------------------------------
  emitEvent(eventName, detail = {}) {
    window.dispatchEvent(new CustomEvent('listedshoes:' + eventName, { detail }));
    window.dispatchEvent(new CustomEvent('listedshoes:state-changed', { detail: { eventName, ...detail } }));
  }
};

// Initialize on script parse
Store.init();

if (typeof window !== 'undefined') {
  window.Store = Store;
}
