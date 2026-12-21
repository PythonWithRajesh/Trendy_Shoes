/**
 * TREADY SHOES - DATA LAYER & DEMO REPOSITORY
 * 48 unique authentic footwear models, independent curated shops, brands,
 * price indexes, educational resources, and customer reviews.
 */

const DEMO_PRODUCTS = [
  {
    "id": "ls-001",
    "name": "Air Jordan 1 Retro High OG",
    "brand": "Nike",
    "model": "Air Jordan 1 High",
    "sku": "DZ5485-612",
    "category": "Sneakers",
    "subCategory": "Basketball",
    "gender": "Unisex",
    "colorway": "Chicago Lost & Found",
    "material": "Cracked Leather & Rubber Cupsole",
    "condition": "New",
    "releaseYear": 2022,
    "releaseDate": "Nov 19, 2022",
    "retailPrice": 16995,
    "sellingPrice": 28999,
    "discount": 0,
    "stock": 4,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10,
      10.5,
      11
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10,
      10.5
    ],
    "seller": {
      "id": "shop-01",
      "name": "Sneaker Vault",
      "location": "Mumbai, IN",
      "verified": true,
      "rating": 4.95,
      "reviewCount": 312
    },
    "images": [
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The Air Jordan 1 Retro High OG brings back the coveted 1985 silhouette with vintage aesthetics, cracked white leather quarter panels, aged sail midsoles, and varsity red overlays.",
    "features": [
      "Full grain leather upper with cracked finish",
      "Encapsulated Air-Sole unit in heel",
      "Solid rubber cupsole with deep flex grooves",
      "Original vintage-inspired box & receipt replica"
    ],
    "authenticityStatus": "Verified Authentic by Listed Check",
    "country": "United States",
    "shipping": "Insured 2-3 Day Express",
    "tags": [
      "Retro",
      "Grail",
      "High Top",
      "Bred"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-002",
    "name": "Adidas Samba OG",
    "brand": "Adidas",
    "model": "Samba OG",
    "sku": "B75806",
    "category": "Casual",
    "subCategory": "Terrace",
    "gender": "Unisex",
    "colorway": "Cloud White / Core Black / Gum",
    "material": "Full Grain Leather & Suede T-Toe",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Jan 10, 2023",
    "retailPrice": 8999,
    "sellingPrice": 9499,
    "discount": 0,
    "stock": 12,
    "sizes": [
      6,
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      6,
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "seller": {
      "id": "shop-02",
      "name": "Sole Society",
      "location": "Bengaluru, IN",
      "verified": true,
      "rating": 4.88,
      "reviewCount": 189
    },
    "images": [
      "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Born on the indoor football pitch in 1950, the Adidas Samba OG has transcended sport to become an essential lifestyle staple featuring soft leather and the timeless gum rubber outsole.",
    "features": [
      "Premium leather upper with suede T-toe overlay",
      "Gold foil Samba branding on quarter panel",
      "Textured low-profile gum sole",
      "Comfortable synthetic leather lining"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Germany",
    "shipping": "Standard Free Shipping",
    "tags": [
      "Terrace",
      "Classic",
      "Low Top",
      "Minimalist"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": true,
    "badge": "New"
  },
  {
    "id": "ls-003",
    "name": "New Balance 990v6 Made in USA",
    "brand": "New Balance",
    "model": "990v6",
    "sku": "M990GL6",
    "category": "Running",
    "subCategory": "Lifestyle",
    "gender": "Men",
    "colorway": "Castlerock Grey",
    "material": "Pigskin Suede & Breathable Mesh",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Feb 15, 2023",
    "retailPrice": 21999,
    "sellingPrice": 21999,
    "discount": 0,
    "stock": 6,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10,
      10.5,
      11
    ],
    "availableSizes": [
      8,
      9,
      9.5,
      10,
      11
    ],
    "seller": {
      "id": "shop-03",
      "name": "Footwear Archive",
      "location": "New Delhi, IN",
      "verified": true,
      "rating": 4.98,
      "reviewCount": 420
    },
    "images": [
      "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The pinnacle of American craftsmanship, the 990v6 features FuelCell foam cushioning underfoot for relentless comfort paired with hand-finished pigskin suede panels.",
    "features": [
      "FuelCell midsole foam delivers a propulsive feel",
      "ENCAP midsole cushioning combines lightweight foam with durable polyurethane rim",
      "Made in USA with at least 70% domestic value",
      "Reflective 3M detailing for nighttime visibility"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Insured Priority Courier",
    "tags": [
      "Made In USA",
      "Comfort",
      "Grey",
      "Dada Shoe"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-004",
    "name": "Nike Dunk Low Retro",
    "brand": "Nike",
    "model": "Dunk Low",
    "sku": "DD1391-100",
    "category": "Sneakers",
    "subCategory": "Skate / Casual",
    "gender": "Unisex",
    "colorway": "Black / White (Panda)",
    "material": "Smooth Synthetic & Leather",
    "condition": "New",
    "releaseYear": 2021,
    "releaseDate": "Mar 10, 2021",
    "retailPrice": 8295,
    "sellingPrice": 10499,
    "discount": 0,
    "stock": 15,
    "sizes": [
      6,
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      6,
      7,
      8,
      9,
      9.5,
      10
    ],
    "seller": {
      "id": "shop-01",
      "name": "Sneaker Vault",
      "location": "Mumbai, IN",
      "verified": true,
      "rating": 4.95,
      "reviewCount": 312
    },
    "images": [
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Created for the hardwood but adopted by streets and skate parks, the Dunk Low Panda remains an undisputed modern icon with its crisp monochrome leather blocking.",
    "features": [
      "Crisp leather upper softens and gains vintage character with wear",
      "Foam midsole offers lightweight, responsive cushioning",
      "Padded low-cut collar looks sleek and feels plush",
      "Rubber outsole with classic hoops pivot circle"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Vietnam",
    "shipping": "Fast Dispatch",
    "tags": [
      "Panda",
      "Low",
      "Monochrome",
      "Everyday"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-005",
    "name": "ASICS GEL-Kayano 14",
    "brand": "ASICS",
    "model": "GEL-Kayano 14",
    "sku": "1201A019-108",
    "category": "Running",
    "subCategory": "Y2K Tech",
    "gender": "Unisex",
    "colorway": "Cream / Pure Silver",
    "material": "Metallic Synthetic & Open Mesh",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "May 02, 2023",
    "retailPrice": 13999,
    "sellingPrice": 15999,
    "discount": 0,
    "stock": 5,
    "sizes": [
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-04",
      "name": "Urban Kicks",
      "location": "Hyderabad, IN",
      "verified": true,
      "rating": 4.82,
      "reviewCount": 96
    },
    "images": [
      "https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Conveying a late 2000s aesthetic, the GEL-Kayano 14 resurfaces with its original midsole tooling featuring signature GEL technology cushioning and TRUSSTIC support system.",
    "features": [
      "Original 2008 tooling and aesthetic",
      "GEL technology cushioning provides superb shock absorption",
      "TRUSSTIC support system preserves structural integrity",
      "Breathable layered mesh with metallic synthetic overlays"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Japan",
    "shipping": "Insured Express",
    "tags": [
      "Y2K",
      "Silver",
      "Metallic",
      "Comfort Runner"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-006",
    "name": "New Balance 2002R Protection Pack",
    "brand": "New Balance",
    "model": "2002R",
    "sku": "M2002RDA",
    "category": "Casual",
    "subCategory": "Deconstructed",
    "gender": "Men",
    "colorway": "Rain Cloud Grey",
    "material": "Rough Suede & Perforated Mesh",
    "condition": "Like New",
    "releaseYear": 2021,
    "releaseDate": "Jul 01, 2021",
    "retailPrice": 14999,
    "sellingPrice": 18499,
    "discount": 0,
    "stock": 3,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10
    ],
    "availableSizes": [
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-03",
      "name": "Footwear Archive",
      "location": "New Delhi, IN",
      "verified": true,
      "rating": 4.98,
      "reviewCount": 420
    },
    "images": [
      "https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Designed by Yue Wu with a refined \"refined future\" concept, the 2002R Protection Pack showcases distressed raw-edge suede panels over a technical N-ergy cushioned sole.",
    "features": [
      "ABZORB midsole absorbs impact through cushioning and compression resistance",
      "N-ergy outsole provides superior shock absorption",
      "Rough-cut pigskin suede upper detailing",
      "Stability Web outsole technology provides added arch support"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Standard Delivery",
    "tags": [
      "Deconstructed",
      "Protection Pack",
      "Grey Suede"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Limited"
  },
  {
    "id": "ls-007",
    "name": "Air Jordan 4 Retro",
    "brand": "Nike",
    "model": "Air Jordan 4",
    "sku": "DC7770-160",
    "category": "Basketball",
    "subCategory": "Sneakers",
    "gender": "Men",
    "colorway": "Military Black",
    "material": "Smooth Leather & Neutral Grey Suede",
    "condition": "New",
    "releaseYear": 2022,
    "releaseDate": "May 21, 2022",
    "retailPrice": 17995,
    "sellingPrice": 32499,
    "discount": 0,
    "stock": 2,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      9,
      9.5,
      10
    ],
    "seller": {
      "id": "shop-01",
      "name": "Sneaker Vault",
      "location": "Mumbai, IN",
      "verified": true,
      "rating": 4.95,
      "reviewCount": 312
    },
    "images": [
      "https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Constructed with smooth white leather, light grey suede mudguards, and black TPU wings and heel counter, the AJ4 Military Black is one of the most balanced colorways in Jordan history.",
    "features": [
      "Quarter panel and vamp netting for breathability",
      "Sculpted polyurethane midsole with visible Air cushioning",
      "Molded plastic eyelets and TPU wing tabs",
      "Herringbone traction pattern on rubber outsole"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Vault Insured Armored Shipping",
    "tags": [
      "Grail",
      "Retro 4",
      "Tinker Hatfield"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": true,
    "badge": "Limited"
  },
  {
    "id": "ls-008",
    "name": "Salomon XT-6 Gore-Tex",
    "brand": "Salomon",
    "model": "XT-6 GTX",
    "sku": "L41663500",
    "category": "Training",
    "subCategory": "Trail / Gorpcore",
    "gender": "Unisex",
    "colorway": "Black / Phantom / Star Sapphire",
    "material": "Abrasion-resistant TPU & GORE-TEX membrane",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Oct 05, 2023",
    "retailPrice": 18999,
    "sellingPrice": 18999,
    "discount": 0,
    "stock": 8,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10,
      10.5
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-05",
      "name": "The Sneaker Room",
      "location": "Pune, IN",
      "verified": true,
      "rating": 4.89,
      "reviewCount": 140
    },
    "images": [
      "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The preferred footwear of ultra-distance athletes under harsh conditions, modernised with PFC-free GORE-TEX waterproof protection and rugged Sensifit lockdown.",
    "features": [
      "GORE-TEX membrane keeps feet dry from outside and inside moisture",
      "Downhill chassis and lug geometry deliver enhanced stability",
      "Quicklace minimalistic strong lace for one-pull tightening",
      "Mud Contagrip built for maximum grip on loose, rugged surfaces"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "France",
    "shipping": "Express Delivery",
    "tags": [
      "Gorpcore",
      "Waterproof",
      "Trail",
      "Quicklace"
    ],
    "isFeatured": false,
    "isNewArrival": true,
    "isTrending": true,
    "badge": "New"
  },
  {
    "id": "ls-009",
    "name": "Nike Air Max 1 '86 OG Big Bubble",
    "brand": "Nike",
    "model": "Air Max 1",
    "sku": "DQ3989-100",
    "category": "Sneakers",
    "subCategory": "Lifestyle",
    "gender": "Unisex",
    "colorway": "Sport Red / Neutral Grey",
    "material": "Suede, Mesh & Polyurethane",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Mar 26, 2023",
    "retailPrice": 12795,
    "sellingPrice": 14499,
    "discount": 0,
    "stock": 7,
    "sizes": [
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      7,
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-02",
      "name": "Sole Society",
      "location": "Bengaluru, IN",
      "verified": true,
      "rating": 4.88,
      "reviewCount": 189
    },
    "images": [
      "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Re-engineering the holy grail: the true 1986 four-window \"Big Bubble\" unit before it was resized due to cold-weather cracking. A historical milestone in sneaker architecture.",
    "features": [
      "Oversized vintage four-chamber Air window",
      "Original materials with sport red felt suede overlays",
      "Aged aesthetic on tongue label and packaging",
      "Classic waffle pattern rubber traction sole"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Standard Shipping",
    "tags": [
      "Big Bubble",
      "Air Max Day",
      "Heritage"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-010",
    "name": "Adidas Campus 00s",
    "brand": "Adidas",
    "model": "Campus 00s",
    "sku": "HQ8708",
    "category": "Casual",
    "subCategory": "Skate",
    "gender": "Unisex",
    "colorway": "Core Black / Footwear White",
    "material": "Thick Suede & Padded Mesh Tongue",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Jan 20, 2023",
    "retailPrice": 9999,
    "sellingPrice": 10999,
    "discount": 0,
    "stock": 9,
    "sizes": [
      6,
      7,
      8,
      8.5,
      9,
      10,
      11
    ],
    "availableSizes": [
      7,
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-06",
      "name": "Street Sole",
      "location": "Kolkata, IN",
      "verified": true,
      "rating": 4.84,
      "reviewCount": 88
    },
    "images": [
      "https://images.unsplash.com/photo-1518002171953-a080ee817e1f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Remixing the iconic Campus 80s silhouette with chunky early 2000s skate proportion: fat laces, puff tongue, and wide serrated 3-Stripes.",
    "features": [
      "Supple premium suede upper",
      "Exaggerated fat laces and padded tongue",
      "Off-white vintage midsole",
      "Herringbone pattern rubber outsole"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Germany",
    "shipping": "Fast Dispatch",
    "tags": [
      "Chunky",
      "Y2K Skate",
      "Fat Laces"
    ],
    "isFeatured": false,
    "isNewArrival": true,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-011",
    "name": "New Balance 550",
    "brand": "New Balance",
    "model": "550",
    "sku": "BB550WT1",
    "category": "Casual",
    "subCategory": "Vintage Hoops",
    "gender": "Unisex",
    "colorway": "White / Green",
    "material": "Perforated Leather & Suede Toe Cap",
    "condition": "New",
    "releaseYear": 2021,
    "releaseDate": "Jun 24, 2021",
    "retailPrice": 10999,
    "sellingPrice": 12499,
    "discount": 0,
    "stock": 11,
    "sizes": [
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      10.5,
      11
    ],
    "availableSizes": [
      7,
      8,
      8.5,
      9,
      9.5,
      10
    ],
    "seller": {
      "id": "shop-03",
      "name": "Footwear Archive",
      "location": "New Delhi, IN",
      "verified": true,
      "rating": 4.98,
      "reviewCount": 420
    },
    "images": [
      "https://images.unsplash.com/photo-1516478177764-9fe5bd7e9717?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Originally released in 1989 on basketball courts, the 550 was resurrected from the archives to define clean street sophistication with collegiate green accents.",
    "features": [
      "Premium leather upper with perforated quarter panels",
      "Vintage-tinted rubber cupsole",
      "Debossed 550 model stamp on forefoot",
      "Breathable mesh collar"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Insured Delivery",
    "tags": [
      "Vintage Hoops",
      "ALD Vibe",
      "White Green"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Verified"
  },
  {
    "id": "ls-012",
    "name": "Converse Chuck 70 Vintage Canvas",
    "brand": "Converse",
    "model": "Chuck 70",
    "sku": "162050C",
    "category": "Casual",
    "subCategory": "Heritage High",
    "gender": "Unisex",
    "colorway": "Black / Egret / Black",
    "material": "12oz Heavyweight Canvas & Gloss Rubber",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Permanent Collection",
    "retailPrice": 5999,
    "sellingPrice": 5999,
    "discount": 0,
    "stock": 18,
    "sizes": [
      6,
      7,
      8,
      9,
      10,
      11
    ],
    "availableSizes": [
      6,
      7,
      8,
      9,
      10,
      11
    ],
    "seller": {
      "id": "shop-07",
      "name": "Premium Kicks",
      "location": "Chennai, IN",
      "verified": true,
      "rating": 4.87,
      "reviewCount": 76
    },
    "images": [
      "https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "An ode to the 1970s original Chuck Taylor All Star. Rebuilt with heavier 12oz canvas, higher varnished rubber foxing, and cushioned OrthoLite insoles.",
    "features": [
      "Premium 12-ounce organic cotton canvas",
      "Vintage stitching details and higher rubber sidewalls",
      "OrthoLite insole cushioning for all-day comfort",
      "Iconic vintage All Star ankle license plate"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Standard Free Shipping",
    "tags": [
      "Chuck 70",
      "Essential",
      "High Top",
      "Canvas"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Sale"
  },
  {
    "id": "ls-013",
    "name": "Vans Old Skool Core Classics",
    "brand": "Vans",
    "model": "Old Skool",
    "sku": "VN000D3HY28",
    "category": "Casual",
    "subCategory": "Skate",
    "gender": "Unisex",
    "colorway": "Black / White",
    "material": "Sturdy Canvas & Suede Uppers",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Permanent Collection",
    "retailPrice": 5499,
    "sellingPrice": 4999,
    "discount": 9,
    "stock": 14,
    "sizes": [
      6,
      7,
      8,
      9,
      10,
      11
    ],
    "availableSizes": [
      7,
      8,
      9,
      10
    ],
    "seller": {
      "id": "shop-06",
      "name": "Street Sole",
      "location": "Kolkata, IN",
      "verified": true,
      "rating": 4.84,
      "reviewCount": 88
    },
    "images": [
      "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "First debuted in 1977 as \"Style 36\" showcasing the famous Vans sidestripe sketched by Paul Van Doren, remaining a skate subculture badge of honor.",
    "features": [
      "Durable suede and canvas uppers",
      "Reinforced toe caps to withstand repeated wear",
      "Supportive padded collars for flexibility",
      "Signature rubber waffle outsoles"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Fast Dispatch",
    "tags": [
      "Sidestripe",
      "Skateboarding",
      "Waffle Sole"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Sale"
  },
  {
    "id": "ls-014",
    "name": "Puma Suede Classic XXI",
    "brand": "Puma",
    "model": "Suede Classic",
    "sku": "374915-01",
    "category": "Casual",
    "subCategory": "B-Boy Heritage",
    "gender": "Unisex",
    "colorway": "Peacoat Navy / White",
    "material": "Full Suede Upper & Synthetic Lining",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Permanent Collection",
    "retailPrice": 6999,
    "sellingPrice": 6299,
    "discount": 10,
    "stock": 8,
    "sizes": [
      7,
      8,
      8.5,
      9,
      10,
      11
    ],
    "availableSizes": [
      7,
      8,
      9,
      10
    ],
    "seller": {
      "id": "shop-07",
      "name": "Premium Kicks",
      "location": "Chennai, IN",
      "verified": true,
      "rating": 4.87,
      "reviewCount": 76
    },
    "images": [
      "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Steeped in 1968 Olympic history and 1980s b-boy breakdancing revolution, the Suede Classic XXI stays loyal to the heritage silhouette with refined craftsmanship.",
    "features": [
      "Classic low-rise silhouette with full suede upper",
      "Comfort sockliner for instant step-in cushioning",
      "PUMA Formstrip on medial and lateral sides",
      "Rubber midsole and textured grip outsole"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Germany",
    "shipping": "Standard Free Shipping",
    "tags": [
      "Suede",
      "B-Boy",
      "Formstrip"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-015",
    "name": "Reebok Club C 85 Vintage",
    "brand": "Reebok",
    "model": "Club C 85",
    "sku": "V67899",
    "category": "Casual",
    "subCategory": "Tennis Heritage",
    "gender": "Unisex",
    "colorway": "Chalk / Glen Green",
    "material": "Garment Leather & Terry Cloth Lining",
    "condition": "New",
    "releaseYear": 2022,
    "releaseDate": "Mar 15, 2022",
    "retailPrice": 7999,
    "sellingPrice": 7999,
    "discount": 0,
    "stock": 10,
    "sizes": [
      7,
      8,
      8.5,
      9,
      10,
      11
    ],
    "availableSizes": [
      7,
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-02",
      "name": "Sole Society",
      "location": "Bengaluru, IN",
      "verified": true,
      "rating": 4.88,
      "reviewCount": 189
    },
    "images": [
      "https://images.unsplash.com/photo-1595341888016-a392ef81b7de?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Clean court lines, supple garment leather, and a nostalgic Union Jack window box emblem give the Club C 85 Vintage unmatched retro minimalism.",
    "features": [
      "Supple garment leather for instant broken-in comfort",
      "Molded EVA midsole provides lightweight cushioning",
      "High-abrasion rubber outsole adds durable responsiveness",
      "Plush terry cloth interior lining"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United Kingdom",
    "shipping": "Standard Delivery",
    "tags": [
      "Tennis",
      "Vintage Chalk",
      "Minimalist"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-016",
    "name": "Timberland 6-Inch Premium Waterproof Boot",
    "brand": "Timberland",
    "model": "6-Inch Premium",
    "sku": "TB010061713",
    "category": "Boots",
    "subCategory": "Outdoor / Work",
    "gender": "Men",
    "colorway": "Wheat Nubuck",
    "material": "Waterproof Better Leather & PrimaLoft",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Permanent Collection",
    "retailPrice": 19999,
    "sellingPrice": 19999,
    "discount": 0,
    "stock": 4,
    "sizes": [
      7,
      8,
      9,
      10,
      11
    ],
    "availableSizes": [
      8,
      9,
      10
    ],
    "seller": {
      "id": "shop-08",
      "name": "The Shoe Collector",
      "location": "Chandigarh, IN",
      "verified": true,
      "rating": 4.91,
      "reviewCount": 115
    },
    "images": [
      "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The original yellow boot that started it all in 1973. Direct-attach, seam-sealed waterproof construction with 400g of PrimaLoft ECO insulation.",
    "features": [
      "Premium waterproof nubuck leather from a silver-rated tannery",
      "Seam-sealed waterproof construction",
      "400 grams of PrimaLoft insulation keeps feet warm",
      "Anti-fatigue removable footbed provides all-day support"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Heavy Parcel Insured Shipping",
    "tags": [
      "Yellow Boot",
      "Waterproof",
      "Heritage Rugged"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-017",
    "name": "Nike Air Force 1 '07",
    "brand": "Nike",
    "model": "Air Force 1",
    "sku": "CW2288-111",
    "category": "Sneakers",
    "subCategory": "Classic",
    "gender": "Unisex",
    "colorway": "Triple White",
    "material": "Crisp Full Grain Leather",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Permanent Collection",
    "retailPrice": 8495,
    "sellingPrice": 8495,
    "discount": 0,
    "stock": 20,
    "sizes": [
      6,
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      11,
      12
    ],
    "availableSizes": [
      6,
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      11,
      12
    ],
    "seller": {
      "id": "shop-01",
      "name": "Sneaker Vault",
      "location": "Mumbai, IN",
      "verified": true,
      "rating": 4.95,
      "reviewCount": 312
    },
    "images": [
      "https://images.unsplash.com/photo-1600269452121-4f2416e55c28?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The radiance lives on with the b-ball icon that puts a fresh spin on what you know best: stitched overlays, bold accents and the perfect amount of flash.",
    "features": [
      "Stitched leather overlays on the upper add heritage style",
      "Originally designed for performance hoops, Nike Air cushioning adds lightweight comfort",
      "Padded low-cut collar looks sleek and feels great",
      "Perforations on the toe for breathability"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Same Day Dispatch",
    "tags": [
      "Triple White",
      "Uptowns",
      "All Time Classic"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-018",
    "name": "Adidas Gazelle Indoor",
    "brand": "Adidas",
    "model": "Gazelle Indoor",
    "sku": "H06122",
    "category": "Casual",
    "subCategory": "Terrace",
    "gender": "Unisex",
    "colorway": "Blue Fusion / Cloud White / Gold Metallic",
    "material": "Velvety Suede & Translucent Gum Sole",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Apr 12, 2023",
    "retailPrice": 11999,
    "sellingPrice": 11999,
    "discount": 0,
    "stock": 6,
    "sizes": [
      6,
      7,
      8,
      9,
      10
    ],
    "availableSizes": [
      7,
      8,
      9,
      10
    ],
    "seller": {
      "id": "shop-02",
      "name": "Sole Society",
      "location": "Bengaluru, IN",
      "verified": true,
      "rating": 4.88,
      "reviewCount": 189
    },
    "images": [
      "https://images.unsplash.com/photo-1543508282-6319a3e2621f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Reviving a 1979 classic with translucent gum rubber wrap-around cupsoles and premium vibrant pigskin suede that pays homage to indoor sports archives.",
    "features": [
      "Plush pigskin suede upper with contrast leather stripes",
      "Translucent gum rubber wrap-around cupsole",
      "Trefoil pattern tread provides superior multi-directional grip",
      "Metallic gold Gazelle lettering"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Germany",
    "shipping": "Standard Free Shipping",
    "tags": [
      "Gazelle",
      "Translucent Gum",
      "Bright Suede"
    ],
    "isFeatured": false,
    "isNewArrival": true,
    "isTrending": false,
    "badge": "New"
  },
  {
    "id": "ls-019",
    "name": "ASICS GEL-NYC",
    "brand": "ASICS",
    "model": "GEL-NYC",
    "sku": "1201A789-103",
    "category": "Sneakers",
    "subCategory": "Y2K Tech",
    "gender": "Unisex",
    "colorway": "White / Steel Grey",
    "material": "Mesh, Synthetic Leather & GEL Midsole",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Mar 03, 2023",
    "retailPrice": 13999,
    "sellingPrice": 14999,
    "discount": 0,
    "stock": 8,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-04",
      "name": "Urban Kicks",
      "location": "Hyderabad, IN",
      "verified": true,
      "rating": 4.82,
      "reviewCount": 96
    },
    "images": [
      "https://images.unsplash.com/photo-1579338559194-a162d19bf842?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Sourcing inspiration from heritage performance running styles. Upper references the GEL-NIMBUS 3 while tooling is borrowed from the GEL-CUMULUS 16.",
    "features": [
      "Combination of lightweight foams and GEL technology inserts",
      "Dual GEL units in the heel and forefoot for advanced comfort",
      "Retro runner mesh with dimensional synthetic leather panels",
      "Durable rubber outsole with high-abrasion zones"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Japan",
    "shipping": "Insured Courier",
    "tags": [
      "NYC Hybrid",
      "Comfort Tech",
      "Silver Grey"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": false,
    "badge": "New"
  },
  {
    "id": "ls-020",
    "name": "Nike Air Max 90 Infrared",
    "brand": "Nike",
    "model": "Air Max 90",
    "sku": "CT1685-100",
    "category": "Sneakers",
    "subCategory": "Heritage",
    "gender": "Unisex",
    "colorway": "White / Black / Cool Grey / Radiant Red",
    "material": "Stitched Overlays & TPU Accents",
    "condition": "New",
    "releaseYear": 2020,
    "releaseDate": "Nov 09, 2020",
    "retailPrice": 11495,
    "sellingPrice": 16999,
    "discount": 0,
    "stock": 3,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10
    ],
    "availableSizes": [
      8,
      9,
      10
    ],
    "seller": {
      "id": "shop-01",
      "name": "Sneaker Vault",
      "location": "Mumbai, IN",
      "verified": true,
      "rating": 4.95,
      "reviewCount": 312
    },
    "images": [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Recrafted with original 1990 recraft shape, plush collar, TPU ribbing and the incendiary Radiant Red / Infrared accents that forever marked Nike history.",
    "features": [
      "Max Air cushioning in heel delivers unbelievable comfort",
      "Padded low-top collar feels soft and comfortable",
      "Rubber Waffle outsole adds heritage look, traction and durability",
      "Stitched overlays and TPU accents add durability"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Vault Insured Shipping",
    "tags": [
      "Infrared",
      "Tinker Hatfield",
      "OG Shape"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-021",
    "name": "Air Jordan 3 Retro 'White Cement Reimagined'",
    "brand": "Jordan",
    "model": "Air Jordan 3",
    "sku": "DN3707-100",
    "category": "Sneakers",
    "subCategory": "Retro Basketball",
    "gender": "Men",
    "colorway": "Summit White / Fire Red / Cement Grey",
    "material": "Full Grain Leather & Elephant Print",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Mar 11, 2023",
    "retailPrice": 19995,
    "sellingPrice": 26500,
    "discount": 0,
    "stock": 4,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10,
      10.5,
      11
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10,
      11
    ],
    "seller": {
      "id": "shop-the-sneaker-room",
      "name": "Deadstock Room",
      "location": "New York, US",
      "verified": true,
      "rating": 4.94,
      "reviewCount": 440
    },
    "images": [
      "https://images.unsplash.com/photo-1597045566677-8cf032ed6634?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Celebrating 35 years of the iconic AJ3 with aged sail accents, OG elephant print overlays, and Nike Air branding on the heel tab.",
    "features": [
      "Original 1988 specification shape",
      "Visible Air-Sole unit",
      "Genuine leather upper",
      "Vintage finish midsole"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Insured Priority",
    "tags": [
      "Elephant Print",
      "Tinker Hatfield",
      "OG All"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Grail"
  },
  {
    "id": "ls-022",
    "name": "Nike Dunk Low Retro 'Syracuse'",
    "brand": "Nike",
    "model": "Dunk Low",
    "sku": "CU1726-101",
    "category": "Sneakers",
    "subCategory": "Collegiate",
    "gender": "Unisex",
    "colorway": "Orange Blaze / White",
    "material": "Smooth Leather",
    "condition": "New",
    "releaseYear": 2022,
    "releaseDate": "Nov 01, 2022",
    "retailPrice": 8995,
    "sellingPrice": 18000,
    "discount": 0,
    "stock": 5,
    "sizes": [
      7,
      8,
      8.5,
      9,
      9.5,
      10
    ],
    "availableSizes": [
      7,
      8,
      9,
      10
    ],
    "seller": {
      "id": "shop-the-sneaker-room",
      "name": "Deadstock Room",
      "location": "New York, US",
      "verified": true,
      "rating": 4.94,
      "reviewCount": 440
    },
    "images": [
      "https://images.unsplash.com/photo-1605348532760-6753d2c43329?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Direct homage to the legendary 1985 Be True To Your School pack with vibrant Syracuse orange overlays on crisp white leather.",
    "features": [
      "Plush low-cut padded collar",
      "Perforated toe box for ventilation",
      "Contrast orange rubber pivot outsole"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Fast Dispatch",
    "tags": [
      "Be True",
      "College",
      "Dunk"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-023",
    "name": "Air Jordan 4 Retro 'Bred Reimagined'",
    "brand": "Jordan",
    "model": "Air Jordan 4",
    "sku": "FV5029-006",
    "category": "Sneakers",
    "subCategory": "Retro Basketball",
    "gender": "Men",
    "colorway": "Black / Fire Red / Cement Grey / Summit White",
    "material": "Premium Tumbled Leather",
    "condition": "New",
    "releaseYear": 2024,
    "releaseDate": "Feb 17, 2024",
    "retailPrice": 19995,
    "sellingPrice": 27500,
    "discount": 0,
    "stock": 6,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10,
      10.5,
      11
    ],
    "availableSizes": [
      8,
      9,
      9.5,
      10,
      11
    ],
    "seller": {
      "id": "shop-the-sneaker-room",
      "name": "Deadstock Room",
      "location": "New York, US",
      "verified": true,
      "rating": 4.94,
      "reviewCount": 440
    },
    "images": [
      "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Reimagining the 1989 classic in supple tumbled black leather replacing original nubuck, complete with Nike Air heel insignia.",
    "features": [
      "Premium leather replacement for nubuck",
      "Molded plastic eyelets and wings",
      "Visible Air unit in heel"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Vault Insured",
    "tags": [
      "Bred",
      "Reimagined",
      "OG Heel"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-024",
    "name": "Travis Scott x Air Jordan 1 Low 'Reverse Mocha'",
    "brand": "Jordan",
    "model": "Air Jordan 1 Low",
    "sku": "DM7866-162",
    "category": "Sneakers",
    "subCategory": "Archive & Grails",
    "gender": "Unisex",
    "colorway": "Sail / University Red / Ridgerock",
    "material": "Nubuck & Tumbled Leather",
    "condition": "New",
    "releaseYear": 2022,
    "releaseDate": "Jul 21, 2022",
    "retailPrice": 15995,
    "sellingPrice": 89999,
    "discount": 0,
    "stock": 2,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10
    ],
    "availableSizes": [
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-sneaker-vault",
      "name": "Sneaker Vault",
      "location": "Mumbai, IN",
      "verified": true,
      "rating": 4.95,
      "reviewCount": 520
    },
    "images": [
      "https://images.unsplash.com/photo-1656944227421-416b1d2186c9?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Featuring the signature oversized backward Swoosh, Cactus Jack heel embroidery, and an aged sail midsole on rich Ridgerock nubuck.",
    "features": [
      "Signature backward oversized Swoosh",
      "Cactus Jack and Wings heel embroidery",
      "Dual-laced package with wax laces"
    ],
    "authenticityStatus": "Verified Authentic by Listed Check",
    "country": "United States",
    "shipping": "Armored Vault Courier",
    "tags": [
      "Travis Scott",
      "Cactus Jack",
      "Grail"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Grail"
  },
  {
    "id": "ls-025",
    "name": "Air Jordan 4 Retro 'Military Black'",
    "brand": "Jordan",
    "model": "Air Jordan 4",
    "sku": "DH6927-111",
    "category": "Sneakers",
    "subCategory": "Retro Basketball",
    "gender": "Unisex",
    "colorway": "White / Black / Neutral Grey",
    "material": "Smooth Leather & Grey Suede Mudguard",
    "condition": "New",
    "releaseYear": 2022,
    "releaseDate": "May 21, 2022",
    "retailPrice": 17995,
    "sellingPrice": 31500,
    "discount": 0,
    "stock": 5,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-sneaker-vault",
      "name": "Sneaker Vault",
      "location": "Mumbai, IN",
      "verified": true,
      "rating": 4.95,
      "reviewCount": 520
    },
    "images": [
      "https://images.unsplash.com/photo-1579198413527-1d9d1a80dff8?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "A monochrome spin on the 1989 Military Blue, swapping blue for pitch black accents with light grey suede toe accents.",
    "features": [
      "White leather upper with grey suede overlay",
      "Black molded TPU eyelets and heel tab",
      "Polyurethane midsole with visible Air"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Insured Priority",
    "tags": [
      "Military",
      "Clean Retro",
      "Black White"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-026",
    "name": "Salomon XT-6 'Vanilla Ice / White'",
    "brand": "Salomon",
    "model": "XT-6",
    "sku": "L41751400",
    "category": "Running",
    "subCategory": "Gorpcore & Trail",
    "gender": "Unisex",
    "colorway": "Vanilla Ice / White / Almond Milk",
    "material": "Abrasion-resistant TPU & Mono-mesh",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Aug 10, 2023",
    "retailPrice": 17999,
    "sellingPrice": 19500,
    "discount": 0,
    "stock": 7,
    "sizes": [
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      10.5
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-the-shoe-collector",
      "name": "Collectors Club",
      "location": "Stockholm, SE",
      "verified": true,
      "rating": 4.93,
      "reviewCount": 390
    },
    "images": [
      "https://images.unsplash.com/photo-1588117305388-c2631a279f82?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Originally launched in 2013 for ultra-distance runners, the XT-6 has become the world’s quintessential gorpcore trail silhouette.",
    "features": [
      "Agile Chassis System (ACS) for downhill stabilization",
      "Quicklace single-pull closure",
      "Contagrip chevron lug outsole"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "France",
    "shipping": "Tracked Air Dispatch",
    "tags": [
      "Gorpcore",
      "Trail Running",
      "Quicklace"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-027",
    "name": "Salomon ACS Pro Advanced Metal",
    "brand": "Salomon",
    "model": "ACS Pro",
    "sku": "L41639500",
    "category": "Running",
    "subCategory": "Gorpcore & Trail",
    "gender": "Unisex",
    "colorway": "Metal / Frost Grey / Silver",
    "material": "Kurim Envelope Structure & 3D Open Mesh",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Sep 15, 2023",
    "retailPrice": 19999,
    "sellingPrice": 18499,
    "discount": 8,
    "stock": 6,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      10,
      11
    ],
    "availableSizes": [
      8,
      9,
      10
    ],
    "seller": {
      "id": "shop-the-shoe-collector",
      "name": "Collectors Club",
      "location": "Stockholm, SE",
      "verified": true,
      "rating": 4.93,
      "reviewCount": 390
    },
    "images": [
      "https://images.unsplash.com/photo-1551107696-a4b0c5a0d9a2?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1600269452121-4f2416e55c28?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Technical mid-2000s icon re-engineered with modern Kurim cage construction and dual Airflow lateral ventilation openings.",
    "features": [
      "Dual lateral Airflow channels",
      "Kurim structural cage",
      "Molded OrthoLite sockliner"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "France",
    "shipping": "Insured Express",
    "tags": [
      "ACS Pro",
      "Technical Cage",
      "Silver Runner"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": false,
    "badge": "New"
  },
  {
    "id": "ls-028",
    "name": "Hoka One One Tor Ultra Low Taupe",
    "brand": "Hoka",
    "model": "Tor Ultra Low",
    "sku": "1130310-TP",
    "category": "Running",
    "subCategory": "Gorpcore & Trail",
    "gender": "Unisex",
    "colorway": "Taupe / Castlerock / Sand",
    "material": "Sierra Leather, Cordura Mesh & eVent Waterproof",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Oct 20, 2023",
    "retailPrice": 19500,
    "sellingPrice": 21000,
    "discount": 0,
    "stock": 4,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-the-shoe-collector",
      "name": "Collectors Club",
      "location": "Stockholm, SE",
      "verified": true,
      "rating": 4.93,
      "reviewCount": 390
    },
    "images": [
      "https://images.unsplash.com/photo-1460353581641-37baddab0fa2?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The definitive hybrid hiker combining running shoe cushioning with high-traction Vibram Megagrip lugged outsoles.",
    "features": [
      "Vibram Megagrip outsole with 5mm lugs",
      "eVent waterproof bootie lining",
      "Meta-Rocker geometry for smooth transition"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Priority Express",
    "tags": [
      "Vibram",
      "Waterproof",
      "Hoka"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Verified"
  },
  {
    "id": "ls-029",
    "name": "Maison Margiela Replica GAT White",
    "brand": "Maison Margiela",
    "model": "Replica Sneaker",
    "sku": "S57WS0236",
    "category": "Casual",
    "subCategory": "Archive & Luxury",
    "gender": "Unisex",
    "colorway": "White / Light Grey Suede / Natural Gum",
    "material": "100% Italian Nappa Calfskin & Suede",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Jan 15, 2023",
    "retailPrice": 48000,
    "sellingPrice": 42500,
    "discount": 11,
    "stock": 3,
    "sizes": [
      40,
      41,
      42,
      43,
      44
    ],
    "availableSizes": [
      41,
      42,
      43
    ],
    "seller": {
      "id": "shop-maison-sneaker",
      "name": "Maison Sneaker",
      "location": "Lyon, FR",
      "verified": true,
      "rating": 4.95,
      "reviewCount": 180
    },
    "images": [
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Inspired by 1970s Austrian sports shoes. Crafted from ultra-supple Italian calfskin with leather insoles and signature numerical tongue patch.",
    "features": [
      "Handcrafted in Italy",
      "Signature white basting stitch on heel",
      "Soft lambskin interior lining"
    ],
    "authenticityStatus": "Verified Luxury Provenance",
    "country": "Italy",
    "shipping": "White Glove Insured",
    "tags": [
      "Margiela",
      "GAT",
      "Luxury Nappa"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Luxury"
  },
  {
    "id": "ls-030",
    "name": "Common Projects Original Achilles Low",
    "brand": "Common Projects",
    "model": "Original Achilles",
    "sku": "CP-1528-0506",
    "category": "Casual",
    "subCategory": "Archive & Luxury",
    "gender": "Men",
    "colorway": "Triple White",
    "material": "Full-Grain Italian Leather & Stitched Margom Sole",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Mar 10, 2023",
    "retailPrice": 36000,
    "sellingPrice": 31000,
    "discount": 14,
    "stock": 5,
    "sizes": [
      40,
      41,
      42,
      43,
      44,
      45
    ],
    "availableSizes": [
      41,
      42,
      43,
      44
    ],
    "seller": {
      "id": "shop-maison-sneaker",
      "name": "Maison Sneaker",
      "location": "Lyon, FR",
      "verified": true,
      "rating": 4.95,
      "reviewCount": 180
    },
    "images": [
      "https://images.unsplash.com/photo-1520639888713-7851133b1ed0?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The archetype of luxury minimalism. Clean lines, stitched Margom rubber cupsole, and proprietary gold foil article number stamp.",
    "features": [
      "Signature gold foil serial code on heel",
      "Italian leather lining and footbed",
      "Hand-stitched Margom outsole"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Italy",
    "shipping": "Priority Express",
    "tags": [
      "Minimalist",
      "Italian Leather",
      "Achilles"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-031",
    "name": "Nike Air Max 95 OG 'Neon'",
    "brand": "Nike",
    "model": "Air Max 95",
    "sku": "CT1689-001",
    "category": "Sneakers",
    "subCategory": "Archive & Grails",
    "gender": "Men",
    "colorway": "Black / Neon Yellow / Light Graphite",
    "material": "Layered Suede Ribbing & Breathable Mesh",
    "condition": "New",
    "releaseYear": 2020,
    "releaseDate": "Dec 17, 2020",
    "retailPrice": 15995,
    "sellingPrice": 22500,
    "discount": 0,
    "stock": 4,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-kicks-lab",
      "name": "Kicks Lab Harinoki",
      "location": "Kyoto, JP",
      "verified": true,
      "rating": 4.96,
      "reviewCount": 470
    },
    "images": [
      "https://images.unsplash.com/photo-1512374382149-233c42b6a83b?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Sergio Lozano’s human anatomy-inspired masterpiece featuring graduated grey ribs, spine-like lace loops, and iconic forefoot Neon Air bubbles.",
    "features": [
      "Dual-chamber forefoot and heel visible Air",
      "Anatomy-inspired suede gradient panels",
      "3M reflective heel and tongue accents"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Japan",
    "shipping": "Tracked Air Express",
    "tags": [
      "Neon",
      "Air Max 95",
      "Sergio Lozano"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Grail"
  },
  {
    "id": "ls-032",
    "name": "New Balance 991v2 Made in UK",
    "brand": "New Balance",
    "model": "991v2",
    "sku": "U991GL2",
    "category": "Running",
    "subCategory": "Archive & Luxury",
    "gender": "Unisex",
    "colorway": "Grey / Castlerock / Silver",
    "material": "Premium Pigskin Suede & ABZORB SBS Pods",
    "condition": "New",
    "releaseYear": 2024,
    "releaseDate": "Jan 25, 2024",
    "retailPrice": 22999,
    "sellingPrice": 24999,
    "discount": 0,
    "stock": 5,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10,
      10.5
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-kicks-lab",
      "name": "Kicks Lab Harinoki",
      "location": "Kyoto, JP",
      "verified": true,
      "rating": 4.96,
      "reviewCount": 470
    },
    "images": [
      "https://images.unsplash.com/photo-1514989940723-e8e51635b782?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Handcrafted in Flimby, Cumbria. Upgraded with modern FuelCell midsole cushioning while maintaining the iconic English heritage silhouette.",
    "features": [
      "Made in UK Flimby factory",
      "Full-length FuelCell foam with ABZORB SBS",
      "Reflective N logo and tongue badge"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United Kingdom",
    "shipping": "Insured Tracked",
    "tags": [
      "Made in UK",
      "Flimby",
      "FuelCell"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": false,
    "badge": "New"
  },
  {
    "id": "ls-033",
    "name": "Air Jordan 1 High 1985 Neutral Grey",
    "brand": "Jordan",
    "model": "Air Jordan 1 High 85",
    "sku": "BQ4422-100",
    "category": "Sneakers",
    "subCategory": "Archive & Grails",
    "gender": "Men",
    "colorway": "White / Neutral Grey",
    "material": "Heavyweight Spec Calfskin & Suede Swoosh",
    "condition": "New",
    "releaseYear": 2021,
    "releaseDate": "Feb 10, 2021",
    "retailPrice": 19995,
    "sellingPrice": 145000,
    "discount": 0,
    "stock": 1,
    "sizes": [
      9,
      9.5,
      10
    ],
    "availableSizes": [
      9.5
    ],
    "seller": {
      "id": "shop-chateau-kicks",
      "name": "Château de Kicks",
      "location": "Bordeaux, FR",
      "verified": true,
      "rating": 4.99,
      "reviewCount": 510
    },
    "images": [
      "https://images.unsplash.com/photo-1767440557889-6170f1fd85e2?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The holy grail of 1985 reproductions. True-to-original toe-spring, thick cut leather collars, individual hangtag, and retro tote bag.",
    "features": [
      "1985 original pattern cut and high collar",
      "Neutral grey suede Swoosh and ankle collar",
      "Numbered hangtag with individual pair count"
    ],
    "authenticityStatus": "Triple Verified Museum Grade",
    "country": "France",
    "shipping": "Armored Vault Courier",
    "tags": [
      "1985 Cut",
      "Neutral Grey",
      "Historic Grail"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Grail"
  },
  {
    "id": "ls-034",
    "name": "Adidas Forum 84 High OG Blue",
    "brand": "Adidas",
    "model": "Forum 84 High",
    "sku": "FY7793",
    "category": "Casual",
    "subCategory": "Retro Basketball",
    "gender": "Unisex",
    "colorway": "Cloud White / Blue Thread / Off White",
    "material": "Aged Leather, Diluted Suede & Ankle Strap",
    "condition": "New",
    "releaseYear": 2021,
    "releaseDate": "Jan 22, 2021",
    "retailPrice": 11999,
    "sellingPrice": 12999,
    "discount": 0,
    "stock": 6,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-chateau-kicks",
      "name": "Château de Kicks",
      "location": "Bordeaux, FR",
      "verified": true,
      "rating": 4.99,
      "reviewCount": 510
    },
    "images": [
      "https://images.unsplash.com/photo-1696979863070-4cafe8e1ce0b?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The 1984 hardwood luxury icon revived with genuine dilluted blue suede stripes, crinkled ankle leather, and signature cross-strap ankle lockdown.",
    "features": [
      "Signature X-ankle strap with velcro lock",
      "Aged sail rubber midsole",
      "Trefoil debossed quarter branding"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Germany",
    "shipping": "Standard Express",
    "tags": [
      "Forum 84",
      "High Top",
      "Vintage Basketball"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-035",
    "name": "Veja Campo Extra White Black Sole",
    "brand": "Veja",
    "model": "Campo",
    "sku": "CP0501537",
    "category": "Casual",
    "subCategory": "Sustainable",
    "gender": "Unisex",
    "colorway": "Extra White / Black",
    "material": "ChromeFree Leather & Amazonian Wild Rubber",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Apr 05, 2023",
    "retailPrice": 14500,
    "sellingPrice": 13500,
    "discount": 7,
    "stock": 8,
    "sizes": [
      39,
      40,
      41,
      42,
      43,
      44
    ],
    "availableSizes": [
      40,
      41,
      42,
      43
    ],
    "seller": {
      "id": "shop-copenhagen-sole",
      "name": "Copenhagen Sole",
      "location": "Copenhagen, DK",
      "verified": true,
      "rating": 4.91,
      "reviewCount": 290
    },
    "images": [
      "https://images.unsplash.com/photo-1670809782681-49adc203cb5f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Sustainably crafted from ChromeFree bovine leather in Southern Brazil, lined with 100% recycled polyester tech fabric and wild rubber soles.",
    "features": [
      "ChromeFree eco-tanned leather",
      "Amazonian forest wild rubber sole",
      "Organic cotton laces"
    ],
    "authenticityStatus": "Verified Sustainable",
    "country": "Brazil",
    "shipping": "Eco Courier",
    "tags": [
      "Veja",
      "Sustainable",
      "ChromeFree"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-036",
    "name": "New Balance 990v4 Core Grey",
    "brand": "New Balance",
    "model": "990v4",
    "sku": "U990GR4",
    "category": "Running",
    "subCategory": "Archive & Luxury",
    "gender": "Unisex",
    "colorway": "Castlerock Grey / Silver",
    "material": "Pigskin Suede & ENCAP Cushioning",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Jul 28, 2023",
    "retailPrice": 21999,
    "sellingPrice": 20500,
    "discount": 7,
    "stock": 5,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-copenhagen-sole",
      "name": "Copenhagen Sole",
      "location": "Copenhagen, DK",
      "verified": true,
      "rating": 4.91,
      "reviewCount": 290
    },
    "images": [
      "https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Beloved Teddy Santis favourite silhouette. Premium pigskin suede, 3M reflective tabs, and lightweight ENCAP foam midsole support.",
    "features": [
      "Made in USA domestic craftsmanship",
      "ENCAP midsole durability rim",
      "Classic 990v4 mesh quarter vents"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Insured Tracked",
    "tags": [
      "Made in USA",
      "990v4",
      "Grey Dada"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Verified"
  },
  {
    "id": "ls-037",
    "name": "Off-White x Nike Dunk Low Lot 01 of 50",
    "brand": "Nike",
    "model": "Dunk Low Off-White",
    "sku": "DM1602-127",
    "category": "Sneakers",
    "subCategory": "Archive & Grails",
    "gender": "Men",
    "colorway": "White / Metallic Silver / Sail",
    "material": "Smooth Leather, Metallic Canvas & Overlace Cable",
    "condition": "New",
    "releaseYear": 2021,
    "releaseDate": "Aug 09, 2021",
    "retailPrice": 15995,
    "sellingPrice": 78000,
    "discount": 0,
    "stock": 2,
    "sizes": [
      8.5,
      9,
      9.5,
      10
    ],
    "availableSizes": [
      9,
      9.5
    ],
    "seller": {
      "id": "shop-pacific-grails",
      "name": "Pacific Grails",
      "location": "San Francisco, US",
      "verified": true,
      "rating": 4.93,
      "reviewCount": 340
    },
    "images": [
      "https://images.unsplash.com/photo-1528701800487-ba01fea498c0?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The apex grail of Virgil Abloh’s Dear Summer 50-pair collection. Triple white leather base with gleaming metallic silver Swoosh and sail sole.",
    "features": [
      "Metallic silver foil Swoosh",
      "Flywire secondary lace system",
      "Lot 01 badge on lateral midsole",
      "Signature Helvetica medial text"
    ],
    "authenticityStatus": "Triple Verified Listed Check",
    "country": "United States",
    "shipping": "Armored Vault Courier",
    "tags": [
      "Virgil Abloh",
      "Off-White",
      "Lot 01"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Grail"
  },
  {
    "id": "ls-038",
    "name": "Nike SB Dunk Low 'What The Paul'",
    "brand": "Nike",
    "model": "SB Dunk Low",
    "sku": "CZ2239-600",
    "category": "Sneakers",
    "subCategory": "Skate & Streetwear",
    "gender": "Men",
    "colorway": "Multi-Color / Multi-Material Mashup",
    "material": "Elephant Print, Mexican Blanket & Rainbow Suede",
    "condition": "New",
    "releaseYear": 2021,
    "releaseDate": "May 24, 2021",
    "retailPrice": 12995,
    "sellingPrice": 55000,
    "discount": 0,
    "stock": 2,
    "sizes": [
      8.5,
      9,
      9.5,
      10
    ],
    "availableSizes": [
      9,
      10
    ],
    "seller": {
      "id": "shop-pacific-grails",
      "name": "Pacific Grails",
      "location": "San Francisco, US",
      "verified": true,
      "rating": 4.93,
      "reviewCount": 340
    },
    "images": [
      "https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Celebrating skate icon Paul Rodriguez’s signature Nike lineage, combining motifs from the P-Rod 1 J-Rod, Mexican Blanket, and Stash collaborations.",
    "features": [
      "Asymmetrical left and right shoe patchwork",
      "Zoom Air unit in sockliner",
      "P-Rod championship lace dubrae"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Insured Courier",
    "tags": [
      "What The",
      "P-Rod",
      "SB Dunk"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Grail"
  },
  {
    "id": "ls-039",
    "name": "Air Max 1 Travis Scott Baroque Brown",
    "brand": "Nike",
    "model": "Air Max 1",
    "sku": "DO9392-200",
    "category": "Sneakers",
    "subCategory": "Archive & Grails",
    "gender": "Unisex",
    "colorway": "Baroque Brown / Lemon Drop / Wheat",
    "material": "Nubuck, Patterned Webbing & Reverse Swoosh",
    "condition": "New",
    "releaseYear": 2022,
    "releaseDate": "May 27, 2022",
    "retailPrice": 14995,
    "sellingPrice": 36000,
    "discount": 0,
    "stock": 3,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10
    ],
    "availableSizes": [
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-pacific-grails",
      "name": "Pacific Grails",
      "location": "San Francisco, US",
      "verified": true,
      "rating": 4.93,
      "reviewCount": 340
    },
    "images": [
      "https://images.unsplash.com/photo-1562183241-b937e95585b6?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Outdoor-inspired iteration featuring earthy Baroque Brown overlays, patterned ghillie lace webbing, and opaque bubble window.",
    "features": [
      "Reverse oversized Swoosh",
      "Cactus Corporation rubberized patch",
      "Hiker-style round rope laces"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Insured Priority",
    "tags": [
      "Travis Scott",
      "Air Max 1",
      "Baroque Brown"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-040",
    "name": "Peaceminusone x Nike Kwondo 1",
    "brand": "Nike",
    "model": "Kwondo 1",
    "sku": "DH2482-100",
    "category": "Casual",
    "subCategory": "Archive & Luxury",
    "gender": "Unisex",
    "colorway": "Triple White Brogue",
    "material": "Premium Wingtip Brogue Leather",
    "condition": "New",
    "releaseYear": 2021,
    "releaseDate": "Dec 03, 2021",
    "retailPrice": 15995,
    "sellingPrice": 21500,
    "discount": 0,
    "stock": 4,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10
    ],
    "availableSizes": [
      8,
      9,
      10
    ],
    "seller": {
      "id": "shop-seoul-kicks",
      "name": "Seoul Kicks Boutique",
      "location": "Seoul, KR",
      "verified": true,
      "rating": 4.94,
      "reviewCount": 410
    },
    "images": [
      "https://images.unsplash.com/photo-1514327605112-b887c0e61c0a?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Designed in collaboration with K-pop icon G-Dragon. Fusing classical wingtip golf brogue details with Taekwondo athletic shoe aesthetics.",
    "features": [
      "Removable brogue lace shroud",
      "Embroidered Peaceminusone daisy logo on heel",
      "Semi-translucent sole with floral emblem"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "South Korea",
    "shipping": "Tracked Air Dispatch",
    "tags": [
      "G-Dragon",
      "Kwondo 1",
      "Brogue"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-041",
    "name": "Kasina x Nike Dunk Low 'Road Sign'",
    "brand": "Nike",
    "model": "Dunk Low",
    "sku": "CZ6501-100",
    "category": "Sneakers",
    "subCategory": "Archive & Grails",
    "gender": "Men",
    "colorway": "Sail / Neptune Green / Industrial Blue",
    "material": "Rough-Cut Suede & Smooth Leather",
    "condition": "New",
    "releaseYear": 2020,
    "releaseDate": "Sep 18, 2020",
    "retailPrice": 11995,
    "sellingPrice": 38000,
    "discount": 0,
    "stock": 2,
    "sizes": [
      8.5,
      9,
      9.5,
      10
    ],
    "availableSizes": [
      9,
      10
    ],
    "seller": {
      "id": "shop-seoul-kicks",
      "name": "Seoul Kicks Boutique",
      "location": "Seoul, KR",
      "verified": true,
      "rating": 4.94,
      "reviewCount": 410
    },
    "images": [
      "https://images.unsplash.com/photo-1581605405669-fcdf81165afa?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "Honouring Korean streetwear pioneer Kasina and travel along the Gyeongbu Expressway between Busan and Seoul with custom road sign hangtags.",
    "features": [
      "Expressway highway signage graphics",
      "Hairy Neptune Green suede overlays",
      "Kasina logo embroidered on lateral heel"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "South Korea",
    "shipping": "Insured Courier",
    "tags": [
      "Kasina",
      "Seoul",
      "Collector"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Grail"
  },
  {
    "id": "ls-042",
    "name": "New Balance 1906R Protection Pack Castlerock",
    "brand": "New Balance",
    "model": "1906R",
    "sku": "M1906DA",
    "category": "Running",
    "subCategory": "Y2K Tech Runners",
    "gender": "Unisex",
    "colorway": "Castlerock / Harbour Grey / Titanium",
    "material": "Deconstructed Raw-Edged Suede & Open Mesh",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Jan 06, 2023",
    "retailPrice": 15999,
    "sellingPrice": 16999,
    "discount": 0,
    "stock": 6,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-heritage-runners",
      "name": "Heritage Runners",
      "location": "Melbourne, AU",
      "verified": true,
      "rating": 4.89,
      "reviewCount": 190
    },
    "images": [
      "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The raw-edge deconstructed aesthetic applied to the 2000s tech runner, complete with N-Lock lacing webbing and N-ergy cushioning.",
    "features": [
      "Raw, jagged suede overlays",
      "N-Lock lace webbing system",
      "N-ergy shock absorbing sole with Stability Web"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Express Priority",
    "tags": [
      "Protection Pack",
      "1906R",
      "Y2K Tech"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-043",
    "name": "Rick Owens Geobasket Black Milk",
    "brand": "Rick Owens",
    "model": "Geobasket",
    "sku": "RU01B1894-LPO",
    "category": "Casual",
    "subCategory": "Archive & Luxury",
    "gender": "Unisex",
    "colorway": "Black / Milk White",
    "material": "Full Grain Italian Bull Leather & Shark-Tooth Sole",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Mar 01, 2023",
    "retailPrice": 88000,
    "sellingPrice": 74000,
    "discount": 16,
    "stock": 2,
    "sizes": [
      41,
      42,
      43,
      44
    ],
    "availableSizes": [
      42,
      43
    ],
    "seller": {
      "id": "shop-antwerp-guild",
      "name": "Antwerp Footwear Guild",
      "location": "Antwerp, BE",
      "verified": true,
      "rating": 4.97,
      "reviewCount": 330
    },
    "images": [
      "https://images.unsplash.com/photo-1603808033192-082d6919d3e1?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80"
    ],
    "description": "The definitive architectural high-top. Oversized padded tongue, geometric contrast piping, side zip fastening, and razor shark-tooth sole.",
    "features": [
      "Extended exaggerated padded tongue",
      "Heavy-duty silver side zip for easy entry",
      "Handcrafted in Concordia, Italy"
    ],
    "authenticityStatus": "Verified Luxury Provenance",
    "country": "Italy",
    "shipping": "White Glove Armored Delivery",
    "tags": [
      "Rick Owens",
      "Geobasket",
      "Avant-Garde"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Luxury"
  },
  {
    "id": "ls-044",
    "name": "Balenciaga Track Sneaker 2.0 Triple Black",
    "brand": "Balenciaga",
    "model": "Track 2.0",
    "sku": "568614-W2GN1-1000",
    "category": "Running",
    "subCategory": "Archive & Luxury",
    "gender": "Unisex",
    "colorway": "Triple Black",
    "material": "176 Separate Layered Polyurethane & Mesh Panels",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Jun 12, 2023",
    "retailPrice": 79000,
    "sellingPrice": 68000,
    "discount": 14,
    "stock": 3,
    "sizes": [
      40,
      41,
      42,
      43,
      44
    ],
    "availableSizes": [
      41,
      42,
      43
    ],
    "seller": {
      "id": "shop-antwerp-guild",
      "name": "Antwerp Footwear Guild",
      "location": "Antwerp, BE",
      "verified": true,
      "rating": 4.97,
      "reviewCount": 330
    },
    "images": [
      "/static/images/shoes/balenciaga_track_black.jpg",
      "/static/images/shoes/balenciaga_track_black.jpg"
    ],
    "description": "Hyper-complex multi-panel construction composed of 176 individual elements. Sculpted dynamic sole pushes modern footwear design boundaries.",
    "features": [
      "176 complex cut and sewn elements",
      "Track.2 metallic logo badge on tongue",
      "Embroidered shoe size on toe edge"
    ],
    "authenticityStatus": "Verified Luxury Provenance",
    "country": "Italy",
    "shipping": "White Glove Delivery",
    "tags": [
      "Balenciaga",
      "Track 2",
      "Chunky Tech"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Luxury"
  },
  {
    "id": "ls-045",
    "name": "Nike Air Force 1 Low GORE-TEX Medium Olive",
    "brand": "Nike",
    "model": "Air Force 1 GTX",
    "sku": "CK2630-200",
    "category": "Casual",
    "subCategory": "Gorpcore & Trail",
    "gender": "Unisex",
    "colorway": "Medium Olive / Deep Forest / Gold",
    "material": "Waterproof Leather, Ballistic Nylon & GORE-TEX",
    "condition": "New",
    "releaseYear": 2022,
    "releaseDate": "Oct 14, 2022",
    "retailPrice": 13995,
    "sellingPrice": 14999,
    "discount": 0,
    "stock": 5,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8,
      9,
      10
    ],
    "seller": {
      "id": "shop-north-kicks",
      "name": "North Kicks Vault",
      "location": "Toronto, CA",
      "verified": true,
      "rating": 4.9,
      "reviewCount": 250
    },
    "images": [
      "/static/images/shoes/nike_af1_olive.jpg",
      "/static/images/shoes/nike_af1_olive.jpg"
    ],
    "description": "Military winterized execution of the AF1. Sealed waterproof bootie inner lining and tonal GORE-TEX embroidery on the rear lateral heel.",
    "features": [
      "GORE-TEX waterproof breathable membrane",
      "Water-wicking flat laces",
      "Tough lugged pivot circle rubber sole"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Priority Express",
    "tags": [
      "GORE-TEX",
      "Waterproof",
      "Air Force 1"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  },
  {
    "id": "ls-046",
    "name": "Arc'teryx Norvan Nivalis GTX Black",
    "brand": "Arc'teryx",
    "model": "Norvan Nivalis GTX",
    "sku": "X000007284",
    "category": "Running",
    "subCategory": "Gorpcore & Trail",
    "gender": "Unisex",
    "colorway": "Black / Dark Solitude",
    "material": "Water-resistant Stretch Gaiter & Vibram Litebase",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Nov 05, 2023",
    "retailPrice": 24000,
    "sellingPrice": 23000,
    "discount": 4,
    "stock": 4,
    "sizes": [
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-north-kicks",
      "name": "North Kicks Vault",
      "location": "Toronto, CA",
      "verified": true,
      "rating": 4.9,
      "reviewCount": 250
    },
    "images": [
      "/static/images/shoes/salomon_xt6.jpg",
      "/static/images/shoes/salomon_xt6.jpg"
    ],
    "description": "Engineered for sub-zero mountain trail running. Features an integrated water-shedding zip gaiter and sticky Vibram Megagrip Litebase.",
    "features": [
      "Integrated water-shedding zip gaiter",
      "Vibram Litebase Megagrip with 6mm lugs",
      "GORE-TEX waterproof inner membrane"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "Canada",
    "shipping": "Vault Tracked",
    "tags": [
      "Arc'teryx",
      "GORE-TEX",
      "Alpine Running"
    ],
    "isFeatured": true,
    "isNewArrival": true,
    "isTrending": false,
    "badge": "New"
  },
  {
    "id": "ls-047",
    "name": "New Balance 2002R GORE-TEX Magnet Grey",
    "brand": "New Balance",
    "model": "2002R GTX",
    "sku": "M2002RXA",
    "category": "Running",
    "subCategory": "Gorpcore & Trail",
    "gender": "Unisex",
    "colorway": "Magnet / Grey / Mood Indigo",
    "material": "Weatherized Suede, Ripstop & GORE-TEX Membrane",
    "condition": "New",
    "releaseYear": 2023,
    "releaseDate": "Sep 22, 2023",
    "retailPrice": 18999,
    "sellingPrice": 19999,
    "discount": 0,
    "stock": 6,
    "sizes": [
      7.5,
      8,
      8.5,
      9,
      9.5,
      10,
      10.5,
      11
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10
    ],
    "seller": {
      "id": "shop-north-kicks",
      "name": "North Kicks Vault",
      "location": "Toronto, CA",
      "verified": true,
      "rating": 4.9,
      "reviewCount": 250
    },
    "images": [
      "/static/images/shoes/nb_2002r_magnet.jpg",
      "/static/images/shoes/nb_2002r_magnet.jpg"
    ],
    "description": "Distressed vintage-treated suede uppers concealing a 100% waterproof GORE-TEX membrane, resting on shock-absorbing N-ergy cushioning.",
    "features": [
      "GORE-TEX waterproof bootie",
      "Aged pre-distressed finish",
      "N-ergy shock absorption and ABZORB heel cushioning"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Insured Tracked",
    "tags": [
      "2002R",
      "GORE-TEX",
      "New Balance"
    ],
    "isFeatured": true,
    "isNewArrival": false,
    "isTrending": true,
    "badge": "Trending"
  },
  {
    "id": "ls-048",
    "name": "Nike Waffle Trainer 2 Vintage Sail",
    "brand": "Nike",
    "model": "Waffle Trainer 2",
    "sku": "DH1349-100",
    "category": "Casual",
    "subCategory": "Collegiate",
    "gender": "Unisex",
    "colorway": "Sail / Starfish Orange / Summit White",
    "material": "Nylon Upper, Suede Overlays & Exposed Foam Tongue",
    "condition": "New",
    "releaseYear": 2022,
    "releaseDate": "May 10, 2022",
    "retailPrice": 7995,
    "sellingPrice": 8999,
    "discount": 0,
    "stock": 8,
    "sizes": [
      7,
      8,
      8.5,
      9,
      9.5,
      10,
      11
    ],
    "availableSizes": [
      8,
      8.5,
      9,
      10,
      11
    ],
    "seller": {
      "id": "shop-heritage-runners",
      "name": "Heritage Runners",
      "location": "Melbourne, AU",
      "verified": true,
      "rating": 4.89,
      "reviewCount": 190
    },
    "images": [
      "/static/images/shoes/nike_waffle_sail.jpg",
      "/static/images/shoes/nike_waffle_sail.jpg"
    ],
    "description": "Faithful to Bill Bowerman’s 1974 blueprint, boasting the legendary waffle iron rubber lug outsole and exposed foam tongue.",
    "features": [
      "Iconic rubber waffle lug outsole",
      "Exposed sponge foam collar and tongue",
      "Vintage nylon and hairy suede panels"
    ],
    "authenticityStatus": "Verified Authentic",
    "country": "United States",
    "shipping": "Standard Express",
    "tags": [
      "Waffle Sole",
      "Bowerman 1974",
      "Heritage"
    ],
    "isFeatured": false,
    "isNewArrival": false,
    "isTrending": false,
    "badge": "Verified"
  }
];
const DEMO_SHOPS = [
  {
    id: 'shop-rouge-bleu',
    slug: 'shop-rouge-bleu',
    name: 'ROUGE & BLEU',
    owner: 'Julien Laurent',
    location: 'Paris, France',
    country: 'France',
    verified: true,
    shoeCount: 142,
    rating: 4.97,
    followers: 2450,
    joinedYear: 2021,
    category: 'boutique',
    bio: 'French archive runners, vintage track footwear, and rare European retro drops with authenticated certificates.',
    avatar: 'RB',
    logoType: 'text',
    logoTitle: 'ROUGE & BLEU',
    logoAccent: 'accent-red',
    recentAdditions: [
      {
        id: 'ls-001',
        name: "Air Jordan 1 High OG 'Chicago'",
        price: '₹28,999',
        sellingPrice: 28999,
        img: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=600&q=80',
        tag: 'Deadstock'
      },
      {
        id: 'ls-007',
        name: "Nike Air Max 1 '86 OG Big Bubble",
        price: '₹14,999',
        sellingPrice: 14999,
        img: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=600&q=80',
        tag: 'OG All'
      },
      {
        id: 'ls-008',
        name: 'Salomon XT-6 Black / Phantom',
        price: '₹18,999',
        sellingPrice: 18999,
        img: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80',
        tag: 'New'
      }
    ]
  },
  {
    id: 'shop-kicks-pieter',
    slug: 'shop-kicks-pieter',
    name: 'WIJN & KICKS PIETER',
    owner: 'Pieter van Dijk',
    location: 'Amsterdam, Netherlands',
    country: 'Netherlands',
    verified: true,
    shoeCount: 98,
    rating: 4.92,
    followers: 1820,
    joinedYear: 2022,
    category: 'boutique',
    bio: 'Curated Dutch footwear boutique specializing in deadstock Jordan retros, limited Dunks, and terrace culture staples.',
    avatar: 'WP',
    logoType: 'text',
    logoTitle: 'WIJN & KICKS PIETER',
    logoAccent: 'accent-ornate',
    recentAdditions: [
      {
        id: 'ls-002',
        name: 'Adidas Samba OG Cloud White',
        price: '₹9,499',
        sellingPrice: 9499,
        img: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=600&q=80',
        tag: 'Terrace'
      },
      {
        id: 'ls-009',
        name: 'Adidas Gazelle Indoor Blue',
        price: '₹11,999',
        sellingPrice: 11999,
        img: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=600&q=80',
        tag: 'Like New'
      },
      {
        id: 'ls-004',
        name: 'Nike Dunk Low Retro Panda',
        price: '₹10,499',
        sellingPrice: 10499,
        img: 'https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=600&q=80',
        tag: 'Classic'
      }
    ]
  },
  {
    id: 'shop-arcelli',
    slug: 'shop-arcelli',
    name: 'ARCELLI',
    owner: 'Matteo Arcelli',
    location: 'Milan, Italy',
    country: 'Italy',
    verified: true,
    shoeCount: 112,
    rating: 4.96,
    followers: 3100,
    joinedYear: 2020,
    category: 'boutique',
    bio: 'Handcrafted luxury sneakers, Italian leather silhouettes, and premier streetwear collaborations direct from Lombardy.',
    avatar: 'AR',
    logoType: 'text',
    logoTitle: 'ARCELLI',
    logoAccent: 'accent-gold',
    recentAdditions: [
      {
        id: 'ls-003',
        name: 'New Balance 990v6 Castlerock Grey',
        price: '₹21,999',
        sellingPrice: 21999,
        img: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=600&q=80',
        tag: 'Made in USA'
      },
      {
        id: 'ls-010',
        name: 'New Balance 2002R Protection Pack',
        price: '₹16,499',
        sellingPrice: 16499,
        img: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80',
        tag: 'Deconstructed'
      },
      {
        id: 'ls-011',
        name: 'New Balance 550 White Grey',
        price: '₹11,999',
        sellingPrice: 11999,
        img: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=600&q=80',
        tag: 'Vintage Court'
      }
    ]
  },
  {
    id: 'shop-sneaker-vault',
    slug: 'shop-sneaker-vault',
    name: 'SNEAKER VAULT',
    owner: 'Sneh Prajapati',
    location: 'Mumbai, India',
    country: 'India',
    verified: true,
    shoeCount: 156,
    rating: 4.95,
    followers: 2850,
    joinedYear: 2021,
    category: 'collector',
    bio: 'Rare Tier-0 Jordan 1s, SB Dunk Grails, and vault-stored deadstock pairs from verified collectors with UV inspection.',
    avatar: 'SV',
    logoType: 'text',
    logoTitle: 'SNEAKER VAULT',
    logoAccent: 'accent-dark',
    recentAdditions: [
      {
        id: 'ls-012',
        name: "Travis Scott x AJ1 Low 'Reverse Mocha'",
        price: '₹89,999',
        sellingPrice: 89999,
        img: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=600&q=80',
        tag: 'Grail'
      },
      {
        id: 'ls-013',
        name: "Air Jordan 4 Retro 'Military Black'",
        price: '₹31,500',
        sellingPrice: 31500,
        img: 'https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=600&q=80',
        tag: 'Deadstock'
      },
      {
        id: 'ls-014',
        name: "Nike Dunk Low 'Medium Olive'",
        price: '₹13,999',
        sellingPrice: 13999,
        img: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=600&q=80',
        tag: 'New'
      }
    ]
  },
  {
    id: 'shop-sole-society',
    slug: 'shop-sole-society',
    name: 'SOLE ARCHIVE',
    owner: 'Kenji Takahashi',
    location: 'Tokyo, Japan',
    country: 'Japan',
    verified: true,
    shoeCount: 184,
    rating: 4.98,
    followers: 3950,
    joinedYear: 2019,
    category: 'archive',
    bio: 'Japanese archive footwear, Made in USA New Balance silhouettes, and technical trail models sourced directly from Harajuku.',
    avatar: 'SA',
    logoType: 'text',
    logoTitle: 'SOLE ARCHIVE',
    logoAccent: 'accent-blue',
    recentAdditions: [
      {
        id: 'ls-005',
        name: 'ASICS GEL-Kayano 14 Pure Silver',
        price: '₹15,999',
        sellingPrice: 15999,
        img: 'https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=600&q=80',
        tag: 'Y2K Runner'
      },
      {
        id: 'ls-015',
        name: 'ASICS GEL-NYC Oyster Grey',
        price: '₹14,499',
        sellingPrice: 14499,
        img: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=600&q=80',
        tag: 'Performance'
      },
      {
        id: 'ls-016',
        name: 'Salomon XT-6 Expanse Vanilla',
        price: '₹17,999',
        sellingPrice: 17999,
        img: 'https://images.unsplash.com/photo-1600269452121-4f2416e55c28?auto=format&fit=crop&w=600&q=80',
        tag: 'Trail'
      }
    ]
  },
  {
    id: 'shop-urban-kicks',
    slug: 'shop-urban-kicks',
    name: 'URBAN KICKS',
    owner: 'Oliver Hughes',
    location: 'London, United Kingdom',
    country: 'United Kingdom',
    verified: true,
    shoeCount: 88,
    rating: 4.88,
    followers: 1650,
    joinedYear: 2022,
    category: 'boutique',
    bio: 'Contemporary streetwear classics, terrace culture staples, Sambas, Gazelles, and British lifestyle daily drivers.',
    avatar: 'UK',
    logoType: 'emblem',
    emblemLetter: 'U',
    emblemTint: 'tint-sage',
    recentAdditions: [
      {
        id: 'ls-017',
        name: 'Adidas Samba OG Core Black',
        price: '₹9,499',
        sellingPrice: 9499,
        img: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=600&q=80',
        tag: 'Terrace'
      },
      {
        id: 'ls-018',
        name: "New Balance 550 White / Team Green",
        price: '₹11,499',
        sellingPrice: 11499,
        img: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=600&q=80',
        tag: 'Court'
      },
      {
        id: 'ls-019',
        name: 'Nike Air Max 90 OG Infrared',
        price: '₹12,999',
        sellingPrice: 12999,
        img: 'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?auto=format&fit=crop&w=600&q=80',
        tag: 'Heritage'
      }
    ]
  },
  {
    id: 'shop-the-sneaker-room',
    slug: 'shop-the-sneaker-room',
    name: 'DEADSTOCK ROOM',
    owner: 'Marcus Vance',
    location: 'New York, United States',
    country: 'United States',
    verified: true,
    shoeCount: 160,
    rating: 4.94,
    followers: 3200,
    joinedYear: 2020,
    category: 'collector',
    bio: 'Factory laced, original box collector grails with verifiable batch numbers and provenance logs directly from NYC.',
    avatar: 'DR',
    logoType: 'emblem',
    emblemLetter: 'D',
    emblemTint: 'tint-sand',
    recentAdditions: [
      {
        id: 'ls-020',
        name: "Air Jordan 3 'White Cement Reimagined'",
        price: '₹26,500',
        sellingPrice: 26500,
        img: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=600&q=80',
        tag: 'OG Elephant'
      },
      {
        id: 'ls-021',
        name: "Nike Dunk Low Retro 'Syracuse'",
        price: '₹18,000',
        sellingPrice: 18000,
        img: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
        tag: 'Be True'
      },
      {
        id: 'ls-022',
        name: "Air Jordan 4 'Bred Reimagined'",
        price: '₹27,500',
        sellingPrice: 27500,
        img: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=600&q=80',
        tag: 'Leather Retro'
      }
    ]
  },
  {
    id: 'shop-street-sole',
    slug: 'shop-street-sole',
    name: 'STREET SOLE',
    owner: 'Lukas Schneider',
    location: 'Berlin, Germany',
    country: 'Germany',
    verified: true,
    shoeCount: 94,
    rating: 4.87,
    followers: 1420,
    joinedYear: 2022,
    category: 'skate',
    bio: 'Authentic skate footwear, chunkier retro silhouettes, and limited colorways from independent skate shops in Kreuzberg.',
    avatar: 'SS',
    logoType: 'text',
    logoTitle: 'STREET SOLE',
    logoAccent: 'accent-red',
    recentAdditions: [
      {
        id: 'ls-023',
        name: 'Adidas Campus 00s Core Black Gum',
        price: '₹8,999',
        sellingPrice: 8999,
        img: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=600&q=80',
        tag: 'Chunky Skate'
      },
      {
        id: 'ls-024',
        name: 'Vans Vault Old Skool LX Navy',
        price: '₹7,500',
        sellingPrice: 7500,
        img: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=600&q=80',
        tag: 'Canvas OG'
      },
      {
        id: 'ls-025',
        name: "Nike SB Dunk Low Pro 'Navy Gum'",
        price: '₹16,999',
        sellingPrice: 16999,
        img: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=600&q=80',
        tag: 'Zoom Air'
      }
    ]
  },
  {
    id: 'shop-the-shoe-collector',
    slug: 'shop-the-shoe-collector',
    name: 'COLLECTORS CLUB',
    owner: 'Astrid Lindgren',
    location: 'Stockholm, Sweden',
    country: 'Sweden',
    verified: true,
    shoeCount: 135,
    rating: 4.93,
    followers: 2190,
    joinedYear: 2021,
    category: 'collector',
    bio: 'Salomon XT-6, gorpcore aesthetics, rare collaboration runners, and weather-proof Gore-Tex trail grails.',
    avatar: 'CC',
    logoType: 'emblem',
    emblemLetter: 'C',
    emblemTint: 'tint-sage',
    recentAdditions: [
      {
        id: 'ls-026',
        name: "Salomon XT-6 'Vanilla Ice / White'",
        price: '₹19,500',
        sellingPrice: 19500,
        img: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80',
        tag: 'Gorpcore'
      },
      {
        id: 'ls-027',
        name: 'Salomon ACS Pro Advanced Metal',
        price: '₹18,499',
        sellingPrice: 18499,
        img: 'https://images.unsplash.com/photo-1600269452121-4f2416e55c28?auto=format&fit=crop&w=600&q=80',
        tag: 'Agile Chassis'
      },
      {
        id: 'ls-028',
        name: 'Hoka One One Tor Ultra Low Taupe',
        price: '₹21,000',
        sellingPrice: 21000,
        img: 'https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=600&q=80',
        tag: 'Vibram Sole'
      }
    ]
  },
  {
    id: 'shop-maison-sneaker',
    slug: 'shop-maison-sneaker',
    name: 'MAISON SNEAKER',
    owner: 'Antoine Moreau',
    location: 'Lyon, France',
    country: 'France',
    verified: true,
    shoeCount: 76,
    rating: 4.95,
    followers: 1540,
    joinedYear: 2022,
    category: 'boutique',
    bio: 'Refined French luxury atelier curating minimal calfskin silhouettes, German army trainers, and bespoke court classics.',
    avatar: 'MS',
    logoType: 'emblem',
    emblemLetter: 'M',
    emblemTint: 'tint-sand',
    recentAdditions: [
      {
        id: 'ls-029',
        name: 'Maison Margiela Replica GAT White',
        price: '₹42,500',
        sellingPrice: 42500,
        img: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=600&q=80',
        tag: 'Luxury'
      },
      {
        id: 'ls-030',
        name: 'Common Projects Original Achilles Low',
        price: '₹31,000',
        sellingPrice: 31000,
        img: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80',
        tag: 'Gold Foil'
      },
      {
        id: 'ls-031',
        name: 'Axel Arigato Clean 90 White Bird',
        price: '₹19,000',
        sellingPrice: 19000,
        img: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=600&q=80',
        tag: 'Minimal'
      }
    ]
  },
  {
    id: 'shop-kicks-lab',
    slug: 'shop-kicks-lab',
    name: 'KICKS LAB HARINOKI',
    owner: 'Daiki Tanaka',
    location: 'Kyoto, Japan',
    country: 'Japan',
    verified: true,
    shoeCount: 148,
    rating: 4.96,
    followers: 2780,
    joinedYear: 2020,
    category: 'archive',
    bio: 'Kyoto-based boutique sourcing limited Japan-exclusive colorways, atmos collaborations, and pristine vintage runners.',
    avatar: 'KL',
    logoType: 'emblem',
    emblemLetter: 'K',
    emblemTint: 'tint-slate',
    recentAdditions: [
      {
        id: 'ls-032',
        name: "Nike Air Max 95 OG 'Neon'",
        price: '₹22,500',
        sellingPrice: 22500,
        img: 'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?auto=format&fit=crop&w=600&q=80',
        tag: 'Air Max OG'
      },
      {
        id: 'ls-033',
        name: 'ASICS GEL-Lyte III OG Harajuku Edition',
        price: '₹13,999',
        sellingPrice: 13999,
        img: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=600&q=80',
        tag: 'Split Tongue'
      },
      {
        id: 'ls-034',
        name: 'New Balance 991v2 Made in UK',
        price: '₹24,999',
        sellingPrice: 24999,
        img: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=600&q=80',
        tag: 'Flimby Craft'
      }
    ]
  },
  {
    id: 'shop-chateau-kicks',
    slug: 'shop-chateau-kicks',
    name: 'CHÂTEAU DE KICKS',
    owner: 'Édouard Renaud',
    location: 'Bordeaux, France',
    country: 'France',
    verified: true,
    shoeCount: 92,
    rating: 4.99,
    followers: 2980,
    joinedYear: 2018,
    category: 'archive',
    bio: 'Vintage 1980s basketball silhouettes, deadstock unworn retros, and museum-grade collector pairs with original paperwork.',
    avatar: 'CK',
    logoType: 'text',
    logoTitle: 'CHÂTEAU DE KICKS',
    logoAccent: 'accent-gold',
    recentAdditions: [
      {
        id: 'ls-035',
        name: 'Air Jordan 1 High 1985 Neutral Grey',
        price: '₹1,45,000',
        sellingPrice: 145000,
        img: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=600&q=80',
        tag: 'Historic Grail'
      },
      {
        id: 'ls-036',
        name: 'Nike Terminator High Cocoa Snake',
        price: '₹15,000',
        sellingPrice: 15000,
        img: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=600&q=80',
        tag: 'Georgetown OG'
      },
      {
        id: 'ls-037',
        name: 'Adidas Forum 84 High OG Blue',
        price: '₹12,999',
        sellingPrice: 12999,
        img: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=600&q=80',
        tag: 'Strap Vintage'
      }
    ]
  },
  {
    id: 'shop-copenhagen-sole',
    slug: 'shop-copenhagen-sole',
    name: 'COPENHAGEN SOLE',
    owner: 'Lasse Kristensen',
    location: 'Copenhagen, Denmark',
    country: 'Denmark',
    verified: true,
    shoeCount: 82,
    rating: 4.91,
    followers: 1470,
    joinedYear: 2022,
    category: 'boutique',
    bio: 'Nordic minimalist design ethos, eco-tanned leather silhouettes, and crisp monochrome runners curated for everyday wear.',
    avatar: 'CS',
    logoType: 'emblem',
    emblemLetter: 'P',
    emblemTint: 'tint-sage',
    recentAdditions: [
      {
        id: 'ls-038',
        name: 'Veja Campo Extra White Black Sole',
        price: '₹13,500',
        sellingPrice: 13500,
        img: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80',
        tag: 'Organic Cotton'
      },
      {
        id: 'ls-039',
        name: 'New Balance 990v4 Core Grey',
        price: '₹20,500',
        sellingPrice: 20500,
        img: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=600&q=80',
        tag: 'Made in USA'
      },
      {
        id: 'ls-040',
        name: 'Adidas Stan Smith Recon Premium White',
        price: '₹11,000',
        sellingPrice: 11000,
        img: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=600&q=80',
        tag: 'Full Grain'
      }
    ]
  },
  {
    id: 'shop-pacific-grails',
    slug: 'shop-pacific-grails',
    name: 'PACIFIC GRAILS',
    owner: 'Ethan Chase',
    location: 'San Francisco, United States',
    country: 'United States',
    verified: true,
    shoeCount: 168,
    rating: 4.93,
    followers: 3410,
    joinedYear: 2020,
    category: 'collector',
    bio: 'Bay Area collector haven specializing in Nike SB Dunk collaborations, Travis Scott drops, and Off-White runway sneakers.',
    avatar: 'PG',
    logoType: 'emblem',
    emblemLetter: 'G',
    emblemTint: 'tint-sand',
    recentAdditions: [
      {
        id: 'ls-041',
        name: 'Off-White x Nike Dunk Low Lot 01 of 50',
        price: '₹78,000',
        sellingPrice: 78000,
        img: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=600&q=80',
        tag: 'Virgil Abloh'
      },
      {
        id: 'ls-042',
        name: "Nike SB Dunk Low 'What The Paul'",
        price: '₹55,000',
        sellingPrice: 55000,
        img: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
        tag: 'Collector'
      },
      {
        id: 'ls-043',
        name: 'Air Max 1 Travis Scott Baroque Brown',
        price: '₹36,000',
        sellingPrice: 36000,
        img: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=600&q=80',
        tag: 'Cactus Jack'
      }
    ]
  },
  {
    id: 'shop-seoul-kicks',
    slug: 'shop-seoul-kicks',
    name: 'SEOUL KICKS BOUTIQUE',
    owner: 'Min-jun Park',
    location: 'Seoul, South Korea',
    country: 'South Korea',
    verified: true,
    shoeCount: 110,
    rating: 4.94,
    followers: 2890,
    joinedYear: 2021,
    category: 'boutique',
    bio: 'Hongdae-district trendsetters sourcing limited Asian market drops, G-Dragon collabs, and high-performance trail footwear.',
    avatar: 'SK',
    logoType: 'emblem',
    emblemLetter: 'S',
    emblemTint: 'tint-slate',
    recentAdditions: [
      {
        id: 'ls-044',
        name: 'Peaceminusone x Nike Kwondo 1',
        price: '₹21,500',
        sellingPrice: 21500,
        img: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=600&q=80',
        tag: 'G-Dragon Collab'
      },
      {
        id: 'ls-045',
        name: "Kasina x Nike Dunk Low 'Road Sign'",
        price: '₹38,000',
        sellingPrice: 38000,
        img: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=600&q=80',
        tag: 'Seoul Bus Express'
      },
      {
        id: 'ls-046',
        name: 'Salomon XT-Quest 2 Advanced',
        price: '₹18,500',
        sellingPrice: 18500,
        img: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80',
        tag: 'Outdoor'
      }
    ]
  },
  {
    id: 'shop-heritage-runners',
    slug: 'shop-heritage-runners',
    name: 'HERITAGE RUNNERS',
    owner: 'Callum Wright',
    location: 'Melbourne, Australia',
    country: 'Australia',
    verified: true,
    shoeCount: 95,
    rating: 4.89,
    followers: 1250,
    joinedYear: 2022,
    category: 'archive',
    bio: 'Dedicated to 1970s and 80s track heritage, waffle outsoles, lightweight nylon trainers, and vintage runner aesthetics.',
    avatar: 'HR',
    logoType: 'emblem',
    emblemLetter: 'H',
    emblemTint: 'tint-sage',
    recentAdditions: [
      {
        id: 'ls-047',
        name: 'Nike Waffle Trainer 2 Vintage Sail',
        price: '₹8,999',
        sellingPrice: 8999,
        img: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
        tag: 'Waffle Sole'
      },
      {
        id: 'ls-048',
        name: 'New Balance 1906R Protection Pack Castlerock',
        price: '₹16,999',
        sellingPrice: 16999,
        img: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=600&q=80',
        tag: 'N-Ergy'
      },
      {
        id: 'ls-049',
        name: 'Saucony Shadow 6000 OG Grey Cream',
        price: '₹11,500',
        sellingPrice: 11500,
        img: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=600&q=80',
        tag: 'Marshmallow Foam'
      }
    ]
  },
  {
    id: 'shop-antwerp-guild',
    slug: 'shop-antwerp-guild',
    name: 'ANTWERP FOOTWEAR GUILD',
    owner: 'Dries Mertens',
    location: 'Antwerp, Belgium',
    country: 'Belgium',
    verified: true,
    shoeCount: 64,
    rating: 4.97,
    followers: 1980,
    joinedYear: 2021,
    category: 'boutique',
    bio: 'Belgian high-concept shoe curatorship featuring sculptural silhouettes, avant-garde collaborations, and runway grails.',
    avatar: 'AG',
    logoType: 'emblem',
    emblemLetter: 'A',
    emblemTint: 'tint-sand',
    recentAdditions: [
      {
        id: 'ls-050',
        name: 'Rick Owens Geobasket Black Milk',
        price: '₹74,000',
        sellingPrice: 74000,
        img: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=600&q=80',
        tag: 'Avant-Garde'
      },
      {
        id: 'ls-051',
        name: 'Balenciaga Track Sneaker 2.0 Triple Black',
        price: '₹68,000',
        sellingPrice: 68000,
        img: 'https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=600&q=80',
        tag: 'Layered Tech'
      },
      {
        id: 'ls-052',
        name: 'Acne Studios Bolzter Mesh White',
        price: '₹39,000',
        sellingPrice: 39000,
        img: 'https://images.unsplash.com/photo-1600269452121-4f2416e55c28?auto=format&fit=crop&w=600&q=80',
        tag: 'Runway'
      }
    ]
  },
  {
    id: 'shop-north-kicks',
    slug: 'shop-north-kicks',
    name: 'NORTH KICKS VAULT',
    owner: 'Liam Tremblay',
    location: 'Toronto, Canada',
    country: 'Canada',
    verified: true,
    shoeCount: 118,
    rating: 4.90,
    followers: 1870,
    joinedYear: 2021,
    category: 'collector',
    bio: 'Winterized technical footwear, waterproof GORE-TEX sneaker iterations, and Canadian collector collaborations.',
    avatar: 'NK',
    logoType: 'emblem',
    emblemLetter: 'N',
    emblemTint: 'tint-slate',
    recentAdditions: [
      {
        id: 'ls-053',
        name: 'Nike Air Force 1 Low GORE-TEX Medium Olive',
        price: '₹14,999',
        sellingPrice: 14999,
        img: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=600&q=80',
        tag: 'Waterproof GTX'
      },
      {
        id: 'ls-054',
        name: "Arc'teryx Norvan Nivalis GTX Black",
        price: '₹23,000',
        sellingPrice: 23000,
        img: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80',
        tag: 'Alpine Running'
      },
      {
        id: 'ls-055',
        name: 'New Balance 2002R GORE-TEX Magnet Grey',
        price: '₹19,999',
        sellingPrice: 19999,
        img: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80',
        tag: 'Weatherproof'
      }
    ]
  }
];

const DEMO_BRANDS = [
  {
    id: 'brand-nike',
    slug: 'nike',
    name: 'Nike',
    country: 'United States',
    founded: 1964,
    productCount: 142,
    description: 'Pioneering athletic innovation, timeless silhouettes, and cultural milestones including Air Jordan, Dunk, and Air Max collections.',
    logoText: 'NIKE',
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-jordan',
    slug: 'jordan',
    name: 'Air Jordan',
    country: 'United States',
    founded: 1985,
    productCount: 89,
    description: 'The definitive basketball legacy lineage, originating with the revolutionary Air Jordan 1 and continuing through iconic retros.',
    logoText: 'JORDAN',
    image: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-adidas',
    slug: 'adidas',
    name: 'Adidas Originals',
    country: 'Germany',
    founded: 1949,
    productCount: 98,
    description: 'The 3-Stripes heritage company, spanning legendary terrace icons like the Samba and Gazelle to modern skate Campus 00s.',
    logoText: 'ADIDAS',
    image: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-newbalance',
    slug: 'new-balance',
    name: 'New Balance',
    country: 'United States',
    founded: 1906,
    productCount: 76,
    description: 'Renowned for peerless comfort, domestic craftsmanship in Boston & Flimby, and the venerable 990 running series.',
    logoText: 'NEW BALANCE',
    image: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-asics',
    slug: 'asics',
    name: 'ASICS',
    country: 'Japan',
    founded: 1949,
    productCount: 45,
    description: 'Anima Sana In Corpore Sano. Precision Japanese running engineering renowned for GEL-Kayano and GEL-NYC silhouettes.',
    logoText: 'ASICS',
    image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-salomon',
    slug: 'salomon',
    name: 'Salomon',
    country: 'France',
    founded: 1947,
    productCount: 32,
    description: 'Born in the French Alps, Salomon unites technical mountain dominance with contemporary streetwear adoption in the XT-6.',
    logoText: 'SALOMON',
    image: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-onrunning',
    slug: 'on-running',
    name: 'On Running',
    country: 'Switzerland',
    founded: 2010,
    productCount: 29,
    description: 'Swiss precision engineering powered by patented CloudTec cushioning, revolutionizing contemporary road running and lifestyle.',
    logoText: 'ON',
    image: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-hoka',
    slug: 'hoka',
    name: 'Hoka One One',
    country: 'France',
    founded: 2009,
    productCount: 35,
    description: 'Maximalist cushioning pioneers born in Annecy, offering responsive glide across ultramarathon trails and city pavement.',
    logoText: 'HOKA',
    image: 'https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-margiela',
    slug: 'maison-margiela',
    name: 'Maison Margiela',
    country: 'France',
    founded: 1988,
    productCount: 19,
    description: 'Avant-garde Parisian fashion house celebrated for the iconic split-toe Tabi boot and the Replica German Army Trainer.',
    logoText: 'MARGIELA',
    image: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-rickowens',
    slug: 'rick-owens',
    name: 'Rick Owens',
    country: 'United States',
    founded: 1994,
    productCount: 24,
    description: 'Dark glamour and dramatic architectural proportions, celebrated for the Geobasket, Ramones sneakers, and sculptural boots.',
    logoText: 'RICK OWENS',
    image: 'https://images.unsplash.com/photo-1551107696-a4b0c5a0d9a2?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-balenciaga',
    slug: 'balenciaga',
    name: 'Balenciaga',
    country: 'Spain',
    founded: 1917,
    productCount: 22,
    description: 'Historic couture house that catalyzed the chunky sneaker revolution with the Triple S, Track, and sock-knit Speed Trainer.',
    logoText: 'BALENCIAGA',
    image: 'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-goldengoose',
    slug: 'golden-goose',
    name: 'Golden Goose',
    country: 'Italy',
    founded: 2000,
    productCount: 27,
    description: 'Venetian luxury craftsmanship known for hand-distressed detailing and vintage skate aesthetics on the Super-Star silhouette.',
    logoText: 'GOLDEN GOOSE',
    image: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-autry',
    slug: 'autry',
    name: 'Autry',
    country: 'United States',
    founded: 1982,
    productCount: 16,
    description: 'The shoe with the American flag. 1980s Dallas tennis heritage reimagined with premium leathers and vintage sole treatments.',
    logoText: 'AUTRY',
    image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-clarks',
    slug: 'clarks-originals',
    name: 'Clarks Originals',
    country: 'United Kingdom',
    founded: 1825,
    productCount: 38,
    description: 'Two centuries of British shoe mastery, creating timeless crepe-soled legends: the Desert Boot, Wallabee, and Desert Trek.',
    logoText: 'CLARKS',
    image: 'https://images.unsplash.com/photo-1605348532760-6753d2c43329?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-birkenstock',
    slug: 'birkenstock',
    name: 'Birkenstock',
    country: 'Germany',
    founded: 1774,
    productCount: 42,
    description: 'Over 250 years of anatomical cork footbed heritage from Germany, celebrated for the Boston clog and Arizona sandal.',
    logoText: 'BIRKENSTOCK',
    image: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-puma',
    slug: 'puma',
    name: 'Puma',
    country: 'Germany',
    founded: 1948,
    productCount: 28,
    description: 'Speed, culture, and track legacy epitomized by the eternal Puma Suede, Palermo, and motorsport partnerships.',
    logoText: 'PUMA',
    image: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-reebok',
    slug: 'reebok',
    name: 'Reebok',
    country: 'United Kingdom',
    founded: 1958,
    productCount: 22,
    description: 'Classic tennis courts and fitness history, best represented by the pristine Club C 85, Classic Leather, and Beatnik.',
    logoText: 'REEBOK',
    image: 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-converse',
    slug: 'converse',
    name: 'Converse',
    country: 'United States',
    founded: 1908,
    productCount: 34,
    description: 'The undisputed canvas high top that defined music, basketball, and counter-culture across ten decades via the Chuck 70.',
    logoText: 'CONVERSE',
    image: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-vans',
    slug: 'vans',
    name: 'Vans',
    country: 'United States',
    founded: 1966,
    productCount: 40,
    description: 'Southern California skate foundation defined by the waffle sole, checkerboard canvas, Authentic, and Old Skool sidestripe.',
    logoText: 'VANS',
    image: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-mizuno',
    slug: 'mizuno',
    name: 'Mizuno',
    country: 'Japan',
    founded: 1906,
    productCount: 18,
    description: 'Century-old Osaka sports engineering renowned for the Wave Rider series and technical heritage running collaborations.',
    logoText: 'MIZUNO',
    image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-saucony',
    slug: 'saucony',
    name: 'Saucony',
    country: 'United States',
    founded: 1898,
    productCount: 21,
    description: 'Rooted on the banks of Pennsylvania’s Saucony Creek, known for vintage marathon favorites Jazz Original and Shadow 6000.',
    logoText: 'SAUCONY',
    image: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-diadora',
    slug: 'diadora',
    name: 'Diadora',
    country: 'Italy',
    founded: 1948,
    productCount: 15,
    description: 'Italian athletic luxury and Veneto artisanal footwear production, celebrated for the N9000 and B.Elite court shoes.',
    logoText: 'DIADORA',
    image: 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-veja',
    slug: 'veja',
    name: 'Veja',
    country: 'France',
    founded: 2005,
    productCount: 26,
    description: 'French eco-conscious footwear crafted in Brazil using organic cotton, Amazonian wild rubber, and recycled materials.',
    logoText: 'VEJA',
    image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-commonprojects',
    slug: 'common-projects',
    name: 'Common Projects',
    country: 'United States',
    founded: 2004,
    productCount: 14,
    description: 'The pinnacle of minimalist luxury footwear, handcrafted in Italy with gold foil serial numbers on the iconic Achilles Low.',
    logoText: 'COMMON PROJECTS',
    image: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-mcqueen',
    slug: 'alexander-mcqueen',
    name: 'Alexander McQueen',
    country: 'United Kingdom',
    founded: 1992,
    productCount: 17,
    description: 'Dramatic British tailoring meets luxury streetwear, immortalized by the oversized sole Court and Runway sneaker.',
    logoText: 'MCQUEEN',
    image: 'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-offwhite',
    slug: 'off-white',
    name: 'Off-White',
    country: 'Italy',
    founded: 2012,
    productCount: 23,
    description: 'Virgil Abloh’s defining bridge between luxury and streetwear, characterized by industrial zip-ties, quotation marks, and the Out Of Office.',
    logoText: 'OFF-WHITE',
    image: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-y3',
    slug: 'y-3',
    name: 'Y-3',
    country: 'Japan',
    founded: 2002,
    productCount: 19,
    description: 'Visionary collaboration between Yohji Yamamoto and Adidas, pioneering futuristic luxury sport silhouettes like the Qasa.',
    logoText: 'Y-3',
    image: 'https://images.unsplash.com/photo-1551107696-a4b0c5a0d9a2?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-bape',
    slug: 'bape',
    name: 'BAPE',
    country: 'Japan',
    founded: 1993,
    productCount: 16,
    description: 'A Bathing Ape. Harajuku streetwear crown jewel famous for the shooting-star BAPE STA and bold camo patterns.',
    logoText: 'BAPE',
    image: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-fearofgod',
    slug: 'fear-of-god',
    name: 'Fear of God',
    country: 'United States',
    founded: 2013,
    productCount: 15,
    description: 'Jerry Lorenzo’s understated American luxury aesthetic, featuring the California slip-on, 101 sneaker, and Athletics line.',
    logoText: 'FEAR OF GOD',
    image: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-gucci',
    slug: 'gucci',
    name: 'Gucci',
    country: 'Italy',
    founded: 1921,
    productCount: 20,
    description: 'Florentine luxury powerhouse celebrated for the Ace embroidered sneaker, Screener retro trainer, and Horsebit loafers.',
    logoText: 'GUCCI',
    image: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-prada',
    slug: 'prada',
    name: 'Prada',
    country: 'Italy',
    founded: 1913,
    productCount: 18,
    description: 'Milanese luxury innovation renowned for the Linea Rossa America’s Cup sneaker, Monolith combat boots, and brushed leather derbies.',
    logoText: 'PRADA',
    image: 'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-timberland',
    slug: 'timberland',
    name: 'Timberland',
    country: 'United States',
    founded: 1952,
    productCount: 18,
    description: 'Waterproof craftsmanship engineered in New England, synonymous with urban culture through the classic 6-Inch Yellow Boot.',
    logoText: 'TIMBERLAND',
    image: 'https://images.unsplash.com/photo-1605348532760-6753d2c43329?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-drmartens',
    slug: 'dr-martens',
    name: 'Dr. Martens',
    country: 'United Kingdom',
    founded: 1947,
    productCount: 31,
    description: 'British counter-culture icon engineered with air-cushioned bouncing soles, yellow welt stitching, and the classic 1460 boot.',
    logoText: 'DR. MARTENS',
    image: 'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-axelarigato',
    slug: 'axel-arigato',
    name: 'Axel Arigato',
    country: 'Sweden',
    founded: 2014,
    productCount: 19,
    description: 'Contemporary Swedish design language fused with Portuguese artisanal shoemaking, famous for the Clean 90 and Dice Lo.',
    logoText: 'AXEL ARIGATO',
    image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-eytys',
    slug: 'eytys',
    name: 'Eytys',
    country: 'Sweden',
    founded: 2013,
    productCount: 11,
    description: 'Stockholm unisex footwear collective celebrated for exaggerated proportions, thick soles, and the Mother canvas sneaker.',
    logoText: 'EYTYS',
    image: 'https://images.unsplash.com/photo-1551107696-a4b0c5a0d9a2?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-roahiking',
    slug: 'roa-hiking',
    name: 'Roa Hiking',
    country: 'Italy',
    founded: 2015,
    productCount: 14,
    description: 'Italian technical outdoor label fusing mountain durability with avant-garde fashion aesthetics using Vibram outsoles.',
    logoText: 'ROA',
    image: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-karhu',
    slug: 'karhu',
    name: 'Karhu',
    country: 'Finland',
    founded: 1916,
    productCount: 17,
    description: 'Legendary Finnish sports brand (meaning Bear), famous for pioneering the Fulcrum technology on the Fusion 2.0 and Aria 95.',
    logoText: 'KARHU',
    image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-fillingpieces',
    slug: 'filling-pieces',
    name: 'Filling Pieces',
    country: 'Netherlands',
    founded: 2009,
    productCount: 15,
    description: 'Amsterdam bridge label bridging streetwear and high fashion through architectural silhouettes like the Low Top.',
    logoText: 'FILLING PIECES',
    image: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-buttero',
    slug: 'buttero',
    name: 'Buttero',
    country: 'Italy',
    founded: 1974,
    productCount: 12,
    description: 'Tuscan master leathersmiths producing handcrafted vegetable-tanned leather sneakers, slip-ons, and work boots.',
    logoText: 'BUTTERO',
    image: 'https://images.unsplash.com/photo-1605348532760-6753d2c43329?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-spalwart',
    slug: 'spalwart',
    name: 'Spalwart',
    country: 'Sweden',
    founded: 2010,
    productCount: 10,
    description: 'Manufactured in mid-century Eastern European military factories using vintage machinery, famed for the Marathon Trail runner.',
    logoText: 'SPALWART',
    image: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-camper',
    slug: 'camper',
    name: 'Camper',
    country: 'Spain',
    founded: 1975,
    productCount: 22,
    description: 'Mallorcan family heritage footwear blending playful Mediterranean design with ergonomics, including the iconic Pelotas and Peu.',
    logoText: 'CAMPER',
    image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-suicoke',
    slug: 'suicoke',
    name: 'Suicoke',
    country: 'Japan',
    founded: 2006,
    productCount: 15,
    description: 'Cult Japanese technical sandal pioneer celebrated for nylon webbing, neoprene straps, and custom Vibram footbeds.',
    logoText: 'SUICOKE',
    image: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-keen',
    slug: 'keen',
    name: 'Keen',
    country: 'United States',
    founded: 2003,
    productCount: 16,
    description: 'Portland outdoor innovator renowned for toe-protection hybrid sandals and the cord-woven UNEEK silhouette.',
    logoText: 'KEEN',
    image: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-merrell',
    slug: 'merrell',
    name: 'Merrell 1TRL',
    country: 'United States',
    founded: 1981,
    productCount: 20,
    description: 'Michigan trail heritage meets forward-thinking utilitarian design via the Hydro Moc and Jungle Moc collections.',
    logoText: 'MERRELL',
    image: 'https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-arcteryx',
    slug: 'arcteryx',
    name: "Arc'teryx",
    country: 'Canada',
    founded: 1989,
    productCount: 12,
    description: 'Coast Mountain technical apex brand producing ultra-precise alpine footwear, approach shoes, and trail runners.',
    logoText: "ARC'TERYX",
    image: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-norseprojects',
    slug: 'norse-projects',
    name: 'Norse Projects',
    country: 'Denmark',
    founded: 2004,
    productCount: 8,
    description: 'Copenhagen minimalist design ethos paired with all-weather technical functionality and clean vulcanized sneakers.',
    logoText: 'NORSE',
    image: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-blundstone',
    slug: 'blundstone',
    name: 'Blundstone',
    country: 'Australia',
    founded: 1870,
    productCount: 14,
    description: 'Tasmanian heritage boots engineered for rugged durability and everyday comfort, famed for the original #500 Chelsea boot.',
    logoText: 'BLUNDSTONE',
    image: 'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-rmwilliams',
    slug: 'rm-williams',
    name: 'R.M. Williams',
    country: 'Australia',
    founded: 1932,
    productCount: 11,
    description: 'Australian outback leather mastercraft, handcrafted from a single piece of premium leather for the legendary Craftsman boot.',
    logoText: 'R.M. WILLIAMS',
    image: 'https://images.unsplash.com/photo-1605348532760-6753d2c43329?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-moonstar',
    slug: 'moonstar',
    name: 'Moonstar',
    country: 'Japan',
    founded: 1873,
    productCount: 10,
    description: 'Kurume vulcanization masters baking each rubber shoe in a kiln, producing pristine Gym Classic and Alweather footwear.',
    logoText: 'MOONSTAR',
    image: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-novesta',
    slug: 'novesta',
    name: 'Novesta',
    country: 'Slovakia',
    founded: 1939,
    productCount: 12,
    description: 'Handcrafted Slovakian vulcanized footwear made with natural rubber and 100% cotton canvas, famous for the Star Master.',
    logoText: 'NOVESTA',
    image: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-superga',
    slug: 'superga',
    name: 'Superga',
    country: 'Italy',
    founded: 1911,
    productCount: 16,
    description: 'The People’s Shoe of Italy. Born in Turin, legendary for the vulcanized natural rubber sole 2750 Cotu Classic tennis shoe.',
    logoText: 'SUPERGA',
    image: 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'brand-kswiss',
    slug: 'k-swiss',
    name: 'K-Swiss',
    country: 'United States',
    founded: 1966,
    productCount: 11,
    description: 'Founded by Swiss brothers in California, introducing the world’s first all-leather tennis shoe: the Classic VN with five stripes.',
    logoText: 'K-SWISS',
    image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80'
  }
];

const DEMO_PRICES_INDEX = [
  {
    model: 'Air Jordan 1 Retro High OG Chicago',
    brand: 'Nike',
    category: 'Basketball / Retro',
    colorway: 'Chicago Lost & Found',
    editions: 38,
    priceLow: 16995,
    priceHigh: 34000,
    priceRange: '₹16,995 – ₹34,000',
    retailPrice: 16995,
    resalePrice: 28999,
    avgMarketPrice: 27400,
    lowestAsk: 26500,
    highestAsk: 34000,
    change30d: '+4.8%',
    changeTrend: 'up',
    volume: '142 pairs',
    lastTraded: '2026-10-08',
    history: [
      { date: 'Nov 22', price: 24500 },
      { date: 'Feb 23', price: 26200 },
      { date: 'Jun 23', price: 25800 },
      { date: 'Oct 23', price: 27100 },
      { date: 'Feb 24', price: 28400 },
      { date: 'Current', price: 28999 }
    ]
  },
  {
    model: 'Nike Dunk Low Retro Panda',
    brand: 'Nike',
    category: 'Skate / Streetwear',
    colorway: 'White / Black',
    editions: 42,
    priceLow: 8295,
    priceHigh: 12500,
    priceRange: '₹8,295 – ₹12,500',
    retailPrice: 8295,
    resalePrice: 10499,
    avgMarketPrice: 10100,
    lowestAsk: 9800,
    highestAsk: 12500,
    change30d: '-2.1%',
    changeTrend: 'down',
    volume: '580 pairs',
    lastTraded: '2026-10-08',
    history: [
      { date: '2021', price: 18500 },
      { date: '2022', price: 14200 },
      { date: '2023', price: 11800 },
      { date: 'Early 24', price: 10800 },
      { date: 'Mid 24', price: 10500 },
      { date: 'Current', price: 10499 }
    ]
  },
  {
    model: 'Travis Scott x Air Jordan 1 Low OG',
    brand: 'Nike',
    category: 'Collab / Grail',
    colorway: 'Reverse Mocha',
    editions: 6,
    priceLow: 13995,
    priceHigh: 98000,
    priceRange: '₹13,995 – ₹98,000',
    retailPrice: 13995,
    resalePrice: 89999,
    avgMarketPrice: 86500,
    lowestAsk: 84000,
    highestAsk: 98000,
    change30d: '+8.4%',
    changeTrend: 'up',
    volume: '64 pairs',
    lastTraded: '2026-10-08',
    history: [
      { date: 'Jul 22', price: 72000 },
      { date: 'Jan 23', price: 78000 },
      { date: 'Aug 23', price: 81000 },
      { date: 'Jan 24', price: 84500 },
      { date: 'Jun 24', price: 87000 },
      { date: 'Current', price: 89999 }
    ]
  },
  {
    model: 'Adidas Samba OG',
    brand: 'Adidas Originals',
    category: 'Terrace / Casual',
    colorway: 'Cloud White / Core Black / Gum',
    editions: 31,
    priceLow: 8999,
    priceHigh: 12000,
    priceRange: '₹8,999 – ₹12,000',
    retailPrice: 8999,
    resalePrice: 9499,
    avgMarketPrice: 9350,
    lowestAsk: 8999,
    highestAsk: 12000,
    change30d: '+1.5%',
    changeTrend: 'up',
    volume: '410 pairs',
    lastTraded: '2026-10-08',
    history: [
      { date: 'Jan 23', price: 8999 },
      { date: 'Jun 23', price: 11500 },
      { date: 'Nov 23', price: 10800 },
      { date: 'Mar 24', price: 9800 },
      { date: 'Jul 24', price: 9400 },
      { date: 'Current', price: 9499 }
    ]
  },
  {
    model: 'Adidas Gazelle Indoor',
    brand: 'Adidas Originals',
    category: 'Terrace / Lifestyle',
    colorway: 'Blue Fusion / Gum',
    editions: 24,
    priceLow: 9999,
    priceHigh: 14500,
    priceRange: '₹9,999 – ₹14,500',
    retailPrice: 9999,
    resalePrice: 12499,
    avgMarketPrice: 11900,
    lowestAsk: 11200,
    highestAsk: 14500,
    change30d: '+3.2%',
    changeTrend: 'up',
    volume: '185 pairs',
    lastTraded: '2026-10-07',
    history: [
      { date: 'May 23', price: 9999 },
      { date: 'Oct 23', price: 10800 },
      { date: 'Feb 24', price: 11500 },
      { date: 'Current', price: 12499 }
    ]
  },
  {
    model: 'New Balance 990v6 Made in USA',
    brand: 'New Balance',
    category: 'Heritage Running',
    colorway: 'Castlerock / Nimbus Cloud',
    editions: 19,
    priceLow: 21999,
    priceHigh: 28000,
    priceRange: '₹21,999 – ₹28,000',
    retailPrice: 21999,
    resalePrice: 22999,
    avgMarketPrice: 22500,
    lowestAsk: 21999,
    highestAsk: 28000,
    change30d: '+0.5%',
    changeTrend: 'neutral',
    volume: '115 pairs',
    lastTraded: '2026-10-07',
    history: [
      { date: 'Feb 23', price: 21999 },
      { date: 'Jun 23', price: 21999 },
      { date: 'Oct 23', price: 21999 },
      { date: 'Feb 24', price: 22500 },
      { date: 'Jun 24', price: 22800 },
      { date: 'Current', price: 22999 }
    ]
  },
  {
    model: 'New Balance 550',
    brand: 'New Balance',
    category: 'Retro Basketball',
    colorway: 'White / Green',
    editions: 27,
    priceLow: 10999,
    priceHigh: 16500,
    priceRange: '₹10,999 – ₹16,500',
    retailPrice: 10999,
    resalePrice: 12499,
    avgMarketPrice: 12100,
    lowestAsk: 11500,
    highestAsk: 16500,
    change30d: '0.0%',
    changeTrend: 'neutral',
    volume: '230 pairs',
    lastTraded: '2026-10-07',
    history: [
      { date: '2021', price: 16500 },
      { date: '2022', price: 14000 },
      { date: '2023', price: 12800 },
      { date: 'Early 24', price: 12400 },
      { date: 'Current', price: 12499 }
    ]
  },
  {
    model: 'Salomon XT-6',
    brand: 'Salomon',
    category: 'Technical Trail / Gorpcore',
    colorway: 'Black / Phantom / Magnet',
    editions: 22,
    priceLow: 17500,
    priceHigh: 26000,
    priceRange: '₹17,500 – ₹26,000',
    retailPrice: 17500,
    resalePrice: 19999,
    avgMarketPrice: 19400,
    lowestAsk: 18900,
    highestAsk: 26000,
    change30d: '+2.8%',
    changeTrend: 'up',
    volume: '160 pairs',
    lastTraded: '2026-10-07',
    history: [
      { date: 'Jan 23', price: 17500 },
      { date: 'Jul 23', price: 18800 },
      { date: 'Dec 23', price: 19200 },
      { date: 'Apr 24', price: 19600 },
      { date: 'Current', price: 19999 }
    ]
  },
  {
    model: 'ASICS GEL-Kayano 14',
    brand: 'ASICS',
    category: 'Performance Running',
    colorway: 'Silver / Cream / Metallic Plum',
    editions: 18,
    priceLow: 13999,
    priceHigh: 21000,
    priceRange: '₹13,999 – ₹21,000',
    retailPrice: 13999,
    resalePrice: 15999,
    avgMarketPrice: 15600,
    lowestAsk: 15200,
    highestAsk: 21000,
    change30d: '+6.2%',
    changeTrend: 'up',
    volume: '190 pairs',
    lastTraded: '2026-10-06',
    history: [
      { date: 'May 23', price: 13999 },
      { date: 'Sep 23', price: 14500 },
      { date: 'Jan 24', price: 15100 },
      { date: 'May 24', price: 15500 },
      { date: 'Current', price: 15999 }
    ]
  },
  {
    model: 'ASICS GT-2160',
    brand: 'ASICS',
    category: 'Heritage Running',
    colorway: 'Oatmeal / Simply Taupe',
    editions: 15,
    priceLow: 11999,
    priceHigh: 17000,
    priceRange: '₹11,999 – ₹17,000',
    retailPrice: 11999,
    resalePrice: 13999,
    avgMarketPrice: 13500,
    lowestAsk: 12800,
    highestAsk: 17000,
    change30d: '+4.1%',
    changeTrend: 'up',
    volume: '120 pairs',
    lastTraded: '2026-10-06',
    history: [
      { date: 'Aug 23', price: 11999 },
      { date: 'Dec 23', price: 12500 },
      { date: 'May 24', price: 13400 },
      { date: 'Current', price: 13999 }
    ]
  },
  {
    model: 'On Running Cloudtilt',
    brand: 'On Running',
    category: 'Luxury Running / Collab',
    colorway: 'All White Loewe Edition',
    editions: 8,
    priceLow: 24990,
    priceHigh: 45000,
    priceRange: '₹24,990 – ₹45,000',
    retailPrice: 24990,
    resalePrice: 38999,
    avgMarketPrice: 36500,
    lowestAsk: 34000,
    highestAsk: 45000,
    change30d: '+5.5%',
    changeTrend: 'up',
    volume: '75 pairs',
    lastTraded: '2026-10-06',
    history: [
      { date: 'Oct 23', price: 29000 },
      { date: 'Feb 24', price: 33000 },
      { date: 'Jun 24', price: 36000 },
      { date: 'Current', price: 38999 }
    ]
  },
  {
    model: 'Maison Margiela Replica GAT',
    brand: 'Maison Margiela',
    category: 'Avant-Garde Luxury',
    colorway: 'OG White Calfskin / Grey Suede',
    editions: 16,
    priceLow: 42000,
    priceHigh: 58000,
    priceRange: '₹42,000 – ₹58,000',
    retailPrice: 48000,
    resalePrice: 44999,
    avgMarketPrice: 45500,
    lowestAsk: 42000,
    highestAsk: 58000,
    change30d: '-1.0%',
    changeTrend: 'down',
    volume: '42 pairs',
    lastTraded: '2026-10-05',
    history: [
      { date: '2022', price: 46000 },
      { date: '2023', price: 45000 },
      { date: '2024', price: 44999 },
      { date: 'Current', price: 44999 }
    ]
  },
  {
    model: 'Maison Margiela Tabi Ankle Boot',
    brand: 'Maison Margiela',
    category: 'Avant-Garde Luxury',
    colorway: 'Black Leather 60mm',
    editions: 12,
    priceLow: 78000,
    priceHigh: 110000,
    priceRange: '₹78,000 – ₹1,10,000',
    retailPrice: 89000,
    resalePrice: 84000,
    avgMarketPrice: 86000,
    lowestAsk: 80000,
    highestAsk: 110000,
    change30d: '+1.2%',
    changeTrend: 'up',
    volume: '28 pairs',
    lastTraded: '2026-10-05',
    history: [
      { date: '2022', price: 79000 },
      { date: '2023', price: 82000 },
      { date: '2024', price: 84000 },
      { date: 'Current', price: 84000 }
    ]
  },
  {
    model: 'Rick Owens Geobasket',
    brand: 'Rick Owens',
    category: 'Architectural High-Top',
    colorway: 'Black / Milk / White Sole',
    editions: 14,
    priceLow: 85000,
    priceHigh: 125000,
    priceRange: '₹85,000 – ₹1,25,000',
    retailPrice: 96000,
    resalePrice: 92000,
    avgMarketPrice: 94000,
    lowestAsk: 88000,
    highestAsk: 125000,
    change30d: '+2.1%',
    changeTrend: 'up',
    volume: '36 pairs',
    lastTraded: '2026-10-05',
    history: [
      { date: '2022', price: 88000 },
      { date: '2023', price: 90000 },
      { date: '2024', price: 92000 },
      { date: 'Current', price: 92000 }
    ]
  },
  {
    model: 'Balenciaga Triple S',
    brand: 'Balenciaga',
    category: 'Chunky Luxury',
    colorway: 'Clear Sole White / Grey',
    editions: 26,
    priceLow: 75000,
    priceHigh: 99000,
    priceRange: '₹75,000 – ₹99,000',
    retailPrice: 88000,
    resalePrice: 62000,
    avgMarketPrice: 65000,
    lowestAsk: 58000,
    highestAsk: 85000,
    change30d: '-3.8%',
    changeTrend: 'down',
    volume: '54 pairs',
    lastTraded: '2026-10-04',
    history: [
      { date: '2020', price: 85000 },
      { date: '2022', price: 72000 },
      { date: '2023', price: 66000 },
      { date: 'Current', price: 62000 }
    ]
  },
  {
    model: 'Golden Goose Super-Star',
    brand: 'Golden Goose',
    category: 'Designer Skate',
    colorway: 'Vintage White / Silver Glitter Star',
    editions: 34,
    priceLow: 38000,
    priceHigh: 54000,
    priceRange: '₹38,000 – ₹54,000',
    retailPrice: 46000,
    resalePrice: 39999,
    avgMarketPrice: 41000,
    lowestAsk: 38000,
    highestAsk: 54000,
    change30d: '+0.8%',
    changeTrend: 'neutral',
    volume: '88 pairs',
    lastTraded: '2026-10-04',
    history: [
      { date: '2022', price: 38000 },
      { date: '2023', price: 39500 },
      { date: 'Current', price: 39999 }
    ]
  },
  {
    model: 'Autry Medalist Low',
    brand: 'Autry',
    category: 'Heritage Court',
    colorway: 'White / Green Bicolor Leather',
    editions: 20,
    priceLow: 14500,
    priceHigh: 21000,
    priceRange: '₹14,500 – ₹21,000',
    retailPrice: 16999,
    resalePrice: 15499,
    avgMarketPrice: 15800,
    lowestAsk: 14500,
    highestAsk: 21000,
    change30d: '+1.9%',
    changeTrend: 'up',
    volume: '95 pairs',
    lastTraded: '2026-10-04',
    history: [
      { date: '2023', price: 14500 },
      { date: 'Early 24', price: 15000 },
      { date: 'Current', price: 15499 }
    ]
  },
  {
    model: 'Clarks Originals Wallabee Boot',
    brand: 'Clarks Originals',
    category: 'Crepe Sole Heritage',
    colorway: 'Maple Suede',
    editions: 45,
    priceLow: 13999,
    priceHigh: 19000,
    priceRange: '₹13,999 – ₹19,000',
    retailPrice: 14999,
    resalePrice: 14999,
    avgMarketPrice: 14999,
    lowestAsk: 13999,
    highestAsk: 19000,
    change30d: '0.0%',
    changeTrend: 'neutral',
    volume: '135 pairs',
    lastTraded: '2026-10-04',
    history: [
      { date: '2022', price: 14000 },
      { date: '2023', price: 14500 },
      { date: 'Current', price: 14999 }
    ]
  },
  {
    model: 'Birkenstock Boston Clog',
    brand: 'Birkenstock',
    category: 'Cork Footbed Clogs',
    colorway: 'Taupe Suede Regular Fit',
    editions: 52,
    priceLow: 11990,
    priceHigh: 18000,
    priceRange: '₹11,990 – ₹18,000',
    retailPrice: 12990,
    resalePrice: 14499,
    avgMarketPrice: 14100,
    lowestAsk: 12990,
    highestAsk: 18000,
    change30d: '+4.0%',
    changeTrend: 'up',
    volume: '340 pairs',
    lastTraded: '2026-10-03',
    history: [
      { date: '2022', price: 11990 },
      { date: '2023', price: 13500 },
      { date: '2024', price: 14200 },
      { date: 'Current', price: 14499 }
    ]
  },
  {
    model: 'Common Projects Achilles Low',
    brand: 'Common Projects',
    category: 'Minimalist Luxury',
    colorway: 'Original All White Leather',
    editions: 15,
    priceLow: 32000,
    priceHigh: 44000,
    priceRange: '₹32,000 – ₹44,000',
    retailPrice: 38000,
    resalePrice: 34000,
    avgMarketPrice: 35000,
    lowestAsk: 32000,
    highestAsk: 44000,
    change30d: '-0.5%',
    changeTrend: 'neutral',
    volume: '62 pairs',
    lastTraded: '2026-10-03',
    history: [
      { date: '2022', price: 36000 },
      { date: '2023', price: 35000 },
      { date: 'Current', price: 34000 }
    ]
  },
  {
    model: 'Alexander McQueen Oversized',
    brand: 'Alexander McQueen',
    category: 'Chunky Luxury',
    colorway: 'White Smooth Leather / Black Tab',
    editions: 28,
    priceLow: 44000,
    priceHigh: 62000,
    priceRange: '₹44,000 – ₹62,000',
    retailPrice: 52000,
    resalePrice: 46000,
    avgMarketPrice: 47500,
    lowestAsk: 44000,
    highestAsk: 62000,
    change30d: '-1.5%',
    changeTrend: 'down',
    volume: '78 pairs',
    lastTraded: '2026-10-03',
    history: [
      { date: '2022', price: 49000 },
      { date: '2023', price: 47000 },
      { date: 'Current', price: 46000 }
    ]
  },
  {
    model: 'Off-White Out Of Office',
    brand: 'Off-White',
    category: 'Luxury Streetwear',
    colorway: 'White / Dark Green / Arrow',
    editions: 21,
    priceLow: 39000,
    priceHigh: 58000,
    priceRange: '₹39,000 – ₹58,000',
    retailPrice: 46000,
    resalePrice: 42000,
    avgMarketPrice: 43500,
    lowestAsk: 39000,
    highestAsk: 58000,
    change30d: '+2.0%',
    changeTrend: 'up',
    volume: '50 pairs',
    lastTraded: '2026-10-02',
    history: [
      { date: '2023', price: 40000 },
      { date: '2024', price: 41500 },
      { date: 'Current', price: 42000 }
    ]
  },
  {
    model: 'Dr. Martens 1460 8-Eye Boot',
    brand: 'Dr. Martens',
    category: 'Combat & Work Boots',
    colorway: 'Cherry Red Smooth Leather',
    editions: 60,
    priceLow: 13999,
    priceHigh: 19500,
    priceRange: '₹13,999 – ₹19,500',
    retailPrice: 15999,
    resalePrice: 15999,
    avgMarketPrice: 15999,
    lowestAsk: 13999,
    highestAsk: 19500,
    change30d: '+0.2%',
    changeTrend: 'neutral',
    volume: '190 pairs',
    lastTraded: '2026-10-02',
    history: [
      { date: '2022', price: 14500 },
      { date: '2023', price: 15500 },
      { date: 'Current', price: 15999 }
    ]
  },
  {
    model: 'Timberland 6-Inch Premium Boot',
    brand: 'Timberland',
    category: 'Waterproof Boots',
    colorway: 'Wheat Nubuck Yellow',
    editions: 55,
    priceLow: 16999,
    priceHigh: 24000,
    priceRange: '₹16,999 – ₹24,000',
    retailPrice: 18999,
    resalePrice: 18999,
    avgMarketPrice: 18999,
    lowestAsk: 16999,
    highestAsk: 24000,
    change30d: '0.0%',
    changeTrend: 'neutral',
    volume: '210 pairs',
    lastTraded: '2026-10-01',
    history: [
      { date: '2022', price: 17500 },
      { date: '2023', price: 18500 },
      { date: 'Current', price: 18999 }
    ]
  }
];

const DEMO_RESOURCES = [
  {
    id: 'res-01',
    title: 'The Ultimate Sneaker Guide: Silhouettes, Eras & Anatomy',
    category: 'Sneaker Guide',
    readTime: '6 min read',
    excerpt: 'Understand upper cuts, midsole foams, vulcanized rubber, cupsole construction, and the historic evolution of sneakers from courts to catwalks.',
    date: 'February 2026'
  },
  {
    id: 'res-02',
    title: 'Shoe Size Conversion Guide: US, UK, EU & CM Accurate Chart',
    category: 'Shoe Size Guide',
    readTime: '4 min read',
    excerpt: 'Never buy the wrong size again. A comprehensive sizing reference mapping US Men & Women sizes to UK, EU, and Japanese millimeter standards.',
    date: 'January 2026'
  },
  {
    id: 'res-03',
    title: 'Sneaker Authentication Handbook: 10 Checkpoints for Buyers',
    category: 'Authentication Guide',
    readTime: '8 min read',
    excerpt: 'How Tready Shoes verifies leather quality, blacklight UV stitching, UPC barcodes, toe box symmetry, and factory midsole stamps.',
    date: 'March 2026'
  },
  {
    id: 'res-04',
    title: 'Shoe Care & Restoration: How to Clean Suede, Mesh & Leather',
    category: 'Shoe Care Guide',
    readTime: '5 min read',
    excerpt: 'Step-by-step cleaning routines using horsehair brushes, microfiber towels, and dedicated cleaners without ruining delicate nubuck or suede.',
    date: 'February 2026'
  },
  {
    id: 'res-05',
    title: 'Footwear Materials Guide: Leather Grades, Pigskin & Technical Mesh',
    category: 'Materials Guide',
    readTime: '7 min read',
    excerpt: 'Full-grain vs corrected leather, Cordura vs open mono-mesh, and how water-resistant membranes like GORE-TEX perform under real wear.',
    date: 'January 2026'
  },
  {
    id: 'res-06',
    title: 'The Resale & Valuation Guide: Decoding Secondary Market Trends',
    category: 'Resale Guide',
    readTime: '6 min read',
    excerpt: 'How supply quotas, deadstock condition grades, OG all boxes, and hype cycles influence current and future shoe market prices.',
    date: 'March 2026'
  },
  {
    id: 'res-07',
    title: 'Buyer’s Manual: How to Safely Purchase Collectible Footwear',
    category: 'Buying Guide',
    readTime: '5 min read',
    excerpt: 'Everything you need to know about seller escrow, insured transit, verifying condition scores, and what to do upon package unboxing.',
    date: 'February 2026'
  },
  {
    id: 'res-08',
    title: 'Independent Seller Playbook: How to Build & Scale Your Shoe Shop',
    category: 'Selling Guide',
    readTime: '9 min read',
    excerpt: 'From staging high-converting shoe photography to managing SKU inventory, private drops, and packaging like a luxury boutique.',
    date: 'January 2026'
  }
];

if (typeof window !== 'undefined') {
  window.DEMO_PRODUCTS = DEMO_PRODUCTS;
  window.DEMO_SHOPS = DEMO_SHOPS;
  window.DEMO_BRANDS = DEMO_BRANDS;
  window.DEMO_PRICES_INDEX = DEMO_PRICES_INDEX;
  window.DEMO_RESOURCES = DEMO_RESOURCES;
}
