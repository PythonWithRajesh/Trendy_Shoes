/**
 * TREADY SHOES - SHOPPING CART CONTROLLER
 * Line items table, quantity controls, promo coupon processing, and order totals.
 */

(function () {
  'use strict';

  const FALLBACK_IMG = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80';

  function escapeHtml(val) {
    return String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatSize(size) {
    if (window.Store && typeof window.Store.formatSizeLabel === 'function') {
      return window.Store.formatSizeLabel(size);
    }
    const clean = String(size || '8').replace(/^(?:UK\s*)+/i, '').trim() || '8';
    return `UK ${clean}`;
  }

  function hydrateFromServerCart() {
    if (!window.Store || !Array.isArray(window.serverCartItems)) return;
    // Register live DB product metadata from serverCartItems so prices, stock & images stay exact
    const serverProducts = window.serverCartItems.map(it => it.product).filter(Boolean);
    if (serverProducts.length > 0) {
      const existing = Array.isArray(window.serverShoes) ? window.serverShoes : [];
      const merged = [...serverProducts];
      existing.forEach(sp => {
        if (!merged.some(m => String(m.id).toLowerCase() === String(sp.id).toLowerCase())) {
          merged.push(sp);
        }
      });
      window.serverShoes = merged;
    }

    // If server returned authoritative cart items (or local cart is empty), sync client store to server
    if (window.serverCartItems.length > 0 && typeof window.Store._applyServerCartItems === 'function') {
      window.Store._applyServerCartItems(window.serverCartItems);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!document.getElementById('cart-page-view')) return;

    hydrateFromServerCart();
    renderCartView();
    bindCartEvents();
    window.addEventListener('listedshoes:cart-changed', renderCartView);
  });

  function renderCartView() {
    const tableBody = document.getElementById('cart-items-body');
    const emptyState = document.getElementById('cart-empty-state');
    const layout = document.getElementById('cart-main-layout');

    if (!tableBody || !window.Store) return;

    const items = window.Store.getCartDetailed();

    if (items.length === 0) {
      if (layout) layout.style.display = 'none';
      if (emptyState) emptyState.style.display = 'block';
      return;
    }

    if (layout) layout.style.display = 'grid';
    if (emptyState) emptyState.style.display = 'none';

    const langMatch = window.location.pathname.match(/^\/([a-z]{2})\//i);
    const lang = langMatch ? langMatch[1] : 'en';

    tableBody.innerHTML = items.map(item => {
      const img = (item.product.images && item.product.images[0]) || item.product.image || FALLBACK_IMG;
      const stock = Number(item.product.stock !== undefined ? item.product.stock : 5);
      const maxQty = Math.min(5, Math.max(1, stock || 5));
      const atMax = item.quantity >= maxQty;
      const sizeText = formatSize(item.size);
      const brand = escapeHtml(item.product.brand || 'Tready Shoes');
      const name = escapeHtml(item.product.name || 'Footwear');
      const colorway = escapeHtml(item.product.colorway || 'Original');
      const unitPrice = Number(item.product.sellingPrice || item.product.price || 0);

      return `
        <div class="cart-item-row" data-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(sizeText)}" data-max-qty="${maxQty}">
          <a href="/${lang}/product/?id=${encodeURIComponent(item.productId)}" class="cart-item-thumb-link" style="flex-shrink:0;">
            <img src="${img}" alt="${name}" class="cart-item-thumb" onerror="this.onerror=null;this.src='${FALLBACK_IMG}';" />
          </a>
          <div class="cart-item-info" style="flex: 1; min-width: 0;">
            <div style="font-size: var(--font-xs); font-weight:700; text-transform:uppercase; color: var(--color-text-muted);">${brand}</div>
            <h4 style="font-size: var(--font-base); font-weight:700; margin-bottom: 4px;">
              <a href="/${lang}/product/?id=${encodeURIComponent(item.productId)}">${name}</a>
            </h4>
            <div style="font-size: var(--font-xs); color: var(--color-text-secondary); margin-bottom: 6px;">
              Size: ${escapeHtml(sizeText)} · Color: ${colorway}
            </div>
            <div style="font-size: var(--font-sm); font-weight:700;">${window.formatINR(unitPrice)}</div>
          </div>
          <div class="cart-item-qty" style="display:flex; align-items:center; gap: 0.5rem;">
            <button type="button" class="btn btn-secondary btn-sm cart-qty-btn" data-action="dec" style="width:30px; height:30px; padding:0;" aria-label="Decrease quantity">−</button>
            <span style="font-weight:700; font-size:var(--font-sm); min-width:24px; text-align:center;">${item.quantity}</span>
            <button type="button" class="btn btn-secondary btn-sm cart-qty-btn" data-action="inc" style="width:30px; height:30px; padding:0; ${atMax ? 'opacity:0.45; cursor:not-allowed;' : ''}" ${atMax ? 'disabled title="Maximum available stock reached"' : ''} aria-label="Increase quantity">+</button>
          </div>
          <div class="cart-item-total-col" style="text-align: right; min-width: 90px;">
            <div style="font-weight:800; font-size:var(--font-base);">${window.formatINR(item.lineTotal)}</div>
            <button type="button" class="btn-link cart-remove-btn" style="font-size: 11px; color: var(--color-danger); border-color: transparent; margin-top: 4px; cursor: pointer;">Remove</button>
          </div>
        </div>
      `;
    }).join('');

    renderCalculations(items);
  }

  function renderCalculations(items) {
    const calc = window.Store.getCartCalculations();
    const totalPairs = Array.isArray(items)
      ? items.reduce((s, it) => s + (Number(it.quantity) || 1), 0)
      : window.Store.getCartCount();

    const subtotalLabel = document.getElementById('cart-subtotal-label');
    const subtotalEl = document.getElementById('cart-calc-subtotal');
    const discountRow = document.getElementById('cart-calc-discount-row');
    const discountEl = document.getElementById('cart-calc-discount');
    const shippingEl = document.getElementById('cart-calc-shipping');
    const shippingHint = document.getElementById('cart-shipping-hint');
    const totalEl = document.getElementById('cart-calc-total');
    const couponTag = document.getElementById('cart-applied-coupon-tag');

    if (subtotalLabel) subtotalLabel.textContent = `Subtotal (${totalPairs} ${totalPairs === 1 ? 'pair' : 'pairs'})`;
    if (subtotalEl) subtotalEl.textContent = window.formatINR(calc.subtotal);
    if (shippingEl) shippingEl.textContent = calc.shipping === 0 ? 'FREE' : window.formatINR(calc.shipping);
    if (shippingHint) {
      if (calc.subtotal === 0) {
        shippingHint.textContent = '';
      } else if (calc.shipping === 0) {
        shippingHint.textContent = 'Complimentary insured express shipping unlocked (orders above ₹15,000).';
      } else {
        const remaining = Math.max(0, 15001 - calc.subtotal);
        shippingHint.textContent = `Add ${window.formatINR(remaining)} more to unlock free insured express shipping.`;
      }
    }
    if (totalEl) totalEl.textContent = window.formatINR(calc.total);

    if (calc.coupon && calc.discount > 0 && discountRow && discountEl) {
      discountRow.style.display = 'flex';
      discountEl.textContent = `-${window.formatINR(calc.discount)}`;
      if (couponTag) {
        couponTag.innerHTML = `
          <div style="display:inline-flex; align-items:center; gap:6px; background:var(--color-success-bg); color:var(--color-success); padding:4px 9px; border-radius:var(--radius-xs); font-size:11px; font-weight:700;">
            PROMO: ${escapeHtml(calc.coupon.code)} (${escapeHtml(calc.coupon.description || 'Applied')})
            <button type="button" id="cart-remove-coupon-btn" style="cursor:pointer; font-weight:800; margin-left:4px; background:none; border:none; color:inherit;" aria-label="Remove promo">&times;</button>
          </div>
        `;
        const rmBtn = document.getElementById('cart-remove-coupon-btn');
        if (rmBtn) rmBtn.addEventListener('click', () => {
          window.Store.removeCoupon();
          if (window.showToast) window.showToast('Coupon removed', 'info');
          renderCalculations();
        });
      }
    } else if (discountRow) {
      discountRow.style.display = 'none';
      if (couponTag) {
        if (calc.coupon && calc.coupon.minOrderAmount && calc.subtotal < Number(calc.coupon.minOrderAmount)) {
          couponTag.innerHTML = `
            <div style="font-size:11px; color:#92400e; background:#fffbeb; border:1px solid #fde68a; padding:4px 8px; border-radius:4px;">
              Add ${window.formatINR(Number(calc.coupon.minOrderAmount) - calc.subtotal)} more to apply <strong>${escapeHtml(calc.coupon.code)}</strong>.
            </div>
          `;
        } else {
          couponTag.innerHTML = '';
        }
      }
    }
  }

  function bindCartEvents() {
    // Quantity increment/decrement and remove
    document.addEventListener('click', (e) => {
      const row = e.target.closest('.cart-item-row');
      if (!row) return;

      const productId = row.dataset.id;
      const size = formatSize(row.dataset.size);
      const maxQty = Number(row.dataset.maxQty || 5);

      const qtyBtn = e.target.closest('.cart-qty-btn');
      if (qtyBtn) {
        const action = qtyBtn.dataset.action;
        const currentItem = window.Store.getCart().find(i =>
          String(i.productId).toLowerCase() === String(productId).toLowerCase() &&
          formatSize(i.size) === size
        );
        if (!currentItem) return;

        const newQty = action === 'inc'
          ? Math.min(maxQty, currentItem.quantity + 1)
          : currentItem.quantity - 1;

        if (action === 'inc' && currentItem.quantity >= maxQty) {
          if (window.showToast) window.showToast(`Maximum ${maxQty} pair(s) available for this shoe.`, 'info');
          return;
        }
        window.Store.updateCartQuantity(productId, size, newQty);
        renderCartView();
        return;
      }

      const rmBtn = e.target.closest('.cart-remove-btn');
      if (rmBtn) {
        window.Store.removeFromCart(productId, size);
        if (window.showToast) window.showToast('Item removed from cart', 'info');
        renderCartView();
      }
    });

    // Apply Coupon (Validated against Django Database)
    const applyCouponBtn = document.getElementById('apply-coupon-btn');
    const couponInput = document.getElementById('coupon-code-input');
    async function handleApplyCoupon() {
      if (!applyCouponBtn || !couponInput) return;
      const code = couponInput.value.trim();
      if (!code) return;

      applyCouponBtn.disabled = true;
      applyCouponBtn.textContent = 'Applying...';

      let res;
      if (typeof window.Store.applyCouponAsync === 'function') {
        res = await window.Store.applyCouponAsync(code);
      } else {
        res = window.Store.applyCoupon(code);
      }

      applyCouponBtn.disabled = false;
      applyCouponBtn.textContent = 'Apply';

      if (res.success) {
        if (window.showToast) window.showToast(res.message || `Applied ${res.coupon.code}!`, 'success');
        couponInput.value = '';
        renderCalculations();
      } else {
        if (window.showToast) window.showToast(res.message, 'danger');
      }
    }

    if (applyCouponBtn && couponInput) {
      applyCouponBtn.addEventListener('click', handleApplyCoupon);
      couponInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleApplyCoupon();
        }
      });
    }

    // Clear Cart
    const clearBtn = document.getElementById('clear-cart-all-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to clear your shopping bag?')) {
          window.Store.clearCart();
          window.Store.removeCoupon();
          if (window.showToast) window.showToast('Shopping bag cleared', 'info');
          renderCartView();
        }
      });
    }
  }

})();
