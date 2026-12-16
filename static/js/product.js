/**
 * LISTED SHOES - PRODUCT DETAIL PAGE CONTROLLER
 * Multi-angle gallery, zoom viewer, dynamic size selector, stock validation,
 * Add to Cart / Buy Now CTAs, seller card, specs accordions, and related shoes.
 */

(function () {
  'use strict';

  let currentProduct = null;
  let selectedSize = null;
  let quantity = 1;

  document.addEventListener('DOMContentLoaded', function () {
    if (!document.getElementById('product-detail-view')) return;

    loadProduct();
    bindProductEvents();
  });

  function resolveUrl(page) {
    const langMatch = window.location.pathname.match(/^\/([a-z]{2})\//i);
    const lang = langMatch ? langMatch[1] : 'en';
    if (page === 'checkout') return `/${lang}/checkout/`;
    if (page === 'cart') return `/${lang}/cart/`;
    if (page === 'marketplace') return `/${lang}/marketplace/`;
    if (page === 'shop-detail') return `/${lang}/shop-detail/`;
    if (page === 'shops') return `/${lang}/shops/`;
    return `/${lang}/${page}/`;
  }

  function productMatches(p, id) {
    if (!p || !id) return false;
    const clean = String(id).trim().toLowerCase();
    const pId = String(p.id || '').toLowerCase();
    const dbId = String(p.dbId || '').toLowerCase();
    const pSku = String(p.sku || '').toLowerCase();
    const pSlug = String(p.slug || '').toLowerCase();
    const pName = String(p.name || '').toLowerCase();
    return (
      pId === clean ||
      dbId === clean ||
      `db-${dbId}` === clean ||
      pId.replace('db-', '') === clean.replace('db-', '') ||
      pSku === clean ||
      pSlug === clean ||
      pName === clean
    );
  }

  function loadProduct() {
    const params = new URLSearchParams(window.location.search);
    let productId = params.get('id') || params.get('product') || params.get('productId') || params.get('shoe') || params.get('item');

    // Also support path-based ID e.g. /product/ls-023/ or /product/2/ or /product/db-2/
    if (!productId) {
      const match = window.location.pathname.match(/\/product\/([^\/]+)\/?/);
      if (match && match[1] && match[1] !== 'index.html' && match[1] !== 'product.html') {
        productId = match[1];
      }
    }

    // 1. If serverProduct was provided by Django backend AND matches requested productId (or no ID requested)
    if (window.serverProduct) {
      if (!productId || productMatches(window.serverProduct, productId)) {
        currentProduct = window.serverProduct;
      }
    }

    // 2. If not matched yet, search by productId in Store
    if (!currentProduct && productId && window.Store && typeof window.Store.getProductById === 'function') {
      currentProduct = window.Store.getProductById(productId);
    }

    // 3. Search in DEMO_PRODUCTS directly
    if (!currentProduct && productId && typeof window.DEMO_PRODUCTS !== 'undefined' && Array.isArray(window.DEMO_PRODUCTS)) {
      currentProduct = window.DEMO_PRODUCTS.find(p => productMatches(p, productId));
    }

    // 4. Search in serverShoes array
    if (!currentProduct && productId && window.serverShoes && Array.isArray(window.serverShoes)) {
      currentProduct = window.serverShoes.find(p => productMatches(p, productId));
    }

    // 5. If no specific ID was requested, accept serverProduct
    if (!currentProduct && !productId && window.serverProduct) {
      currentProduct = window.serverProduct;
    }

    // 6. Safe fallbacks
    if (!currentProduct && window.serverProduct) {
      currentProduct = window.serverProduct;
    }
    if (!currentProduct && window.Store && typeof window.Store.getProducts === 'function') {
      const all = window.Store.getProducts();
      if (all && all.length > 0) currentProduct = all[0];
    }
    if (!currentProduct && typeof window.DEMO_PRODUCTS !== 'undefined' && window.DEMO_PRODUCTS.length > 0) {
      currentProduct = window.DEMO_PRODUCTS[0];
    }

    if (!currentProduct) {
      currentProduct = {
        id: 'ls-001',
        name: 'Air Jordan 1 Retro High OG',
        brand: 'Nike',
        model: 'Air Jordan 1 High',
        sku: 'DZ5485-612',
        category: 'Sneakers',
        colorway: 'Chicago Lost & Found',
        material: 'Cracked Leather & Rubber Cupsole',
        condition: 'New',
        releaseYear: 2022,
        releaseDate: 'Nov 19, 2022',
        retailPrice: 16995,
        sellingPrice: 28999,
        stock: 4,
        sizes: [7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11],
        availableSizes: [8, 8.5, 9, 10, 10.5],
        seller: { name: 'Sneaker Vault', location: 'Mumbai, IN', rating: 4.95 },
        images: ['https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80'],
        description: 'The Air Jordan 1 Retro High OG brings back the coveted 1985 silhouette with vintage aesthetics and cracked leather quarter panels.',
        authenticityStatus: 'Verified Authentic by Listed Check'
      };
    }

    // Normalizing sizes
    const allSizes = (currentProduct.sizes && currentProduct.sizes.length)
      ? currentProduct.sizes
      : [7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11];

    const availStrings = (currentProduct.availableSizes && currentProduct.availableSizes.length)
      ? currentProduct.availableSizes.map(s => String(s).replace(/^UK\s*/i, '').trim())
      : allSizes.map(s => String(s).replace(/^UK\s*/i, '').trim());

    // Default to first available size
    const firstAvail = allSizes.find(sz => availStrings.includes(String(sz).replace(/^UK\s*/i, '').trim()));
    selectedSize = firstAvail !== undefined
      ? String(firstAvail).replace(/^UK\s*/i, '').trim()
      : String(allSizes[0]).replace(/^UK\s*/i, '').trim();

    renderProduct();
    renderRelatedShoes();
  }

  function getProductImages(p) {
    let images = [];
    if (Array.isArray(p.images) && p.images.length > 0) {
      images = p.images.filter(img => typeof img === 'string' && img.trim().length > 0);
    }
    if (images.length === 0) {
      const single = p.image || p.img || p.imageUrl || p.photo || p.thumbnail;
      if (typeof single === 'string' && single.trim()) {
        images = [single.trim()];
      }
    }
    if (images.length === 0) {
      images = ['https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80'];
    }
    return images;
  }

  function findVariantForSize(sz) {
    if (!currentProduct) return null;
    const clean = String(sz).replace(/^UK\s*/i, '').trim();
    const variants = currentProduct.variants;
    if (!Array.isArray(variants) || variants.length === 0) return null;
    return variants.find(v => {
      const vClean = String(v.cleanSize || v.size || '').replace(/^UK\s*/i, '').trim();
      return vClean === clean;
    });
  }

  function updateSelectedSizeState(sz) {
    if (!currentProduct) return;
    const cleanSz = String(sz).replace(/^UK\s*/i, '').trim();
    const variant = findVariantForSize(cleanSz);
    const formatINR = window.formatINR || function (num) { return '₹' + Number(num).toLocaleString('en-IN'); };

    // 1. Dynamic Variant Price
    const basePrice = currentProduct.sellingPrice || currentProduct.price || 0;
    const activePrice = (variant && variant.price && Number(variant.price) > 0) ? Number(variant.price) : basePrice;

    const priceEl = document.getElementById('product-price-val');
    if (priceEl) {
      priceEl.textContent = formatINR(activePrice);
      priceEl.style.transition = 'transform 0.15s ease, color 0.15s ease';
      priceEl.style.transform = 'scale(1.04)';
      setTimeout(() => { if (priceEl) priceEl.style.transform = 'scale(1)'; }, 150);
    }

    // Mobile sticky bar price
    const mobileBuyPrice = document.querySelector('.mobile-buy-price');
    if (mobileBuyPrice) {
      mobileBuyPrice.textContent = formatINR(activePrice);
    }

    // 2. Dynamic Variant Stock Indicator & Button State
    const stockEl = document.getElementById('product-stock-note');
    const addToCartBtn = document.getElementById('add-to-cart-cta') || document.getElementById('add-to-cart-btn');
    const buyNowBtn = document.getElementById('buy-now-cta');
    const mobileStickyBtn = document.getElementById('mobile-sticky-add-cart-btn');

    const variantStock = (variant && variant.stock !== undefined) ? Number(variant.stock) : Number(currentProduct.stock || 4);
    const isOutOfStock = (variant && variant.isActive === false) || variantStock <= 0;

    if (stockEl) {
      if (isOutOfStock) {
        stockEl.innerHTML = `<span style="color:#dc2626; font-weight:700; display:inline-flex; align-items:center; gap:5px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          Size UK ${cleanSz} is currently Sold Out · Notify Me When Available
        </span>`;
      } else if (variantStock <= 3) {
        stockEl.innerHTML = `<span style="color:#d97706; font-weight:700; display:inline-flex; align-items:center; gap:5px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          Limited Stock: Only ${variantStock} pair${variantStock > 1 ? 's' : ''} left in Size UK ${cleanSz}!
        </span>`;
      } else {
        stockEl.innerHTML = `<span style="color:#15803d; font-weight:700; display:inline-flex; align-items:center; gap:5px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          ✓ Size UK ${cleanSz} in Stock (${variantStock} pairs available) · Ready for Insured Dispatch
        </span>`;
      }
    }

    // Toggle button state
    if (addToCartBtn) {
      addToCartBtn.disabled = isOutOfStock;
      if (isOutOfStock) {
        addToCartBtn.innerHTML = `<span>Sold Out in UK ${cleanSz}</span>`;
        addToCartBtn.style.opacity = '0.55';
        addToCartBtn.style.cursor = 'not-allowed';
      } else {
        addToCartBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <path d="M16 10a4 4 0 0 1-8 0" />
          </svg>
          Add to Cart
        `;
        addToCartBtn.style.opacity = '1';
        addToCartBtn.style.cursor = 'pointer';
      }
    }

    if (buyNowBtn) {
      buyNowBtn.disabled = isOutOfStock;
      buyNowBtn.style.opacity = isOutOfStock ? '0.55' : '1';
      buyNowBtn.style.cursor = isOutOfStock ? 'not-allowed' : 'pointer';
      buyNowBtn.textContent = isOutOfStock ? `Sold Out in UK ${cleanSz}` : 'Buy Now with Express Checkout';
    }

    if (mobileStickyBtn) {
      mobileStickyBtn.disabled = isOutOfStock;
      const span = mobileStickyBtn.querySelector('span');
      if (span) span.textContent = isOutOfStock ? `Sold Out (${cleanSz})` : 'Add to Cart';
    }

    // 3. Dynamic SKU update if variant has specific SKU
    const colorwayEl = document.getElementById('product-colorway-text');
    if (colorwayEl) {
      const activeSku = (variant && variant.sku) ? variant.sku : (currentProduct.sku || '');
      colorwayEl.textContent = `${currentProduct.colorway || 'Original Edition'}${activeSku ? ' · SKU: ' + activeSku : ''}`;
    }
  }

  const BRAND_SVGS = {
    'new balance': `<svg class="wine-logo-icon" width="28" height="22" viewBox="0 0 32 24" fill="currentColor"><path d="M2 18.5h5.5l1.6-4.5H4.2l1.3-3.6h5.8l1.6-4.5H7.7L9 2.3h8.2l-5.8 16.2H18c4.2 0 7-2.3 7-5.5 0-2.3-1.4-4-3.5-4.7 1.6-.8 2.6-2.2 2.6-4.1C24.1 1.7 21.8 0 17.5 0H0l2 5.6h4.5L5 9.2H.5L2 13.5h3.6L2 18.5zm15-13.8c1.6 0 2.5.8 2.5 2 0 1.3-1 2.2-2.7 2.2h-3.4l1.5-4.2h2.1zm-2.2 6.3h2.6c1.8 0 2.8.9 2.8 2.3 0 1.5-1.2 2.5-3 2.5h-3.7l1.3-4.8z"/></svg>`,
    'nb': `<svg class="wine-logo-icon" width="28" height="22" viewBox="0 0 32 24" fill="currentColor"><path d="M2 18.5h5.5l1.6-4.5H4.2l1.3-3.6h5.8l1.6-4.5H7.7L9 2.3h8.2l-5.8 16.2H18c4.2 0 7-2.3 7-5.5 0-2.3-1.4-4-3.5-4.7 1.6-.8 2.6-2.2 2.6-4.1C24.1 1.7 21.8 0 17.5 0H0l2 5.6h4.5L5 9.2H.5L2 13.5h3.6L2 18.5zm15-13.8c1.6 0 2.5.8 2.5 2 0 1.3-1 2.2-2.7 2.2h-3.4l1.5-4.2h2.1zm-2.2 6.3h2.6c1.8 0 2.8.9 2.8 2.3 0 1.5-1.2 2.5-3 2.5h-3.7l1.3-4.8z"/></svg>`,
    "arc'teryx": `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 6c-3 0-5 2-5 5v3c0 3 2 5 5 5s5-2 5-5v-3c0-3-2-5-5-5zM7 9l-4 2M7 13l-4 1M17 9l4 2M17 13l4 1M10 22l2-4 2 4M9 11h6M9 15h6"/></svg>`,
    'arcteryx': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 6c-3 0-5 2-5 5v3c0 3 2 5 5 5s5-2 5-5v-3c0-3-2-5-5-5zM7 9l-4 2M7 13l-4 1M17 9l4 2M17 13l4 1M10 22l2-4 2 4M9 11h6M9 15h6"/></svg>`,
    'nike': `<svg class="wine-logo-icon" width="28" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M21.7 4.2c-7.3 5.4-12.8 11.2-16.5 14.8-1.9 1.8-3.4 2.1-4.2 1.3-.9-.9-.3-2.6 1.4-4.7 3.5-4.2 9.6-9.1 19.3-11.4z"/></svg>`,
    'adidas': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 18.5H18.7L13.8 10l2.8-4.8 5.3 13.3zM14.6 18.5h-3.2L7.6 12l2.3-4 4.7 10.5zm-7.3 0H4.1L2 14.9l2-3.4 3.3 7z"/></svg>`,
    'jordan': `<svg class="wine-logo-icon" width="24" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12.8 2.2a1.3 1.3 0 1 0-1.3-1.3 1.3 1.3 0 0 0 1.3 1.3zm6.6 6.5l-4.5 2.1-.8-2.6 3.9-3.2-.8-.9-4.8 3.5-.8-.1-.9-2.1-1.6.6.9 2.6-1.5 2.8-2.6 1.8-3.1-1.6-.6 1 3.5 1.9 2.3-1.4 1.3 3.5-3.6 7.4 1.2.6 3.7-7.1 2.3 1.8 2.7 5.9 1.2-.5-2.5-6.3-2-2.1 1.4-2.8 4.2-1.9z"/></svg>`,
    'asics': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M14.5 3c-5.2 0-9.8 3.5-11.2 8.5C1.8 16.8 5.7 21 11 21c4.8 0 8.8-3.1 10.3-7.5l-3.3-1.1c-.9 2.7-3.4 4.6-6.4 4.6-3.4 0-6-2.5-5.3-5.9.8-3.3 3.8-5.6 7.2-5.6 2.4 0 4.5 1.1 5.7 2.8l2.7-1.9C19.7 4.2 17.2 3 14.5 3z"/></svg>`,
    'vans': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M2.5 7h4.8l2.6 6.8h.1L12.5 7h10v2.4h-7.6l-3.4 7.6H9.2L6.1 9.4H2.5z"/></svg>`,
    'puma': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M21.5 5.5c-.8.2-1.6.1-2.2-.4-.7-.5-1.1-1.3-1.1-2.2-.8.5-1.8.8-2.8.7-1.5-.1-2.7-.9-3.7-2-.3 1.2-1.1 2.2-2.2 2.8-.7.4-1.5.5-2.3.4 0 .9-.4 1.7-1 2.3-1 1-2.4 1.4-3.7 1.2C3.1 9.5 4.5 11 6.3 11.5c1.4.4 2.8.2 4-.6l2.1 2.1c-1.3 1.3-3.1 2.1-5 2.2l.5 1.5c2.4-.2 4.7-1.2 6.3-2.9l2.8 2.8c-1.5 1.7-3.7 2.7-6 2.7l.4 1.5c2.8 0 5.5-1.2 7.3-3.3l2.8 1.4.7-1.5-2.2-1.1c.8-1.5 1-3.2.7-4.9l2.2-2.2-1.4-1.4-1.5 1.5c.3-1.3.1-2.6-.5-3.8z"/></svg>`,
    'converse': `<svg class="wine-logo-icon" width="24" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 3.2l1.9 4.3 4.6.4-3.5 3.1 1 4.5-4-2.3-4 2.3 1-4.5-3.5-3.1 4.6-.4z"/></svg>`,
    'salomon': `<svg class="wine-logo-icon" width="24" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm3.8 6.5c-.3 1.5-1.6 2.7-3.2 2.7H9.5v2.2h4.2c1.7 0 3.1 1.4 3.1 3.1s-1.4 3.1-3.1 3.1H8.2V17h5.5c.6 0 1.1-.5 1.1-1.1s-.5-1.1-1.1-1.1H9.5c-1.7 0-3.1-1.4-3.1-3.1s1.4-3.1 3.1-3.1h4.2V6.4H8.2V4.2h5.5c1.7 0 3.1 1.4 3.1 3.1z"/></svg>`,
    'reebok': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M2.5 15.5l9-3.5-9-3.5v-3l19 8-19 8v-6zm9-3.5l10-4v2.5l-6.5 2.5 6.5 2.5v2.5l-10-6z"/></svg>`,
    'hoka': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M2.5 14c3.5-1 7-3.5 10.5-8.5C14 9 17.5 12 21.5 13c-4 .5-7.5-1.5-10-5C9.5 11.5 6 13.5 2.5 14z"/></svg>`,
    'timberland': `<svg class="wine-logo-icon" width="24" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c-1.5 2-2 3.5-2 5 0 .8.3 1.5.8 2.1-1.5.4-2.8 1.5-2.8 3.1 0 1.2.7 2.3 1.8 2.8-.8.6-1.3 1.5-1.3 2.5 0 1.7 1.3 3.1 3 3.4V22h5v-1.1c1.7-.3 3-1.7 3-3.4 0-1-.5-1.9-1.3-2.5 1.1-.5 1.8-1.6 1.8-2.8 0-1.6-1.3-2.7-2.8-3.1.5-.6.8-1.3.8-2.1 0-1.5-.5-3-2-5h-4z"/></svg>`,
    'veja': `<svg class="wine-logo-icon" width="24" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h4.5l3.5 10.5L15.5 4H20l-6 16h-4L4 4z"/></svg>`,
    'fila': `<svg class="wine-logo-icon" width="24" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M4 3h16v4.5H9.5v3.2h8.5v4.2H9.5V21H4V3z"/></svg>`,
    'brooks': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3 15l8-6 8 6-3 2.5-5-3.8-5 3.8L3 15zm0-5l8-6 8 6-3 2.5-5-3.8-5 3.8L3 10z"/></svg>`,
    'mizuno': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M2.5 16c4.5-1.5 8.5-4.5 12-9 1 3 3 5 6.5 6.5-4 0-7.5-1.5-10-4.5-2.5 3.5-5.5 5.5-8.5 7z"/></svg>`,
    'bata': `<svg class="wine-logo-icon" width="24" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h8c2.8 0 5 1.8 5 4.2 0 1.5-.8 2.8-2.1 3.5C16.8 12.5 18 14 18 16c0 2.8-2.2 4.8-5.2 4.8H4V4zm4.2 3.6v3.2h3.5c1 0 1.8-.7 1.8-1.6s-.8-1.6-1.8-1.6H8.2zm0 6.4v3.6h4c1.1 0 2-.8 2-1.8s-.9-1.8-2-1.8H8.2z"/></svg>`,
    'default': `<svg class="wine-logo-icon" width="26" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 16.5c1.2-3.8 3.5-5.5 6-5.5 1.5 0 2.8.8 4 2.2l2.5-1.7c1.8-1.2 3.8-1.5 6-1 1 .2 1.5.8 1.5 1.8v2.2c0 1.1-.9 2-2 2H3.8c-.8 0-1.4-.7-1.3-1.5l.2-.5z"/><path d="M3 18.5h18.5"/></svg>`
  };

  function getBrandSvg(brandName) {
    const b = (brandName || '').toLowerCase().trim();
    for (const [key, svg] of Object.entries(BRAND_SVGS)) {
      if (key !== 'default' && (b === key || b.includes(key))) {
        return svg;
      }
    }
    return BRAND_SVGS['default'];
  }

  function updateHeaderBrandLogo(brandName) {
    const brand = (brandName || '').trim();
    const brandTitleEl = document.getElementById('wineHeaderBrandTitle');
    const iconWrapEl = document.getElementById('wineLogoIconWrapper');
    const logoLinkEl = document.getElementById('wineHeaderBrandLogo');

    if (brandTitleEl) {
      brandTitleEl.textContent = (brand || 'LISTED SHOES').toUpperCase();
    }
    if (logoLinkEl) {
      logoLinkEl.href = `${resolveUrl('marketplace')}?brand=${encodeURIComponent(brand || '')}`;
      logoLinkEl.title = `${brand || 'Listed Shoes'} Exclusive Boutique`;
    }
    if (iconWrapEl) {
      iconWrapEl.innerHTML = getBrandSvg(brand);
    }
  }

  function renderProduct() {
    const p = currentProduct;
    if (!p) return;
    const fallbackImage = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80';

    // Page Title
    document.title = `${p.name} (${p.colorway || 'Original'}) | Listed Shoes`;

    // Dynamic Boutique Header Brand Logo & Title (Changes dynamically for each shoe)
    updateHeaderBrandLogo(p.brand);

    // Sync Reviews Modal with Current Shoe
    const rShoeId = document.getElementById('review-shoe-id');
    if (rShoeId) rShoeId.value = p.id || p.dbId || '';

    const mShoeName = document.getElementById('modal-shoe-name-label');
    if (mShoeName) mShoeName.textContent = p.name || 'Shoe';

    // Sync Contact Modal with Current Shoe
    const cShoeId = document.getElementById('contact-shoe-id');
    if (cShoeId) cShoeId.value = p.id || p.dbId || '';

    const cShoeName = document.getElementById('contact-shoe-name-label');
    if (cShoeName) cShoeName.textContent = p.name || 'this sneaker';

    const cSubject = document.getElementById('contact-form-subject');
    if (cSubject) cSubject.value = `Inquiry regarding ${p.name || 'Sneaker'}`;

    // Breadcrumbs
    const bcBrand = document.getElementById('bc-product-brand');
    const bcName = document.getElementById('bc-product-name');
    if (bcBrand) {
      bcBrand.textContent = p.brand;
      bcBrand.href = `${resolveUrl('marketplace')}?brand=${encodeURIComponent(p.brand)}`;
    }
    if (bcName) bcName.textContent = p.name;

    // Gallery Images
    let images = getProductImages(p);
    const urlParams = new URLSearchParams(window.location.search);
    const clickedImg = urlParams.get('img') || urlParams.get('image');
    if (clickedImg && clickedImg.trim()) {
      images = [clickedImg.trim(), ...images.filter(img => img !== clickedImg.trim())];
    }

    const mainImg = document.getElementById('product-main-image');
    const viewer = document.getElementById('product-main-viewer');
    if (mainImg) {
      if (viewer) viewer.classList.add('is-img-loading');
      mainImg.src = images[0];
      mainImg.alt = `${p.name} - ${p.colorway || ''}`;

      const finishImg = () => {
        if (viewer) viewer.classList.remove('is-img-loading');
        mainImg.style.opacity = '1';
      };

      if (mainImg.complete && mainImg.naturalWidth > 0) {
        setTimeout(finishImg, 180);
      } else {
        mainImg.onload = finishImg;
      }

      mainImg.onerror = function () {
        this.onerror = null;
        this.src = fallbackImage;
        finishImg();
      };
    }

    const thumbsContainer = document.getElementById('product-gallery-thumbs');
    if (thumbsContainer) {
      thumbsContainer.innerHTML = images.map((imgUrl, idx) => `
        <div class="wine-thumb gallery-thumb ${idx === 0 ? 'active' : ''}" data-index="${idx}" data-src="${imgUrl}">
          <img src="${imgUrl}" alt="${p.name} angle ${idx + 1}" onerror="this.onerror=null;this.src='${fallbackImage}';" />
        </div>
      `).join('');
    }

    // Product Header Info
    const catPill = document.getElementById('product-category-pill');
    if (catPill) catPill.textContent = p.category || 'Sneakers';

    const vintageEl = document.getElementById('product-vintage-year');
    if (vintageEl) vintageEl.textContent = p.releaseYear || '2022';

    const brandEl = document.getElementById('product-brand-link');
    if (brandEl) {
      brandEl.textContent = `${p.brand || 'Nike'} · ${p.model || p.name}`;
      brandEl.href = `${resolveUrl('marketplace')}?brand=${encodeURIComponent((p.brand || 'Nike').toLowerCase())}`;
    }

    const titleEl = document.getElementById('product-title-text');
    if (titleEl) titleEl.textContent = p.name;

    const colorwayEl = document.getElementById('product-colorway-text');
    if (colorwayEl) {
      colorwayEl.textContent = `${p.colorway || 'Original Collector Edition'}${p.sku ? ' · SKU: ' + p.sku : ''}`;
    }

    // Condition Badge
    const badgeGroup = document.getElementById('product-badges-group');
    if (badgeGroup) {
      badgeGroup.innerHTML = `
        <span class="badge badge-verified" style="display:inline-flex; align-items:center; gap:5px;">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          ${p.authenticityStatus || 'Verified Authentic by Listed Shoes'}
        </span>
        <span class="badge badge-condition">Condition: ${p.condition || 'New (Deadstock)'}</span>
        ${p.badge ? `<span class="badge badge-${p.badge.toLowerCase()}">${p.badge}</span>` : ''}
      `;
    }

    // Price
    const priceEl = document.getElementById('product-price-val');
    const retailEl = document.getElementById('product-retail-val');
    const sellPrice = p.sellingPrice || p.price || 0;
    const formatINR = window.formatINR || function (num) { return '₹' + Number(num).toLocaleString('en-IN'); };

    if (priceEl) priceEl.textContent = formatINR(sellPrice);
    if (retailEl) {
      if (p.retailPrice && p.retailPrice !== sellPrice) {
        retailEl.textContent = `Retail Price: ${formatINR(p.retailPrice)}`;
        retailEl.style.display = 'block';
      } else {
        retailEl.style.display = 'none';
      }
    }

    // Sizes Grid
    const sizesGrid = document.getElementById('product-sizes-grid');
    if (sizesGrid) {
      const allSizes = (p.sizes && p.sizes.length) ? p.sizes : ((p.availableSizes && p.availableSizes.length) ? p.availableSizes : [7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11]);
      const availStrings = (p.availableSizes && p.availableSizes.length)
        ? p.availableSizes.map(s => String(s).replace(/^UK\s*/i, '').trim())
        : allSizes.map(s => String(s).replace(/^UK\s*/i, '').trim());

      // Auto-select first available size on load so user can Buy Now immediately
      if (!selectedSize && availStrings.length > 0) {
        selectedSize = availStrings[0];
      }

      sizesGrid.innerHTML = allSizes.map(sz => {
        const cleanSz = String(sz).replace(/^UK\s*/i, '').trim();
        const vObj = findVariantForSize(cleanSz);
        const isOutOfStock = vObj ? (vObj.stock <= 0 || vObj.isActive === false) : !availStrings.includes(cleanSz);
        const isSelected = cleanSz === String(selectedSize);
        return `
          <button type="button" 
                  class="wine-size-btn size-pill-btn ${isSelected ? 'active' : ''} ${isOutOfStock ? 'disabled' : ''}" 
                  data-size="${cleanSz}" 
                  ${isOutOfStock ? 'disabled title="Size UK ' + cleanSz + ' is currently sold out"' : ''}>
            UK ${cleanSz}
          </button>
        `;
      }).join('');
    }

    // Initialize variant stock and price state
    if (selectedSize) {
      updateSelectedSizeState(selectedSize);
    } else {
      // Stock indicator fallback
      const stockEl = document.getElementById('product-stock-note');
      if (stockEl) {
        const stockNum = Number(p.stock) || 4;
        if (stockNum <= 3) {
          stockEl.innerHTML = `<span style="color:#dc2626; font-weight:600;">Only ${stockNum} pairs left in stock</span>`;
        } else {
          stockEl.innerHTML = `<span style="color:#15803d; font-weight:600;">In Stock (${stockNum} units available)</span>`;
        }
      }
    }


    // Seller Box
    const seller = (typeof p.seller === 'object' && p.seller) ? p.seller : { name: p.seller || 'Sneaker Vault', location: 'Mumbai, IN', rating: 4.95, verified: true };
    const sellerName = document.getElementById('seller-box-name');
    const sellerLoc = document.getElementById('seller-box-location');
    const sellerLink = document.getElementById('seller-box-link');
    if (sellerName) sellerName.textContent = seller.name || 'Sneaker Vault';
    if (sellerLoc) sellerLoc.textContent = `${seller.location || 'Mumbai, IN'} · ★ ${seller.rating || 4.95} rating`;
    if (sellerLink) {
      const shopSlug = (seller.id || seller.slug || seller.name || 'sneaker-vault').toLowerCase().replace(/\s+/g, '-');
      sellerLink.href = `${resolveUrl('shop-detail')}?shop=${encodeURIComponent(shopSlug)}`;
    }

    // Wishlist Button State (Syncs floating image button & info panel button)
    const wishBtns = document.querySelectorAll('#product-wishlist-toggle, #product-info-wishlist-btn');
    if (wishBtns.length && window.Store && typeof window.Store.isInWishlist === 'function') {
      const isIn = window.Store.isInWishlist(p.id);
      wishBtns.forEach(btn => {
        btn.classList.toggle('active', isIn);
        btn.setAttribute('data-tooltip', isIn ? 'In Wishlist' : 'Add to Wishlist');
        const svg = btn.querySelector('svg');
        if (svg) {
          svg.setAttribute('fill', isIn ? '#e11d48' : 'none');
          svg.setAttribute('stroke', isIn ? '#e11d48' : 'currentColor');
        }
      });
    }

    // Description & Specifications (Styled to match the reference wine details table)
    const availSizesList = (p.availableSizes && p.availableSizes.length > 0)
      ? p.availableSizes.map(s => 'UK ' + s).join(', ')
      : 'UK 7.5, UK 8, UK 8.5, UK 9, UK 9.5, UK 10, UK 11';

    const specsTable = document.getElementById('product-specs-table');
    if (specsTable) {
      specsTable.innerHTML = `
        <tr>
          <td class="wine-details-label">Brand / Maker</td>
          <td class="wine-details-val">${p.brand || 'Listed Shoes Collectibles'}</td>
        </tr>
        <tr>
          <td class="wine-details-label">Silhouette / Model</td>
          <td class="wine-details-val">${p.model || p.name} · Archival Footwear</td>
        </tr>
        <tr>
          <td class="wine-details-label">Colorway</td>
          <td class="wine-details-val">${p.colorway || 'Original Edition'}</td>
        </tr>
        <tr>
          <td class="wine-details-label">Category</td>
          <td class="wine-details-val">${p.category || 'Sneakers'}</td>
        </tr>
        <tr>
          <td class="wine-details-label">Condition &amp; Grade</td>
          <td class="wine-details-val">${p.condition || 'Brand New (Deadstock &bull; Mint Tier)'}</td>
        </tr>
        <tr>
          <td class="wine-details-label">Available Sizes</td>
          <td class="wine-details-val">${availSizesList}</td>
        </tr>
        <tr>
          <td class="wine-details-label">SKU / Code</td>
          <td class="wine-details-val">${p.sku || 'LS-COLLECTIBLE'}</td>
        </tr>
        <tr>
          <td class="wine-details-label">Packaging</td>
          <td class="wine-details-val">Original Manufacturer Box &amp; Extra Spare Laces</td>
        </tr>
        <tr>
          <td class="wine-details-label">Authenticity Verification</td>
          <td class="wine-details-val">${p.authenticityStatus || '100% Physically Verified by Listed Shoes Specialists'}</td>
        </tr>
      `;
    }

    const descEl = document.getElementById('product-description-content');
    if (descEl) {
      if (p.description && p.description.trim()) {
        const paragraphs = p.description.split(/\n\s*\n/).filter(Boolean);
        descEl.innerHTML = paragraphs.map(para => `<p>${para.replace(/\n/g, '<br>')}</p>`).join('');
      } else {
        descEl.innerHTML = `
          <p>
            ${p.name} is one of the premier silhouettes in collectible footwear culture, celebrated for iconic design provenance and enduring aesthetic prestige. This edition preserves the coveted original proportions, authentic silhouette, and meticulous edge finishing.
          </p>
          <p>
            Constructed with ${p.material || 'full-grain leather, supple suede and cushioned rubber soles'}, each pair achieves a refined balance of structured support, collector appeal, and everyday comfort. The construction adheres to strict original specifications, featuring precise stitch tension, padded collar lining, and an encapsulated sole unit engineered for long-term preservation.
          </p>
          <p>
            Every sneaker listed on Listed Shoes sits within the expected market benchmark for authentic collectible footwear. To ensure complete collector confidence, our footwear specialists perform rigorous multi-point physical inspections prior to dispatch, validating box serial numbers, UV blacklight reactivity, panel alignment, and deadstock integrity under Listed Shoes Buyer Shield.
          </p>
        `;
      }
    }

    // Populate Related Chips & Seller Banner
    const chipBrand = document.getElementById('chip-brand');
    if (chipBrand) chipBrand.textContent = p.brand || 'Nike';
    const chipYear = document.getElementById('chip-year');
    if (chipYear) chipYear.textContent = p.releaseYear || '2022';
    const chipCat = document.getElementById('chip-category');
    if (chipCat) chipCat.textContent = p.category || 'Sneakers';

    const sellerBannerName = document.getElementById('seller-banner-name');
    if (sellerBannerName) {
      sellerBannerName.textContent = (seller && seller.name) ? seller.name : 'Sneaker Vault';
    }
  }

  function bindProductEvents() {
    // Gallery Thumb Click
    const thumbsContainer = document.getElementById('product-gallery-thumbs');
    const mainImg = document.getElementById('product-main-image');
    const viewer = document.getElementById('product-main-viewer');
    if (thumbsContainer && mainImg) {
      thumbsContainer.addEventListener('click', (e) => {
        const thumb = e.target.closest('.wine-thumb, .gallery-thumb');
        if (!thumb) return;

        document.querySelectorAll('.wine-thumb, .gallery-thumb').forEach(t => t.classList.remove('active'));
        thumb.classList.add('active');

        const newSrc = thumb.dataset.src;
        if (viewer) viewer.classList.add('is-img-loading');
        mainImg.style.opacity = '0.35';

        const temp = new Image();
        temp.src = newSrc;
        temp.onload = () => {
          mainImg.src = newSrc;
          setTimeout(() => {
            if (viewer) viewer.classList.remove('is-img-loading');
            mainImg.style.opacity = '1';
          }, 120);
        };
        temp.onerror = () => {
          mainImg.src = newSrc;
          if (viewer) viewer.classList.remove('is-img-loading');
          mainImg.style.opacity = '1';
        };
      });
    }

    // Image Zoom on Hover
    if (viewer && mainImg) {
      viewer.addEventListener('mousemove', (e) => {
        const rect = viewer.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        mainImg.style.transformOrigin = `${x}% ${y}%`;
        mainImg.style.transform = 'scale(1.45)';
      });

      viewer.addEventListener('mouseleave', () => {
        mainImg.style.transform = 'scale(1)';
      });
    }

    // Stop zoom jitter when hovering over floating action buttons on photo
    const floatingActions = document.querySelector('.photo-floating-actions');
    if (floatingActions) {
      floatingActions.addEventListener('mousemove', (e) => {
        e.stopPropagation();
      });
      floatingActions.addEventListener('mouseenter', () => {
        if (mainImg) mainImg.style.transform = 'scale(1)';
      });
    }

    // Size Selection
    const sizesGrid = document.getElementById('product-sizes-grid');
    if (sizesGrid) {
      sizesGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.wine-size-btn, .size-pill-btn');
        if (!btn || btn.disabled) return;

        document.querySelectorAll('.wine-size-btn, .size-pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedSize = btn.dataset.size;

        updateSelectedSizeState(selectedSize);
      });
    }

    // Quantity Increment / Decrement
    const qtyInput = document.getElementById('product-quantity-input');
    const qtyMinus = document.getElementById('qty-minus-btn');
    const qtyPlus = document.getElementById('qty-plus-btn');

    if (qtyMinus && qtyPlus && qtyInput) {
      qtyMinus.onclick = () => {
        if (quantity > 1) {
          quantity--;
          qtyInput.value = quantity;
        }
      };
      qtyPlus.onclick = () => {
        const maxStock = (currentProduct && currentProduct.stock) ? Number(currentProduct.stock) : 10;
        if (quantity < maxStock) {
          quantity++;
          qtyInput.value = quantity;
        } else {
          if (window.showToast) window.showToast(`Maximum available stock is ${maxStock} pairs`, 'info');
        }
      };
    }

    // Helper to safely obtain product ID and Name
    function getSafeProductInfo() {
      const prod = currentProduct || window.serverProduct || {};
      const params = new URLSearchParams(window.location.search);
      const urlId = params.get('id') || params.get('product') || params.get('shoe') || 'db-56';
      const id = prod.id || window.serverProduct?.id || urlId;
      const titleEl = document.getElementById('product-title-text');
      const name = prod.name || window.serverProduct?.name || (titleEl ? titleEl.textContent.trim() : 'Footwear');
      return { id, name };
    }

    // Unified Add to Cart Execution (Used by both floating photo button and main olive button)
    function executeAddToCart(e, triggerSource) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }

      if (!window.isUserLoggedIn && !(window.Store && typeof window.Store.isAuthenticated === 'function' && window.Store.isAuthenticated())) {
        if (typeof window.requireLoginRedirect === 'function') {
          window.requireLoginRedirect('Please sign in to add shoes to your bag.');
        }
        return;
      }

      const { id: prodId, name: prodName } = getSafeProductInfo();

      if (!selectedSize) {
        const activeBtn = document.querySelector('.wine-size-btn.active, .size-pill-btn.active');
        if (activeBtn && activeBtn.dataset.size) {
          selectedSize = activeBtn.dataset.size;
        } else {
          const firstAvail = document.querySelector('.wine-size-btn:not(:disabled), .size-pill-btn:not(:disabled)');
          if (firstAvail && firstAvail.dataset.size) {
            firstAvail.classList.add('active');
            selectedSize = firstAvail.dataset.size;
            updateSelectedSizeState(selectedSize);
          } else {
            const anyBtn = document.querySelector('.wine-size-btn, .size-pill-btn');
            selectedSize = anyBtn && anyBtn.dataset.size ? anyBtn.dataset.size : '8';
          }
        }
      }

      if (!selectedSize) {
        selectedSize = '8';
      }

      const cleanSize = String(selectedSize).replace(/^(?:UK\s*)+/i, '').trim();

      // Single Client Store + Server Database Update (Store.addToCart handles /api/cart/add/)
      if (window.Store && typeof window.Store.addToCart === 'function') {
        window.Store.addToCart(prodId, cleanSize, quantity);
      } else {
        fetch('/api/cart/add/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': window.csrfToken || ''
          },
          body: JSON.stringify({
            productId: prodId,
            shoe_id: prodId,
            size: `UK ${cleanSize}`,
            quantity: quantity
          })
        }).catch(() => {});
      }

      // 3. Visual feedback on Floating Cart Button on Photo
      const photoCartBtn = document.getElementById('photo-cart-btn');
      if (photoCartBtn) {
        photoCartBtn.classList.add('added');
        photoCartBtn.setAttribute('data-tooltip', 'Added to Cart!');
        const iconSvg = photoCartBtn.querySelector('.cart-svg-icon');
        const checkSvg = photoCartBtn.querySelector('.cart-svg-check');
        if (iconSvg) iconSvg.style.display = 'none';
        if (checkSvg) checkSvg.style.display = 'block';

        setTimeout(() => {
          photoCartBtn.classList.remove('added');
          photoCartBtn.setAttribute('data-tooltip', 'Add to Cart');
          if (iconSvg) iconSvg.style.display = 'block';
          if (checkSvg) checkSvg.style.display = 'none';
        }, 1800);
      }

      // 4. Visual feedback on Solid Olive Main Add to Cart Button
      const mainAddBtn = document.getElementById('add-to-cart-cta');
      if (mainAddBtn) {
        const origText = mainAddBtn.innerHTML;
        mainAddBtn.innerHTML = '✓ Added to Cart!';
        mainAddBtn.style.background = '#15803d';
        setTimeout(() => {
          mainAddBtn.innerHTML = origText;
          mainAddBtn.style.background = '#5b695c';
        }, 1800);
      }

      // 5. Toast Feedback
      const toastMsg = `✓ Added ${prodName} (UK ${cleanSize}) to Cart!`;
      if (window.showLuxuryToast) {
        window.showLuxuryToast(toastMsg, 'cart');
      } else if (window.showToast) {
        window.showToast(toastMsg, 'success');
      }

      // 6. Header Cart Count sync
      const badge = document.querySelector('.nav-cart-count');
      if (badge && window.Store && typeof window.Store.getCartCount === 'function') {
        const count = window.Store.getCartCount();
        badge.textContent = count;
        badge.style.display = count > 0 ? 'inline-flex' : 'none';
      }
    }

    // Attach to Main Olive Add to Cart Button
    const mainAddBtn = document.getElementById('add-to-cart-cta');
    if (mainAddBtn) {
      mainAddBtn.onclick = (e) => executeAddToCart(e, 'main-cta');
    }

    // Attach to Floating Photo Add to Cart Button
    const photoCartBtn = document.getElementById('photo-cart-btn');
    if (photoCartBtn) {
      photoCartBtn.onclick = (e) => executeAddToCart(e, 'photo-btn');
    }

    // Unified Wishlist Toggle Execution (Only on photo)
    function executeToggleWishlist(e) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }

      if (!window.isUserLoggedIn && !(window.Store && typeof window.Store.isAuthenticated === 'function' && window.Store.isAuthenticated())) {
        if (typeof window.requireLoginRedirect === 'function') {
          window.requireLoginRedirect('Please sign in to save shoes to your wishlist.');
        }
        return;
      }

      const wishBtn = document.getElementById('product-wishlist-toggle');
      const { id: prodId, name: prodName } = getSafeProductInfo();

      const isCurrentlyActive = wishBtn ? wishBtn.classList.contains('active') : false;
      const willBeAdded = !isCurrentlyActive;

      const applyWishVisual = (active) => {
        if (!wishBtn) return;
        wishBtn.classList.toggle('active', active);
        wishBtn.setAttribute('data-tooltip', active ? 'In Wishlist' : 'Add to Wishlist');
        const svg = wishBtn.querySelector('svg');
        if (svg) {
          svg.setAttribute('fill', active ? '#dc2626' : 'none');
          svg.setAttribute('stroke', active ? '#dc2626' : 'currentColor');
        }
      };

      // Immediate visual update for snappy responsiveness
      applyWishVisual(willBeAdded);

      // Single Client Store + Server Database Toggle (Store.toggleWishlist handles /api/wishlist/toggle/)
      if (window.Store && typeof window.Store.toggleWishlist === 'function') {
        window.Store.toggleWishlist(prodId, (data) => {
          if (data && typeof data.added === 'boolean') {
            applyWishVisual(data.added);
          }
        });
      } else {
        fetch(`/api/wishlist/toggle/${encodeURIComponent(prodId)}/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': window.csrfToken || ''
          }
        })
          .then(res => (res.ok ? res.json() : null))
          .then(data => {
            if (data && data.status === 'success') {
              applyWishVisual(!!data.added);
              if (data.count !== undefined) {
                document.querySelectorAll('.nav-wishlist-count, #nav-wishlist-badge').forEach(b => {
                  b.textContent = data.count;
                  b.style.display = data.count > 0 ? 'inline-flex' : 'none';
                });
              }
            }
          })
          .catch(() => {});
      }

      // 3. Toast Feedback
      const toastMsg = willBeAdded ? `♥ Saved ${prodName} to Wishlist` : `Removed ${prodName} from Wishlist`;
      if (window.showLuxuryToast) {
        window.showLuxuryToast(toastMsg, willBeAdded ? 'wishlist-add' : 'wishlist-remove');
      } else if (window.showToast) {
        window.showToast(toastMsg, willBeAdded ? 'success' : 'info');
      }
    }

    const photoWishlistBtn = document.getElementById('product-wishlist-toggle');
    if (photoWishlistBtn) {
      photoWishlistBtn.onclick = executeToggleWishlist;
    }

    // Buy Now CTA (Direct to Express Checkout - Exact restored working flow)
    const buyNowBtn = document.getElementById('buy-now-cta');
    if (buyNowBtn) {
      buyNowBtn.onclick = (e) => {
        if (e) e.preventDefault();

        if (!selectedSize) {
          const activeBtn = document.querySelector('.wine-size-btn.active, .size-pill-btn.active');
          if (activeBtn) {
            selectedSize = activeBtn.dataset.size;
          } else {
            const firstAvail = document.querySelector('.wine-size-btn:not(:disabled), .size-pill-btn:not(:disabled)');
            if (firstAvail) {
              firstAvail.classList.add('active');
              selectedSize = firstAvail.dataset.size;
              updateSelectedSizeState(selectedSize);
            }
          }
        }

        if (!selectedSize) {
          if (window.showToast) window.showToast('Please select your shoe size first', 'danger');
          const sizesGrid = document.getElementById('product-sizes-grid');
          if (sizesGrid) sizesGrid.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }

        const cleanSize = String(selectedSize).replace(/^(?:UK\s*)+/i, '').trim();
        const langMatch = window.location.pathname.match(/^\/([a-z]{2})\//i);
        const lang = langMatch ? langMatch[1] : 'en';
        const checkoutUrl = `/${lang}/checkout/?buyNow=${encodeURIComponent(currentProduct.id)}&size=${encodeURIComponent(cleanSize)}&qty=${quantity}`;

        if (!window.isUserLoggedIn && !(window.Store && typeof window.Store.isAuthenticated === 'function' && window.Store.isAuthenticated())) {
          if (typeof window.requireLoginRedirect === 'function') {
            window.requireLoginRedirect('Please sign in to continue to Express Checkout.', checkoutUrl);
          } else {
            window.location.href = `/${lang}/login/?next=${encodeURIComponent(checkoutUrl)}`;
          }
          return;
        }

        // Single Client Store + Server Database Update
        if (window.Store && typeof window.Store.addToCart === 'function') {
          window.Store.addToCart(currentProduct.id, cleanSize, quantity);
        }

        // Direct Redirect to Express Checkout
        window.location.href = checkoutUrl;
      };
    }

    // Wine Header dropdowns (Language & Profile)
    const langToggle = document.getElementById('wineLangToggle');
    const langPanel = document.getElementById('wineLangPanel');
    if (langToggle && langPanel) {
      langToggle.onclick = (e) => {
        e.stopPropagation();
        langPanel.classList.toggle('open');
        const profilePanel = document.getElementById('wineProfilePanel');
        if (profilePanel) profilePanel.classList.remove('open');
      };
    }

    const profileToggle = document.getElementById('wineProfileToggle');
    const profilePanel = document.getElementById('wineProfilePanel');
    if (profileToggle && profilePanel) {
      profileToggle.onclick = (e) => {
        e.stopPropagation();
        profilePanel.classList.toggle('open');
        if (langPanel) langPanel.classList.remove('open');
      };
    }

    document.addEventListener('click', () => {
      if (langPanel) langPanel.classList.remove('open');
      if (profilePanel) profilePanel.classList.remove('open');
    });

    // Accordions
    document.querySelectorAll('.accordion-trigger').forEach(trigger => {
      trigger.onclick = () => {
        const body = trigger.nextElementSibling;
        const icon = trigger.querySelector('.accordion-icon');
        const isOpen = body && body.style.display === 'block';

        if (body) body.style.display = isOpen ? 'none' : 'block';
        if (icon) icon.textContent = isOpen ? '+' : '−';
      };
    });
  }

  function renderRelatedShoes() {
    const relatedGrid = document.getElementById('related-shoes-grid');
    if (!relatedGrid || !currentProduct) return;

    let allProducts = [];
    if (window.Store && typeof window.Store.getProducts === 'function') {
      allProducts = window.Store.getProducts();
    } else if (typeof window.DEMO_PRODUCTS !== 'undefined') {
      allProducts = window.DEMO_PRODUCTS;
    } else if (window.serverShoes && Array.isArray(window.serverShoes)) {
      allProducts = window.serverShoes;
    }

    const related = allProducts
      .filter(p => p.id !== currentProduct.id && (p.brand === currentProduct.brand || p.category === currentProduct.category))
      .slice(0, 4);

    const finalRelated = (related.length === 0)
      ? allProducts.filter(p => p.id !== currentProduct.id).slice(0, 4)
      : related;

    if (finalRelated.length === 0) return;

    const langMatch = window.location.pathname.match(/^\/([a-z]{2})\//i);
    const lang = langMatch ? langMatch[1] : 'en';

    setTimeout(() => {
      relatedGrid.innerHTML = finalRelated.map(p => {
        const img = (p.images && p.images[0]) || p.image || '/static/images/shoe-placeholder.png';
        const price = window.formatINR ? window.formatINR(p.sellingPrice || p.price) : `₹ ${p.sellingPrice || p.price}`;
        const year = p.releaseYear || '2022';
        const brand = p.brand || 'Listed Shoes';
        const stock = p.stock || 1;

        return `
          <a href="/${lang}/product/?id=${encodeURIComponent(p.id)}" class="wine-rel-card">
            <div class="wine-rel-card-media">
              <img src="${img}" alt="${escapeHtml(p.name)}" loading="lazy" />
            </div>
            <div class="wine-rel-card-body">
              <h4 class="wine-rel-card-title">${escapeHtml(p.name)}</h4>
              <div class="wine-rel-card-meta">${year} · ${escapeHtml(brand)}</div>
              <div class="wine-rel-card-footer">
                <span class="wine-rel-card-price">${price}</span>
                <span class="wine-rel-card-stock">${stock}</span>
              </div>
            </div>
          </a>
        `;
      }).join('');
    }, 180);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

})();
