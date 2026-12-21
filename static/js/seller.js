/**
 * TREADY SHOES - SELLER DASHBOARD & INVENTORY CRUD CONTROLLER
 * Comprehensive controller for sales analytics charts, inventory CRUD table,
 * inline stock steppers, quick-edit modal, batch actions, and studio listing builder.
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    try {
      initSellerDashboard();
    } catch (e) {
      console.warn('Seller dashboard init skipped:', e);
    }
    try {
      initInventoryTable();
    } catch (e) {
      console.warn('Inventory table init skipped:', e);
    }
    try {
      initAddShoeForm();
    } catch (e) {
      console.warn('Add shoe form init skipped:', e);
    }
  });

  // Helper toast trigger
  function notify(msg, type = 'success') {
    const toast = document.getElementById('seller-toast');
    const toastMsg = document.getElementById('seller-toast-msg');
    if (toast && toastMsg) {
      toastMsg.textContent = msg;
      toast.classList.add('show');
      setTimeout(() => {
        toast.classList.remove('show');
      }, 2800);
    } else if (typeof window.showToast === 'function') {
      window.showToast(msg, type);
    }
  }

  // Helper currency formatter with safe fallback
  if (typeof window.formatINR !== 'function') {
    window.formatINR = function (amount) {
      if (isNaN(amount) || amount === null || amount === undefined) return '₹0';
      return '₹' + Number(amount).toLocaleString('en-IN');
    };
  }

  // ------------------------------------------------------------------------
  // 1. SELLER DASHBOARD METRICS & INTERACTIVE SALES CHART
  // ------------------------------------------------------------------------
  function initSellerDashboard() {
    const revEl = document.getElementById('seller-metric-revenue');
    const ordersEl = document.getElementById('seller-metric-orders');
    const itemsEl = document.getElementById('seller-metric-inventory');
    const viewsEl = document.getElementById('seller-metric-views');
    const savingsEl = document.getElementById('seller-metric-savings');
    const chartContainer = document.getElementById('seller-sales-chart-canvas');
    const periodButtons = document.querySelectorAll('#seller-chart-periods .seller-period-btn');

    if (!revEl && !chartContainer) return;

    let allOrders = Array.isArray(window.serverOrders) ? window.serverOrders : [];
    if (!Array.isArray(window.serverOrders) && window.Store && typeof window.Store.getOrders === 'function') {
      allOrders = window.Store.getOrders() || [];
    }

    let allProducts = Array.isArray(window.serverShoes) ? window.serverShoes : [];
    if (!Array.isArray(window.serverShoes) && window.Store && typeof window.Store.getProducts === 'function') {
      allProducts = window.Store.getProducts() || [];
    }

    function refreshDashboardMetrics() {
      const validOrders = allOrders.filter(o => o.status !== 'Cancelled');
      const totalRev = validOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
      const dispatchedCount = allOrders.filter(o => o.status === 'Dispatched' || o.status === 'Delivered').length;
      const productsCount = allProducts.length;

      // Populate KPI cards
      if (revEl) revEl.textContent = window.formatINR(totalRev);
      if (ordersEl) ordersEl.textContent = dispatchedCount;
      if (itemsEl) itemsEl.textContent = `${productsCount} Pairs`;
      if (viewsEl && (!viewsEl.textContent.trim() || viewsEl.textContent.trim() === 'Not tracked yet')) {
        viewsEl.textContent = 'Live';
      }
      if (savingsEl) savingsEl.textContent = totalRev > 0 ? window.formatINR(Math.round(totalRev * 0.10)) : '₹0';

      // Order pipeline counts (consistent with Django view)
      const packCountEl = document.getElementById('pipe-pack-count');
      const waitCountEl = document.getElementById('pipe-wait-count');
      const transitCountEl = document.getElementById('pipe-transit-count');
      const deliveredCountEl = document.getElementById('pipe-delivered-count');

      const packOrders = allOrders.filter(o => o.status === 'Pending' || o.status === 'Confirmed').length;
      const waitOrders = allOrders.filter(o => o.status === 'Processing' || o.status === 'Awaiting Courier').length;
      const transitOrders = allOrders.filter(o => o.status === 'In Transit' || o.status === 'Shipped' || o.status === 'Dispatched').length;
      const deliveredOrders = allOrders.filter(o => o.status === 'Delivered' || o.status === 'Completed').length;

      if (packCountEl) packCountEl.textContent = `${packOrders} orders`;
      if (waitCountEl) waitCountEl.textContent = `${waitOrders} orders`;
      if (transitCountEl) transitCountEl.textContent = `${transitOrders} orders`;
      if (deliveredCountEl) deliveredCountEl.textContent = `${deliveredOrders} orders`;

      // Sidebar badges
      const invBadge = document.getElementById('sidebar-inventory-badge');
      const ordBadge = document.getElementById('sidebar-orders-badge');
      if (invBadge) invBadge.textContent = productsCount;
      if (ordBadge) ordBadge.textContent = packOrders;
    }

    refreshDashboardMetrics();

    // Populate Top Performing Shoes Table
    const topShoesBody = document.getElementById('seller-top-shoes-body');
    if (topShoesBody) {
      if (allProducts.length > 0) {
        const displayShoes = allProducts.slice(0, 4);
        topShoesBody.innerHTML = displayShoes.map(p => {
          const imgSrc = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=120&q=80';
          const stockNum = p.stock !== undefined ? p.stock : 4;
          const isLow = stockNum <= 3;
          return `
            <tr>
              <td>
                <div style="display:flex; align-items:center; gap:10px;">
                  <img src="${imgSrc}" alt="${p.name}" style="width:38px; height:38px; border-radius:8px; object-fit:cover; border:1px solid #e2e8f0; background:#f8fafc;" />
                  <div>
                    <div style="font-weight:700; font-size:13px; color:#0f172a;">${p.name}</div>
                    <div style="font-size:11px; color:#64748b;">${p.brand || 'ListedShoes'} · ${p.availableSizes && p.availableSizes.length ? p.availableSizes.slice(0, 3).join(', ') : 'Standard'}</div>
                  </div>
                </div>
              </td>
              <td style="font-weight:700; font-size:13px; color:#0f172a;">${window.formatINR(p.sellingPrice || p.price)}</td>
              <td>
                <span style="font-size:11px; font-weight:700; color:${isLow ? '#b45309' : '#059669'}; background:${isLow ? '#fef3c7' : '#ecfdf5'}; padding:2px 8px; border-radius:6px;">
                  ${stockNum} left
                </span>
              </td>
              <td>
                <a href="${p.id && String(p.id).startsWith('db-') ? `/en/edit-shoe/${String(p.id).replace('db-', '')}/` : '/en/seller-products/'}" class="btn-action-secondary" style="padding:4px 10px; font-size:11.5px;">Edit</a>
              </td>
            </tr>
          `;
        }).join('');
      } else {
        topShoesBody.innerHTML = `
          <tr>
            <td colspan="4" class="seller-table-empty-cell">
              <div class="seller-empty-cell-title">No footwear listings in your catalog</div>
              <div class="seller-empty-cell-sub">Click "+ List New Shoe" to add shoes to your boutique.</div>
            </td>
          </tr>
        `;
      }
    }

    // Populate Recent Customer Orders Table
    const recentOrdersBody = document.getElementById('seller-recent-orders-body');
    if (recentOrdersBody) {
      if (allOrders.length > 0) {
        const displayOrders = allOrders.slice(0, 6);
        recentOrdersBody.innerHTML = displayOrders.map(o => {
          const status = o.status || 'Confirmed';
          const orderId = o.id || o.order_id || 'LS-' + Math.floor(10000 + Math.random() * 90000);
          const customerName = (o.customer && o.customer.name) || o.shippingAddress?.fullName || o.shipping?.name || o.customerName || 'Customer';
          const itemName = (o.items && o.items[0]?.name) || 'Footwear Item';
          const statusColors = {
            'Confirmed': '#0284c7',
            'Processing': '#f59e0b',
            'Dispatched': '#8b5cf6',
            'Delivered': '#10b981',
            'Cancelled': '#ef4444'
          };
          const color = statusColors[status] || '#0f172a';

          return `
            <tr>
              <td>
                <div style="font-weight:700; font-size:13px; color:#0f172a;">#${orderId}</div>
                <div style="font-size:11px; color:#64748b;">${customerName}</div>
              </td>
              <td style="font-size:12.5px; max-width:180px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${itemName}</td>
              <td style="font-weight:700; font-size:13px; color:#0f172a;">${window.formatINR(o.total || 0)}</td>
              <td>
                <select class="seller-order-status-select" data-order-id="${orderId}" data-current="${status}" style="padding:4px 8px; border-radius:6px; font-size:12px; font-weight:700; border:1px solid #cbd5e1; background:#fff; color:${color}; cursor:pointer;">
                  <option value="Confirmed" ${status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
                  <option value="Processing" ${status === 'Processing' ? 'selected' : ''}>Processing</option>
                  <option value="Dispatched" ${status === 'Dispatched' ? 'selected' : ''}>Dispatched</option>
                  <option value="Delivered" ${status === 'Delivered' ? 'selected' : ''}>Delivered</option>
                  <option value="Cancelled" ${status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
                </select>
              </td>
            </tr>
          `;
        }).join('');

        // Wire up change listener for all order status dropdowns
        recentOrdersBody.querySelectorAll('.seller-order-status-select').forEach(sel => {
          sel.addEventListener('change', async function() {
            const orderId = this.getAttribute('data-order-id');
            const newStatus = this.value;
            const prevStatus = this.getAttribute('data-current') || newStatus;

            const statusColors = {
              'Confirmed': '#0284c7',
              'Processing': '#f59e0b',
              'Dispatched': '#8b5cf6',
              'Delivered': '#10b981',
              'Cancelled': '#ef4444'
            };
            this.style.color = statusColors[newStatus] || '#0f172a';

            const langMatch = window.location.pathname.match(/^\/(en|de|fr|es|it)\//);
            const langPrefix = langMatch ? langMatch[0] : '/en/';
            const targetUrl = `${langPrefix}orders/update-status/${orderId}/`;

            try {
              const res = await fetch(targetUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-CSRFToken': window.csrfToken || ''
                },
                body: JSON.stringify({ status: newStatus })
              });
              const data = await res.json();
              if (res.ok && data.status === 'success') {
                this.setAttribute('data-current', newStatus);

                // Update in Store & serverOrders
                if (window.Store) {
                  const orders = window.Store.getOrders();
                  const target = orders.find(x => String(x.id) === String(orderId));
                  if (target) {
                    target.status = newStatus;
                    window.Store.safeSet(window.Store.KEYS.ORDERS, JSON.stringify(orders));
                  }
                }
                if (window.serverOrders && Array.isArray(window.serverOrders)) {
                  const target = window.serverOrders.find(x => String(x.id) === String(orderId));
                  if (target) target.status = newStatus;
                }
                const localTarget = allOrders.find(x => String(x.id) === String(orderId));
                if (localTarget) localTarget.status = newStatus;
                refreshDashboardMetrics();
                const activeBtn = document.querySelector('#seller-chart-periods .seller-period-btn.active');
                drawChart(activeBtn ? activeBtn.dataset.period : '30d');

                if (typeof window.showToast === 'function') {
                  window.showToast(`Order #${orderId} marked as ${newStatus}`, 'success');
                }
              } else {
                alert(data.message || 'Could not update order status.');
                this.value = prevStatus;
                this.style.color = statusColors[prevStatus] || '#0f172a';
              }
            } catch (err) {
              console.error('Error updating status:', err);
              this.setAttribute('data-current', newStatus);
            }
          });
        });
      } else {
        recentOrdersBody.innerHTML = `
          <tr>
            <td colspan="4" class="seller-table-empty-cell">
              <div class="seller-empty-cell-title">No customer orders received yet</div>
              <div class="seller-empty-cell-sub">Customer orders will appear here once items are purchased.</div>
            </td>
          </tr>
        `;
      }
    }

    // Interactive Sales Chart Renderer
    function drawChart(period = '30d') {
      if (!chartContainer) return;

      const validChartOrders = allOrders.filter(o => o.status !== 'Cancelled');
      const hasRealOrders = validChartOrders.length > 0;
      let salesData = [];
      if (period === '7d') {
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        salesData = days.map(d => ({ label: d, val: 0 }));
        validChartOrders.forEach(o => {
          const parsedDate = new Date(o.createdAt || o.date || Date.now());
          const dayIdx = isNaN(parsedDate.getTime()) ? new Date().getDay() : parsedDate.getDay();
          const target = (dayIdx + 6) % 7;
          salesData[target].val += (Number(o.total) || 0);
        });
      } else if (period === '30d') {
        const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
        salesData = weeks.map(w => ({ label: w, val: 0 }));
        validChartOrders.forEach((o, i) => {
          const w = i % 4;
          salesData[w].val += (Number(o.total) || 0);
        });
      } else if (period === '90d') {
        const months = ['Month 1', 'Month 2', 'Month 3'];
        salesData = months.map(m => ({ label: m, val: 0 }));
        validChartOrders.forEach((o, i) => {
          const m = i % 3;
          salesData[m].val += (Number(o.total) || 0);
        });
      } else {
        const qs = ['Q1', 'Q2', 'Q3', 'Q4'];
        salesData = qs.map(q => ({ label: q, val: 0 }));
        validChartOrders.forEach((o, i) => {
          const q = i % 4;
          salesData[q].val += (Number(o.total) || 0);
        });
      }

      const w = chartContainer.clientWidth || 600;
      const h = 240;
      // Update 3-Metric Summary Strip for clear visibility
      const totalPeriodVal = salesData.reduce((acc, curr) => acc + (curr.val || 0), 0);
      const ordersInPeriod = validChartOrders.length;
      const avgOrderVal = ordersInPeriod > 0 ? Math.round(totalPeriodVal / ordersInPeriod) : (totalPeriodVal > 0 ? Math.round(totalPeriodVal / salesData.length) : 0);

      const stripSales = document.getElementById('strip-period-sales');
      const stripAvg = document.getElementById('strip-period-avg');
      const stripOrders = document.getElementById('strip-period-orders');

      if (stripSales) stripSales.textContent = window.formatINR(totalPeriodVal);
      if (stripAvg) stripAvg.textContent = window.formatINR(avgOrderVal);
      if (stripOrders) stripOrders.textContent = `${ordersInPeriod} orders`;

      const pad = { top: 30, right: 30, bottom: 35, left: 60 };
      const cW = w - pad.left - pad.right;
      const cH = h - pad.top - pad.bottom;

      const maxVal = Math.max(...salesData.map(d => d.val), 5000) * 1.25;
      const pts = salesData.map((d, i) => ({
        x: pad.left + (i / (salesData.length - 1 || 1)) * cW,
        y: pad.top + cH - (d.val / maxVal) * cH,
        ...d
      }));

      const pathStr = pts.reduce((acc, p, i) => i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`, '');
      const areaStr = `${pathStr} L ${pts[pts.length - 1].x} ${pad.top + cH} L ${pts[0].x} ${pad.top + cH} Z`;

      const gridLines = [0.25, 0.5, 0.75, 1.0].map(fraction => {
        const yVal = pad.top + cH * (1 - fraction);
        const labelVal = Math.round(maxVal * fraction);
        return `
          <line x1="${pad.left}" y1="${yVal}" x2="${w - pad.right}" y2="${yVal}" stroke="#e2e8f0" stroke-dasharray="3,3" stroke-width="1"/>
          <text x="${pad.left - 8}" y="${yVal + 4}" font-size="10" font-family="'Plus Jakarta Sans', sans-serif" fill="#94a3b8" text-anchor="end">₹${(labelVal / 1000).toFixed(0)}k</text>
        `;
      }).join('');

      const dots = pts.map(p => `
        <g style="cursor:pointer;" class="chart-dot-group">
          <circle cx="${p.x}" cy="${p.y}" r="5" fill="#059669" stroke="#ffffff" stroke-width="2.5" />
          <text x="${p.x}" y="${h - 10}" font-size="11" font-family="'Plus Jakarta Sans', sans-serif" font-weight="600" fill="#64748b" text-anchor="middle">${p.label}</text>
          <text x="${p.x}" y="${p.y - 10}" font-size="10.5" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" fill="#0f172a" text-anchor="middle">${window.formatINR(p.val)}</text>
        </g>
      `).join('');

      const noticeHtml = !hasRealOrders
        ? `<div style="position:absolute; top:12px; right:14px; background:#ecfdf5; border:1px solid #a7f3d0; color:#059669; font-size:11px; font-weight:700; padding:4px 11px; border-radius:9999px; display:inline-flex; align-items:center; gap:5px; box-shadow:0 1px 3px rgba(0,0,0,0.05);"><span style="width:6px; height:6px; border-radius:50%; background:#10b981; display:inline-block;"></span> Projected Growth Curve</div>`
        : '';

      chartContainer.innerHTML = noticeHtml + `
        <svg width="100%" height="100%" viewBox="0 0 ${w} ${h}">
          <defs>
            <linearGradient id="sellerEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#10b981" stop-opacity="0.25"/>
              <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${areaStr}" fill="url(#sellerEmeraldGrad)"/>
          <path d="${pathStr}" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          ${dots}
        </svg>
      `;
    }

    drawChart('30d');
    window.addEventListener('resize', () => {
      const activeBtn = document.querySelector('#seller-chart-periods .seller-period-btn.active');
      drawChart(activeBtn ? activeBtn.dataset.period : '30d');
    });

    periodButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        periodButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        drawChart(btn.dataset.period);
      });
    });
  }

  // ------------------------------------------------------------------------
  // 2. SELLER INVENTORY CRUD TABLE & MODALS
  // ------------------------------------------------------------------------
  function initInventoryTable() {
    const tableBody = document.getElementById('seller-inventory-table-body');
    const tableContainer = document.getElementById('seller-inventory-table-container');
    const gridContainer = document.getElementById('seller-inventory-grid-container');
    const searchInput = document.getElementById('seller-inventory-search');
    const searchClearBtn = document.getElementById('search-clear-btn');
    const brandFilter = document.getElementById('seller-brand-filter');
    const categoryFilter = document.getElementById('seller-category-filter');
    const statusFilter = document.getElementById('seller-status-filter');
    const sortSelect = document.getElementById('seller-sort-select');
    const resetFiltersBtn = document.getElementById('reset-filters-btn');
    const masterSelectAll = document.getElementById('master-select-all');
    const batchBar = document.getElementById('seller-batch-bar');
    const selectedCountText = document.getElementById('selected-count-text');
    const counterPill = document.getElementById('catalog-counter-pill');

    // View Mode Toggle Buttons
    const viewTableBtn = document.getElementById('view-mode-table-btn');
    const viewGridBtn = document.getElementById('view-mode-grid-btn');
    let currentViewMode = localStorage.getItem('ls_seller_inv_view') || 'table';

    // Status Filter Tabs
    const statusTabs = document.querySelectorAll('#inv-status-tabs .inv-tab');

    // Quick Edit Modal Elements
    const editModal = document.getElementById('quick-edit-modal');
    const editForm = document.getElementById('quick-edit-form');
    const closeEditModalBtn = document.getElementById('close-quick-edit-modal');
    const cancelEditBtn = document.getElementById('cancel-quick-edit');
    const editShoeId = document.getElementById('edit-shoe-id');
    const editShoeName = document.getElementById('edit-shoe-name');
    const editShoePrice = document.getElementById('edit-shoe-price');
    const editShoeRetail = document.getElementById('edit-shoe-retail');
    const editShoeStock = document.getElementById('edit-shoe-stock');
    const editShoeColorway = document.getElementById('edit-shoe-colorway');
    const editShoeCategory = document.getElementById('edit-shoe-category');
    const editShoeCondition = document.getElementById('edit-shoe-condition');
    const editShoePublished = document.getElementById('edit-shoe-published');
    const modalPreviewImg = document.getElementById('modal-preview-img');
    const modalPreviewName = document.getElementById('modal-preview-name');
    const modalPreviewSku = document.getElementById('modal-preview-sku');
    const modalPreviewBrand = document.getElementById('modal-preview-brand');
    const editShoeStudioBtn = document.getElementById('edit-shoe-full-studio-btn');

    // Delete Confirmation Modal Elements
    const deleteModal = document.getElementById('delete-confirm-modal');
    const deleteShoeNameEl = document.getElementById('delete-shoe-name');
    const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
    const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
    let pendingDeleteId = null;

    if (!tableBody && !gridContainer) return;

    let selectedIds = new Set();

    // Helper: Authoritative Database Catalog Products
    function getAllProducts() {
      if (Array.isArray(window.serverShoes)) {
        return window.serverShoes;
      }
      return (window.Store && typeof window.Store.getProducts === 'function')
        ? window.Store.getProducts()
        : [];
    }

    // Helper: Update live KPI counters on the page
    function updateKpiCounts() {
      const all = getAllProducts();
      const totalEl = document.getElementById('kpi-total-shoes');
      const pubEl = document.getElementById('kpi-published-shoes');
      const draftEl = document.getElementById('kpi-drafts-shoes');
      const lowStockEl = document.getElementById('kpi-low-stock');
      const valEl = document.getElementById('kpi-total-val');
      const sideBadge = document.getElementById('sidebar-inventory-badge');

      const pubCount = all.filter(p => p.isPublished !== false).length;
      const draftCount = all.filter(p => p.isPublished === false).length;
      const lowCount = all.filter(p => {
        const s = Number(p.stock) || 0;
        return s <= 3;
      }).length;
      const totalVal = all.reduce((sum, p) => sum + ((Number(p.sellingPrice) || Number(p.price) || 0) * (Number(p.stock) || 0)), 0);

      if (totalEl) totalEl.textContent = all.length;
      if (sideBadge) sideBadge.textContent = all.length;
      if (pubEl) pubEl.textContent = pubCount;
      if (draftEl) draftEl.textContent = draftCount;
      if (lowStockEl) lowStockEl.textContent = lowCount;
      if (valEl) valEl.textContent = window.formatINR(totalVal);

      // Update Tab Counter Badges
      const tabAll = document.getElementById('tab-count-all');
      const tabPub = document.getElementById('tab-count-published');
      const tabDraft = document.getElementById('tab-count-draft');
      const tabLow = document.getElementById('tab-count-low-stock');

      if (tabAll) tabAll.textContent = all.length;
      if (tabPub) tabPub.textContent = pubCount;
      if (tabDraft) tabDraft.textContent = draftCount;
      if (tabLow) tabLow.textContent = lowCount;

      const topbarCount = document.getElementById('topbar-catalog-count');
      if (topbarCount) topbarCount.textContent = `${all.length} Catalog Silhouettes`;
      const tableHeaderCount = document.getElementById('catalog-table-header-count');
      if (tableHeaderCount) tableHeaderCount.textContent = `Catalog Listings (${all.length})`;
      const quotaUsedText = document.getElementById('quota-used-text');
      const quotaBar = document.getElementById('quota-progress-bar');
      if (quotaUsedText) {
        const limit = parseInt(quotaUsedText.dataset.limit || '10', 10) || 10;
        const used = Math.min(all.length, limit);
        quotaUsedText.textContent = `${used} / ${limit}`;
        if (quotaBar) quotaBar.style.width = `${Math.min(100, Math.round((all.length / limit) * 100))}%`;
      }
    }
    window.refreshSellerInventoryUI = function() {
      renderInventory();
    };

    function updateBatchBar() {
      if (!batchBar || !selectedCountText) return;
      if (selectedIds.size > 0) {
        batchBar.classList.add('show');
        selectedCountText.textContent = `${selectedIds.size} listing${selectedIds.size > 1 ? 's' : ''} selected`;
      } else {
        batchBar.classList.remove('show');
      }
    }

    // View Mode Switcher
    function setViewMode(mode) {
      currentViewMode = mode;
      localStorage.setItem('ls_seller_inv_view', mode);

      if (viewTableBtn && viewGridBtn) {
        viewTableBtn.classList.toggle('active', mode === 'table');
        viewGridBtn.classList.toggle('active', mode === 'grid');
      }

      if (tableContainer) {
        tableContainer.style.display = (mode === 'table') ? 'block' : 'none';
      }
      if (gridContainer) {
        gridContainer.style.display = (mode === 'grid') ? 'grid' : 'none';
      }

      renderInventory();
    }

    if (viewTableBtn) viewTableBtn.addEventListener('click', () => setViewMode('table'));
    if (viewGridBtn) viewGridBtn.addEventListener('click', () => setViewMode('grid'));

    // Status Tab Filter Listeners
    if (statusTabs && statusTabs.length) {
      statusTabs.forEach(tab => {
        tab.addEventListener('click', function () {
          statusTabs.forEach(t => t.classList.remove('active'));
          this.classList.add('active');
          const targetStatus = this.getAttribute('data-status') || 'all';
          if (statusFilter) statusFilter.value = targetStatus;
          renderInventory();
        });
      });
    }

    // Search Clear Button
    if (searchInput && searchClearBtn) {
      searchInput.addEventListener('input', () => {
        searchClearBtn.style.display = searchInput.value.trim() ? 'block' : 'none';
        renderInventory();
      });

      searchClearBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchClearBtn.style.display = 'none';
        searchInput.focus();
        renderInventory();
      });
    }

    // Main Inventory Renderer
    function renderInventory() {
      let products = getAllProducts();
      const totalCatalog = products.length;

      const query = (searchInput?.value || '').trim().toLowerCase();
      const brand = brandFilter?.value || 'all';
      const category = categoryFilter?.value || 'all';
      const status = statusFilter?.value || 'all';
      const sort = sortSelect?.value || 'newest';

      // Filters
      if (query) {
        products = products.filter(p =>
          (p.name && p.name.toLowerCase().includes(query)) ||
          (p.brand && p.brand.toLowerCase().includes(query)) ||
          (p.sku && p.sku.toLowerCase().includes(query)) ||
          (p.colorway && p.colorway.toLowerCase().includes(query)) ||
          (p.model && p.model.toLowerCase().includes(query))
        );
      }

      if (brand !== 'all') {
        products = products.filter(p => p.brand && p.brand.toLowerCase() === brand.toLowerCase());
      }

      if (category !== 'all') {
        products = products.filter(p => p.category && p.category.toLowerCase() === category.toLowerCase());
      }

      if (status === 'published') {
        products = products.filter(p => p.isPublished !== false);
      } else if (status === 'draft') {
        products = products.filter(p => p.isPublished === false);
      } else if (status === 'low-stock') {
        products = products.filter(p => {
          const s = Number(p.stock) || 0;
          return s <= 3;
        });
      } else if (status === 'out-of-stock') {
        products = products.filter(p => (Number(p.stock) || 0) <= 0);
      }

      // Sorting
      if (sort === 'price-desc') {
        products.sort((a, b) => (Number(b.sellingPrice) || Number(b.price) || 0) - (Number(a.sellingPrice) || Number(a.price) || 0));
      } else if (sort === 'price-asc') {
        products.sort((a, b) => (Number(a.sellingPrice) || Number(a.price) || 0) - (Number(b.sellingPrice) || Number(b.price) || 0));
      } else if (sort === 'stock-asc') {
        products.sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0));
      } else if (sort === 'stock-desc') {
        products.sort((a, b) => (Number(b.stock) || 0) - (Number(a.stock) || 0));
      } else if (sort === 'name-asc') {
        products.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      }

      // Update counter pill
      if (counterPill) {
        counterPill.textContent = `Showing ${products.length} of ${totalCatalog} listings`;
      }

      updateKpiCounts();

      // Empty State
      if (products.length === 0) {
        const emptyHtml = `
          <div style="padding: 48px 24px; text-align: center; grid-column: 1 / -1; width: 100%;">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.8" style="margin: 0 auto 14px auto; display:block;">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>
            </svg>
            <div style="font-size:16px; font-weight:800; color:var(--inv-text-dark); margin-bottom:4px;">No footwear listings found</div>
            <div style="font-size:13.5px; color:var(--inv-text-muted); max-width:400px; margin:0 auto 16px auto;">
              Try modifying your search keywords, clearing brand filters, or adding a new sneaker to your catalog.
            </div>
            <a href="/en/add-shoe/" class="btn-action-primary" style="display:inline-flex;">+ List New Footwear</a>
          </div>
        `;

        if (tableBody) {
          tableBody.innerHTML = `<tr><td colspan="8" class="seller-table-empty-cell">${emptyHtml}</td></tr>`;
        }
        if (gridContainer) {
          gridContainer.innerHTML = emptyHtml;
        }
        return;
      }

      // 1. Render Table View
      if (tableBody) {
        tableBody.innerHTML = products.map(p => {
          const strId = String(p.id);
          const isSelected = selectedIds.has(strId);
          const isPub = p.isPublished !== false;
          const stockNum = p.stock !== undefined ? Number(p.stock) : 4;
          const isLow = stockNum > 0 && stockNum <= 3;
          const isOut = stockNum <= 0;
          const imgSrc = (p.images && p.images[0]) || p.image || 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=120&q=80';
          const priceNum = Number(p.sellingPrice) || Number(p.price) || 0;
          const retailNum = Number(p.retailPrice) || 0;
          const sizesText = p.availableSizes && p.availableSizes.length ? p.availableSizes.map(s => String(s).startsWith('UK') ? s : `UK ${s}`).join(', ') : (p.sizes || 'UK 8, UK 9, UK 10');
          const dbId = strId.startsWith('db-') ? strId.replace('db-', '') : (p.dbId || '');

          return `
            <tr data-id="${strId}" class="${isSelected ? 'selected' : ''}">
              <td style="text-align:center;">
                <input type="checkbox" class="row-checkbox" data-id="${strId}" ${isSelected ? 'checked' : ''} style="cursor:pointer;" />
              </td>
              <td>
                <div style="display:flex; align-items:center; gap:12px;">
                  <div class="shoe-thumb-wrap" onclick="openLightbox('${imgSrc}', '${escapeHtml(p.name)}')" title="Click to enlarge photo">
                    <img src="${imgSrc}" alt="${escapeHtml(p.name)}" class="shoe-thumb-img" onerror="this.src='https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=120&q=80'" />
                  </div>
                  <div>
                    <div style="font-weight:700; font-size:13.5px; color:var(--inv-text-dark); margin-bottom:2px;">
                      <a href="/en/product/${strId}/" target="_blank" style="color:inherit; text-decoration:none;" title="View product page">${escapeHtml(p.name)}</a>
                    </div>
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                      <span class="sku-badge">${escapeHtml(p.sku || 'LS-SNK')}</span>
                      ${p.colorway ? `<span style="font-size:11.5px; color:var(--inv-text-muted);">${escapeHtml(p.colorway)}</span>` : ''}
                      <span class="cond-pill ${p.condition === 'New' ? 'new' : 'used'}">${escapeHtml(p.condition || 'New')}</span>
                    </div>
                  </div>
                </div>
              </td>
              <td>
                <div style="font-weight:700; color:var(--inv-text-dark);">${escapeHtml(p.brand || 'Tready Shoes')}</div>
                <div style="font-size:11.5px; color:var(--inv-text-muted);">${escapeHtml(p.category || 'Sneakers')}</div>
              </td>
              <td>
                <div class="size-chip-wrap">
                  <span class="size-chip">${escapeHtml(sizesText)}</span>
                </div>
              </td>
              <td>
                <div style="font-weight:800; font-size:14px; color:${retailNum && retailNum > priceNum ? '#d97706' : 'var(--inv-text-dark)'};">${window.formatINR(priceNum)}</div>
                ${retailNum && retailNum > priceNum ? `
                  <div style="font-size:11px; color:var(--inv-text-muted); text-decoration:line-through;">MSRP ${window.formatINR(retailNum)}</div>
                  <span style="font-size:10px; font-weight:800; color:#059669; background:#ecfdf5; padding:2px 6px; border-radius:4px; display:inline-block; margin-top:2px;">${Math.round(((retailNum - priceNum) / retailNum) * 100)}% OFF</span>
                ` : ''}
              </td>
              <td>
                <div class="stock-inline-box">
                  <button type="button" class="stock-step-btn stock-minus-btn" data-id="${strId}" aria-label="Decrease stock">−</button>
                  <input type="number" class="stock-inline-input" value="${stockNum}" min="0" max="999" data-id="${strId}" />
                  <button type="button" class="stock-step-btn stock-plus-btn" data-id="${strId}" aria-label="Increase stock">+</button>
                </div>
                <span class="${isOut ? 'out-stock-warning-badge' : 'low-stock-warning-badge'}" id="low-badge-${strId}" style="display:${(isOut || isLow) ? 'inline-block' : 'none'};">${isOut ? 'Out' : 'Low'}</span>
              </td>
              <td>
                <label class="seller-toggle" title="Toggle marketplace publishing">
                  <input type="checkbox" class="toggle-publish-input" data-id="${strId}" ${isPub ? 'checked' : ''} />
                  <span class="seller-toggle-slider"></span>
                </label>
                <span class="status-text-badge ${isPub ? 'live' : 'draft'}" id="status-badge-${strId}">
                  ${isPub ? 'Live' : 'Draft'}
                </span>
              </td>
              <td style="text-align:right; white-space:nowrap;">
                <div class="row-actions-group">
                  <button type="button" class="row-action-btn edit-shoe-btn" data-id="${strId}" title="Quick Edit Details">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                    <span>Edit</span>
                  </button>
                  ${dbId ? `
                  <a href="/en/edit-shoe/${dbId}/" class="row-action-btn studio-btn" title="Full 5-Step Studio Builder">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="4" y1="21" x2="4" y2="14"></line>
                      <line x1="4" y1="10" x2="4" y2="3"></line>
                      <line x1="12" y1="21" x2="12" y2="12"></line>
                      <line x1="12" y1="8" x2="12" y2="3"></line>
                      <line x1="20" y1="21" x2="20" y2="16"></line>
                      <line x1="20" y1="12" x2="20" y2="3"></line>
                      <line x1="1" y1="14" x2="7" y2="14"></line>
                      <line x1="9" y1="8" x2="15" y2="8"></line>
                      <line x1="17" y1="16" x2="23" y2="16"></line>
                    </svg>
                    <span>Studio</span>
                  </a>
                  ` : ''}
                  <button type="button" class="row-action-btn discount-btn" data-id="${strId}" data-name="${escapeHtml(p.name || 'Sneaker')}" data-price="${priceNum}" data-retail="${retailNum || priceNum}" data-img="${imgSrc}" title="Apply Flash Sale or Discount" style="color:#d97706; border-color:#fde68a; background:#fffbeb;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="19" y1="5" x2="5" y2="19"></line><circle cx="6.5" cy="6.5" r="2.5"></circle><circle cx="17.5" cy="17.5" r="2.5"></circle></svg>
                    <span>Sale %</span>
                  </button>
                  <a href="/en/product/${strId}/" class="row-action-btn view-btn icon-only" target="_blank" title="View Public Listing">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                  </a>
                  <button type="button" class="row-action-btn danger delete-product-btn icon-only" data-id="${strId}" title="Delete Listing">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path>
                      <line x1="10" y1="11" x2="10" y2="17"></line>
                      <line x1="14" y1="11" x2="14" y2="17"></line>
                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }

      // 2. Render Grid View
      if (gridContainer) {
        gridContainer.innerHTML = products.map(p => {
          const strId = String(p.id);
          const isSelected = selectedIds.has(strId);
          const isPub = p.isPublished !== false;
          const stockNum = p.stock !== undefined ? Number(p.stock) : 4;
          const isLow = stockNum > 0 && stockNum <= 3;
          const isOut = stockNum <= 0;
          const imgSrc = (p.images && p.images[0]) || p.image || 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=600&q=80';
          const priceNum = Number(p.sellingPrice) || Number(p.price) || 0;
          const retailNum = Number(p.retailPrice) || 0;
          const dbId = strId.startsWith('db-') ? strId.replace('db-', '') : (p.dbId || '');

          return `
            <div class="inv-grid-card ${isSelected ? 'selected' : ''}" data-id="${strId}">
              <div class="inv-grid-media">
                <img src="${imgSrc}" alt="${escapeHtml(p.name)}" class="inv-grid-img" onclick="openLightbox('${imgSrc}', '${escapeHtml(p.name)}')" title="Click to view full photo" onerror="this.src='https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=600&q=80'" />
                <div class="inv-grid-check-overlay">
                  <input type="checkbox" class="row-checkbox" data-id="${strId}" ${isSelected ? 'checked' : ''} style="cursor:pointer; width:18px; height:18px;" />
                </div>
                <div class="inv-grid-badges-overlay">
                  <span class="status-text-badge ${isPub ? 'live' : 'draft'}" style="background:rgba(255,255,255,0.95); padding:3px 8px; border-radius:4px; font-size:10.5px; box-shadow:0 1px 3px rgba(0,0,0,0.1);">
                    ${isPub ? '● Live' : '○ Draft'}
                  </span>
                  <span class="cond-pill ${p.condition === 'New' ? 'new' : 'used'}" style="background:rgba(255,255,255,0.95);">
                    ${escapeHtml(p.condition || 'New')}
                  </span>
                </div>
              </div>
              <div class="inv-grid-body">
                <div class="inv-grid-brand">${escapeHtml(p.brand || 'Tready Shoes')} · ${escapeHtml(p.category || 'Sneakers')}</div>
                <h4 class="inv-grid-title">
                  <a href="/en/product/${strId}/" target="_blank">${escapeHtml(p.name)}</a>
                </h4>
                <div class="inv-grid-meta-row">
                  <span class="sku-badge">${escapeHtml(p.sku || 'LS-SNK')}</span>
                  <div class="stock-inline-box">
                    <button type="button" class="stock-step-btn stock-minus-btn" data-id="${strId}">−</button>
                    <input type="number" class="stock-inline-input" value="${stockNum}" min="0" max="999" data-id="${strId}" />
                    <button type="button" class="stock-step-btn stock-plus-btn" data-id="${strId}">+</button>
                  </div>
                </div>
                <div class="inv-grid-price-row">
                  <div>
                    <span class="inv-grid-price">${window.formatINR(priceNum)}</span>
                    ${retailNum && retailNum > priceNum ? `<span style="font-size:11px; color:var(--inv-text-muted); text-decoration:line-through; margin-left:6px;">${window.formatINR(retailNum)}</span>` : ''}
                  </div>
                  <div>
                    ${isOut ? `<span class="out-stock-warning-badge">Out of Stock</span>` : ''}
                    ${isLow ? `<span class="low-stock-warning-badge">${stockNum} left</span>` : ''}
                  </div>
                </div>
                <div class="inv-grid-actions">
                  <button type="button" class="row-action-btn edit-shoe-btn" data-id="${strId}" style="flex:1; justify-content:center;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                    <span>Edit</span>
                  </button>
                  ${dbId ? `
                  <a href="/en/edit-shoe/${dbId}/" class="row-action-btn studio-btn" style="flex:1; justify-content:center;" title="Full 5-Step Studio Builder">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="4" y1="21" x2="4" y2="14"></line>
                      <line x1="4" y1="10" x2="4" y2="3"></line>
                      <line x1="12" y1="21" x2="12" y2="12"></line>
                      <line x1="12" y1="8" x2="12" y2="3"></line>
                      <line x1="20" y1="21" x2="20" y2="16"></line>
                      <line x1="20" y1="12" x2="20" y2="3"></line>
                      <line x1="1" y1="14" x2="7" y2="14"></line>
                      <line x1="9" y1="8" x2="15" y2="8"></line>
                      <line x1="17" y1="16" x2="23" y2="16"></line>
                    </svg>
                    <span>Studio</span>
                  </a>` : ''}
                  <button type="button" class="row-action-btn discount-btn icon-only" data-id="${strId}" data-name="${escapeHtml(p.name || 'Sneaker')}" data-price="${priceNum}" data-retail="${retailNum || priceNum}" data-img="${imgSrc}" title="Apply Flash Sale or Discount" style="width:32px; height:32px; padding:0; color:#d97706; border-color:#fde68a; background:#fffbeb;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="19" y1="5" x2="5" y2="19"></line><circle cx="6.5" cy="6.5" r="2.5"></circle><circle cx="17.5" cy="17.5" r="2.5"></circle></svg>
                  </button>
                  <a href="/en/product/${strId}/" class="row-action-btn view-btn icon-only" target="_blank" title="View Public Listing" style="width:32px; height:32px; padding:0;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                  </a>
                  <button type="button" class="row-action-btn danger delete-product-btn icon-only" data-id="${strId}" title="Delete Listing" style="width:32px; height:32px; padding:0;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path>
                      <line x1="10" y1="11" x2="10" y2="17"></line>
                      <line x1="14" y1="11" x2="14" y2="17"></line>
                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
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

    // Set Initial View Mode
    setViewMode(currentViewMode);

    // Filters and Search Input Listeners
    if (brandFilter) brandFilter.addEventListener('change', renderInventory);
    if (categoryFilter) categoryFilter.addEventListener('change', renderInventory);
    if (statusFilter) statusFilter.addEventListener('change', renderInventory);
    if (sortSelect) sortSelect.addEventListener('change', renderInventory);

    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener('click', () => {
        if (searchInput) {
          searchInput.value = '';
          if (searchClearBtn) searchClearBtn.style.display = 'none';
        }
        if (brandFilter) brandFilter.value = 'all';
        if (categoryFilter) categoryFilter.value = 'all';
        if (statusFilter) statusFilter.value = 'all';
        if (sortSelect) sortSelect.value = 'newest';

        if (statusTabs) {
          statusTabs.forEach(t => t.classList.toggle('active', t.getAttribute('data-status') === 'all'));
        }

        selectedIds.clear();
        if (masterSelectAll) masterSelectAll.checked = false;
        renderInventory();
        updateBatchBar();
        notify('Filters reset to default view.');
      });
    }

    // Master Select All
    if (masterSelectAll) {
      masterSelectAll.addEventListener('change', (e) => {
        const checkboxes = document.querySelectorAll('.row-checkbox');
        checkboxes.forEach(cb => {
          cb.checked = e.target.checked;
          const id = cb.dataset.id;
          if (e.target.checked) selectedIds.add(id);
          else selectedIds.delete(id);
        });
        updateBatchBar();
        renderInventory();
      });
    }

    // Shared Event Handler for Container (Delegated on document or parent)
    document.addEventListener('change', (e) => {
      // Checkbox click
      if (e.target.classList.contains('row-checkbox')) {
        const id = e.target.dataset.id;
        if (e.target.checked) selectedIds.add(id);
        else selectedIds.delete(id);
        updateBatchBar();
        const row = document.querySelector(`tr[data-id="${id}"]`);
        const card = document.querySelector(`.inv-grid-card[data-id="${id}"]`);
        if (row) row.classList.toggle('selected', e.target.checked);
        if (card) card.classList.toggle('selected', e.target.checked);
      }

      // Direct Input Stock Change
      if (e.target.classList.contains('stock-inline-input')) {
        const id = e.target.dataset.id;
        const newStock = Math.max(0, parseInt(e.target.value, 10) || 0);
        e.target.value = newStock;
        handleStockUpdate(id, newStock);
      }

      // Toggle Publish Switch
      if (e.target.classList.contains('toggle-publish-input')) {
        const id = e.target.dataset.id;
        const isPublished = e.target.checked;
        handlePublishToggle(id, isPublished);
      }
    });

    // Handle Stock Update via AJAX & Client Store
    function handleStockUpdate(id, newStock) {
      window.Store.updateProduct(id, { stock: newStock });
      if (window.serverShoes) {
        const match = window.serverShoes.find(s => String(s.id) === String(id) || String(s.dbId) === String(id).replace('db-', ''));
        if (match) match.stock = newStock;
      }

      const lowBadge = document.getElementById(`low-badge-${id}`);
      if (lowBadge) {
        if (newStock <= 0) {
          lowBadge.textContent = 'Out';
          lowBadge.className = 'out-stock-warning-badge';
          lowBadge.style.display = 'inline-block';
        } else if (newStock <= 3) {
          lowBadge.textContent = 'Low';
          lowBadge.className = 'low-stock-warning-badge';
          lowBadge.style.display = 'inline-block';
        } else {
          lowBadge.style.display = 'none';
        }
      }

      const dbId = String(id).replace('db-', '');
      if (dbId && !isNaN(dbId)) {
        const csrf = window.csrfToken || '';
        const fd = new FormData();
        fd.append('stock', newStock);
        fetch(`/en/seller-products/update-stock/${dbId}/`, {
          method: 'POST',
          body: fd,
          headers: {
            'X-CSRFToken': csrf,
            'X-Requested-With': 'XMLHttpRequest'
          }
        }).catch(err => console.error('Stock sync error:', err));
      }

      notify(`Updated stock to ${newStock} pairs`);
      updateKpiCounts();
    }

    // Handle Publish/Unpublish Toggle via AJAX & Client Store
    function handlePublishToggle(id, isPublished) {
      window.Store.updateProduct(id, { isPublished });
      if (window.serverShoes) {
        const match = window.serverShoes.find(s => String(s.id) === String(id) || String(s.dbId) === String(id).replace('db-', ''));
        if (match) match.isPublished = isPublished;
      }

      const statusBadge = document.getElementById(`status-badge-${id}`);
      if (statusBadge) {
        statusBadge.textContent = isPublished ? 'Live' : 'Draft';
        statusBadge.className = `status-text-badge ${isPublished ? 'live' : 'draft'}`;
      }

      const dbId = String(id).replace('db-', '');
      if (dbId && !isNaN(dbId)) {
        const csrf = window.csrfToken || '';
        fetch(`/en/seller-products/toggle/${dbId}/`, {
          method: 'POST',
          headers: {
            'X-CSRFToken': csrf,
            'X-Requested-With': 'XMLHttpRequest'
          }
        }).catch(err => console.error('Toggle sync error:', err));
      }

      notify(`Listing is now ${isPublished ? 'Live on Marketplace' : 'Moved to Drafts'}`);
      updateKpiCounts();
    }

    // Shared Click Events (Stock buttons, Quick Edit, Delete)
    document.addEventListener('click', (e) => {
      // Stock Minus Button Click
      const minusBtn = e.target.closest('.stock-minus-btn');
      if (minusBtn) {
        const id = minusBtn.dataset.id;
        const box = minusBtn.parentElement;
        const input = box ? box.querySelector('.stock-inline-input') : null;
        if (input) {
          const current = Math.max(0, (parseInt(input.value, 10) || 0) - 1);
          input.value = current;
          handleStockUpdate(id, current);
        }
        return;
      }

      // Stock Plus Button Click
      const plusBtn = e.target.closest('.stock-plus-btn');
      if (plusBtn) {
        const id = plusBtn.dataset.id;
        const box = plusBtn.parentElement;
        const input = box ? box.querySelector('.stock-inline-input') : null;
        if (input) {
          const current = (parseInt(input.value, 10) || 0) + 1;
          input.value = current;
          handleStockUpdate(id, current);
        }
        return;
      }

      // Quick Edit Click
      const editBtn = e.target.closest('.edit-shoe-btn');
      if (editBtn) {
        const id = editBtn.dataset.id;
        const products = getAllProducts();
        const p = products.find(item => String(item.id) === String(id) || String(item.dbId) === String(id).replace('db-', ''));
        if (p && editModal) {
          editShoeId.value = p.id;
          editShoeName.value = p.name;
          editShoePrice.value = p.sellingPrice || p.price || 0;
          if (editShoeRetail) editShoeRetail.value = p.retailPrice || '';
          editShoeStock.value = p.stock !== undefined ? p.stock : 4;
          if (editShoeColorway) editShoeColorway.value = p.colorway || '';
          if (editShoeCategory && p.category) editShoeCategory.value = p.category;
          if (editShoeCondition && p.condition) editShoeCondition.value = p.condition;
          if (editShoePublished) editShoePublished.value = p.isPublished !== false ? 'true' : 'false';

          // Sneaker Preview Header
          const imgSrc = (p.images && p.images[0]) || p.image || '';
          if (modalPreviewImg) modalPreviewImg.src = imgSrc;
          if (modalPreviewName) modalPreviewName.textContent = p.name;
          if (modalPreviewSku) modalPreviewSku.textContent = p.sku || 'LS-SNK';
          if (modalPreviewBrand) modalPreviewBrand.textContent = p.brand || 'Tready Shoes';

          if (editShoeStudioBtn) {
            const dbId = String(id).replace('db-', '');
            if (dbId && !isNaN(dbId)) {
              editShoeStudioBtn.href = `/en/edit-shoe/${dbId}/`;
              editShoeStudioBtn.style.display = 'inline-block';
            } else {
              editShoeStudioBtn.style.display = 'none';
            }
          }

          editModal.classList.add('open');
        }
        return;
      }

      // Delete Click (Opens confirmation modal)
      const delBtn = e.target.closest('.delete-product-btn');
      if (delBtn) {
        const id = delBtn.dataset.id;
        const products = getAllProducts();
        const p = products.find(item => String(item.id) === String(id) || String(item.dbId) === String(id).replace('db-', ''));
        const name = p ? p.name : 'this shoe';

        pendingDeleteId = id;
        if (deleteShoeNameEl) deleteShoeNameEl.textContent = `"${name}"`;
        if (deleteModal) {
          deleteModal.classList.add('open');
        } else {
          if (confirm(`Permanently delete "${name}" from your catalog?`)) {
            executeDelete(id, name);
          }
        }
        return;
      }
    });

    // Delete Confirmation Modal Actions
    function executeDelete(id, name) {
      window.Store.deleteProduct(id);
      selectedIds.delete(id);

      if (window.serverShoes) {
        window.serverShoes = window.serverShoes.filter(s => String(s.id) !== String(id) && String(s.dbId) !== String(id).replace('db-', ''));
      }

      const dbId = String(id).replace('db-', '');
      if (dbId && !isNaN(dbId)) {
        const csrf = window.csrfToken || '';
        fetch(`/en/seller-products/delete/${dbId}/`, {
          method: 'POST',
          headers: {
            'X-CSRFToken': csrf,
            'X-Requested-With': 'XMLHttpRequest'
          }
        }).catch(err => console.error('Delete error:', err));
      }

      notify(`Deleted "${name}" from inventory`, 'info');
      renderInventory();
      updateBatchBar();
    }

    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', () => {
        if (!pendingDeleteId) return;
        const products = getAllProducts();
        const p = products.find(item => String(item.id) === String(pendingDeleteId) || String(item.dbId) === String(pendingDeleteId).replace('db-', ''));
        const name = p ? p.name : 'this shoe';
        executeDelete(pendingDeleteId, name);
        if (deleteModal) deleteModal.classList.remove('open');
        pendingDeleteId = null;
      });
    }

    if (cancelDeleteBtn && deleteModal) {
      cancelDeleteBtn.addEventListener('click', () => {
        deleteModal.classList.remove('open');
        pendingDeleteId = null;
      });
    }

    // Quick Edit Modal Close
    if (closeEditModalBtn) closeEditModalBtn.addEventListener('click', () => editModal.classList.remove('open'));
    if (cancelEditBtn) cancelEditBtn.addEventListener('click', () => editModal.classList.remove('open'));

    // Quick Edit Modal Form Submit
    if (editForm) {
      editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = editShoeId.value;
        const name = editShoeName.value.trim();
        const sellingPrice = Number(editShoePrice.value);
        const retailPrice = editShoeRetail ? Number(editShoeRetail.value) || null : null;
        const stock = Number(editShoeStock.value);
        const colorway = editShoeColorway ? editShoeColorway.value.trim() : '';
        const category = editShoeCategory ? editShoeCategory.value : 'Sneakers';
        const condition = editShoeCondition ? editShoeCondition.value : 'New';
        const isPublished = editShoePublished.value === 'true';

        // Update Client Store
        window.Store.updateProduct(id, {
          name,
          sellingPrice,
          price: sellingPrice,
          retailPrice,
          stock,
          colorway,
          category,
          condition,
          isPublished
        });

        // Update serverShoes in memory
        if (window.serverShoes) {
          const match = window.serverShoes.find(s => String(s.id) === String(id) || String(s.dbId) === String(id).replace('db-', ''));
          if (match) {
            match.name = name;
            match.sellingPrice = sellingPrice;
            match.price = sellingPrice;
            match.retailPrice = retailPrice;
            match.stock = stock;
            match.colorway = colorway;
            match.category = category;
            match.condition = condition;
            match.isPublished = isPublished;
          }
        }

        // Send POST to Django backend
        const dbId = String(id).replace('db-', '');
        if (dbId && !isNaN(dbId)) {
          const csrf = window.csrfToken || '';
          const fd = new FormData();
          fd.append('name', name);
          fd.append('price', sellingPrice);
          if (retailPrice) fd.append('retail_price', retailPrice);
          fd.append('stock', stock);
          fd.append('colorway', colorway);
          fd.append('category', category);
          fd.append('condition', condition);
          fd.append('is_published', isPublished ? 'true' : 'false');

          fetch(`/en/seller-products/update/${dbId}/`, {
            method: 'POST',
            body: fd,
            headers: {
              'X-CSRFToken': csrf,
              'X-Requested-With': 'XMLHttpRequest'
            }
          }).catch(err => console.error('Error updating shoe:', err));
        }

        editModal.classList.remove('open');
        notify(`Updated "${name}" successfully!`);
        renderInventory();
      });
    }

    // Backend-Connected Batch Actions
    async function executeBatchAction(action) {
      if (selectedIds.size === 0) return;
      const ids = Array.from(selectedIds);
      const dbIds = ids.map(id => String(id).replace('db-', ''));

      // Update client store immediately for snappy feedback
      if (action === 'publish') {
        ids.forEach(id => window.Store.updateProduct(id, { isPublished: true }));
      } else if (action === 'unpublish') {
        ids.forEach(id => window.Store.updateProduct(id, { isPublished: false }));
      } else if (action === 'delete') {
        ids.forEach(id => window.Store.deleteProduct(id));
      }

      // Update window.serverShoes in memory
      if (window.serverShoes) {
        if (action === 'delete') {
          window.serverShoes = window.serverShoes.filter(s => !ids.includes(String(s.id)) && !dbIds.includes(String(s.dbId)));
        } else if (action === 'publish' || action === 'unpublish') {
          window.serverShoes.forEach(s => {
            if (ids.includes(String(s.id)) || dbIds.includes(String(s.dbId))) {
              s.isPublished = (action === 'publish');
            }
          });
        }
      }

      // Post to Django Backend
      try {
        const res = await fetch('/en/seller-products/batch/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': window.csrfToken || '',
            'X-Requested-With': 'XMLHttpRequest'
          },
          body: JSON.stringify({ action, ids: dbIds })
        });
        const data = await res.json();
        if (data.status === 'success') {
          notify(data.message, 'success');
        } else {
          notify(data.message || 'Batch action failed', 'danger');
        }
      } catch (err) {
        console.error('Batch action error:', err);
      }

      selectedIds.clear();
      if (masterSelectAll) masterSelectAll.checked = false;
      renderInventory();
      updateBatchBar();
    }

    // Batch Action Buttons
    const batchPublishBtn = document.getElementById('batch-publish-btn');
    const batchUnpublishBtn = document.getElementById('batch-unpublish-btn');
    const batchDeleteBtn = document.getElementById('batch-delete-btn');
    const batchCancelBtn = document.getElementById('batch-cancel-btn');

    if (batchPublishBtn) {
      batchPublishBtn.addEventListener('click', () => executeBatchAction('publish'));
    }

    if (batchUnpublishBtn) {
      batchUnpublishBtn.addEventListener('click', () => executeBatchAction('unpublish'));
    }

    if (batchDeleteBtn) {
      batchDeleteBtn.addEventListener('click', () => {
        if (confirm(`Permanently delete ${selectedIds.size} selected footwear listings from the database?`)) {
          executeBatchAction('delete');
        }
      });
    }

    if (batchCancelBtn) {
      batchCancelBtn.addEventListener('click', () => {
        selectedIds.clear();
        if (masterSelectAll) masterSelectAll.checked = false;
        renderInventory();
        updateBatchBar();
      });
    }
  }
  function initAddShoeForm() {
    const form = document.getElementById('add-shoe-form');
    if (!form) return;

    // Form inputs for live preview
    const nameInput = document.getElementById('shoe-name-input');
    const brandInput = document.getElementById('shoe-brand-select');
    const modelInput = document.getElementById('shoe-model-input');
    const colorwayInput = document.getElementById('shoe-colorway-input');
    const categoryInput = document.getElementById('shoe-category-select');
    const audienceInput = document.getElementById('shoe-audience-select');
    const conditionInput = document.getElementById('shoe-condition-select');
    const priceInput = document.getElementById('shoe-price-input');
    const retailInput = document.getElementById('shoe-retail-input');
    const stockInput = document.getElementById('shoe-stock-input');
    const skuInput = document.getElementById('shoe-sku-input');
    const descInput = document.getElementById('shoe-desc-input');
    const imgUrlInput = document.getElementById('shoe-image-url-input');
    const fileInput = document.getElementById('shoe-image-file-input');
    const dropzone = document.getElementById('shoe-file-dropzone');
    const fileInfo = document.getElementById('file-upload-info');
    const fileNameDisplay = document.getElementById('file-upload-name');
    const clearFileBtn = document.getElementById('clear-uploaded-file-btn');
    const presetButtons = document.querySelectorAll('.preset-img-btn');
    const sizeChips = document.querySelectorAll('#seller-size-selector .seller-size-chip');
    const selectedSizesHidden = document.getElementById('selected-sizes-input');

    // Quick Size Actions
    const selectPopularBtn = document.getElementById('size-select-popular');
    const selectAllBtn = document.getElementById('size-select-all');
    const clearAllBtn = document.getElementById('size-clear-all');

    // SKU & Stock Steppers
    const generateSkuBtn = document.getElementById('generate-sku-btn');
    const stockDecBtn = document.getElementById('stock-dec-btn');
    const stockIncBtn = document.getElementById('stock-inc-btn');

    // Calculator Elements
    const calcSellPrice = document.getElementById('calc-sell-price');
    const calcNetPayout = document.getElementById('calc-net-payout');

    // Preview Elements
    const prevImg = document.getElementById('preview-card-image');
    const prevBrand = document.getElementById('preview-card-brand');
    const prevTitle = document.getElementById('preview-card-title');
    const prevColor = document.getElementById('preview-card-colorway');
    const prevPrice = document.getElementById('preview-card-price');
    const prevRetail = document.getElementById('preview-card-retail');
    const prevSaving = document.getElementById('preview-card-saving');
    const prevSizes = document.getElementById('preview-card-sizes');
    const prevCondBadge = document.getElementById('preview-condition-badge');

    // State for local file preview
    let localFilePreviewUrl = null;

    function syncLivePreview() {
      // Brand
      if (prevBrand) {
        const bVal = brandInput ? brandInput.value : '';
        prevBrand.textContent = (bVal || 'AIR JORDAN').toUpperCase();
      }

      // Title
      if (prevTitle) {
        prevTitle.textContent = (nameInput && nameInput.value.trim()) || 'Air Jordan 1 Retro High OG';
      }

      // Colorway
      if (prevColor) {
        prevColor.textContent = (colorwayInput && colorwayInput.value.trim()) || 'Chicago Lost & Found';
      }

      // Price & Currency
      const rawPrice = priceInput ? priceInput.value : '';
      const pr = rawPrice !== '' && !isNaN(rawPrice) ? Number(rawPrice) : 28999;
      if (prevPrice) prevPrice.textContent = window.formatINR(pr);

      // Strike-through Retail MSRP & Savings Tag
      const rawRet = retailInput ? retailInput.value : '';
      const ret = rawRet !== '' && !isNaN(rawRet) ? Number(rawRet) : 0;
      if (prevRetail) {
        if (ret > pr && pr > 0) {
          prevRetail.textContent = window.formatINR(ret);
          prevRetail.style.display = 'inline';
          if (prevSaving) {
            prevSaving.textContent = `Save ${window.formatINR(ret - pr)}`;
            prevSaving.style.display = 'inline-block';
          }
        } else {
          prevRetail.style.display = 'none';
          if (prevSaving) prevSaving.style.display = 'none';
        }
      }

      // 0% Commission Net Payout Breakdown
      if (calcSellPrice) calcSellPrice.textContent = window.formatINR(pr);
      if (calcNetPayout) calcNetPayout.textContent = window.formatINR(pr);

      // Condition Badge
      if (prevCondBadge && conditionInput) {
        const condVal = conditionInput.value;
        if (condVal === 'New') prevCondBadge.textContent = 'Deadstock (10/10)';
        else if (condVal === 'Like New') prevCondBadge.textContent = 'Like New (9.5/10)';
        else if (condVal === 'Excellent') prevCondBadge.textContent = 'Excellent (9/10)';
        else if (condVal === 'Good') prevCondBadge.textContent = 'Good (8/10)';
        else prevCondBadge.textContent = condVal || 'Deadstock';
      }

      // Image Sync
      if (prevImg) {
        if (localFilePreviewUrl) {
          prevImg.src = localFilePreviewUrl;
        } else if (imgUrlInput && imgUrlInput.value.trim()) {
          prevImg.src = imgUrlInput.value.trim();
        } else {
          prevImg.src = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80';
        }
      }

      // Sizes Sync
      const activeChips = Array.from(document.querySelectorAll('#seller-size-selector .seller-size-chip.selected'));
      const activeSizes = activeChips.map(c => (c.dataset.size || c.textContent).trim());

      if (prevSizes) {
        if (activeSizes.length === 0) {
          prevSizes.textContent = 'No size selected';
        } else if (activeSizes.length <= 3) {
          prevSizes.textContent = activeSizes.join(', ');
        } else {
          prevSizes.textContent = activeSizes.slice(0, 3).join(', ') + ` (+${activeSizes.length - 3})`;
        }
      }

      if (selectedSizesHidden) {
        selectedSizesHidden.value = activeSizes.join(', ');
      }
    }

    // Initialize size selection state from hidden input
    if (selectedSizesHidden && selectedSizesHidden.value) {
      const existingSizes = selectedSizesHidden.value.split(',').map(s => s.trim().toUpperCase());
      sizeChips.forEach(chip => {
        const sz = (chip.dataset.size || chip.textContent).trim().toUpperCase();
        if (sz && existingSizes.some(e => e === sz || e.replace('UK ', '') === sz.replace('UK ', ''))) {
          chip.classList.add('selected');
        }
      });
    }

    // Size Selector Chips Toggle Click
    sizeChips.forEach(chip => {
      chip.addEventListener('click', (e) => {
        e.preventDefault();
        chip.classList.toggle('selected');
        syncLivePreview();
      });
    });

    // Quick Size Helpers
    const popularSizes = ['UK 7', 'UK 7.5', 'UK 8', 'UK 8.5', 'UK 9', 'UK 9.5', 'UK 10'];
    if (selectPopularBtn) {
      selectPopularBtn.addEventListener('click', (e) => {
        e.preventDefault();
        sizeChips.forEach(chip => {
          const sz = (chip.dataset.size || chip.textContent).trim();
          chip.classList.toggle('selected', popularSizes.includes(sz));
        });
        syncLivePreview();
      });
    }

    if (selectAllBtn) {
      selectAllBtn.addEventListener('click', (e) => {
        e.preventDefault();
        sizeChips.forEach(chip => chip.classList.add('selected'));
        syncLivePreview();
      });
    }

    if (clearAllBtn) {
      clearAllBtn.addEventListener('click', (e) => {
        e.preventDefault();
        sizeChips.forEach(chip => chip.classList.remove('selected'));
        syncLivePreview();
      });
    }

    // Stock Quantity Steppers
    if (stockDecBtn && stockInput) {
      stockDecBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const current = parseInt(stockInput.value, 10) || 1;
        stockInput.value = Math.max(0, current - 1);
        syncLivePreview();
      });
    }

    if (stockIncBtn && stockInput) {
      stockIncBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const current = parseInt(stockInput.value, 10) || 0;
        stockInput.value = current + 1;
        syncLivePreview();
      });
    }

    // SKU Auto-Generator
    if (generateSkuBtn && skuInput) {
      generateSkuBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const brandVal = (brandInput?.value || 'SNK').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'LS';
        const randNum = Math.floor(10000 + Math.random() * 90000);
        const yr = new Date().getFullYear().toString().slice(-2);
        skuInput.value = `${brandVal}-${yr}${randNum}`;
        notify(`Generated SKU: ${skuInput.value}`, 'success');
      });
    }

    // Device File Upload & Preview Handler
    function handleFile(file) {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        notify('Please select an image file (PNG, JPG, WEBP, AVIF)', 'danger');
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        localFilePreviewUrl = e.target.result;
        syncLivePreview();
      };
      reader.readAsDataURL(file);

      if (fileInfo && fileNameDisplay) {
        fileNameDisplay.textContent = `${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
        fileInfo.style.display = 'flex';
      }
      if (dropzone) dropzone.classList.add('has-file');
      presetButtons.forEach(b => b.classList.remove('active'));
    }

    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) handleFile(file);
      });
    }

    if (clearFileBtn) {
      clearFileBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (fileInput) fileInput.value = '';
        localFilePreviewUrl = null;
        if (fileInfo) fileInfo.style.display = 'none';
        if (dropzone) dropzone.classList.remove('has-file');
        syncLivePreview();
      });
    }

    // Drag & Drop on Dropzone
    if (dropzone) {
      dropzone.addEventListener('click', (e) => {
        if (e.target !== fileInput && (!clearFileBtn || !clearFileBtn.contains(e.target))) {
          if (fileInput) fileInput.click();
        }
      });

      ['dragenter', 'dragover'].forEach(name => {
        dropzone.addEventListener(name, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.add('dragover');
        });
      });

      ['dragleave', 'drop'].forEach(name => {
        dropzone.addEventListener(name, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.remove('dragover');
        });
      });

      dropzone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt && dt.files;
        if (files && files.length > 0) {
          if (fileInput) fileInput.files = files;
          handleFile(files[0]);
        }
      });
    }

    // Preset Image Selector
    presetButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        presetButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const img = btn.dataset.img;
        localFilePreviewUrl = null;
        if (fileInput) fileInput.value = '';
        if (fileInfo) fileInfo.style.display = 'none';
        if (dropzone) dropzone.classList.remove('has-file');
        if (imgUrlInput) imgUrlInput.value = img;
        syncLivePreview();
      });
    });

    // Attach real-time listeners across all form controls
    const liveInputs = [
      nameInput,
      brandInput,
      modelInput,
      colorwayInput,
      categoryInput,
      audienceInput,
      conditionInput,
      priceInput,
      retailInput,
      stockInput,
      imgUrlInput,
      descInput
    ];

    liveInputs.forEach(inp => {
      if (inp) {
        inp.addEventListener('input', syncLivePreview);
        inp.addEventListener('change', syncLivePreview);
        inp.addEventListener('keyup', syncLivePreview);
      }
    });

    // Image fallback on broken URL
    if (prevImg) {
      prevImg.addEventListener('error', () => {
        prevImg.src = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80';
      });
    }

    // Run initial preview sync
    syncLivePreview();

    // Form Submit Handler
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = nameInput ? nameInput.value.trim() : '';
      const brand = brandInput ? brandInput.value : 'Nike';
      const model = (modelInput && modelInput.value.trim()) || name;
      const category = (categoryInput && categoryInput.value) || 'Sneakers';
      const colorway = colorwayInput ? colorwayInput.value.trim() : '';
      const price = priceInput ? Number(priceInput.value) : 0;
      const retailPrice = (retailInput && retailInput.value) ? Number(retailInput.value) : price;
      const stock = (stockInput && stockInput.value) ? Number(stockInput.value) : 1;
      const condition = (conditionInput && conditionInput.value) || 'New';
      const sku = (skuInput && skuInput.value.trim()) || ('LS-' + Math.floor(100000 + Math.random() * 900000));
      const desc = (descInput && descInput.value.trim()) || 'Authentic collectible footwear listed by independent seller.';
      const img = localFilePreviewUrl || (imgUrlInput && imgUrlInput.value.trim()) || 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80';
      
      const activeSizes = Array.from(document.querySelectorAll('#seller-size-selector .seller-size-chip.selected')).map(c => (c.dataset.size || c.textContent).replace('UK ', '').trim());

      if (!name || !price) {
        notify('Please provide product title and selling price', 'danger');
        return;
      }

      // Visual button loading state
      const submitBtn = form.querySelector('button[type="submit"]') || document.getElementById('publish-shoe-btn');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation: spin 0.8s linear infinite;">
            <circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle>
            <path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round"></path>
          </svg>
          <span>Publishing Listing...</span>
        `;
      }

      // Update client store immediately
      if (window.Store && typeof window.Store.addProduct === 'function') {
        window.Store.addProduct({
          name,
          brand,
          model,
          sku,
          category,
          colorway,
          sellingPrice: price,
          retailPrice: retailPrice,
          stock,
          condition,
          description: desc,
          images: [img],
          sizes: [6, 7, 8, 8.5, 9, 9.5, 10, 11, 12],
          availableSizes: activeSizes.length ? activeSizes : [8, 9, 10],
          seller: {
            name: window.Store.getUser()?.shopName || 'Sneaker Vault',
            location: 'Bandra West, Mumbai',
            verified: true,
            rating: 4.9
          },
          authenticityStatus: 'Verified Authentic',
          badge: 'New Listing',
          isPublished: true
        });
      }

      // Post to Django Backend
      try {
        const formData = new FormData(form);
        const targetUrl = form.action || window.location.pathname;
        const res = await fetch(targetUrl, {
          method: 'POST',
          body: formData,
          headers: {
            'X-Requested-With': 'XMLHttpRequest'
          }
        });
        const data = await res.json().catch(() => null);
        notify(data?.message || `Successfully published "${name}" to marketplace!`, 'success');
        setTimeout(() => {
          window.location.href = data?.redirect_url || '/en/seller-products/';
        }, 500);
      } catch (err) {
        // Fallback: direct form submit
        form.submit();
      }
    });
  }


  // =========================================================================
  // UNIVERSAL MODAL BACKGROUND SCROLL LOCK (Wheel + Touchmove + Class Sync)
  // =========================================================================
  (function initSellerModalScrollLock() {
    function isAnyModalOpen() {
      const openOverlay = document.querySelector('.seller-modal-overlay.open, .lightbox-modal.open');
      if (openOverlay) return true;
      const flexOverlays = document.querySelectorAll('.seller-modal-overlay');
      for (let i = 0; i < flexOverlays.length; i++) {
        const el = flexOverlays[i];
        if (el.style.display === 'flex' || el.style.display === 'block') return true;
      }
      return false;
    }

    function syncBodyModalLock() {
      const locked = isAnyModalOpen();
      document.body.classList.toggle('modal-open', locked);
      const canvas = document.getElementById('appCanvas') || document.querySelector('.app-canvas');
      if (canvas) {
        canvas.style.overflowY = locked ? 'hidden' : '';
      }
    }

    // Observe class/style changes on all modal overlays
    const observer = new MutationObserver(syncBodyModalLock);
    function attachModalObservers() {
      document.querySelectorAll('.seller-modal-overlay, .lightbox-modal').forEach(el => {
        observer.observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
      });
      syncBodyModalLock();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', attachModalObservers);
    } else {
      attachModalObservers();
    }

    // Block mouse wheel from scrolling background when modal is open
    window.addEventListener('wheel', function(e) {
      if (!isAnyModalOpen()) return;
      const scrollableBody = e.target.closest('.seller-modal-body');
      if (!scrollableBody) {
        e.preventDefault();
        return;
      }
      const canScrollUp = scrollableBody.scrollTop > 0;
      const canScrollDown = scrollableBody.scrollTop + scrollableBody.clientHeight < scrollableBody.scrollHeight - 1;
      if ((e.deltaY < 0 && !canScrollUp) || (e.deltaY > 0 && !canScrollDown)) {
        e.preventDefault();
      }
    }, { passive: false });

    // Block touchmove from scrolling background on touch devices
    window.addEventListener('touchmove', function(e) {
      if (!isAnyModalOpen()) return;
      const scrollableBody = e.target.closest('.seller-modal-body');
      if (!scrollableBody || scrollableBody.scrollHeight <= scrollableBody.clientHeight) {
        e.preventDefault();
      }
    }, { passive: false });
  })();

})();
