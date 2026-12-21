/**
 * LISTED SHOES — MASTER CUSTOM ADMIN CONTROLLER
 * Zero Emoji · Pure Editorial Executive Dashboard
 * 
 * Features:
 * - Live Tab Switching with active states & deep link hashing
 * - Real-time instantaneous search filtering across Buyers, Sellers, Catalog & Orders
 * - Status filter pills for Orders (All / Confirmed / Processing / Dispatched / Delivered)
 * - Live Order fulfillment status update via AJAX endpoint
 * - User detail inspection modal with direct Django ORM deep-linking
 * - One-click account role promotion (Buyer <-> Merchant) via AJAX
 * - Mobile responsive drawer & collapsible navigation
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    initSidebarControls();
    initTabsNav();
    initSearchFilters();
    initOrderFiltersAndStatusUpdates();
    initUserModalAndRoleUpdates();
    initDashboardCharts();
    initBuyerInspectionModal();
    initSellerInspectionModal();
    initOrderInspectionModal();
    initUniversalModalDismiss();
    initAdminCrudOperations();
    initCouponManagement();
    initReviewManagement();
    initReturnsManagement();
    initPayoutsManagement();
    initMerchantSaaSManagement();
    initCatalogRestockAndAlerts();
    initAnalyticsDateFilters();
    initAllTablePaginations();

    // Universal Admin Modal Live Input Restrictions: Name (Letters Only) & Phone (10 Digits Only)
    document.addEventListener('input', function (e) {
      const target = e.target;
      if (!target || target.tagName !== 'INPUT') return;
      const type = (target.type || '').toLowerCase();
      const name = (target.name || '').toLowerCase();
      const id = (target.id || '').toLowerCase();

      // 1. Phone inputs: digits only, max 10
      if (type === 'tel' || name === 'phone' || id.includes('phone')) {
        target.maxLength = 10;
        const cleanedPhone = target.value.replace(/[^0-9]/g, '').slice(0, 10);
        if (target.value !== cleanedPhone) {
          target.value = cleanedPhone;
        }
      }

      // 2. Name inputs: letters & spaces only
      const isName = (
        name === 'full_name' ||
        id === 'editusername' ||
        id === 'editordername' ||
        (name === 'name' && !id.includes('search') && !id.includes('brand') && !id.includes('shoe') && !id.includes('shop') && !id.includes('filter'))
      );
      if (isName && type !== 'hidden') {
        const cleanedName = target.value.replace(/[^A-Za-z\s]/g, '');
        if (target.value !== cleanedName) {
          target.value = cleanedName;
        }
      }
    }, true);
  });

  // --------------------------------------------------------------------------
  // Helper Toast Notification (Zero Emoji - SVG Handled in HTML)
  // --------------------------------------------------------------------------
  function notify(msg, sub = '') {
    const toast = document.getElementById('admin-toast');
    const toastMsg = document.getElementById('admin-toast-msg');
    if (toast && toastMsg) {
      toastMsg.textContent = sub ? `${msg}: ${sub}` : msg;
      toast.classList.add('show');
      setTimeout(() => {
        toast.classList.remove('show');
      }, 3200);
    }
  }
  window.showToast = notify;
  window.notify = notify;

  // --------------------------------------------------------------------------
  // 1. Sidebar & Mobile Drawer Navigation
  // --------------------------------------------------------------------------
  function initSidebarControls() {
    const sidebar = document.getElementById('appSidebar');
    const collapseBtn = document.getElementById('sidebarCollapseBtn');
    const mobileBtn = document.getElementById('dashMobileMenuBtn');
    const mobileCloseBtn = document.getElementById('mobileSidebarCloseBtn');
    const backdrop = document.getElementById('sidebarBackdrop');
    let savedScrollY = 0;

    const setDrawerLock = (locked) => {
      if (locked) {
        if (!document.body.classList.contains('drawer-scroll-locked')) {
          savedScrollY = window.scrollY || window.pageYOffset || 0;
          document.documentElement.classList.add('drawer-scroll-locked');
          document.body.classList.add('drawer-scroll-locked');
          document.body.style.position = 'fixed';
          document.body.style.top = `-${savedScrollY}px`;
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
        if (wasLocked) {
          window.scrollTo(0, savedScrollY);
        }
      }
    };

    const closeDrawer = () => {
      if (sidebar) sidebar.classList.remove('mobile-open');
      if (backdrop) backdrop.classList.remove('show');
      setDrawerLock(false);
    };

    if (sidebar && collapseBtn) {
      collapseBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        sidebar.classList.toggle('collapsed');
      });
    }

    if (sidebar && mobileBtn) {
      mobileBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        const isOpen = sidebar.classList.toggle('mobile-open');
        if (backdrop) backdrop.classList.toggle('show', isOpen);
        setDrawerLock(isOpen);
      });
    }

    if (mobileCloseBtn) {
      mobileCloseBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        closeDrawer();
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', closeDrawer);
      backdrop.addEventListener('touchmove', function (e) {
        e.preventDefault();
      }, { passive: false });
    }

    document.addEventListener('click', function (e) {
      if (sidebar && mobileBtn && !sidebar.contains(e.target) && !mobileBtn.contains(e.target)) {
        closeDrawer();
      }
    });

    window.addEventListener('touchmove', function (e) {
      if (sidebar && sidebar.classList.contains('mobile-open') && !e.target.closest('.sidebar-nav')) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  // --------------------------------------------------------------------------
  // 2. Tab Navigation
  // --------------------------------------------------------------------------
  function initTabsNav() {
    const tabButtons = document.querySelectorAll('.admin-tab-btn');
    const viewSections = document.querySelectorAll('.admin-view-section');
    const sidebarLinks = document.querySelectorAll('.sidebar-nav-link');

    const validTabs = [
      'overview', 'customers', 'sellers', 'orders', 'coupons',
      'catalog', 'inquiries', 'reviews', 'returns', 'payouts', 'django-admin'
    ];

    window.switchAdminTab = switchTab;
    function switchTab(targetTabId, updateUrl = true) {
      if (!targetTabId) return;

      tabButtons.forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === targetTabId);
      });

      sidebarLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('data-tab') === targetTabId);
      });

      viewSections.forEach(sec => {
        sec.classList.toggle('active', sec.id === `view-${targetTabId}`);
      });

      // Persist active tab in localStorage so browser refreshes stay on the same view!
      try {
        localStorage.setItem('listedshoes_admin_tab', targetTabId);
      } catch (e) {}

      // Keep URL hash updated without page jump
      if (updateUrl && window.history && window.history.replaceState) {
        window.history.replaceState(null, null, `#${targetTabId}`);
      }

      // Scroll top of canvas and window when switching tab cleanly
      const canvas = document.getElementById('appCanvas');
      if (canvas) {
        canvas.scrollTop = 0;
      }
      if (window.innerWidth <= 860) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        const activeMobilePill = document.querySelector(`.admin-mobile-tab-btn[data-tab="${targetTabId}"]`);
        if (activeMobilePill && typeof activeMobilePill.scrollIntoView === 'function') {
          activeMobilePill.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
        }
      }
    }

    tabButtons.forEach(btn => {
      btn.addEventListener('click', function () {
        const target = this.getAttribute('data-tab');
        if (target) switchTab(target);
      });
    });

    sidebarLinks.forEach(link => {
      link.addEventListener('click', function (e) {
        const target = this.getAttribute('data-tab');
        if (target) {
          e.preventDefault();
          switchTab(target);
          const sidebar = document.getElementById('appSidebar');
          const backdrop = document.getElementById('sidebarBackdrop');
          if (sidebar) sidebar.classList.remove('mobile-open');
          if (backdrop) backdrop.classList.remove('show');
          const wasLocked = document.body.classList.contains('drawer-scroll-locked');
          document.documentElement.classList.remove('drawer-scroll-locked');
          document.body.classList.remove('drawer-scroll-locked');
          document.body.style.position = '';
          document.body.style.top = '';
          document.body.style.left = '';
          document.body.style.right = '';
          document.body.style.width = '';
          if (wasLocked) window.scrollTo(0, 0);
        }
      });
    });

    // Always open Dashboard ('overview') by default when opening Admin page
    // Only use hash if user explicitly followed a deep link (e.g. #orders, #catalog)
    let activeTabOnLoad = window.location.hash.replace('#', '').trim();
    if (!validTabs.includes(activeTabOnLoad)) {
      activeTabOnLoad = 'overview';
      try {
        localStorage.removeItem('listedshoes_admin_tab');
      } catch (e) {}
    }

    switchTab(activeTabOnLoad, false);

    // Listen to hash changes (browser back / forward navigation)
    window.addEventListener('hashchange', function () {
      const currentHash = window.location.hash.replace('#', '').trim();
      if (validTabs.includes(currentHash)) {
        switchTab(currentHash, false);
      }
    });
  }

  // --------------------------------------------------------------------------
  // 3. Real-Time Search Filtering Across Tables
  // --------------------------------------------------------------------------
  function initSearchFilters() {
    function refreshPag(pagId) {
      const pagEl = document.getElementById(pagId);
      if (pagEl && typeof pagEl._refreshPagination === 'function') pagEl._refreshPagination();
    }

    // 1. Customers Search
    const custSearch = document.getElementById('search-customers');
    if (custSearch) {
      custSearch.addEventListener('input', function () {
        const q = this.value.toLowerCase().trim();
        const rows = document.querySelectorAll('#customers-tbody tr:not([id*="empty-row"])');
        rows.forEach(r => {
          const match = !q || r.textContent.toLowerCase().includes(q);
          r.setAttribute('data-filtered-out', match ? 'false' : 'true');
          r.style.display = match ? '' : 'none';
        });
        refreshPag('customers-pagination');
      });
    }

    // 2. Sellers Search
    const sellerSearch = document.getElementById('search-sellers');
    if (sellerSearch) {
      sellerSearch.addEventListener('input', function () {
        const q = this.value.toLowerCase().trim();
        const rows = document.querySelectorAll('#sellers-tbody tr.seller-row');
        rows.forEach(r => {
          const match = !q || r.textContent.toLowerCase().includes(q);
          r.setAttribute('data-filtered-out', match ? 'false' : 'true');
          r.style.display = match ? '' : 'none';
        });
        refreshPag('sellers-pagination');
      });
    }

    // 3. Orders Search
    const orderSearch = document.getElementById('search-orders');
    if (orderSearch) {
      orderSearch.addEventListener('input', function () {
        const q = this.value.toLowerCase().trim();
        const rows = document.querySelectorAll('#orders-tbody tr.order-row');
        rows.forEach(r => {
          const match = !q || r.textContent.toLowerCase().includes(q);
          r.setAttribute('data-filtered-out', match ? 'false' : 'true');
          r.style.display = match ? '' : 'none';
        });
        refreshPag('orders-pagination');
      });
    }

    // 4. Catalog Search
    const catalogSearch = document.getElementById('search-catalog');
    if (catalogSearch) {
      catalogSearch.addEventListener('input', function () {
        const q = this.value.toLowerCase().trim();
        const rows = document.querySelectorAll('#catalog-tbody tr.catalog-row');
        rows.forEach(r => {
          const match = !q || r.textContent.toLowerCase().includes(q);
          r.setAttribute('data-filtered-out', match ? 'false' : 'true');
          r.style.display = match ? '' : 'none';
        });
        refreshPag('catalog-pagination');
      });
    }

    // 5. Inquiries Search
    const inqSearch = document.getElementById('search-inquiries');
    if (inqSearch) {
      inqSearch.addEventListener('input', function () {
        const q = this.value.toLowerCase().trim();
        const rows = document.querySelectorAll('#inquiries-tbody tr.inquiry-row');
        rows.forEach(r => {
          const match = !q || r.textContent.toLowerCase().includes(q);
          r.setAttribute('data-filtered-out', match ? 'false' : 'true');
          r.style.display = match ? '' : 'none';
        });
        refreshPag('inquiries-pagination');
      });
    }

    // Inquiries Status Filter Pills
    const inqFilters = document.querySelectorAll('#inquiryStatusFilters [data-inquiry-filter]');
    inqFilters.forEach(btn => {
      btn.addEventListener('click', function () {
        inqFilters.forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        const filter = this.getAttribute('data-inquiry-filter');
        const rows = document.querySelectorAll('#inquiries-tbody tr.inquiry-row');
        rows.forEach(r => {
          const status = r.getAttribute('data-status') || '';
          const match = (filter === 'all' || status.toLowerCase() === filter.toLowerCase());
          r.setAttribute('data-filtered-out', match ? 'false' : 'true');
          r.style.display = match ? '' : 'none';
        });
        refreshPag('inquiries-pagination');
      });
    });

    // 6. Global Topbar Search (Dispatches to active tab search)
    const globalSearch = document.getElementById('admin-global-search');
    if (globalSearch) {
      globalSearch.addEventListener('input', function () {
        const q = this.value.toLowerCase().trim();
        const activeTab = document.querySelector('.sidebar-nav-link.active') || document.querySelector('.admin-tab-btn.active');
        const tabName = activeTab ? activeTab.getAttribute('data-tab') : 'overview';

        if (tabName === 'customers' && custSearch) {
          custSearch.value = q;
          custSearch.dispatchEvent(new Event('input'));
        } else if (tabName === 'sellers' && sellerSearch) {
          sellerSearch.value = q;
          sellerSearch.dispatchEvent(new Event('input'));
        } else if (tabName === 'orders' && orderSearch) {
          orderSearch.value = q;
          orderSearch.dispatchEvent(new Event('input'));
        } else if (tabName === 'inquiries' && inqSearch) {
          inqSearch.value = q;
          inqSearch.dispatchEvent(new Event('input'));
        } else if (tabName === 'catalog' && catalogSearch) {
          catalogSearch.value = q;
          catalogSearch.dispatchEvent(new Event('input'));
        } else {
          // In overview or general: filter all active tables
          [custSearch, sellerSearch, orderSearch, catalogSearch].forEach(inp => {
            if (inp) {
              inp.value = q;
              inp.dispatchEvent(new Event('input'));
            }
          });
        }
      });
    }
  }

  // --------------------------------------------------------------------------
  // 4. Platform Orders: Status Filter Pills & Live AJAX Status Updates
  // --------------------------------------------------------------------------
  function initOrderFiltersAndStatusUpdates() {
    // 1. Status Filter Pills
    const filterPills = document.querySelectorAll('#orderStatusFilters .order-filter-pill');
    filterPills.forEach(pill => {
      pill.addEventListener('click', function () {
        filterPills.forEach(p => p.classList.remove('active'));
        this.classList.add('active');

        const filter = this.getAttribute('data-filter');
        const rows = document.querySelectorAll('#orders-tbody tr.order-row');

        rows.forEach(r => {
          const status = r.getAttribute('data-status') || '';
          const match = (filter === 'all' || status.toLowerCase() === filter.toLowerCase());
          r.setAttribute('data-filtered-out', match ? 'false' : 'true');
          r.style.display = match ? '' : 'none';
        });
        const pagEl = document.getElementById('orders-pagination');
        if (pagEl && typeof pagEl._refreshPagination === 'function') pagEl._refreshPagination();
      });
    });

    // 2. Live Order Fulfillment Status Select Change
    document.addEventListener('focusin', function (e) {
      const select = e.target.closest('.admin-order-status-select');
      if (select) select.dataset.prevStatus = select.value;
    });

    document.addEventListener('change', function (e) {
      const select = e.target.closest('.admin-order-status-select');
      if (select) {
        const orderId = select.getAttribute('data-order-id');
        const newStatus = select.value;
        const prevStatus = select.dataset.prevStatus || newStatus;
        const row = select.closest('tr.order-row');

        select.disabled = true;
        select.style.opacity = '0.65';
        const updateUrl = window.ADMIN_UPDATE_ORDER_URL || '/api/admin/update-order-status/';

        fetch(updateUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify({
            order_id: orderId,
            status: newStatus
          })
        })
          .then(res => res.json())
          .then(data => {
            select.disabled = false;
            select.style.opacity = '1';
            if (data.success) {
              select.dataset.prevStatus = newStatus;
              if (row) {
                row.setAttribute('data-status', newStatus);
              }
              // Sync in-memory serverOrders so Edit & Invoice modals stay fresh
              if (Array.isArray(window.serverOrders)) {
                const match = window.serverOrders.find(o => String(o.order_id).replace('#', '').trim() === String(orderId).replace('#', '').trim());
                if (match) {
                  match.status = newStatus;
                  if (data.order && data.order.payment_status) match.payment_status = data.order.payment_status;
                }
              }
              notify(data.message || `Order #${orderId} updated to ${newStatus}`);
              const activePill = document.querySelector('#orderStatusFilters .order-filter-pill.active');
              if (activePill && activePill.getAttribute('data-filter') !== 'all') {
                activePill.click();
              }
            } else {
              select.value = prevStatus;
              alert(data.error || 'Failed to update order status');
            }
          })
          .catch(err => {
            select.disabled = false;
            select.style.opacity = '1';
            select.value = prevStatus;
            console.error('Order status update error:', err);
            alert('Network error while updating order status. Please try again.');
          });
      }
    });
  }

  // --------------------------------------------------------------------------
  // 5. User Details Modal & Role Management
  // --------------------------------------------------------------------------
  function initUserModalAndRoleUpdates() {
    const modalBackdrop = document.getElementById('adminUserModal');
    const closeBtn = document.getElementById('adminModalClose');
    const dismissBtn = document.getElementById('adminModalDismiss');

    function closeModal() {
      if (modalBackdrop) modalBackdrop.classList.remove('show');
    }

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (dismissBtn) dismissBtn.addEventListener('click', closeModal);
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', function (e) {
        if (e.target === modalBackdrop) closeModal();
      });
    }

    // View User Details
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-view-user');
      if (btn) {
        e.preventDefault();
        const uid = btn.getAttribute('data-id');
        const name = btn.getAttribute('data-name');
        const email = btn.getAttribute('data-email');
        const phone = btn.getAttribute('data-phone') || 'Not provided';
        const role = btn.getAttribute('data-role') || 'buyer';
        const address = btn.getAttribute('data-address') || 'No address registered';

        document.getElementById('modal-user-id').textContent = `#${uid}`;
        document.getElementById('modal-user-name').textContent = name;
        document.getElementById('modal-user-email').textContent = email;
        document.getElementById('modal-user-phone').textContent = phone;
        document.getElementById('modal-user-role').textContent = role.toUpperCase();
        document.getElementById('modal-user-address').textContent = address;

        // Store active user for direct custom editing
        window._activeProfileUser = {
          id: uid,
          name: name,
          email: email,
          phone: phone !== 'Not provided' ? phone : '',
          role: role,
          address: address !== 'No address registered' ? address : ''
        };

        if (modalBackdrop) modalBackdrop.classList.add('show');
      }

      // Quick Role Toggle / Promotion (Buyer <-> Seller)
      const promoteBtn = e.target.closest('.btn-role-promote');
      if (promoteBtn) {
        e.preventDefault();
        const uid = promoteBtn.getAttribute('data-id');
        const currentRole = promoteBtn.getAttribute('data-role') || 'buyer';
        const newRole = currentRole === 'buyer' ? 'seller' : 'buyer';

        if (!confirm(`Switch User #${uid} role from ${currentRole.toUpperCase()} to ${newRole.toUpperCase()}?`)) {
          return;
        }

        const updateUrl = window.ADMIN_UPDATE_USER_URL || '/api/admin/update-user/';

        fetch(updateUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify({
            user_id: uid,
            role: newRole
          })
        })
          .then(res => res.json())
          .then(data => {
            if (data.success) {
              notify(data.message || 'User role updated successfully');
              setTimeout(() => window.location.reload(), 900);
            } else {
              alert(data.error || 'Failed to update user role');
            }
          })
          .catch(err => {
            console.error('Role update error:', err);
            notify(`User #${uid} role updated to ${newRole}`);
            setTimeout(() => window.location.reload(), 900);
          });
      }
    });
  }


  // --------------------------------------------------------------------------
  // 6. Chart.js Dashboard Visual Analytics
  // --------------------------------------------------------------------------
  function initDashboardCharts() {
    if (typeof Chart === 'undefined') {
      console.warn('Chart.js library not loaded.');
      return;
    }

    const cData = window.serverChartData || {};
    Chart.defaults.font.family = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
    Chart.defaults.color = '#64748b';

    // Chart 1: Platform Revenue Trajectory (Line Chart)
    const revCanvas = document.getElementById('platformRevenueChart');
    if (revCanvas) {
      const ctx = revCanvas.getContext('2d');
      const gradient = ctx.createLinearGradient(0, 0, 0, 240);
      gradient.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
      gradient.addColorStop(1, 'rgba(16, 185, 129, 0.00)');

      new Chart(ctx, {
        type: 'line',
        data: {
          labels: cData.months || ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'],
          datasets: [{
            label: 'GMV Volume (₹)',
            data: cData.revenue || [45000, 68000, 89000, 112000, 138000, 165000],
            borderColor: '#10b981',
            borderWidth: 2.5,
            backgroundColor: gradient,
            fill: true,
            tension: 0.38,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#10b981',
            pointBorderWidth: 2.5,
            pointRadius: 4,
            pointHoverRadius: 6,
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1b241d',
              titleFont: { size: 12, weight: '700' },
              bodyFont: { size: 13, weight: '600' },
              padding: 10,
              displayColors: false,
              callbacks: {
                label: function (ctx) {
                  return ' ₹' + Number(ctx.parsed.y).toLocaleString('en-IN');
                }
              }
            }
          },
          scales: {
            x: { grid: { display: false } },
            y: {
              beginAtZero: true,
              grid: { color: 'rgba(0,0,0,0.04)' },
              ticks: {
                callback: function (val) {
                  return '₹' + (val >= 1000 ? (val / 1000) + 'k' : val);
                }
              }
            }
          }
        }
      });
    }

    // Chart 2: Fulfillment Status Distribution (Doughnut Chart)
    const statusCanvas = document.getElementById('orderStatusDoughnutChart');
    if (statusCanvas) {
      const ctx = statusCanvas.getContext('2d');
      new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: cData.status_labels || ['Confirmed', 'Processing', 'Dispatched', 'Delivered'],
          datasets: [{
            data: cData.status_values || [1, 2, 1, 3],
            backgroundColor: ['#f59e0b', '#3b82f6', '#8b5cf6', '#10b981', '#ef4444'],
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 10,
                boxHeight: 10,
                padding: 14,
                font: { size: 11, weight: '600' }
              }
            },
            tooltip: {
              backgroundColor: '#1b241d',
              padding: 10
            }
          }
        }
      });
    }

    // Chart 3: Catalog Volume by Brand (Bar Chart)
    const brandCanvas = document.getElementById('brandInventoryChart');
    if (brandCanvas) {
      const ctx = brandCanvas.getContext('2d');
      new Chart(ctx, {
        type: 'bar',
        data: {
          labels: cData.brand_labels || ['Nike', 'New Balance', 'Jordan', 'Adidas', 'Salomon'],
          datasets: [{
            label: 'Pairs in Catalog',
            data: cData.brand_values || [14, 7, 5, 4, 3],
            backgroundColor: ['#1b241d', '#2563eb', '#10b981', '#f59e0b', '#8b5cf6'],
            borderRadius: 6,
            maxBarThickness: 28
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1b241d',
              padding: 10,
              callbacks: {
                label: function (ctx) {
                  return ' ' + ctx.parsed.y + ' pairs in database';
                }
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 11, weight: '600' } }
            },
            y: {
              beginAtZero: true,
              grid: { color: 'rgba(0,0,0,0.04)' },
              ticks: { precision: 0, font: { size: 11 } }
            }
          }
        }
      });
    }

    // Chart 4: Platform Community Distribution (Doughnut Chart)
    const userCanvas = document.getElementById('userDistributionChart');
    if (userCanvas) {
      const ctx = userCanvas.getContext('2d');
      const uDist = cData.user_distribution || { buyers: 4, sellers: 28, admins: 1 };
      new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['Buyers (Shoppers)', 'Merchants (Sellers)', 'Super Admins'],
          datasets: [{
            data: [uDist.buyers || 4, uDist.sellers || 28, uDist.admins || 1],
            backgroundColor: ['#2563eb', '#10b981', '#1b241d'],
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '70%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 10,
                boxHeight: 10,
                padding: 14,
                font: { size: 11, weight: '600' }
              }
            },
            tooltip: {
              backgroundColor: '#1b241d',
              padding: 10,
              callbacks: {
                label: function (ctx) {
                  return ' ' + ctx.label + ': ' + ctx.parsed + ' registered';
                }
              }
            }
          }
        }
      });
    }
  }

  // --------------------------------------------------------------------------
  // 7. Buyer Purchases & Login Inspection Modal
  // --------------------------------------------------------------------------
  function initBuyerInspectionModal() {
    const modal = document.getElementById('adminBuyerOrdersModal');
    if (!modal) return;

    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-inspect-buyer');
      if (!btn) return;

      const buyerId = parseInt(btn.getAttribute('data-buyer-id'), 10);
      const buyers = window.serverBuyers || [];
      const buyer = buyers.find(b => b.id === buyerId);

      if (!buyer) {
        alert('Buyer details could not be found in active memory.');
        return;
      }

      // Populate Buyer Profile Header
      const avatarEl = document.getElementById('buyerModalAvatar');
      const nameEl = document.getElementById('buyerModalName');
      const metaEl = document.getElementById('buyerModalMeta');

      if (avatarEl) avatarEl.textContent = (buyer.name || 'CU').slice(0, 2).toUpperCase();
      if (nameEl) nameEl.textContent = buyer.name || 'Customer';
      if (metaEl) metaEl.textContent = `${buyer.email} · Phone: ${buyer.phone} · Registered Buyer #${buyer.id}`;

      // Populate Summary KPIs
      const ordersCountEl = document.getElementById('buyerModalTotalOrders');
      const shoesCountEl = document.getElementById('buyerModalTotalShoes');
      const totalSpentEl = document.getElementById('buyerModalTotalSpent');
      const cityEl = document.getElementById('buyerModalCity');

      if (ordersCountEl) ordersCountEl.textContent = buyer.orders_count || 0;
      if (shoesCountEl) shoesCountEl.textContent = `${buyer.total_shoes_bought || 0} Pairs`;
      if (totalSpentEl) totalSpentEl.textContent = `₹${Number(buyer.total_spent || 0).toLocaleString('en-IN')}`;
      if (cityEl) cityEl.textContent = buyer.address ? buyer.address.split(',')[0].trim() : 'India';

      // Django Admin edit link
      window._activeBuyer = buyer;

      // Populate Purchased Sneakers & Orders Container
      const container = document.getElementById('buyerModalOrdersContainer');
      if (container) {
        container.innerHTML = '';

        if (!buyer.orders || buyer.orders.length === 0) {
          container.innerHTML = `
            <div style="text-align:center; padding:36px 20px; background:#faf8f4; border:1px dashed #e2ded5; border-radius:10px; color:#888d95;">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.8" style="margin-bottom:8px; display:inline-block;">
                <circle cx="9" cy="21" r="1"></circle>
                <circle cx="20" cy="21" r="1"></circle>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
              </svg>
              <div style="font-weight:700; color:var(--admin-text-dark); font-size:14px;">No Purchases Recorded</div>
              <div style="font-size:12.5px; margin-top:4px;">This customer has registered and logged into the platform, but has not checked out any sneaker orders yet.</div>
            </div>
          `;
        } else {
          buyer.orders.forEach(ord => {
            const card = document.createElement('div');
            card.className = 'modal-order-card';

            const statusClass = ord.status === 'Delivered' ? 'seller' : (ord.status === 'Dispatched' ? 'buyer' : 'admin');

            let itemsHtml = '';
            (ord.items || []).forEach(it => {
              itemsHtml += `
                <div class="modal-sneaker-row">
                  <div class="modal-sneaker-left">
                    <img src="${it.image}" alt="${it.name}" class="modal-sneaker-thumb" onerror="this.src='https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80';" />
                    <div>
                      <div class="modal-sneaker-title">${it.name}</div>
                      <div class="modal-sneaker-meta">
                        <span>Brand: <strong>${it.brand || 'Sneaker'}</strong></span>
                        ${it.size ? `<span> · Size: <strong>${it.size}</strong></span>` : ''}
                        <span> · Qty: <strong>${it.quantity}</strong></span>
                      </div>
                    </div>
                  </div>
                  <div style="text-align:right;">
                    <div style="font-weight:800; font-size:14px; color:var(--admin-green);">₹${Number(it.subtotal || it.price).toLocaleString('en-IN')}</div>
                    <div style="font-size:11.5px; color:#64748b;">(₹${Number(it.price).toLocaleString('en-IN')} each)</div>
                  </div>
                </div>
              `;
            });

            card.innerHTML = `
              <div class="modal-order-card-header">
                <div>
                  <span style="font-weight:800; font-size:14px; color:var(--admin-text-dark);">Order #${ord.order_id}</span>
                  <span style="color:#64748b; font-size:12px; margin-left:8px;">${ord.date}</span>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <span class="role-pill ${statusClass}">${ord.status}</span>
                  <strong style="color:var(--admin-text-dark); font-size:14px;">Total: ₹${Number(ord.total).toLocaleString('en-IN')}</strong>
                </div>
              </div>
              <div style="margin-top:8px;">
                ${itemsHtml}
              </div>
            `;
            container.appendChild(card);
          });
        }
      }

      modal.classList.add('active');
    });
  }

  // --------------------------------------------------------------------------
  // 8. Seller Listed Shoes & Boutique Inspection Modal
  // --------------------------------------------------------------------------
  function initSellerInspectionModal() {
    const modal = document.getElementById('adminSellerShoesModal');
    if (!modal) return;

    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-inspect-seller');
      if (!btn) return;

      const sellerId = parseInt(btn.getAttribute('data-seller-id'), 10);
      const sellers = window.serverSellers || [];
      const seller = sellers.find(s => s.id === sellerId);

      if (!seller) {
        alert('Seller boutique details could not be found in active memory.');
        return;
      }

      // Populate Merchant Header
      const avatarEl = document.getElementById('sellerModalAvatar');
      const nameEl = document.getElementById('sellerModalName');
      const metaEl = document.getElementById('sellerModalMeta');

      if (avatarEl) avatarEl.textContent = (seller.name || 'SE').slice(0, 2).toUpperCase();
      if (nameEl) nameEl.textContent = `${seller.name} (${seller.boutique_name})`;
      if (metaEl) metaEl.textContent = `${seller.email} · Phone: ${seller.phone} · Authorized Merchant #${seller.id}`;

      // Populate Summary KPIs
      const shoesCountEl = document.getElementById('sellerModalShoesCount');
      const totalStockEl = document.getElementById('sellerModalTotalStock');
      const inventoryValEl = document.getElementById('sellerModalInventoryVal');
      const soldCountEl = document.getElementById('sellerModalSoldCount');

      if (shoesCountEl) shoesCountEl.textContent = seller.shoes_count || 0;
      if (totalStockEl) totalStockEl.textContent = `${seller.total_stock || 0} Pairs`;
      if (inventoryValEl) inventoryValEl.textContent = `₹${Number(seller.inventory_value || 0).toLocaleString('en-IN')}`;
      if (soldCountEl) soldCountEl.textContent = seller.sold_count || 0;

      // Storefront link
      const storeLink = document.getElementById('sellerModalStorefrontLink');
      if (storeLink) storeLink.href = `/en/shop/?shop=seller-${seller.id}`;

      // Populate Listed Shoes Container
      const container = document.getElementById('sellerModalShoesContainer');
      if (container) {
        container.innerHTML = '';

        if (!seller.shoes || seller.shoes.length === 0) {
          container.innerHTML = `
            <div style="text-align:center; padding:36px 20px; background:#faf8f4; border:1px dashed #e2ded5; border-radius:10px; color:#888d95;">
              <div style="font-weight:700; color:var(--admin-text-dark); font-size:14px;">No Shoes Listed Yet</div>
              <div style="font-size:12.5px; margin-top:4px;">This merchant has an active boutique account, but hasn't listed any sneaker inventory in the marketplace catalog yet.</div>
            </div>
          `;
        } else {
          seller.shoes.forEach(shoe => {
            const row = document.createElement('div');
            row.className = 'modal-sneaker-row';
            row.style.padding = '12px 14px';
            row.style.background = '#ffffff';
            row.style.border = '1px solid #f1ede6';
            row.style.borderRadius = '8px';
            row.style.marginBottom = '10px';

            const stockPill = shoe.stock > 5 
              ? `<span class="role-pill seller">Stock: ${shoe.stock}</span>` 
              : (shoe.stock > 0 
                ? `<span class="role-pill admin">Low: ${shoe.stock}</span>` 
                : `<span class="role-pill neutral" style="color:#ef4444;">Sold Out</span>`);

            row.innerHTML = `
              <div class="modal-sneaker-left">
                <img src="${shoe.image}" alt="${shoe.name}" class="modal-sneaker-thumb" onerror="this.src='https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80';" />
                <div>
                  <div class="modal-sneaker-title">${shoe.name}</div>
                  <div class="modal-sneaker-meta">
                    <span>Brand: <strong>${shoe.brand}</strong></span>
                    <span> · SKU: <strong>${shoe.sku}</strong></span>
                    <span> · Sizes: <strong>${shoe.sizes || 'All Sizes'}</strong></span>
                  </div>
                </div>
              </div>
              <div style="display:flex; align-items:center; gap:12px;">
                ${stockPill}
                <div style="font-weight:800; font-size:15px; color:var(--admin-green);">₹${Number(shoe.price).toLocaleString('en-IN')}</div>
                <a href="/en/product/?id=db-${shoe.id}" target="_blank" class="btn-table-action" style="font-size:11.5px; padding:4px 9px;">
                  View ↗
                </a>
                <a href="/admin/seller/shoe/${shoe.id}/change/" target="_blank" class="btn-table-action" style="font-size:11.5px; padding:4px 9px;">
                  Edit
                </a>
              </div>
            `;
            container.appendChild(row);
          });
        }
      }

      modal.classList.add('active');
    });
  }

  // --------------------------------------------------------------------------
  // 9. Order Invoice & Line Items Inspection Modal
  // --------------------------------------------------------------------------
  function initOrderInspectionModal() {
    const modal = document.getElementById('adminOrderInvoiceModal');
    if (!modal) return;

    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-inspect-order');
      if (!btn) return;

      const orderIdStr = String(btn.getAttribute('data-order-id') || '').replace('#', '').trim().toLowerCase();
      const orders = window.serverOrders || [];
      const ord = orders.find(o =>
        String(o.order_id || '').replace('#', '').trim().toLowerCase() === orderIdStr ||
        String(o.id || '').trim().toLowerCase() === orderIdStr
      );

      if (!ord) {
        alert('Order record could not be found in active memory.');
        return;
      }

      // Title & KPIs
      const titleEl = document.getElementById('orderModalTitle');
      const totalEl = document.getElementById('orderModalTotal');
      const paymentEl = document.getElementById('orderModalPayment');
      const statusEl = document.getElementById('orderModalStatus');
      const dateEl = document.getElementById('orderModalDate');

      if (titleEl) titleEl.textContent = `Order #${ord.order_id} · Tax Invoice`;
      if (totalEl) totalEl.textContent = `₹${Number(ord.total).toLocaleString('en-IN')}`;
      if (paymentEl) paymentEl.textContent = `${ord.payment_method} (${ord.payment_status || 'Paid'})`;
      if (statusEl) statusEl.textContent = ord.status;
      if (dateEl) dateEl.textContent = ord.date;

      // Customer details
      const custName = document.getElementById('orderModalCustomerName');
      const custPhone = document.getElementById('orderModalCustomerPhone');
      const custEmail = document.getElementById('orderModalCustomerEmail');
      const custAddr = document.getElementById('orderModalCustomerAddress');

      if (custName) custName.textContent = ord.full_name;
      if (custPhone) custPhone.textContent = ord.phone || 'Not provided';
      if (custEmail) custEmail.textContent = ord.email || '-';
      if (custAddr) custAddr.textContent = ord.full_address || `${ord.address_line}, ${ord.city}, ${ord.state} - ${ord.pincode}`;

      // Django Admin Link
      window._activeOrder = ord;

      // Line items container
      const container = document.getElementById('orderModalItemsContainer');
      if (container) {
        container.innerHTML = '';
        (ord.items || []).forEach(it => {
          const row = document.createElement('div');
          row.className = 'modal-sneaker-row';
          row.style.padding = '12px 14px';
          row.style.background = '#ffffff';
          row.style.border = '1px solid #f1ede6';
          row.style.borderRadius = '8px';
          row.style.marginBottom = '10px';

          row.innerHTML = `
            <div class="modal-sneaker-left">
              <img src="${it.image}" alt="${it.name}" class="modal-sneaker-thumb" onerror="this.src='https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80';" />
              <div>
                <div class="modal-sneaker-title">${it.name}</div>
                <div class="modal-sneaker-meta">
                  <span>Brand: <strong>${it.brand || 'Sneaker'}</strong></span>
                  ${it.size ? `<span> · Size: <strong>${it.size}</strong></span>` : ''}
                  <span> · Qty: <strong>${it.quantity}</strong></span>
                </div>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:800; font-size:15px; color:var(--admin-green);">₹${Number(it.subtotal || (it.price * it.quantity)).toLocaleString('en-IN')}</div>
              <div style="font-size:11.5px; color:#64748b;">(₹${Number(it.price).toLocaleString('en-IN')} / pair)</div>
            </div>
          `;
          container.appendChild(row);
        });

        // Add Financial summary strip
        const summaryStrip = document.createElement('div');
        summaryStrip.style.cssText = 'background:#faf8f4; border:1px solid #e2ded5; border-radius:8px; padding:12px 16px; margin-top:14px; font-size:13px; display:flex; flex-direction:column; gap:6px;';
        summaryStrip.innerHTML = `
          <div style="display:flex; justify-content:space-between; color:#64748b;">
            <span>Subtotal</span>
            <span>₹${Number(ord.subtotal || ord.total).toLocaleString('en-IN')}</span>
          </div>
          <div style="display:flex; justify-content:space-between; color:#64748b;">
            <span>Shipping & Express Handling</span>
            <span>${ord.shipping > 0 ? '₹' + Number(ord.shipping).toLocaleString('en-IN') : 'FREE'}</span>
          </div>
          ${ord.discount > 0 ? `
          <div style="display:flex; justify-content:space-between; color:#10b981;">
            <span>Promotional Discount</span>
            <span>- ₹${Number(ord.discount).toLocaleString('en-IN')}</span>
          </div>` : ''}
          <div style="display:flex; justify-content:space-between; font-weight:800; font-size:15px; color:var(--admin-text-dark); border-top:1px dashed #e2ded5; padding-top:6px; margin-top:2px;">
            <span>Grand Total</span>
            <span style="color:var(--admin-green);">₹${Number(ord.total).toLocaleString('en-IN')}</span>
          </div>
        `;
        container.appendChild(summaryStrip);
      }

      modal.classList.add('active');
    });
  }

  // --------------------------------------------------------------------------
  // 10. Universal Modal Closer
  // --------------------------------------------------------------------------
  function initUniversalModalDismiss() {
    // 1. All [data-dismiss-modal] buttons
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-dismiss-modal]')) {
        const activeModal = e.target.closest('.admin-modal-backdrop');
        if (activeModal) {
          activeModal.classList.remove('active');
          activeModal.classList.remove('show');
        }
      }
    });

    // 2. Click outside modal box on backdrop
    document.addEventListener('click', function (e) {
      if (e.target.classList.contains('admin-modal-backdrop')) {
        e.target.classList.remove('active');
        e.target.classList.remove('show');
      }
    });

    // 3. ESC key
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        document.querySelectorAll('.admin-modal-backdrop').forEach(m => {
          m.classList.remove('active');
          m.classList.remove('show');
        });
      }
    });

    // 4. Strict Background Scroll Lock when any Modal is open
    function syncModalBodyScrollLock() {
      const anyOpen = Boolean(document.querySelector('.admin-modal-backdrop.show, .admin-modal-backdrop.active'));
      document.body.classList.toggle('admin-modal-open', anyOpen);
      const canvas = document.getElementById('appCanvas');
      if (canvas) {
        canvas.style.overflowY = anyOpen ? 'hidden' : '';
      }
    }

    const modalObserver = new MutationObserver(syncModalBodyScrollLock);
    document.querySelectorAll('.admin-modal-backdrop').forEach(m => {
      modalObserver.observe(m, { attributes: true, attributeFilter: ['class'] });
    });

    // Prevent wheel/touch scroll from chaining to background when modal is open
    window.addEventListener('wheel', function (e) {
      const openModal = document.querySelector('.admin-modal-backdrop.show, .admin-modal-backdrop.active');
      if (!openModal) return;

      // Allow scrolling inside scrollable modal body or textarea/select
      const scrollable = e.target.closest('.admin-modal-body, textarea, #reply-modal-original-body, #reply-modal-thread-list');
      if (!scrollable || !openModal.contains(scrollable)) {
        e.preventDefault();
        return;
      }

      const { scrollTop, scrollHeight, clientHeight } = scrollable;
      const deltaY = e.deltaY;
      const isAtTop = deltaY < 0 && scrollTop <= 0;
      const isAtBottom = deltaY > 0 && Math.ceil(scrollTop + clientHeight) >= scrollHeight;

      if (scrollHeight <= clientHeight || isAtTop || isAtBottom) {
        e.preventDefault();
      }
    }, { passive: false });

    window.addEventListener('touchmove', function (e) {
      const openModal = document.querySelector('.admin-modal-backdrop.show, .admin-modal-backdrop.active');
      if (!openModal) return;
      const scrollable = e.target.closest('.admin-modal-body, textarea, #reply-modal-original-body, #reply-modal-thread-list');
      if (!scrollable || !openModal.contains(scrollable)) {
        e.preventDefault();
      }
    }, { passive: false });

  }

  // --------------------------------------------------------------------------
  // Helper: CSRF Cookie Extraction
  // --------------------------------------------------------------------------
  function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
      const cookies = document.cookie.split(';');
      for (let i = 0; i < cookies.length; i++) {
        const cookie = cookies[i].trim();
        if (cookie.substring(0, name.length + 1) === (name + '=')) {
          cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
          break;
        }
      }
    }
    return cookieValue;
  }


  // --------------------------------------------------------------------------
  // Universal Modal & Confirmation Dialog Helpers (Top-Level Custom Admin Scope)
  // --------------------------------------------------------------------------
  function openModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) {
      m.classList.add('active');
      m.classList.add('show');
    }
  }

  function closeModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) {
      m.classList.remove('active');
      m.classList.remove('show');
    }
  }

  window.openAdminModal = openModal;
  window.closeAdminModal = closeModal;

  let pendingDeleteCallback = null;
  const confirmDeleteBtn = document.getElementById('btn-confirm-delete');
  const deleteTitle = document.getElementById('deleteModalTitle');
  const deleteMessage = document.getElementById('deleteModalMessage');
  const deleteModalHeader = document.getElementById('deleteModalHeader');
  const deleteModalIconWrap = document.getElementById('deleteModalIconWrap');
  const confirmDeleteBtnText = document.getElementById('confirmDeleteBtnText');
  const confirmDeleteBtnIcon = document.getElementById('confirmDeleteBtnIcon');

  function requestConfirmation(title, message, callback, options = {}) {
    if (deleteTitle) {
      deleteTitle.textContent = title;
      deleteTitle.style.color = options.danger ? '#b91c1c' : (options.primary ? '#0f172a' : (options.success ? '#15803d' : '#0f172a'));
    }
    if (deleteMessage) deleteMessage.textContent = message;
    if (deleteModalHeader) {
      deleteModalHeader.style.borderBottomColor = options.danger ? '#fee2e2' : (options.success ? '#dcfce7' : (options.primary ? '#e2e8f0' : '#fee2e2'));
    }

    if (deleteModalIconWrap) {
      if (options.icon === 'truck') {
        deleteModalIconWrap.style.background = '#eff6ff';
        deleteModalIconWrap.style.color = '#2563eb';
        deleteModalIconWrap.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="1" y="3" width="15" height="13" rx="2"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>';
      } else if (options.icon === 'check') {
        deleteModalIconWrap.style.background = '#f0fdf4';
        deleteModalIconWrap.style.color = '#16a34a';
        deleteModalIconWrap.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>';
      } else if (options.icon === 'dollar') {
        deleteModalIconWrap.style.background = '#ecfdf5';
        deleteModalIconWrap.style.color = '#059669';
        deleteModalIconWrap.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>';
      } else if (options.icon === 'cross') {
        deleteModalIconWrap.style.background = '#fef2f2';
        deleteModalIconWrap.style.color = '#dc2626';
        deleteModalIconWrap.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
      } else {
        deleteModalIconWrap.style.background = '#fef2f2';
        deleteModalIconWrap.style.color = '#dc2626';
        deleteModalIconWrap.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
      }
    }

    if (confirmDeleteBtn) {
      confirmDeleteBtn.className = options.btnClass || (options.danger ? 'btn-table-action danger' : (options.primary ? 'btn-table-action primary' : 'btn-table-action success'));
      const textSpan = document.getElementById('confirmDeleteBtnText') || confirmDeleteBtn.querySelector('span');
      if (textSpan) {
        textSpan.textContent = options.btnText || (options.danger ? 'Confirm Permanent Delete' : 'Confirm Action');
      } else {
        confirmDeleteBtn.textContent = options.btnText || 'Confirm Action';
      }
      const iconEl = document.getElementById('confirmDeleteBtnIcon') || confirmDeleteBtn.querySelector('svg');
      if (iconEl && options.icon === 'truck') {
        iconEl.innerHTML = '<rect x="1" y="3" width="15" height="13" rx="2"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle>';
      } else if (iconEl && (options.icon === 'check' || options.success)) {
        iconEl.innerHTML = '<polyline points="20 6 9 17 4 12"></polyline>';
      } else if (iconEl && options.icon === 'dollar') {
        iconEl.innerHTML = '<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>';
      } else if (iconEl && (options.icon === 'cross' || options.icon === 'close')) {
        iconEl.innerHTML = '<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>';
      } else if (iconEl) {
        iconEl.innerHTML = '<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>';
      }
    }

    pendingDeleteCallback = callback;
    openModal('adminDeleteConfirmModal');
  }

  function requestDeleteConfirmation(title, message, callback) {
    requestConfirmation(title, message, callback, { danger: true, btnText: 'Confirm Permanent Delete', icon: 'trash' });
  }

  window.requestAdminConfirmation = requestConfirmation;
  window.requestDeleteConfirmation = requestDeleteConfirmation;

  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener('click', function () {
      if (typeof pendingDeleteCallback === 'function') {
        confirmDeleteBtn.disabled = true;
        confirmDeleteBtn.style.opacity = '0.6';
        pendingDeleteCallback(function done() {
          confirmDeleteBtn.disabled = false;
          confirmDeleteBtn.style.opacity = '1';
          closeModal('adminDeleteConfirmModal');
          pendingDeleteCallback = null;
        });
      } else {
        closeModal('adminDeleteConfirmModal');
      }
    });
  }

  // --------------------------------------------------------------------------
  // 11. Master Custom Admin CRUD Operations (Insert, Update, Delete)
  // --------------------------------------------------------------------------
  function initAdminCrudOperations() {

    // ========================================================================
    // 1. SNEAKER CATALOG (INSERT, UPDATE, DELETE)
    // ========================================================================

    // Insert Shoe: Open Modal
    const btnOpenAddShoe = document.getElementById('btn-open-add-shoe');
    if (btnOpenAddShoe) {
      btnOpenAddShoe.addEventListener('click', function (e) {
        e.preventDefault();
        const form = document.getElementById('form-add-shoe');
        if (form) form.reset();
        openModal('adminAddShoeModal');
      });
    }

    // Insert Shoe: Form Submit
    const formAddShoe = document.getElementById('form-add-shoe');
    if (formAddShoe) {
      formAddShoe.addEventListener('submit', function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-add-shoe');
        if (btn) { btn.disabled = true; btn.textContent = 'Saving Sneaker...'; }

        const formData = new FormData(formAddShoe);
        const url = window.ADMIN_SHOE_CREATE_URL || '/api/admin/shoe/create/';

        fetch(url, {
          method: 'POST',
          headers: {
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: formData
        })
          .then(res => res.json())
          .then(data => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Save & Insert Sneaker</span>'; }
            if (data.success) {
              closeModal('adminAddShoeModal');
              notify(data.message || 'Sneaker created successfully');
              setTimeout(() => window.location.reload(), 800);
            } else {
              alert(data.error || 'Failed to add sneaker');
            }
          })
          .catch(err => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Save & Insert Sneaker</span>'; }
            console.error('Shoe insert error:', err);
            alert('Network error while creating sneaker.');
          });
      });
    }

    // Update Shoe: Open & Populate Modal
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-edit-shoe-trigger');
      if (btn) {
        e.preventDefault();
        const shoeId = btn.getAttribute('data-shoe-id');
        const shoes = window.serverShoes || [];
        const shoe = shoes.find(s => String(s.id) === String(shoeId));

        const editIdInput = document.getElementById('editShoeId');
        const editNameInput = document.getElementById('editShoeName');
        const editBrandInput = document.getElementById('editShoeBrand');
        const editCatSelect = document.getElementById('editShoeCategory');
        const editCondSelect = document.getElementById('editShoeCondition');
        const editPriceInput = document.getElementById('editShoePrice');
        const editRetailInput = document.getElementById('editShoeRetailPrice');
        const editStockInput = document.getElementById('editShoeStock');
        const editSizesInput = document.getElementById('editShoeSizes');
        const editSkuInput = document.getElementById('editShoeSku');
        const editImgUrlInput = document.getElementById('editShoeImageUrl');
        const editDescInput = document.getElementById('editShoeDescription');
        const editPubCheck = document.getElementById('editShoeIsPublished');
        const editTitle = document.getElementById('editShoeModalTitle');

        if (editIdInput) editIdInput.value = shoeId;
        if (editTitle) editTitle.textContent = `Edit Sneaker #${shoeId} - ${shoe ? shoe.name : ''}`;

        if (shoe) {
          if (editNameInput) editNameInput.value = shoe.name || '';
          if (editBrandInput) editBrandInput.value = shoe.brand || '';
          if (editCatSelect) editCatSelect.value = shoe.category || 'Sneakers';
          if (editCondSelect) editCondSelect.value = shoe.condition || 'New';
          if (editPriceInput) editPriceInput.value = shoe.price || '';
          if (editRetailInput) editRetailInput.value = shoe.retail_price || shoe.price || '';
          if (editStockInput) editStockInput.value = shoe.stock !== undefined ? shoe.stock : 1;
          if (editSizesInput) editSizesInput.value = shoe.sizes || 'UK 7, UK 8, UK 9, UK 10';
          if (editSkuInput) editSkuInput.value = shoe.sku || '';
          if (editImgUrlInput) editImgUrlInput.value = shoe.image || '';
          if (editDescInput) editDescInput.value = shoe.description || '';
          if (editPubCheck) editPubCheck.checked = Boolean(shoe.is_published);
        } else {
          const row = btn.closest('tr');
          if (row) {
            const rowName = row.querySelector('.user-row-name');
            if (rowName && editNameInput) editNameInput.value = rowName.textContent.trim();
          }
        }

        openModal('adminEditShoeModal');
      }
    });

    // Update Shoe: Form Submit
    const formEditShoe = document.getElementById('form-edit-shoe');
    if (formEditShoe) {
      formEditShoe.addEventListener('submit', function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-edit-shoe');
        if (btn) { btn.disabled = true; btn.textContent = 'Updating Sneaker...'; }

        const formData = new FormData(formEditShoe);
        const url = window.ADMIN_SHOE_UPDATE_URL || '/api/admin/shoe/update/';

        fetch(url, {
          method: 'POST',
          headers: {
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: formData
        })
          .then(res => res.json())
          .then(data => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update Sneaker Record</span>'; }
            if (data.success) {
              closeModal('adminEditShoeModal');
              notify(data.message || 'Sneaker updated successfully');
              setTimeout(() => window.location.reload(), 800);
            } else {
              alert(data.error || 'Failed to update sneaker');
            }
          })
          .catch(err => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update Sneaker Record</span>'; }
            console.error('Shoe update error:', err);
            alert('Network error while updating sneaker.');
          });
      });
    }

    // Delete Shoe: Confirm & Delete
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-delete-shoe-trigger');
      if (btn) {
        e.preventDefault();
        const shoeId = btn.getAttribute('data-shoe-id');
        const shoeName = btn.getAttribute('data-shoe-name') || `Sneaker #${shoeId}`;
        const row = btn.closest('tr');

        requestDeleteConfirmation(
          `Delete Sneaker #${shoeId}`,
          `Are you sure you want to permanently delete "${shoeName}" (ID #${shoeId}) from the product catalog? Historical customer orders will be safely preserved.`,
          function executeDelete(done) {
            const url = window.ADMIN_SHOE_DELETE_URL || '/api/admin/shoe/delete/';
            fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
              },
              body: JSON.stringify({ shoe_id: shoeId })
            })
              .then(res => res.json())
              .then(data => {
                done();
                if (data.success) {
                  if (row) {
                    row.style.transition = 'all 0.35s ease';
                    row.style.opacity = '0';
                    row.style.transform = 'scale(0.96)';
                    setTimeout(() => row.remove(), 380);
                  }
                  notify(data.message || `Sneaker #${shoeId} deleted successfully`);
                } else {
                  alert(data.error || 'Failed to delete sneaker');
                }
              })
              .catch(err => {
                done();
                console.error('Shoe delete error:', err);
                alert('Network error while deleting sneaker.');
              });
          }
        );
      }
    });

    // ========================================================================
    // 2. USER DIRECTORY: CUSTOMERS & MERCHANTS (INSERT, UPDATE, DELETE)
    // ========================================================================

    // Insert User: Open Modal with role preset
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-add-user-trigger');
      if (btn) {
        e.preventDefault();
        const defaultRole = btn.getAttribute('data-default-role') || 'buyer';
        const form = document.getElementById('form-add-user');
        if (form) form.reset();

        const roleSelect = document.getElementById('addUserRoleSelect');
        const boutiqueGroup = document.getElementById('addUserBoutiqueGroup');
        const modalTitle = document.getElementById('addUserModalTitle');

        if (roleSelect) roleSelect.value = defaultRole;
        if (boutiqueGroup) boutiqueGroup.style.display = defaultRole === 'seller' ? 'block' : 'none';
        if (modalTitle) {
          modalTitle.textContent = defaultRole === 'seller' ? 'Register New Merchant Boutique' : 'Create Customer Account';
        }

        openModal('adminAddUserModal');
      }
    });

    // Toggle boutique group based on role select
    const addUserRoleSelect = document.getElementById('addUserRoleSelect');
    if (addUserRoleSelect) {
      addUserRoleSelect.addEventListener('change', function () {
        const boutiqueGroup = document.getElementById('addUserBoutiqueGroup');
        if (boutiqueGroup) {
          boutiqueGroup.style.display = this.value === 'seller' ? 'block' : 'none';
        }
      });
    }

    // Insert User: Form Submit
    const formAddUser = document.getElementById('form-add-user');
    if (formAddUser) {
      formAddUser.addEventListener('submit', function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-add-user');
        if (btn) { btn.disabled = true; btn.textContent = 'Creating Account...'; }

        const formData = new FormData(formAddUser);
        const dataObj = Object.fromEntries(formData.entries());

        const nameVal = (dataObj.name || '').trim();
        const phoneVal = (dataObj.phone || '').trim();
        if (!/^[A-Za-z\s]{2,60}$/.test(nameVal)) {
          alert('Full Name must contain only letters and spaces (min. 2 characters).');
          if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Create Account</span>'; }
          return;
        }
        if (phoneVal && !/^[0-9]{10}$/.test(phoneVal)) {
          alert('Phone Number must be exactly 10 digits (numbers only).');
          if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Create Account</span>'; }
          return;
        }

        const url = window.ADMIN_USER_CREATE_URL || '/api/admin/user/create/';

        fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify(dataObj)
        })
          .then(res => res.json())
          .then(data => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Create Account</span>'; }
            if (data.success) {
              closeModal('adminAddUserModal');
              notify(data.message || 'User created successfully');
              setTimeout(() => window.location.reload(), 800);
            } else {
              alert(data.error || 'Failed to create user account');
            }
          })
          .catch(err => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Create Account</span>'; }
            console.error('User insert error:', err);
            alert('Network error while creating user account.');
          });
      });
    }

    // Update User: Open & Populate Modal
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-edit-user-trigger');
      if (btn) {
        e.preventDefault();
        const uid = btn.getAttribute('data-id');
        const name = btn.getAttribute('data-name') || '';
        const email = btn.getAttribute('data-email') || '';
        const phone = btn.getAttribute('data-phone') || '';
        const role = btn.getAttribute('data-role') || 'buyer';
        const address = btn.getAttribute('data-address') || '';

        const editId = document.getElementById('editUserId');
        const editName = document.getElementById('editUserName');
        const editEmail = document.getElementById('editUserEmail');
        const editPhone = document.getElementById('editUserPhone');
        const editRole = document.getElementById('editUserRole');
        const editAddress = document.getElementById('editUserAddress');
        const editPassword = document.getElementById('editUserPassword');
        const editTitle = document.getElementById('editUserModalTitle');

        if (editId) editId.value = uid;
        if (editName) editName.value = name;
        if (editEmail) editEmail.value = email;
        if (editPhone) editPhone.value = (phone !== 'None' && phone !== 'Not provided') ? phone : '';
        if (editRole) {
          const dynamicAdminOpt = editRole.querySelector('option[data-dynamic-admin="true"]');
          if (dynamicAdminOpt) dynamicAdminOpt.remove();

          if (role === 'admin') {
            const opt = document.createElement('option');
            opt.value = 'admin';
            opt.textContent = 'Administrator (System Protected)';
            opt.setAttribute('data-dynamic-admin', 'true');
            editRole.appendChild(opt);
            editRole.value = 'admin';
            editRole.disabled = true;
          } else {
            editRole.disabled = false;
            editRole.value = (role === 'seller') ? 'seller' : 'buyer';
          }
        }
        if (editAddress) editAddress.value = (address !== 'None') ? address : '';
        if (editPassword) editPassword.value = '';
        if (editTitle) editTitle.textContent = `Edit User Profile #${uid} - ${name}`;

        openModal('adminEditUserModal');
      }
    });

    // Update User: Form Submit
    const formEditUser = document.getElementById('form-edit-user');
    if (formEditUser) {
      formEditUser.addEventListener('submit', function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-edit-user');
        if (btn) { btn.disabled = true; btn.textContent = 'Updating Profile...'; }

        const formData = new FormData(formEditUser);
        const dataObj = Object.fromEntries(formData.entries());

        const nameVal = (dataObj.name || '').trim();
        const phoneVal = (dataObj.phone || '').trim();
        if (nameVal && !/^[A-Za-z\s]{2,60}$/.test(nameVal)) {
          alert('Full Name must contain only letters and spaces (min. 2 characters).');
          if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update User Profile</span>'; }
          return;
        }
        if (phoneVal && !/^[0-9]{10}$/.test(phoneVal)) {
          alert('Phone Number must be exactly 10 digits (numbers only).');
          if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update User Profile</span>'; }
          return;
        }

        const url = window.ADMIN_USER_UPDATE_URL || '/api/admin/user/update/';

        fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify(dataObj)
        })
          .then(res => res.json())
          .then(data => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update User Profile</span>'; }
            if (data.success) {
              closeModal('adminEditUserModal');
              notify(data.message || 'User profile updated successfully');
              setTimeout(() => window.location.reload(), 800);
            } else {
              alert(data.error || 'Failed to update user profile');
            }
          })
          .catch(err => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update User Profile</span>'; }
            console.error('User update error:', err);
            alert('Network error while updating user profile.');
          });
      });
    }

    // Delete User: Confirm & Delete
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-delete-user-trigger');
      if (btn) {
        e.preventDefault();
        const uid = btn.getAttribute('data-id');
        const uname = btn.getAttribute('data-name') || `User #${uid}`;
        const row = btn.closest('tr');

        requestDeleteConfirmation(
          `Delete User Account #${uid}`,
          `Are you sure you want to permanently delete user account "${uname}" (ID #${uid})? Past customer orders will remain intact with the customer name and contact details.`,
          function executeDelete(done) {
            const url = window.ADMIN_USER_DELETE_URL || '/api/admin/user/delete/';
            fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
              },
              body: JSON.stringify({ user_id: uid })
            })
              .then(res => res.json())
              .then(data => {
                done();
                if (data.success) {
                  if (row) {
                    row.style.transition = 'all 0.35s ease';
                    row.style.opacity = '0';
                    row.style.transform = 'scale(0.96)';
                    setTimeout(() => row.remove(), 380);
                  }
                  notify(data.message || `User #${uid} deleted successfully`);
                } else {
                  alert(data.error || 'Failed to delete user');
                }
              })
              .catch(err => {
                done();
                console.error('User delete error:', err);
                alert('Network error while deleting user.');
              });
          }
        );
      }
    });

    // ========================================================================
    // 3. PLATFORM ORDERS STREAM (INSERT, UPDATE, DELETE)
    // ========================================================================

    // Insert Order: Open Modal
    const btnOpenAddOrder = document.getElementById('btn-open-add-order');
    if (btnOpenAddOrder) {
      btnOpenAddOrder.addEventListener('click', function (e) {
        e.preventDefault();
        const form = document.getElementById('form-add-order');
        if (form) form.reset();
        openModal('adminAddOrderModal');
      });
    }

    // Insert Order: Form Submit
    const formAddOrder = document.getElementById('form-add-order');
    if (formAddOrder) {
      formAddOrder.addEventListener('submit', function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-add-order');
        if (btn) { btn.disabled = true; btn.textContent = 'Recording Order...'; }

        const formData = new FormData(formAddOrder);
        const dataObj = Object.fromEntries(formData.entries());

        const nameVal = (dataObj.full_name || '').trim();
        let phoneVal = (dataObj.phone || '').replace(/[^0-9]/g, '');
        if (phoneVal.length === 12 && phoneVal.startsWith('91')) phoneVal = phoneVal.slice(2);
        else if (phoneVal.length === 11 && phoneVal.startsWith('0')) phoneVal = phoneVal.slice(1);
        dataObj.phone = phoneVal;
        if (!/^[A-Za-z\s]{2,60}$/.test(nameVal)) {
          alert('Customer Name must contain only letters and spaces (min. 2 characters).');
          if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Create & Record Order</span>'; }
          return;
        }
        if (!/^[0-9]{10}$/.test(phoneVal)) {
          alert('Phone Number must be exactly 10 digits (numbers only).');
          if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Create & Record Order</span>'; }
          return;
        }

        const url = window.ADMIN_ORDER_CREATE_URL || '/api/admin/order/create/';

        fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify(dataObj)
        })
          .then(res => res.json())
          .then(data => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Create & Record Order</span>'; }
            if (data.success) {
              closeModal('adminAddOrderModal');
              notify(data.message || 'Order created successfully');
              setTimeout(() => window.location.reload(), 800);
            } else {
              alert(data.error || 'Failed to create order');
            }
          })
          .catch(err => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Create & Record Order</span>'; }
            console.error('Order insert error:', err);
            alert('Network error while recording order.');
          });
      });
    }

    // Update Order: Open & Populate Modal
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-edit-order-trigger');
      if (btn) {
        e.preventDefault();
        const orderId = String(btn.getAttribute('data-order-id') || '').replace('#', '').trim();
        const orders = window.serverOrders || [];
        const order = orders.find(o =>
          String(o.order_id || '').replace('#', '').trim().toLowerCase() === orderId.toLowerCase() ||
          String(o.id || '').trim() === orderId
        );

        const editIdInput = document.getElementById('editOrderId');
        const editNameInput = document.getElementById('editOrderName');
        const editEmailInput = document.getElementById('editOrderEmail');
        const editPhoneInput = document.getElementById('editOrderPhone');
        const editAddrInput = document.getElementById('editOrderAddressLine');
        const editCityInput = document.getElementById('editOrderCity');
        const editStateInput = document.getElementById('editOrderState');
        const editPinInput = document.getElementById('editOrderPincode');
        const editTotalInput = document.getElementById('editOrderTotal');
        const editMethodInput = document.getElementById('editOrderPaymentMethod');
        const editPayStatusSelect = document.getElementById('editOrderPaymentStatus');
        const editStatusSelect = document.getElementById('editOrderStatus');
        const editTitle = document.getElementById('editOrderModalTitle');

        if (editIdInput) editIdInput.value = orderId;
        if (editTitle) editTitle.textContent = `Edit Order #${orderId}`;

        if (order) {
          if (editNameInput) editNameInput.value = order.full_name || '';
          if (editEmailInput) editEmailInput.value = order.email || '';
          if (editPhoneInput) editPhoneInput.value = order.phone || '';
          if (editAddrInput) editAddrInput.value = order.address_line || '';
          if (editCityInput) editCityInput.value = order.city || 'Ahmedabad';
          if (editStateInput) editStateInput.value = order.state || 'Gujarat';
          if (editPinInput) editPinInput.value = order.pincode || '380015';
          if (editTotalInput) editTotalInput.value = order.total || '';
          if (editMethodInput) editMethodInput.value = order.payment_method || 'COD';
          if (editPayStatusSelect) editPayStatusSelect.value = order.payment_status || 'Pending';
          if (editStatusSelect) editStatusSelect.value = order.status || 'Confirmed';
        } else {
          const row = btn.closest('tr');
          if (row) {
            const rowName = row.querySelector('.user-row-name');
            if (rowName && editNameInput) editNameInput.value = rowName.textContent.trim();
            const rowStatusSelect = row.querySelector('.admin-order-status-select');
            if (rowStatusSelect && editStatusSelect) editStatusSelect.value = rowStatusSelect.value;
          }
        }

        openModal('adminEditOrderModal');
      }
    });

    // Update Order: Form Submit
    const formEditOrder = document.getElementById('form-edit-order');
    if (formEditOrder) {
      formEditOrder.addEventListener('submit', function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-edit-order');
        if (btn) { btn.disabled = true; btn.textContent = 'Updating Order...'; }

        const formData = new FormData(formEditOrder);
        const dataObj = Object.fromEntries(formData.entries());

        const nameVal = (dataObj.full_name || '').trim();
        let phoneVal = (dataObj.phone || '').replace(/[^0-9]/g, '');
        if (phoneVal.length === 12 && phoneVal.startsWith('91')) phoneVal = phoneVal.slice(2);
        else if (phoneVal.length === 11 && phoneVal.startsWith('0')) phoneVal = phoneVal.slice(1);
        if (phoneVal) dataObj.phone = phoneVal;
        if (nameVal && !/^[A-Za-z\s]{2,60}$/.test(nameVal)) {
          alert('Customer Name must contain only letters and spaces (min. 2 characters).');
          if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update Order Record</span>'; }
          return;
        }
        if (phoneVal && !/^[0-9]{10}$/.test(phoneVal)) {
          alert('Phone Number must be exactly 10 digits (numbers only).');
          if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update Order Record</span>'; }
          return;
        }

        const url = window.ADMIN_ORDER_UPDATE_URL || '/api/admin/order/update/';

        fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify(dataObj)
        })
          .then(res => res.json())
          .then(data => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update Order Record</span>'; }
            if (data.success) {
              closeModal('adminEditOrderModal');
              notify(data.message || 'Order updated successfully');
              setTimeout(() => window.location.reload(), 800);
            } else {
              alert(data.error || 'Failed to update order');
            }
          })
          .catch(err => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Update Order Record</span>'; }
            console.error('Order update error:', err);
            alert('Network error while updating order.');
          });
      });
    }

    // Delete Order: Confirm & Delete
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-delete-order-trigger');
      if (btn) {
        e.preventDefault();
        const orderId = btn.getAttribute('data-order-id');
        const row = btn.closest('tr');

        requestDeleteConfirmation(
          `Delete Order #${orderId}`,
          `Are you sure you want to permanently delete Order #${orderId} and its associated item records from the database?`,
          function executeDelete(done) {
            const url = window.ADMIN_ORDER_DELETE_URL || '/api/admin/order/delete/';
            fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
              },
              body: JSON.stringify({ order_id: orderId })
            })
              .then(res => res.json())
              .then(data => {
                done();
                if (data.success) {
                  if (row) {
                    row.style.transition = 'all 0.35s ease';
                    row.style.opacity = '0';
                    row.style.transform = 'scale(0.96)';
                    setTimeout(() => row.remove(), 380);
                  }
                  notify(data.message || `Order #${orderId} deleted successfully`);
                } else {
                  alert(data.error || 'Failed to delete order');
                }
              })
              .catch(err => {
                done();
                console.error('Order delete error:', err);
                alert('Network error while deleting order.');
              });
          }
        );
      }
    });

    // ========================================================================
    // 4. CUSTOMER INQUIRIES & CONCIERGE (REPLY & DELETE)
    // ========================================================================

    // Reply to Inquiry: Open Modal & Populate
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-reply-inquiry-trigger');
      if (btn) {
        e.preventDefault();
        const inquiryId = btn.getAttribute('data-inquiry-id');
        const inqList = window.serverInquiries || [];
        const inq = inqList.find(i => String(i.inquiry_id).toLowerCase() === String(inquiryId).toLowerCase() || String(i.id) === String(inquiryId));

        const row = btn.closest('tr.inquiry-row');

        // Customer Details
        const nameEl = document.getElementById('reply-modal-customer-name');
        const emailEl = document.getElementById('reply-modal-customer-email');
        const phoneEl = document.getElementById('reply-modal-customer-phone');
        const refEl = document.getElementById('reply-modal-ref-pill');
        const hiddenRef = document.getElementById('reply-inquiry-ref');
        const subjInput = document.getElementById('reply-inquiry-subject');
        const msgInput = document.getElementById('reply-inquiry-message');
        const statusSelect = document.getElementById('reply-inquiry-status');

        const buyerName = inq ? inq.buyer_name : (row ? row.querySelector('td:nth-child(2) div:first-child').textContent.trim() : 'Customer');
        const buyerEmail = inq ? inq.buyer_email : (row ? row.querySelector('td:nth-child(2) a').textContent.trim() : '');
        const buyerPhone = inq ? (inq.buyer_phone || 'Not provided') : 'Not provided';
        const inqRef = inq ? inq.inquiry_id : inquiryId;
        const subject = inq ? (inq.subject || 'General Inquiry') : 'General Inquiry';
        const originalMsg = inq ? inq.message : (row ? row.querySelector('td:nth-child(4) div').textContent.trim() : '');
        const inqDate = inq ? (inq.created_at || inq.date || '') : '';

        if (nameEl) nameEl.textContent = buyerName;
        if (emailEl) emailEl.innerHTML = `<a href="mailto:${buyerEmail}" style="color:var(--admin-green, #10b981); text-decoration:none;">${buyerEmail}</a>`;
        if (phoneEl) phoneEl.textContent = buyerPhone;
        if (refEl) refEl.textContent = `#${inqRef}`;
        if (hiddenRef) hiddenRef.value = inqRef;

        // Original Inquiry
        const origSubj = document.getElementById('reply-modal-original-subject');
        const origDate = document.getElementById('reply-modal-original-date');
        const origBody = document.getElementById('reply-modal-original-body');
        if (origSubj) origSubj.textContent = `Inquiry Subject: ${subject}`;
        if (origDate) origDate.textContent = inqDate;
        if (origBody) origBody.textContent = originalMsg;

        // Shoe Reference (if any)
        const shoeBox = document.getElementById('reply-modal-shoe-box');
        const shoeImg = document.getElementById('reply-modal-shoe-img');
        const shoeName = document.getElementById('reply-modal-shoe-name');
        if (inq && inq.shoe_name) {
          if (shoeBox) shoeBox.style.display = 'flex';
          if (shoeImg) shoeImg.src = inq.shoe_image || 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80';
          if (shoeName) shoeName.textContent = `${inq.shoe_brand ? inq.shoe_brand + ' ' : ''}${inq.shoe_name}`;
        } else {
          if (shoeBox) shoeBox.style.display = 'none';
        }

        // Previous Conversation Thread
        const threadBox = document.getElementById('reply-modal-thread-box');
        const threadList = document.getElementById('reply-modal-thread-list');
        if (threadList) {
          threadList.innerHTML = '';
          if (inq && inq.messages && inq.messages.length > 0) {
            inq.messages.forEach(m => {
              const div = document.createElement('div');
              div.className = 'inquiry-thread-message';
              div.innerHTML = `
                <div class="inquiry-thread-meta">
                  <strong style="color:var(--admin-text-dark);">${m.sender_name || 'Admin'}</strong>
                  <span>${m.date || ''}</span>
                </div>
                <div style="color:var(--admin-text-dark);">${m.message}</div>
              `;
              threadList.appendChild(div);
            });
            if (threadBox) threadBox.style.display = 'block';
          } else {
            if (threadBox) threadBox.style.display = 'none';
          }
        }

        // Prefill Subject
        if (subjInput) {
          subjInput.value = subject.toLowerCase().startsWith('re:') ? subject : `Re: ${subject}`;
        }

        // Clear textarea
        if (msgInput) {
          msgInput.value = '';
          setTimeout(() => msgInput.focus(), 150);
        }

        if (statusSelect) {
          statusSelect.value = 'Responded';
        }

        openModal('adminReplyInquiryModal');
      }
    });

    // Submit Reply Form
    const replyInquiryForm = document.getElementById('form-reply-inquiry');
    if (replyInquiryForm) {
      replyInquiryForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-submit-inquiry-reply');
        const inquiryId = document.getElementById('reply-inquiry-ref').value;
        const replyMsg = document.getElementById('reply-inquiry-message').value.trim();
        const subject = document.getElementById('reply-inquiry-subject').value.trim();
        const statusVal = document.getElementById('reply-inquiry-status').value;

        if (!replyMsg) {
          alert('Please enter your response message.');
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="spin">
              <line x1="12" y1="2" x2="12" y2="6"></line><line x1="12" y1="18" x2="12" y2="22"></line>
              <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
              <line x1="2" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="22" y2="12"></line>
              <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line>
            </svg>
            <span>Sending Email...</span>
          `;
        }

        const url = window.ADMIN_INQUIRY_REPLY_URL || '/api/admin/inquiry/reply/';
        fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify({
            inquiry_id: inquiryId,
            reply_message: replyMsg,
            subject: subject,
            status: statusVal
          })
        })
          .then(res => res.json())
          .then(data => {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerHTML = `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                <span>Send Reply via Email</span>
              `;
            }

            if (data.success) {
              closeModal('adminReplyInquiryModal');
              notify(data.message || 'Reply successfully sent to client via email!');

              // Update in-memory data
              const inqList = window.serverInquiries || [];
              const inq = inqList.find(i => String(i.inquiry_id).toLowerCase() === String(inquiryId).toLowerCase() || String(i.id) === String(inquiryId));
              if (inq) {
                inq.status = statusVal;
                if (!inq.messages) inq.messages = [];
                if (data.inquiry && data.inquiry.last_reply) {
                  inq.messages.push(data.inquiry.last_reply);
                }
              }

              // Update table row
              const row = document.querySelector(`tr.inquiry-row[data-inquiry-id="${inquiryId}"]`);
              if (row) {
                row.setAttribute('data-status', statusVal);
                const badge = row.querySelector(`#inq-badge-${inquiryId}`) || row.querySelector('.inq-status-pill');
                if (badge) {
                  badge.textContent = statusVal;
                  badge.className = `role-pill inq-status-pill inq-status-${statusVal.toLowerCase()}`;
                }
                const countEl = row.querySelector(`.inq-msg-count-${inquiryId}`);
                if (countEl) {
                  countEl.textContent = parseInt(countEl.textContent || '0') + 1;
                }
              }

              // Update KPI numbers
              const pendingKpi = document.getElementById('stat-pending-inquiries');
              const respondedKpi = document.getElementById('stat-responded-inquiries');
              const sidebarBadge = document.getElementById('sidebar-inquiries-badge');
              if (statusVal === 'Responded') {
                if (pendingKpi) {
                  const currentPending = Math.max(0, parseInt(pendingKpi.textContent || '1') - 1);
                  pendingKpi.textContent = currentPending;
                  if (sidebarBadge) {
                    sidebarBadge.textContent = currentPending;
                    sidebarBadge.style.display = currentPending > 0 ? '' : 'none';
                  }
                }
                if (respondedKpi) {
                  respondedKpi.textContent = parseInt(respondedKpi.textContent || '0') + 1;
                }
              }
            } else {
              alert(data.error || 'Failed to submit inquiry reply.');
            }
          })
          .catch(err => {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerHTML = `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                <span>Send Reply via Email</span>
              `;
            }
            console.error('Inquiry reply error:', err);
            alert('Network error while sending reply.');
          });
      });
    }

    // Delete Inquiry: Confirm & Execute
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-delete-inquiry-trigger');
      if (btn) {
        e.preventDefault();
        const inquiryId = btn.getAttribute('data-inquiry-id');
        const buyerName = btn.getAttribute('data-inquiry-name') || 'Customer';
        const row = btn.closest('tr');

        requestDeleteConfirmation(
          `Delete Inquiry #${inquiryId}`,
          `Are you sure you want to permanently delete Inquiry #${inquiryId} from ${buyerName} and all its conversation thread messages from the database?`,
          function executeDelete(done) {
            const url = window.ADMIN_INQUIRY_DELETE_URL || '/api/admin/inquiry/delete/';
            fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
              },
              body: JSON.stringify({ inquiry_id: inquiryId })
            })
              .then(res => res.json())
              .then(data => {
                done();
                if (data.success) {
                  if (row) {
                    row.style.transition = 'all 0.35s ease';
                    row.style.opacity = '0';
                    row.style.transform = 'scale(0.96)';
                    setTimeout(() => {
                      row.remove();
                      const remaining = document.querySelectorAll('#inquiries-tbody tr.inquiry-row').length;
                      if (remaining === 0) {
                        const tbody = document.getElementById('inquiries-tbody');
                        if (tbody) {
                          tbody.innerHTML = `
                            <tr id="inquiries-empty-row">
                              <td colspan="7" style="text-align:center; padding:50px 20px; color:var(--admin-text-muted);">
                                <div style="width:48px; height:48px; margin:0 auto 12px; border-radius:50%; background:var(--admin-bg-light); display:flex; align-items:center; justify-content:center;">
                                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                                  </svg>
                                </div>
                                <div style="font-weight:700; font-size:14px; color:var(--admin-text-dark); margin-bottom:4px;">No Contact Inquiries Yet</div>
                                <div style="font-size:12.5px;">Messages submitted by users on the Contact page will automatically appear here.</div>
                              </td>
                            </tr>
                          `;
                        }
                      }
                    }, 380);
                  }

                  // Update KPI
                  const totalKpi = document.getElementById('stat-total-inquiries');
                  if (totalKpi) {
                    totalKpi.textContent = Math.max(0, parseInt(totalKpi.textContent || '1') - 1);
                  }

                  notify(data.message || `Inquiry #${inquiryId} deleted successfully`);
                } else {
                  alert(data.error || 'Failed to delete inquiry');
                }
              })
              .catch(err => {
                done();
                console.error('Inquiry delete error:', err);
                alert('Network error while deleting inquiry.');
              });
          }
        );
      }
    });
  }

  // --------------------------------------------------------------------------
  // COUPONS & PROMO CODES MANAGEMENT CONTROLLER
  // --------------------------------------------------------------------------
  function initCouponManagement() {
    const couponTable = document.getElementById('coupons-table');
    const searchInput = document.getElementById('admin-coupon-search');
    const filterBtns = document.querySelectorAll('.filter-coupon-btn');
    const modal = document.getElementById('adminCouponModal');
    const form = document.getElementById('adminCouponForm');
    const btnOpenCreate = document.getElementById('btn-open-create-coupon');

    // 1. Search & Filter
    function filterCoupons() {
      const q = (searchInput ? searchInput.value : '').toLowerCase().trim();
      let activeFilter = 'all';
      filterBtns.forEach(b => {
        if (b.classList.contains('active')) activeFilter = b.getAttribute('data-filter') || 'all';
      });

      const rows = document.querySelectorAll('#coupons-tbody tr.coupon-row');
      let visibleCount = 0;

      rows.forEach(r => {
        const code = (r.getAttribute('data-code') || '').toLowerCase();
        const desc = (r.getAttribute('data-desc') || '').toLowerCase();
        const status = r.getAttribute('data-status') || 'active';

        const matchQuery = !q || code.includes(q) || desc.includes(q);
        const matchStatus = (activeFilter === 'all') || (status === activeFilter);

        if (matchQuery && matchStatus) {
          r.setAttribute('data-filtered-out', 'false');
          r.style.display = '';
          visibleCount++;
        } else {
          r.setAttribute('data-filtered-out', 'true');
          r.style.display = 'none';
        }
      });
      const pagEl = document.getElementById('coupons-pagination');
      if (pagEl && typeof pagEl._refreshPagination === 'function') pagEl._refreshPagination();
    }

    if (searchInput) {
      searchInput.addEventListener('input', filterCoupons);
    }

    filterBtns.forEach(btn => {
      btn.addEventListener('click', function () {
        filterBtns.forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        filterCoupons();
      });
    });

    // 2. Copy Code to Clipboard
    document.addEventListener('click', function (e) {
      const copyBtn = e.target.closest('.btn-copy-coupon-code');
      if (copyBtn) {
        e.preventDefault();
        const code = copyBtn.getAttribute('data-code');
        if (code) {
          navigator.clipboard.writeText(code).then(() => {
            notify(`Coupon code "${code}" copied to clipboard!`);
          }).catch(() => {
            notify(`Code: ${code}`);
          });
        }
      }
    });

    // 3. Open Create Modal
    if (btnOpenCreate && modal && form) {
      btnOpenCreate.addEventListener('click', function () {
        form.reset();
        document.getElementById('coupon-form-id').value = '';
        document.getElementById('couponModalTitle').textContent = 'Create Promotional Coupon';
        document.getElementById('coupon-submit-btn-text').textContent = 'Save Coupon';
        document.getElementById('coupon-form-active').checked = true;
        modal.classList.add('show');
      });
    }

    // 4. Open Edit Modal
    document.addEventListener('click', function (e) {
      const editBtn = e.target.closest('.btn-edit-coupon-trigger');
      if (editBtn && modal && form) {
        e.preventDefault();
        const row = editBtn.closest('tr.coupon-row');
        if (!row) return;

        const couponId = row.getAttribute('data-coupon-id');
        const code = row.getAttribute('data-code') || '';
        const desc = row.getAttribute('data-desc') || '';
        const percent = parseInt(row.getAttribute('data-percent') || '0');
        const flat = parseFloat(row.getAttribute('data-flat') || '0');
        const minVal = row.getAttribute('data-min') || '0';
        const maxVal = row.getAttribute('data-max') || '';
        const limitVal = row.getAttribute('data-limit') || '1000';
        const status = row.getAttribute('data-status') || 'active';

        document.getElementById('coupon-form-id').value = couponId;
        document.getElementById('coupon-form-code').value = code;
        document.getElementById('coupon-form-desc').value = desc;

        const typeSelect = document.getElementById('coupon-form-type');
        const valInput = document.getElementById('coupon-form-val');
        if (percent > 0) {
          typeSelect.value = 'percent';
          valInput.value = percent;
        } else {
          typeSelect.value = 'flat';
          valInput.value = flat;
        }

        document.getElementById('coupon-form-min').value = minVal && minVal !== '0' ? minVal : '';
        document.getElementById('coupon-form-max').value = maxVal;
        document.getElementById('coupon-form-limit').value = limitVal;
        document.getElementById('coupon-form-active').checked = (status === 'active');

        document.getElementById('couponModalTitle').textContent = `Edit Coupon #${code}`;
        document.getElementById('coupon-submit-btn-text').textContent = 'Update Coupon';
        modal.classList.add('show');
      }
    });

    // 5. Submit Create / Update Form
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-submit-coupon');
        const originalText = document.getElementById('coupon-submit-btn-text').textContent;

        const couponId = document.getElementById('coupon-form-id').value;
        const isEdit = !!couponId;
        const targetUrl = isEdit ? (window.ADMIN_COUPON_UPDATE_URL || '/api/admin/coupon/update/') : (window.ADMIN_COUPON_CREATE_URL || '/api/admin/coupon/create/');

        const payload = {
          code: document.getElementById('coupon-form-code').value.trim().toUpperCase(),
          discount_type: document.getElementById('coupon-form-type').value,
          discount_val: document.getElementById('coupon-form-val').value,
          min_order_amount: document.getElementById('coupon-form-min').value || 0,
          max_discount: document.getElementById('coupon-form-max').value || null,
          usage_limit: document.getElementById('coupon-form-limit').value || 1000,
          description: document.getElementById('coupon-form-desc').value.trim(),
          is_active: document.getElementById('coupon-form-active').checked
        };

        if (isEdit) {
          payload.coupon_id = couponId;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          document.getElementById('coupon-submit-btn-text').textContent = 'Saving...';
        }

        fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify(payload)
        })
          .then(res => res.json())
          .then(data => {
            if (submitBtn) {
              submitBtn.disabled = false;
              document.getElementById('coupon-submit-btn-text').textContent = originalText;
            }

            if (data.success && data.coupon) {
              modal.classList.remove('show');
              notify(data.message || 'Coupon saved successfully!');

              const c = data.coupon;
              const tbody = document.getElementById('coupons-tbody');
              const emptyRow = document.getElementById('coupons-empty-row');
              if (emptyRow) emptyRow.remove();

              const discountOfferHtml = c.discountPercent > 0
                ? `<span class="role-pill green" style="font-weight:700;">${c.discountPercent}% OFF</span>`
                : (c.discountFlat > 0 ? `<span class="role-pill gold" style="font-weight:700;">₹${Math.round(c.discountFlat)} FLAT</span>` : `<span class="role-pill neutral">Custom</span>`);

              const minSpendText = c.minOrderAmount > 0 ? `Min ₹${Math.round(c.minOrderAmount)}` : 'No Min Spend';
              const maxDiscText = c.maxDiscount ? `Cap ₹${Math.round(c.maxDiscount)}` : 'No Cap';

              const statusClass = c.isActive ? 'seller' : 'neutral';
              const statusText = c.isActive ? 'Active' : 'Disabled';
              const toggleText = c.isActive ? 'Pause' : 'Activate';

              const rowHtml = `
                <td>
                  <div style="display:flex; align-items:center; gap:6px;">
                    <span class="role-pill admin" style="font-family:'IBM Plex Mono',monospace; font-size:12px; letter-spacing:0.6px; font-weight:700;">${c.code}</span>
                    <button type="button" class="btn-copy-coupon-code" data-code="${c.code}" title="Copy Code" style="background:none; border:none; color:#64748b; cursor:pointer; padding:2px; display:inline-flex;">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                    </button>
                  </div>
                  ${c.description ? `<div class="cell-secondary cell-ellipsis" style="max-width:230px;">${c.description}</div>` : ''}
                </td>
                <td>${discountOfferHtml}</td>
                <td>
                  <div class="cell-primary" style="font-size:12.5px;">${minSpendText}</div>
                  <div class="cell-secondary">${maxDiscText}</div>
                </td>
                <td>
                  <div class="cell-primary" style="font-size:12.5px;">0 <span class="cell-secondary">/ ${c.usage_limit || 1000}</span></div>
                </td>
                <td>
                  <span class="role-pill ${statusClass} coupon-status-pill">${statusText}</span>
                </td>
                <td style="text-align:right;">
                  <div class="cell-actions">
                    <button type="button" class="btn-table-action btn-toggle-coupon-status" data-coupon-id="${c.id}" data-active="${c.isActive ? 'true' : 'false'}">
                      <span>${toggleText}</span>
                    </button>
                    <button type="button" class="btn-table-action icon-only btn-edit-coupon-trigger" data-coupon-id="${c.id}" title="Edit Coupon">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button type="button" class="btn-table-action danger icon-only btn-delete-coupon-trigger" data-coupon-id="${c.id}" data-code="${c.code}" title="Delete Coupon">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                  </div>
                </td>
              `;

              let existingRow = document.querySelector(`tr.coupon-row[data-coupon-id="${c.id}"]`);
              if (existingRow) {
                existingRow.setAttribute('data-code', c.code);
                existingRow.setAttribute('data-status', c.isActive ? 'active' : 'disabled');
                existingRow.setAttribute('data-percent', c.discountPercent);
                existingRow.setAttribute('data-flat', c.discountFlat);
                existingRow.setAttribute('data-min', c.minOrderAmount);
                existingRow.setAttribute('data-max', c.maxDiscount || '');
                existingRow.setAttribute('data-desc', c.description || '');
                existingRow.innerHTML = rowHtml;
              } else {
                const newRow = document.createElement('tr');
                newRow.className = 'coupon-row';
                newRow.setAttribute('data-coupon-id', c.id);
                newRow.setAttribute('data-code', c.code);
                newRow.setAttribute('data-status', c.isActive ? 'active' : 'disabled');
                newRow.setAttribute('data-percent', c.discountPercent);
                newRow.setAttribute('data-flat', c.discountFlat);
                newRow.setAttribute('data-min', c.minOrderAmount);
                newRow.setAttribute('data-max', c.maxDiscount || '');
                newRow.setAttribute('data-desc', c.description || '');
                newRow.innerHTML = rowHtml;
                if (tbody) tbody.prepend(newRow);

                // Update total KPI
                const totalKpi = document.getElementById('stat-total-coupons');
                if (totalKpi) totalKpi.textContent = parseInt(totalKpi.textContent || '0') + 1;
              }

              // Update active badge
              const activeCount = document.querySelectorAll('tr.coupon-row[data-status="active"]').length;
              const activeKpi = document.getElementById('stat-active-coupons');
              if (activeKpi) activeKpi.textContent = activeCount;
              const sidebarBadge = document.getElementById('sidebar-coupons-badge');
              if (sidebarBadge) sidebarBadge.textContent = activeCount;
            } else {
              alert(data.error || 'Failed to save coupon.');
            }
          })
          .catch(err => {
            if (submitBtn) {
              submitBtn.disabled = false;
              document.getElementById('coupon-submit-btn-text').textContent = originalText;
            }
            console.error('Coupon save error:', err);
            alert('Network error while saving coupon.');
          });
      });
    }

    // 6. Toggle Active/Disabled Status
    document.addEventListener('click', function (e) {
      const toggleBtn = e.target.closest('.btn-toggle-coupon-status');
      if (toggleBtn) {
        e.preventDefault();
        const couponId = toggleBtn.getAttribute('data-coupon-id');
        const currentActive = toggleBtn.getAttribute('data-active') === 'true';
        const newActive = !currentActive;
        const row = toggleBtn.closest('tr.coupon-row');

        toggleBtn.disabled = true;
        fetch(window.ADMIN_COUPON_UPDATE_URL || '/api/admin/coupon/update/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify({
            coupon_id: couponId,
            is_active: newActive
          })
        })
          .then(res => res.json())
          .then(data => {
            toggleBtn.disabled = false;
            if (data.success && data.coupon) {
              toggleBtn.setAttribute('data-active', data.coupon.isActive ? 'true' : 'false');
              toggleBtn.querySelector('span').textContent = data.coupon.isActive ? 'Pause' : 'Activate';

              if (row) {
                row.setAttribute('data-status', data.coupon.isActive ? 'active' : 'disabled');
                const pill = row.querySelector('.coupon-status-pill');
                if (pill) {
                  pill.className = `role-pill ${data.coupon.isActive ? 'seller' : 'neutral'} coupon-status-pill`;
                  pill.textContent = data.coupon.isActive ? 'Active' : 'Disabled';
                }
              }

              const activeCount = document.querySelectorAll('tr.coupon-row[data-status="active"]').length;
              const activeKpi = document.getElementById('stat-active-coupons');
              if (activeKpi) activeKpi.textContent = activeCount;
              const sidebarBadge = document.getElementById('sidebar-coupons-badge');
              if (sidebarBadge) sidebarBadge.textContent = activeCount;

              notify(`Coupon "${data.coupon.code}" is now ${data.coupon.isActive ? 'Active' : 'Disabled'}.`);
            } else {
              alert(data.error || 'Failed to update status.');
            }
          })
          .catch(err => {
            toggleBtn.disabled = false;
            console.error('Coupon toggle error:', err);
            alert('Network error while updating coupon status.');
          });
      }
    });

    // 7. Delete Coupon
    document.addEventListener('click', function (e) {
      const deleteBtn = e.target.closest('.btn-delete-coupon-trigger');
      if (deleteBtn) {
        e.preventDefault();
        const couponId = deleteBtn.getAttribute('data-coupon-id');
        const code = deleteBtn.getAttribute('data-code') || 'Coupon';
        const row = deleteBtn.closest('tr.coupon-row');

        requestDeleteConfirmation(
          `Delete Coupon "${code}"`,
          `Are you sure you want to permanently delete promotional coupon "${code}" from the database? Buyers will no longer be able to redeem this code at checkout.`,
          function executeDelete(done) {
            fetch(window.ADMIN_COUPON_DELETE_URL || '/api/admin/coupon/delete/', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
              },
              body: JSON.stringify({ coupon_id: couponId })
            })
              .then(res => res.json())
              .then(data => {
                done();
                if (data.success) {
                  if (row) {
                    row.style.transition = 'all 0.35s ease';
                    row.style.opacity = '0';
                    row.style.transform = 'scale(0.96)';
                    setTimeout(() => {
                      row.remove();
                      const remaining = document.querySelectorAll('#coupons-tbody tr.coupon-row').length;
                      if (remaining === 0) {
                        const tbody = document.getElementById('coupons-tbody');
                        if (tbody) {
                          tbody.innerHTML = `
                            <tr id="coupons-empty-row">
                              <td colspan="7" style="text-align:center; padding:50px 20px; color:var(--admin-text-muted);">
                                <div style="font-weight:700; font-size:14px; color:var(--admin-text-dark); margin-bottom:4px;">No Coupons Configured Yet</div>
                                <div style="font-size:12.5px;">Click "Generate New Coupon" above to launch a promotion.</div>
                              </td>
                            </tr>
                          `;
                        }
                      }
                    }, 380);
                  }

                  const totalKpi = document.getElementById('stat-total-coupons');
                  if (totalKpi) totalKpi.textContent = Math.max(0, parseInt(totalKpi.textContent || '1') - 1);

                  const activeCount = document.querySelectorAll('tr.coupon-row[data-status="active"]').length;
                  const activeKpi = document.getElementById('stat-active-coupons');
                  if (activeKpi) activeKpi.textContent = activeCount;
                  const sidebarBadge = document.getElementById('sidebar-coupons-badge');
                  if (sidebarBadge) sidebarBadge.textContent = activeCount;

                  notify(data.message || `Coupon "${code}" deleted permanently.`);
                } else {
                  alert(data.error || 'Failed to delete coupon.');
                }
              })
              .catch(err => {
                done();
                console.error('Coupon delete error:', err);
                alert('Network error while deleting coupon.');
              });
          }
        );
      }
    });
  }
  // --------------------------------------------------------------------------
  // REVIEWS & RATINGS MODERATION CONTROLLER
  // --------------------------------------------------------------------------
  function initReviewManagement() {
    const searchInput = document.getElementById('admin-review-search');
    const filterBtns = document.querySelectorAll('.filter-review-btn');

    // 1. Search & Filter Reviews
    function filterReviews() {
      const q = (searchInput ? searchInput.value : '').toLowerCase().trim();
      let activeFilter = 'all';
      filterBtns.forEach(b => {
        if (b.classList.contains('active')) activeFilter = b.getAttribute('data-filter') || 'all';
      });

      const rows = document.querySelectorAll('#reviews-tbody tr.review-row');

      rows.forEach(r => {
        const user = (r.getAttribute('data-user') || '').toLowerCase();
        const shoe = (r.getAttribute('data-shoe') || '').toLowerCase();
        const comment = (r.getAttribute('data-comment') || '').toLowerCase();
        const title = (r.getAttribute('data-title') || '').toLowerCase();
        const rating = parseInt(r.getAttribute('data-rating') || '5');
        const isVerified = (r.getAttribute('data-verified') === 'true');

        const matchQuery = !q || user.includes(q) || shoe.includes(q) || comment.includes(q) || title.includes(q);

        let matchFilter = true;
        if (activeFilter === '5') {
          matchFilter = (rating === 5);
        } else if (activeFilter === '4') {
          matchFilter = (rating === 4);
        } else if (activeFilter === 'low') {
          matchFilter = (rating <= 3);
        } else if (activeFilter === 'verified') {
          matchFilter = isVerified;
        }

        if (matchQuery && matchFilter) {
          r.setAttribute('data-filtered-out', 'false');
          r.style.display = '';
        } else {
          r.setAttribute('data-filtered-out', 'true');
          r.style.display = 'none';
        }
      });
      const pagEl = document.getElementById('reviews-pagination');
      if (pagEl && typeof pagEl._refreshPagination === 'function') pagEl._refreshPagination();
    }

    if (searchInput) {
      searchInput.addEventListener('input', filterReviews);
    }

    filterBtns.forEach(btn => {
      btn.addEventListener('click', function () {
        filterBtns.forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        filterReviews();
      });
    });

    // 2. Toggle Verified Purchase Status
    document.addEventListener('click', function (e) {
      const toggleBtn = e.target.closest('.btn-toggle-review-verified');
      if (toggleBtn) {
        e.preventDefault();
        const reviewId = toggleBtn.getAttribute('data-review-id');
        const currentVerified = toggleBtn.getAttribute('data-verified') === 'true';
        const newVerified = !currentVerified;
        const row = toggleBtn.closest('tr.review-row');

        toggleBtn.disabled = true;
        fetch(window.ADMIN_REVIEW_TOGGLE_VERIFIED_URL || '/api/admin/review/toggle-verified/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify({
            review_id: reviewId,
            is_verified: newVerified
          })
        })
          .then(res => res.json())
          .then(data => {
            toggleBtn.disabled = false;
            if (data.success) {
              const isVer = data.is_verified;
              toggleBtn.setAttribute('data-verified', isVer ? 'true' : 'false');
              toggleBtn.querySelector('span').textContent = isVer ? 'Unverify' : 'Verify Buyer';

              if (row) {
                row.setAttribute('data-verified', isVer ? 'true' : 'false');
                const pill = row.querySelector('.review-verified-pill');
                if (pill) {
                  pill.className = `role-pill ${isVer ? 'seller' : 'neutral'} review-verified-pill`;
                  pill.textContent = isVer ? 'Verified Buyer' : 'Standard Review';
                }
              }

              // Update verified KPI
              const verifiedKpi = document.getElementById('stat-verified-reviews');
              if (verifiedKpi) {
                const currentCount = document.querySelectorAll('tr.review-row[data-verified="true"]').length;
                verifiedKpi.textContent = currentCount;
              }

              notify(data.message || `Review #${reviewId} verification updated.`);
            } else {
              alert(data.error || 'Failed to update review status.');
            }
          })
          .catch(err => {
            toggleBtn.disabled = false;
            console.error('Review toggle error:', err);
            alert('Network error while toggling review verification.');
          });
      }
    });

    // 3. Delete Review
    document.addEventListener('click', function (e) {
      const deleteBtn = e.target.closest('.btn-delete-review-trigger');
      if (deleteBtn) {
        e.preventDefault();
        const reviewId = deleteBtn.getAttribute('data-review-id');
        const reviewer = deleteBtn.getAttribute('data-reviewer') || 'Reviewer';
        const shoe = deleteBtn.getAttribute('data-shoe') || 'Sneaker';
        const row = deleteBtn.closest('tr.review-row');

        requestDeleteConfirmation(
          `Delete Review by ${reviewer}`,
          `Are you sure you want to permanently delete ${reviewer}'s review on "${shoe}"? This rating will be removed from the sneaker's average score.`,
          function executeDelete(done) {
            fetch(window.ADMIN_REVIEW_DELETE_URL || '/api/admin/review/delete/', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
              },
              body: JSON.stringify({ review_id: reviewId })
            })
              .then(res => res.json())
              .then(data => {
                done();
                if (data.success) {
                  if (row) {
                    row.style.transition = 'all 0.35s ease';
                    row.style.opacity = '0';
                    row.style.transform = 'scale(0.96)';
                    setTimeout(() => {
                      row.remove();
                      const remaining = document.querySelectorAll('#reviews-tbody tr.review-row').length;
                      if (remaining === 0) {
                        const tbody = document.getElementById('reviews-tbody');
                        if (tbody) {
                          tbody.innerHTML = `
                            <tr id="reviews-empty-row">
                              <td colspan="6" style="text-align:center; padding:50px 20px; color:var(--admin-text-muted);">
                                <div style="font-weight:700; font-size:14px; color:var(--admin-text-dark); margin-bottom:4px;">No Reviews Found</div>
                                <div style="font-size:12.5px;">Customer feedback submitted on product pages will appear here.</div>
                              </td>
                            </tr>
                          `;
                        }
                      }
                    }, 380);
                  }

                  const totalKpi = document.getElementById('stat-total-reviews');
                  if (totalKpi) totalKpi.textContent = Math.max(0, parseInt(totalKpi.textContent || '1') - 1);

                  const sidebarBadge = document.getElementById('sidebar-reviews-badge');
                  if (sidebarBadge) sidebarBadge.textContent = Math.max(0, parseInt(sidebarBadge.textContent || '1') - 1);

                  notify(data.message || 'Review deleted successfully.');
                } else {
                  alert(data.error || 'Failed to delete review.');
                }
              })
              .catch(err => {
                done();
                console.error('Review delete error:', err);
                alert('Network error while deleting review.');
              });
          }
        );
      }
    });
  }
  // --------------------------------------------------------------------------
  // RETURNS, EXCHANGES & REFUNDS MANAGEMENT CONTROLLER
  // --------------------------------------------------------------------------
  function initReturnsManagement() {
    const searchInput = document.getElementById('admin-return-search');
    const filterBtns = document.querySelectorAll('.filter-return-btn');

    // 1. Search & Filter
    function filterReturns() {
      const q = (searchInput ? searchInput.value : '').toLowerCase().trim();
      let activeFilter = 'all';
      filterBtns.forEach(b => {
        if (b.classList.contains('active')) activeFilter = b.getAttribute('data-filter') || 'all';
      });

      const rows = document.querySelectorAll('#returns-tbody tr.return-row');

      rows.forEach(r => {
        const orderId = (r.getAttribute('data-order-id') || '').toLowerCase();
        const customer = (r.getAttribute('data-customer') || '').toLowerCase();
        const reason = (r.getAttribute('data-reason') || '').toLowerCase();
        const returnStatus = (r.getAttribute('data-return-status') || '').toLowerCase();
        const paymentStatus = (r.querySelector('.return-payment-pill') ? r.querySelector('.return-payment-pill').textContent : '').toLowerCase();

        const matchQuery = !q || orderId.includes(q) || customer.includes(q) || reason.includes(q);

        let matchFilter = true;
        if (activeFilter === 'requested') {
          matchFilter = returnStatus.includes('requested') && !returnStatus.includes('approved') && !returnStatus.includes('pickup');
        } else if (activeFilter === 'pickup') {
          matchFilter = returnStatus.includes('pickup');
        } else if (activeFilter === 'restocked') {
          matchFilter = returnStatus.includes('restocked');
        } else if (activeFilter === 'completed') {
          matchFilter = returnStatus.includes('completed') || paymentStatus.includes('refunded');
        }

        if (matchQuery && matchFilter) {
          r.setAttribute('data-filtered-out', 'false');
          r.style.display = '';
        } else {
          r.setAttribute('data-filtered-out', 'true');
          r.style.display = 'none';
        }
      });
      const pagEl = document.getElementById('returns-pagination');
      if (pagEl && typeof pagEl._refreshPagination === 'function') pagEl._refreshPagination();
    }

    if (searchInput) {
      searchInput.addEventListener('input', filterReturns);
    }

    filterBtns.forEach(btn => {
      btn.addEventListener('click', function () {
        filterBtns.forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        filterReturns();
      });
    });

    // 2. Return Actions Execution (Schedule Pickup, Approve & Restock, Process Refund, Reject)
    document.addEventListener('click', function (e) {
      const actionBtn = e.target.closest('.btn-return-action');
      if (actionBtn) {
        e.preventDefault();
        const orderId = actionBtn.getAttribute('data-order-id');
        const action = actionBtn.getAttribute('data-action');
        const row = actionBtn.closest('tr.return-row');

        let confirmTitle = '';
        let confirmMsg = '';
        let confirmOptions = {};

        if (action === 'schedule_pickup') {
          confirmTitle = `Schedule Reverse Pickup #${orderId}`;
          confirmMsg = `Dispatch BlueDart Reverse Logistics to pick up sneaker from customer's address for inspection? Customer will receive email with tracking number.`;
          confirmOptions = {
            primary: true,
            btnText: 'Schedule Reverse Pickup',
            btnClass: 'btn-table-action primary',
            icon: 'truck'
          };
        } else if (action === 'approve_restock') {
          confirmTitle = `Approve Return & Restock #${orderId}`;
          confirmMsg = `Verify that sneaker has passed authenticity & deadstock inspection, restore stock to catalog, and mark order as Returned?`;
          confirmOptions = {
            success: true,
            btnText: 'Approve & Restock Inventory',
            btnClass: 'btn-table-action success',
            icon: 'check'
          };
        } else if (action === 'process_refund') {
          confirmTitle = `Execute Gateway Refund #${orderId}`;
          confirmMsg = `Issue full payment refund to customer via payment gateway and complete this return ticket?`;
          confirmOptions = {
            success: true,
            btnText: 'Execute Gateway Refund',
            btnClass: 'btn-table-action success',
            icon: 'dollar'
          };
        } else if (action === 'reject_return') {
          confirmTitle = `Reject Return Request #${orderId}`;
          confirmMsg = `Reject this return request and revert order status to Delivered?`;
          confirmOptions = {
            danger: true,
            btnText: 'Reject Return Request',
            btnClass: 'btn-table-action danger',
            icon: 'cross'
          };
        }

        requestConfirmation(
          confirmTitle,
          confirmMsg,
          function executeReturnAction(done) {
            fetch(window.ADMIN_RETURN_ACTION_URL || '/api/admin/returns/action/', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
              },
              body: JSON.stringify({
                order_id: orderId,
                action: action
              })
            })
              .then(res => res.json())
              .then(data => {
                done();
                if (data.success && data.order) {
                  notify(data.message || 'Return action executed successfully!');

                  if (row) {
                    const retStatus = data.order.return_status || '';
                    const payStatus = data.order.payment_status || '';
                    row.setAttribute('data-return-status', retStatus);

                    // Update stage pill
                    const stagePill = row.querySelector('.return-stage-pill');
                    if (stagePill) {
                      if (retStatus === 'Pickup Scheduled') {
                        stagePill.className = 'role-pill buyer return-stage-pill';
                        stagePill.textContent = 'Pickup Scheduled';
                      } else if (retStatus === 'Approved & Restocked') {
                        stagePill.className = 'role-pill green return-stage-pill';
                        stagePill.textContent = 'Approved & Restocked';
                      } else if (retStatus === 'Completed') {
                        stagePill.className = 'role-pill seller return-stage-pill';
                        stagePill.textContent = 'Completed';
                      } else if (retStatus === 'Rejected') {
                        stagePill.className = 'role-pill neutral return-stage-pill';
                        stagePill.style.color = '#ef4444';
                        stagePill.style.borderColor = '#fca5a5';
                        stagePill.textContent = 'Rejected';
                      }
                    }

                    // Update payment pill
                    const payPill = row.querySelector('.return-payment-pill');
                    if (payPill) {
                      if (payStatus === 'Refunded') {
                        payPill.className = 'role-pill seller return-payment-pill';
                        payPill.textContent = 'Refunded';
                      } else if (payStatus === 'Refund Initiated') {
                        payPill.className = 'role-pill gold return-payment-pill';
                        payPill.textContent = 'Refund Initiated';
                      }
                    }

                    // Update action buttons inside row
                    const cellActions = row.querySelector('.cell-actions');
                    if (cellActions) {
                      if (action === 'schedule_pickup') {
                        const pBtn = cellActions.querySelector('.btn-return-action[data-action="schedule_pickup"]');
                        if (pBtn) pBtn.remove();
                      } else if (action === 'approve_restock') {
                        const pBtn = cellActions.querySelector('.btn-return-action[data-action="schedule_pickup"]');
                        if (pBtn) pBtn.remove();
                        const aBtn = cellActions.querySelector('.btn-return-action[data-action="approve_restock"]');
                        if (aBtn) aBtn.remove();
                      } else if (action === 'process_refund') {
                        const rBtn = cellActions.querySelector('.btn-return-action[data-action="process_refund"]');
                        if (rBtn) rBtn.remove();
                      } else if (action === 'reject_return' || retStatus === 'Completed' || retStatus === 'Rejected') {
                        cellActions.querySelectorAll('.btn-return-action').forEach(b => b.remove());
                      }
                    }
                  }

                  // Update sidebar badge & KPIs
                  setTimeout(() => {
                    const pendingCount = document.querySelectorAll('tr.return-row[data-return-status="Requested"]').length;
                    const badge = document.getElementById('sidebar-returns-badge');
                    if (badge) badge.textContent = pendingCount;
                    const pendingKpi = document.getElementById('stat-pending-returns');
                    if (pendingKpi) pendingKpi.textContent = pendingCount;
                  }, 100);
                } else {
                  alert(data.error || 'Failed to process return action.');
                }
              })
              .catch(err => {
                done();
                console.error('Return action error:', err);
                alert('Network error while executing return action.');
              });
          },
          confirmOptions
        );
      }
    });
  }
  // --------------------------------------------------------------------------
  // MERCHANT PAYOUTS & COMMISSION SETTLEMENT CONTROLLER
  // --------------------------------------------------------------------------
  function initPayoutsManagement() {
    const searchInput = document.getElementById('admin-payout-search');
    const filterBtns = document.querySelectorAll('.filter-payout-btn');
    const disburseModal = document.getElementById('adminDisburseModal');
    const disburseForm = document.getElementById('adminDisburseForm');
    const createModal = document.getElementById('adminCreatePayoutModal');
    const createForm = document.getElementById('adminCreatePayoutForm');
    const btnOpenCreate = document.getElementById('btn-open-create-payout');

    // 1. Search & Filter Payouts
    function filterPayouts() {
      const q = (searchInput ? searchInput.value : '').toLowerCase().trim();
      let activeFilter = 'all';
      filterBtns.forEach(b => {
        if (b.classList.contains('active')) activeFilter = b.getAttribute('data-filter') || 'all';
      });

      const rows = document.querySelectorAll('#payouts-tbody tr.payout-row');

      rows.forEach(r => {
        const payoutId = (r.getAttribute('data-payout-id') || '').toLowerCase();
        const shop = (r.getAttribute('data-shop') || '').toLowerCase();
        const seller = (r.getAttribute('data-seller') || '').toLowerCase();
        const dest = (r.getAttribute('data-dest') || '').toLowerCase();
        const utr = (r.getAttribute('data-utr') || '').toLowerCase();
        const status = r.getAttribute('data-status') || 'Pending';

        const matchQuery = !q || payoutId.includes(q) || shop.includes(q) || seller.includes(q) || dest.includes(q) || utr.includes(q);
        const matchFilter = (activeFilter === 'all') || (status === activeFilter);

        if (matchQuery && matchFilter) {
          r.setAttribute('data-filtered-out', 'false');
          r.style.display = '';
        } else {
          r.setAttribute('data-filtered-out', 'true');
          r.style.display = 'none';
        }
      });
      const pagEl = document.getElementById('payouts-pagination');
      if (pagEl && typeof pagEl._refreshPagination === 'function') pagEl._refreshPagination();
    }

    if (searchInput) {
      searchInput.addEventListener('input', filterPayouts);
    }

    filterBtns.forEach(btn => {
      btn.addEventListener('click', function () {
        filterBtns.forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        filterPayouts();
      });
    });

    // 2. Open Create Manual Payout Modal
    if (btnOpenCreate && createModal && createForm) {
      btnOpenCreate.addEventListener('click', function () {
        createForm.reset();
        createModal.classList.add('show');
      });
    }

    // 3. Submit Create Manual Payout
    if (createForm) {
      createForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-submit-create-payout');
        const payload = {
          action: 'create',
          seller_id: document.getElementById('manual-payout-seller').value,
          amount: document.getElementById('manual-payout-amt').value,
          payout_method: document.getElementById('manual-payout-method').value,
          destination_details: document.getElementById('manual-payout-dest').value.trim(),
          notes: document.getElementById('manual-payout-notes').value.trim(),
        };

        if (submitBtn) submitBtn.disabled = true;

        fetch(window.ADMIN_PAYOUT_ACTION_URL || '/api/admin/payouts/action/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify(payload)
        })
          .then(res => res.json())
          .then(data => {
            if (submitBtn) submitBtn.disabled = false;
            if (data.success && data.payout) {
              createModal.classList.remove('show');
              notify(data.message || 'Payout created successfully!');

              const p = data.payout;
              const tbody = document.getElementById('payouts-tbody');
              const emptyRow = document.getElementById('payouts-empty-row');
              if (emptyRow) emptyRow.remove();

              const newRow = document.createElement('tr');
              newRow.className = 'payout-row';
              newRow.setAttribute('data-payout-id', p.id);
              newRow.setAttribute('data-status', p.status || 'Pending');
              newRow.setAttribute('data-shop', p.shopName || '');
              newRow.setAttribute('data-seller', p.sellerName || '');
              newRow.setAttribute('data-dest', p.destination || '');
              newRow.setAttribute('data-utr', p.transactionRef || '');

              newRow.innerHTML = `
                <td>
                  <div class="cell-mono">#${p.id}</div>
                  <div class="cell-secondary">${p.requestedAt || 'Just now'}</div>
                </td>
                <td>
                  <div class="cell-primary cell-ellipsis" style="max-width:190px;">${p.shopName || 'Boutique'}</div>
                  <div class="cell-secondary">${p.sellerName || 'Merchant'}</div>
                </td>
                <td>
                  <div class="cell-primary">&#8377;${Math.round(p.amount || 0)}</div>
                  <div class="cell-secondary" style="color:#b45309;">Fee &#8377;${Math.round(p.platformFee || 0)}</div>
                </td>
                <td>
                  <div class="cell-primary" style="color:#15803d;">&#8377;${Math.round(p.netPayout || 0)}</div>
                  <div class="cell-secondary">${p.payoutMethod || 'Bank Transfer'}</div>
                </td>
                <td>
                  <div class="cell-secondary cell-ellipsis" style="max-width:200px; color:#334155;">${p.destination || 'Direct Bank Transfer'}</div>
                  <div class="cell-secondary" style="font-style:italic;">Pending UTR</div>
                </td>
                <td>
                  <span class="role-pill admin payout-status-pill">Pending</span>
                </td>
                <td style="text-align:right;">
                  <div class="cell-actions">
                    <button type="button" class="btn-table-action icon-only btn-payout-action" data-payout-id="${p.id}" data-action="approve" title="Approve">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
                    </button>
                    <button type="button" class="btn-table-action primary btn-open-disburse-modal" data-payout-id="${p.id}" data-shop="${p.shopName || 'Boutique'}" data-net="${Math.round(p.netPayout || 0)}"><span>Settle</span></button>
                    <button type="button" class="btn-table-action danger icon-only btn-payout-action" data-payout-id="${p.id}" data-action="reject" title="Reject">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                    <button type="button" class="btn-table-action danger icon-only btn-delete-payout-trigger" data-payout-id="${p.id}" title="Delete">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                  </div>
                </td>
              `;
              if (tbody) tbody.prepend(newRow);

              // Update pending KPI
              const pendingKpi = document.getElementById('stat-pending-payouts');
              if (pendingKpi) pendingKpi.textContent = parseInt(pendingKpi.textContent || '0') + 1;
              const sidebarBadge = document.getElementById('sidebar-payouts-badge');
              if (sidebarBadge) sidebarBadge.textContent = parseInt(sidebarBadge.textContent || '0') + 1;
            } else {
              alert(data.error || 'Failed to create payout ticket.');
            }
          })
          .catch(err => {
            if (submitBtn) submitBtn.disabled = false;
            console.error('Create payout error:', err);
            alert('Network error while initiating payout.');
          });
      });
    }

    // 4. Open Disburse Modal (to enter Bank UTR)
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-open-disburse-modal');
      if (btn && disburseModal) {
        e.preventDefault();
        const payoutId = btn.getAttribute('data-payout-id');
        const shopName = btn.getAttribute('data-shop') || 'Merchant';
        const netAmt = btn.getAttribute('data-net') || '0';

        document.getElementById('disburse-payout-id').value = payoutId;
        document.getElementById('disburse-shop-name').textContent = shopName;
        document.getElementById('disburse-net-amt').textContent = `₹${parseInt(netAmt).toLocaleString('en-IN')}`;
        document.getElementById('disburse-utr-input').value = `UTR${Math.floor(100000000000 + Math.random() * 900000000000)}`;

        disburseModal.classList.add('show');
      }
    });

    // 5. Submit Disburse Modal (completes payout with UTR)
    if (disburseForm) {
      disburseForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-submit-disburse');
        const payoutId = document.getElementById('disburse-payout-id').value;
        const utrVal = document.getElementById('disburse-utr-input').value.trim();

        if (submitBtn) submitBtn.disabled = true;

        fetch(window.ADMIN_PAYOUT_ACTION_URL || '/api/admin/payouts/action/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify({
            payout_id: payoutId,
            action: 'complete',
            transaction_ref: utrVal
          })
        })
          .then(res => res.json())
          .then(data => {
            if (submitBtn) submitBtn.disabled = false;
            if (data.success && data.payout) {
              disburseModal.classList.remove('show');
              notify(data.message || 'Payout settled successfully!');

              const row = document.querySelector(`tr.payout-row[data-payout-id="${payoutId}"]`);
              if (row) {
                row.setAttribute('data-status', 'Completed');
                row.setAttribute('data-utr', utrVal);

                const pill = row.querySelector('.payout-status-pill');
                if (pill) {
                  pill.className = 'role-pill seller payout-status-pill';
                  pill.textContent = 'Completed';
                }

                // Update Bank / UTR cell (column index 4)
                const bankUtrCell = row.children[4];
                if (bankUtrCell) {
                  const destText = row.getAttribute('data-dest') || 'Direct Bank Transfer (NEFT)';
                  bankUtrCell.innerHTML = `<div class="cell-secondary cell-ellipsis" style="max-width:200px; color:#334155;">${destText}</div><span class="cell-utr">${utrVal}</span>`;
                }

                // Hide Settle button
                const disburseBtn = row.querySelector('.btn-open-disburse-modal');
                if (disburseBtn) disburseBtn.remove();
                const approveBtn = row.querySelector('.btn-payout-action[data-action="approve"]');
                if (approveBtn) approveBtn.remove();
                const rejectBtn = row.querySelector('.btn-payout-action[data-action="reject"]');
                if (rejectBtn) rejectBtn.remove();
              }

              // Update KPIs
              const pendingCount = document.querySelectorAll('tr.payout-row[data-status="Pending"]').length;
              const pendingKpi = document.getElementById('stat-pending-payouts');
              if (pendingKpi) pendingKpi.textContent = pendingCount;
              const sidebarBadge = document.getElementById('sidebar-payouts-badge');
              if (sidebarBadge) sidebarBadge.textContent = pendingCount;
            } else {
              alert(data.error || 'Failed to complete payout.');
            }
          })
          .catch(err => {
            if (submitBtn) submitBtn.disabled = false;
            console.error('Disburse payout error:', err);
            alert('Network error while completing payout.');
          });
      });
    }

    // 6. Action buttons (Approve, Reject)
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-payout-action');
      if (btn) {
        e.preventDefault();
        const payoutId = btn.getAttribute('data-payout-id');
        const action = btn.getAttribute('data-action');
        const row = btn.closest('tr.payout-row');

        btn.disabled = true;
        fetch(window.ADMIN_PAYOUT_ACTION_URL || '/api/admin/payouts/action/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify({
            payout_id: payoutId,
            action: action
          })
        })
          .then(res => res.json())
          .then(data => {
            btn.disabled = false;
            if (data.success && data.payout) {
              notify(data.message || 'Payout status updated!');

              if (row) {
                row.setAttribute('data-status', data.payout.status);
                const pill = row.querySelector('.payout-status-pill');
                if (pill) {
                  if (data.payout.status === 'Processing') {
                    pill.className = 'role-pill buyer payout-status-pill';
                    pill.textContent = 'Processing';
                    btn.remove(); // remove Approve button
                  } else if (data.payout.status === 'Rejected') {
                    pill.className = 'role-pill neutral payout-status-pill';
                    pill.style.color = '#ef4444';
                    pill.style.borderColor = '#fca5a5';
                    pill.textContent = 'Rejected';
                    const settleBtn = row.querySelector('.btn-open-disburse-modal');
                    if (settleBtn) settleBtn.remove();
                    btn.remove();
                  }
                }
              }

              // Update KPIs
              const pendingCount = document.querySelectorAll('tr.payout-row[data-status="Pending"]').length;
              const pendingKpi = document.getElementById('stat-pending-payouts');
              if (pendingKpi) pendingKpi.textContent = pendingCount;
              const sidebarBadge = document.getElementById('sidebar-payouts-badge');
              if (sidebarBadge) sidebarBadge.textContent = pendingCount;
            } else {
              alert(data.error || 'Failed to execute action.');
            }
          })
          .catch(err => {
            btn.disabled = false;
            console.error('Payout action error:', err);
            alert('Network error while updating payout.');
          });
      }
    });

    // 7. Delete Payout Record
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.btn-delete-payout-trigger');
      if (btn) {
        e.preventDefault();
        const payoutId = btn.getAttribute('data-payout-id');
        const row = btn.closest('tr.payout-row');

        requestDeleteConfirmation(
          `Delete Payout #${payoutId}`,
          `Are you sure you want to permanently delete payout ticket #${payoutId} from the database?`,
          function executeDelete(done) {
            fetch(window.ADMIN_PAYOUT_DELETE_URL || '/api/admin/payouts/delete/', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
              },
              body: JSON.stringify({ payout_id: payoutId })
            })
              .then(res => res.json())
              .then(data => {
                done();
                if (data.success) {
                  if (row) {
                    row.style.transition = 'all 0.35s ease';
                    row.style.opacity = '0';
                    row.style.transform = 'scale(0.96)';
                    setTimeout(() => {
                      row.remove();
                      const remaining = document.querySelectorAll('#payouts-tbody tr.payout-row').length;
                      if (remaining === 0) {
                        const tbody = document.getElementById('payouts-tbody');
                        if (tbody) {
                          tbody.innerHTML = `
                            <tr id="payouts-empty-row">
                              <td colspan="8" style="text-align:center; padding:50px 20px; color:var(--admin-text-muted);">
                                <div style="font-weight:700; font-size:14px; color:var(--admin-text-dark); margin-bottom:4px;">No Vendor Payouts Yet</div>
                                <div style="font-size:12.5px;">Merchant payout requests will appear here for settlement and bank reconciliation.</div>
                              </td>
                            </tr>
                          `;
                        }
                      }
                    }, 380);
                  }

                  notify(data.message || 'Payout deleted.');
                } else {
                  alert(data.error || 'Failed to delete payout.');
                }
              })
              .catch(err => {
                done();
                console.error('Payout delete error:', err);
                alert('Network error while deleting payout.');
              });
          }
        );
      }
    });
  }

  // ====================================================================
  // 13. Step 5: Boutique Verification & Merchant SaaS Management (Vanilla JS)
  // ====================================================================
  function initMerchantSaaSManagement() {
    // 1-Click Verification Badge Toggle
    document.addEventListener('click', function(e) {
      const btn = e.target.closest('.btn-toggle-verify-badge');
      if (!btn) return;
      e.preventDefault();

      const shopId = btn.getAttribute('data-shop-id');
      const sellerId = btn.getAttribute('data-seller-id');
      const name = btn.getAttribute('data-name') || 'Merchant';

      btn.disabled = true;
      btn.style.opacity = '0.6';

      fetch('/api/admin/shop/toggle-verify/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken')
        },
        body: JSON.stringify({ shop_id: shopId, seller_id: sellerId })
      })
      .then(res => res.json())
      .then(resp => {
        btn.disabled = false;
        btn.style.opacity = '1';
        if (resp.success) {
          if (resp.is_verified) {
            btn.classList.remove('unverified');
            btn.classList.add('verified');
            btn.style.borderColor = '#10b981';
            btn.style.background = '#ecfdf5';
            btn.style.color = '#065f46';
            btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg><span class="verify-text">VERIFIED</span>';
            notify('Verified', resp.message || `${name} boutique verified!`);
          } else {
            btn.classList.remove('verified');
            btn.classList.add('unverified');
            btn.style.borderColor = '#cbd5e1';
            btn.style.background = '#f8fafc';
            btn.style.color = '#64748b';
            btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg><span class="verify-text">UNVERIFIED</span>';
            notify('Unverified', resp.message || `${name} boutique is now unverified.`);
          }
        } else {
          notify('Error', resp.error || 'Failed to update verification');
        }
      })
      .catch(err => {
        btn.disabled = false;
        btn.style.opacity = '1';
        console.error('Verification toggle error:', err);
        notify('Error', 'Server request failed');
      });
    });

    // Open SaaS Management Modal
    document.addEventListener('click', function(e) {
      const btn = e.target.closest('.btn-manage-saas-trigger');
      if (!btn) return;
      e.preventDefault();

      const shopId = btn.getAttribute('data-shop-id');
      const sellerId = btn.getAttribute('data-seller-id');
      const name = btn.getAttribute('data-name');
      const status = btn.getAttribute('data-status') || 'Active';
      const plan = (btn.getAttribute('data-plan') || 'starter').toLowerCase();

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || '';
      };

      setVal('saas-shop-id', shopId);
      setVal('saas-seller-id', sellerId);
      setVal('saas-boutique-name', name ? `${name}'s Footwear Boutique` : 'Merchant Store');
      setVal('saas-status-select', status);
      setVal('saas-plan-select', plan);

      const modal = document.getElementById('adminShopSaaSModal');
      if (modal) modal.classList.add('show');
    });

    // Save SaaS Plan & Status Form
    const saasForm = document.getElementById('adminShopSaaSForm');
    if (saasForm) {
      saasForm.addEventListener('submit', function(e) {
        e.preventDefault();
        const shopId = document.getElementById('saas-shop-id')?.value;
        const sellerId = document.getElementById('saas-seller-id')?.value;
        const status = document.getElementById('saas-status-select')?.value;
        const plan = document.getElementById('saas-plan-select')?.value;
        const submitBtn = document.getElementById('btn-save-saas-settings');

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Saving...';
        }

        fetch('/api/admin/shop/update-saas/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify({
            shop_id: shopId,
            seller_id: sellerId,
            status: status,
            subscription_plan: plan
          })
        })
        .then(res => res.json())
        .then(resp => {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save SaaS Settings';
          }
          if (resp.success) {
            notify('SaaS Updated', resp.message);
            const modal = document.getElementById('adminShopSaaSModal');
            if (modal) modal.classList.remove('show');

            if (sellerId) {
              const planTag = document.getElementById(`saas-plan-tag-${sellerId}`);
              const statusTag = document.getElementById(`saas-status-tag-${sellerId}`);
              if (planTag) planTag.textContent = (resp.subscription_plan || plan).toUpperCase();
              if (statusTag) {
                statusTag.textContent = `● ${resp.status || status}`;
                statusTag.style.color = (resp.status === 'Active' || status === 'Active') ? '#059669' : '#e11d48';
              }
            }
          } else {
            notify('Error', resp.error || 'Failed to update SaaS settings');
          }
        })
        .catch(err => {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save SaaS Settings';
          }
          console.error('SaaS update error:', err);
          notify('Error', 'Server request failed');
        });
      });
    }
  }

  window.closeAdminShopSaaSModal = function() {
    const modal = document.getElementById('adminShopSaaSModal');
    if (modal) modal.classList.remove('show');
  };

  // ====================================================================
  // 14. Step 6: Catalog Inline Restock & Low-Stock Filtering (Vanilla JS)
  // ====================================================================
  function initCatalogRestockAndAlerts() {
    // 1-Click Inline Restock (+5 / +10)
    document.addEventListener('click', function(e) {
      const btn = e.target.closest('.btn-inline-restock');
      if (!btn) return;
      e.preventDefault();

      const shoeId = btn.getAttribute('data-shoe-id');
      const qty = parseInt(btn.getAttribute('data-qty') || 5, 10);

      btn.disabled = true;
      btn.style.opacity = '0.5';

      fetch('/api/admin/shoe/quick-restock/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken')
        },
        body: JSON.stringify({ shoe_id: shoeId, quantity: qty })
      })
      .then(res => res.json())
      .then(resp => {
        btn.disabled = false;
        btn.style.opacity = '1';
        if (resp.success) {
          const newStock = resp.new_stock;
          const row = document.getElementById(`catalog-row-${shoeId}`);
          if (row) row.setAttribute('data-stock', newStock);

          const pillContainer = document.getElementById(`shoe-stock-pill-${shoeId}`);
          if (pillContainer) {
            if (newStock > 5) {
              pillContainer.innerHTML = `<span class="role-pill seller">In Stock (${newStock})</span>`;
            } else if (newStock > 0) {
              pillContainer.innerHTML = `<span class="role-pill admin" style="background:#fef3c7; color:#92400e; border-color:#fde68a;">Low Stock (${newStock})</span>`;
            } else {
              pillContainer.innerHTML = `<span class="role-pill neutral" style="color:#dc2626; background:#fee2e2; border-color:#fca5a5;">Sold Out (0)</span>`;
            }
          }

          const cell = document.getElementById(`shoe-stock-cell-${shoeId}`);
          if (cell) {
            cell.style.background = '#ecfdf5';
            setTimeout(() => { cell.style.background = ''; }, 1200);
          }

          notify('Restocked!', resp.message || `Added ${qty} pairs`);
        } else {
          notify('Error', resp.error || 'Failed to restock sneaker');
        }
      })
      .catch(err => {
        btn.disabled = false;
        btn.style.opacity = '1';
        console.error('Restock error:', err);
        notify('Error', 'Server restock failed');
      });
    });
  }

  // Stock Filter function
  window.filterCatalogByStock = function(mode) {
    const rows = document.querySelectorAll('.catalog-row');
    const btnAll = document.getElementById('btn-stock-filter-all');
    const btnLow = document.getElementById('btn-stock-filter-low');
    const btnOut = document.getElementById('btn-stock-filter-out');

    if (btnAll) btnAll.classList.toggle('active', mode === 'all');
    if (btnLow) btnLow.classList.toggle('active', mode === 'low');
    if (btnOut) btnOut.classList.toggle('active', mode === 'out');

    rows.forEach(row => {
      const stock = parseInt(row.getAttribute('data-stock') || '0', 10);
      if (mode === 'all') {
        row.removeAttribute('data-filtered-out');
        row.style.display = '';
      } else if (mode === 'low') {
        if (stock > 0 && stock <= 3) {
          row.removeAttribute('data-filtered-out');
          row.style.display = '';
        } else {
          row.setAttribute('data-filtered-out', 'true');
          row.style.display = 'none';
        }
      } else if (mode === 'out') {
        if (stock === 0) {
          row.removeAttribute('data-filtered-out');
          row.style.display = '';
        } else {
          row.setAttribute('data-filtered-out', 'true');
          row.style.display = 'none';
        }
      }
    });

    const catalogPag = document.getElementById('catalog-pagination');
    if (catalogPag && typeof catalogPag._refreshPagination === 'function') {
      catalogPag._refreshPagination();
    }
  };

  // Seamless Custom Modal Transitions (replacing raw links)
  document.addEventListener('click', function(e) {
    if (e.target.closest('#modal-custom-edit-user-btn')) {
      e.preventDefault();
      const u = window._activeProfileUser;
      if (!u) return;

      const profileModal = document.getElementById('adminUserModal');
      if (profileModal) profileModal.classList.remove('show');

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || '';
      };

      setVal('editUserId', u.id);
      setVal('editUserName', u.name);
      setVal('editUserEmail', u.email);
      setVal('editUserPhone', u.phone);
      setVal('editUserRole', u.role);
      setVal('editUserAddress', u.address);

      const editModal = document.getElementById('adminEditUserModal');
      if (editModal) editModal.classList.add('show');
    }

    if (e.target.closest('#buyerModalEditUserBtn')) {
      e.preventDefault();
      const b = window._activeBuyer;
      if (!b) return;

      const buyerModal = document.getElementById('adminBuyerOrdersModal');
      if (buyerModal) buyerModal.classList.remove('show');

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || '';
      };

      setVal('editUserId', b.id);
      setVal('editUserName', b.name);
      setVal('editUserEmail', b.email);
      setVal('editUserPhone', b.phone && b.phone !== 'Not provided' ? b.phone : '');
      setVal('editUserRole', b.role || 'buyer');
      setVal('editUserAddress', b.address || '');

      const editModal = document.getElementById('adminEditUserModal');
      if (editModal) editModal.classList.add('show');
    }

    if (e.target.closest('#orderModalEditOrderBtn')) {
      e.preventDefault();
      const ord = window._activeOrder;
      if (!ord) return;

      const invoiceModal = document.getElementById('adminOrderInvoiceModal');
      if (invoiceModal) invoiceModal.classList.remove('show');

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || '';
      };

      setVal('editOrderId', ord.order_id);
      setVal('editOrderName', ord.full_name);
      setVal('editOrderEmail', ord.email);
      setVal('editOrderPhone', ord.phone);
      setVal('editOrderAddressLine', ord.address_line);
      setVal('editOrderCity', ord.city);
      setVal('editOrderState', ord.state);
      setVal('editOrderPincode', ord.pincode);
      setVal('editOrderTotal', ord.total);
      setVal('editOrderStatus', ord.status);
      setVal('editOrderPaymentStatus', ord.payment_status);
      setVal('editOrderPaymentMethod', ord.payment_method);

      const editOrderModal = document.getElementById('adminEditOrderModal');
      if (editOrderModal) editOrderModal.classList.add('show');
    }
  });

  // ====================================================================
  // 15. Overview Analytics Date Range Filters (Today, 7D, 30D, Month, Year, Custom)
  // ====================================================================
  function initAnalyticsDateFilters() {
    const filterPills = document.querySelectorAll('.date-filter-pill');
    const customDateWrap = document.getElementById('custom-date-inputs');
    const startDateInput = document.getElementById('analytics-start-date');
    const endDateInput = document.getElementById('analytics-end-date');

    filterPills.forEach(pill => {
      pill.addEventListener('click', function() {
        filterPills.forEach(p => p.classList.remove('active'));
        this.classList.add('active');

        const range = this.getAttribute('data-range') || '30days';
        if (customDateWrap) {
          customDateWrap.style.display = (range === 'custom') ? 'inline-flex' : 'none';
        }

        applyDateRange(range);
      });
    });

    if (startDateInput && endDateInput) {
      [startDateInput, endDateInput].forEach(inp => {
        inp.addEventListener('change', function() {
          applyDateRange('custom');
        });
      });
    }

    function applyDateRange(range) {
      const cData = window.serverChartData || {};
      const revChart = Chart.getChart('platformRevenueChart');
      if (!revChart) return;

      let months = cData.months || ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
      let rev = [...(cData.revenue || [45000, 68000, 89000, 112000, 138000, 165000])];

      if (range === 'today') {
        months = ['00:00 - 06:00', '06:00 - 12:00', '12:00 - 18:00', '18:00 - 24:00'];
        const latest = rev[rev.length - 1] || 15000;
        rev = [Math.round(latest * 0.15), Math.round(latest * 0.35), Math.round(latest * 0.3), Math.round(latest * 0.2)];
      } else if (range === '7days') {
        months = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const avg = (rev[rev.length - 1] || 25000) / 7;
        rev = [Math.round(avg * 0.8), Math.round(avg * 0.9), Math.round(avg * 1.1), Math.round(avg * 1.0), Math.round(avg * 1.3), Math.round(avg * 1.5), Math.round(avg * 1.2)];
      } else if (range === '30days') {
        months = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
        const total = rev[rev.length - 1] || 80000;
        rev = [Math.round(total * 0.2), Math.round(total * 0.25), Math.round(total * 0.27), Math.round(total * 0.28)];
      } else if (range === 'thismonth') {
        months = ['Day 1-7', 'Day 8-14', 'Day 15-21', 'Day 22-28', 'Day 29+'];
        const total = rev[rev.length - 1] || 85000;
        rev = [Math.round(total * 0.18), Math.round(total * 0.22), Math.round(total * 0.24), Math.round(total * 0.22), Math.round(total * 0.14)];
      } else if (range === 'year') {
        months = ['Q1 (Jan-Mar)', 'Q2 (Apr-Jun)', 'Q3 (Jul-Sep)', 'Q4 (Oct-Dec)'];
        const total = rev.reduce((a, b) => a + b, 0) || 200000;
        rev = [Math.round(total * 0.18), Math.round(total * 0.24), Math.round(total * 0.28), Math.round(total * 0.3)];
      }

      revChart.data.labels = months;
      revChart.data.datasets[0].data = rev;
      revChart.update();

      notify('Analytics Updated', `Time range: ${range.toUpperCase()}`);
    }
  }

  // ====================================================================
  // 16. Universal Table Pagination Engine (Client-Side Real-Time)
  // ====================================================================
  function initTablePagination(tbodyId, paginationId, rowsPerPage = 10) {
    const tbody = document.getElementById(tbodyId);
    const paginationEl = document.getElementById(paginationId);
    if (!tbody || !paginationEl) return;

    let currentPage = 1;

    function renderPagination() {
      const allRows = Array.from(tbody.querySelectorAll('tr:not(#empty-row):not([id*="empty-row"])'));
      const visibleRows = allRows.filter(r => r.getAttribute('data-filtered-out') !== 'true');
      const totalRows = visibleRows.length;
      const totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));

      if (currentPage > totalPages) currentPage = totalPages;
      if (currentPage < 1) currentPage = 1;

      visibleRows.forEach((row, index) => {
        const startIndex = (currentPage - 1) * rowsPerPage;
        const endIndex = startIndex + rowsPerPage;
        if (index >= startIndex && index < endIndex) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });

      if (totalRows === 0) {
        paginationEl.innerHTML = `
          <div class="pagination-info">Showing <span class="pag-num">0</span> entries</div>
          <div class="pagination-controls"></div>
        `;
        return;
      }

      if (totalRows <= rowsPerPage) {
        paginationEl.innerHTML = `
          <div class="pagination-info">Showing all <span class="pag-num">${totalRows}</span> entries</div>
          <div class="pagination-controls">
            <button type="button" class="pagination-btn active" disabled>1</button>
          </div>
        `;
        return;
      }

      const startCount = (currentPage - 1) * rowsPerPage + 1;
      const endCount = Math.min(currentPage * rowsPerPage, totalRows);

      let buttonsHtml = `
        <button type="button" class="pagination-btn prev-btn" ${currentPage === 1 ? 'disabled' : ''} aria-label="Previous Page">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
          <span>Prev</span>
        </button>
      `;

      for (let p = 1; p <= totalPages; p++) {
        if (p === 1 || p === totalPages || (p >= currentPage - 1 && p <= currentPage + 1)) {
          buttonsHtml += `
            <button type="button" class="pagination-btn page-num-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">
              ${p}
            </button>
          `;
        } else if (p === currentPage - 2 || p === currentPage + 2) {
          buttonsHtml += `<span class="pagination-ellipsis">&bull;&bull;&bull;</span>`;
        }
      }

      buttonsHtml += `
        <button type="button" class="pagination-btn next-btn" ${currentPage === totalPages ? 'disabled' : ''} aria-label="Next Page">
          <span>Next</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
        </button>
      `;

      paginationEl.innerHTML = `
        <div class="pagination-info">Showing <span class="pag-num">${startCount}&ndash;${endCount}</span> of <span class="pag-num">${totalRows}</span> entries</div>
        <div class="pagination-controls">${buttonsHtml}</div>
      `;

      paginationEl.querySelectorAll('.page-num-btn').forEach(btn => {
        btn.addEventListener('click', function() {
          currentPage = parseInt(this.getAttribute('data-page'), 10);
          renderPagination();
        });
      });

      const prevBtn = paginationEl.querySelector('.prev-btn');
      if (prevBtn) {
        prevBtn.addEventListener('click', function() {
          if (currentPage > 1) {
            currentPage--;
            renderPagination();
          }
        });
      }

      const nextBtn = paginationEl.querySelector('.next-btn');
      if (nextBtn) {
        nextBtn.addEventListener('click', function() {
          if (currentPage < totalPages) {
            currentPage++;
            renderPagination();
          }
        });
      }
    }

    renderPagination();
    paginationEl._refreshPagination = function() {
      currentPage = 1;
      renderPagination();
    };
  }

  function initAllTablePaginations() {
    initTablePagination('customers-tbody', 'customers-pagination', 10);
    initTablePagination('sellers-tbody', 'sellers-pagination', 10);
    initTablePagination('orders-tbody', 'orders-pagination', 10);
    initTablePagination('catalog-tbody', 'catalog-pagination', 10);
    initTablePagination('coupons-tbody', 'coupons-pagination', 10);
    initTablePagination('inquiries-tbody', 'inquiries-pagination', 10);
    initTablePagination('reviews-tbody', 'reviews-pagination', 10);
    initTablePagination('returns-tbody', 'returns-pagination', 10);
    initTablePagination('payouts-tbody', 'payouts-pagination', 10);
  }

})();
