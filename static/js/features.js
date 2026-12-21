/**
 * TREADY SHOES - FEATURES & AI SHOE ANALYSIS SIMULATOR
 * Interactive demonstration UI for computer vision shoe classification:
 * detects brand, silhouette model, colorway, estimated market value, and condition.
 */

(function () {
  'use strict';

  const SAMPLE_PRESETS = [
    {
      name: 'Air Jordan 1 High Chicago',
      brand: 'Nike / Jordan Brand',
      model: 'Air Jordan 1 Retro High OG',
      colorway: 'Varsity Red / White / Black',
      category: 'Basketball / High Top Sneaker',
      confidence: '99.4%',
      conditionScore: '9.8 / 10 (Deadstock)',
      estimatedValue: '₹28,500 – ₹31,000',
      keyFeatures: ['Perforated white leather toe box', 'Wings logo debossed at ankle', 'Varsity red leather overlays', 'Original 1985 silhouette lines'],
      img: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'Adidas Samba OG',
      brand: 'Adidas Originals',
      model: 'Samba OG Footwear',
      colorway: 'Cloud White / Core Black / Gum',
      category: 'Terrace / Low Top Lifestyle',
      confidence: '98.8%',
      conditionScore: '10 / 10 (Factory Sealed)',
      estimatedValue: '₹9,200 – ₹10,000',
      keyFeatures: ['Suede T-toe overlay', 'Gold foil Samba quarter branding', 'Low-profile gum rubber cupsole', 'Serrated 3-Stripes motif'],
      img: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'New Balance 990v6 Grey',
      brand: 'New Balance',
      model: '990v6 Made in USA',
      colorway: 'Castlerock Grey',
      category: 'Heritage Running / Lifestyle',
      confidence: '99.1%',
      conditionScore: '9.7 / 10 (Pristine)',
      estimatedValue: '₹21,500 – ₹23,000',
      keyFeatures: ['FuelCell foam compound midsole', 'Pigskin suede layered panels', 'ENCAP rim stabilization', 'Reflective 3M accent trim'],
      img: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80'
    }
  ];

  document.addEventListener('DOMContentLoaded', function () {
    const dropzone = document.getElementById('ai-dropzone');
    const fileInput = document.getElementById('ai-file-input');
    const analyzeBtn = document.getElementById('ai-run-analysis-btn');
    const resultPanel = document.getElementById('ai-analysis-result');
    const sampleButtons = document.querySelectorAll('.ai-sample-preset-btn');

    if (!dropzone || !resultPanel) return;

    let selectedImageSrc = SAMPLE_PRESETS[0].img;
    let currentPreset = SAMPLE_PRESETS[0];

    // Click sample buttons
    sampleButtons.forEach((btn, index) => {
      btn.addEventListener('click', () => {
        sampleButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentPreset = SAMPLE_PRESETS[index];
        selectedImageSrc = currentPreset.img;
        updatePreview(selectedImageSrc);
      });
    });

    // File input handling
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            selectedImageSrc = event.target.result;
            currentPreset = {
              name: 'Custom User Uploaded Footwear',
              brand: 'Detected Footwear Brand',
              model: 'Identified Classic Sneaker',
              colorway: 'Multi-Tone Color Block',
              category: 'Sneakers / Lifestyle',
              confidence: '96.2%',
              conditionScore: '9.5 / 10',
              estimatedValue: '₹12,000 – ₹16,000',
              keyFeatures: ['Suede & leather composite', 'Standard vulcanized or cupsole tooling', 'Intact eyelets and collar stitching'],
              img: selectedImageSrc
            };
            updatePreview(selectedImageSrc);
          };
          reader.readAsDataURL(file);
        }
      });
    }

    function updatePreview(src) {
      const previewImg = document.getElementById('ai-preview-img');
      const placeholder = document.getElementById('ai-dropzone-placeholder');
      if (previewImg && placeholder) {
        previewImg.src = src;
        previewImg.style.display = 'block';
        placeholder.style.display = 'none';
      }
    }

    // Run Analysis
    if (analyzeBtn) {
      analyzeBtn.addEventListener('click', () => {
        const statusBox = document.getElementById('ai-scan-status');
        const progressSteps = [
          'Pre-processing pixel matrix and silhouette contours...',
          'Extracting deep visual embeddings across 40,000+ catalog SKUs...',
          'Classifying upper materials, toe box geometry & logos...',
          'Synthesizing condition grading & current market valuation...'
        ];

        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = `
          <svg class="spinner" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation:spin 1s linear infinite;"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10"/></svg>
          Scanning Footwear...
        `;

        if (statusBox) {
          statusBox.style.display = 'block';
          let step = 0;
          statusBox.textContent = progressSteps[0];
          const interval = setInterval(() => {
            step++;
            if (step < progressSteps.length) {
              statusBox.textContent = progressSteps[step];
            } else {
              clearInterval(interval);
              finishAnalysis();
            }
          }, 450);
        } else {
          setTimeout(finishAnalysis, 1400);
        }
      });
    }

    function finishAnalysis() {
      if (analyzeBtn) {
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
          Run AI Image Analysis
        `;
      }

      const statusBox = document.getElementById('ai-scan-status');
      if (statusBox) statusBox.style.display = 'none';

      resultPanel.style.display = 'grid';
      resultPanel.innerHTML = `
        <div style="text-align: center;">
          <img src="${selectedImageSrc}" alt="Analyzed shoe" style="width: 100%; aspect-ratio:1/1; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--color-border); margin-bottom: 0.75rem;" />
          <div style="display:inline-flex; align-items:center; gap:6px; background:var(--color-success-bg); color:var(--color-success); padding:4px 10px; border-radius:var(--radius-pill); font-size:11px; font-weight:700;">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
            Model Match Confidence: ${currentPreset.confidence}
          </div>
        </div>
        <div>
          <div style="font-size: var(--font-xs); font-weight: 700; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 4px;">AI Recognition Report (Preview Demo)</div>
          <h3 style="font-size: var(--font-2xl); font-weight: 800; margin-bottom: 0.25rem;">${currentPreset.name}</h3>
          <p style="color: var(--color-text-secondary); font-size: var(--font-sm); margin-bottom: 1.25rem;">${currentPreset.brand} · ${currentPreset.colorway}</p>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.25rem; background: var(--color-bg-alt); padding: 1rem; border-radius: var(--radius-sm);">
            <div>
              <div style="font-size: 11px; text-transform:uppercase; font-weight:700; color:var(--color-text-muted);">Est. Market Range</div>
              <div style="font-size: 1.15rem; font-weight: 800; color: var(--color-text-primary);">${currentPreset.estimatedValue}</div>
            </div>
            <div>
              <div style="font-size: 11px; text-transform:uppercase; font-weight:700; color:var(--color-text-muted);">Condition Score</div>
              <div style="font-size: 1.15rem; font-weight: 800; color: var(--color-success);">${currentPreset.conditionScore}</div>
            </div>
          </div>

          <div style="font-size: var(--font-xs); font-weight: 700; text-transform: uppercase; margin-bottom: 6px;">Identified Key Signatures:</div>
          <ul style="list-style: disc; padding-left: 1.2rem; font-size: var(--font-xs); color: var(--color-text-secondary); line-height: 1.6; margin-bottom: 1.25rem;">
            ${currentPreset.keyFeatures.map(f => `<li>${f}</li>`).join('')}
          </ul>

          <div style="display: flex; gap: 0.75rem;">
            <a href="marketplace.html?search=${encodeURIComponent(currentPreset.name)}" class="btn btn-primary btn-sm">Find Listings on Marketplace</a>
            <a href="add-shoe.html" class="btn btn-secondary btn-sm">List This Shoe in Your Shop</a>
          </div>
        </div>
      `;

      resultPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      window.showToast('AI analysis completed successfully!', 'success');
    }
  });
})();
