/**
 * TREADY SHOES - Shared Seller Suite Mobile UX Controller
 * Provides uniform mobile navigation drawer, strict background scroll lock,
 * and quick pill tabs across all Merchant Suite pages.
 */
(function () {
  "use strict";

  function initSellerMobileUI() {
    var sidebar = document.getElementById("appSidebar");
    var backdrop = document.getElementById("sidebarBackdrop");
    var mobileBtn = document.getElementById("dashMobileMenuBtn");

    // 1. Ensure sidebar has mobile close (X) button inside .sidebar-header
    if (sidebar) {
      var sidebarHeader = sidebar.querySelector(".sidebar-header");
      var closeBtn = document.getElementById("mobileSidebarCloseBtn");
      if (sidebarHeader && !closeBtn) {
        closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.id = "mobileSidebarCloseBtn";
        closeBtn.className = "mobile-sidebar-close-btn";
        closeBtn.setAttribute("aria-label", "Close Menu");
        closeBtn.style.display = "none";
        closeBtn.innerHTML = "&times;";
        sidebarHeader.appendChild(closeBtn);
      }

      // Bind unified mobile drawer + background scroll lock if not already managed
      if (mobileBtn && !window.__sellerDrawerHandled) {
        window.__sellerDrawerHandled = true;
        var savedScrollY = 0;

        var setDrawerLock = function (locked) {
          if (locked) {
            if (!document.body.classList.contains("drawer-scroll-locked")) {
              savedScrollY = window.scrollY || window.pageYOffset || 0;
              document.documentElement.classList.add("drawer-scroll-locked");
              document.body.classList.add("drawer-scroll-locked");
              document.body.style.position = "fixed";
              document.body.style.top = "-" + savedScrollY + "px";
              document.body.style.left = "0";
              document.body.style.right = "0";
              document.body.style.width = "100%";
            }
          } else {
            var wasLocked = document.body.classList.contains("drawer-scroll-locked");
            document.documentElement.classList.remove("drawer-scroll-locked");
            document.body.classList.remove("drawer-scroll-locked");
            document.body.style.position = "";
            document.body.style.top = "";
            document.body.style.left = "";
            document.body.style.right = "";
            document.body.style.width = "";
            if (wasLocked) window.scrollTo(0, savedScrollY);
          }
        };

        var closeDrawer = function () {
          sidebar.classList.remove("mobile-open");
          if (backdrop) {
            backdrop.classList.remove("show");
            backdrop.classList.remove("active");
          }
          setDrawerLock(false);
        };

        var openDrawer = function () {
          sidebar.classList.add("mobile-open");
          if (backdrop) {
            backdrop.classList.add("show");
            backdrop.classList.add("active");
          }
          setDrawerLock(true);
        };

        mobileBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          if (sidebar.classList.contains("mobile-open")) {
            closeDrawer();
          } else {
            openDrawer();
          }
        });

        if (closeBtn) {
          closeBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            closeDrawer();
          });
        }

        if (backdrop) {
          backdrop.addEventListener("click", closeDrawer);
        }

        sidebar.querySelectorAll(".sidebar-link, .sidebar-signout-btn").forEach(function (link) {
          link.addEventListener("click", function () {
            if (window.innerWidth <= 860) closeDrawer();
          });
        });

        document.addEventListener("keydown", function (e) {
          if (e.key === "Escape" && sidebar.classList.contains("mobile-open")) {
            closeDrawer();
          }
        });

        window.addEventListener("resize", function () {
          if (window.innerWidth > 860 && sidebar.classList.contains("mobile-open")) {
            closeDrawer();
          }
        });
      }
    }

    // 2. Ensure mobile quick navigation strip (.seller-mobile-tabs) exists below .dash-topbar
    var topbar = document.querySelector(".app-canvas > .dash-topbar");
    if (topbar && !document.querySelector(".seller-mobile-tabs")) {
      var path = window.location.pathname || "";
      var langMatch = path.match(/^\/([a-z]{2})\//i);
      var lang = langMatch ? langMatch[1] : "en";

      var tabs = [
        { label: "Overview", href: "/" + lang + "/seller-dashboard/", match: "/seller-dashboard" },
        { label: "My Shoes", href: "/" + lang + "/seller-products/", match: "/seller-products" },
        { label: "+ Add Shoe", href: "/" + lang + "/add-shoe/", match: "/add-shoe" },
        { label: "Orders", href: "/" + lang + "/seller-orders/", match: "/seller-orders" },
        { label: "Inquiries", href: "/" + lang + "/seller-inquiries/", match: "/seller-inquiries" },
        { label: "Plan", href: "/" + lang + "/seller-plan/", match: "/seller-plan" },
        { label: "Payouts", href: "/" + lang + "/seller-payouts/", match: "/seller-payouts" },
        { label: "Settings", href: "/" + lang + "/seller-settings/", match: "/seller-settings" }
      ];

      var nav = document.createElement("nav");
      nav.className = "seller-mobile-tabs";
      nav.setAttribute("aria-label", "Seller Quick Links");

      tabs.forEach(function (t) {
        var a = document.createElement("a");
        a.href = t.href;
        a.className = "seller-mobile-tab-link" + (path.indexOf(t.match) !== -1 ? " active" : "");
        a.textContent = t.label;
        nav.appendChild(a);
      });

      topbar.insertAdjacentElement("afterend", nav);
      var activeTab = nav.querySelector(".seller-mobile-tab-link.active");
      if (activeTab && typeof activeTab.scrollIntoView === "function") {
        setTimeout(function () {
          activeTab.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
        }, 50);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSellerMobileUI);
  } else {
    initSellerMobileUI();
  }
})();
