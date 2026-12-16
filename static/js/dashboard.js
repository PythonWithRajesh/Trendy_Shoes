/**
 * LISTEDSHOES - BUYER DASHBOARD CONTROLLER
 * Handles interactive SVG charts, filter controls, sidebar toggles, and dropdowns.
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. Shopping Analytics Datasets (Empty state / Baseline structure)
  // --------------------------------------------------------------------------
  const chartDatasets = {
    month: {
      periodTotal: '₹0.00',
      avgPoint: '₹0.00',
      totalOrders: '0 orders',
      labels: ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'],
      data: [
        { label: 'May', spent: 0, orders: 0, settled: 0 },
        { label: 'Jun', spent: 0, orders: 0, settled: 0 },
        { label: 'Jul', spent: 0, orders: 0, settled: 0 },
        { label: 'Aug', spent: 0, orders: 0, settled: 0 },
        { label: 'Sep', spent: 0, orders: 0, settled: 0 },
        { label: 'Oct', spent: 0, orders: 0, settled: 0 }
      ],
      defaultHoverIndex: 5
    },
    week: {
      periodTotal: '₹0.00',
      avgPoint: '₹0.00',
      totalOrders: '0 orders',
      labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
      data: [
        { label: 'Week 1', spent: 0, orders: 0, settled: 0 },
        { label: 'Week 2', spent: 0, orders: 0, settled: 0 },
        { label: 'Week 3', spent: 0, orders: 0, settled: 0 },
        { label: 'Week 4', spent: 0, orders: 0, settled: 0 }
      ],
      defaultHoverIndex: 3
    },
    days: {
      periodTotal: '₹0.00',
      avgPoint: '₹0.00',
      totalOrders: '0 orders',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      data: [
        { label: 'Mon', spent: 0, orders: 0, settled: 0 },
        { label: 'Tue', spent: 0, orders: 0, settled: 0 },
        { label: 'Wed', spent: 0, orders: 0, settled: 0 },
        { label: 'Thu', spent: 0, orders: 0, settled: 0 },
        { label: 'Fri', spent: 0, orders: 0, settled: 0 },
        { label: 'Sat', spent: 0, orders: 0, settled: 0 },
        { label: 'Sun', spent: 0, orders: 0, settled: 0 }
      ],
      defaultHoverIndex: 6
    },
    custom: {
      periodTotal: '₹0.00',
      avgPoint: '₹0.00',
      totalOrders: '0 orders',
      labels: ['01-05 Oct', '06-10 Oct', '11-15 Oct', '16-20 Oct', '21-25 Oct'],
      data: [
        { label: '01-05 Oct', spent: 0, orders: 0, settled: 0 },
        { label: '06-10 Oct', spent: 0, orders: 0, settled: 0 },
        { label: '11-15 Oct', spent: 0, orders: 0, settled: 0 },
        { label: '16-20 Oct', spent: 0, orders: 0, settled: 0 },
        { label: '21-25 Oct', spent: 0, orders: 0, settled: 0 }
      ],
      defaultHoverIndex: 4
    }
  };

  let currentPeriod = 'month';
  let chartMode = 'line';

  // DOM Elements
  const chartContainer = document.getElementById('dashChartContainer');
  const bannerMonth = document.getElementById('bannerMonth');
  const bannerDetails = document.getElementById('bannerDetails');
  const stripPeriodTotal = document.getElementById('stripPeriodTotal');
  const stripAvgPoint = document.getElementById('stripAvgPoint');
  const stripTotalOrders = document.getElementById('stripTotalOrders');

  function formatINR(val) {
    return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function updateBanner(item) {
    if (!item || !bannerMonth || !bannerDetails) return;
    const year = new Date().getFullYear();
    bannerMonth.textContent = item.label + ' (' + year + ')';
    bannerDetails.textContent = formatINR(item.spent) + ' \u00A0\u00A0 ' + item.orders + ' orders \u2022 ' + formatINR(item.settled) + ' spent';
  }

  // --------------------------------------------------------------------------
  // 2. SVG Spline Curve Area & Bar Chart Renderer
  // --------------------------------------------------------------------------
  function renderChart() {
    if (!chartContainer) return;

    const ds = chartDatasets[currentPeriod] || chartDatasets.month;
    const items = ds.data;
    const w = chartContainer.clientWidth || 650;
    const h = 230;

    const padLeft = 55;
    const padRight = 35;
    const padTop = 20;
    const padBottom = 32;

    const innerW = w - padLeft - padRight;
    const innerH = h - padTop - padBottom;

    const rawMax = Math.max(...items.map(d => d.spent), 0);
    const maxVal = rawMax > 0 ? (rawMax > 5000 ? Math.ceil(rawMax / 1000) * 1000 : Math.ceil(rawMax / 500) * 500) : 3500;
    const ySteps = [maxVal, maxVal * 0.75, maxVal * 0.5, maxVal * 0.25, 0];

    // Compute coordinate points
    const points = items.map((d, i) => {
      const x = padLeft + (i / (items.length - 1 || 1)) * innerW;
      const y = padTop + innerH - (d.spent / maxVal) * innerH;
      return { x, y, ...d };
    });

    let svg = `<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="overflow:visible;">`;

    // Gradients
    svg += `
      <defs>
        <linearGradient id="chartSplineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#1b241d" stop-opacity="0.18" />
          <stop offset="60%" stop-color="#839685" stop-opacity="0.05" />
          <stop offset="100%" stop-color="#faf8f6" stop-opacity="0.0" />
        </linearGradient>
        <filter id="glowCircle" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1" stdDeviation="2" flood-color="#1b241d" flood-opacity="0.2" />
        </filter>
      </defs>
    `;

    // Horizontal Y Grid Lines & Labels
    ySteps.forEach(stepVal => {
      const y = padTop + innerH - (stepVal / maxVal) * innerH;
      let labelText;
      if (stepVal === 0) {
        labelText = '₹0';
      } else if (stepVal >= 1000) {
        labelText = '₹' + (stepVal / 1000).toFixed(stepVal >= 10000 ? 0 : 1) + 'k';
      } else {
        labelText = '₹' + Math.round(stepVal);
      }

      svg += `
        <line x1="${padLeft}" y1="${y}" x2="${w - padRight}" y2="${y}" stroke="#e4dfd4" stroke-dasharray="3,3" stroke-width="1" />
        <text x="${padLeft - 12}" y="${y + 4}" fill="#6d746e" font-size="11" font-weight="600" text-anchor="end" font-family="'Plus Jakarta Sans', sans-serif">
          ${labelText}
        </text>
      `;
    });

    if (chartMode === 'bar') {
      // Bar Chart Rendering
      const barWidth = Math.min(innerW / items.length * 0.45, 36);
      items.forEach((d, i) => {
        const x = padLeft + (i / (items.length - 1 || 1)) * innerW - barWidth / 2;
        const barH = (d.spent / maxVal) * innerH || 3;
        const y = padTop + innerH - barH;

        svg += `
          <rect x="${x}" y="${y}" width="${barWidth}" height="${barH}" rx="4" fill="#1b241d" opacity="0.9"
                style="cursor:pointer;" data-point-idx="${i}" />
          <text x="${x + barWidth / 2}" y="${padTop + innerH + 20}" fill="#6d746e" font-size="11.5" font-weight="600" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif">
            ${d.label}
          </text>
        `;
      });
    } else {
      // Smooth Spline Curve Area Rendering
      let pathD = '';
      let areaD = '';

      if (points.length > 0) {
        pathD = `M ${points[0].x} ${points[0].y}`;
        areaD = `M ${points[0].x} ${padTop + innerH} L ${points[0].x} ${points[0].y}`;

        for (let i = 0; i < points.length - 1; i++) {
          const p0 = points[i];
          const p1 = points[i + 1];
          const cx1 = p0.x + (p1.x - p0.x) * 0.45;
          const cy1 = p0.y;
          const cx2 = p0.x + (p1.x - p0.x) * 0.55;
          const cy2 = p1.y;

          pathD += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p1.x} ${p1.y}`;
          areaD += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p1.x} ${p1.y}`;
        }

        areaD += ` L ${points[points.length - 1].x} ${padTop + innerH} Z`;

        // Render Area Fill & Stroke Line
        svg += `
          <path d="${areaD}" fill="url(#chartSplineGrad)" />
          <path d="${pathD}" fill="none" stroke="#1b241d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        `;

        // Data point circles & X axis labels
        points.forEach((p, idx) => {
          svg += `
            <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#ffffff" stroke="#1b241d" stroke-width="2.5"
                    filter="url(#glowCircle)" style="cursor:pointer;" data-point-idx="${idx}" />
            <text x="${p.x}" y="${padTop + innerH + 20}" fill="#6d746e" font-size="11.5" font-weight="600" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif">
              ${p.label}
            </text>
          `;
        });
      }
    }

    svg += `</svg>`;
    chartContainer.innerHTML = svg;

    // Check if total spent is 0 across points
    const totalSpentInSet = items.reduce((acc, curr) => acc + (curr.spent || 0), 0);
    if (totalSpentInSet === 0) {
      const notice = document.createElement('div');
      notice.className = 'dash-chart-empty-notice';
      notice.textContent = 'Your shopping insights will appear here once you start placing orders.';
      chartContainer.appendChild(notice);
    }

    // Attach hover listeners to chart points/bars
    const interactiveEls = chartContainer.querySelectorAll('[data-point-idx]');
    interactiveEls.forEach(el => {
      el.addEventListener('mouseenter', function () {
        const idx = parseInt(this.getAttribute('data-point-idx'), 10);
        if (!isNaN(idx) && items[idx]) {
          updateBanner(items[idx]);
        }
      });
    });

    // Default banner update
    const defIdx = ds.defaultHoverIndex !== undefined ? ds.defaultHoverIndex : items.length - 1;
    if (items[defIdx]) {
      updateBanner(items[defIdx]);
    }
  }

  // --------------------------------------------------------------------------
  // 3. Time Filter & Chart Mode Event Listeners
  // --------------------------------------------------------------------------
  function setupFilterControls() {
    const filterBtns = document.querySelectorAll('.dash-filter-btn[data-period]');
    filterBtns.forEach(btn => {
      btn.addEventListener('click', function () {
        filterBtns.forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        currentPeriod = this.getAttribute('data-period') || 'month';

        const ds = chartDatasets[currentPeriod];
        if (ds) {
          if (stripPeriodTotal) stripPeriodTotal.textContent = ds.periodTotal;
          if (stripAvgPoint) stripAvgPoint.textContent = ds.avgPoint;
          if (stripTotalOrders) stripTotalOrders.textContent = ds.totalOrders;
        }

        renderChart();
      });
    });

    const btnLine = document.getElementById('btnModeLine');
    const btnBar = document.getElementById('btnModeBar');

    if (btnLine) {
      btnLine.addEventListener('click', function () {
        this.classList.add('active');
        if (btnBar) btnBar.classList.remove('active');
        chartMode = 'line';
        renderChart();
      });
    }

    if (btnBar) {
      btnBar.addEventListener('click', function () {
        this.classList.add('active');
        if (btnLine) btnLine.classList.remove('active');
        chartMode = 'bar';
        renderChart();
      });
    }

    window.addEventListener('resize', debounce(renderChart, 150));
  }

  // --------------------------------------------------------------------------
  // 4. Sidebar Toggle & Dropdowns
  // --------------------------------------------------------------------------
  function setupUIInteractions() {
    // Sidebar Desktop Collapse Toggle
    const sidebar = document.getElementById('appSidebar');
    const collapseBtn = document.getElementById('sidebarCollapseBtn');
    if (collapseBtn && sidebar) {
      collapseBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        sidebar.classList.toggle('collapsed');
      });
    }

    // Mobile Sidebar Drawer Toggle
    const mobileMenuBtn = document.getElementById('dashMobileMenuBtn');
    const mobileCloseBtn = document.getElementById('mobileSidebarCloseBtn');
    const backdrop = document.getElementById('sidebarBackdrop');
    let savedScrollY = 0;

    function setDrawerLock(locked) {
      if (locked) {
        if (!document.body.classList.contains('drawer-scroll-locked')) {
          savedScrollY = window.scrollY || window.pageYOffset || 0;
          document.documentElement.classList.add('drawer-scroll-locked');
          document.body.classList.add('drawer-scroll-locked');
          document.body.style.position = 'fixed';
          document.body.style.top = '-' + savedScrollY + 'px';
          document.body.style.left = '0';
          document.body.style.right = '0';
          document.body.style.width = '100%';
        }
      } else {
        const wasLocked = document.body.classList.contains('drawer-scroll-locked');
        document.documentElement.classList.remove('drawer-scroll-locked');
        document.body.classList.remove('drawer-scroll-locked');
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        document.body.style.width = '';
        if (wasLocked) window.scrollTo(0, savedScrollY);
      }
    }

    function closeMobileDrawer() {
      if (sidebar) sidebar.classList.remove('mobile-open');
      if (backdrop) backdrop.classList.remove('show');
      setDrawerLock(false);
    }

    window.closeBuyerMobileDrawer = closeMobileDrawer;

    if (mobileMenuBtn && sidebar) {
      mobileMenuBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        const isOpen = sidebar.classList.toggle('mobile-open');
        if (backdrop) backdrop.classList.toggle('show', isOpen);
        setDrawerLock(isOpen);
      });

      if (mobileCloseBtn) {
        mobileCloseBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          closeMobileDrawer();
        });
      }

      if (backdrop) {
        backdrop.addEventListener('click', closeMobileDrawer);
        backdrop.addEventListener('touchmove', function (e) {
          e.preventDefault();
        }, { passive: false });
      }

      document.addEventListener('click', function (e) {
        if (!sidebar.contains(e.target) && !mobileMenuBtn.contains(e.target)) {
          closeMobileDrawer();
        }
      });

      window.addEventListener('touchmove', function (e) {
        if (sidebar.classList.contains('mobile-open') && !e.target.closest('.sidebar-nav')) {
          e.preventDefault();
        }
      }, { passive: false });
    }

    // Refresh Button Reload Animation
    const refreshBtn = document.getElementById('dashRefreshBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        const svg = this.querySelector('svg');
        if (svg) svg.style.transform = 'rotate(360deg)';
        if (svg) svg.style.transition = 'transform 0.5s ease';
        setTimeout(() => {
          window.location.reload();
        }, 300);
      });
    }

    // Language Selector Menu
    const langBtn = document.getElementById('dashLangBtn');
    const langMenu = document.getElementById('dashLangMenu');
    const langLabel = document.getElementById('dashLangLabel');
    if (langBtn && langMenu) {
      langBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        langMenu.classList.toggle('show');
      });

      const langOpts = langMenu.querySelectorAll('.dash-lang-opt');
      langOpts.forEach(opt => {
        opt.addEventListener('click', function () {
          const langCode = this.getAttribute('data-lang');
          if (langLabel && langCode) {
            langLabel.textContent = langCode.toUpperCase();
          }
          langMenu.classList.remove('show');
        });
      });
    }

    // Notification Dropdown
    const notifBtn = document.getElementById('dashNotifBtn');
    const notifDropdown = document.getElementById('dashNotifDropdown');
    if (notifBtn && notifDropdown) {
      notifBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        notifDropdown.classList.toggle('show');
      });
    }

    // User Profile Dropdown
    const profileBtn = document.getElementById('dashProfileBtn');
    const profileDropdown = document.getElementById('dashProfileDropdown');
    if (profileBtn && profileDropdown) {
      profileBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        profileDropdown.classList.toggle('show');
      });
    }

    // Global click outside to dismiss open dropdowns
    document.addEventListener('click', function (e) {
      if (langMenu && !langMenu.contains(e.target) && langBtn && !langBtn.contains(e.target)) {
        langMenu.classList.remove('show');
      }
      if (notifDropdown && !notifDropdown.contains(e.target) && notifBtn && !notifBtn.contains(e.target)) {
        notifDropdown.classList.remove('show');
      }
      if (profileDropdown && !profileDropdown.contains(e.target) && profileBtn && !profileBtn.contains(e.target)) {
        profileDropdown.classList.remove('show');
      }
    });
  }

  // --------------------------------------------------------------------------
  // 5. Deep Analytics Modal
  // --------------------------------------------------------------------------
  window.openDeepAnalytics = function () {
    const modal = document.getElementById('deepAnalyticsModal');
    if (modal) modal.classList.add('show');
  };

  window.closeDeepAnalytics = function () {
    const modal = document.getElementById('deepAnalyticsModal');
    if (modal) modal.classList.remove('show');
  };

  // Interactive Order Details & Certificate Modal
  window.openOrderModal = function (orderId) {
    const modal = document.getElementById('dashOrderDetailsModal');
    if (!modal) return;

    let order = null;
    if (window.serverOrders && Array.isArray(window.serverOrders)) {
      order = window.serverOrders.find(o => String(o.id) === String(orderId) || String(o.order_id) === String(orderId));
    }
    if (!order && window.Store && typeof window.Store.getOrders === 'function') {
      order = window.Store.getOrders().find(o => String(o.id) === String(orderId) || String(o.order_id) === String(orderId));
    }

    const row = document.querySelector(`[data-order-id="${orderId}"]`);
    const numEl = document.getElementById('modalOrderNum');
    const dateEl = document.getElementById('modalOrderDate');
    const statusEl = document.getElementById('modalOrderStatus');
    const courierEl = document.getElementById('modalOrderCourier');
    const custEl = document.getElementById('modalOrderCustomer');
    const addrEl = document.getElementById('modalOrderAddress');
    const itemsEl = document.getElementById('modalOrderItemsList');
    const totEl = document.getElementById('modalOrderTotal');
    const grandTotEl = document.getElementById('modalOrderGrandTotal');

    const totalVal = (order && order.total) ? formatINR(order.total) : (row ? '₹' + row.getAttribute('data-total') : '₹28,999.00');
    const statusVal = (order && order.status) ? order.status : (row ? row.getAttribute('data-status') : 'Delivered');
    const dateVal = (order && order.date) ? order.date : (row ? row.getAttribute('data-date') : 'Recent');
    const courierVal = (order && (order.deliveryMethod || order.delivery_method)) || (row ? row.getAttribute('data-courier') : 'Express Air Delivery (BlueDart)');
    const cityVal = (order && order.shippingAddress && order.shippingAddress.city) || (row ? row.getAttribute('data-city') : 'Ahmedabad');
    const stateVal = (order && order.shippingAddress && order.shippingAddress.state) || (row ? row.getAttribute('data-state') : 'Gujarat');
    const pincodeVal = (order && order.shippingAddress && order.shippingAddress.pincode) || (row ? row.getAttribute('data-pincode') : '380015');

    if (numEl) numEl.textContent = '#' + orderId;
    if (dateEl) dateEl.textContent = 'Placed on ' + dateVal;
    if (statusEl) {
      statusEl.textContent = statusVal;
      statusEl.className = 'status-badge ' + (statusVal === 'Delivered' ? 'green' : (statusVal === 'Processing' ? 'amber' : 'blue'));
    }
    if (courierEl) courierEl.textContent = courierVal;
    if (custEl) custEl.textContent = (order && order.customer && order.customer.name) || 'Rajesh Lagdhir';
    if (addrEl) addrEl.textContent = '402, Heritage Heights, Satellite Road, ' + cityVal + ', ' + stateVal + ' - ' + pincodeVal;
    if (totEl) totEl.textContent = totalVal;
    if (grandTotEl) grandTotEl.textContent = totalVal;

    // Populate Items
    if (itemsEl) {
      let items = (order && order.items && order.items.length) ? order.items : [];
      if (!items.length && row) {
        items = [{
          name: row.getAttribute('data-item-name') || 'Authentic Footwear',
          brand: row.getAttribute('data-item-brand') || 'Listed Shoes',
          size: row.getAttribute('data-item-size') || 'UK 9',
          image: row.getAttribute('data-item-img') || 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=120&q=80',
          price: totalVal,
          quantity: 1
        }];
      }

      itemsEl.innerHTML = items.map(it => `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:10px 0; border-bottom:1px solid #f0ebe4;">
          <div style="display:flex; align-items:center; gap:12px;">
            <img src="${it.image || 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=120&q=80'}" style="width:44px; height:44px; border-radius:8px; object-fit:cover; border:1px solid #e4dfd4; background:#fbf9f6;" />
            <div>
              <div style="font-weight:700; font-size:13px; color:#121316;">${it.name}</div>
              <div style="font-size:11.5px; color:#6d746e;">${it.brand || ''} · ${it.size || 'UK 9'} · Qty: ${it.quantity || 1}</div>
            </div>
          </div>
          <div style="font-weight:800; font-size:13.5px; color:#121316;">${typeof it.price === 'number' ? formatINR(it.price) : it.price}</div>
        </div>
      `).join('');
    }

    // Step tracker
    const st = statusVal.toLowerCase();
    const s1 = document.getElementById('step-placed');
    const s2 = document.getElementById('step-inspect');
    const s3 = document.getElementById('step-transit');
    const s4 = document.getElementById('step-delivered');

    if (s1) s1.className = 'order-tracker-step completed';
    if (s2) s2.className = 'order-tracker-step ' + (st === 'processing' ? 'active' : (st === 'dispatched' || st === 'shipped' || st === 'delivered' ? 'completed' : ''));
    if (s3) s3.className = 'order-tracker-step ' + (st === 'dispatched' || st === 'shipped' ? 'active' : (st === 'delivered' ? 'completed' : ''));
    if (s4) s4.className = 'order-tracker-step ' + (st === 'delivered' ? 'completed' : '');

    modal.classList.add('show');
  };

  window.closeOrderModal = function () {
    const modal = document.getElementById('dashOrderDetailsModal');
    if (modal) modal.classList.remove('show');
  };

  // Close modals when clicking backdrop
  const deepModal = document.getElementById('deepAnalyticsModal');
  if (deepModal) {
    deepModal.addEventListener('click', function (e) {
      if (e.target === this) window.closeDeepAnalytics();
    });
  }

  const orderModal = document.getElementById('dashOrderDetailsModal');
  if (orderModal) {
    orderModal.addEventListener('click', function (e) {
      if (e.target === this) window.closeOrderModal();
    });
  }

  // --------------------------------------------------------------------------
  // 6. Utility Functions
  // --------------------------------------------------------------------------
  function debounce(fn, ms) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  // --------------------------------------------------------------------------
  // 7. Dynamic Chart Builder from Real Orders
  // --------------------------------------------------------------------------
  function buildChartDataFromOrders(ordersList) {
    if (!ordersList || !ordersList.length) return;

    const validOrders = ordersList.filter(o => o && (o.total || o.total === 0));
    if (!validOrders.length) return;

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();

    // 1. Last 6 calendar months
    const last6Months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      last6Months.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        label: monthNames[d.getMonth()],
        spent: 0,
        orders: 0,
        settled: 0
      });
    }

    // 2. Days (Mon-Sun or last 7 days)
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const daysData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      daysData.push({
        dateStr: d.toISOString().split('T')[0],
        label: dayNames[d.getDay()],
        spent: 0,
        orders: 0,
        settled: 0
      });
    }

    // 3. Weeks (Week 1 to Week 4)
    const weeksData = [
      { label: 'Week 1', spent: 0, orders: 0, settled: 0 },
      { label: 'Week 2', spent: 0, orders: 0, settled: 0 },
      { label: 'Week 3', spent: 0, orders: 0, settled: 0 },
      { label: 'Week 4', spent: 0, orders: 0, settled: 0 }
    ];

    let grandTotal = 0;
    let orderCount = 0;

    validOrders.forEach(o => {
      const orderDate = new Date(o.date || o.created_at || Date.now());
      const val = parseFloat(o.total) || 0;
      grandTotal += val;
      orderCount++;

      // Month matching
      last6Months.forEach(m => {
        if (orderDate.getFullYear() === m.year && orderDate.getMonth() === m.month) {
          m.spent += val;
          m.orders += 1;
          m.settled += val;
        }
      });

      // Days matching
      const orderDateStr = orderDate.toISOString().split('T')[0];
      daysData.forEach(d => {
        if (orderDateStr === d.dateStr) {
          d.spent += val;
          d.orders += 1;
          d.settled += val;
        }
      });

      // Week matching (day of month)
      const dayOfMonth = orderDate.getDate();
      const wIdx = Math.min(Math.floor((dayOfMonth - 1) / 7), 3);
      weeksData[wIdx].spent += val;
      weeksData[wIdx].orders += 1;
      weeksData[wIdx].settled += val;
    });

    const avgVal = orderCount > 0 ? (grandTotal / orderCount) : 0;

    chartDatasets.month = {
      periodTotal: formatINR(grandTotal),
      avgPoint: formatINR(avgVal),
      totalOrders: orderCount + ' orders',
      labels: last6Months.map(m => m.label),
      data: last6Months,
      defaultHoverIndex: last6Months.length - 1
    };

    chartDatasets.week = {
      periodTotal: formatINR(grandTotal),
      avgPoint: formatINR(avgVal),
      totalOrders: orderCount + ' orders',
      labels: weeksData.map(w => w.label),
      data: weeksData,
      defaultHoverIndex: weeksData.length - 1
    };

    chartDatasets.days = {
      periodTotal: formatINR(grandTotal),
      avgPoint: formatINR(avgVal),
      totalOrders: orderCount + ' orders',
      labels: daysData.map(d => d.label),
      data: daysData,
      defaultHoverIndex: daysData.length - 1
    };

    // Update active banner and metric strips
    const activeItem = last6Months[last6Months.length - 1];
    updateBanner(activeItem);

    if (stripPeriodTotal) stripPeriodTotal.textContent = formatINR(grandTotal);
    if (stripAvgPoint) stripAvgPoint.textContent = formatINR(avgVal);
    if (stripTotalOrders) stripTotalOrders.textContent = orderCount + ' orders';
  }

  // --------------------------------------------------------------------------
  // 8. Initialization on DOMContentLoaded
  // --------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    // 1. Sync from backend precomputed chart data if available
    if (window.backendChartData && typeof window.backendChartData === 'object') {
      if (window.backendChartData.month) chartDatasets.month = window.backendChartData.month;
      if (window.backendChartData.week) chartDatasets.week = window.backendChartData.week;
      if (window.backendChartData.days) chartDatasets.days = window.backendChartData.days;
      
      const curData = chartDatasets[currentPeriod] || chartDatasets.month;
      if (stripPeriodTotal && curData.periodTotal) stripPeriodTotal.textContent = curData.periodTotal;
      if (stripAvgPoint && curData.avgPoint) stripAvgPoint.textContent = curData.avgPoint;
      if (stripTotalOrders && curData.totalOrders) stripTotalOrders.textContent = curData.totalOrders;

      if (curData.data && curData.data.length) {
        updateBanner(curData.data[curData.data.length - 1]);
      }
    }

    // 2. Gather all available orders (server or local storage)
    let orders = [];
    if (window.serverOrders && Array.isArray(window.serverOrders) && window.serverOrders.length > 0) {
      orders = window.serverOrders;
    } else if (window.Store && typeof window.Store.getOrders === 'function') {
      orders = window.Store.getOrders();
    }

    if (orders && orders.length > 0 && !window.backendChartData) {
      buildChartDataFromOrders(orders);
    }

    setupUIInteractions();
    setupFilterControls();
    renderChart();

    // Check client Store or localStorage for wishlist, cart, or orders if available
    try {
      let cart = [];
      let wishlist = [];

      if (window.Store) {
        cart = (typeof window.Store.getCart === 'function' ? window.Store.getCart() : []) || [];
        wishlist = (typeof window.Store.getWishlist === 'function' ? window.Store.getWishlist() : []) || [];
      } else {
        try {
          const rawCart = localStorage.getItem('ls_cart');
          const rawWishlist = localStorage.getItem('ls_wishlist');
          if (rawCart) cart = JSON.parse(rawCart) || [];
          if (rawWishlist) wishlist = JSON.parse(rawWishlist) || [];
        } catch (err) {}
      }

      const kpiCart = document.getElementById('kpi-cart');
      const kpiWishlist = document.getElementById('kpi-wishlist');
      const badgeCart = document.getElementById('sidebar-cart-badge');
      const badgeWishlist = document.getElementById('sidebar-wishlist-badge');

      if (cart && cart.length) {
        if (kpiCart) kpiCart.textContent = cart.length;
        if (badgeCart) badgeCart.textContent = cart.length;
      }
      if (wishlist && wishlist.length) {
        if (kpiWishlist) kpiWishlist.textContent = wishlist.length;
        if (badgeWishlist) badgeWishlist.textContent = wishlist.length;
      }
    } catch (e) {
      // Fallback cleanly to server context
    }
  });

})();
