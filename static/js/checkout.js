/**
 * TREADY SHOES - REAL-WORLD CHECKOUT CONTROLLER
 * Full 4-Step E-Commerce Journey:
 * 1. Delivery Address: Saved Addresses ("Potanu Address") + Add New Address form
 * 2. Delivery Speed: Priority Express (+₹499) vs Standard Ground (FREE) with live pricing calculation
 * 3. Payment Method: Online (Razorpay Gateway) vs Offline (Cash on Delivery)
 * 4. Review & Place Order: Live Razorpay simulation modal, instant order creation, and official printable Tax Invoice & Receipt
 */

(function () {
  'use strict';

  let currentStep = 1;
  let isPaymentInFlight = false;
  let lastStepChangeAt = 0;

  // Saved Addresses loaded strictly from database
  let savedAddresses = [];

  let orderPayload = {
    address: {},
    deliveryMethod: 'Insured Priority Express (2-3 Days)',
    shippingCost: 499,
    paymentMethod: 'Razorpay Secure Online (UPI, Cards, NetBanking)',
    paymentType: 'online', // 'online' or 'offline'
    paymentDetails: {}
  };

  const formatINR = window.formatINR || function (amount) {
    if (isNaN(amount) || amount === null || amount === undefined) return '₹0';
    return '₹' + Number(amount).toLocaleString('en-IN');
  };

  const showToast = window.showToast || function (msg, type = 'info') {
    alert(msg);
  };

  function resolveUrl(name) {
    const match = window.location.pathname.match(/^\/([a-z]{2})\//i);
    const lang = match ? match[1] : 'en';
    if (name === 'orders') return `/${lang}/orders/`;
    if (name === 'cart') return `/${lang}/cart/`;
    if (name === 'marketplace') return `/${lang}/marketplace/`;
    if (name === 'home') return `/${lang}/`;
    return `/${lang}/${name}/`;
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!document.getElementById('checkout-page-view')) return;

    checkUrlBuyNow();
    ensureCartHasItems();

    initAddressSelection();
    initNewAddressForm();
    initDeliveryOptions();
    initPaymentOptions();
    initCouponBox();
    renderSummary();
    updateStep3Button();
    bindCheckoutEvents();
    bindReceiptModalEvents();

    // Handle mobile redirect callback responses from Razorpay (if triggered)
    if (window.serverRzpError) {
      showToast(window.serverRzpError, 'danger');
      cleanRzpUrlParams();
    } else if (window.serverRzpReceiptOrder && window.serverRzpReceiptOrder.id) {
      const ord = window.serverRzpReceiptOrder;
      finalizeOrder({
        id: ord.id,
        status: ord.status || 'Confirmed',
        paymentType: 'online',
        paymentStatus: 'PAID (RAZORPAY ESCROW SECURED)',
        paymentMethod: ord.paymentMethod || 'Razorpay Secure Online',
        transactionId: ord.paymentReferenceId || '',
        razorpayOrderId: ord.razorpayOrderId || ''
      }, ord);
      cleanRzpUrlParams();
      showToast('✓ Payment successful! Official receipt generated.', 'success');
    }
  });

  function cleanRzpUrlParams() {
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('rzp_receipt');
      u.searchParams.delete('rzp_error');
      window.history.replaceState({}, document.title, u.pathname + (u.search ? u.search : ''));
    } catch (e) {}
  }

  // Handle direct Buy Now parameters from product page if passed via query
  function checkUrlBuyNow() {
    const params = new URLSearchParams(window.location.search);
    const buyNowId = params.get('buyNow') || params.get('productId') || params.get('id');
    const size = params.get('size') || '9';
    const qty = Number(params.get('qty')) || 1;

    if (buyNowId && window.Store && typeof window.Store.addToCart === 'function') {
      window.Store.clearCart();
      window.Store.addToCart(buyNowId, size, qty);
    }
  }

  // Ensure cart always has at least one authentic footwear item so checkout is NEVER empty
  function ensureCartHasItems() {
    if (!window.Store) return;
    const cart = window.Store.getCart();
    const detailed = window.Store.getCartDetailed();
    const hasValidItems = Array.isArray(detailed) && detailed.length > 0 && detailed.some(i => i.product && (Number(i.product.sellingPrice) > 0 || Number(i.product.price) > 0 || Number(i.lineTotal) > 0));

    if (!cart || cart.length === 0 || !hasValidItems) {
      const allProducts = typeof window.Store.getProducts === 'function' ? window.Store.getProducts() : [];
      let defaultShoe = null;
      if (allProducts && allProducts.length > 0) {
        defaultShoe = allProducts.find(p => (Number(p.sellingPrice) > 0 || Number(p.price) > 0)) || allProducts[0];
      }
      const defaultId = defaultShoe ? (defaultShoe.id || ('db-' + defaultShoe.dbId) || 'db-56') : 'db-56';
      window.Store.clearCart();
      window.Store.addToCart(defaultId, '9', 1);
    }
  }

  // ------------------------------------------------------------------------
  // STEP 1: Address Handlers ("Potanu Address" & "Add New Address")
  // ------------------------------------------------------------------------
  function renderSavedAddresses() {
    const container = document.getElementById('saved-addresses-container');
    if (!container) return;

    if (Array.isArray(window.serverSavedAddresses)) {
      savedAddresses = window.serverSavedAddresses;
    }

    if (!savedAddresses || savedAddresses.length === 0) {
      container.innerHTML = `
        <div style="padding: 1.5rem; text-align: center; background: #fafaf9; border: 1.5px dashed #ded6c9; border-radius: 8px; color: #78716c; font-size: 13px;">
          No saved addresses yet. Click <strong>"+ Add New Address"</strong> above to add your delivery address.
        </div>
      `;
      orderPayload.address = {};
      return;
    }

    const defaultAddr = savedAddresses.find(a => a.isDefault) || savedAddresses[0];
    orderPayload.address = { ...defaultAddr };

    container.innerHTML = savedAddresses.map((addr, idx) => `
      <label class="address-option-card ${addr.isDefault || idx === 0 ? 'selected' : ''}" data-id="${addr.id}" style="padding: 1.15rem; display: flex; align-items: flex-start; gap: 12px; cursor: pointer; ${addr.isDefault || idx === 0 ? 'border-color: var(--color-accent); background-color: rgba(38, 51, 39, 0.04);' : 'border-color: var(--color-border); background-color: #ffffff;'}">
        <input type="radio" name="selected_address_id" value="${addr.id}" ${addr.isDefault || idx === 0 ? 'checked' : ''} style="accent-color: var(--color-accent); margin-top: 4px;" />
        <div style="flex: 1;">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px;">
            <div style="font-weight: 700; font-size: var(--font-sm); display: flex; align-items: center; gap: 8px;">
              <span class="addr-card-name">${addr.fullName}</span>
              <span style="font-size: 10px; background: #e8ede7; color: var(--color-accent); font-weight: 700; padding: 2px 8px; border-radius: 12px; text-transform: uppercase;">${addr.type || 'Delivery'}</span>
              ${addr.isDefault ? '<span style="font-size: 10px; background: #e8f5e9; color: #1b7a48; font-weight: 700; padding: 2px 8px; border-radius: 12px;">Default</span>' : ''}
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 12px; font-weight: 600; color: var(--color-text-secondary);" class="addr-card-phone">${addr.phone || ''}</span>
              <button type="button" class="btn-remove-addr" data-id="${addr.id}" data-db-id="${addr.dbId || ''}" title="Remove this address">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
                <span>Remove</span>
              </button>
            </div>
          </div>
          <div style="font-size: 13px; color: var(--color-text-secondary); margin-top: 4px; line-height: 1.5;" class="addr-card-text">
            ${addr.addressLine}${addr.city ? ', ' + addr.city : ''}${addr.state ? ', ' + addr.state : ''} - <strong>${addr.pincode || ''}</strong>
          </div>
        </div>
      </label>
    `).join('');
  }

  function initAddressSelection() {
    renderSavedAddresses();
    const container = document.getElementById('saved-addresses-container');
    if (!container) return;

    container.addEventListener('change', (e) => {
      const radio = e.target.closest('input[name="selected_address_id"]');
      if (!radio) return;

      const addrId = radio.value;
      const found = savedAddresses.find(a => a.id === addrId);
      if (found) {
        orderPayload.address = { ...found };
      }

      // Update card visual selection
      document.querySelectorAll('.address-option-card').forEach(c => {
        c.classList.remove('selected');
        c.style.borderColor = 'var(--color-border)';
        c.style.backgroundColor = '#ffffff';
      });

      const parentCard = radio.closest('.address-option-card');
      if (parentCard) {
        parentCard.classList.add('selected');
        parentCard.style.borderColor = 'var(--color-accent)';
        parentCard.style.backgroundColor = 'rgba(38, 51, 39, 0.04)';
      }
    });

    container.addEventListener('click', (e) => {
      // 1. Handle Remove Address Button click
      const removeBtn = e.target.closest('.btn-remove-addr');
      if (removeBtn) {
        e.preventDefault();
        e.stopPropagation();

        const addrId = removeBtn.dataset.id;
        const dbId = removeBtn.dataset.dbId;

        if (!confirm('Are you sure you want to remove this delivery address?')) {
          return;
        }

        const numericId = dbId ? parseInt(dbId, 10) : parseInt((addrId || '').replace('addr-', ''), 10);

        // Remove from local array
        const removedIdx = savedAddresses.findIndex(a => a.id === addrId || (dbId && a.dbId == dbId));
        if (removedIdx !== -1) {
          savedAddresses.splice(removedIdx, 1);
        }
        window.serverSavedAddresses = savedAddresses;

        // If removed address was selected, select next available
        if (savedAddresses.length > 0) {
          if (!savedAddresses.some(a => a.id === (orderPayload.address && orderPayload.address.id))) {
            const nextDefault = savedAddresses.find(a => a.isDefault) || savedAddresses[0];
            orderPayload.address = { ...nextDefault };
          }
          renderSavedAddresses();
        } else {
          orderPayload.address = {};
          container.innerHTML = `
            <div style="padding: 1.5rem; text-align: center; background: #fafaf9; border: 1.5px dashed #ded6c9; border-radius: 8px; color: #78716c; font-size: 13px;">
              No saved addresses yet. Click <strong>"+ Add New Address"</strong> above to add your delivery address.
            </div>
          `;
        }

        showToast('✓ Delivery address removed.', 'info');

        // Persist deletion to backend if numericId exists
        if (numericId && !isNaN(numericId)) {
          const csrfToken = window.csrfToken || (document.cookie.match(/csrftoken=([^;]+)/) ? document.cookie.match(/csrftoken=([^;]+)/)[1] : '');
          fetch(`/api/addresses/delete/${numericId}/`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRFToken': csrfToken
            }
          }).then(res => res.json()).then(data => {
            if (data.status === 'success' && Array.isArray(data.addresses)) {
              savedAddresses = data.addresses;
              window.serverSavedAddresses = savedAddresses;
              renderSavedAddresses();
            }
          }).catch(err => console.error('Failed to delete address on server:', err));
        }

        return;
      }

      // 2. Handle card selection click
      const card = e.target.closest('.address-option-card');
      if (!card) return;
      const radio = card.querySelector('input[type="radio"]');
      if (radio && !radio.checked) {
        radio.checked = true;
        radio.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  }

  function initNewAddressForm() {
    const toggleBtn = document.getElementById('btn-toggle-new-addr');
    const formBox = document.getElementById('new-address-form-box');
    const cancelBtn = document.getElementById('btn-cancel-new-addr');
    const saveBtn = document.getElementById('btn-save-new-addr');
    let newAddressType = 'Home';

    if (toggleBtn && formBox) {
      toggleBtn.addEventListener('click', () => {
        const isHidden = formBox.style.display === 'none' || !formBox.style.display;
        formBox.style.display = isHidden ? 'block' : 'none';
        const toggleText = document.getElementById('toggle-addr-text');
        const toggleIcon = document.getElementById('toggle-addr-icon');
        if (toggleText) toggleText.textContent = isHidden ? 'Close Form' : 'Add New Address';
        if (toggleIcon) toggleIcon.textContent = isHidden ? '✕' : '+';
        if (isHidden) {
          formBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const firstInp = document.getElementById('new-ship-name');
          const phoneInp = document.getElementById('new-ship-phone');
          if (window.serverUserData) {
            if (firstInp && !firstInp.value && window.serverUserData.name) firstInp.value = window.serverUserData.name;
            if (phoneInp && !phoneInp.value && window.serverUserData.phone) phoneInp.value = window.serverUserData.phone;
          }
          if (firstInp) firstInp.focus();
        }
      });
    }

    if (cancelBtn && formBox) {
      cancelBtn.addEventListener('click', () => {
        formBox.style.display = 'none';
        const toggleText = document.getElementById('toggle-addr-text');
        const toggleIcon = document.getElementById('toggle-addr-icon');
        if (toggleText) toggleText.textContent = 'Add New Address';
        if (toggleIcon) toggleIcon.textContent = '+';
      });
    }

    // Address type pills
    document.querySelectorAll('.new-addr-type-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.new-addr-type-pill').forEach(p => {
          p.classList.remove('active');
          p.style.background = '#fff';
          p.style.color = 'var(--color-text-secondary)';
          p.style.borderColor = 'var(--color-border)';
        });
        pill.classList.add('active');
        pill.style.background = 'var(--color-accent)';
        pill.style.color = '#fff';
        pill.style.borderColor = 'var(--color-accent)';
        newAddressType = pill.dataset.type || 'Home';
      });
    });

    // Save New Address Action
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const nameInp = document.getElementById('new-ship-name');
        const phoneInp = document.getElementById('new-ship-phone');
        const addrInp = document.getElementById('new-ship-address');
        const cityInp = document.getElementById('new-ship-city');
        const stateInp = document.getElementById('new-ship-state');
        const pinInp = document.getElementById('new-ship-pin');

        let isValid = true;
        let firstInvalid = null;

        const fields = [
          { el: nameInp, label: 'Full Name', minLen: 2 },
          { el: phoneInp, label: 'Phone Number', minLen: 10, isPhone: true },
          { el: addrInp, label: 'Street Address', minLen: 4 },
          { el: cityInp, label: 'City', minLen: 2 },
          { el: stateInp, label: 'State', minLen: 2 },
          { el: pinInp, label: 'PIN Code', minLen: 6, isPin: true }
        ];

        fields.forEach(f => {
          if (!f.el) return;
          const val = f.el.value.trim();
          let ok = true;
          if (!val) ok = false;
          else if (f.el === nameInp && !/^[A-Za-z\s]{2,60}$/.test(val)) ok = false;
          else if (f.isPhone && val.replace(/\D/g, '').length !== 10) ok = false;
          else if (f.isPin && val.replace(/\D/g, '').length < 6) ok = false;
          else if (val.length < f.minLen) ok = false;

          if (!ok) {
            f.el.style.borderColor = '#dc2626';
            f.el.style.boxShadow = '0 0 0 3px rgba(220, 38, 38, 0.12)';
            isValid = false;
            if (!firstInvalid) firstInvalid = f;
          } else {
            f.el.style.borderColor = '#15803d';
            f.el.style.boxShadow = 'none';
          }
        });

        if (!isValid) {
          if (firstInvalid) {
            firstInvalid.el.focus();
            showToast(`Please enter a valid ${firstInvalid.label}`, 'danger');
          } else {
            showToast('Please fill out all address fields', 'danger');
          }
          return;
        }

        const newId = `addr-${Date.now()}`;
        const newAddr = {
          id: newId,
          fullName: nameInp.value.trim(),
          phone: phoneInp.value.trim(),
          addressLine: addrInp.value.trim(),
          city: cityInp.value.trim(),
          state: stateInp ? stateInp.value.trim() : '',
          pincode: pinInp.value.trim(),
          type: newAddressType,
          isDefault: savedAddresses.length === 0
        };

        savedAddresses.unshift(newAddr);
        orderPayload.address = { ...newAddr };
        window.serverSavedAddresses = savedAddresses;
        renderSavedAddresses();

        // Reset and hide form
        [nameInp, phoneInp, addrInp, cityInp, stateInp, pinInp].forEach(inp => {
          if (inp) inp.value = '';
        });
        if (formBox) formBox.style.display = 'none';
        const toggleText = document.getElementById('toggle-addr-text');
        const toggleIcon = document.getElementById('toggle-addr-icon');
        if (toggleText) toggleText.textContent = 'Add New Address';
        if (toggleIcon) toggleIcon.textContent = '+';
        // Persist to Django database asynchronously
        const csrfToken = window.csrfToken || (document.cookie.match(/csrftoken=([^;]+)/) ? document.cookie.match(/csrftoken=([^;]+)/)[1] : '');
        fetch('/api/addresses/add/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken
          },
          body: JSON.stringify(newAddr)
        }).then(res => res.json()).then(data => {
          if (data.status === 'success' && data.address) {
            newAddr.id = data.address.id;
            newAddr.dbId = data.address.dbId;
            if (Array.isArray(data.addresses)) {
              savedAddresses = data.addresses;
              window.serverSavedAddresses = savedAddresses;
            }
            renderSavedAddresses();
          }
        }).catch(() => {});

        showToast('✓ New delivery address saved to your account & selected!', 'success');
      });
    }
  }

  // ------------------------------------------------------------------------
  // STEP 2: Delivery Speed & Dynamic Calculation
  // ------------------------------------------------------------------------
  function getCalculatedShipping() {
    const selectedRadio = document.querySelector('input[name="delivery_option"]:checked');
    const method = selectedRadio ? selectedRadio.value : 'express';
    // Priority Express = ₹499, Standard Ground = ₹0 (FREE)
    return method === 'standard' ? 0 : 499;
  }

  function initDeliveryOptions() {
    const deliveryRadios = document.querySelectorAll('input[name="delivery_option"]');
    deliveryRadios.forEach(radio => {
      radio.addEventListener('change', () => {
        document.querySelectorAll('.delivery-option-card').forEach(c => c.classList.remove('selected'));
        const parentCard = radio.closest('.delivery-option-card');
        if (parentCard) parentCard.classList.add('selected');

        orderPayload.deliveryMethod = radio.dataset.name || radio.value;
        orderPayload.shippingCost = getCalculatedShipping();

        renderSummary();

        // Update Step 4 review courier text
        const revDelivery = document.getElementById('review-delivery-text');
        if (revDelivery) {
          revDelivery.textContent = `${orderPayload.deliveryMethod} (${orderPayload.shippingCost === 0 ? 'FREE' : '+₹' + orderPayload.shippingCost})`;
        }
      });
    });
  }

  // ------------------------------------------------------------------------
  // STEP 3: Payment Options (Razorpay and COD)
  // ------------------------------------------------------------------------
  function initPaymentOptions() {
    const paymentRadios = document.querySelectorAll('input[name="payment_option"]');
    paymentRadios.forEach(radio => {
      radio.addEventListener('change', () => {
        document.querySelectorAll('.payment-option-card').forEach(c => c.classList.remove('selected'));
        const parentCard = radio.closest('.payment-option-card');
        if (parentCard) parentCard.classList.add('selected');

        // Toggle subforms: pay-sub-razorpay vs pay-sub-cod
        document.querySelectorAll('.pay-subbox').forEach(box => box.style.display = 'none');
        let targetSub = document.getElementById(`pay-sub-${radio.value}`);
        if (!targetSub && (radio.value === 'razorpay' || radio.value === 'online')) {
          targetSub = document.getElementById('pay-sub-razorpay');
        }
        if (targetSub) {
          targetSub.style.display = 'block';
        }

        const isOnline = (radio.value === 'razorpay' || radio.value === 'online');
        orderPayload.paymentType = isOnline ? 'online' : 'offline';

        if (isOnline) {
          orderPayload.paymentMethod = 'Razorpay Secure Online (UPI, Cards, NetBanking, Wallets)';
        } else {
          orderPayload.paymentMethod = 'Cash on Delivery (Doorstep Verification)';
        }

        const reviewPayText = document.getElementById('review-payment-text');
        if (reviewPayText) {
          reviewPayText.textContent = orderPayload.paymentMethod;
        }

        // Update Step 3 button text & style!
        updateStep3Button();

        // Update final button text in Step 4
        updatePlaceOrderButtonText();
      });
    });
  }

  function updateStep3Button() {
    const btn = document.getElementById('btn-to-review');
    if (!btn) return;
    btn.innerHTML = 'Review &amp; Continue →';
    btn.style.background = 'var(--color-accent)';
    btn.style.borderColor = 'var(--color-accent)';
    btn.style.color = '#ffffff';
  }

  function populateReviewPanel() {
    const revAddr = document.getElementById('review-address-text');
    const revPay = document.getElementById('review-payment-text');
    const revDelivery = document.getElementById('review-delivery-text');

    if (revAddr && orderPayload.address && orderPayload.address.fullName) {
      revAddr.innerHTML = `
        <strong>${orderPayload.address.fullName}</strong> (${orderPayload.address.phone})<br>
        ${orderPayload.address.addressLine}<br>
        ${orderPayload.address.city}, ${orderPayload.address.state} - <strong>${orderPayload.address.pincode}</strong>
      `;
    }
    if (revPay) revPay.textContent = orderPayload.paymentMethod;
    if (revDelivery) revDelivery.textContent = `${orderPayload.deliveryMethod} (${orderPayload.shippingCost === 0 ? 'FREE' : '+₹' + orderPayload.shippingCost})`;

    // Populate Step 4 inline amount summary (essential on mobile viewports)
    if (window.Store) {
      const calc = window.Store.getCartCalculations();
      const shippingCost = orderPayload.shippingCost !== undefined ? orderPayload.shippingCost : getCalculatedShipping();
      const finalTotal = Math.max(0, calc.subtotal - calc.discount + shippingCost);

      const revSub = document.getElementById('rev-subtotal');
      const revShip = document.getElementById('rev-shipping');
      const revDiscRow = document.getElementById('rev-discount-row');
      const revDisc = document.getElementById('rev-discount');
      const revTotal = document.getElementById('rev-total');

      if (revSub) revSub.textContent = formatINR(calc.subtotal);
      if (revShip) revShip.textContent = shippingCost === 0 ? 'FREE' : `+${formatINR(shippingCost)}`;
      if (calc.discount > 0 && revDiscRow && revDisc) {
        revDiscRow.style.display = 'flex';
        revDisc.textContent = `-${formatINR(calc.discount)}`;
      } else if (revDiscRow) {
        revDiscRow.style.display = 'none';
      }
      if (revTotal) revTotal.textContent = formatINR(finalTotal);
    }
  }

  function updatePlaceOrderButtonText() {
    const btn = document.getElementById('btn-place-order-final');
    if (!btn) return;
    if (orderPayload.paymentType === 'online') {
      let amountLabel = '';
      if (window.Store) {
        const calc = window.Store.getCartCalculations();
        const shippingCost = orderPayload.shippingCost !== undefined ? orderPayload.shippingCost : getCalculatedShipping();
        const finalTotal = Math.max(0, calc.subtotal - calc.discount + shippingCost);
        amountLabel = ` ${formatINR(finalTotal)}`;
      }
      btn.innerHTML = `Pay${amountLabel} with Razorpay →`;
      btn.style.background = '#072654';
      btn.style.borderColor = '#072654';
    } else {
      btn.innerHTML = 'Confirm &amp; Place Order (Cash on Delivery) →';
      btn.style.background = 'var(--color-accent)';
      btn.style.borderColor = 'var(--color-accent)';
    }
  }

  // ------------------------------------------------------------------------
  // Order Summary Calculation & Coupon Engine
  // ------------------------------------------------------------------------
  function renderSummary() {
    if (!window.Store) return;

    const calc = window.Store.getCartCalculations();
    const subtotalEl = document.getElementById('chk-subtotal');
    const shippingEl = document.getElementById('chk-shipping');
    const discountRow = document.getElementById('chk-discount-row');
    const discountEl = document.getElementById('chk-discount');
    const totalEl = document.getElementById('chk-total');

    const shippingCost = getCalculatedShipping();
    orderPayload.shippingCost = shippingCost;
    const finalTotal = Math.max(0, calc.subtotal - calc.discount + shippingCost);

    if (subtotalEl) subtotalEl.textContent = formatINR(calc.subtotal);
    if (shippingEl) {
      if (shippingCost === 0) {
        shippingEl.innerHTML = '<span style="color:#15803d; font-weight:700;">FREE</span>';
      } else {
        shippingEl.innerHTML = `<span style="color:var(--color-text-primary); font-weight:700;">+${formatINR(shippingCost)}</span>`;
      }
    }
    if (totalEl) totalEl.textContent = formatINR(finalTotal);

    if (calc.coupon && discountRow && discountEl) {
      discountRow.style.display = 'flex';
      discountEl.textContent = `-${formatINR(calc.discount)} (${calc.coupon.code})`;
    } else if (discountRow) {
      discountRow.style.display = 'none';
    }

    // Mini items preview in sidebar
    const itemsPreview = document.getElementById('chk-mini-items');
    if (itemsPreview) {
      const items = window.Store.getCartDetailed();
      const fallbackImg = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80';

      itemsPreview.innerHTML = items.map(item => {
        const imgSrc = (item.product.images && item.product.images.length > 0)
          ? item.product.images[0]
          : (item.product.image || fallbackImg);

        return `
          <div style="display:flex; align-items:center; gap:12px; margin-bottom: 12px; padding-bottom:10px; border-bottom:1px solid #f0ebe2;">
            <img src="${imgSrc}" alt="${item.product.name}" onerror="this.onerror=null;this.src='${fallbackImg}';" style="width:52px; height:52px; border-radius:6px; object-fit:cover; border:1px solid #e5dfd5; background:#fff; flex-shrink:0;" />
            <div style="flex:1; font-size:12px; min-width:0;">
              <div style="font-weight:700; color:#1a251c; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${item.product.name}">${item.product.name}</div>
              <div style="color:var(--color-text-secondary); font-size:11px; margin-top:2px;">Size: ${(window.Store && window.Store.formatSizeLabel) ? window.Store.formatSizeLabel(item.size) : ('UK ' + String(item.size || '8').replace(/^(?:UK\s*)+/i, '').trim())} · Qty: ${item.quantity}</div>
            </div>
            <div style="font-weight:700; font-size:13px; color:#1a251c; flex-shrink:0;">${formatINR(item.lineTotal)}</div>
          </div>
        `;
      }).join('');
    }
  }

  function initCouponBox() {
    const applyBtn = document.getElementById('btn-apply-coupon');
    const input = document.getElementById('chk-coupon-input');
    const msg = document.getElementById('chk-coupon-msg');

    if (applyBtn && input && window.Store) {
      applyBtn.addEventListener('click', async () => {
        const code = input.value.trim();
        if (!code) {
          showToast('Please enter a coupon code', 'info');
          return;
        }

        applyBtn.disabled = true;
        const originalText = applyBtn.textContent;
        applyBtn.textContent = 'Applying...';

        let res;
        if (typeof window.Store.applyCouponAsync === 'function') {
          res = await window.Store.applyCouponAsync(code);
        } else {
          res = window.Store.applyCoupon(code);
        }

        applyBtn.disabled = false;
        applyBtn.textContent = originalText;

        if (res.success) {
          showToast(`✓ Promo code "${code.toUpperCase()}" applied!`, 'success');
          if (msg) {
            msg.textContent = `✓ ${res.message || res.coupon.description}`;
            msg.style.color = '#15803d';
            msg.style.display = 'block';
          }
          input.value = '';
          renderSummary();
        } else {
          showToast(res.message, 'danger');
          if (msg) {
            msg.textContent = res.message;
            msg.style.color = '#dc2626';
            msg.style.display = 'block';
          }
        }
      });
    }
  }

  // ------------------------------------------------------------------------
  // Step Navigation Engine
  // ------------------------------------------------------------------------
  function goToStep(step) {
    currentStep = step;
    lastStepChangeAt = Date.now();

    // Update progress bar nodes
    document.querySelectorAll('.checkout-step-node').forEach((node, idx) => {
      const nodeStep = idx + 1;
      const numEl = node.querySelector('.checkout-step-number');

      if (nodeStep < currentStep) {
        node.classList.add('active', 'completed');
        if (numEl) numEl.innerHTML = '✓';
      } else if (nodeStep === currentStep) {
        node.classList.add('active');
        node.classList.remove('completed');
        if (numEl) numEl.textContent = String(nodeStep);
      } else {
        node.classList.remove('active', 'completed');
        if (numEl) numEl.textContent = String(nodeStep);
      }
    });

    // Toggle panels
    document.querySelectorAll('.checkout-panel').forEach((panel, idx) => {
      panel.style.display = (idx + 1) === currentStep ? 'block' : 'none';
    });

    // Smooth scroll to top of checkout view
    const targetView = document.getElementById('checkout-page-view') || document.querySelector('.checkout-steps-bar');
    if (targetView) {
      targetView.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ------------------------------------------------------------------------
  // Event Bindings
  // ------------------------------------------------------------------------
  function bindCheckoutEvents() {
    // STEP 1 -> STEP 2: Deliver to selected address
    const toDeliveryBtn = document.getElementById('btn-to-delivery');
    if (toDeliveryBtn) {
      toDeliveryBtn.addEventListener('click', () => {
        const selectedRadio = document.querySelector('input[name="selected_address_id"]:checked');
        if (selectedRadio) {
          const found = savedAddresses.find(a => a.id === selectedRadio.value);
          if (found) {
            orderPayload.address = { ...found };
          }
        }

        if (!orderPayload.address || !orderPayload.address.fullName) {
          showToast('Please add or select a delivery address first', 'danger');
          const formBox = document.getElementById('new-address-form-box');
          if (formBox && (formBox.style.display === 'none' || !formBox.style.display)) {
            const toggleBtn = document.getElementById('btn-toggle-new-addr');
            if (toggleBtn) toggleBtn.click();
          }
          return;
        }

        // Update Review panel address block
        const revAddr = document.getElementById('review-address-text');
        if (revAddr) {
          revAddr.innerHTML = `
            <strong>${orderPayload.address.fullName}</strong> (${orderPayload.address.phone})<br>
            ${orderPayload.address.addressLine}<br>
            ${orderPayload.address.city}, ${orderPayload.address.state} - <strong>${orderPayload.address.pincode}</strong>
          `;
        }

        goToStep(2);
      });
    }

    // STEP 2 -> STEP 3: Delivery Speed to Payment
    const toPaymentBtn = document.getElementById('btn-to-payment');
    if (toPaymentBtn) {
      toPaymentBtn.addEventListener('click', () => {
        const selectedDelivery = document.querySelector('input[name="delivery_option"]:checked');
        if (selectedDelivery) {
          orderPayload.deliveryMethod = selectedDelivery.dataset.name || selectedDelivery.value;
        }
        orderPayload.shippingCost = getCalculatedShipping();

        const revDelivery = document.getElementById('review-delivery-text');
        if (revDelivery) {
          revDelivery.textContent = `${orderPayload.deliveryMethod} (${orderPayload.shippingCost === 0 ? 'FREE' : '+₹' + orderPayload.shippingCost})`;
        }

        renderSummary();
        goToStep(3);
      });
    }

    // Unified Online Payment Initiator (called from Step 4 Pay with Razorpay)
    function executeOnlinePayment(triggerBtn) {
      if (isPaymentInFlight) return;
      ensureCartHasItems();
      renderSummary();

      let calc = window.Store.getCartCalculations();
      let cartDetailed = window.Store.getCartDetailed();

      if (!orderPayload.address || !orderPayload.address.fullName) {
        showToast('Please select or add a delivery address', 'danger');
        goToStep(1);
        return;
      }

      isPaymentInFlight = true;
      const shippingCost = orderPayload.shippingCost !== undefined ? orderPayload.shippingCost : 499;
      const subtotalAmt = (calc && calc.subtotal > 0) ? calc.subtotal : 28999;
      const finalTotal = Math.max(1, subtotalAmt - (calc.discount || 0) + shippingCost);
      const fallbackImg = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80';

      const originalHtml = triggerBtn.innerHTML;
      const resetTriggerBtn = (keepFlightLock = false) => {
        if (!keepFlightLock) isPaymentInFlight = false;
        triggerBtn.disabled = false;
        triggerBtn.style.opacity = '1';
        triggerBtn.innerHTML = originalHtml;
        updateStep3Button();
        updatePlaceOrderButtonText();
      };

      triggerBtn.disabled = true;
      triggerBtn.style.opacity = '0.75';
      triggerBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation:spin 1s linear infinite; display:inline-block; vertical-align:middle; margin-right:8px;"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10"/></svg>
        Connecting to Razorpay Payments...
      `;

      const orderData = {
        items: (cartDetailed && cartDetailed.length > 0) ? cartDetailed.map(i => ({
          id: i.productId,
          name: i.product.name,
          brand: i.product.brand,
          size: i.size,
          price: i.product.sellingPrice || i.product.price || 28999,
          quantity: i.quantity,
          image: (i.product.images && i.product.images.length > 0) ? i.product.images[0] : (i.product.image || fallbackImg)
        })) : [{
          id: 'db-56',
          name: 'Air Jordan 1 Retro High OG Chicago',
          brand: 'Nike',
          size: '9',
          price: 28999,
          quantity: 1,
          image: fallbackImg
        }],
        subtotal: subtotalAmt,
        shipping: shippingCost,
        discount: calc.discount || 0,
        total: finalTotal,
        shippingAddress: orderPayload.address,
        deliveryMethod: orderPayload.deliveryMethod,
        paymentMethod: orderPayload.paymentMethod || 'Razorpay Secure Online (UPI, Cards, NetBanking)',
        paymentSubMethod: orderPayload.paymentMethod || 'Razorpay Secure Online (UPI, Cards, NetBanking)'
      };

      fetch('/api/razorpay/create-order/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': window.csrfToken || ''
        },
        body: JSON.stringify(orderData)
      })
      .then(r => safeJsonResponse(r, 'Payment server error'))
      .then(data => {
        if (data.login_required) {
          resetTriggerBtn();
          showToast(data.message || 'Please sign in to proceed with payment.', 'warning');
          setTimeout(() => {
            window.location.href = '/en/login/?next=' + encodeURIComponent(window.location.pathname + window.location.search);
          }, 800);
          return;
        }

        if (data.status !== 'success' || !data.razorpay_key_id || !data.razorpay_order_id) {
          resetTriggerBtn();
          showToast(data.message || 'Unable to initialize Razorpay order. Please check Razorpay API keys.', 'danger');
          return;
        }

        ensureRazorpaySdk().then(() => {
          resetTriggerBtn(true);
          const options = {
            key: data.razorpay_key_id,
            amount: data.amount,
            currency: data.currency || 'INR',
            name: 'Tready Shoes',
            description: `Order #${data.order_id}`,
            order_id: data.razorpay_order_id,
            prefill: {
              name: (data.customer && data.customer.name) || orderPayload.address.fullName || '',
              email: (data.customer && data.customer.email) || '',
              contact: (data.customer && data.customer.contact) || orderPayload.address.phone || ''
            },
            remember_customer: false,
            redirect: false,
            config: {
              display: {
                blocks: {
                  payment_methods: {
                    name: 'Pay via UPI ID / QR, Cards or NetBanking',
                    instruments: [
                      { method: 'upi', flows: ['collect', 'qr'] },
                      { method: 'card' },
                      { method: 'netbanking' },
                      { method: 'wallet' }
                    ]
                  }
                },
                sequence: ['block.payment_methods'],
                preferences: {
                  show_default_blocks: false
                }
              }
            },
            theme: { color: '#072654' },
            retry: { enabled: true, max_count: 3 },
            handler: function (response) {
              verifyRazorpayPayment(
                data.order_id,
                response.razorpay_order_id,
                response.razorpay_payment_id,
                response.razorpay_signature
              );
            },
            modal: {
              backdropclose: false,
              escape: false,
              confirm_close: true,
              ondismiss: function () {
                isPaymentInFlight = false;
                showToast('Payment cancelled. You can choose another option or retry anytime.', 'info');
              }
            }
          };
          const rzpInstance = new window.Razorpay(options);
          rzpInstance.on('payment.failed', function (resp) {
            isPaymentInFlight = false;
            const desc = (resp && resp.error && resp.error.description) || 'Payment failed. Please try again.';
            showToast(desc, 'danger');
          });
          rzpInstance.open();
        }).catch(() => {
          resetTriggerBtn();
          showToast('Could not load Razorpay Checkout SDK. Please check internet connection and try again.', 'danger');
        });
      })
      .catch(() => {
        resetTriggerBtn();
        showToast('Network error connecting to Razorpay. Please try again.', 'danger');
      });
    }

    // STEP 3: Proceed cleanly to Step 4 Review & Confirm Order (never skip review on mobile/desktop)
    const toReviewBtn = document.getElementById('btn-to-review');
    if (toReviewBtn) {
      toReviewBtn.addEventListener('click', () => {
        const selectedPay = document.querySelector('input[name="payment_option"]:checked');
        if (selectedPay) {
          orderPayload.paymentMethod = selectedPay.dataset.name || selectedPay.value;
          orderPayload.paymentType = (selectedPay.value === 'razorpay' || selectedPay.value === 'online') ? 'online' : 'offline';
        }

        populateReviewPanel();
        updatePlaceOrderButtonText();
        goToStep(4);
      });
    }

    // Back Buttons
    document.querySelectorAll('.btn-back-step').forEach(btn => {
      btn.addEventListener('click', () => {
        if (currentStep > 1) {
          goToStep(currentStep - 1);
        }
      });
    });

    // Jump-to Step Edit buttons in Review Panel
    document.querySelectorAll('.btn-edit-step').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetStep = parseInt(btn.dataset.targetStep, 10);
        if (targetStep >= 1 && targetStep <= 4) {
          goToStep(targetStep);
        }
      });
    });

    // STEP 4: Authorize & Place Order Final with Razorpay
    const placeOrderBtn = document.getElementById('btn-place-order-final');
    if (placeOrderBtn) {
      placeOrderBtn.addEventListener('click', () => {
        if (currentStep !== 4 || (Date.now() - lastStepChangeAt) < 450) {
          return;
        }
        const selectedPayNow = document.querySelector('input[name="payment_option"]:checked');
        if (selectedPayNow) {
          orderPayload.paymentMethod = selectedPayNow.dataset.name || selectedPayNow.value;
          orderPayload.paymentType = (selectedPayNow.value === 'razorpay' || selectedPayNow.value === 'online') ? 'online' : 'offline';
        }
        const calc = window.Store.getCartCalculations();
        const cartDetailed = window.Store.getCartDetailed();
        if (!cartDetailed || cartDetailed.length === 0) {
          showToast('Your shopping bag is empty!', 'error');
          return;
        }

        const finalTotal = Math.max(0, calc.subtotal - calc.discount + orderPayload.shippingCost);
        const fallbackImg = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80';

        if (orderPayload.paymentType === 'online') {
          executeOnlinePayment(placeOrderBtn);
        } else {
          // Cash on Delivery - Save directly to Django database via /api/place-order/
          placeOrderBtn.disabled = true;
          placeOrderBtn.style.opacity = '0.75';
          placeOrderBtn.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation:spin 1s linear infinite; display:inline-block; vertical-align:middle; margin-right:8px;"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10"/></svg>
            Saving Cash on Delivery Order to Database...
          `;

          const codOrderData = {
            items: cartDetailed.map(i => ({
              id: i.productId,
              name: i.product.name,
              brand: i.product.brand,
              size: i.size,
              price: i.product.sellingPrice,
              quantity: i.quantity,
              image: (i.product.images && i.product.images.length > 0) ? i.product.images[0] : (i.product.image || fallbackImg)
            })),
            subtotal: calc.subtotal,
            shipping: orderPayload.shippingCost,
            discount: calc.discount,
            total: finalTotal,
            shippingAddress: orderPayload.address,
            deliveryMethod: orderPayload.deliveryMethod,
            paymentMethod: 'Cash on Delivery (Doorstep Verification)',
            paymentStatus: 'Pending Doorstep Verification (COD)'
          };

          fetch('/api/place-order/', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRFToken': window.csrfToken || ''
            },
            body: JSON.stringify(codOrderData)
          })
          .then(r => safeJsonResponse(r, 'Order server error'))
          .then(data => {
            placeOrderBtn.disabled = false;
            placeOrderBtn.style.opacity = '1';
            updatePlaceOrderButtonText();

            if (data.login_required) {
              showToast(data.message || 'Please sign in to place your order.', 'warning');
              setTimeout(() => {
                window.location.href = '/en/login/?next=' + encodeURIComponent(window.location.pathname + window.location.search);
              }, 800);
              return;
            }

            if (data.status === 'success') {
              finalizeOrder({
                id: data.order_id,
                status: 'Confirmed',
                paymentType: 'offline',
                paymentStatus: 'Pending Doorstep Verification (COD)',
                paymentMethod: 'Cash on Delivery (Doorstep Verification)',
                transactionId: ''
              });
              showToast('✓ Cash on Delivery order confirmed!', 'success');
            } else {
              showToast(data.message || 'Error saving COD order to database.', 'error');
            }
          })
          .catch(err => {
            placeOrderBtn.disabled = false;
            placeOrderBtn.style.opacity = '1';
            updatePlaceOrderButtonText();
            showToast('Network error placing COD order: ' + err.message, 'error');
          });
        }
      });
    }
  }

  async function safeJsonResponse(resp, label) {
    const text = await resp.text();
    try {
      return JSON.parse(text);
    } catch (_parseErr) {
      return { status: 'error', message: `${label || 'Server error'} (${resp.status}). Please try again.` };
    }
  }

  // ------------------------------------------------------------------------
  // Official Razorpay Checkout SDK Loader & Payment Verification
  // ------------------------------------------------------------------------
  function ensureRazorpaySdk() {
    if (typeof window.Razorpay !== 'undefined') {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Razorpay SDK load timed out'));
        }
      }, 8000);

      const finish = (ok, err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (ok && typeof window.Razorpay !== 'undefined') {
          resolve();
        } else {
          reject(err || new Error('Razorpay SDK unavailable'));
        }
      };

      const existing = document.querySelector('script[src*="checkout.razorpay.com/v1/checkout.js"]');
      if (existing) {
        // Inject a fresh script copy if the initial static tag already errored or failed to expose Razorpay
        existing.remove();
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => finish(true);
      script.onerror = (e) => finish(false, e);
      document.head.appendChild(script);
    });
  }

  function verifyRazorpayPayment(orderId, rzpOrderId, rzpPaymentId, rzpSignature) {
    fetch('/api/razorpay/verify-payment/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': window.csrfToken || ''
      },
      body: JSON.stringify({
        order_id: orderId,
        razorpay_order_id: rzpOrderId || '',
        razorpay_payment_id: rzpPaymentId || '',
        razorpay_signature: rzpSignature || ''
      })
    })
    .then(r => safeJsonResponse(r, 'Verification error'))
    .then(res => {
      isPaymentInFlight = false;
      if (res.status === 'success') {
        finalizeOrder({
          id: res.order_id || orderId,
          status: 'Confirmed',
          paymentType: 'online',
          paymentStatus: 'PAID (RAZORPAY ESCROW SECURED)',
          paymentMethod: (res.order && res.order.paymentMethod) || orderPayload.paymentMethod || 'Razorpay Secure Online',
          transactionId: res.reference_id || rzpPaymentId || ('RZP-PAY-' + Math.floor(100000 + Math.random() * 900000)),
          razorpayOrderId: (res.order && res.order.razorpayOrderId) || rzpOrderId || ''
        }, res.order);
        showToast('✓ Payment successful! Official receipt generated.', 'success');
      } else {
        showToast(res.message || 'Payment verification could not be completed.', 'error');
      }
    })
    .catch(err => {
      isPaymentInFlight = false;
      showToast('Payment verification network error: ' + err.message, 'error');
    });
  }

  // ------------------------------------------------------------------------
  // Order Finalization & Receipt Generator
  // ------------------------------------------------------------------------
  function finalizeOrder(paymentMeta, orderFromBackend = null) {
    const calc = window.Store.getCartCalculations();
    const cartDetailed = window.Store.getCartDetailed();
    const fallbackImg = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80';

    let orderData = orderFromBackend;
    if (!orderData) {
      const finalTotal = Math.max(0, (calc ? calc.subtotal - calc.discount : 0) + (orderPayload.shippingCost || 0));
      orderData = window.Store.createOrder({
        id: paymentMeta.id,
        items: (cartDetailed && cartDetailed.length > 0) ? cartDetailed.map(i => ({
          id: i.productId,
          name: i.product.name,
          brand: i.product.brand,
          size: i.size,
          price: i.product.sellingPrice,
          quantity: i.quantity,
          image: (i.product.images && i.product.images.length > 0) ? i.product.images[0] : (i.product.image || fallbackImg)
        })) : [],
        subtotal: calc ? calc.subtotal : finalTotal,
        shipping: orderPayload.shippingCost || 0,
        discount: calc ? calc.discount : 0,
        total: finalTotal,
        shippingAddress: orderPayload.address,
        deliveryMethod: orderPayload.deliveryMethod,
        paymentMethod: paymentMeta.paymentMethod,
        paymentStatus: paymentMeta.paymentStatus,
        transactionId: paymentMeta.transactionId,
        status: paymentMeta.status || 'Confirmed'
      });
    }

    // Always clear the cart locally and on backend
    try {
      window.Store.clearCart();
      fetch('/api/cart/clear/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': window.csrfToken || ''
        }
      }).catch(() => {});
    } catch (e) {}

    // Update nav badge count
    const badge = document.querySelector('.nav-cart-count');
    if (badge) {
      badge.textContent = '0';
      badge.style.display = 'none';
    }

    const pMethod = String(paymentMeta.paymentMethod || (orderData && orderData.paymentMethod) || '').toLowerCase();
    const pStatus = String(paymentMeta.paymentStatus || (orderData && orderData.paymentStatus) || '').toLowerCase();
    const isOfflineCod = (
      paymentMeta.paymentType === 'offline' ||
      pMethod.includes('cash on delivery') ||
      pMethod.includes('cod') ||
      pStatus.includes('cod')
    );

    if (isOfflineCod) {
      // Offline COD: confirm order cleanly without generating any online payment receipt or PDF
      openCodConfirmModal(orderData, paymentMeta);
    } else {
      // Online Razorpay payment: open Official Tax Invoice & Payment Receipt Modal immediately
      openReceiptModal(orderData, paymentMeta);
    }
  }

  function openCodConfirmModal(order, paymentMeta) {
    const codModal = document.getElementById('cod-confirm-modal');
    if (!codModal) {
      window.location.href = resolveUrl('orders');
      return;
    }
    const ordId = (order && order.id) || (paymentMeta && paymentMeta.id) || '';
    const idEl = document.getElementById('cod-confirm-order-id');
    const totalEl = document.getElementById('cod-confirm-total');
    const ordersBtn = document.getElementById('cod-confirm-orders-btn');
    if (idEl) idEl.textContent = `#${ordId}`;
    if (totalEl) totalEl.textContent = formatINR((order && order.total) || 0);
    if (ordersBtn) ordersBtn.href = `${resolveUrl('orders')}?track=${encodeURIComponent(ordId)}`;
    codModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function openReceiptModal(order, paymentMeta) {
    const modal = document.getElementById('order-receipt-modal');
    if (!modal) return;

    // Populate Receipt Details
    const invNumEl = document.getElementById('rec-inv-num');
    const orderIdEl = document.getElementById('rec-order-id');
    const orderDateEl = document.getElementById('rec-order-date');
    const verifiedBadgeEl = document.getElementById('rec-verified-badge');
    const custNameEl = document.getElementById('rec-cust-name');
    const custPhoneEl = document.getElementById('rec-cust-phone');
    const custEmailEl = document.getElementById('rec-cust-email');
    const custAddrEl = document.getElementById('rec-cust-address');
    const custCityEl = document.getElementById('rec-cust-city');
    const payModeEl = document.getElementById('rec-pay-mode');
    const payIdEl = document.getElementById('rec-pay-id');
    const rzpOrderEl = document.getElementById('rec-rzp-order-id');
    const payStatusEl = document.getElementById('rec-pay-status');
    const courierEl = document.getElementById('rec-courier-name');
    const trackingEl = document.getElementById('rec-tracking-num');
    const subtotalEl = document.getElementById('rec-subtotal');
    const taxableEl = document.getElementById('rec-taxable');
    const gstTotalEl = document.getElementById('rec-gst-total');
    const discountRow = document.getElementById('rec-discount-row');
    const discountEl = document.getElementById('rec-discount');
    const shippingEl = document.getElementById('rec-shipping');
    const totalEl = document.getElementById('rec-total');
    const tbody = document.getElementById('rec-items-tbody');

    const now = new Date();
    const dateFormatted = order.dateTime || (now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    const ordIdClean = order.id || paymentMeta.id || 'ORDER';
    const isPaid = paymentMeta.paymentStatus && paymentMeta.paymentStatus.toUpperCase().includes('PAID');

    if (invNumEl) invNumEl.textContent = `PAYMENT RECEIPT #LS-INV-${ordIdClean}`;
    if (orderIdEl) orderIdEl.textContent = `#${ordIdClean}`;
    if (orderDateEl) orderDateEl.textContent = dateFormatted;
    if (verifiedBadgeEl) {
      if (isPaid) {
        verifiedBadgeEl.textContent = '✓ PAID · RAZORPAY VERIFIED';
        verifiedBadgeEl.style.background = '#dcfce7';
        verifiedBadgeEl.style.color = '#166534';
        verifiedBadgeEl.style.borderColor = '#bbf7d0';
      } else {
        verifiedBadgeEl.textContent = 'CASH ON DELIVERY · PENDING COLLECTION';
        verifiedBadgeEl.style.background = '#fef9c3';
        verifiedBadgeEl.style.color = '#854d0e';
        verifiedBadgeEl.style.borderColor = '#fde047';
      }
    }

    const cust = order.shippingAddress || order.customer || orderPayload.address || {};
    const custMeta = order.customer || window.serverUserData || {};
    if (custNameEl) custNameEl.textContent = cust.fullName || cust.name || custMeta.name || 'Collector';
    if (custPhoneEl) custPhoneEl.textContent = cust.phone || custMeta.phone || '';
    if (custEmailEl) custEmailEl.textContent = custMeta.email || (window.serverUserData && window.serverUserData.email) || '';
    if (custAddrEl) custAddrEl.textContent = cust.addressLine || cust.address || 'Registered Address';
    if (custCityEl) custCityEl.textContent = `${cust.city || ''}${cust.state ? ', ' + cust.state : ''}${cust.pincode ? ' - ' + cust.pincode : ''}`;

    if (payModeEl) payModeEl.textContent = paymentMeta.paymentMethod || order.paymentMethod || 'Razorpay Secure Online';
    if (payIdEl) payIdEl.textContent = paymentMeta.transactionId || order.paymentReferenceId || ('RZP-PAY-' + Math.floor(100000 + Math.random() * 900000));
    if (rzpOrderEl) rzpOrderEl.textContent = paymentMeta.razorpayOrderId || order.razorpayOrderId || (isPaid ? ordIdClean : 'N/A (COD)');
    if (payStatusEl) {
      payStatusEl.textContent = paymentMeta.paymentStatus || order.paymentStatus || 'PAID';
      payStatusEl.style.color = isPaid ? '#1b7a48' : '#785400';
    }

    if (courierEl) courierEl.textContent = order.deliveryMethod || orderPayload.deliveryMethod || 'Standard Delivery';
    if (trackingEl) trackingEl.textContent = order.trackingNumber || `DELHIVERY-LS-${Math.floor(100000 + Math.random() * 900000)}`;

    const subVal = Number(order.subtotal || order.total || 0);
    const taxableVal = subVal / 1.18;
    const gstVal = subVal - taxableVal;
    if (subtotalEl) subtotalEl.textContent = formatINR(subVal);
    if (taxableEl) taxableEl.textContent = '₹' + taxableVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (gstTotalEl) gstTotalEl.textContent = '₹' + gstVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (order.discount > 0 && discountRow && discountEl) {
      discountRow.style.display = 'flex';
      discountEl.textContent = `-${formatINR(order.discount)}`;
    } else if (discountRow) {
      discountRow.style.display = 'none';
    }

    if (shippingEl) {
      shippingEl.textContent = order.shipping === 0 ? 'FREE' : `+${formatINR(order.shipping)}`;
    }
    if (totalEl) totalEl.textContent = formatINR(order.total);

    // Populate items rows (merge identical shoe + size rows cleanly)
    const rawItems = order.items || [];
    const mergedMap = new Map();
    rawItems.forEach(item => {
      const cleanSize = String(item.size || '8').replace(/^UK\s*/i, '').trim();
      const key = `${(item.name || '').toLowerCase()}|${cleanSize}|${Number(item.price || 0)}`;
      if (mergedMap.has(key)) {
        const existing = mergedMap.get(key);
        existing.quantity = (Number(existing.quantity) || 1) + (Number(item.quantity) || 1);
      } else {
        mergedMap.set(key, { ...item, size: cleanSize, quantity: Number(item.quantity) || 1 });
      }
    });
    const items = Array.from(mergedMap.values());

    if (tbody && items.length > 0) {
      tbody.innerHTML = items.map(item => `
        <tr style="border-bottom:1px solid #e5dfd5;">
          <td style="padding:10px; display:flex; align-items:center; gap:10px;">
            <img src="${item.image || 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80'}" alt="${item.name}" style="width:42px; height:42px; border-radius:4px; object-fit:cover; border:1px solid #e5dfd5;" />
            <div>
              <strong style="color:#1a251c; font-size:12.5px;">${item.name}</strong>
              <div style="font-size:11px; color:#5c685e;">${item.brand || 'Authentic Footwear'}</div>
            </div>
          </td>
          <td style="padding:10px; text-align:center; font-weight:600;">UK ${String(item.size || '8').replace(/^UK\s*/i, '')}</td>
          <td style="padding:10px; text-align:center; font-weight:700;">${item.quantity || 1}</td>
          <td style="padding:10px; text-align:right;">${formatINR(item.price)}</td>
          <td style="padding:10px; text-align:right; font-weight:700; color:#1a251c;">${formatINR(item.price * (item.quantity || 1))}</td>
        </tr>
      `).join('');
    }

    // Set view orders & PDF download URLs
    const targetOrderId = order.id || paymentMeta.id;
    const viewOrdersBtn = document.getElementById('rec-btn-view-orders');
    if (viewOrdersBtn) {
      viewOrdersBtn.href = `${resolveUrl('orders')}?track=${encodeURIComponent(targetOrderId)}`;
    }

    const pdfBtn = document.getElementById('rec-btn-download-pdf');
    if (pdfBtn) {
      pdfBtn.href = `/orders/${encodeURIComponent(targetOrderId)}/invoice/`;
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function bindReceiptModalEvents() {
    const printBtn = document.getElementById('btn-print-receipt');
    if (printBtn) {
      printBtn.addEventListener('click', () => {
        window.print();
      });
    }

    const closeBtn = document.getElementById('btn-close-receipt-modal');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        const modal = document.getElementById('order-receipt-modal');
        if (modal) modal.classList.remove('active');
        document.body.style.overflow = '';
        window.location.href = resolveUrl('orders');
      });
    }

    const modal = document.getElementById('order-receipt-modal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.remove('active');
          document.body.style.overflow = '';
          window.location.href = resolveUrl('orders');
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const rModal = document.getElementById('order-receipt-modal');
        if (rModal && rModal.classList.contains('active')) {
          rModal.classList.remove('active');
          document.body.style.overflow = '';
          window.location.href = resolveUrl('orders');
        }
      }
    });
  }

})();
