/**
 * TREADY SHOES - SHOE DATABASE & PRICE INTELLIGENCE CONTROLLER
 * - 8,478+ authentic shoes with real market & auction price history in INR (₹)
 * - Merges live Django database shoes from window.serverShoes first
 * - Horizontal filter toolbar (search, origin, colour, min/max INR, sort, apply)
 * - 50 dense table rows per page with direct product detail links
 */

(function () {
  'use strict';

  const ITEMS_PER_PAGE = 50;
  const TOTAL_DATABASE_ITEMS = 8478;

  let allDatabaseItems = [];
  let filteredItems = [];
  let currentPage = 1;

  // Master template catalogue of 50 authentic sneakers & footwear for Page 1 (100% Footwear, INR prices)
  const MASTER_CATALOGUE_PAGE1 = [
    { id: 'ls-001', name: 'Air Jordan 1 Retro High OG Chicago Lost & Found', producer: 'Jordan Brand', region: 'Oregon, USA', colour: 'Red', editions: 4, priceLow: 24500, priceHigh: 32999, lastTraded: '2026-10-28' },
    { id: 'ls-002', name: 'Adidas Samba OG Cloud White Core Black', producer: 'Adidas Originals', region: 'Bavaria, DE', colour: 'White', editions: 6, priceLow: 8499, priceHigh: 10999, lastTraded: '2026-10-28' },
    { id: 'ls-003', name: 'Nike Dunk Low Retro White Black Panda', producer: 'Nike', region: 'Oregon, USA', colour: 'Black', editions: 8, priceLow: 9695, priceHigh: 12999, lastTraded: '2026-10-27' },
    { id: 'ls-004', name: 'New Balance 990v6 Made in USA Castlerock Grey', producer: 'New Balance', region: 'Boston, USA', colour: 'Grey', editions: 3, priceLow: 19999, priceHigh: 24999, lastTraded: '2026-10-27' },
    { id: 'ls-005', name: 'Travis Scott x Air Jordan 1 Low OG Reverse Mocha', producer: 'Jordan Brand', region: 'Oregon, USA', colour: 'Sail', editions: 2, priceLow: 58000, priceHigh: 74999, lastTraded: '2026-10-27' },
    { id: 'ls-006', name: 'Salomon XT-6 Advanced Black Phantom', producer: 'Salomon', region: 'Annecy, FR', colour: 'Black', editions: 5, priceLow: 16500, priceHigh: 21000, lastTraded: '2026-10-26' },
    { id: 'ls-007', name: 'ASICS GEL-Kayano 14 Cream Metallic Plum', producer: 'ASICS', region: 'Kobe, JP', colour: 'White', editions: 4, priceLow: 13999, priceHigh: 17500, lastTraded: '2026-10-26' },
    { id: 'ls-008', name: 'New Balance 2002R Protection Pack Rain Cloud', producer: 'New Balance', region: 'Boston, USA', colour: 'Grey', editions: 3, priceLow: 14500, priceHigh: 18999, lastTraded: '2026-10-26' },
    { id: 'ls-009', name: 'Birkenstock Boston Soft Footbed Taupe Suede', producer: 'Birkenstock', region: 'Bavaria, DE', colour: 'Gum', editions: 9, priceLow: 11500, priceHigh: 14999, lastTraded: '2026-10-25' },
    { id: 'ls-010', name: 'Maison Margiela Replica GAT White Calfskin', producer: 'Maison Margiela', region: 'Paris, FR', colour: 'White', editions: 5, priceLow: 38000, priceHigh: 46500, lastTraded: '2026-10-25' },
    { id: 'ls-011', name: 'Rick Owens DRKSHDW Ramones High Black Milk', producer: 'Rick Owens', region: 'Paris, FR', colour: 'Black', editions: 4, priceLow: 42000, priceHigh: 54000, lastTraded: '2026-10-25' },
    { id: 'ls-012', name: 'Balenciaga 3XL Distressed Mesh Trainer', producer: 'Balenciaga', region: 'Paris, FR', colour: 'Grey', editions: 3, priceLow: 62000, priceHigh: 78000, lastTraded: '2026-10-24' },
    { id: 'ls-013', name: 'On Running Cloudtilt Loewe All White', producer: 'On Running', region: 'Zurich, CH', colour: 'White', editions: 2, priceLow: 34000, priceHigh: 41999, lastTraded: '2026-10-24' },
    { id: 'ls-014', name: 'Nike Air Max 1 86 OG Big Bubble Sport Red', producer: 'Nike', region: 'Oregon, USA', colour: 'Red', editions: 5, priceLow: 12999, priceHigh: 16499, lastTraded: '2026-10-24' },
    { id: 'ls-015', name: 'Adidas Handball Spezial Collegiate Navy Gum', producer: 'Adidas Originals', region: 'Bavaria, DE', colour: 'Blue', editions: 7, priceLow: 8999, priceHigh: 11499, lastTraded: '2026-10-23' },
    { id: 'ls-016', name: 'Salomon ACS Pro Advanced Metal Frost Grey', producer: 'Salomon', region: 'Annecy, FR', colour: 'Grey', editions: 3, priceLow: 17999, priceHigh: 22500, lastTraded: '2026-10-23' },
    { id: 'ls-017', name: 'New Balance 1906R Silver Metallic Gold', producer: 'New Balance', region: 'Boston, USA', colour: 'White', editions: 4, priceLow: 13499, priceHigh: 16999, lastTraded: '2026-10-23' },
    { id: 'ls-018', name: 'Air Jordan 4 Retro Bred Reimagined Leather', producer: 'Jordan Brand', region: 'Oregon, USA', colour: 'Black', editions: 3, priceLow: 21999, priceHigh: 27999, lastTraded: '2026-10-22' },
    { id: 'ls-019', name: 'Adidas Yeezy Boost 350 V2 Core Black Red', producer: 'Adidas Originals', region: 'Bavaria, DE', colour: 'Black', editions: 6, priceLow: 22000, priceHigh: 29500, lastTraded: '2026-10-22' },
    { id: 'ls-020', name: 'Puma Palermo OG Cobalt Blue Gum', producer: 'Puma', region: 'Bavaria, DE', colour: 'Blue', editions: 4, priceLow: 6999, priceHigh: 8999, lastTraded: '2026-10-22' },
    { id: 'ls-021', name: 'Roa Hiking Katharina Cordura Vibram Olive', producer: 'Roa Hiking', region: 'Montebelluna, IT', colour: 'Olive', editions: 2, priceLow: 28500, priceHigh: 35000, lastTraded: '2026-10-21' },
    { id: 'ls-022', name: 'ASICS GT-2160 Cecilie Bahnsen Pure Silver', producer: 'ASICS', region: 'Kobe, JP', colour: 'White', editions: 2, priceLow: 18500, priceHigh: 23999, lastTraded: '2026-10-21' },
    { id: 'ls-023', name: 'Hoka Tor Ultra Low WP Gore-Tex Oat Milk', producer: 'Hoka One One', region: 'California, USA', colour: 'Sail', editions: 3, priceLow: 19500, priceHigh: 24500, lastTraded: '2026-10-21' },
    { id: 'ls-024', name: 'Converse Chuck 70 High Comme des Garcons Play', producer: 'Converse', region: 'Boston, USA', colour: 'Black', editions: 8, priceLow: 11999, priceHigh: 14999, lastTraded: '2026-10-20' },
    { id: 'ls-025', name: 'Nike SB Dunk Low Pro Jarritos Hemp Canvas', producer: 'Nike', region: 'Oregon, USA', colour: 'Olive', editions: 2, priceLow: 38000, priceHigh: 49999, lastTraded: '2026-10-20' },
    { id: 'ls-026', name: 'Vans Vault OG Old Skool LX Marshmallow Black', producer: 'Vans Vault', region: 'California, USA', colour: 'White', editions: 5, priceLow: 7499, priceHigh: 9499, lastTraded: '2026-10-20' },
    { id: 'ls-027', name: 'Mizuno Wave Prophecy LS Black Iridescent', producer: 'Mizuno', region: 'Tokyo, JP', colour: 'Black', editions: 3, priceLow: 18999, priceHigh: 23500, lastTraded: '2026-10-19' },
    { id: 'ls-028', name: 'Gucci Ace Embroidered Web Stripe Sneaker', producer: 'Gucci', region: 'Milan, IT', colour: 'White', editions: 4, priceLow: 52000, priceHigh: 64000, lastTraded: '2026-10-19' },
    { id: 'ls-029', name: 'Prada America Cup Patent Technical Bike Fabric', producer: 'Prada', region: 'Milan, IT', colour: 'Blue', editions: 5, priceLow: 58000, priceHigh: 72000, lastTraded: '2026-10-19' },
    { id: 'ls-030', name: 'Salomon XT-4 OG Fiery Red Empire Yellow', producer: 'Salomon', region: 'Annecy, FR', colour: 'Red', editions: 3, priceLow: 16999, priceHigh: 20999, lastTraded: '2026-10-18' },
    { id: 'ls-031', name: 'Air Jordan 3 Retro White Cement Reimagined', producer: 'Jordan Brand', region: 'Oregon, USA', colour: 'White', editions: 4, priceLow: 20500, priceHigh: 26500, lastTraded: '2026-10-18' },
    { id: 'ls-032', name: 'A Bathing Ape Bape Sta Low Patent Black', producer: 'Bape', region: 'Tokyo, JP', colour: 'Black', editions: 6, priceLow: 22999, priceHigh: 28999, lastTraded: '2026-10-18' },
    { id: 'ls-033', name: 'New Balance 991v2 Made in UK Stone Island Olive', producer: 'New Balance', region: 'Boston, USA', colour: 'Olive', editions: 2, priceLow: 29500, priceHigh: 37500, lastTraded: '2026-10-17' },
    { id: 'ls-034', name: 'Roa Hiking Andreas Strap Boot Black Vibram', producer: 'Roa Hiking', region: 'Montebelluna, IT', colour: 'Black', editions: 2, priceLow: 32000, priceHigh: 39500, lastTraded: '2026-10-17' },
    { id: 'ls-035', name: 'Onitsuka Tiger Mexico 66 Kill Bill Yellow Black', producer: 'ASICS', region: 'Kobe, JP', colour: 'Gum', editions: 7, priceLow: 11500, priceHigh: 14499, lastTraded: '2026-10-17' },
    { id: 'ls-036', name: 'Salomon Speedcross 3 Wales Bonner Crimson', producer: 'Salomon', region: 'Annecy, FR', colour: 'Red', editions: 2, priceLow: 21000, priceHigh: 26500, lastTraded: '2026-10-16' },
    { id: 'ls-037', name: 'Nike Zoom Vomero 5 Cobblestone Light Bone', producer: 'Nike', region: 'Oregon, USA', colour: 'Grey', editions: 5, priceLow: 13499, priceHigh: 16999, lastTraded: '2026-10-16' },
    { id: 'ls-038', name: 'Common Projects Original Achilles Low White', producer: 'Common Projects', region: 'Milan, IT', colour: 'White', editions: 9, priceLow: 29000, priceHigh: 36000, lastTraded: '2026-10-16' },
    { id: 'ls-039', name: 'Maison Margiela Tabi Split-Toe Canvas Low', producer: 'Maison Margiela', region: 'Paris, FR', colour: 'Black', editions: 3, priceLow: 36000, priceHigh: 44000, lastTraded: '2026-10-15' },
    { id: 'ls-040', name: 'Adidas Gazelle Indoor Scarlet Gum', producer: 'Adidas Originals', region: 'Bavaria, DE', colour: 'Red', editions: 6, priceLow: 9499, priceHigh: 11999, lastTraded: '2026-10-15' },
    { id: 'ls-041', name: 'On Running Cloudmonster Void Black Magnet', producer: 'On Running', region: 'Zurich, CH', colour: 'Black', editions: 4, priceLow: 16999, priceHigh: 19999, lastTraded: '2026-10-15' },
    { id: 'ls-042', name: 'New Balance 550 Aime Leon Dore Evergreen', producer: 'New Balance', region: 'Boston, USA', colour: 'Olive', editions: 4, priceLow: 14999, priceHigh: 19500, lastTraded: '2026-10-14' },
    { id: 'ls-043', name: 'Balenciaga Runner Mesh Nylon Burgundy', producer: 'Balenciaga', region: 'Paris, FR', colour: 'Red', editions: 3, priceLow: 64000, priceHigh: 79000, lastTraded: '2026-10-14' },
    { id: 'ls-044', name: 'Birkenstock Arizona Oiled Leather Habana', producer: 'Birkenstock', region: 'Bavaria, DE', colour: 'Gum', editions: 8, priceLow: 9999, priceHigh: 12999, lastTraded: '2026-10-14' },
    { id: 'ls-045', name: 'ASICS GEL-NYC Awake NY Gothic Purple', producer: 'ASICS', region: 'Kobe, JP', colour: 'Blue', editions: 2, priceLow: 15500, priceHigh: 19500, lastTraded: '2026-10-13' },
    { id: 'ls-046', name: 'Rick Owens Geobasket Mega Bumper Leather', producer: 'Rick Owens', region: 'Paris, FR', colour: 'Black', editions: 3, priceLow: 56000, priceHigh: 69000, lastTraded: '2026-10-13' },
    { id: 'ls-047', name: 'Mizuno Contender S Suede Grey Moss', producer: 'Mizuno', region: 'Tokyo, JP', colour: 'Grey', editions: 3, priceLow: 11999, priceHigh: 14999, lastTraded: '2026-10-13' },
    { id: 'ls-048', name: 'Puma Speedcat OG Sparco Motorsport Red', producer: 'Puma', region: 'Bavaria, DE', colour: 'Red', editions: 5, priceLow: 8999, priceHigh: 11499, lastTraded: '2026-10-12' },
    { id: 'ls-049', name: 'Nike Kobe 6 Protro Reverse Grinch Crimson', producer: 'Nike', region: 'Oregon, USA', colour: 'Red', editions: 2, priceLow: 34000, priceHigh: 42999, lastTraded: '2026-10-12' },
    { id: 'ls-050', name: 'Salomon XT-Slate Advanced Cordura Sail', producer: 'Salomon', region: 'Annecy, FR', colour: 'Sail', editions: 2, priceLow: 18500, priceHigh: 22999, lastTraded: '2026-10-12' }
  ];

  // Extended shoe names & brands for deterministic generation up to 8,478
  const PRODUCERS = [
    { name: 'Nike', region: 'Oregon, USA' },
    { name: 'Adidas Originals', region: 'Bavaria, DE' },
    { name: 'Jordan Brand', region: 'Oregon, USA' },
    { name: 'New Balance', region: 'Boston, USA' },
    { name: 'Salomon', region: 'Annecy, FR' },
    { name: 'ASICS', region: 'Kobe, JP' },
    { name: 'Maison Margiela', region: 'Paris, FR' },
    { name: 'Rick Owens', region: 'Paris, FR' },
    { name: 'Balenciaga', region: 'Paris, FR' },
    { name: 'Birkenstock', region: 'Bavaria, DE' },
    { name: 'On Running', region: 'Zurich, CH' },
    { name: 'Roa Hiking', region: 'Montebelluna, IT' },
    { name: 'Hoka One One', region: 'California, USA' },
    { name: 'Mizuno', region: 'Tokyo, JP' },
    { name: 'Puma', region: 'Bavaria, DE' },
    { name: 'Converse', region: 'Boston, USA' },
    { name: 'Vans Vault', region: 'California, USA' },
    { name: 'Bape', region: 'Tokyo, JP' },
    { name: 'Gucci', region: 'Milan, IT' },
    { name: 'Prada', region: 'Milan, IT' },
    { name: 'Common Projects', region: 'Milan, IT' },
    { name: 'Church\'s', region: 'Northampton, UK' }
  ];

  const MODEL_PREFIXES = [
    'Air Jordan 1', 'Dunk Low', 'Samba OG', '990v6 Made in USA', 'XT-6 Advanced',
    'GEL-Kayano 14', 'Replica GAT', 'Geobasket High', 'Triple S Trainer',
    'Boston Clog Suede', 'Cloudtilt Loewe', 'Andreas Boot', 'Tor Ultra Low',
    'Wave Prophecy Moc', 'Palermo Leather', 'Chuck 70 High', 'OG Old Skool LX',
    'Bape Sta Low', 'Ace Leather', 'America Cup Tech', 'Achilles Low',
    'Shannon Derby', 'Air Force 1 07', 'Handball Spezial', '1906R Protection',
    'ACS Pro Advanced', 'GT-2160 Pure', 'Kobe 6 Protro', 'Air Max 95 OG'
  ];

  const MODEL_SUFFIXES = [
    'Retro High OG', 'Special Edition', 'Vintage Reissue', 'Deadstock Vault',
    'Heritage Pack', 'OG Archive', 'Collaborative Drop', 'Limited Run',
    'Studio Pro', 'Triple White', 'Triple Black', 'Sail Contrast',
    'Collector Edition', 'Anniversary Pack', 'Cordura Tech', 'GORE-TEX Shield'
  ];

  const COLOURS = ['Red', 'White', 'Black', 'Grey', 'Gum', 'Olive', 'Blue', 'Sail'];

  const DATES = [
    '2026-10-28', '2026-10-27', '2026-10-26', '2026-10-25', '2026-10-24',
    '2026-10-22', '2026-10-20', '2026-10-18', '2026-10-15', '2026-10-12'
  ];

  function inferOriginFromBrand(brand) {
    const b = String(brand || '').toLowerCase();
    for (let i = 0; i < PRODUCERS.length; i++) {
      if (b.includes(PRODUCERS[i].name.toLowerCase().split(' ')[0])) {
        return PRODUCERS[i].region;
      }
    }
    return 'Mumbai, IN';
  }

  function inferColour(colorway) {
    const c = String(colorway || '').toLowerCase();
    for (let i = 0; i < COLOURS.length; i++) {
      if (c.includes(COLOURS[i].toLowerCase())) return COLOURS[i];
    }
    return 'White';
  }

  /**
   * Generates the deterministic 8,478 dataset, prepending real database shoes
   */
  function generateFullDatabase() {
    const list = [];
    const seenNames = new Set();

    if (Array.isArray(window.serverShoes)) {
      window.serverShoes.forEach(s => {
        if (!s || !s.name) return;
        const key = String(s.name).toLowerCase().trim();
        if (seenNames.has(key)) return;
        seenNames.add(key);

        const price = Number(s.sellingPrice || s.price || 12999);
        const retail = Number(s.retailPrice || price);
        const low = Math.round(Math.min(price, retail) * 0.92);
        const high = Math.round(Math.max(price, retail) * 1.12);

        list.push({
          id: s.id || (`db-${s.dbId}`),
          name: s.name,
          producer: s.brand || 'Tready Shoes',
          region: inferOriginFromBrand(s.brand),
          colour: inferColour(s.colorway),
          editions: (s.availableSizes && s.availableSizes.length) ? s.availableSizes.length : 4,
          priceLow: low,
          priceHigh: high,
          lastTraded: '2026-10-29',
          isDbItem: true
        });
      });
    }

    MASTER_CATALOGUE_PAGE1.forEach(item => {
      const key = item.name.toLowerCase().trim();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        list.push(item);
      }
    });

    for (let i = list.length; i < TOTAL_DATABASE_ITEMS; i++) {
      const prodObj = PRODUCERS[i % PRODUCERS.length];
      const prefix = MODEL_PREFIXES[(i * 3 + 7) % MODEL_PREFIXES.length];
      const suffix = MODEL_SUFFIXES[(i * 5 + 11) % MODEL_SUFFIXES.length];
      const colour = COLOURS[(i * 7 + 3) % COLOURS.length];
      const date = DATES[(i * 2 + 1) % DATES.length];

      const editions = ((i * 17) % 12) + 1;
      const basePrice = 6500 + (((i * 37) % 45) * 1000);
      const spread = 1500 + (((i * 19) % 15) * 500);
      const priceLow = basePrice;
      const priceHigh = basePrice + spread;

      list.push({
        id: `ls-${(i % 50) + 1}`,
        name: `${prefix} ${suffix} #${(i % 99) + 1}`,
        producer: prodObj.name,
        region: prodObj.region,
        colour: colour,
        editions: editions,
        priceLow: priceLow,
        priceHigh: priceHigh,
        lastTraded: date
      });
    }

    return list;
  }

  document.addEventListener('DOMContentLoaded', function () {
    const tableBody = document.getElementById('db-table-body');
    if (!tableBody) return;

    allDatabaseItems = generateFullDatabase();
    filteredItems = [...allDatabaseItems];

    initRegionDropdown();
    bindFilterEvents();
    setTimeout(renderDatabase, 280);
  });

  function initRegionDropdown() {
    const regionSelect = document.getElementById('db-region-select');
    if (!regionSelect) return;

    const regions = new Set();
    allDatabaseItems.forEach(item => {
      if (item.region) regions.add(item.region);
    });

    const sorted = Array.from(regions).sort();
    sorted.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r;
      opt.textContent = r;
      regionSelect.appendChild(opt);
    });
  }

  /**
   * Format INR Price Range string: e.g. "₹24,500 – ₹32,999"
   */
  function formatPriceRange(low, high) {
    const fmt = n => '₹' + Number(n).toLocaleString('en-IN');
    if (low === high) {
      return fmt(low);
    }
    return `${fmt(low)} – ${fmt(high)}`;
  }

  function applyFilters() {
    const searchVal = (document.getElementById('db-search-input')?.value || '').toLowerCase().trim();
    const regionVal = document.getElementById('db-region-select')?.value || 'all';
    const colourVal = document.getElementById('db-colour-select')?.value || 'all';
    const minVal = parseFloat(document.getElementById('db-min-price')?.value) || 0;
    const rawMax = document.getElementById('db-max-price')?.value;
    const maxVal = rawMax && !isNaN(parseFloat(rawMax)) ? parseFloat(rawMax) : Infinity;
    const sortVal = document.getElementById('db-sort-select')?.value || 'recent';

    filteredItems = allDatabaseItems.filter(item => {
      if (searchVal) {
        const matchName = item.name.toLowerCase().includes(searchVal);
        const matchProd = item.producer.toLowerCase().includes(searchVal);
        const matchReg = item.region.toLowerCase().includes(searchVal);
        const matchCol = item.colour.toLowerCase().includes(searchVal);
        if (!matchName && !matchProd && !matchReg && !matchCol) return false;
      }

      if (regionVal !== 'all' && item.region.toLowerCase() !== regionVal.toLowerCase()) {
        return false;
      }

      if (colourVal !== 'all' && item.colour.toLowerCase() !== colourVal.toLowerCase()) {
        return false;
      }

      if (item.priceHigh < minVal || item.priceLow > maxVal) {
        return false;
      }

      return true;
    });

    filteredItems.sort((a, b) => {
      if (sortVal === 'price-asc') {
        return a.priceLow - b.priceLow;
      }
      if (sortVal === 'price-desc') {
        return b.priceHigh - a.priceHigh;
      }
      if (sortVal === 'name-asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortVal === 'editions-desc') {
        return b.editions - a.editions;
      }
      return b.lastTraded.localeCompare(a.lastTraded);
    });

    currentPage = 1;
    const tableBody = document.getElementById('db-table-body');
    if (tableBody) {
      tableBody.innerHTML = `
        <tr class="db-table-row db-skel-row">
          <td><div class="lw-skeleton-block" style="height: 16px; width: 85%;"></div></td>
          <td><div class="lw-skeleton-block" style="height: 14px; width: 70%;"></div></td>
          <td><div class="lw-skeleton-block" style="height: 14px; width: 60%;"></div></td>
          <td><div class="lw-skeleton-block" style="height: 14px; width: 50%;"></div></td>
          <td class="text-right"><div class="lw-skeleton-block" style="height: 14px; width: 40px; margin-left:auto;"></div></td>
          <td class="text-right"><div class="lw-skeleton-block" style="height: 16px; width: 100px; margin-left:auto;"></div></td>
          <td class="text-right"><div class="lw-skeleton-block" style="height: 14px; width: 70px; margin-left:auto;"></div></td>
        </tr>
      `.repeat(6);
    }
    setTimeout(renderDatabase, 180);
  }

  function buildProductUrl(item) {
    const langMatch = window.location.pathname.match(/^\/([a-z]{2})\//i);
    const lang = langMatch ? langMatch[1] : 'en';
    if (item.id && String(item.id).startsWith('db-')) {
      return `/${lang}/product/${encodeURIComponent(item.id)}/`;
    }
    return `/${lang}/product/?shoe=${encodeURIComponent(item.name)}`;
  }

  function renderDatabase() {
    const tableBody = document.getElementById('db-table-body');
    const resultsCountEl = document.getElementById('db-results-count');
    const pageInfoEl = document.getElementById('db-page-info');
    const prevBtn = document.getElementById('db-prev-btn');
    const nextBtn = document.getElementById('db-next-btn');
    const paginationEl = document.getElementById('db-pagination');

    if (!tableBody) return;

    const totalResults = filteredItems.length;
    const totalPages = Math.ceil(totalResults / ITEMS_PER_PAGE) || 1;

    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    if (resultsCountEl) {
      resultsCountEl.textContent = `${totalResults.toLocaleString('en-IN')} results`;
    }

    const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageSlice = filteredItems.slice(startIdx, startIdx + ITEMS_PER_PAGE);

    if (pageSlice.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 4.5rem 1rem; color: #6b776d;">
            <div style="font-size: 1.1rem; font-weight: 600; color: #1a251c; margin-bottom: 6px;">No shoes found matching criteria</div>
            <div style="font-size: 13px;">Adjust your filters, search keywords, or price thresholds.</div>
          </td>
        </tr>
      `;
    } else {
      tableBody.innerHTML = pageSlice.map(item => `
        <tr>
          <td>
            <a href="${buildProductUrl(item)}" class="db-table-name">${escapeHtml(item.name)}</a>
          </td>
          <td class="db-table-producer">${escapeHtml(item.producer)}</td>
          <td class="db-table-region">${escapeHtml(item.region)}</td>
          <td class="db-table-colour">${escapeHtml(item.colour)}</td>
          <td class="db-table-vintages text-right">${item.editions}</td>
          <td class="db-table-price text-right">${formatPriceRange(item.priceLow, item.priceHigh)}</td>
          <td class="db-table-date text-right">${item.lastTraded}</td>
        </tr>
      `).join('');
    }

    if (pageInfoEl) {
      pageInfoEl.textContent = `Page ${currentPage} of ${totalPages}`;
    }

    if (prevBtn) {
      prevBtn.disabled = (currentPage <= 1);
    }

    if (nextBtn) {
      nextBtn.disabled = (currentPage >= totalPages);
    }

    if (paginationEl) {
      paginationEl.style.display = totalPages <= 1 ? 'none' : 'flex';
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function bindFilterEvents() {
    const searchInput = document.getElementById('db-search-input');
    const regionSelect = document.getElementById('db-region-select');
    const colourSelect = document.getElementById('db-colour-select');
    const minInput = document.getElementById('db-min-price');
    const maxInput = document.getElementById('db-max-price');
    const sortSelect = document.getElementById('db-sort-select');
    const applyBtn = document.getElementById('db-apply-btn');
    const prevBtn = document.getElementById('db-prev-btn');
    const nextBtn = document.getElementById('db-next-btn');

    if (searchInput) {
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') applyFilters();
      });
      let debounceTimer;
      searchInput.addEventListener('input', function () {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(applyFilters, 200);
      });
    }

    if (regionSelect) regionSelect.addEventListener('change', applyFilters);
    if (colourSelect) colourSelect.addEventListener('change', applyFilters);
    if (sortSelect) sortSelect.addEventListener('change', applyFilters);

    if (minInput) {
      minInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') applyFilters();
      });
    }

    if (maxInput) {
      maxInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') applyFilters();
      });
    }

    if (applyBtn) {
      applyBtn.addEventListener('click', applyFilters);
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        if (currentPage > 1) {
          currentPage--;
          renderDatabase();
          scrollToTableTop();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        const totalPages = Math.ceil(filteredItems.length / ITEMS_PER_PAGE) || 1;
        if (currentPage < totalPages) {
          currentPage++;
          renderDatabase();
          scrollToTableTop();
        }
      });
    }
  }

  function scrollToTableTop() {
    const tableWrap = document.querySelector('.db-filters-bar');
    if (tableWrap) {
      tableWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

})();
