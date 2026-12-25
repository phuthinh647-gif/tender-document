// =========================================================================
// CBC Tender Document — Main Application Script (extracted from index.html)
// =========================================================================
// =========================================================================
    // 0. PERFORMANCE HELPERS: LAZY-LOAD XLSX / MAMMOTH & COALESCED LUCIDE ICONS
    // =========================================================================
    const _lazyScriptPromises = {};
    function ensureExternalScript(url, checkFn) {
      if (typeof checkFn === 'function' && checkFn()) return Promise.resolve(true);
      if (_lazyScriptPromises[url]) return _lazyScriptPromises[url];
      _lazyScriptPromises[url] = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = url;
        s.async = true;
        s.onload = () => resolve(true);
        s.onerror = () => { delete _lazyScriptPromises[url]; reject(new Error('Không tải được thư viện: ' + url)); };
        document.head.appendChild(s);
      });
      return _lazyScriptPromises[url];
    }
    async function ensureXlsxLoaded() {
      await ensureExternalScript('https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js', () => typeof XLSX !== 'undefined');
      return typeof XLSX !== 'undefined';
    }
    async function ensureMammothLoaded() {
      await ensureExternalScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js', () => typeof mammoth !== 'undefined');
      return typeof mammoth !== 'undefined';
    }

    // Gom các lần gọi lucide.createIcons() liên tiếp trong cùng 1 frame thành 1 lần quét DOM duy nhất
    (function patchLucideCoalesce() {
      if (typeof lucide === 'undefined' || typeof lucide.createIcons !== 'function' || lucide._axPatched) return;
      const _origCreateIcons = lucide.createIcons.bind(lucide);
      let _rafId = null;
      lucide.createIcons = function(opts) {
        if (opts) return _origCreateIcons(opts);
        if (_rafId) return;
        _rafId = requestAnimationFrame(() => {
          _rafId = null;
          try { _origCreateIcons(); } catch (e) {}
        });
      };
      lucide._axPatched = true;
    })();

    // =========================================================================
    // 1. CATEGORIES & VISUAL PALETTE
    // =========================================================================
    function getDefaultEquipCategories() {
      return [
        { id: 'earthwork', labelVi: 'Đào đắp & Nền móng', labelEn: 'Earthwork & Foundation', color: '#0284c7' },
        { id: 'infra',     labelVi: 'Hạ tầng',             labelEn: 'Infrastructure',         color: '#dc2626' },
        { id: 'lifting',   labelVi: 'Nâng hạ & KCT',       labelEn: 'Lifting & Steel',        color: '#7c3aed' },
        { id: 'concrete',  labelVi: 'Bê tông & Hoàn thiện',labelEn: 'Concrete & Finishing',   color: '#d97706' },
        { id: 'mepf',      labelVi: 'MEPF',                labelEn: 'MEP Systems',            color: '#059669' },
        { id: 'survey',    labelVi: 'Trắc đạc & Phụ trợ',  labelEn: 'Survey & Auxiliary',     color: '#475569' }
      ];
    }

    function hexToRgba(hex, alpha) {
      const clean = (hex || '#475569').replace('#', '');
      const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
      const num = parseInt(full, 16);
      if (isNaN(num)) return `rgba(71, 85, 105, ${alpha})`;
      return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
    }

    function ensureEquipCategories() {
      if (!Array.isArray(state.equipCategories) || !state.equipCategories.length) {
        state.equipCategories = getDefaultEquipCategories();
      }
    }

    function getCategoryInfo(catId) {
      ensureEquipCategories();
      const found = state.equipCategories.find(c => c.id === catId) || state.equipCategories[0];
      return {
        id: found.id,
        labelVi: found.labelVi,
        labelEn: found.labelEn || found.labelVi,
        color: found.color || '#475569',
        bg: hexToRgba(found.color, 0.14),
        text: found.color || '#334155'
      };
    }

    const EQUIP_IMAGES = {"dump_truck":"assets/equip/dump_truck.jpg","tamper":"assets/equip/tamper.png","plate_compactor":"assets/equip/plate_compactor.png","excavator":"assets/equip/excavator.png","bulldozer":"assets/equip/bulldozer.png","roller":"assets/equip/roller.jpg","water_pump":"assets/equip/water_pump.jpg","crane_truck":"assets/equip/crane_truck.jpg","kato_crane":"assets/equip/kato_crane.jpg","boomlift":"assets/equip/boomlift.jpg","concrete_pump":"assets/equip/concrete_pump.jpg","rebar_bender":"assets/equip/rebar_bender.jpg","rebar_cutter":"assets/equip/rebar_cutter.jpg","level":"assets/equip/level.jpg","mixer":"assets/equip/mixer.jpg","hand_cutter":"assets/equip/hand_cutter.jpg","vibrator":"assets/equip/vibrator.png","trowel":"assets/equip/trowel.png","welder":"assets/equip/welder.jpg","pile_driver":"assets/equip/pile_driver.jpg","floor_saw":"assets/equip/floor_saw.jpg","scarifier":"assets/equip/scarifier.jpg","total_station":"assets/equip/total_station.jpg","generator":"assets/equip/generator.jpg"};
    const CATEGORY_DEFAULT_IMG = { earthwork: 'excavator', infra: 'roller', lifting: 'kato_crane', concrete: 'concrete_pump', mepf: 'boomlift', survey: 'total_station' };
    const _warmedPrintImgUrls = new Set();
    function warmEquipImagesCache() {
      if (typeof state === 'undefined' || !state || !Array.isArray(state.equipment)) return;
      state.equipment.forEach(eq => {
        const src = getEquipImageSrc(eq);
        if (!src || _warmedPrintImgUrls.has(src)) return;
        _warmedPrintImgUrls.add(src);
        const im = new Image();
        im.decoding = 'sync';
        im.src = src;
      });
    }

    async function preloadAndDecodePrintImages(rootEl, timeoutMs = 4000) {
      if (!rootEl) return;
      const imgs = Array.from(rootEl.querySelectorAll('img')).filter(im => {
        const attrSrc = (im.getAttribute('src') || '').trim();
        return attrSrc && attrSrc !== '#' && !attrSrc.startsWith('about:');
      });
      if (!imgs.length) return;

      // 1) Ép tải & giải mã trước mọi URL duy nhất vào bộ nhớ trình duyệt (kể cả ảnh nằm trong khối display:none)
      const uniqueSrcs = Array.from(new Set(imgs.map(im => im.src).filter(Boolean)));
      await Promise.all(uniqueSrcs.map(src => new Promise(resolve => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        const tm = setTimeout(finish, timeoutMs);
        const pre = new Image();
        pre.decoding = 'sync';
        const onReady = () => {
          if (typeof pre.decode === 'function') {
            pre.decode().catch(() => {}).finally(() => { clearTimeout(tm); finish(); });
          } else {
            clearTimeout(tm); finish();
          }
        };
        pre.onload = onReady;
        pre.onerror = () => { clearTimeout(tm); finish(); };
        pre.src = src;
        if (pre.complete && pre.naturalWidth > 0) onReady();
      })));

      // 2) Ép eager/sync trên các thẻ <img> trong DOM và decode các ảnh đã sẵn sàng
      await Promise.all(imgs.map(im => {
        try { im.loading = 'eager'; im.decoding = 'sync'; } catch (e) {}
        if (im.complete && im.naturalWidth > 0 && typeof im.decode === 'function') {
          return Promise.race([
            im.decode().catch(() => {}),
            new Promise(r => setTimeout(r, 800))
          ]);
        }
        return Promise.resolve();
      }));
    }

    function getEquipImageSrc(eq) {
      if (eq && eq.customImg) return eq.customImg;
      const key = (eq && eq.imgKey) || CATEGORY_DEFAULT_IMG[(eq && eq.category)] || 'excavator';
      if (state.customEquipImages && state.customEquipImages[key]) return state.customEquipImages[key];
      return EQUIP_IMAGES[key] || EQUIP_IMAGES['excavator'];
    }

    function getAllEquipPresets() {
      const builtIn = [
        ['excavator', 'Máy đào'], ['bulldozer', 'Máy ủi'], ['roller', 'Máy lu rung'],
        ['dump_truck', 'Ô tô tự đổ'], ['plate_compactor', 'Máy đầm bàn'], ['tamper', 'Máy đầm cóc'],
        ['water_pump', 'Bơm nước'], ['pile_driver', 'Máy ép cọc'], ['crane_truck', 'Cẩu thùng'],
        ['kato_crane', 'Cẩu Kato'], ['boomlift', 'Xe nâng Boomlift'], ['welder', 'Máy hàn'],
        ['concrete_pump', 'Xe bơm bê tông'], ['mixer', 'Máy trộn vữa'], ['vibrator', 'Máy đầm dùi'],
        ['trowel', 'Máy xoa bê tông'], ['rebar_bender', 'Máy uốn sắt'], ['rebar_cutter', 'Máy cắt sắt'],
        ['floor_saw', 'Máy cắt khe'], ['scarifier', 'Máy tạo nhám'], ['hand_cutter', 'Máy cắt cầm tay'],
        ['level', 'Máy thủy bình'], ['total_station', 'Máy toàn đạc'], ['generator', 'Máy phát điện']
      ];
      const custom = (state.customEquipGallery || []).map(item => [item.id, item.label]);
      return [...builtIn, ...custom];
    }

    function syncEquipImgDropdown(selectedVal = '') {
      const sel = document.getElementById('eqImgKey');
      if (!sel) return;
      const presets = getAllEquipPresets();
      sel.innerHTML = presets.map(([k, lbl]) => `<option value="${escapeHtml(k)}">${escapeHtml(lbl)}</option>`).join('');
      if (selectedVal && presets.some(([k]) => k === selectedVal)) {
        sel.value = selectedVal;
      }
    }

    function compressEquipImageFile(file, callback) {
      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = reader.result;
        if (file.type === 'image/svg+xml') {
          callback(rawUrl);
          return;
        }
        const img = new Image();
        img.onload = () => {
          const maxDim = 240;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          callback(canvas.toDataURL(outType, 0.85));
        };
        img.onerror = () => callback(rawUrl);
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    }


    const TRADE_COLORS = [
      '#0284c7', // Kết cấu & HT
      '#7c3aed', // KCT
      '#f59e0b', // Điện, BMS
      '#10b981', // HVAC
      '#06b6d4', // CTN, PCCC
      '#ec4899', // Kho lạnh
      '#64748b', // Công nhật
      '#84cc16', '#f97316', '#6366f1'
    ];

    const STAFF_GROUP_COLORS = {
      'Ban chỉ huy': '#0f2942',
      'HSSE & An toàn': '#ef4444',
      'QA/QC/QS': '#0ea5e9',
      'Giám sát xây dựng': '#f59e0b',
      'MEPF': '#10b981',
      'Trắc đạc & Kỹ thuật': '#8b5cf6'
    };

    // =========================================================================
    // 2. PRESET PROJECT TEMPLATES (Template 1 = Exact Data from User's PDF)
    // =========================================================================
    function getTHHungYenTemplate() {
      return {
        project: {
          name: 'DỰ ÁN NHÀ MÁY CHẾ BIẾN THỰC PHẨM TẠI TỈNH HƯNG YÊN',
          packageName: 'Thi công xây dựng nhà máy chế biến thực phẩm tại tỉnh Hưng Yên',
          location: 'Tỉnh Hưng Yên',
          contractor: 'CBC - Civil & Building Construction',
          client: 'TH Group',
          startDate: '2026-08-01',
          numPeriods: 22,
          workDaysPerPeriod: 15,
          hoursPerDay: 8,
          holidayPeriodIndex: 12,
          holidayLabel: 'NGHỈ TẾT'
        },
        milestones: [
          { id: 'ms1', startDate: '2026-08-01', endDate: '2026-09-30', label: 'Khởi công & Ép cọc', color: '#0ea5e9' },
          { id: 'ms2', startDate: '2026-09-01', endDate: '2026-11-30', label: 'Đào đất & Kết cấu móng', color: '#10b981' },
          { id: 'ms3', startDate: '2026-12-15', endDate: '2027-02-28', label: 'Lắp dựng KCT & MEPF', color: '#8b5cf6' },
          { id: 'ms4', startDate: '2027-02-01', endDate: '2027-02-14', label: 'Nghỉ Tết Nguyên Đán', color: '#ef4444' },
          { id: 'ms5', startDate: '2027-03-01', endDate: '2027-05-14', label: 'Cao điểm MEPF & Hoàn thiện', color: '#f59e0b' },
          { id: 'ms6', startDate: '2027-06-01', endDate: '2027-06-30', label: 'Nghiệm thu & Bàn giao', color: '#059669' }
        ],
        staffRoles: [
          { id: 's1',  group: 'Ban chỉ huy', name: 'Chỉ huy trưởng', values: [1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1] },
          { id: 's2',  group: 'Ban chỉ huy', name: 'Chỉ huy phó (Xây dựng)', values: [1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1] },
          { id: 's3',  group: 'Ban chỉ huy', name: 'Chỉ huy phó (MEPF)', values: [1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1] },
          { id: 's4',  group: 'HSSE & An toàn', name: 'Quản lý HSSE', values: [1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1] },
          { id: 's5',  group: 'HSSE & An toàn', name: 'GS An toàn - Xây dựng', values: [1,1,2,2,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,1,1] },
          { id: 's6',  group: 'HSSE & An toàn', name: 'GS An toàn - Điện, BMS, khí nén', values: [0,0,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,0,0] },
          { id: 's7',  group: 'HSSE & An toàn', name: 'GS An toàn - HVAC, điện nhẹ', values: [1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1] },
          { id: 's8',  group: 'HSSE & An toàn', name: 'GS An toàn - CTN, PCCC, XLNT', values: [0,0,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,0,0] },
          { id: 's9',  group: 'HSSE & An toàn', name: 'GS An toàn - Kho lạnh', values: [0,0,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,0,0] },
          { id: 's10', group: 'QA/QC/QS', name: 'Kỹ sư QA/QC', values: [1,1,2,2,2,2,2,2,2,2,2,2,0,2,2,2,2,2,2,2,2,1] },
          { id: 's11', group: 'QA/QC/QS', name: 'Kỹ sư QS', values: [1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1] },
          { id: 's12', group: 'Giám sát xây dựng', name: 'Kỹ sư xây dựng', values: [2,2,3,3,3,3,3,3,3,3,3,3,1,3,3,3,3,3,3,3,2,2] },
          { id: 's13', group: 'Giám sát xây dựng', name: 'Kỹ sư hạ tầng kỹ thuật', values: [0,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,0] },
          { id: 's14', group: 'Giám sát xây dựng', name: 'Kỹ sư KCT', values: [0,0,0,0,0,0,0,0,0,2,3,3,1,3,3,2,0,0,0,0,0,0] },
          { id: 's15', group: 'MEPF', name: 'Điều phối thi công MEPF', values: [1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1] },
          { id: 's16', group: 'MEPF', name: 'MEPF - Điện, BMS, khí nén, hơi CN', values: [0,0,1,1,1,1,1,1,1,1,1,1,0,3,3,1,1,1,1,1,0,0] },
          { id: 's17', group: 'MEPF', name: 'MEPF - HVAC, điện nhẹ', values: [1,1,1,1,1,1,1,1,1,1,1,1,0,3,3,1,1,1,1,1,1,1] },
          { id: 's18', group: 'MEPF', name: 'MEPF - CTN, PCCC, XLNT', values: [0,0,1,1,1,1,1,1,1,1,1,1,0,3,3,1,1,1,1,1,0,0] },
          { id: 's19', group: 'MEPF', name: 'MEPF - Kho lạnh', values: [1,1,1,1,1,1,1,1,1,1,1,1,0,3,3,1,1,1,1,1,1,1] },
          { id: 's20', group: 'Trắc đạc & Kỹ thuật', name: 'Trắc đạc (XD + KCT)', values: [1,1,2,2,2,2,2,2,2,3,3,3,0,3,3,3,2,2,2,2,2,1] },
          { id: 's21', group: 'Trắc đạc & Kỹ thuật', name: 'Biện pháp & Shopdrawing', values: [1,1,2,2,2,2,2,2,2,2,2,2,0,2,2,2,1,1,1,1,1,1] },
          { id: 's22', group: 'Trắc đạc & Kỹ thuật', name: 'Thủ kho và điện máy', values: [1,2,2,2,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,2,1] }
        ],
        workerTrades: [
          { id: 'w1', group: 'Công nhân', name: 'Kết cấu và hoàn thiện', values: [45,60,70,80,100,110,120,135,140,140,140,140,0,80,120,140,140,130,120,100,60,40] },
          { id: 'w2', group: 'Công nhân', name: 'Kết cấu thép (KCT)', values: [0,0,0,0,0,0,0,0,0,15,30,30,0,25,25,15,0,0,0,0,0,0] },
          { id: 'w3', group: 'Công nhân', name: 'Điện, BMS, khí nén, hơi CN', values: [0,0,0,0,0,20,30,40,50,60,60,60,0,50,60,60,50,40,30,20,10,10] },
          { id: 'w4', group: 'Công nhân', name: 'HVAC, điện nhẹ', values: [0,0,0,0,0,10,20,30,40,50,50,50,0,40,50,50,40,30,20,20,10,10] },
          { id: 'w5', group: 'Công nhân', name: 'Cấp thoát nước, PCCC, XLNT', values: [0,0,10,10,10,10,20,30,40,50,50,50,0,40,50,50,40,30,20,20,10,10] },
          { id: 'w6', group: 'Công nhân', name: 'Kho lạnh', values: [0,0,0,0,0,0,0,0,10,20,30,30,0,20,10,0,0,0,0,0,0,0] },
          { id: 'w7', group: 'Công nhân', name: 'Công nhật', values: [5,5,10,10,10,10,10,10,10,10,10,10,5,10,10,10,10,10,10,10,10,5] }
        ],
        equipment: [
          { id: 'e1', imgKey: 'excavator',  name: 'Máy đào (0.3-0.8m3)', category: 'earthwork', startDate: '2026-09-01', endDate: '2027-04-14', qty: 6 },
          { id: 'e2', imgKey: 'bulldozer',  name: 'Máy ủi', category: 'earthwork', startDate: '2026-09-01', endDate: '2027-04-14', qty: 2 },
          { id: 'e3', imgKey: 'roller',  name: 'Máy lu rung', category: 'earthwork', startDate: '2026-09-01', endDate: '2027-04-14', qty: 2 },
          { id: 'e4', imgKey: 'dump_truck',  name: 'Ô tô tự đổ (≥10T)', category: 'earthwork', startDate: '2026-09-01', endDate: '2027-04-14', qty: 8 },
          { id: 'e5', imgKey: 'plate_compactor',  name: 'Máy đầm bàn (≥1,0KW)', category: 'earthwork', startDate: '2026-09-01', endDate: '2027-04-14', qty: 6 },
          { id: 'e6', imgKey: 'tamper',  name: 'Máy đầm cóc', category: 'earthwork', startDate: '2026-09-01', endDate: '2027-04-14', qty: 6 },
          { id: 'e7', imgKey: 'excavator',  name: 'Máy đào (0.3-0.8m3) (Hạ tầng)', category: 'infra', startDate: '2026-09-01', endDate: '2027-04-14', qty: 2 },
          { id: 'e8', imgKey: 'tamper',  name: 'Máy đầm cóc (Hạ tầng)', category: 'infra', startDate: '2026-09-01', endDate: '2027-04-14', qty: 3 },
          { id: 'e9', imgKey: 'water_pump',  name: 'Bơm nước', category: 'earthwork', startDate: '2026-09-01', endDate: '2027-04-14', qty: 6 },
          { id: 'e10', imgKey: 'crane_truck', name: 'Cẩu thùng (≥10T)', category: 'lifting', startDate: '2026-10-01', endDate: '2027-03-30', qty: 3 },
          { id: 'e11', imgKey: 'crane_truck', name: 'Cẩu thùng (MEPF)', category: 'mepf', startDate: '2027-01-01', endDate: '2027-03-30', qty: 1 },
          { id: 'e12', imgKey: 'boomlift', name: 'Boomlift (MEPF)', category: 'mepf', startDate: '2027-03-01', endDate: '2027-06-30', qty: 2 },
          { id: 'e13', imgKey: 'kato_crane', name: 'Cẩu Kato 25T (KCT)', category: 'lifting', startDate: '2026-12-15', endDate: '2027-01-14', qty: 1 },
          { id: 'e14', imgKey: 'kato_crane', name: 'Cẩu Kato 50T (KCT)', category: 'lifting', startDate: '2027-01-01', endDate: '2027-02-28', qty: 1 },
          { id: 'e15', imgKey: 'kato_crane', name: 'Cẩu Kato 80T (KCT)', category: 'lifting', startDate: '2027-01-01', endDate: '2027-02-28', qty: 1 },
          { id: 'e16', imgKey: 'boomlift', name: 'Boomlift (KCT)', category: 'lifting', startDate: '2027-02-15', endDate: '2027-03-30', qty: 2 },
          { id: 'e17', imgKey: 'welder', name: 'Máy hàn (KCT)', category: 'lifting', startDate: '2026-12-15', endDate: '2027-03-30', qty: 6 },
          { id: 'e18', imgKey: 'pile_driver', name: 'Máy ép cọc', category: 'earthwork', startDate: '2026-08-01', endDate: '2026-09-30', qty: 5 },
          { id: 'e19', imgKey: 'concrete_pump', name: 'Xe bơm bê tông & máy bơm bê tông', category: 'concrete', startDate: '2026-09-15', endDate: '2027-04-30', qty: 2, qtyLabel: '1+1' },
          { id: 'e20', imgKey: 'mixer', name: 'Máy trộn vữa (≥80L)', category: 'concrete', startDate: '2026-12-01', endDate: '2027-06-30', qty: 5 },
          { id: 'e21', imgKey: 'vibrator', name: 'Máy đầm dùi chạy xăng (≥1,5 KW)', category: 'concrete', startDate: '2026-09-15', endDate: '2027-04-30', qty: 6 },
          { id: 'e22', imgKey: 'trowel', name: 'Máy xoa bê tông lồng đơn', category: 'concrete', startDate: '2026-09-15', endDate: '2027-04-30', qty: 3 },
          { id: 'e23', imgKey: 'rebar_bender', name: 'Máy uốn sắt (≥5 KW)', category: 'concrete', startDate: '2026-09-15', endDate: '2027-04-30', qty: 3 },
          { id: 'e24', imgKey: 'rebar_cutter', name: 'Máy cắt sắt (≥5 KW)', category: 'concrete', startDate: '2026-09-15', endDate: '2027-04-30', qty: 3 },
          { id: 'e25', imgKey: 'floor_saw', name: 'Máy cắt khe', category: 'concrete', startDate: '2026-10-01', endDate: '2027-04-30', qty: 2 },
          { id: 'e26', imgKey: 'scarifier', name: 'Máy tạo nhám mặt đường', category: 'infra', startDate: '2026-10-01', endDate: '2027-04-30', qty: 2 },
          { id: 'e27', imgKey: 'hand_cutter', name: 'Máy cắt', category: 'concrete', startDate: '2026-12-01', endDate: '2027-06-30', qty: 6 },
          { id: 'e28', imgKey: 'level', name: 'Máy thủy bình', category: 'survey', startDate: '2026-09-01', endDate: '2027-06-30', qty: 4 },
          { id: 'e29', imgKey: 'total_station', name: 'Máy toàn đạc', category: 'survey', startDate: '2026-09-01', endDate: '2027-06-30', qty: 2 },
          { id: 'e30', imgKey: 'generator', name: 'Máy phát điện dự phòng (5-10KVA)', category: 'survey', startDate: '2026-09-01', endDate: '2027-06-30', qty: 2 }
        ]
      };
    }

    function getIndustrial8MTemplate() {
      return {
        project: {
          name: 'DỰ ÁN NHÀ XƯỞNG CÔNG NGHIỆP TIÊU CHUẨN — KCN BẮC NINH',
          packageName: 'Thi công kết cấu, hoàn thiện, hạ tầng và cơ điện MEP',
          location: 'KCN Bắc Ninh',
          contractor: 'Nhà thầu Xây dựng Công nghiệp',
          client: 'Chủ đầu tư FDI',
          startDate: '2027-03-01',
          numPeriods: 16,
          workDaysPerPeriod: 15,
          hoursPerDay: 8,
          holidayPeriodIndex: -1,
          holidayLabel: 'NGHỈ LỄ'
        },
        milestones: [
          { id: 'ms1', startDate: '2027-03-01', endDate: '2027-04-14', label: 'Khởi công & Ép cọc', color: '#0ea5e9' },
          { id: 'ms2', startDate: '2027-04-15', endDate: '2027-05-30', label: 'Hoàn thành Móng & Nền', color: '#10b981' },
          { id: 'ms3', startDate: '2027-06-01', endDate: '2027-07-30', label: 'Lắp dựng KCT & Lợp mái', color: '#8b5cf6' },
          { id: 'ms4', startDate: '2027-08-01', endDate: '2027-09-30', label: 'Lắp đặt MEP & PCCC', color: '#f59e0b' },
          { id: 'ms5', startDate: '2027-10-01', endDate: '2027-10-30', label: 'Nghiệm thu & Bàn giao', color: '#059669' }
        ],
        staffRoles: [
          { id: 's1', group: 'Ban chỉ huy', name: 'Chỉ huy trưởng & Chỉ huy phó', values: [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2] },
          { id: 's2', group: 'HSSE & An toàn', name: 'Kỹ sư An toàn HSSE', values: [1,1,2,2,2,2,3,3,3,3,2,2,2,2,1,1] },
          { id: 's3', group: 'QA/QC/QS', name: 'Kỹ sư QA/QC & QS', values: [2,2,2,2,3,3,3,3,3,3,3,3,2,2,2,2] },
          { id: 's4', group: 'Giám sát xây dựng', name: 'Giám sát Xây dựng & KCT', values: [2,3,4,4,4,5,5,5,4,4,3,3,3,2,2,1] },
          { id: 's5', group: 'MEPF', name: 'Kỹ sư MEP & PCCC', values: [1,1,1,2,2,3,4,5,5,5,5,4,4,3,2,2] },
          { id: 's6', group: 'Trắc đạc & Kỹ thuật', name: 'Trắc đạc, Shop & Kho', values: [2,2,3,3,3,3,3,3,3,3,3,2,2,2,2,1] }
        ],
        workerTrades: [
          { id: 'w1', group: 'Công nhân', name: 'Kết cấu bê tông & Hoàn thiện', values: [40,55,75,90,100,110,105,95,90,85,80,75,65,50,35,20] },
          { id: 'w2', group: 'Công nhân', name: 'Kết cấu thép & Bao che', values: [0,0,0,0,15,35,45,45,35,20,10,0,0,0,0,0] },
          { id: 'w3', group: 'Công nhân', name: 'Hệ thống Điện & Chiếu sáng', values: [0,0,0,10,15,25,35,45,45,40,35,30,25,20,10,5] },
          { id: 'w4', group: 'Công nhân', name: 'PCCC & Cấp thoát nước', values: [0,0,10,15,20,25,35,40,40,35,30,25,20,15,10,5] },
          { id: 'w5', group: 'Công nhân', name: 'Hạ tầng & Công nhật', values: [10,10,15,15,15,15,15,15,15,15,20,25,25,20,15,10] }
        ],
        equipment: [
          { id: 'e1', name: 'Máy ép cọc thủy lực', imgKey: 'pile_driver', category: 'earthwork', startDate: '2027-03-01', endDate: '2027-04-15', qty: 3 },
          { id: 'e2', name: 'Máy đào 0.7m3', imgKey: 'excavator', category: 'earthwork', startDate: '2027-03-15', endDate: '2027-07-30', qty: 4 },
          { id: 'e3', name: 'Ô tô tự đổ 15T', imgKey: 'dump_truck', category: 'earthwork', startDate: '2027-03-15', endDate: '2027-07-30', qty: 6 },
          { id: 'e4', name: 'Máy lu rung 10T', imgKey: 'roller', category: 'infra', startDate: '2027-04-01', endDate: '2027-09-30', qty: 2 },
          { id: 'e5', name: 'Cẩu Kato 50T (Lắp KCT)', imgKey: 'kato_crane', category: 'lifting', startDate: '2027-05-15', endDate: '2027-08-15', qty: 2 },
          { id: 'e6', name: 'Xe nâng người Boomlift 18m', imgKey: 'boomlift', category: 'lifting', startDate: '2027-06-01', endDate: '2027-09-30', qty: 4 },
          { id: 'e7', name: 'Xe bơm bê tông cần 42m', imgKey: 'concrete_pump', category: 'concrete', startDate: '2027-04-01', endDate: '2027-08-30', qty: 2 },
          { id: 'e8', name: 'Máy xoa nền bê tông đôi', imgKey: 'trowel', category: 'concrete', startDate: '2027-06-15', endDate: '2027-09-15', qty: 3 },
          { id: 'e9', name: 'Xe nâng Scissor Lift (MEP)', imgKey: 'boomlift', category: 'mepf', startDate: '2027-07-01', endDate: '2027-10-15', qty: 5 },
          { id: 'e10', name: 'Máy toàn đạc & Thủy bình', imgKey: 'total_station', category: 'survey', startDate: '2027-03-01', endDate: '2027-10-30', qty: 3 }
        ]
      };
    }

    function getMegaPlant14MTemplate() {
      const base = getTHHungYenTemplate();
      base.project.name = 'TỔ HỢP NHÀ MÁY SẢN XUẤT CÔNG NGHỆ CAO (QUY MÔ 14 THÁNG)';
      base.project.packageName = 'Tổng thầu Thiết kế & Thi công (D&B) Nhà xưởng, Văn phòng & Hạ tầng';
      base.project.location = 'Tỉnh Hưng Yên';
      base.project.client = 'Tập đoàn Công nghiệp Quốc tế';
      base.project.startDate = '2026-07-01';
      base.project.numPeriods = 28;
      base.project.holidayPeriodIndex = 14;
      // Extend arrays to 28 periods smoothly
      const extendArr = (arr, mult = 1.25) => {
        const res = [];
        for (let i = 0; i < 28; i++) {
          const srcIdx = Math.min(arr.length - 1, Math.floor((i / 28) * arr.length));
          res.push(i === 14 ? (arr[12] || 0) : Math.round(arr[srcIdx] * mult));
        }
        return res;
      };
      base.staffRoles.forEach(r => { r.values = extendArr(r.values, 1.15); });
      base.workerTrades.forEach(w => { w.values = extendArr(w.values, 1.3); });
      base.milestones = [
        { id: 'ms1', startDate: '2026-07-01', endDate: '2026-09-14', label: 'Khởi công & Cọc đại trà', color: '#0ea5e9' },
        { id: 'ms2', startDate: '2026-09-15', endDate: '2026-11-14', label: 'Xong Móng & Sàn trệt', color: '#10b981' },
        { id: 'ms3', startDate: '2026-12-01', endDate: '2027-01-31', label: 'Lắp dựng KCT chính', color: '#8b5cf6' },
        { id: 'ms4', startDate: '2027-02-01', endDate: '2027-02-14', label: 'Nghỉ Tết Nguyên Đán', color: '#ef4444' },
        { id: 'ms5', startDate: '2027-04-01', endDate: '2027-06-30', label: 'Đóng điện & Thử tải MEPF', color: '#f59e0b' },
        { id: 'ms6', startDate: '2027-07-15', endDate: '2027-08-30', label: 'Bàn giao đưa vào vận hành', color: '#059669' }
      ];
      base.equipment.forEach(eq => {
        eq.qty = Math.max(1, Math.round(eq.qty * 1.2));
        if (eq.endDate === '2027-06-30') eq.endDate = '2027-08-30';
      });
      return base;
    }

    // =========================================================================
    // 3. STATE MANAGEMENT
    // =========================================================================

    // =========================================================================
    // BILINGUAL DICTIONARY (VI / BI / EN)
    // =========================================================================
    let currentLang = 'bi'; // default bilingual VI/EN

    const I18N = {
      vi: {
        clientPrefix: 'Chủ đầu tư: ',
        packagePrefix: 'Gói thầu: ',
        locationPrefix: 'Địa điểm: ',
        kpiHoursTitle: 'Tổng giờ công',
        kpiPeakWTitle: 'Công nhân đỉnh điểm',
        kpiAvgWTitle: 'Công nhân TB / ngày',
        kpiAvgWSub: 'Tính trên các kỳ thi công',
        kpiPeakSTitle: 'Kỹ sư & BCH đỉnh điểm',
        kpiEquipTitle: 'Thiết bị huy động',
        milestonesHeading: 'Các Mốc Tiến Độ Chính',
        btnCustomizeMs: 'Tùy chỉnh mốc & lịch dự án',
        tabOverview: 'Biểu đồ Nhân lực',
        tabMatrix: 'Chi tiết nhân lực',
        tabEquip: 'Biểu đồ Thiết bị (Gantt)',
        tabConfig: 'Cấu hình Dự án & Mốc',
        manpowerChartTitle: 'Biểu Đồ Huy Động Nhân Lực Theo Tiến Độ',
        manpowerChartSub: 'Hiển thị trực tiếp vùng Nghỉ lễ & đường Mốc tiến độ dự án',
        modeSummary: 'Tổng hợp',
        modeWorkers: 'Tổ đội Công nhân',
        modeStaff: 'Khối Kỹ sư',
        insPeakTitle: 'Giai đoạn Cao điểm Nhân lực',
        insRatioTitle: 'Tỷ lệ Giám sát / Công nhân',
        insRatioSub: 'Tách riêng Giám sát An toàn (HSSE) và Giám sát Thi công (XD + MEPF).',
        insEquipTitle: 'Cao điểm Máy móc Thiết bị',
        matrixTitle: 'Bảng Chi Tiết Huy Động Nhân Lực',
        equipHistTitle: 'Biểu Đồ Mật Độ Thiết Bị Trên Công Trường',
        equipHistSub: 'Tổng số máy móc hoạt động đồng thời theo từng kỳ bán nguyệt',
        equipGanttTitle: 'Tiến Độ Huy Động Thiết Bị (Gantt)',
        btnSaveJson: 'Lưu JSON',
        btnLoadJson: 'Mở JSON',
        btnExportCsv: 'Xuất CSV',
        btnPrint: 'In PDF Thầu',
        yAxisStaffWorker: 'Số lượng nhân sự (người)',
        yAxisEquip: 'Số lượng máy',
        dsWorkers: 'Công nhân',
        dsStaff: 'Ban chỉ huy & Kỹ sư',
        matrixColRole: 'Vị trí / Tổ đội',
        matrixRowStaff: 'A. TỔNG KỸ SƯ & BAN CHỈ HUY',
        matrixRowWorkers: 'B. TỔNG CÔNG NHÂN THI CÔNG',
        ganttColEquip: 'STT & Tên Thiết Bị',
        ganttColTimeQty: 'Thời gian • SL',
        ganttUnit: 'máy'
      },
      bi: {
        clientPrefix: 'Chủ đầu tư / Client: ',
        packagePrefix: 'Gói thầu / Package: ',
        locationPrefix: 'Địa điểm / Location: ',
        kpiHoursTitle: 'Tổng giờ công / Total Man-Hours',
        kpiPeakWTitle: 'CN đỉnh điểm / Peak Workers',
        kpiAvgWTitle: 'CN TB ngày / Avg. Workers',
        kpiAvgWSub: 'Kỳ thi công / Active periods',
        kpiPeakSTitle: 'Kỹ sư đỉnh điểm / Peak Staff',
        kpiEquipTitle: 'Thiết bị / Total Equipment',
        milestonesHeading: 'Các Mốc Tiến Độ Chính / Key Milestones',
        btnCustomizeMs: 'Tùy chỉnh / Customize',
        tabOverview: 'Nhân lực / Manpower',
        tabMatrix: 'Chi tiết nhân lực / Manpower Detail',
        tabEquip: 'Thiết bị / Equipment Gantt',
        tabConfig: 'Cấu hình / Setup',
        manpowerChartTitle: 'Biểu Đồ Huy Động Nhân Lực / Manpower Mobilization Chart',
        manpowerChartSub: 'Hiển thị vùng Nghỉ lễ & Mốc tiến độ / Holiday zone & Milestones overlay',
        modeSummary: 'Tổng hợp / Summary',
        modeWorkers: 'Tổ đội CN / Worker Teams',
        modeStaff: 'Khối Kỹ sư / Staff',
        insPeakTitle: 'Cao điểm Nhân lực / Peak Manpower',
        insRatioTitle: 'Tỷ lệ Giám sát / Supervision Ratios',
        insRatioSub: 'Tách riêng An toàn (HSSE) & Thi công (XD + MEPF) / Separate HSSE & Site Supervision.',
        insEquipTitle: 'Cao điểm Thiết bị / Peak Equipment',
        matrixTitle: 'Bảng Chi Tiết Huy Động Nhân Lực / Manpower Detail',
        equipHistTitle: 'Mật Độ Thiết Bị Công Trường / Site Equipment Density',
        equipHistSub: 'Tổng máy móc hoạt động đồng thời / Active units per bi-weekly period',
        equipGanttTitle: 'Tiến Độ Huy Động Thiết Bị / Equipment Mobilization Gantt',
        btnSaveJson: 'Lưu JSON',
        btnLoadJson: 'Mở JSON',
        btnExportCsv: 'Xuất CSV',
        btnPrint: 'In PDF / Print',
        yAxisStaffWorker: 'Nhân sự (người) / Personnel',
        yAxisEquip: 'Số lượng máy / Units',
        dsWorkers: 'Công nhân / Workers',
        dsStaff: 'Ban chỉ huy & Kỹ sư / Site Staff & Engineers',
        matrixColRole: 'Vị trí / Position & Trade',
        matrixRowStaff: 'A. TỔNG KỸ SƯ & BCH / TOTAL SITE STAFF & ENGINEERS',
        matrixRowWorkers: 'B. TỔNG CÔNG NHÂN / TOTAL WORKERS',
        ganttColEquip: 'STT & Tên Thiết Bị / Equipment Name',
        ganttColTimeQty: 'Thời gian • SL / Duration • Qty',
        ganttUnit: 'máy / units'
      },
      en: {
        clientPrefix: 'Client: ',
        packagePrefix: 'Package: ',
        locationPrefix: 'Location: ',
        kpiHoursTitle: 'Total Man-Hours',
        kpiPeakWTitle: 'Peak Workers',
        kpiAvgWTitle: 'Avg. Workers / Day',
        kpiAvgWSub: 'Across active periods',
        kpiPeakSTitle: 'Peak Staff & Engineers',
        kpiEquipTitle: 'Mobilized Equipment',
        milestonesHeading: 'Key Project Milestones',
        btnCustomizeMs: 'Customize Milestones & Schedule',
        tabOverview: 'Manpower Chart',
        tabMatrix: 'Manpower Detail',
        tabEquip: 'Equipment Gantt',
        tabConfig: 'Project & Milestones Setup',
        manpowerChartTitle: 'Manpower Mobilization Schedule Chart',
        manpowerChartSub: 'Includes Holiday blackout zone & Project milestone markers',
        modeSummary: 'Summary',
        modeWorkers: 'Worker Teams',
        modeStaff: 'Site Staff',
        insPeakTitle: 'Peak Manpower Period',
        insRatioTitle: 'Supervision Ratios (HSSE vs. Site)',
        insRatioSub: 'Separate Safety (HSSE) and Construction Supervision (Civil + MEPF) ratios.',
        insEquipTitle: 'Peak Equipment Density',
        matrixTitle: 'Detailed Manpower Mobilization',
        equipHistTitle: 'Site Equipment Density Histogram',
        equipHistSub: 'Total active machinery units per bi-weekly period',
        equipGanttTitle: 'Equipment Mobilization Schedule (Gantt)',
        btnSaveJson: 'Save JSON',
        btnLoadJson: 'Load JSON',
        btnExportCsv: 'Export CSV',
        btnPrint: 'Print Tender PDF',
        yAxisStaffWorker: 'Personnel (persons)',
        yAxisEquip: 'Equipment Units',
        dsWorkers: 'Workers',
        dsStaff: 'Site Management & Engineers',
        matrixColRole: 'Position / Trade',
        matrixRowStaff: 'A. TOTAL SITE MANAGEMENT & ENGINEERS',
        matrixRowWorkers: 'B. TOTAL CONSTRUCTION WORKERS',
        ganttColEquip: 'No. & Equipment Name',
        ganttColTimeQty: 'Duration • Qty',
        ganttUnit: 'units'
      },
      bz: {
        insPeakTitle: 'Cao điểm Nhân lực / 人员高峰期',
        insRatioTitle: 'Tỷ lệ Giám sát / 监理比例',
        insRatioSub: 'Tách riêng An toàn (HSSE) & Thi công (XD + MEPF) / 区分安全(HSSE)与施工监理比例',
        insEquipTitle: 'Cao điểm Thiết bị / 设备高峰期'
      },
      zh: {
        insPeakTitle: '人员高峰期',
        insRatioTitle: '监理比例 (安全 vs 施工)',
        insRatioSub: '区分安全 (HSSE) 与施工 (土建+机电) 监理比例',
        insEquipTitle: '设备高峰期'
      }
    };

    const CAT_LABELS_I18N = {
      earthwork: { vi: 'Đào đắp & Nền móng', bi: 'Đào đắp & Nền móng / Earthwork', en: 'Earthwork & Foundation' },
      infra:     { vi: 'Hạ tầng', bi: 'Hạ tầng / Infrastructure', en: 'Infrastructure' },
      lifting:   { vi: 'Nâng hạ & KCT', bi: 'Nâng hạ & KCT / Lifting & Steel', en: 'Lifting & Steel' },
      concrete:  { vi: 'Bê tông & Hoàn thiện', bi: 'Bê tông & HT / Concrete', en: 'Concrete & Finishing' },
      mepf:      { vi: 'MEPF', bi: 'MEPF / MEP Systems', en: 'MEP Systems' },
      survey:    { vi: 'Trắc đạc & Phụ trợ', bi: 'Trắc đạc & PT / Survey & Aux', en: 'Survey & Auxiliary' }
    };


    function getHolidayDisplayLabel() {
      const raw = (state.project.holidayLabel || '').trim();
      const lower = stripVi(raw);
      const isTet = !raw || lower === 'nghi tet' || lower === 'tet' || lower === 'nghi le';
      if (!isTet) {
        // Custom text entered by user: try auto-translating common words if bilingual
        if (currentLang === 'vi') return raw;
        const r = translateWords(raw);
        if (currentLang === 'en') return r.unresolved.length ? raw : cleanEn(r.en).toUpperCase();
        if (currentLang === 'zh') return r.unresolved.length ? raw : cleanZh(r.zh);
        if (currentLang === 'bz') {
          const zh = r.unresolved.length ? '' : cleanZh(r.zh);
          return zh && zh !== raw ? `${raw} / ${zh}` : raw;
        }
        const en = r.unresolved.length ? '' : cleanEn(r.en).toUpperCase();
        return en && en !== raw ? `${raw} / ${en}` : raw;
      }
      const isGeneralHoliday = lower === 'nghi le';
      const vi = isGeneralHoliday ? 'NGHỈ LỄ' : 'NGHỈ TẾT';
      const en = isGeneralHoliday ? 'PUBLIC HOLIDAY' : 'TET HOLIDAY';
      const zh = isGeneralHoliday ? '法定假日' : '春节假期';
      if (currentLang === 'vi') return vi;
      if (currentLang === 'en') return en;
      if (currentLang === 'zh') return zh;
      if (currentLang === 'bz') return `${vi} / ${zh}`;
      return `${vi} / ${en}`;
    }

    function getRainyDisplayLabel() {
      const raw = (state.project.rainyLabel || '').trim();
      const lower = stripVi(raw);
      if (!raw || lower === 'mua mua') {
        const vi = 'MÙA MƯA';
        const en = 'RAINY SEASON';
        const zh = '雨季';
        if (currentLang === 'vi') return vi;
        if (currentLang === 'en') return en;
        if (currentLang === 'zh') return zh;
        if (currentLang === 'bz') return `${vi} / ${zh}`;
        return `${vi} / ${en}`;
      }
      if (currentLang === 'vi') return raw;
      const r = translateWords(raw);
      if (currentLang === 'en') return r.unresolved.length ? raw : cleanEn(r.en).toUpperCase();
      if (currentLang === 'zh') return r.unresolved.length ? raw : cleanZh(r.zh);
      if (currentLang === 'bz') {
        const zh = r.unresolved.length ? '' : cleanZh(r.zh);
        return zh && zh !== raw ? `${raw} / ${zh}` : raw;
      }
      const en = r.unresolved.length ? '' : cleanEn(r.en).toUpperCase();
      return en && en !== raw ? `${raw} / ${en}` : raw;
    }

    function getRainyButtonLabel() {
      if (currentLang === 'vi') return 'Mùa mưa';
      if (currentLang === 'en') return 'Rainy Season';
      if (currentLang === 'zh') return '雨季';
      if (currentLang === 'bz') return 'Mùa mưa / 雨季';
      return 'Mùa mưa / Rainy Season';
    }

    function t(key) {
      const fb = (currentLang === 'zh' || currentLang === 'bz') ? I18N.vi : I18N.bi;
      return (I18N[currentLang] && I18N[currentLang][key]) || fb[key] || key;
    }

    function catLabel(catKey) {
      const c = getCategoryInfo(catKey);
      if (currentLang === 'vi' || currentLang === 'zh' || currentLang === 'bz') return c.labelVi;
      if (currentLang === 'en') return c.labelEn;
      return c.labelVi === c.labelEn ? c.labelVi : `${c.labelVi} / ${c.labelEn}`;
    }


    // ---- Milestone multilingual labels (VI / EN / ZH) ----
    const MS_DICT = {
      'Khởi công & Ép cọc': { en: 'Commencement & Pile Jacking', zh: '开工与压桩' },
      'Đào đất & Kết cấu móng': { en: 'Excavation & Foundation Works', zh: '土方开挖与基础结构' },
      'Lắp dựng KCT & MEPF': { en: 'Steel Erection & MEPF Works', zh: '钢结构安装与机电' },
      'Nghỉ Tết Nguyên Đán': { en: 'Lunar New Year Holiday', zh: '春节假期' },
      'Cao điểm MEPF & Hoàn thiện': { en: 'MEPF Peak & Finishing Works', zh: '机电高峰与装修' },
      'Nghiệm thu & Bàn giao': { en: 'Acceptance & Handover', zh: '验收与移交' },
      'Hoàn thành Móng & Nền': { en: 'Foundation & Ground Slab Completion', zh: '基础与地坪完成' },
      'Lắp dựng KCT & Lợp mái': { en: 'Steel Erection & Roofing', zh: '钢结构安装与屋面' },
      'Lắp đặt MEP & PCCC': { en: 'MEP & Fire Protection Installation', zh: '机电与消防安装' },
      'Khởi công & Cọc đại trà': { en: 'Commencement & Production Piling', zh: '开工与大面积桩基' },
      'Xong Móng & Sàn trệt': { en: 'Foundation & Ground Floor Slab Completed', zh: '基础与首层楼板完成' },
      'Lắp dựng KCT chính': { en: 'Main Steel Structure Erection', zh: '主钢结构安装' },
      'Đóng điện & Thử tải MEPF': { en: 'Energization & MEPF Load Testing', zh: '送电与机电负荷测试' },
      'Bàn giao đưa vào vận hành': { en: 'Handover & Commencement of Operation', zh: '移交投入运营' }
    };
    function msLabelEn(ms) { return (ms.labelEn || (MS_DICT[(ms.label || '').trim()] || {}).en || '').trim(); }
    function msLabelZh(ms) { return (ms.labelZh || (MS_DICT[(ms.label || '').trim()] || {}).zh || '').trim(); }
    function msLabel(ms) {
      const vi = ms.label || '';
      const en = msLabelEn(ms);
      const zh = msLabelZh(ms);
      const join = (a, b) => (b && b !== a) ? `${a} / ${b}` : a;
      if (currentLang === 'vi') return vi;
      if (currentLang === 'en') return en || vi;
      if (currentLang === 'zh') return zh || vi;
      if (currentLang === 'bz') return join(vi, zh);
      return join(vi, en); // 'bi'
    }

    // ---- Equipment multilingual names (VI / EN / ZH) ----
    const EQ_DICT = {
      'Máy đào (0.3-0.8m3)': ['Excavator (bucket 0.3–0.8 m³)', '挖掘机 (0.3-0.8m³)'],
      'Máy ủi': ['Bulldozer', '推土机'],
      'Máy lu rung': ['Vibratory Roller', '振动压路机'],
      'Ô tô tự đổ (≥10T)': ['Dump Truck (≥10 t)', '自卸车 (≥10吨)'],
      'Máy đầm bàn (≥1,0KW)': ['Plate Compactor (≥1.0 kW)', '平板夯 (≥1.0kW)'],
      'Máy đầm cóc': ['Tamping Rammer', '蛙式打夯机'],
      'Máy đào (0.3-0.8m3) (Hạ tầng)': ['Excavator (bucket 0.3–0.8 m³) (Infrastructure)', '挖掘机 (0.3-0.8m³)（基础设施）'],
      'Máy đầm cóc (Hạ tầng)': ['Tamping Rammer (Infrastructure)', '蛙式打夯机（基础设施）'],
      'Bơm nước': ['Dewatering Pump', '水泵'],
      'Cẩu thùng (≥10T)': ['Truck-mounted Crane / Lorry Loader (≥10 t)', '随车吊 (≥10吨)'],
      'Cẩu thùng (MEPF)': ['Truck-mounted Crane / Lorry Loader (MEPF)', '随车吊（机电）'],
      'Boomlift (MEPF)': ['Boom Lift / AWP (MEPF)', '曲臂升降平台（机电）'],
      'Cẩu Kato 25T (KCT)': ['Mobile Crane 25 t – Kato (Steel Structure)', '加藤汽车吊 25吨（钢结构）'],
      'Cẩu Kato 50T (KCT)': ['Mobile Crane 50 t – Kato (Steel Structure)', '加藤汽车吊 50吨（钢结构）'],
      'Cẩu Kato 80T (KCT)': ['Mobile Crane 80 t – Kato (Steel Structure)', '加藤汽车吊 80吨（钢结构）'],
      'Boomlift (KCT)': ['Boom Lift / AWP (Steel Structure)', '曲臂升降平台（钢结构）'],
      'Máy hàn (KCT)': ['Welding Machine (Steel Structure)', '焊机（钢结构）'],
      'Máy ép cọc': ['Hydraulic Static Pile Press', '压桩机'],
      'Xe bơm bê tông & máy bơm bê tông': ['Concrete Pump Truck & Stationary Pump', '混凝土泵车及地泵'],
      'Máy trộn vữa (≥80L)': ['Mortar Mixer (≥80 L)', '砂浆搅拌机 (≥80升)'],
      'Máy đầm dùi chạy xăng (≥1,5 KW)': ['Petrol Poker Vibrator (≥1.5 kW)', '汽油插入式振捣棒 (≥1.5kW)'],
      'Máy xoa bê tông lồng đơn': ['Single-rotor Power Trowel', '单盘抹光机'],
      'Máy uốn sắt (≥5 KW)': ['Rebar Bender (≥5 kW)', '钢筋弯曲机 (≥5kW)'],
      'Máy cắt sắt (≥5 KW)': ['Rebar Cutter (≥5 kW)', '钢筋切断机 (≥5kW)'],
      'Máy cắt khe': ['Joint Cutting Saw', '切缝机'],
      'Máy tạo nhám mặt đường': ['Surface Roughening Machine (Scarifier)', '路面凿毛机'],
      'Máy cắt': ['Portable Cut-off Machine', '切割机'],
      'Máy thủy bình': ['Auto Level', '水准仪'],
      'Máy toàn đạc': ['Total Station', '全站仪'],
      'Máy phát điện dự phòng (5-10KVA)': ['Standby Generator (5–10 kVA)', '备用发电机 (5-10kVA)'],
      'Máy ép cọc thủy lực': ['Hydraulic Static Pile Press', '液压压桩机'],
      'Máy đào 0.7m3': ['Excavator (bucket 0.7 m³)', '挖掘机 0.7m³'],
      'Ô tô tự đổ 15T': ['Dump Truck 15 t', '自卸车 15吨'],
      'Máy lu rung 10T': ['Vibratory Roller 10 t', '振动压路机 10吨'],
      'Cẩu Kato 50T (Lắp KCT)': ['Mobile Crane 50 t – Kato (Steel Erection)', '加藤汽车吊 50吨（钢结构安装）'],
      'Xe nâng người Boomlift 18m': ['Boom Lift 18 m (AWP)', '曲臂升降平台 18米'],
      'Xe bơm bê tông cần 42m': ['42m Boom Concrete Pump Truck', '42米臂架混凝土泵车'],
      'Máy xoa nền bê tông đôi': ['Double-rotor Power Trowel', '双盘抹光机'],
      'Xe nâng Scissor Lift (MEP)': ['Scissor Lift (MEP)', '剪叉式升降平台（机电）'],
      'Máy toàn đạc & Thủy bình': ['Total Station & Auto Level', '全站仪及水准仪']
    };

    // ---- Manpower Role & Trade multilingual names (VI / EN / ZH) ----
    const ROLE_DICT = {
      'Chỉ huy trưởng': ['Site Manager / Project Manager', '项目经理 / 现场总指挥'],
      'Chỉ huy phó (Xây dựng)': ['Deputy Site Manager (Civil)', '副总指挥（土建）'],
      'Chỉ huy phó (MEPF)': ['Deputy Site Manager (MEPF)', '副总指挥（机电）'],
      'Chỉ huy trưởng & Chỉ huy phó': ['Site Manager & Deputy Site Manager', '现场总指挥及副总指挥'],
      'Quản lý HSSE': ['HSSE Manager', 'HSSE经理'],
      'Kỹ sư An toàn HSSE': ['HSSE Safety Engineer', 'HSSE安全工程师'],
      'GS An toàn - Xây dựng': ['HSE Supervisor – Civil Works', '安全监督 – 土建'],
      'GS An toàn - Điện, BMS, khí nén': ['HSE Supervisor – Electrical, BMS & Compressed Air', '安全监督 – 电气、BMS及压缩空气'],
      'GS An toàn - HVAC, điện nhẹ': ['HSE Supervisor – HVAC & ELV', '安全监督 – 暖通空调及弱电'],
      'GS An toàn - CTN, PCCC, XLNT': ['HSE Supervisor – Plumbing, Fire Protection & WWTP', '安全监督 – 给排水、消防及污水处理'],
      'GS An toàn - Kho lạnh': ['HSE Supervisor – Cold Storage', '安全监督 – 冷库'],
      'Kỹ sư QA/QC': ['QA/QC Engineer', '质量保证/质量控制工程师'],
      'Kỹ sư QS': ['Quantity Surveyor (QS Engineer)', '造价/预算工程师 (QS)'],
      'Kỹ sư QA/QC & QS': ['QA/QC & QS Engineers', '质量及造价工程师'],
      'Kỹ sư xây dựng': ['Civil Site Engineer', '土建现场工程师'],
      'Kỹ sư hạ tầng kỹ thuật': ['Infrastructure Engineer', '基础设施工程师'],
      'Kỹ sư KCT': ['Steel Structure Engineer', '钢结构工程师'],
      'Giám sát Xây dựng & KCT': ['Civil & Steel Structure Supervisor', '土建及钢结构监督'],
      'Điều phối thi công MEPF': ['MEPF Construction Coordinator', '机电施工协调员'],
      'MEPF - Điện, BMS, khí nén, hơi CN': ['MEPF Engineer – Electrical, BMS, Air & Steam', '机电工程师 – 电气、BMS、压缩空气及蒸汽'],
      'MEPF - HVAC, điện nhẹ': ['MEPF Engineer – HVAC & ELV', '机电工程师 – 暖通空调及弱电'],
      'MEPF - CTN, PCCC, XLNT': ['MEPF Engineer – Plumbing, Fire Protection & WWTP', '机电工程师 – 给排水、消防及污水处理'],
      'MEPF - Kho lạnh': ['MEPF Engineer – Cold Storage', '机电工程师 – 冷库'],
      'Kỹ sư MEP & PCCC': ['MEP & Fire Protection Engineer', '机电及消防工程师'],
      'Trắc đạc (XD + KCT)': ['Site Surveyor (Civil & Steel)', '测量员（土建及钢结构）'],
      'Biện pháp & Shopdrawing': ['Method Statement & Shop Drawing Engineer', '施工方案及深化设计工程师'],
      'Thủ kho và điện máy': ['Storekeeper & M&E Technician', '仓管员及机电维修工'],
      'Trắc đạc, Shop & Kho': ['Surveyor, Shop Drawing & Storekeeper', '测量、深化设计及仓管'],
      'Kết cấu và hoàn thiện': ['Civil Structure & Finishing Team', '土建结构及装修班组'],
      'Kết cấu bê tông & Hoàn thiện': ['Concrete Structure & Finishing Team', '混凝土结构及装修班组'],
      'Kết cấu thép (KCT)': ['Steel Structure Erection Team', '钢结构安装班组'],
      'Kết cấu thép & Bao che': ['Steel Structure & Cladding Team', '钢结构及围护班组'],
      'Điện, BMS, khí nén, hơi CN': ['Electrical, BMS, Air & Steam Team', '电气、BMS、压缩空气及蒸汽班组'],
      'Hệ thống Điện & Chiếu sáng': ['Electrical & Lighting System Team', '电气及照明系统班组'],
      'HVAC, điện nhẹ': ['HVAC & ELV Team', '暖通空调及弱电班组'],
      'Cấp thoát nước, PCCC, XLNT': ['Plumbing, Fire Protection & WWTP Team', '给排水、消防及污水处理班组'],
      'PCCC & Cấp thoát nước': ['Fire Protection & Plumbing Team', '消防及给排水班组'],
      'Kho lạnh': ['Cold Storage Installation Team', '冷库安装班组'],
      'Công nhật': ['General Laborers (Daily Workers)', '普工 / 零工'],
      'Hạ tầng & Công nhật': ['Infrastructure & General Labor Team', '基础设施及普工班组']
    };

    const ROLE_GROUP_DICT = {
      'Ban chỉ huy': ['Site Management Team', '现场指挥部'],
      'HSSE & An toàn': ['HSSE & Safety', 'HSSE与安全'],
      'QA/QC/QS': ['QA/QC & QS', '质量与造价 (QA/QC/QS)'],
      'Giám sát xây dựng': ['Civil & Structural Supervision', '土建施工监督'],
      'MEPF': ['MEPF Engineering', '机电工程 (MEPF)'],
      'Trắc đạc & Kỹ thuật': ['Surveying & Technical Support', '测量与技术支持'],
      'Công nhân': ['Worker Teams', '施工班组']
    };

    function roleNameEn(item) { return (item.nameEn || (ROLE_DICT[(item.name || '').trim()] || [])[0] || '').trim(); }
    function roleNameZh(item) { return (item.nameZh || (ROLE_DICT[(item.name || '').trim()] || [])[1] || '').trim(); }
    function roleGroupEn(grp) { return (ROLE_GROUP_DICT[(grp || '').trim()] || [])[0] || ''; }
    function roleGroupZh(grp) { return (ROLE_GROUP_DICT[(grp || '').trim()] || [])[1] || ''; }

    function roleNameParts(item) {
      const vi = item.name || '';
      const en = roleNameEn(item);
      const zh = roleNameZh(item);
      if (currentLang === 'vi') return [vi, ''];
      if (currentLang === 'en') return [en || vi, ''];
      if (currentLang === 'zh') return [zh || vi, ''];
      if (currentLang === 'bz') return [vi, zh && zh !== vi ? zh : ''];
      return [vi, en && en !== vi ? en : '']; // 'bi'
    }
    function roleNamePlain(item) { return roleNameParts(item).filter(Boolean).join(' / '); }

    function roleGroupDisplay(grp) {
      const vi = grp || '';
      const en = roleGroupEn(vi);
      const zh = roleGroupZh(vi);
      if (currentLang === 'vi') return vi;
      if (currentLang === 'en') return en || vi;
      if (currentLang === 'zh') return zh || vi;
      if (currentLang === 'bz') return (zh && zh !== vi) ? `${vi} / ${zh}` : vi;
      return (en && en !== vi) ? `${vi} / ${en}` : vi; // 'bi'
    }

    function eqNameEn(eq) { return (eq.nameEn || (EQ_DICT[(eq.name || '').trim()] || [])[0] || '').trim(); }
    function eqNameZh(eq) { return (eq.nameZh || (EQ_DICT[(eq.name || '').trim()] || [])[1] || '').trim(); }
    // Returns [primary, secondary] lines according to current language mode
    function eqNameParts(eq) {
      const vi = eq.name || '';
      const en = eqNameEn(eq);
      const zh = eqNameZh(eq);
      if (currentLang === 'vi') return [vi, ''];
      if (currentLang === 'en') return [en || vi, ''];
      if (currentLang === 'zh') return [zh || vi, ''];
      if (currentLang === 'bz') return [vi, zh && zh !== vi ? zh : ''];
      return [vi, en && en !== vi ? en : ''];
    }
    function eqNamePlain(eq) { return eqNameParts(eq).filter(Boolean).join(' / '); }

    // =========================================================================
    // AUTO-TRANSLATION ENGINE (VI → EN / ZH) — từ điển thuật ngữ xây dựng + dự phòng online
    // =========================================================================
    // Đặt false nếu không muốn gửi tên chưa có trong từ điển lên dịch vụ dịch miễn phí (MyMemory).
    let ONLINE_TRANSLATE_FALLBACK = true;

    // [Tiếng Việt, English, 中文] — khớp cụm dài nhất trước, không phân biệt hoa/thường & dấu
    const GLOSSARY = [
      // Giai đoạn / công tác
      ['khởi công', 'Commencement', '开工'],
      ['ép cọc', 'Pile Jacking', '压桩'],
      ['cọc đại trà', 'Production Piling', '工程桩施工'],
      ['cọc khoan nhồi', 'Bored Piling', '钻孔灌注桩'],
      ['cọc thử', 'Test Piling', '试桩'],
      ['cọc', 'Piling', '桩基'],
      ['đào đất', 'Excavation', '土方开挖'],
      ['đào đắp', 'Cut & Fill', '土方挖填'],
      ['đắp đất', 'Earth Backfilling', '土方回填'],
      ['san lấp', 'Site Filling', '场地回填'],
      ['san nền', 'Site Grading', '场地平整'],
      ['kết cấu móng', 'Foundation Works', '基础工程'],
      ['móng', 'Foundation', '基础'],
      ['kết cấu thép', 'Steel Structure', '钢结构'],
      ['kct', 'Steel Structure', '钢结构'],
      ['kết cấu bê tông', 'Concrete Structure', '混凝土结构'],
      ['kết cấu', 'Structure', '结构'],
      ['phần thân', 'Superstructure', '主体结构'],
      ['phần ngầm', 'Substructure', '地下结构'],
      ['lắp dựng', '~Erection', '~安装'],
      ['chỉ huy trưởng', 'Site Manager', '现场总指挥'],
      ['chỉ huy phó', 'Deputy Site Manager', '副总指挥'],
      ['ban chỉ huy', 'Site Management', '现场指挥部'],
      ['quản lý', 'Manager', '经理'],
      ['giám sát', 'Supervisor', '监督'],
      ['kỹ sư', 'Engineer', '工程师'],
      ['điều phối', 'Coordinator', '协调员'],
      ['thủ kho', 'Storekeeper', '仓管员'],
      ['điện máy', 'M&E Technician', '机电维修工'],
      ['tổ đội', 'Team', '班组'],
      ['công nhân', 'Workers', '工人'],
      ['công nhật', 'General Laborers', '普工'],
      ['lắp đặt', '~Installation', '~安装'],
      ['thi công', '~Works', '~施工'],
      ['hoàn thiện', 'Finishing Works', '装饰装修'],
      ['hoàn thành', 'Completion', '完成'],
      ['nghiệm thu', 'Acceptance', '验收'],
      ['bàn giao', 'Handover', '移交'],
      ['đưa vào vận hành', 'Commencement of Operation', '投入运营'],
      ['vận hành thử', 'Trial Operation', '试运行'],
      ['chạy thử', 'Commissioning', '调试'],
      ['thử tải', 'Load Testing', '负荷测试'],
      ['đóng điện', 'Energization', '送电'],
      ['nghỉ tết nguyên đán', 'Lunar New Year Holiday', '春节假期'],
      ['nghỉ tết', 'Tet Holiday', '春节假期'],
      ['nghỉ lễ', 'Public Holiday', '法定假日'],
      ['cao điểm', 'Peak', '高峰'],
      ['lợp mái', 'Roofing', '屋面'],
      ['mái tôn', 'Metal Roofing', '彩钢屋面'],
      ['mái', 'Roof', '屋面'],
      ['khung thép', 'Steel Frame', '钢框架'],
      ['cần', 'Boom Length', '臂长'],
      ['bao che', 'Cladding', '围护'],
      ['sàn trệt', 'Ground Floor Slab', '首层楼板'],
      ['sàn', 'Slab', '楼板'],
      ['nền', 'Ground Slab', '地坪'],
      ['xây tường', 'Masonry Works', '砌筑工程'],
      ['trát', 'Plastering', '抹灰'],
      ['sơn', 'Painting', '涂装'],
      ['chống thấm', 'Waterproofing', '防水'],
      ['đổ bê tông', 'Concrete Pouring', '混凝土浇筑'],
      ['bê tông', 'Concrete', '混凝土'],
      ['cốt thép', 'Reinforcement', '钢筋'],
      ['cốp pha', 'Formwork', '模板'],
      ['hạ tầng kỹ thuật', 'Technical Infrastructure', '技术基础设施'],
      ['hạ tầng', 'Infrastructure', '基础设施'],
      ['điện nhẹ', 'ELV Systems', '弱电系统'],
      ['điện', 'Electrical', '电气'],
      ['hvac', 'HVAC', '暖通空调'],
      ['cấp thoát nước', 'Water Supply & Drainage', '给排水'],
      ['pccc', 'Fire Protection', '消防'],
      ['xlnt', 'Wastewater Treatment', '废水处理'],
      ['kho lạnh', 'Cold Storage', '冷库'],
      ['phòng sạch', 'Cleanroom', '洁净室'],
      ['thông gió', 'Ventilation', '通风'],
      ['mepf', 'MEPF', '机电'],
      ['mep', 'MEP', '机电'],
      ['bms', 'BMS', '楼宇自控'],
      ['khí nén', 'Compressed Air', '压缩空气'],
      ['hơi cn', 'Industrial Steam', '工业蒸汽'],
      ['trắc đạc', 'Surveying', '测量'],
      ['biện pháp', 'Method Statement', '施工方案'],
      ['shopdrawing', 'Shop Drawings', '施工详图'],
      ['an toàn', 'Safety', '安全'],
      ['giai đoạn', 'Phase', '阶段'],
      ['dự phòng', 'Standby', '备用'],
      ['chính', 'Main', '主'],
      ['và', 'and', '和'],
      // Thiết bị
      ['máy đào', 'Excavator', '挖掘机'],
      ['máy ủi', 'Bulldozer', '推土机'],
      ['máy lu rung', 'Vibratory Roller', '振动压路机'],
      ['máy lu', 'Roller', '压路机'],
      ['ô tô tự đổ', 'Dump Truck', '自卸车'],
      ['xe tải', 'Truck', '货车'],
      ['máy đầm bàn', 'Plate Compactor', '平板夯'],
      ['máy đầm cóc', 'Tamping Rammer', '蛙式打夯机'],
      ['máy đầm dùi', 'Poker Vibrator', '插入式振捣棒'],
      ['máy đầm', 'Compactor', '夯实机'],
      ['bơm nước', 'Dewatering Pump', '水泵'],
      ['cẩu thùng', 'Truck-mounted Crane / Lorry Loader', '随车吊'],
      ['cẩu kato', 'Kato Mobile Crane', '加藤汽车吊'],
      ['cẩu tháp', 'Tower Crane', '塔吊'],
      ['cẩu', 'Crane', '起重机'],
      ['xe nâng người', 'Aerial Work Platform', '高空作业平台'],
      ['xe nâng', 'Forklift', '叉车'],
      ['boomlift', 'Boom Lift / AWP', '曲臂升降平台'],
      ['scissor lift', 'Scissor Lift', '剪叉式升降平台'],
      ['máy hàn', 'Welding Machine', '焊机'],
      ['máy ép cọc', 'Hydraulic Static Pile Press', '压桩机'],
      ['xe bơm bê tông', 'Concrete Pump Truck', '混凝土泵车'],
      ['máy bơm bê tông', 'Concrete Pump', '混凝土泵'],
      ['xe trộn bê tông', 'Concrete Mixer Truck', '混凝土搅拌车'],
      ['máy trộn bê tông', 'Concrete Mixer', '混凝土搅拌机'],
      ['máy trộn vữa', 'Mortar Mixer', '砂浆搅拌机'],
      ['máy xoa bê tông', 'Power Trowel', '抹光机'],
      ['máy uốn sắt', 'Rebar Bender', '钢筋弯曲机'],
      ['máy cắt sắt', 'Rebar Cutter', '钢筋切断机'],
      ['máy cắt khe', 'Joint Cutting Saw', '切缝机'],
      ['máy cắt', 'Cutting Machine', '切割机'],
      ['máy khoan', 'Drilling Machine', '钻机'],
      ['máy mài', 'Angle Grinder', '角磨机'],
      ['máy thủy bình', 'Auto Level', '水准仪'],
      ['máy toàn đạc', 'Total Station', '全站仪'],
      ['máy phát điện', 'Generator', '发电机'],
      ['máy nén khí', 'Air Compressor', '空压机'],
      ['máy bơm', 'Pump', '泵'],
      ['xe téc nước', 'Water Tanker', '洒水车'],
      ['giàn giáo', 'Scaffolding', '脚手架'],
      ['cầm tay', '(Hand-held)', '（手持式）'],
      ['chạy xăng', '(Petrol)', '（汽油）'],
      ['chạy dầu', '(Diesel)', '（柴油）']
    ];

    function stripVi(s) {
      return String(s || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    const GLOSS_INDEX = (() => {
      const map = new Map();
      let max = 1;
      GLOSSARY.forEach(([vi, en, zh]) => {
        const k = stripVi(vi).replace(/\s+/g, ' ').trim();
        map.set(k, { en, zh });
        max = Math.max(max, k.split(' ').length);
      });
      return { map, max };
    })();

    const TR_DELIM_RE = /(\s*&\s*|\s*\+\s*|\s*[()]\s*|\s*\/\s*|\s*,\s+|\s+[-–]\s+)/;
    const TR_EN_DELIM = { '&': ' & ', '+': ' + ', '(': ' (', ')': ')', '/': ' / ', ',': ', ', '-': ' – ', '–': ' – ' };
    const TR_ZH_DELIM = { '&': '与', '+': '+', '(': '（', ')': '）', '/': '/', ',': '，', '-': '–', '–': '–' };

    function joinZhTokens(arr) {
      let out = '';
      arr.forEach(tok => {
        if (out && /[A-Za-z0-9]$/.test(out) && /^[A-Za-z0-9]/.test(tok)) out += ' ';
        out += tok;
      });
      return out;
    }

    function translateWords(seg) {
      const words = seg.trim().split(/\s+/).filter(Boolean);
      const en = [], zh = [], unresolved = [];
      const postEn = [], postZh = [];   // động từ công tác (lắp dựng, thi công...) đặt SAU danh từ khi dịch
      let i = 0;
      while (i < words.length) {
        let hit = null, n = 0;
        for (let len = Math.min(GLOSS_INDEX.max, words.length - i); len >= 1; len--) {
          const g = GLOSS_INDEX.map.get(stripVi(words.slice(i, i + len).join(' ')));
          if (g) { hit = g; n = len; break; }
        }
        if (hit) {
          if (hit.en.charAt(0) === '~') { postEn.push(hit.en.slice(1)); postZh.push(hit.zh.replace(/^~/, '')); }
          else { en.push(hit.en); zh.push(hit.zh); }
          i += n;
        }
        else {
          const w = words[i];
          if (/[^\u0000-\u007F≥≤°²³–×±]/.test(w)) unresolved.push(w);
          en.push(w); zh.push(w); i++;
        }
      }
      if (!en.length && postEn.length === 1 && postEn[0] === 'Works') { en.push('Construction'); postEn.length = 0; postZh.length = 0; zh.push('施工'); }
      return { en: en.concat(postEn).join(' '), zh: joinZhTokens(zh.concat(postZh)), unresolved };
    }

    function normSpecs(str, lang) {
      let s = str.replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)-(?=\d)/g, '$1–');
      s = s.replace(/(\d)\s*m3(?![A-Za-z])/gi, '$1 m³')
           .replace(/(\d)\s*kva(?![A-Za-z])/gi, '$1 kVA')
           .replace(/(\d)\s*kw(?![A-Za-z])/gi, '$1 kW');
      if (lang === 'zh') {
        s = s.replace(/(\d)\s*(?:t|T|tấn)(?![A-Za-z])/g, '$1吨')
             .replace(/(\d)\s*[lL](?![A-Za-z])/g, '$1升')
             .replace(/(\d)\s*m(?![A-Za-z²³])/g, '$1米');
      } else {
        s = s.replace(/(\d)\s*(?:t|T|tấn)(?![A-Za-z])/g, '$1 t')
             .replace(/(\d)\s*[lL](?![A-Za-z])/g, '$1 L')
             .replace(/(\d)\s*m(?![A-Za-z²³])/g, '$1 m');
      }
      return s;
    }
    function cleanEn(s) {
      return normSpecs(s.replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s+,/g, ',').trim(), 'en');
    }
    function cleanZh(s) {
      const t = s.replace(/\s+/g, ' ').replace(/ ?([\u4e00-\u9fff（），]) ?/g, '$1').trim();
      return normSpecs(t, 'zh');
    }
    function toTitleCase(s) {
      const small = new Set(['and', 'of', 'for', 'the', 'to', 'in', 'on', 'at', 'with', 'a', 'an']);
      return s.split(/\s+/).map((w, i) => (i > 0 && small.has(w.toLowerCase())) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }

    async function translateOnline(text, target) {
      try {
        const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=vi|' + target;
        const res = await fetch(url);
        if (!res.ok) return '';
        const j = await res.json();
        const out = (j.responseData && j.responseData.translatedText) || '';
        if (j.responseStatus !== 200 || /MYMEMORY WARNING|INVALID|QUERY LENGTH/i.test(out)) return '';
        return out.trim();
      } catch (e) { return ''; }
    }

    // Trả về { en, zh }. Trường nào không dịch được sẽ là '' (để người dùng tự nhập).
    async function autoTranslateCore(viText) {
      const vi = String(viText || '').trim();
      if (!vi) return { en: '', zh: '' };
      const ms = MS_DICT[vi];
      if (ms) return { en: ms.en, zh: ms.zh };
      const eq = EQ_DICT[vi];
      if (eq) return { en: eq[0], zh: eq[1] };

      const parts = vi.split(TR_DELIM_RE);
      let enStr = '', zhStr = '', enOk = true, zhOk = true;
      for (let k = 0; k < parts.length; k++) {
        const part = parts[k];
        if (k % 2 === 1) {
          const d = part.trim();
          enStr += (TR_EN_DELIM[d] !== undefined ? TR_EN_DELIM[d] : '');
          zhStr += (TR_ZH_DELIM[d] !== undefined ? TR_ZH_DELIM[d] : '');
          continue;
        }
        if (!part.trim()) continue;
        const r = translateWords(part);
        let en = r.en, zh = r.zh;
        if (r.unresolved.length) {
          if (ONLINE_TRANSLATE_FALLBACK) {
            const [oe, oz] = await Promise.all([translateOnline(part.trim(), 'en'), translateOnline(part.trim(), 'zh-CN')]);
            if (oe) en = toTitleCase(oe); else enOk = false;
            if (oz) zh = oz; else zhOk = false;
          } else { enOk = false; zhOk = false; }
        }
        enStr += en; zhStr += zh;
      }
      return { en: enOk ? cleanEn(enStr) : '', zh: zhOk ? cleanZh(zhStr) : '' };
    }

    function applyStaticI18n() {
      document.querySelectorAll('#module-mob-shell [data-i18n]').forEach(el => {
        el.textContent = t(el.dataset.i18n);
      });
      document.querySelectorAll('#module-mob-shell [data-i18n-prefix]').forEach(el => {
        el.textContent = t(el.dataset.i18nPrefix);
      });
      document.querySelectorAll('.lang-btn').forEach(btn => {
        const active = btn.dataset.lang === currentLang;
        btn.className = active
          ? 'lang-btn px-2 py-1.5 text-[11px] font-bold rounded-md bg-amber-400 text-slate-950 shadow-sm transition'
          : 'lang-btn px-2 py-1.5 text-[11px] font-bold rounded-md text-sky-100 hover:text-white transition';
      });
      const globalLangSel = document.getElementById('axGlobalLangSelect');
      if (globalLangSel && globalLangSel.value !== currentLang) globalLangSel.value = currentLang;
    }


    // =========================================================================
    // CLOUD & ADMIN AUTH CONFIG (Điền URL & Key Supabase của bạn tại đây khi deploy)
    // =========================================================================
    const CLOUD_CONFIG = {
      supabaseUrl: 'https://qqnnbinmuptmwrhijcwl.supabase.co',
      supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxbm5iaW5tdXB0bXdyaGlqY3dsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcwMjk1MjMsImV4cCI6MjExMjYwNTUyM30.ESSrs17xqcIjW_oZTx0wbvLruYdyvKL7dobED3_6Eu8',
      projectSlug: 'th-hung-yen'
    };

    let isAdmin = false;
    let adminAccessToken = '';
    let adminRefreshToken = '';
    let adminTokenExpiresAt = 0;
    let _isSavingToCloud = false;

    async function ensureValidAdminToken(forceRefresh = false) {
      const cfg = getActiveCloudConfig();
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return false;
      if (!adminAccessToken) return false;
      const nearExpiry = adminTokenExpiresAt > 0 && Date.now() >= adminTokenExpiresAt;
      if (!forceRefresh && !nearExpiry) return true;
      if (!adminRefreshToken) return !forceRefresh;
      try {
        const ctrl = new AbortController();
        const tm = setTimeout(() => ctrl.abort(), 12000);
        const res = await fetch(`${cfg.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: adminRefreshToken }),
          signal: ctrl.signal
        });
        clearTimeout(tm);
        if (res.ok) {
          const data = await res.json();
          if (data && data.access_token) {
            adminAccessToken = data.access_token;
            if (data.refresh_token) adminRefreshToken = data.refresh_token;
            adminTokenExpiresAt = Date.now() + Math.max(60, (Number(data.expires_in) || 3600) - 90) * 1000;
            return true;
          }
        }
      } catch (e) {
        console.warn('[Cloud Auth] Refresh token failed:', e);
      }
      return false;
    }

    function fetchWithTimeout(url, opts = {}, timeoutMs = 45000) {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), timeoutMs);
      return fetch(url, { ...opts, signal: ctrl.signal }).finally(() => clearTimeout(tm));
    }

    // =========================================================================
    // NHIỀU DỰ ÁN: mỗi dự án một slug, link dạng ?p=ma-du-an
    // =========================================================================
    function slugify(str) {
      return stripVi(str).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    }
    function slugifyText(str) { return slugify(str) || ('du-an-' + Date.now()); }
    // Đọc ?p=..., đồng thời vẫn nhận link cũ ?project=... / ?slug=...
    const URL_SLUG = (() => {
      try {
        const q = new URLSearchParams(location.search);
        return slugify(q.get('p') || q.get('project') || q.get('slug') || '');
      } catch (e) { return ''; }
    })();
    let currentSlug = URL_SLUG || slugify(CLOUD_CONFIG.projectSlug || '') || 'th-hung-yen';
    let explicitSlug = !!URL_SLUG;     // true khi link có slug hoặc đã chuyển/tạo dự án trong phiên
    let loadedSlug = '';               // slug mà dữ liệu đang mở được tải về từ Web ('' = file JSON / mẫu / dự án mới)
    let projectStatus = 'ok';          // 'ok' | 'notfound' | 'error'
    let cloudProjects = [];
    let cloudListStatus = 'idle';      // 'idle' | 'loading' | 'ok' | 'error'
    let openProjectSeq = 0;            // chỉ nhận kết quả của lần chọn dự án sau cùng

    // Từ điển người dùng: tên Anh/Trung do bạn tự nhập được nhớ cho mọi dự án
    let USER_GLOSSARY = {};
    try { USER_GLOSSARY = JSON.parse(localStorage.getItem('tender_user_glossary') || '{}') || {}; } catch (e) { USER_GLOSSARY = {}; }
    function persistGlossary() { try { localStorage.setItem('tender_user_glossary', JSON.stringify(USER_GLOSSARY)); } catch (e) {} }
    function learnTranslation(vi, en, zh) {
      vi = (vi || '').trim();
      if (!vi || (!en && !zh)) return;
      USER_GLOSSARY[vi] = { en: en || '', zh: zh || '' };
      persistGlossary();
    }
    function lookupUserGlossary(vi) {
      const norm = x => stripVi(x).replace(/\s+/g, ' ').trim();
      const k = norm(vi);
      for (const key of Object.keys(USER_GLOSSARY)) { if (norm(key) === k) return USER_GLOSSARY[key]; }
      return null;
    }
    async function autoTranslate(viText) {
      const ug = lookupUserGlossary(viText);
      if (ug && ug.en && ug.zh) return { en: ug.en, zh: ug.zh };
      const core = await autoTranslateCore(viText);
      return { en: (ug && ug.en) || core.en, zh: (ug && ug.zh) || core.zh };
    }

    function getActiveCloudConfig() {
      try {
        const saved = JSON.parse(localStorage.getItem('tender_cloud_cfg') || '{}');
        return {
          supabaseUrl: (CLOUD_CONFIG.supabaseUrl || saved.supabaseUrl || '').replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, ''),
          supabaseAnonKey: CLOUD_CONFIG.supabaseAnonKey || saved.supabaseAnonKey || '',
          projectSlug: currentSlug
        };
      } catch (e) {
        return { ...CLOUD_CONFIG, projectSlug: currentSlug };
      }
    }

    function applyAdminUI() {
      if (typeof isAdminAuthenticated !== 'undefined') {
        isAdminAuthenticated = !!isAdmin;
        try { sessionStorage.setItem('site_org_admin_unlocked', isAdmin ? '1' : '0'); } catch (e) {}
      }
      document.body.classList.toggle('viewer-mode', !isAdmin);
      document.querySelectorAll('.admin-only').forEach(el => {
        el.classList.toggle('hidden', !isAdmin);
      });
      if (typeof syncAstryxTopBar === 'function') syncAstryxTopBar();
      if (typeof applyAdminModeUI === 'function') applyAdminModeUI();
      if (typeof syncDossierFramesMeta === 'function') syncDossierFramesMeta();
      // Header logo clickability
      const cLogoLbl = document.querySelector('label[for="inputContractorLogo"]');
      const clLogoLbl = document.getElementById('hdrClientLogoWrap');
      if (cLogoLbl) cLogoLbl.classList.toggle('pointer-events-none', !isAdmin);
      if (clLogoLbl) {
        clLogoLbl.classList.toggle('pointer-events-none', !isAdmin);
        if (!isAdmin && !state.project.clientLogo) clLogoLbl.classList.add('hidden');
        else if (isAdmin || state.project.clientLogo) clLogoLbl.classList.remove('hidden');
      }

      const btnPublish = document.getElementById('btnPublishCloud');
      const btnAuth = document.getElementById('btnAdminAuth');
      const authIcon = document.getElementById('adminAuthIcon');
      const authText = document.getElementById('adminAuthText');

      if (isAdmin) {
        btnPublish.classList.remove('hidden');
        btnPublish.classList.add('inline-flex');
        authText.textContent = 'Thoát Admin';
        authIcon.setAttribute('data-lucide', 'unlock');
        btnAuth.classList.add('bg-emerald-500/20', 'border-emerald-400/50');
      } else {
        btnPublish.classList.add('hidden');
        btnPublish.classList.remove('inline-flex');
        authText.textContent = 'Admin';
        authIcon.setAttribute('data-lucide', 'lock');
        btnAuth.classList.remove('bg-emerald-500/20', 'border-emerald-400/50');
        if (currentTab === 'config') switchTab('overview');
      if (typeof activeScheduleSubTab !== 'undefined' && activeScheduleSubTab === 'config' && typeof switchScheduleSubTab === 'function') switchScheduleSubTab('timeline');
      }

      const cfg = getActiveCloudConfig();
      const badge = document.getElementById('cloudStatusBadge');
      if (badge) {
        if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
          badge.textContent = 'Đã kết nối Supabase Cloud';
          badge.className = 'text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700';
        } else {
          badge.textContent = 'Chưa cấu hình Supabase (Đang chạy cục bộ)';
          badge.className = 'text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600';
        }
      }
    }

    function cloudAuthHeaders(cfg, token) {
      return { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + (token || cfg.supabaseAnonKey) };
    }
    function projectLink(slug) {
      return location.href.split('#')[0].split('?')[0] + '?p=' + encodeURIComponent(slug);
    }
    function setUrlSlug(slug) {
      try {
        const u = new URL(location.href);
        u.searchParams.delete('project'); u.searchParams.delete('slug');
        u.searchParams.set('p', slug);
        history.replaceState(null, '', u.toString());
      } catch (e) {}
    }
    function copyShareUrl(slug) {
      const link = projectLink(slug);
      const fallbackCopy = () => {
        try {
          const ta = document.createElement('textarea');
          ta.value = link;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          const ok = document.execCommand('copy');
          document.body.removeChild(ta);
          if (ok) { showToast('Đã sao chép link dự án: ' + link); return; }
        } catch (e) {}
        axPrompt('Sao chép đường dẫn dự án bên dưới:', link, 'Sao chép liên kết');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(() => showToast('Đã sao chép link dự án: ' + link), fallbackCopy);
      } else { fallbackCopy(); }
    }

    function renderProjectSwitchers() {
      // --- Thông báo tải / không tìm thấy dự án ---
      const showBanner = explicitSlug && projectStatus !== 'ok';
      const banner = document.getElementById('projectNotFound');
      if (banner) {
        banner.classList.toggle('hidden', !showBanner);
        if (showBanner) {
          const sl = escapeHtml(currentSlug);
          if (projectStatus === 'error') {
            banner.className = 'no-print rounded-xl border p-5 text-sm leading-relaxed bg-red-50 border-red-200 text-red-800';
            banner.innerHTML = `<b>Không tải được dữ liệu dự án "${sl}".</b> Vui lòng kiểm tra kết nối mạng rồi tải lại trang.`;
          } else if (isAdmin) {
            banner.className = 'no-print rounded-xl border p-5 text-sm leading-relaxed bg-amber-50 border-amber-200 text-amber-900';
            banner.innerHTML = `Dự án <b>"${sl}"</b> chưa có trên Web. Đang hiển thị dữ liệu trong bộ nhớ — bấm <b>Lưu lên Web</b> để xuất bản.`;
          } else {
            banner.className = 'no-print rounded-xl border p-5 text-sm leading-relaxed bg-amber-50 border-amber-200 text-amber-900';
            banner.innerHTML = `<b>Không tìm thấy dự án "${sl}".</b> Vui lòng kiểm tra lại đường link hoặc liên hệ người phụ trách. / Project not found.`;
          }
        }
      }
      const main = document.getElementById('appMain');
      if (main) main.classList.toggle('project-missing-viewer', showBanner && !isAdmin);

      // --- Ô chọn dự án trên header (chỉ Admin) ---
      const wrap = document.getElementById('publicProjectSelectWrap');
      const sel = document.getElementById('publicProjectSelect');
      if (wrap && sel) {
        wrap.classList.toggle('hidden', !isAdmin);
        wrap.classList.toggle('inline-flex', !!isAdmin);
        if (isAdmin) {
          const opts = cloudProjects.map(p => ({ slug: p.slug, label: (p.name || p.slug) + (p.client ? ' (' + p.client + ')' : '') }));
          if (!opts.some(o => o.slug === currentSlug)) opts.unshift({ slug: currentSlug, label: '[Chưa lưu] ' + (state.project.name || currentSlug) });
          sel.innerHTML = opts.map(o => `<option value="${escapeHtml(o.slug)}" class="text-slate-900">${escapeHtml(o.label)}</option>`).join('');
          sel.value = currentSlug;
        }
      }

      // --- Thẻ quản lý dự án ---
      const line = document.getElementById('mgrCurrentLine');
      if (line) {
        line.innerHTML = `Đang mở: <code class="font-mono font-bold text-sky-700">${escapeHtml(currentSlug)}</code>` +
          (loadedSlug === currentSlug ? '' : ' <span class="font-semibold text-amber-600">(chưa lưu lên Web)</span>') +
          ` • Link xem: <code class="font-mono text-slate-700 break-all">${escapeHtml(projectLink(currentSlug))}</code>`;
      }
      const slugInp = document.getElementById('cfgProjectSlug');
      if (slugInp && document.activeElement !== slugInp) slugInp.value = currentSlug;
      const countEl = document.getElementById('cloudProjectCount');
      const listEl = document.getElementById('cloudProjectsList');
      if (countEl) countEl.textContent = String(cloudProjects.length);
      if (listEl) {
        if (!cloudProjects.length) {
          listEl.innerHTML = '<div class="text-slate-400 italic py-2 col-span-2">Chưa có dự án nào trên Supabase (hoặc chưa tải danh sách). Hãy đăng nhập Admin rồi nhấn "Lưu lên Web" để xuất bản dự án đầu tiên.</div>';
        } else {
          listEl.innerHTML = cloudProjects.map(p => {
            const isCurrent = p.slug === currentSlug;
            const pName = p.name || p.slug;
            const pClient = p.client || '—';
            const updatedStr = p.updated_at ? new Date(p.updated_at).toLocaleDateString('vi-VN') : '';
            return `
              <div class="flex items-center justify-between gap-2 p-2.5 rounded-lg border ${isCurrent ? 'bg-sky-50 border-sky-400' : 'bg-white border-slate-200'}">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    ${isCurrent ? '<span class="px-1.5 py-0.5 text-[9px] font-bold rounded bg-sky-600 text-white shrink-0">ĐANG MỞ</span>' : ''}
                    <span class="font-bold text-slate-800 truncate" title="${escapeHtml(pName)}">${escapeHtml(pName)}</span>
                  </div>
                  <div class="text-[11px] text-slate-500 truncate mt-0.5">
                    CĐT: <strong>${escapeHtml(pClient)}</strong> • Slug: <code class="text-slate-700">${escapeHtml(p.slug)}</code> ${updatedStr ? `• ${updatedStr}` : ''}
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  ${!isCurrent ? `<button type="button" data-openproj="${escapeHtml(p.slug)}" class="px-2 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-sky-100 text-slate-700 hover:text-sky-700 rounded transition">Mở</button>` : ''}
                  <button type="button" data-linkproj="${escapeHtml(p.slug)}" class="p-1.5 text-slate-500 hover:text-sky-600 rounded" title="Sao chép link dự án này">
                    <i data-lucide="link" class="w-3.5 h-3.5"></i>
                  </button>
                  <button type="button" data-delproj="${escapeHtml(p.slug)}" class="p-1.5 text-slate-400 hover:text-rose-600 rounded" title="Xóa dự án khỏi Cloud">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>
            `;
          }).join('');
        }
      }
      if (window.lucide) window.lucide.createIcons();
    }

    // Cache IndexedDB theo updated_at để giảm 95-99% Supabase PostgREST Egress
    const CBC_CLOUD_CACHE_DB = 'CBC_CloudRowCache_v1';
    const CBC_CLOUD_CACHE_STORE = 'rows';
    function openCbcCloudCacheDb() {
      return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') return reject(new Error('No IDB'));
        const req = indexedDB.open(CBC_CLOUD_CACHE_DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(CBC_CLOUD_CACHE_STORE)) {
            db.createObjectStore(CBC_CLOUD_CACHE_STORE, { keyPath: 'slug' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    async function getCachedCloudRow(slug) {
      try {
        const db = await openCbcCloudCacheDb();
        return await new Promise((resolve) => {
          const tx = db.transaction(CBC_CLOUD_CACHE_STORE, 'readonly');
          const req = tx.objectStore(CBC_CLOUD_CACHE_STORE).get(slug);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        });
      } catch (e) { return null; }
    }
    async function putCachedCloudRow(slug, updated_at, data) {
      try {
        if (!slug || !data) return;
        const db = await openCbcCloudCacheDb();
        await new Promise((resolve) => {
          const tx = db.transaction(CBC_CLOUD_CACHE_STORE, 'readwrite');
          tx.objectStore(CBC_CLOUD_CACHE_STORE).put({ slug, updated_at: updated_at || '', data, cachedAt: Date.now() });
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
      } catch (e) {}
    }

    // Kiểm tra có đang chạy trên Vercel (hoặc HTTP server hỗ trợ /api/project) hay không
    window._vercelCdnProxyDisabled = false;

    function isSameCloudTimestamp(tsA, tsB) {
      if (!tsA || !tsB) return false;
      if (tsA === tsB) return true;
      const a = Date.parse(tsA);
      const b = Date.parse(tsB);
      return !isNaN(a) && !isNaN(b) && Math.abs(a - b) < 1000;
    }

    function canUseVercelCdnProxy(cfg) {
      try {
        if (window._vercelCdnProxyDisabled) return false;
        if (!location || !/^https?:$/i.test(location.protocol)) return false;
        if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return false;
        // Chỉ dùng proxy cho dự án Supabase mặc định đã cấu hình sẵn
        const defUrl = (CLOUD_CONFIG && CLOUD_CONFIG.supabaseUrl || '').replace(/\/+$/, '');
        return !!(cfg && cfg.supabaseUrl && defUrl && cfg.supabaseUrl.replace(/\/+$/, '') === defUrl);
      } catch (e) { return false; }
    }

    // =========================================================================
    // CÁCH 1: ĐỌC & ĐÓNG GÓI BẢN TĨNH TRÊN VERCEL (projects/<slug>/ — 0 BYTE SUPABASE EGRESS)
    // =========================================================================
    window._staticManifestCache = {};

    function parseSplitSlugInfo(slug) {
      const s = String(slug || '').trim();
      const map = [
        { prefix: '_org_',   part: 'org'   },
        { prefix: '_ctt_',   part: 'ctt'   },
        { prefix: '_temp_',  part: 'temp'  },
        { prefix: '_sched_', part: 'sched' },
        { prefix: '_qaqc_',  part: 'qaqc'  },
        { prefix: '_narr_',  part: 'narr'  },
        { prefix: '_me_',    part: 'me'    }
      ];
      for (const m of map) {
        if (s.startsWith(m.prefix)) {
          return { baseSlug: s.slice(m.prefix.length), part: m.part };
        }
      }
      if (s.startsWith('_')) return null; // chunk or glossary
      return { baseSlug: s, part: 'main' };
    }

    async function getVercelStaticManifest(baseSlug) {
      const safe = String(baseSlug || '').replace(/[^a-zA-Z0-9._-]/g, '');
      if (!safe) return null;
      if (Object.prototype.hasOwnProperty.call(window._staticManifestCache, safe)) {
        return window._staticManifestCache[safe];
      }
      try {
        const resp = await fetch(`/projects/${safe}/manifest.json`, { cache: 'no-cache' });
        const ct = (resp.headers.get('content-type') || '').toLowerCase();
        if (!resp.ok || ct.includes('text/html')) {
          window._staticManifestCache[safe] = null;
          return null;
        }
        const manifest = await resp.json();
        window._staticManifestCache[safe] = (manifest && manifest.slug) ? manifest : null;
        return window._staticManifestCache[safe];
      } catch (e) {
        window._staticManifestCache[safe] = null;
        return null;
      }
    }

    async function tryFetchVercelStaticRow(slug, remoteTs = '') {
      const info = parseSplitSlugInfo(slug);
      if (!info) return null;
      const manifest = await getVercelStaticManifest(info.baseSlug);
      if (!manifest || !manifest.files || !manifest.files[info.part]) return null;
      // If Supabase has a strictly newer timestamp than the static Vercel snapshot, prefer fresh Supabase/CDN proxy
      if (remoteTs && manifest.updated_at) {
        const rMs = Date.parse(remoteTs);
        const sMs = Date.parse(manifest.updated_at);
        if (!isNaN(rMs) && !isNaN(sMs) && rMs > sMs + 5000) {
          return null;
        }
      }
      try {
        const partUrl = manifest.files[info.part];
        const vq = manifest.updated_at ? `?v=${encodeURIComponent(manifest.updated_at)}` : '';
        const resp = await fetch(partUrl + vq, { cache: 'default' });
        if (!resp.ok) return null;
        const data = await resp.json();
        return { data, updated_at: manifest.updated_at || remoteTs || '' };
      } catch (e) {
        return null;
      }
    }

    async function ensureJsZipLoaded() {
      if (window.JSZip) return window.JSZip;
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('Không tải được thư viện JSZip'));
        document.head.appendChild(s);
      });
      return window.JSZip;
    }

    function guessExtFromDataUrl(dataUrl, fallbackName = '') {
      const m = String(dataUrl || '').match(/^data:([^;,]+)/i);
      const mime = (m ? m[1] : '').toLowerCase();
      if (mime.includes('webp')) return 'webp';
      if (mime.includes('png')) return 'png';
      if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
      if (mime.includes('pdf')) return 'pdf';
      if (mime.includes('wordprocessingml')) return 'docx';
      if (mime.includes('spreadsheetml')) return 'xlsx';
      if (mime.includes('text/plain')) return 'txt';
      const extM = String(fallbackName || '').match(/\.([a-z0-9]{2,5})$/i);
      return extM ? extM[1].toLowerCase() : 'bin';
    }

    function dataUrlToUint8Safe(dataUrl) {
      const b64 = String(dataUrl || '').split(',')[1] || '';
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }

    async function exportProjectStaticBundleForVercel() {
      if (typeof isAdmin === 'undefined' || !isAdmin) {
        showToast('Chỉ Admin mới có quyền đóng gói bản tĩnh cho Vercel', true);
        return;
      }
      const slug = (typeof currentSlug !== 'undefined' && currentSlug) ? currentSlug : 'project';
      const safeSlug = slug.replace(/[^a-zA-Z0-9._-]/g, '') || 'project';
      showToast(`Đang đóng gói bản tĩnh Vercel cho "${safeSlug}"...`);

      try {
        const JSZipLib = await ensureJsZipLoaded();
        const zip = new JSZipLib();
        const baseDir = `projects/${safeSlug}`;
        const mediaDir = `${baseDir}/media`;
        const nowIso = new Date().toISOString();
        const manifestFiles = {};

        // 1) Ensure any lazy-loaded split parts are fetched into memory before packaging
        if (typeof loadOrgFileFromCloud === 'function' && appState?.orgFile?.type === 'cloud-ref') {
          await loadOrgFileFromCloud(slug);
        }
        if (typeof SPLIT_MODULE_FILE_SPECS !== 'undefined' && typeof loadModuleFilesFromCloud === 'function') {
          for (const spec of SPLIT_MODULE_FILE_SPECS) {
            if (state?._splitFiles?.[spec.key] && !window._splitFilesLoaded[spec.prefix + slug]) {
              await loadModuleFilesFromCloud(spec.key, slug);
            }
          }
        }
        let cttSnap = (typeof getLiveCttStateSnapshot === 'function') ? getLiveCttStateSnapshot() : (state?.cttDossierData || null);
        if (!cttSnap && typeof fetchCloudProject === 'function') {
          const rCtt = await fetchCloudProject('_ctt_' + slug);
          if (rCtt && rCtt.status === 'ok' && rCtt.data) cttSnap = rCtt.data;
        }

        // 2) Main lightweight project JSON
        const mainPayload = serializeUnifiedPayload({ forCloud: true, slug });
        zip.file(`${baseDir}/main.json`, JSON.stringify(mainPayload));
        manifestFiles.main = `/${baseDir}/main.json`;

        // 3) Org Chart (extract image/PDF as real static file!)
        if (appState && appState.orgFile && (appState.orgFile.pdfBytes || appState.orgFile.dataUrl)) {
          if (appState.orgFile.type === 'pdf' && appState.orgFile.pdfBytes) {
            zip.file(`${mediaDir}/org.pdf`, new Uint8Array(appState.orgFile.pdfBytes));
            const orgJson = { type: 'pdf', name: appState.orgFile.name || `${safeSlug}.pdf`, r2Url: `/${mediaDir}/org.pdf` };
            zip.file(`${baseDir}/org.json`, JSON.stringify(orgJson));
            manifestFiles.org = `/${baseDir}/org.json`;
          } else if (appState.orgFile.dataUrl && appState.orgFile.dataUrl.startsWith('data:')) {
            const opt = typeof compressImageDataUrlToWebp === 'function'
              ? await compressImageDataUrlToWebp(appState.orgFile.dataUrl, 4800, 0.92)
              : appState.orgFile.dataUrl;
            const ext = guessExtFromDataUrl(opt, appState.orgFile.name);
            zip.file(`${mediaDir}/org.${ext}`, dataUrlToUint8Safe(opt));
            const orgJson = { type: 'image', name: appState.orgFile.name || `org.${ext}`, dataUrl: `/${mediaDir}/org.${ext}` };
            zip.file(`${baseDir}/org.json`, JSON.stringify(orgJson));
            manifestFiles.org = `/${baseDir}/org.json`;
          } else if (appState.orgFile.dataUrl) {
            zip.file(`${baseDir}/org.json`, JSON.stringify(appState.orgFile));
            manifestFiles.org = `/${baseDir}/org.json`;
          }
        }

        // 4) Module 5 CTT Dossier (extract every image to /projects/<slug>/media/ctt_*.webp!)
        if (cttSnap && typeof cttSnap === 'object') {
          const cttOut = {
            ...cttSnap,
            customImgs: { ...(cttSnap.customImgs || {}) },
            insertedFigs: Array.isArray(cttSnap.insertedFigs) ? cttSnap.insertedFigs.map(f => ({ ...f })) : []
          };
          for (const k of Object.keys(cttOut.customImgs)) {
            let u = cttOut.customImgs[k];
            if (typeof u === 'string' && u.startsWith('data:image/')) {
              if (typeof compressImageDataUrlToWebp === 'function') {
                u = await compressImageDataUrlToWebp(u, 960, 0.74);
              }
              const ext = guessExtFromDataUrl(u);
              const safeK = k.replace(/[^a-zA-Z0-9_-]/g, '_');
              zip.file(`${mediaDir}/ctt_${safeK}.${ext}`, dataUrlToUint8Safe(u));
              cttOut.customImgs[k] = `/${mediaDir}/ctt_${safeK}.${ext}`;
            }
          }
          for (let i = 0; i < cttOut.insertedFigs.length; i++) {
            const figObj = cttOut.insertedFigs[i];
            if (!figObj) continue;
            const imgField = (typeof figObj.dataUrl === 'string' && figObj.dataUrl.startsWith('data:image/'))
              ? 'dataUrl'
              : ((typeof figObj.src === 'string' && figObj.src.startsWith('data:image/')) ? 'src' : null);
            if (imgField) {
              let u = figObj[imgField];
              if (typeof compressImageDataUrlToWebp === 'function') {
                u = await compressImageDataUrlToWebp(u, 960, 0.74);
              }
              const ext = guessExtFromDataUrl(u);
              const outPath = `/${mediaDir}/ctt_ins_${i + 1}.${ext}`;
              zip.file(`${mediaDir}/ctt_ins_${i + 1}.${ext}`, dataUrlToUint8Safe(u));
              figObj[imgField] = outPath;
              if (figObj.id && cttOut.customImgs && cttOut.customImgs[figObj.id]) {
                cttOut.customImgs[figObj.id] = outPath;
              }
            }
          }
          zip.file(`${baseDir}/ctt.json`, JSON.stringify(cttOut));
          manifestFiles.ctt = `/${baseDir}/ctt.json`;
        }

        // 5) Split module file arrays (temp, sched, qaqc, narr, me) — extract every binary file into /projects/<slug>/media/
        if (typeof SPLIT_MODULE_FILE_SPECS !== 'undefined') {
          for (const spec of SPLIT_MODULE_FILE_SPECS) {
            const arr = Array.isArray(state?.[spec.stateKey]) ? state[spec.stateKey] : [];
            if (!arr.length) continue;
            const outItems = [];
            for (let i = 0; i < arr.length; i++) {
              const it = arr[i];
              if (!it || typeof it !== 'object') continue;
              const copy = { ...it };
              let u = copy.dataUrl;
              if (typeof u === 'string' && u.startsWith('data:')) {
                if (u.startsWith('data:image/') && !u.startsWith('data:image/svg') && typeof compressImageDataUrlToWebp === 'function') {
                  u = await compressImageDataUrlToWebp(u, 2200, 0.82);
                  if (u.startsWith('data:image/webp')) copy.mime = 'image/webp';
                }
                const ext = guessExtFromDataUrl(u, copy.name);
                const fname = `${spec.key}_${i + 1}.${ext}`;
                const bin = dataUrlToUint8Safe(u);
                zip.file(`${mediaDir}/${fname}`, bin);
                copy.dataUrl = `/${mediaDir}/${fname}`;
                copy.size = bin.byteLength;
              }
              outItems.push(copy);
            }
            zip.file(`${baseDir}/${spec.key}.json`, JSON.stringify({ items: outItems }));
            manifestFiles[spec.key] = `/${baseDir}/${spec.key}.json`;
          }
        }

        // 6) Write manifest.json
        const manifest = {
          slug: safeSlug,
          updated_at: nowIso,
          files: manifestFiles
        };
        zip.file(`${baseDir}/manifest.json`, JSON.stringify(manifest, null, 2));

        const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
        const dlUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = `CBC_Static_${safeSlug}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(dlUrl), 15000);
        const mb = (blob.size / (1024 * 1024)).toFixed(2);
        showToast(`Đã xuất gói tĩnh Vercel: CBC_Static_${safeSlug}.zip (${mb} MB). Giải nén vào thư mục tender-document rồi Push là đạt 0 byte Supabase Egress!`);
      } catch (e) {
        console.error('[StaticExport] Error:', e);
        showToast('Lỗi đóng gói bản tĩnh Vercel: ' + (e && e.message || e), true);
      }
    }

    // Lấy 1 dự án: Ưu tiên Cache IndexedDB theo updated_at -> Vercel Edge CDN (/api/project) -> fallback Supabase trực tiếp
    async function fetchCloudProject(slug, forceFull = false) {
      const cfg = getActiveCloudConfig();
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return { status: 'nocloud' };
      const useProxy = canUseVercelCdnProxy(cfg);
      try {
        let remoteTs = '';
        if (!forceFull) {
          let metaRows = null;
          // 1) Kiểm tra updated_at (~150 byte) qua Vercel CDN (cache 15s) hoặc trực tiếp Supabase
          if (useProxy) {
            try {
              const pMeta = await fetch(`/api/project?slug=${encodeURIComponent(slug)}&mode=meta`);
              if (pMeta.status === 404 || pMeta.status === 405) window._vercelCdnProxyDisabled = true;
              else if (pMeta.ok) metaRows = await pMeta.json();
            } catch (e) {}
          }
          if (!metaRows) {
            const metaRes = await fetch(
              `${cfg.supabaseUrl}/rest/v1/tender_projects?slug=eq.${encodeURIComponent(slug)}&select=updated_at`,
              { cache: 'no-store', headers: { ...cloudAuthHeaders(cfg), 'Cache-Control': 'no-cache' } }
            );
            if (!metaRes.ok) return { status: 'error' };
            metaRows = await metaRes.json();
          }
          if (!Array.isArray(metaRows) || metaRows.length === 0) {
            if (typeof tryFetchVercelStaticRow === 'function') {
              const staticOnly = await tryFetchVercelStaticRow(slug, '');
              if (staticOnly && staticOnly.data) return { status: 'ok', data: staticOnly.data, fromVercelStatic: true };
            }
            return { status: 'notfound' };
          }
          remoteTs = metaRows[0].updated_at || '';
          if (remoteTs) {
            const cached = await getCachedCloudRow(slug);
            if (cached && isSameCloudTimestamp(cached.updated_at, remoteTs) && cached.data) {
              return { status: 'ok', data: cached.data, fromCache: true };
            }
          }
        }

        // 1.5) Ưu tiên đọc Bản Tĩnh trên Vercel (/projects/<slug>/) nếu đã xuất bản tĩnh và còn mới -> 0 BYTE Supabase Egress!
        if (typeof tryFetchVercelStaticRow === 'function') {
          const staticHit = await tryFetchVercelStaticRow(slug, remoteTs);
          if (staticHit && staticHit.data) {
            putCachedCloudRow(slug, staticHit.updated_at || remoteTs || '', staticHit.data);
            return { status: 'ok', data: staticHit.data, fromVercelStatic: true };
          }
        }

        // 2) Tải dữ liệu đầy đủ qua Vercel Edge CDN (?v=<updated_at> được cache bất biến trên 100GB CDN Vercel)
        let rows = null;
        if (useProxy) {
          try {
            const qv = remoteTs ? `&v=${encodeURIComponent(remoteTs)}` : '';
            const pRes = await fetch(`/api/project?slug=${encodeURIComponent(slug)}&mode=data${qv}`);
            if (pRes.status === 404 || pRes.status === 405) window._vercelCdnProxyDisabled = true;
            else if (pRes.ok) rows = await pRes.json();
          } catch (e) {}
        }

        // 3) Fallback gọi thẳng Supabase nếu proxy vượt 4.5MB hoặc chạy cục bộ
        if (!rows) {
          const res = await fetch(
            `${cfg.supabaseUrl}/rest/v1/tender_projects?slug=eq.${encodeURIComponent(slug)}&select=data,updated_at`,
            { cache: 'no-store', headers: { ...cloudAuthHeaders(cfg), 'Cache-Control': 'no-cache' } }
          );
          if (!res.ok) return { status: 'error' };
          rows = await res.json();
        }

        if (Array.isArray(rows) && rows.length > 0 && rows[0].data) {
          putCachedCloudRow(slug, rows[0].updated_at || remoteTs || '', rows[0].data);
          return { status: 'ok', data: rows[0].data };
        }
        return { status: 'notfound' };
      } catch (e) {
        console.warn('Supabase load skipped:', e);
        return { status: 'error' };
      }
    }

    // Danh sách dự án: chỉ lấy tên/CĐT/ngày cập nhật (nhẹ), KHÔNG tải dữ liệu đầy đủ của mọi dự án
    async function fetchCloudProjectList() {
      const cfg = getActiveCloudConfig();
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) { cloudListStatus = 'ok'; renderTopProjectPicker(); return []; }
      cloudListStatus = 'loading';
      renderTopProjectPicker();
      try {
        let rows = null;
        if (canUseVercelCdnProxy(cfg)) {
          try {
            const pList = await fetch('/api/project?mode=list');
            if (pList.status === 404 || pList.status === 405) window._vercelCdnProxyDisabled = true;
            else if (pList.ok) rows = await pList.json();
          } catch (e) {}
        }
        if (!rows) {
          const base = `${cfg.supabaseUrl}/rest/v1/tender_projects`;
          let res = await fetch(`${base}?select=slug,updated_at,name:data->project->>name,client:data->project->>client&order=updated_at.desc`, { cache: 'no-store', headers: cloudAuthHeaders(cfg) });
          if (!res.ok) res = await fetch(`${base}?select=slug,updated_at&order=updated_at.desc`, { cache: 'no-store', headers: cloudAuthHeaders(cfg) });
          if (!res.ok) { cloudListStatus = 'error'; renderTopProjectPicker(); return []; }
          rows = await res.json();
        }
        cloudProjects = (Array.isArray(rows) ? rows : []).filter(r => r.slug && r.slug.charAt(0) !== '_');
        cloudListStatus = 'ok';
      } catch (e) { cloudListStatus = 'error'; console.warn('Fetch project list skipped:', e); }
      renderProjectSwitchers();
      if (typeof syncOrgCloudProjectsFromUnified === 'function') syncOrgCloudProjectsFromUnified();
      if (typeof syncAstryxTopBar === 'function') syncAstryxTopBar();
      return cloudProjects;
    }

    async function loadFromSupabase(slug) {
      const target = slug || currentSlug;
      const r = await fetchCloudProject(target);
      if (r.status === 'ok') {
        await hydrateUnifiedPayload(r.data, target);
        window._cttCloudLoadedSlug = null;
        loadedSlug = target;
        projectStatus = 'ok';
        return true;
      }
      projectStatus = (r.status === 'nocloud') ? 'ok' : r.status;
      return false;
    }

    async function loadGlossaryFromCloud() {
      const r = await fetchCloudProject('_glossary');
      if (r.status === 'ok' && r.data && r.data.entries) {
        USER_GLOSSARY = { ...r.data.entries, ...USER_GLOSSARY };
        persistGlossary();
      }
    }
    async function saveGlossaryToCloud() {
      const cfg = getActiveCloudConfig();
      if (!adminAccessToken || !Object.keys(USER_GLOSSARY).length) return;
      try {
        await fetch(`${cfg.supabaseUrl}/rest/v1/tender_projects?on_conflict=slug`, {
          method: 'POST',
          headers: { ...cloudAuthHeaders(cfg, adminAccessToken), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ slug: '_glossary', data: { entries: USER_GLOSSARY }, updated_at: new Date().toISOString() })
        });
      } catch (e) {}
    }

    function getLiveCttStateSnapshot() {
      let snap = (typeof state !== 'undefined' && state && state.cttDossierData) ? state.cttDossierData : null;
      try {
        const nf = document.getElementById('narrativeDossierFrame');
        if (nf && nf.contentWindow && nf.contentWindow.cbcHostBridge && typeof nf.contentWindow.cbcHostBridge.getCttState === 'function') {
          const live = nf.contentWindow.cbcHostBridge.getCttState();
          if (live && (
            Object.keys(live.customImgs || {}).length > 0 ||
            (live.deletedFigs || []).length > 0 ||
            (live.insertedFigs || []).length > 0 ||
            Object.keys(live.customContent || {}).length > 0 ||
            live.autoLayout === false ||
            snap
          )) {
            snap = live;
            if (typeof state !== 'undefined' && state) state.cttDossierData = live;
          }
        }
      } catch (e) {}
      return snap;
    }

    async function loadCttFromCloud(slug) {
      const target = slug || currentSlug;
      if (!target) return null;
      try {
        const r = await fetchCloudProject('_ctt_' + target);
        if (r.status === 'ok' && r.data && typeof r.data === 'object') {
          if (typeof state !== 'undefined' && state) {
            state.cttDossierData = r.data;
            if (typeof saveStateLocal === 'function') saveStateLocal();
          }
          if (typeof syncDossierFramesMeta === 'function') syncDossierFramesMeta();
          return r.data;
        }
      } catch (e) {
        console.warn('[CTT Cloud] Load warning:', e);
      }
      return null;
    }

    async function saveCttToCloud(slug, explicitSnap, notifyFrame = false) {
      const cfg = getActiveCloudConfig();
      const target = slug || currentSlug;
      const snap = explicitSnap || getLiveCttStateSnapshot();
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !adminAccessToken || !target) {
        if (notifyFrame) {
          showToast('Cần đăng nhập tài khoản Supabase Admin để lưu Mục 5 lên Cloud', true);
        }
        return { ok: false, reason: 'auth' };
      }
      if (!snap) return { ok: true, skipped: true };
      try {
        // Auto-recompress legacy heavy PNG/JPEG images in Mục 5 to WebP (960px / 0.74) so _ctt_ stays under Vercel's 4.5MB limit
        const optSnap = {
          ...snap,
          customImgs: { ...(snap.customImgs || {}) },
          insertedFigs: Array.isArray(snap.insertedFigs) ? snap.insertedFigs.map(f => ({ ...f })) : []
        };
        if (typeof compressImageDataUrlToWebp === 'function') {
          for (const k of Object.keys(optSnap.customImgs)) {
            let u = optSnap.customImgs[k];
            if (typeof u === 'string' && u.startsWith('data:image/')) {
              if (!u.startsWith('data:image/webp') || u.length > 220000) {
                u = await compressImageDataUrlToWebp(u, 960, 0.74);
              }
              optSnap.customImgs[k] = u;
            }
          }
          for (let i = 0; i < optSnap.insertedFigs.length; i++) {
            const figObj = optSnap.insertedFigs[i];
            if (!figObj) continue;
            const imgField = (typeof figObj.dataUrl === 'string' && figObj.dataUrl.startsWith('data:image/'))
              ? 'dataUrl'
              : ((typeof figObj.src === 'string' && figObj.src.startsWith('data:image/')) ? 'src' : null);
            if (imgField) {
              let u = figObj[imgField];
              if (!u.startsWith('data:image/webp') || u.length > 220000) {
                u = await compressImageDataUrlToWebp(u, 960, 0.74);
              }
              figObj[imgField] = u;
              if (figObj.id && optSnap.customImgs && optSnap.customImgs[figObj.id]) {
                optSnap.customImgs[figObj.id] = u;
              }
            }
          }
        }
        const cttTs = new Date().toISOString();
        const cttBodyStr = JSON.stringify({ slug: '_ctt_' + target, data: optSnap, updated_at: cttTs });
        const cttKb = Math.round(cttBodyStr.length / 1024);
        const res = await fetch(`${cfg.supabaseUrl}/rest/v1/tender_projects?on_conflict=slug`, {
          method: 'POST',
          headers: { ...cloudAuthHeaders(cfg, adminAccessToken), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: cttBodyStr
        });
        if (res.ok) {
          putCachedCloudRow('_ctt_' + target, cttTs, optSnap);
          if (typeof state !== 'undefined' && state) {
            state.cttDossierData = optSnap;
            if (typeof saveStateLocal === 'function') saveStateLocal();
          }
          const nRep = Object.keys(optSnap.customImgs || {}).length;
          const nIns = (optSnap.insertedFigs || []).length;
          const nDel = (optSnap.deletedFigs || []).length;
          const summary = `Đã lưu Mục 5 lên Cloud (${nRep} ảnh thay, ${nIns} ảnh chèn, ${nDel} ảnh ẩn · ~${cttKb} KB WebP)!`;
          if (notifyFrame) {
            showToast(summary);
            const nf = document.getElementById('narrativeDossierFrame');
            if (nf && nf.contentWindow) {
              nf.contentWindow.postMessage({ type: 'cbc-ctt-cloud-saved', message: summary }, '*');
            }
          }
          return { ok: true, summary };
        } else {
          const errTxt = await res.text();
          console.error('[CTT Cloud] Save failed:', res.status, errTxt);
          const errMsg = `Lỗi lưu Mục 5 lên Cloud (HTTP ${res.status})`;
          if (notifyFrame) showToast(errMsg, true);
          return { ok: false, status: res.status };
        }
      } catch (e) {
        console.error('[CTT Cloud] Save error:', e);
        if (notifyFrame) showToast('Không thể kết nối Supabase để lưu Mục 5', true);
        return { ok: false };
      }
    }

    window._orgCloudLoadedSlug = null;

    window._staticOrgCheckedSlug = null;

    let _staticAssetManifestPromise = null;
    async function loadStaticAssetManifest(force = false) {
      if (!force && _staticAssetManifestPromise) return _staticAssetManifestPromise;
      const manifestUrl = (typeof location !== 'undefined' && /^https?:/i.test(location.protocol))
        ? '/assets/static-manifest.json'
        : 'assets/static-manifest.json';
      _staticAssetManifestPromise = fetch(manifestUrl, { cache: 'default' })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null);
      return _staticAssetManifestPromise;
    }

    async function tryLoadStaticOrgFile(slug, force = false) {
      const target = String(slug || (typeof currentSlug !== 'undefined' ? currentSlug : '') || '').trim();
      if (!target) return false;
      const safeSlug = target.replace(/[^a-zA-Z0-9._-]/g, '');
      if (!safeSlug) return false;
      if (!force && window._staticOrgCheckedSlug === safeSlug && appState?.orgFile?.isStaticVercel) {
        return true;
      }
      const basePrefix = (typeof location !== 'undefined' && /^https?:/i.test(location.protocol)) ? '/assets/org/' : 'assets/org/';
      const probeCandidate = async (c) => {
        const url = `${basePrefix}${safeSlug}.${c.ext}`;
        try {
          let headRes = await fetch(url, { method: 'HEAD', cache: 'default' });
          if (headRes.status === 405) {
            headRes = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-0' }, cache: 'default' });
          }
          const ct = (headRes.headers.get('content-type') || '').toLowerCase();
          if (headRes.ok && !ct.includes('text/html')) return { ...c, url };
        } catch (e) {}
        return null;
      };

      // 1) Ưu tiên tra cứu từ assets/static-manifest.json (0 lỗi 404, 1 request duy nhất)
      let found = null;
      const manifest = await loadStaticAssetManifest(force);
      const manifestFile = manifest && manifest.org && manifest.org[safeSlug];
      if (manifestFile && typeof manifestFile === 'string') {
        const ext = (manifestFile.split('.').pop() || '').toLowerCase();
        found = { ext, type: ext === 'pdf' ? 'pdf' : 'image', url: `${basePrefix}${manifestFile}` };
      } else if (manifest) {
        // Nếu manifest đã nạp nhưng chưa khai báo slug mới: chỉ thử duy nhất 1 file .pdf dự phòng
        found = await probeCandidate({ ext: 'pdf', type: 'pdf' });
      } else {
        // Fallback nếu không có manifest: dò song song các đuôi chuẩn (ưu tiên PDF vector trước)
        const primaryCandidates = [
          { ext: 'pdf',  type: 'pdf'   },
          { ext: 'webp', type: 'image' },
          { ext: 'png',  type: 'image' },
          { ext: 'jpg',  type: 'image' },
          { ext: 'jpeg', type: 'image' }
        ];
        const upperCandidates = [
          { ext: 'PDF',  type: 'pdf'   },
          { ext: 'PNG',  type: 'image' },
          { ext: 'JPG',  type: 'image' }
        ];
        found = (await Promise.all(primaryCandidates.map(probeCandidate))).find(Boolean);
        if (!found) {
          found = (await Promise.all(upperCandidates.map(probeCandidate))).find(Boolean);
        }
      }
      if (found) {
        try {
          if (found.type === 'pdf') {
            const pdfRes = await fetch(found.url, { cache: 'default' });
            if (pdfRes.ok) {
              const buf = await pdfRes.arrayBuffer();
              appState.orgFile = {
                type: 'pdf',
                name: `${safeSlug}.pdf`,
                pdfBytes: buf,
                staticUrl: found.url,
                isStaticVercel: true
              };
            }
          } else {
            appState.orgFile = {
              type: 'image',
              name: `${safeSlug}.${found.ext}`,
              dataUrl: found.url,
              staticUrl: found.url,
              isStaticVercel: true
            };
          }
          if (appState.orgFile && appState.orgFile.isStaticVercel) {
            window._staticOrgCheckedSlug = safeSlug;
            window._orgCloudLoadedSlug = '_org_' + safeSlug;
            if (typeof restoreOrgViewerFromState === 'function') {
              await restoreOrgViewerFromState();
            }
            return true;
          }
        } catch (e) {}
      }
      window._staticOrgCheckedSlug = safeSlug;
      return false;
    }

    async function compressImageDataUrlToWebp(dataUrl, maxW = 2400, quality = 0.84) {
      if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return dataUrl;
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            let w = img.naturalWidth || img.width || 1600;
            let h = img.naturalHeight || img.height || 1000;
            const maxDim = Math.max(w, h);
            if (maxDim > maxW) {
              const ratio = maxW / maxDim;
              w = Math.round(w * ratio);
              h = Math.round(h * ratio);
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            let out = canvas.toDataURL('image/webp', quality);
            if (!out || !out.startsWith('data:image/webp')) {
              out = canvas.toDataURL('image/jpeg', Math.min(0.88, quality + 0.04));
            }
            resolve(out.length < dataUrl.length ? out : dataUrl);
          } catch (e) {
            resolve(dataUrl);
          }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      });
    }

    async function renderOrgPdfBytesToWebp(pdfBytes, name, maxW = 4200, quality = 0.92) {
      if (!pdfBytes || typeof pdfjsLib === 'undefined') return null;
      const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice(0) });
      const doc = await loadingTask.promise;
      try {
        if (doc.numPages > 1 && typeof showToast === 'function') {
          showToast(`Lưu ý: PDF Sơ đồ tổ chức có ${doc.numPages} trang — bản WebP lưu Cloud chỉ giữ trang 1. Nếu cần giữ đủ ${doc.numPages} trang, đặt file PDF vào assets/org/${(typeof currentSlug !== 'undefined' && currentSlug) ? currentSlug : 'slug'}.pdf`, true);
        }
        const page = await doc.getPage(1);
        const vp1 = page.getViewport({ scale: 1.0 });
        const maxDim = Math.max(vp1.width, vp1.height) || 1200;
        const scale = Math.min(4.2, Math.max(1.0, maxW / maxDim));
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp, intent: 'print' }).promise;
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.93);
        }
        const outW = canvas.width, outH = canvas.height;
        canvas.width = 0; canvas.height = 0;
        return {
          type: 'image',
          name: (name || 'org-chart.pdf').replace(/\.pdf$/i, '') + ' (WebP)',
          sourceType: 'pdf-webp',
          width: outW,
          height: outH,
          dataUrl
        };
      } finally {
        try { if (doc && typeof doc.destroy === 'function') await doc.destroy(); } catch (e) {}
      }
    }

    async function prepareLightweightOrgFileForCloud(orgFile) {
      if (!orgFile) return null;
      if (orgFile.type === 'pdf' && orgFile.pdfBytes) {
        return await renderOrgPdfBytesToWebp(orgFile.pdfBytes, orgFile.name, 4200, 0.92);
      }
      if (orgFile.dataUrl) {
        const compressed = await compressImageDataUrlToWebp(orgFile.dataUrl, 4200, 0.92);
        return {
          type: 'image',
          name: orgFile.name || 'org-chart.webp',
          sourceType: orgFile.sourceType || 'image-webp',
          dataUrl: compressed
        };
      }
      return null;
    }

    async function saveOrgFileToCloud(slug) {
      const cfg = getActiveCloudConfig();
      const target = slug || currentSlug;
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !adminAccessToken || !target) {
        return { ok: false, reason: 'auth' };
      }
      if (typeof appState === 'undefined' || !appState || !appState.orgFile) {
        return { ok: true, skipped: true };
      }
      const refSlug = '_org_' + target;
      let sourceOrg = appState.orgFile;
      if (sourceOrg.isStaticVercel || sourceOrg.type === 'static-vercel') {
        return { ok: true, skipped: true, isStaticVercel: true };
      }
      if (sourceOrg.type === 'cloud-ref') {
        if (!sourceOrg.refSlug || sourceOrg.refSlug === refSlug) {
          return { ok: true, skipped: true };
        }
        // Cloning an existing project to a new slug: fetch original _org_ row once
        try {
          const prevRow = await fetchCloudProject(sourceOrg.refSlug);
          if (prevRow && prevRow.data && prevRow.data.dataUrl) {
            sourceOrg = prevRow.data;
          } else {
            return { ok: true, skipped: true };
          }
        } catch (e) {
          return { ok: true, skipped: true };
        }
      }
      try {
        const lightOrg = await prepareLightweightOrgFileForCloud(sourceOrg);
        if (!lightOrg || !lightOrg.dataUrl) return { ok: true, skipped: true };
        const orgTs = new Date().toISOString();
        const orgBodyStr = JSON.stringify({ slug: refSlug, data: lightOrg, updated_at: orgTs });
        const res = await fetch(`${cfg.supabaseUrl}/rest/v1/tender_projects?on_conflict=slug`, {
          method: 'POST',
          headers: { ...cloudAuthHeaders(cfg, adminAccessToken), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: orgBodyStr
        });
        if (res.ok) {
          putCachedCloudRow(refSlug, orgTs, lightOrg);
          const kb = Math.max(1, Math.round(orgBodyStr.length / 1024));
          return { ok: true, kb };
        } else {
          const errTxt = await res.text();
          console.error('[ORG Cloud] Save failed:', res.status, errTxt);
          return { ok: false, status: res.status };
        }
      } catch (e) {
        console.error('[ORG Cloud] Save error:', e);
        return { ok: false };
      }
    }

    async function loadOrgFileFromCloud(slug, force = false) {
      if (typeof appState === 'undefined' || !appState || !appState.orgFile) return false;
      if (appState.orgFile.type !== 'cloud-ref') return false;
      const target = slug || currentSlug;
      const refSlug = appState.orgFile.refSlug || ('_org_' + target);
      if (!refSlug) return false;
      if (!force && window._orgCloudLoadedSlug === refSlug && (appState.orgFile.dataUrl || appState.orgFile.pdfBytes)) {
        return true;
      }
      try {
        const row = await fetchCloudProject(refSlug);
        if (row && row.data && (row.data.dataUrl || row.data.pdfBase64 || row.data.r2Url)) {
          let restored = { ...row.data };
          if (restored.type === 'pdf' && restored.pdfBase64) {
            restored = { type: 'pdf', name: restored.name, pdfBytes: base64ToArrayBuffer(restored.pdfBase64) };
          } else if (restored.type === 'pdf' && restored.r2Url) {
            try {
              const pdfResp = await fetch(restored.r2Url);
              if (pdfResp.ok) {
                restored.pdfBytes = await pdfResp.arrayBuffer();
              }
            } catch (pdfErr) {
              console.warn('[ORG R2] PDF fetch warning:', pdfErr);
            }
          }
          appState.orgFile = restored;
          window._orgCloudLoadedSlug = refSlug;
          if (typeof saveToIndexedDB === 'function') await saveToIndexedDB();
          if (typeof restoreOrgViewerFromState === 'function') {
            await restoreOrgViewerFromState();
          }
          return true;
        }
      } catch (e) {
        console.warn('[ORG Cloud] Lazy load warning:', e);
      }
      return false;
    }

    const SPLIT_MODULE_FILE_SPECS = [
      { key: 'temp',  stateKey: 'tempDrawings',   prefix: '_temp_'  },
      { key: 'sched', stateKey: 'scheduleFiles',  prefix: '_sched_' },
      { key: 'qaqc',  stateKey: 'qaqcFiles',      prefix: '_qaqc_'  },
      { key: 'narr',  stateKey: 'narrativeFiles', prefix: '_narr_'  },
      { key: 'me',    stateKey: 'meFiles',        prefix: '_me_'    }
    ];
    window._splitFilesLoaded = {};

    async function optimizeModuleFileItems(items, slug, folder) {
      if (!Array.isArray(items) || !items.length) return [];
      const out = [];
      for (const it of items) {
        if (!it || typeof it !== 'object' || it.isStaticVercel) continue;
        const copy = { ...it };
        let u = copy.dataUrl;
        if (typeof u === 'string' && u.startsWith('data:')) {
          if (u.startsWith('data:image/') && !u.startsWith('data:image/svg') && (!u.startsWith('data:image/webp') || u.length > 350000)) {
            if (typeof compressImageDataUrlToWebp === 'function') {
              const opt = await compressImageDataUrlToWebp(u, 2200, 0.82);
              u = opt;
              if (opt.startsWith('data:image/webp')) copy.mime = 'image/webp';
              copy.size = Math.round((opt.length * 0.75));
            }
          }
          copy.dataUrl = u;
        }
        out.push(copy);
      }
      return out;
    }

    async function saveModuleFilesToCloud(slug) {
      const cfg = getActiveCloudConfig();
      const target = slug || currentSlug;
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !adminAccessToken || !target || typeof state === 'undefined' || !state) {
        return { ok: false, saved: [] };
      }
      const savedSummary = [];
      for (const spec of SPLIT_MODULE_FILE_SPECS) {
        const refSlug = spec.prefix + target;
        const arr = Array.isArray(state[spec.stateKey]) ? state[spec.stateKey] : [];
        const staticItems = arr.filter(x => x && x.isStaticVercel);
        const cloudItems = arr.filter(x => x && !x.isStaticVercel);
        const existingRef = state._splitFiles && state._splitFiles[spec.key];
        const wasLoaded = !!window._splitFilesLoaded[refSlug];
        // If untouched lazy-loaded module (not opened in this session and no cloud items), skip overwriting existing Cloud row
        if (cloudItems.length === 0 && existingRef && !wasLoaded) {
          continue;
        }
        if (cloudItems.length === 0 && !existingRef) {
          continue;
        }
        try {
          const optItems = await optimizeModuleFileItems(cloudItems, target, spec.key);
          const restoredMem = (spec.key === 'sched' && typeof sortScheduleFilesByPriority === 'function')
            ? sortScheduleFilesByPriority([...optItems, ...staticItems])
            : [...optItems, ...staticItems];
          state[spec.stateKey] = restoredMem;
          const ts = new Date().toISOString();
          const fullRowData = { items: optItems };
          const fullBodyStr = JSON.stringify({ slug: refSlug, data: fullRowData, updated_at: ts });
          const CHUNK_LIMIT = 2.8 * 1024 * 1024;
          if (fullBodyStr.length > CHUNK_LIMIT && optItems.length > 1) {
            // Auto-chunk into multiple rows < 2.8MB each so 100% pass through Vercel's 4.5MB Edge CDN Proxy!
            const chunks = [];
            let curChunk = [], curBytes = 0;
            for (const it of optItems) {
              const sz = JSON.stringify(it).length;
              if (curChunk.length > 0 && curBytes + sz > CHUNK_LIMIT) {
                chunks.push(curChunk);
                curChunk = [];
                curBytes = 0;
              }
              curChunk.push(it);
              curBytes += sz;
            }
            if (curChunk.length) chunks.push(curChunk);
            const chunkSlugs = [];
            let allOk = true;
            for (let ci = 0; ci < chunks.length; ci++) {
              const cSlug = `${refSlug}_c${ci}`;
              const cData = { items: chunks[ci] };
              const cRes = await fetch(`${cfg.supabaseUrl}/rest/v1/tender_projects?on_conflict=slug`, {
                method: 'POST',
                headers: { ...cloudAuthHeaders(cfg, adminAccessToken), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
                body: JSON.stringify({ slug: cSlug, data: cData, updated_at: ts })
              });
              if (cRes.ok) {
                putCachedCloudRow(cSlug, ts, cData);
                chunkSlugs.push(cSlug);
              } else {
                allOk = false;
              }
            }
            if (allOk && chunkSlugs.length) {
              const manifestData = { chunked: true, chunks: chunkSlugs };
              const mRes = await fetch(`${cfg.supabaseUrl}/rest/v1/tender_projects?on_conflict=slug`, {
                method: 'POST',
                headers: { ...cloudAuthHeaders(cfg, adminAccessToken), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
                body: JSON.stringify({ slug: refSlug, data: manifestData, updated_at: ts })
              });
              if (mRes.ok) {
                putCachedCloudRow(refSlug, ts, manifestData);
                window._splitFilesLoaded[refSlug] = true;
                savedSummary.push(`${spec.key}:${chunks.length} mảnh`);
              }
            }
          } else {
            const res = await fetch(`${cfg.supabaseUrl}/rest/v1/tender_projects?on_conflict=slug`, {
              method: 'POST',
              headers: { ...cloudAuthHeaders(cfg, adminAccessToken), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
              body: fullBodyStr
            });
            if (res.ok) {
              putCachedCloudRow(refSlug, ts, fullRowData);
              window._splitFilesLoaded[refSlug] = true;
              savedSummary.push(`${spec.key}:${Math.round(fullBodyStr.length / 1024)}KB`);
            }
          }
        } catch (e) {
          console.error('[SplitFiles] Save error for', refSlug, e);
        }
      }
      if (savedSummary.length && typeof saveStateLocal === 'function') {
        try { saveStateLocal(); } catch (e) {}
      }
      return { ok: true, saved: savedSummary };
    }

    async function loadModuleFilesFromCloud(modKey, slug) {
      if (typeof state === 'undefined' || !state) return false;
      const spec = SPLIT_MODULE_FILE_SPECS.find(s => s.key === modKey);
      if (!spec) return false;
      const target = slug || (typeof currentSlug !== 'undefined' ? currentSlug : '');
      const refSlug = (state._splitFiles && state._splitFiles[spec.key]) || (target ? (spec.prefix + target) : '');
      if (!refSlug || !state._splitFiles || !state._splitFiles[spec.key]) return false;
      if (window._splitFilesLoaded[refSlug]) return true;
      try {
        const row = await fetchCloudProject(refSlug);
        let loadedItems = null;
        if (row && row.data && row.data.chunked && Array.isArray(row.data.chunks)) {
          const chunkResults = await Promise.all(row.data.chunks.map(cs => fetchCloudProject(cs)));
          loadedItems = [];
          for (const cr of chunkResults) {
            if (cr && cr.data && Array.isArray(cr.data.items)) loadedItems.push(...cr.data.items);
          }
        } else if (row && row.data && Array.isArray(row.data.items)) {
          loadedItems = row.data.items;
        }
        if (Array.isArray(loadedItems)) {
          const prevArr = Array.isArray(state[spec.stateKey]) ? state[spec.stateKey] : [];
          const staticItems = prevArr.filter(x => x && x.isStaticVercel);
          const mergedItems = [...loadedItems];
          for (const st of staticItems) {
            if (st && !mergedItems.some(m => m && m.id === st.id)) mergedItems.push(st);
          }
          state[spec.stateKey] = (spec.key === 'sched' && typeof sortScheduleFilesByPriority === 'function')
            ? sortScheduleFilesByPriority(mergedItems)
            : mergedItems;
          if (spec.key === 'sched' && typeof selectBestScheduleFile === 'function') {
            selectBestScheduleFile();
          }
          window._splitFilesLoaded[refSlug] = true;
          if (typeof saveStateLocal === 'function') {
            try { saveStateLocal(); } catch (e) {}
          }
          if (spec.key === 'temp' && typeof renderTempDrawings === 'function') renderTempDrawings();
          else if (spec.key === 'sched' && typeof renderScheduleFiles === 'function') renderScheduleFiles();
          else if (spec.key === 'qaqc' && typeof renderDocModule === 'function') renderDocModule('qaqc');
          else if (spec.key === 'narr' && typeof renderDocModule === 'function') renderDocModule('narrative');
          else if (spec.key === 'me' && typeof renderDocModule === 'function') renderDocModule('me');
          return true;
        }
      } catch (e) {
        console.warn('[SplitFiles] Lazy load warning for', refSlug, e);
      }
      return false;
    }

    window._staticSchedCheckedSlug = null;
    window._staticSchedFoundCache = {};
    window._staticSchedMissCache = {};

    function isScheduleLinkItem(f) {
      return !!(f && (f.kind === 'link' || f.url || f.mime === 'text/uri-list'));
    }

    function sortScheduleFilesByPriority(arr) {
      if (!Array.isArray(arr)) return [];
      const links = [], statics = [], others = [];
      for (const f of arr) {
        if (!f || typeof f !== 'object') continue;
        if (isScheduleLinkItem(f)) links.push(f);
        else if (f.isStaticVercel) statics.push(f);
        else others.push(f);
      }
      return [...links, ...statics, ...others];
    }

    function selectBestScheduleFile(preferLink = true) {
      const arr = ensureScheduleFilesArray();
      if (!arr.length) { activeScheduleFileId = null; return; }
      const current = arr.find(x => x && x.id === activeScheduleFileId);
      const firstLink = arr.find(isScheduleLinkItem);
      const firstStatic = arr.find(x => x && x.isStaticVercel);
      // Priority: Link > Static Vercel (assets/schedule) > Uploaded Cloud file
      if (preferLink && firstLink && (!current || current.isStaticVercel)) {
        activeScheduleFileId = firstLink.id;
        return;
      }
      if (!current) {
        activeScheduleFileId = (firstLink || firstStatic || arr[0]).id;
      }
    }

    function injectStaticScheduleItem(safeSlug, item) {
      const arr = ensureScheduleFilesArray();
      const staticId = 'static_sched_' + safeSlug;
      // Remove any stale static schedule entries from other projects
      for (let i = arr.length - 1; i >= 0; i--) {
        if (arr[i] && arr[i].isStaticVercel && arr[i].id !== staticId) {
          arr.splice(i, 1);
        }
      }
      const existingIdx = arr.findIndex(x => x && x.id === staticId);
      if (existingIdx >= 0) arr[existingIdx] = item;
      else arr.push(item);
      state.scheduleFiles = sortScheduleFilesByPriority(arr);
      selectBestScheduleFile(true);
      if (typeof renderScheduleFiles === 'function') renderScheduleFiles();
    }

    async function tryLoadStaticScheduleFile(slug, force = false) {
      const target = String(slug || (typeof currentSlug !== 'undefined' ? currentSlug : '') || '').trim();
      if (!target) return false;
      const safeSlug = target.replace(/[^a-zA-Z0-9._-]/g, '');
      if (!safeSlug) return false;
      if (!force && window._staticSchedFoundCache[safeSlug]) {
        injectStaticScheduleItem(safeSlug, window._staticSchedFoundCache[safeSlug]);
        return true;
      }
      if (!force && window._staticSchedMissCache[safeSlug]) return false;
      window._staticSchedCheckedSlug = safeSlug;
      const basePrefix = (typeof location !== 'undefined' && /^https?:/i.test(location.protocol)) ? '/assets/schedule/' : 'assets/schedule/';
      const mimeByExt = { pdf: 'application/pdf', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
      const probeSched = async (c) => {
        const url = `${basePrefix}${safeSlug}.${c.ext}`;
        try {
          let headRes = await fetch(url, { method: 'HEAD', cache: 'default' });
          if (headRes.status === 405) {
            headRes = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-0' }, cache: 'default' });
          }
          const ct = (headRes.headers.get('content-type') || '').toLowerCase();
          if (headRes.ok && !ct.includes('text/html')) {
            return { ...c, url, sizeBytes: Number(headRes.headers.get('content-length') || 0) };
          }
        } catch (e) {}
        return null;
      };
      let hit = null;
      const manifest = typeof loadStaticAssetManifest === 'function' ? await loadStaticAssetManifest(force) : null;
      const manifestFile = manifest && manifest.schedule && manifest.schedule[safeSlug];
      if (manifestFile && typeof manifestFile === 'string') {
        const ext = (manifestFile.split('.').pop() || 'pdf').toLowerCase();
        hit = { ext, mime: mimeByExt[ext] || 'application/pdf', url: `${basePrefix}${manifestFile}`, sizeBytes: 0 };
      } else if (manifest) {
        hit = await probeSched({ ext: 'pdf', mime: 'application/pdf' });
      } else {
        const primaryCandidates = [
          { ext: 'pdf',  mime: 'application/pdf' },
          { ext: 'webp', mime: 'image/webp' },
          { ext: 'png',  mime: 'image/png' },
          { ext: 'jpg',  mime: 'image/jpeg' },
          { ext: 'jpeg', mime: 'image/jpeg' }
        ];
        const upperCandidates = [
          { ext: 'PDF',  mime: 'application/pdf' },
          { ext: 'PNG',  mime: 'image/png' },
          { ext: 'JPG',  mime: 'image/jpeg' }
        ];
        hit = (await Promise.all(primaryCandidates.map(probeSched))).find(Boolean);
        if (!hit) {
          hit = (await Promise.all(upperCandidates.map(probeSched))).find(Boolean);
        }
      }
      if (hit) {
        const staticId = 'static_sched_' + safeSlug;
        const item = {
          id: staticId,
          name: `${safeSlug}.${hit.ext} (Vercel Static)`,
          mime: hit.mime,
          size: hit.sizeBytes,
          uploadedAt: 'Vercel 100GB CDN (0 KB Supabase)',
          dataUrl: hit.url,
          isStaticVercel: true
        };
        window._staticSchedFoundCache[safeSlug] = item;
        delete window._staticSchedMissCache[safeSlug];
        injectStaticScheduleItem(safeSlug, item);
        return true;
      }
      window._staticSchedMissCache[safeSlug] = true;
      return false;
    }

    async function loadScheduleFilesIfNeeded(slug) {
      const sl = slug || (typeof currentSlug !== 'undefined' ? currentSlug : '');
      if (typeof loadModuleFilesFromCloud === 'function') {
        await loadModuleFilesFromCloud('sched', sl);
      }
      if (typeof tryLoadStaticScheduleFile === 'function') {
        await tryLoadStaticScheduleFile(sl);
      }
    }

    async function saveToSupabase() {
      if (_isSavingToCloud) {
        showToast('Đang lưu lên Cloud, vui lòng chờ giây lát...');
        return;
      }
      // Luôn lưu dự phòng cục bộ trước để không bao giờ mất dữ liệu đang nhập
      try { if (typeof saveStateLocal === 'function') saveStateLocal(); } catch (e) {}
      try { if (typeof saveToIndexedDB === 'function') saveToIndexedDB(); } catch (e) {}

      const cfg = getActiveCloudConfig();
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
        showToast('Chưa điền Supabase URL/Key trong Phân hệ 10 → Cài đặt Cloud!', true);
        return;
      }
      if (!adminAccessToken) {
        showToast('Phiên Admin Cloud chưa đăng nhập — vui lòng đăng nhập tài khoản Supabase Admin để Lưu Cloud (dữ liệu đã được lưu tạm trên máy).', true);
        const m = document.getElementById('adminLoginModal');
        if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
        return;
      }

      // Tự động gia hạn JWT nếu sắp hết hạn (tránh lỗi 401 sau 15–60 phút làm việc)
      await ensureValidAdminToken(false);

      const slug = currentSlug;
      // 1) Kiểm tra dự án đã tồn tại chưa để cảnh báo ghi đè (timeout 10s, không chặn quá lâu)
      let exists = null, lastUpdated = '';
      try {
        const chk = await fetchWithTimeout(
          `${cfg.supabaseUrl}/rest/v1/tender_projects?slug=eq.${encodeURIComponent(slug)}&select=slug,updated_at`,
          { cache: 'no-store', headers: cloudAuthHeaders(cfg, adminAccessToken) },
          10000
        );
        if (chk.ok) {
          const rows = await chk.json();
          exists = Array.isArray(rows) && rows.length > 0;
          if (exists) lastUpdated = rows[0].updated_at || '';
        }
      } catch (e) {}

      let msg;
      if (exists === false) {
        msg = `Tạo dự án MỚI trên Web với mã "${slug}"?\n\nLink xem: ${projectLink(slug)}`;
      } else {
        const when = lastUpdated ? new Date(lastUpdated).toLocaleString('vi-VN') : 'không rõ';
        msg = `Lưu lên Web vào dự án "${slug}"?\n(Bản cũ cập nhật lần cuối: ${when} — sẽ bị ghi đè)\n\nLink xem: ${projectLink(slug)}`;
        if (exists === null) msg = `Không kiểm tra được dự án "${slug}" đã tồn tại hay chưa.\n\n` + msg;
        if (loadedSlug !== slug) {
          msg += `\n\n⚠ CẢNH BÁO: dữ liệu đang mở KHÔNG được tải từ dự án "${slug}" (nguồn: ${loadedSlug ? '"' + loadedSlug + '"' : 'file JSON / mẫu / dự án mới'}). Nếu tiếp tục, dữ liệu cũ của "${slug}" sẽ bị thay thế hoàn toàn.`;
        }
      }
      if (!(await axConfirm(msg, 'Lưu & Xuất bản lên Cloud'))) return;

      // 2) Ghi lên Cloud (có trạng thái Đang lưu, tự retry 401 sau khi refresh token, và báo lỗi cụ thể)
      _isSavingToCloud = true;
      const saveBtn = document.getElementById('axQuickSaveBtn');
      const prevBtnHtml = saveBtn ? saveBtn.innerHTML : '';
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.style.opacity = '0.7';
        saveBtn.innerHTML = '<span>Đang lưu...</span>';
      }

      try {
        const savePayload = serializeUnifiedPayload({ forCloud: true, slug });
        const saveTs = new Date().toISOString();
        const bodyStr = JSON.stringify({ slug, data: savePayload, updated_at: saveTs });
        const payloadKb = Math.max(1, Math.round(bodyStr.length / 1024));

        const postMain = () => fetchWithTimeout(
          `${cfg.supabaseUrl}/rest/v1/tender_projects?on_conflict=slug`,
          {
            method: 'POST',
            headers: { ...cloudAuthHeaders(cfg, adminAccessToken), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
            body: bodyStr
          },
          45000
        );

        let res = await postMain();
        if (res.status === 401) {
          const refreshed = await ensureValidAdminToken(true);
          if (refreshed) res = await postMain();
        }

        if (res.ok) {
          putCachedCloudRow(slug, saveTs, savePayload);
          loadedSlug = slug;
          projectStatus = 'ok';
          explicitSlug = true;
          setUrlSlug(slug);
          const settled = await Promise.allSettled([
            saveCttToCloud(slug, null, false),
            saveOrgFileToCloud(slug),
            saveModuleFilesToCloud(slug)
          ]);
          const cttRes = settled[0].status === 'fulfilled' ? settled[0].value : null;
          const orgRes = settled[1].status === 'fulfilled' ? settled[1].value : null;
          const modRes = settled[2].status === 'fulfilled' ? settled[2].value : null;
          const extras = [`${payloadKb} KB`];
          if (orgRes && orgRes.isStaticVercel) extras.push('Sơ đồ tĩnh Vercel');
          else if (orgRes && orgRes.ok && !orgRes.skipped && orgRes.kb) extras.push(`Sơ đồ WebP ${orgRes.kb} KB`);
          if (modRes && modRes.saved && modRes.saved.length) extras.push(`Tài liệu tách (${modRes.saved.join(', ')})`);
          if (cttRes && cttRes.summary) extras.push('Mục 5 WebP');
          showToast(`Đã lưu dự án "${slug}" (${extras.join(' + ')}) lên Cloud!`);
          try { await saveGlossaryToCloud(); } catch (e) {}
          try { await fetchCloudProjectList(); } catch (e) {}
          renderAll();
        } else {
          const errTxt = await res.text().catch(() => '');
          let detail = '';
          try {
            const j = JSON.parse(errTxt);
            detail = j.message || j.error_description || j.hint || j.details || '';
          } catch (e) {
            detail = errTxt.slice(0, 120);
          }
          console.error('[Cloud Save Failed]', res.status, `payload=${payloadKb}KB`, errTxt);
          if (res.status === 401 || res.status === 403) {
            showToast(`Lỗi lưu Cloud (${res.status}): Phiên Admin hết hạn hoặc không có quyền ghi — vui lòng đăng nhập lại Admin (dữ liệu đã lưu tạm trên máy).`, true);
            const m = document.getElementById('adminLoginModal');
            if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
          } else if (res.status === 413) {
            showToast(`Lỗi lưu Cloud (413): Dữ liệu quá lớn (${(payloadKb / 1024).toFixed(1)} MB). Hãy dùng "Đóng gói Vercel" cho ảnh/PDF nặng.`, true);
          } else if (res.status === 504 || res.status === 502 || res.status === 503) {
            showToast(`Lỗi lưu Cloud (${res.status}): Máy chủ Supabase quá tải/timeout (${payloadKb} KB). Dữ liệu đã lưu tạm trên máy, hãy thử lại sau vài giây.`, true);
          } else {
            showToast(`Lỗi lưu Cloud (${res.status}): ${detail || 'Không xác định'} (${payloadKb} KB)`, true);
          }
        }
      } catch (e) {
        const isTimeout = e && (e.name === 'AbortError' || /abort/i.test(String(e.message || '')));
        console.error('[Cloud Save Exception]', e);
        showToast(
          isTimeout
            ? 'Lưu Cloud quá thời gian chờ (45s) — mạng chậm hoặc gói dữ liệu lớn. Dữ liệu đã lưu tạm trên máy, vui lòng thử lại!'
            : `Lỗi khi lưu Cloud: ${(e && e.message) ? e.message : 'Không thể kết nối máy chủ Supabase'} (đã lưu tạm trên máy).`,
          true
        );
      } finally {
        _isSavingToCloud = false;
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.style.opacity = '';
          saveBtn.innerHTML = prevBtnHtml;
          if (typeof lucide !== 'undefined') lucide.createIcons();
        }
      }
    }

    async function deleteFromSupabase(slug) {
      const cfg = getActiveCloudConfig();
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !adminAccessToken) {
        showToast('Cần đăng nhập Admin để xóa dự án trên Cloud');
        return;
      }
      try {
        const res = await fetch(`${cfg.supabaseUrl}/rest/v1/tender_projects?slug=eq.${encodeURIComponent(slug)}`, {
          method: 'DELETE',
          headers: cloudAuthHeaders(cfg, adminAccessToken)
        });
        if (res.ok) {
          if (slug === currentSlug) { loadedSlug = ''; projectStatus = 'notfound'; explicitSlug = true; }
          await fetchCloudProjectList();
          renderAll();
          showToast(`Đã xóa dự án "${slug}" khỏi Web`);
        } else {
          showToast('Lỗi xóa dự án: ' + res.status);
        }
      } catch (e) {
        showToast('Không thể kết nối máy chủ Supabase');
      }
    }

    async function openProject(slug) {
      if (!slug) return;
      // Khách xem không có dữ liệu chưa lưu nên mở thẳng; Admin vẫn được hỏi lại
      if (isAdmin && !(await axConfirm(`Mở dự án "${slug}" từ Web?\nDữ liệu đang mở mà chưa Lưu lên Web sẽ bị thay thế.`, 'Mở dự án từ Cloud'))) { renderProjectSwitchers(); return; }
      const seq = ++openProjectSeq;
      const btn = document.getElementById('axProjectBtn');
      if (btn) btn.setAttribute('aria-busy', 'true');
      try {
        const r = await fetchCloudProject(slug);
        if (seq !== openProjectSeq) return;
        if (r.status === 'ok') {
          const viewerLang = appState.lang;
          await hydrateUnifiedPayload(r.data, slug, true);
          window._cttCloudLoadedSlug = null;
          if (!isAdmin && viewerLang) appState.lang = viewerLang; // giữ ngôn ngữ khách đang chọn
          currentSlug = slug; loadedSlug = slug; explicitSlug = true; projectStatus = 'ok';
          setUrlSlug(slug);
          renderAll();
          const coverFolder = document.getElementById('folder-cover');
          if (coverFolder && !coverFolder.classList.contains('hidden') && typeof renderCoverFolder === 'function') renderCoverFolder();
          showToast(`Đã mở dự án "${(state.project && state.project.name) || slug}"`);
        } else {
          renderProjectSwitchers();
          showToast(r.status === 'notfound' ? `Dự án "${slug}" chưa có trên Web` : 'Không tải được dự án — kiểm tra kết nối', true);
        }
      } finally {
        if (seq === openProjectSeq && btn) btn.removeAttribute('aria-busy');
      }
    }

    // =========================================================================
    // Ô CHỌN DỰ ÁN TRÊN THANH TRÊN CÙNG (dùng chung cho khách xem & Admin, cả 2 phân hệ)
    // =========================================================================
    function renderTopProjectPicker() {
      const label = document.getElementById('axCurrentProjectLabel');
      const btn = document.getElementById('axProjectBtn');
      const list = document.getElementById('axProjectList');
      if (!label || !btn || !list) return;
      const missing = explicitSlug && projectStatus !== 'ok';
      const fullName = (!missing && state.project && state.project.name) || currentSlug;
      label.textContent = fullName.replace(/^dự án\s+/i, '');
      btn.title = `${fullName}\nMã dự án: ${currentSlug}`;
      document.getElementById('axProjectDot').classList.toggle('is-off', missing || cloudListStatus === 'error');

      if (document.getElementById('axProjectPanel').hidden) return;
      const q = stripVi(document.getElementById('axProjectSearch').value).trim();
      const rows = cloudProjects.filter(p => !q || stripVi([p.name, p.client, p.slug].join(' ')).includes(q));
      document.getElementById('axProjectCount').textContent = cloudProjects.length ? `${cloudProjects.length} dự án` : '';
      if (rows.length) {
        list.innerHTML = rows.map(p => {
          const cur = p.slug === currentSlug;
          const upd = p.updated_at ? new Date(p.updated_at).toLocaleDateString('vi-VN') : '';
          const sub = [p.client ? 'CĐT: ' + p.client : '', upd ? 'Cập nhật: ' + upd : ''].filter(Boolean).join(' • ');
          return `<button type="button" class="ax-proj-item${cur ? ' is-current' : ''}" data-pickproj="${escapeHtml(p.slug)}"${cur ? ' aria-current="true"' : ''}>
            <span class="min-w-0 flex-1"><b>${escapeHtml(p.name || p.slug)}</b>${sub ? `<small>${escapeHtml(sub)}</small>` : ''}</span>
            ${cur ? '<span class="ax-proj-tag">Đang xem</span>' : ''}
          </button>`;
        }).join('');
      } else {
        const msg = cloudListStatus === 'loading' ? 'Đang tải danh sách dự án... / Loading...'
          : cloudListStatus === 'error' ? 'Không tải được danh sách dự án. Kiểm tra kết nối mạng rồi mở lại ô này.'
          : q ? 'Không có dự án nào khớp từ khóa. / No matching project.'
          : 'Chưa có dự án nào được xuất bản. / No published project.';
        list.innerHTML = `<div class="ax-proj-empty">${msg}</div>`;
      }
    }

    function toggleProjectPanel(open, returnFocus = false) {
      const btn = document.getElementById('axProjectBtn');
      const panel = document.getElementById('axProjectPanel');
      if (!btn || !panel) return;
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open) { if (returnFocus) btn.focus(); return; }
      const search = document.getElementById('axProjectSearch');
      search.value = '';
      renderTopProjectPicker();
      // Giữ bảng danh sách nằm gọn trong màn hình (cả điện thoại)
      const left = document.getElementById('axProjectPicker').getBoundingClientRect().left;
      const room = document.documentElement.clientWidth - 12 - panel.offsetWidth;
      panel.style.left = (Math.max(12, Math.min(left, room)) - left) + 'px';
      if (window.matchMedia('(hover: hover)').matches) search.focus(); // không tự bật bàn phím trên điện thoại
      if (cloudListStatus !== 'loading') fetchCloudProjectList();      // luôn lấy danh sách mới nhất
    }

    function wireTopProjectPicker() {
      const picker = document.getElementById('axProjectPicker');
      const btn = document.getElementById('axProjectBtn');
      const panel = document.getElementById('axProjectPanel');
      const list = document.getElementById('axProjectList');
      const search = document.getElementById('axProjectSearch');
      if (!picker) return;
      btn.addEventListener('click', () => toggleProjectPanel(panel.hidden));
      search.addEventListener('input', renderTopProjectPicker);
      list.addEventListener('click', (e) => {
        const item = e.target.closest('[data-pickproj]');
        if (!item) return;
        const slug = item.dataset.pickproj;
        toggleProjectPanel(false, true);
        if (slug !== currentSlug || loadedSlug !== slug) openProject(slug);
      });
      document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !picker.contains(e.target)) toggleProjectPanel(false); });
      picker.addEventListener('keydown', (e) => {
        if (panel.hidden) return;
        if (e.key === 'Escape') { e.preventDefault(); toggleProjectPanel(false, true); return; }
        const items = [...list.querySelectorAll('[data-pickproj]')];
        if (!items.length) return;
        const at = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(at + 1, items.length - 1)].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (at <= 0) search.focus(); else items[at - 1].focus(); }
        else if (e.key === 'Enter' && document.activeElement === search) { e.preventDefault(); items[0].click(); }
      });
    }

    function closeNewProjectModal() {
      const m = document.getElementById('newProjectModal');
      m.classList.add('hidden'); m.classList.remove('flex');
    }

    function wireProjectManager() {
      wireTopProjectPicker();
      document.getElementById('publicProjectSelect').addEventListener('change', (e) => openProject(e.target.value));

      document.getElementById('btnSaveCloudConfig').addEventListener('click', async () => {
        const supabaseUrl = document.getElementById('cfgSupaUrl').value.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
        const supabaseAnonKey = document.getElementById('cfgSupaKey').value.trim();
        const typed = slugify(document.getElementById('cfgProjectSlug').value) || currentSlug;
        try { localStorage.setItem('tender_cloud_cfg', JSON.stringify({ supabaseUrl, supabaseAnonKey, projectSlug: typed })); } catch (e) {}
        if (typed !== currentSlug && !(await axConfirm(`Tải dự án "${typed}" từ Web?\nDữ liệu đang mở mà chưa Lưu lên Web sẽ bị thay thế.`, 'Tải dự án từ Cloud'))) {
          renderProjectSwitchers();
          return;
        }
        currentSlug = typed; explicitSlug = true; setUrlSlug(typed);
        const loaded = await loadFromSupabase(typed);
        renderAll();
        fetchCloudProjectList();
        loadGlossaryFromCloud();
        showToast(loaded ? `Đã tải dự án "${typed}" từ Supabase!` : (projectStatus === 'notfound' ? `Dự án "${typed}" chưa có trên Web — bấm Lưu lên Web để tạo` : 'Đã lưu cấu hình Supabase'));
      });

      document.getElementById('btnCopyProjectLink').addEventListener('click', () => copyShareUrl(currentSlug));

      document.getElementById('btnRefreshCloudProjects').addEventListener('click', async () => {
        await fetchCloudProjectList();
        showToast('Đã cập nhật danh sách dự án từ Cloud');
      });

      document.getElementById('cloudProjectsList').addEventListener('click', async (e) => {
        const openBtn = e.target.closest('[data-openproj]');
        const linkBtn = e.target.closest('[data-linkproj]');
        const delBtn = e.target.closest('[data-delproj]');
        if (openBtn) openProject(openBtn.dataset.openproj);
        else if (linkBtn) copyShareUrl(linkBtn.dataset.linkproj);
        else if (delBtn) {
          const slug = delBtn.dataset.delproj;
          const typed = await axPrompt(`XÓA dự án "${slug}" khỏi Web?\nKhông thể hoàn tác; ai đang giữ link sẽ không xem được nữa.\n\nGõ lại mã dự án để xác nhận:`, '', 'Xác nhận xóa dự án');
          if (typed === null) return;
          if (typed.trim() !== slug) { showToast('Mã nhập không khớp — đã hủy xóa'); return; }
          await deleteFromSupabase(slug);
        }
      });

      // ---- Dự án mới / Nhân bản ----
      const npName = document.getElementById('npName'), npSlug = document.getElementById('npSlug'), npError = document.getElementById('npError');
      let slugTouched = false;
      npSlug.addEventListener('input', () => { slugTouched = npSlug.value.trim() !== ''; });
      npName.addEventListener('input', () => { if (!slugTouched) npSlug.value = slugify(npName.value); });
      function openNewProject(base) {
        npName.value = base === 'current' ? ((state.project.name || '') + ' (Bản sao)') : '';
        npSlug.value = slugify(npName.value); slugTouched = false;
        document.getElementById('npBase').value = base;
        npError.classList.add('hidden');
        const m = document.getElementById('newProjectModal');
        m.classList.remove('hidden'); m.classList.add('flex');
        npName.focus();
        if (!cloudProjects.length) fetchCloudProjectList();
      }
      document.getElementById('btnNewProject').addEventListener('click', () => openNewProject('th_hung_yen'));
      document.getElementById('btnCloneCurrentProject').addEventListener('click', () => openNewProject('current'));
      document.getElementById('btnCloseNewProject').addEventListener('click', closeNewProjectModal);
      document.getElementById('btnCancelNewProject').addEventListener('click', closeNewProjectModal);
      document.getElementById('btnCreateProject').addEventListener('click', () => {
        const name = npName.value.trim();
        const slug = slugify(npSlug.value || name);
        const fail = (t) => { npError.textContent = t; npError.classList.remove('hidden'); };
        if (!slug || slug.length < 2) return fail('Nhập tên dự án hoặc mã dự án (ít nhất 2 ký tự a-z, 0-9).');
        if (cloudProjects.some(p => p.slug === slug)) return fail(`Mã "${slug}" đã tồn tại trên Web. Hãy chọn mã khác, hoặc dùng nút "Mở" để mở dự án đó.`);
        const base = document.getElementById('npBase').value;
        if (base === 'current') state = JSON.parse(JSON.stringify(state));
        else if (base === 'th_hung_yen') state = getTHHungYenTemplate();
        else if (base === 'industrial_8m') state = getIndustrial8MTemplate();
        else state = getMegaPlant14MTemplate();
        if (name) state.project.name = name;
        if (base !== 'current' && typeof appState !== 'undefined' && appState) {
          if (!appState.project) appState.project = {};
          appState.project.tvgs = 'TƯ VẤN GIÁM SÁT DỰ ÁN';
        }
        if (typeof syncSettingsAToB === 'function') {
          syncSettingsAToB({ fromState: true, includeLogos: true, notify: false });
        }
        currentSlug = slug; loadedSlug = ''; explicitSlug = true; projectStatus = 'notfound';
        setUrlSlug(slug);
        closeNewProjectModal();
        renderAll();
        showToast(`Đã tạo dự án "${slug}" & đồng bộ thông tin sang Mục B — bấm Lưu lên Web để xuất bản`);
      });
    }

    let state = getTHHungYenTemplate();
    let currentTab = 'overview';
    let currentChartMode = 'summary'; // 'summary' | 'workers' | 'staff'
    let manpowerChartInstance = null;
    let equipHistChartInstance = null;

    // =========================================================================
    // 4. DATE & PERIOD ENGINE (Dynamic Timeline Generator)
    // =========================================================================
    function parseISODate(str) {
      const [y, m, d] = str.split('-').map(Number);
      return new Date(y, (m || 1) - 1, d || 1);
    }

    function formatISO(date) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function formatDDMM(date) {
      const d = String(date.getDate()).padStart(2, '0');
      const m = String(date.getMonth() + 1).padStart(2, '0');
      return `${d}/${m}`;
    }

    function formatDDMMYYYY(str) {
      if (!str) return '';
      const [y, m, d] = str.split('-');
      return `${d}/${m}/${y}`;
    }

    function syncHolidayDatesFromIndex(periods) {
      if (state.project.holidayStartDate) return;
      const idx = state.project.holidayPeriodIndex;
      if (typeof idx === 'number' && idx >= 0 && idx < periods.length) {
        state.project.holidayStartDate = formatISO(periods[idx].start);
        state.project.holidayEndDate = formatISO(periods[idx].end);
      }
    }

    function generatePeriods() {
      const periods = [];
      const start = parseISODate(state.project.startDate);
      const startYear = start.getFullYear();
      const startMonth = start.getMonth();
      const startHalf = start.getDate() >= 15 ? 1 : 0;

      for (let i = 0; i < state.project.numPeriods; i++) {
        const totalHalf = startHalf + i;
        const monthOffset = Math.floor(totalHalf / 2);
        const isSecondHalf = totalHalf % 2 === 1;

        const pStart = new Date(startYear, startMonth + monthOffset, isSecondHalf ? 15 : 1);
        const pEnd = isSecondHalf
          ? new Date(startYear, startMonth + monthOffset + 1, 0) // last day of month
          : new Date(startYear, startMonth + monthOffset, 14);

        const mm = String(pStart.getMonth() + 1).padStart(2, '0');
        const yyyy = pStart.getFullYear();
        const dd = String(pStart.getDate()).padStart(2, '0');

        periods.push({
          index: i,
          weekLabel: `W${i * 2 + 1}-${i * 2 + 2}`,
          dateLabel: `${dd}-${mm}`,
          monthKey: `${mm}-${yyyy}`,
          start: pStart,
          end: pEnd,
          isHoliday: false
        });
      }

      // Backward compatibility: migrate legacy holidayPeriodIndex to calendar dates if dates aren't set yet
      if (state.project.holidayStartDate === undefined && typeof state.project.holidayPeriodIndex === 'number' && state.project.holidayPeriodIndex >= 0 && state.project.holidayPeriodIndex < periods.length) {
        state.project.holidayStartDate = formatISO(periods[state.project.holidayPeriodIndex].start);
        state.project.holidayEndDate = formatISO(periods[state.project.holidayPeriodIndex].end);
      }

      // Automatically match calendar holiday date range to the corresponding bi-weekly period(s)
      if (state.project.holidayStartDate) {
        const hStartMs = parseISODate(state.project.holidayStartDate).getTime();
        const hEndMs = Math.max(hStartMs, parseISODate(state.project.holidayEndDate || state.project.holidayStartDate).getTime());
        let firstMatched = -1;
        periods.forEach((p, idx) => {
          if (hStartMs <= p.end.getTime() && hEndMs >= p.start.getTime()) {
            p.isHoliday = true;
            if (firstMatched === -1) firstMatched = idx;
          }
        });
        state.project.holidayPeriodIndex = firstMatched;
      } else {
        state.project.holidayPeriodIndex = -1;
      }

      // Automatically match calendar Rainy Season date range to bi-weekly periods
      if (state.project.showRainy && state.project.rainyStartDate) {
        const rStartMs = parseISODate(state.project.rainyStartDate).getTime();
        const rEndMs = Math.max(rStartMs, parseISODate(state.project.rainyEndDate || state.project.rainyStartDate).getTime());
        periods.forEach((p) => {
          if (rStartMs <= p.end.getTime() && rEndMs >= p.start.getTime()) {
            p.isRainy = true;
          }
        });
      }

      return periods;
    }

    function ensureArrayLength(arr, len) {
      const copy = arr.slice(0, len);
      while (copy.length < len) copy.push(0);
      return copy;
    }


    function syncCategoryDropdowns() {
      ensureEquipCategories();
      const filterEl = document.getElementById('equipCategoryFilter');
      const prevFilter = filterEl.value || 'all';
      filterEl.innerHTML = `<option value="all">${currentLang === 'en' ? 'All equipment categories' : currentLang === 'vi' ? 'Tất cả nhóm thiết bị' : 'Tất cả nhóm / All categories'}</option>` +
        state.equipCategories.map(c => `<option value="${c.id}">${escapeHtml(catLabel(c.id))}</option>`).join('');
      filterEl.value = state.equipCategories.some(c => c.id === prevFilter) ? prevFilter : 'all';

      const modalSel = document.getElementById('eqCategory');
      const prevModal = modalSel.value;
      modalSel.innerHTML = state.equipCategories.map(c => `<option value="${c.id}">${escapeHtml(catLabel(c.id))}</option>`).join('');
      if (state.equipCategories.some(c => c.id === prevModal)) modalSel.value = prevModal;
    }

    function renderEquipCategoryConfig() {
      ensureEquipCategories();
      const listEl = document.getElementById('equipCategoryConfigList');
      listEl.innerHTML = state.equipCategories.map(c => `
        <div class="flex items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200/80">
          <input type="color" value="${c.color}" data-catcolor="${c.id}"
            class="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0 p-0" title="Đổi màu nhóm" />
          <div class="grid grid-cols-2 gap-1.5 flex-1 min-w-0">
            <input type="text" value="${escapeHtml(c.labelVi)}" data-catvi="${c.id}" placeholder="Tên Tiếng Việt"
              class="bg-white border border-slate-200 rounded px-2 py-1 text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-sky-500 focus:outline-none" />
            <input type="text" value="${escapeHtml(c.labelEn)}" data-caten="${c.id}" placeholder="English Name"
              class="bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-700 focus:ring-1 focus:ring-sky-500 focus:outline-none" />
          </div>
          <button type="button" data-delcat="${c.id}" class="text-slate-400 hover:text-rose-600 p-1 shrink-0" title="Xóa nhóm">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>
      `).join('');
    }


    function resolveMilestoneRange(ms, periods) {
      if (!periods.length) return { startDate: state.project.startDate, endDate: state.project.startDate, startIdx: 0, endIdx: 0 };
      let sDateStr = ms.startDate;
      let eDateStr = ms.endDate || ms.startDate;
      if (!sDateStr && typeof ms.periodIndex === 'number') {
        const p = periods[Math.min(periods.length - 1, Math.max(0, ms.periodIndex))];
        sDateStr = formatISO(p.start);
        eDateStr = formatISO(p.end);
      }
      const sMs = parseISODate(sDateStr).getTime();
      const eMs = Math.max(sMs, parseISODate(eDateStr).getTime());

      let startIdx = -1, endIdx = -1;
      periods.forEach((p, idx) => {
        const pS = p.start.getTime();
        const pE = p.end.getTime();
        if (sMs <= pE && eMs >= pS) {
          if (startIdx === -1) startIdx = idx;
          endIdx = idx;
        }
      });
      if (startIdx === -1) {
        if (eMs < periods[0].start.getTime()) { startIdx = 0; endIdx = 0; }
        else { startIdx = periods.length - 1; endIdx = periods.length - 1; }
      }
      return { startDate: sDateStr, endDate: eDateStr, startIdx, endIdx };
    }

    function syncDataArraysToPeriods() {
      const n = state.project.numPeriods;
      state.staffRoles.forEach(r => { r.values = ensureArrayLength(r.values, n); });
      state.workerTrades.forEach(w => { w.values = ensureArrayLength(w.values, n); });
      // Milestones now use date ranges (startDate/endDate) and adapt dynamically
      if (state.project.holidayPeriodIndex >= n) state.project.holidayPeriodIndex = -1;
    }

    // =========================================================================
    // 5. METRICS & AGGREGATIONS
    // =========================================================================
    function computeMetrics(periods) {
      const n = periods.length;
      const staffTotals = Array(n).fill(0);
      const workerTotals = Array(n).fill(0);
      const cumulativeManHours = [];

      state.staffRoles.forEach(r => {
        for (let i = 0; i < n; i++) staffTotals[i] += Number(r.values[i] || 0);
      });
      state.workerTrades.forEach(w => {
        for (let i = 0; i < n; i++) workerTotals[i] += Number(w.values[i] || 0);
      });

      const hoursFactor = (Number(state.project.workDaysPerPeriod) || 15) * (Number(state.project.hoursPerDay) || 8);
      let runningHours = 0;
      let totalWorkerSum = 0;
      let activePeriodCount = 0;
      let peakWorkers = 0, peakWorkerIdx = 0;
      let peakStaff = 0, peakStaffIdx = 0;

      for (let i = 0; i < n; i++) {
        const wVal = workerTotals[i];
        const sVal = staffTotals[i];
        totalWorkerSum += wVal;
        runningHours += wVal * hoursFactor;
        cumulativeManHours.push(runningHours);
        if (!periods[i].isHoliday) activePeriodCount++;
        if (wVal > peakWorkers) { peakWorkers = wVal; peakWorkerIdx = i; }
        if (sVal > peakStaff) { peakStaff = sVal; peakStaffIdx = i; }
      }

      const avgWorkers = activePeriodCount > 0 ? Math.round(totalWorkerSum / activePeriodCount) : 0;

      // Equipment density per period
      const equipPerPeriod = Array(n).fill(0);
      let totalEquipUnits = 0;
      state.equipment.forEach(eq => {
        const qty = Number(eq.qty || 0);
        totalEquipUnits += qty;
        const eqS = parseISODate(eq.startDate);
        const eqE = parseISODate(eq.endDate);
        periods.forEach((p, idx) => {
          if (!p.isHoliday && eqS <= p.end && eqE >= p.start) {
            equipPerPeriod[idx] += qty;
          }
        });
      });

      let peakEquip = 0, peakEquipIdx = 0;
      equipPerPeriod.forEach((v, idx) => {
        if (v > peakEquip) { peakEquip = v; peakEquipIdx = idx; }
      });

      return {
        staffTotals,
        workerTotals,
        cumulativeManHours,
        totalManHours: runningHours,
        peakWorkers,
        peakWorkerIdx,
        avgWorkers,
        peakStaff,
        peakStaffIdx,
        totalEquipUnits,
        equipPerPeriod,
        peakEquip,
        peakEquipIdx
      };
    }

    // =========================================================================
    // 6. CUSTOM CHART.JS PLUGIN: HOLIDAY ZONE + MILESTONE VERTICAL PINS
    // =========================================================================
    function truncateCanvasText(ctx, text, maxW) {
      if (!text || ctx.measureText(text).width <= maxW) return text;
      const ell = '…';
      const ellW = ctx.measureText(ell).width;
      let lo = 0, hi = text.length;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (ctx.measureText(text.slice(0, mid)).width + ellW <= maxW) lo = mid;
        else hi = mid - 1;
      }
      return text.slice(0, Math.max(1, lo)).trimEnd() + ell;
    }

    function computeMilestoneLayout(ctx, chartArea, scales, periods, milestones) {
      if (!milestones || !milestones.length || !periods || !periods.length) {
        return { placed: [], laneCount: 0 };
      }
      const leftBound = chartArea ? chartArea.left : 56;
      const rightBound = chartArea ? chartArea.right : Math.max(600, (ctx.canvas?.width || 1200) - 24);
      const areaW = Math.max(240, rightBound - leftBound);
      const step = (scales && scales.x && periods.length > 1)
        ? Math.abs(scales.x.getPixelForValue(1) - scales.x.getPixelForValue(0))
        : (areaW / periods.length);

      const sortedMs = [...milestones].sort((a, b) => {
        const ra = resolveMilestoneRange(a, periods);
        const rb = resolveMilestoneRange(b, periods);
        return (ra.startIdx - rb.startIdx) || (ra.endIdx - rb.endIdx);
      });

      ctx.save();
      ctx.font = '600 9.5px Inter, sans-serif';
      const padX = 6;
      const gapX = 10;
      const maxPillW = Math.max(130, Math.min(270, areaW * 0.27));
      const lanes = []; // array of arrays of [x1, x2]
      const placed = [];

      sortedMs.forEach(ms => {
        const range = resolveMilestoneRange(ms, periods);
        const xStart = (scales && scales.x)
          ? (scales.x.getPixelForValue(range.startIdx) - step * 0.42)
          : (leftBound + (range.startIdx / periods.length) * areaW);
        const xEnd = (scales && scales.x)
          ? (scales.x.getPixelForValue(range.endIdx) + step * 0.42)
          : (leftBound + ((range.endIdx + 1) / periods.length) * areaW);

        const rawText = msLabel(ms);
        const labelText = truncateCanvasText(ctx, rawText, maxPillW - padX * 2);
        const textW = ctx.measureText(labelText).width;
        const pillW = Math.ceil(textW + padX * 2);

        let pillX = xStart + 4;
        if (pillX + pillW > rightBound - 2) {
          pillX = Math.max(leftBound + 2, rightBound - pillW - 2);
        }
        if (pillX < leftBound + 2) pillX = leftBound + 2;

        const boxL = Math.min(xStart - 5, pillX);
        const boxR = Math.max(xEnd + 2, pillX + pillW);

        let chosenLane = -1;
        for (let l = 0; l < lanes.length; l++) {
          const conflict = lanes[l].some(([a, b]) => !(boxR + gapX <= a || boxL - gapX >= b));
          if (!conflict) {
            chosenLane = l;
            break;
          }
        }
        if (chosenLane === -1) {
          chosenLane = lanes.length;
          lanes.push([]);
        }
        lanes[chosenLane].push([boxL, boxR]);

        placed.push({
          ms,
          color: ms.color || '#0ea5e9',
          xStart,
          xEnd,
          pillX,
          pillW,
          labelText,
          lane: chosenLane
        });
      });

      ctx.restore();
      return { placed, laneCount: lanes.length };
    }

    const overlayAnnotationsPlugin = {
      id: 'overlayAnnotations',
      beforeLayout(chart) {
        const periods = chart.options.plugins.overlayAnnotations?.periods || [];
        const milestones = state.milestones || [];
        if (!periods.length || !milestones.length) return;
        const estW = Math.max(520, (chart.width || 1100) - 80);
        const fakeArea = { left: 56, right: 56 + estW };
        const { laneCount } = computeMilestoneLayout(chart.ctx, fakeArea, null, periods, milestones);
        const neededTop = Math.max(22, Math.min(8, laneCount) * 22 + 14);
        if (!chart.options.layout) chart.options.layout = {};
        if (!chart.options.layout.padding || typeof chart.options.layout.padding !== 'object') {
          chart.options.layout.padding = { top: neededTop };
        } else {
          chart.options.layout.padding.top = neededTop;
        }
      },
      beforeDatasetsDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea || !scales.x) return;
        const periods = chart.options.plugins.overlayAnnotations?.periods || [];
        const step = periods.length > 1
          ? Math.abs(scales.x.getPixelForValue(1) - scales.x.getPixelForValue(0))
          : 40;

        // 1) Draw Rainy Season FIRST in very soft, low-opacity sky-blue so it stays subtle in background
        const rainyIndices = periods.map((p, idx) => p.isRainy ? idx : -1).filter(idx => idx >= 0);
        if (rainyIndices.length > 0) {
          const spans = [];
          let sStart = rainyIndices[0], prev = rainyIndices[0];
          for (let i = 1; i < rainyIndices.length; i++) {
            if (rainyIndices[i] === prev + 1) {
              prev = rainyIndices[i];
            } else {
              spans.push([sStart, prev]);
              sStart = prev = rainyIndices[i];
            }
          }
          spans.push([sStart, prev]);

          spans.forEach(([rFirst, rLast]) => {
            const xLeft = scales.x.getPixelForValue(rFirst) - step / 2;
            const xRight = scales.x.getPixelForValue(rLast) + step / 2;
            const boxW = Math.max(step, xRight - xLeft);
            const xCenter = xLeft + boxW / 2;
            ctx.save();
            ctx.fillStyle = 'rgba(14, 165, 233, 0.065)';
            ctx.fillRect(xLeft, chartArea.top, boxW, chartArea.height);
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = 'rgba(14, 165, 233, 0.28)';
            ctx.lineWidth = 1;
            ctx.strokeRect(xLeft, chartArea.top, boxW, chartArea.height);
            ctx.setLineDash([]);

            const rLabel = getRainyDisplayLabel();
            ctx.font = '600 9.5px Inter, sans-serif';
            const tw = ctx.measureText(rLabel).width;
            if (boxW >= tw + 12) {
              ctx.fillStyle = 'rgba(2, 132, 199, 0.65)';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'top';
              ctx.fillText(rLabel, xCenter, chartArea.top + 6);
            } else {
              ctx.translate(xCenter, chartArea.top + 86);
              ctx.rotate(-Math.PI / 2);
              ctx.fillStyle = 'rgba(2, 132, 199, 0.6)';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(rLabel, 0, 0);
            }
            ctx.restore();
          });
        }

        // 2) Draw Holiday Zone on top of Rainy Season with stronger red contrast
        const holIndices = periods.map((p, idx) => p.isHoliday ? idx : -1).filter(idx => idx >= 0);
        if (holIndices.length > 0) {
          const firstHol = holIndices[0];
          const lastHol = holIndices[holIndices.length - 1];
          const xLeft = scales.x.getPixelForValue(firstHol) - step / 2;
          const xRight = scales.x.getPixelForValue(lastHol) + step / 2;
          const boxW = Math.max(step, xRight - xLeft);
          const xCenter = xLeft + boxW / 2;
          ctx.save();
          ctx.fillStyle = 'rgba(239, 68, 68, 0.13)';
          ctx.fillRect(xLeft, chartArea.top, boxW, chartArea.height);
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(xLeft, chartArea.top, boxW, chartArea.height);

          ctx.translate(xCenter, chartArea.top + Math.min(96, chartArea.height * 0.42));
          ctx.rotate(-Math.PI / 2);
          ctx.fillStyle = '#dc2626';
          ctx.font = '700 10.5px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(getHolidayDisplayLabel(), 0, 0);
          ctx.restore();
        }
      },
      afterDatasetsDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea || !scales.x) return;
        const periods = chart.options.plugins.overlayAnnotations?.periods || [];
        const milestones = state.milestones || [];
        if (!periods.length || !milestones.length) return;

        const { placed, laneCount } = computeMilestoneLayout(ctx, chartArea, scales, periods, milestones);
        if (!placed.length) return;

        const laneH = 21;
        const pillH = 16;
        const padX = 6;
        const topOrigin = Math.max(4, chartArea.top - laneCount * laneH - 6);

        // Pass 1: subtle vertical dashed boundary lines & horizontal range bars (drawn behind pills)
        placed.forEach(item => {
          const pillY = topOrigin + item.lane * laneH;
          const lineY = pillY + pillH;
          const barW = Math.max(8, item.xEnd - item.xStart);

          ctx.save();
          // Vertical dashed drop line from milestone start down to x-axis
          ctx.beginPath();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = hexToRgba(item.color, 0.42);
          ctx.lineWidth = 1;
          ctx.moveTo(item.xStart, lineY);
          ctx.lineTo(item.xStart, chartArea.bottom);
          ctx.stroke();

          // Clean thin horizontal duration bar right beneath the pill
          ctx.setLineDash([]);
          ctx.fillStyle = hexToRgba(item.color, 0.72);
          ctx.fillRect(item.xStart, lineY - 1, barW, 2);

          // Small start marker diamond
          ctx.fillStyle = item.color;
          ctx.beginPath();
          ctx.moveTo(item.xStart, lineY - 3.5);
          ctx.lineTo(item.xStart + 3.5, lineY);
          ctx.lineTo(item.xStart, lineY + 3.5);
          ctx.lineTo(item.xStart - 3.5, lineY);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });

        // Pass 2: crisp non-overlapping milestone pill badges
        placed.forEach(item => {
          const pillY = topOrigin + item.lane * laneH;
          ctx.save();
          ctx.font = '600 9.5px Inter, sans-serif';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
          ctx.strokeStyle = hexToRgba(item.color, 0.78);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(item.pillX, pillY, item.pillW, pillH, 5);
          } else {
            ctx.rect(item.pillX, pillY, item.pillW, pillH);
          }
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = item.color;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.labelText, item.pillX + padX, pillY + pillH / 2 + 0.5);
          ctx.restore();
        });
      }
    };


    const valueLabelsPlugin = {
      id: 'valueLabels',
      afterDatasetsDraw(chart) {
        if (chart.canvas.id !== 'manpowerChart') return;
        const { ctx } = chart;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';

        if (currentChartMode === 'summary') {
          const wMeta = chart.getDatasetMeta(0);
          const sMeta = chart.getDatasetMeta(1);
          if (wMeta && !wMeta.hidden) {
            ctx.font = '700 10px Inter, sans-serif';
            ctx.fillStyle = '#92400e';
            wMeta.data.forEach((bar, idx) => {
              const val = chart.data.datasets[0].data[idx];
              if (val !== undefined && val !== null) {
                ctx.fillText(String(val), bar.x, bar.y - 6);
              }
            });
          }
          if (sMeta && !sMeta.hidden) {
            ctx.font = '700 10px Inter, sans-serif';
            ctx.fillStyle = '#075985';
            sMeta.data.forEach((bar, idx) => {
              const val = chart.data.datasets[1].data[idx];
              if (val !== undefined && val !== null) {
                const wBar = wMeta?.data[idx];
                let yPos = bar.y - 6;
                if (wBar && Math.abs(wBar.y - bar.y) < 14 && Math.abs(wBar.x - bar.x) < 18) {
                  yPos = bar.y - 17;
                }
                ctx.fillText(String(val), bar.x, yPos);
              }
            });
          }
        } else {
          const visibleMetas = chart.data.datasets
            .map((_, i) => chart.getDatasetMeta(i))
            .filter(m => m && !m.hidden);
          if (visibleMetas.length) {
            const count = visibleMetas[0].data.length;
            ctx.font = '700 10px Inter, sans-serif';
            ctx.fillStyle = '#0f172a';
            for (let idx = 0; idx < count; idx++) {
              let sum = 0;
              let minY = Infinity;
              let x = 0;
              visibleMetas.forEach(m => {
                const pt = m.data[idx];
                const v = Number(chart.data.datasets[m.index].data[idx] || 0);
                sum += v;
                if (pt) {
                  x = pt.x;
                  if (pt.y < minY) minY = pt.y;
                }
              });
              if (sum > 0 && minY < Infinity) {
                ctx.fillText(String(sum), x, minY - 4);
              }
            }
          }
        }
        ctx.restore();
      }
    };

    // =========================================================================
    // 7. RENDER FUNCTIONS
    // =========================================================================
    function updateRainyButtonUI() {
      const btn = document.getElementById('btnToggleRainyChart');
      const txt = document.getElementById('btnToggleRainyText');
      if (!btn || !txt) return;
      txt.textContent = getRainyButtonLabel();
      const active = !!(state.project.showRainy && state.project.rainyStartDate);
      btn.className = active
        ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition bg-sky-600 text-white border-sky-600 shadow-sm'
        : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100';
    }

    function renderMobAll() {
      applyAdminUI();
      applyStaticI18n();
      updateRainyButtonUI();
      ensureEquipCategories();
      syncCategoryDropdowns();
      syncDataArraysToPeriods();
      const periods = generatePeriods();
      const metrics = computeMetrics(periods);

      renderHeaderAndKPIs(periods, metrics);
      renderHeaderFooter();
      renderCoverPage(periods, metrics);
      renderProjectSwitchers();
      applyAdminUI();
      renderMilestoneRibbon(periods);
      if (typeof updateMobSidebarBadges === 'function') updateMobSidebarBadges(periods, metrics);
      renderManpowerCharts(periods, metrics);
      renderMatrixTable(periods, metrics);
      renderEquipmentHistogram(periods, metrics);
      renderEquipmentGantt(periods);
      warmEquipImagesCache();
      renderConfigForm(periods);

      if (window.lucide) window.lucide.createIcons();
    }



    function renderCoverPage(periods, metrics) {
      const p = state.project || {};
      const showCover = p.showCoverPage !== false;
      const coverSec = document.getElementById('printCoverSection');
      if (coverSec) {
        coverSec.style.display = showCover ? '' : 'none';
      }

      const titleVi = (p.coverTitleVi !== undefined ? p.coverTitleVi : 'HUY ĐỘNG NHÂN LỰC VÀ THIẾT BỊ').trim();
      const titleEn = (p.coverTitleEn !== undefined ? p.coverTitleEn : 'MANPOWER AND EQUIPMENT MOBILIZATION').trim();
      const titleZh = (p.coverTitleZh !== undefined ? p.coverTitleZh : '人力资源与施工设备进场计划').trim();
      const docTag = (p.coverDocTag !== undefined ? p.coverDocTag : 'HỒ SƠ BIỆN PHÁP TỔ CHỨC THI CÔNG').trim();
      const docTagEn = (p.coverDocTagEn !== undefined ? p.coverDocTagEn : 'CONSTRUCTION METHOD STATEMENT').trim();
      const docTagZh = (p.coverDocTagZh !== undefined ? p.coverDocTagZh : '施工组织设计文件').trim();
      const docCode = (p.coverDocCode !== undefined ? p.coverDocCode : 'DOC: MOB-01 • REV 00').trim();
      const issueDate = (p.coverIssueDate !== undefined ? p.coverIssueDate : '').trim();
      const subtitleCustom = (p.coverSubtitle !== undefined ? p.coverSubtitle : '').trim();

      let primaryTitle = titleVi || 'HUY ĐỘNG NHÂN LỰC VÀ THIẾT BỊ';
      let secondaryTitle = '';
      let tagText = docTag;
      let sectionBadge = 'TÀI LIỆU KỸ THUẬT DỰ ÁN';
      let subText = subtitleCustom || 'Kế hoạch huy động Ban Chỉ huy công trường, Tổ đội nhân công và Danh mục máy móc thiết bị thi công theo tiến độ dự án';

      if (currentLang === 'en') {
        primaryTitle = titleEn || 'MANPOWER AND EQUIPMENT MOBILIZATION';
        secondaryTitle = '';
        tagText = docTagEn || 'CONSTRUCTION METHOD STATEMENT';
        sectionBadge = 'TECHNICAL DOCUMENT';
        subText = subtitleCustom || 'Site Management Team, Trade Workforce & Construction Machinery Mobilization Schedule';
      } else if (currentLang === 'zh') {
        primaryTitle = titleZh || '人力资源与施工设备进场计划';
        secondaryTitle = '';
        tagText = docTagZh || '施工组织设计文件';
        sectionBadge = '项目技术文件';
        subText = subtitleCustom || '现场管理团队、施工班组及机械设备按项目进度进场配置计划';
      } else if (currentLang === 'bz') {
        primaryTitle = titleVi || 'HUY ĐỘNG NHÂN LỰC VÀ THIẾT BỊ';
        secondaryTitle = titleZh || '人力资源与施工设备进场计划';
        tagText = docTagZh && docTagZh !== docTag ? `${docTag} / ${docTagZh}` : docTag;
        sectionBadge = 'HỒ SƠ KỸ THUẬT • 技术文件';
        subText = subtitleCustom || 'Kế hoạch huy động nhân sự và thiết bị thi công theo tiến độ • 人力资源与施工设备进场配置计划';
      } else {
        // Default 'bi' (Việt - Anh)
        primaryTitle = titleVi || 'HUY ĐỘNG NHÂN LỰC VÀ THIẾT BỊ';
        secondaryTitle = titleEn || 'MANPOWER AND EQUIPMENT MOBILIZATION';
        tagText = docTagEn && docTagEn !== docTag ? `${docTag} / ${docTagEn}` : docTag;
        sectionBadge = 'HỒ SƠ KỸ THUẬT • TECHNICAL DOCUMENT';
        subText = subtitleCustom || 'Kế hoạch huy động Ban Chỉ huy, Tổ đội nhân công & Máy móc thiết bị theo tiến độ / Site Manpower & Machinery Mobilization Schedule';
      }

      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setTxt('coverDocTag', tagText);
      setTxt('coverDocCode', docCode);
      setTxt('coverSectionBadge', sectionBadge);
      setTxt('coverTitlePrimary', primaryTitle);
      const secEl = document.getElementById('coverTitleSecondary');
      if (secEl) {
        secEl.textContent = secondaryTitle;
        secEl.classList.toggle('hidden', !secondaryTitle);
      }
      setTxt('coverSubtitleText', subText);

      // Labels & Project Metadata (#2 - editable directly on Cover or in Setup)
      if (currentLang === 'en') {
        setTxt('coverLblClient', 'Client:');
        setTxt('coverLblContractor', 'Contractor:');
        setTxt('coverLblPackage', 'Package:');
        setTxt('coverLblLocation', 'Location:');
      } else if (currentLang === 'zh') {
        setTxt('coverLblClient', '业主单位:');
        setTxt('coverLblContractor', '总承包商:');
        setTxt('coverLblPackage', '合同标段:');
        setTxt('coverLblLocation', '项目地点:');
      } else if (currentLang === 'bz') {
        setTxt('coverLblClient', 'Chủ đầu tư / 业主:');
        setTxt('coverLblContractor', 'Nhà thầu / 总承包:');
        setTxt('coverLblPackage', 'Gói thầu / 标段:');
        setTxt('coverLblLocation', 'Địa điểm / 地点:');
      } else {
        setTxt('coverLblClient', 'Chủ đầu tư / Client:');
        setTxt('coverLblContractor', 'Nhà thầu / Contractor:');
        setTxt('coverLblPackage', 'Gói thầu / Package:');
        setTxt('coverLblLocation', 'Địa điểm / Location:');
      }

      const coverClient = (p.coverClient !== undefined && p.coverClient !== '' ? p.coverClient : (p.client || ''));
      const coverContractor = (p.coverContractor !== undefined && p.coverContractor !== '' ? p.coverContractor : (p.contractor || ''));
      const coverPackage = (p.coverPackage !== undefined && p.coverPackage !== '' ? p.coverPackage : (p.packageName || ''));
      const coverLocation = (p.coverLocation !== undefined && p.coverLocation !== '' ? p.coverLocation : (p.location || ''));

      setTxt('coverValClient', coverClient);
      setTxt('coverValContractor', coverContractor);
      setTxt('coverValPackage', coverPackage);
      setTxt('coverValLocation', coverLocation);

      const dateDisplay = issueDate || (periods && periods.length ? periods[0].monthKey.replace('-', '/') : '—');
      setTxt('coverIssueDate', currentLang === 'en' ? `Date: ${dateDisplay}` : currentLang === 'zh' ? `日期: ${dateDisplay}` : `Ngày lập / Date: ${dateDisplay}`);

      // Sync Setup Inputs
      const chk = document.getElementById('cfgShowCoverPage');
      if (chk) chk.checked = showCover;
      const setVal = (id, val) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = val; };
      setVal('cfgCoverTitleVi', titleVi);
      setVal('cfgCoverTitleEn', titleEn);
      setVal('cfgCoverTitleZh', titleZh);
      setVal('cfgCoverDocTag', docTag);
      setVal('cfgCoverDocTagEn', docTagEn);
      setVal('cfgCoverDocTagZh', docTagZh);
      setVal('cfgCoverDocCode', docCode);
      setVal('cfgCoverClient', p.coverClient !== undefined ? p.coverClient : '');
      setVal('cfgCoverContractor', p.coverContractor !== undefined ? p.coverContractor : '');
      setVal('cfgCoverPackage', p.coverPackage !== undefined ? p.coverPackage : '');
      setVal('cfgCoverLocation', p.coverLocation !== undefined ? p.coverLocation : '');
      setVal('cfgCoverIssueDate', issueDate);
      setVal('cfgCoverSubtitle', subtitleCustom);
    }

    function renderHeaderFooter() {
      const p = state.project;
      const hdr = document.getElementById('appHeader');
      const hdrOverlay = document.getElementById('appHeaderOverlay');
      const bgColor = p.headerBgColor || '#0b1f3a';
      const useOverlay = p.headerOverlay !== false;

      if (p.headerBgImage) {
        hdr.style.backgroundImage = `url(${p.headerBgImage})`;
        hdr.style.backgroundColor = bgColor;
        hdrOverlay.classList.toggle('hidden', !useOverlay);
      } else {
        const axGrad = getComputedStyle(document.documentElement).getPropertyValue('--ax-header-grad').trim();
        hdr.style.backgroundImage = (!p.headerBgColor && axGrad) ? axGrad : `linear-gradient(to right, ${bgColor}, #173b66)`;
        hdr.style.backgroundColor = bgColor;
        hdrOverlay.classList.add('hidden');
      }

      // Header config previews
      document.getElementById('cfgHeaderBgColor').value = bgColor;
      document.getElementById('cfgHeaderBgColorHex').textContent = bgColor;
      document.getElementById('cfgHeaderOverlay').checked = useOverlay;
      const hPrev = document.getElementById('cfgHeaderBgPreview');
      const hIcon = document.getElementById('cfgHeaderBgIcon');
      const hClr = document.getElementById('btnClearHeaderBg');
      if (p.headerBgImage) {
        hPrev.src = p.headerBgImage; hPrev.classList.remove('hidden'); hIcon.classList.add('hidden'); hClr.classList.remove('hidden');
      } else {
        hPrev.src = ''; hPrev.classList.add('hidden'); hIcon.classList.remove('hidden'); hClr.classList.add('hidden');
      }

      // Footer rendering
      const ftr = document.getElementById('appFooter');
      const fBg = p.footerBgColor || '#ffffff';
      ftr.style.backgroundColor = fBg;
      document.getElementById('cfgFooterBgColor').value = fBg;

      const leftText = p.footerLeftText !== undefined ? p.footerLeftText : 'Hệ thống Biểu đồ Huy động Nhân lực & Thiết bị — Hồ sơ Đấu thầu';
      const rightText = p.footerRightText !== undefined ? p.footerRightText : '';
      document.getElementById('footerLeftText').textContent = leftText;
      document.getElementById('footerRightText').textContent = rightText;
      document.getElementById('cfgFooterLeftText').value = leftText;
      document.getElementById('cfgFooterRightText').value = rightText;

      const flImg = document.getElementById('footerLeftImg');
      const flPrev = document.getElementById('cfgFooterLeftPreview');
      const flIcon = document.getElementById('cfgFooterLeftIcon');
      const flClr = document.getElementById('btnClearFooterLeftImg');
      if (p.footerLeftImage) {
        flImg.src = p.footerLeftImage; flImg.classList.remove('hidden');
        flPrev.src = p.footerLeftImage; flPrev.classList.remove('hidden'); flIcon.classList.add('hidden'); flClr.classList.remove('hidden');
      } else {
        flImg.src = ''; flImg.classList.add('hidden');
        flPrev.src = ''; flPrev.classList.add('hidden'); flIcon.classList.remove('hidden'); flClr.classList.add('hidden');
      }

      const frImg = document.getElementById('footerRightImg');
      const frPrev = document.getElementById('cfgFooterRightPreview');
      const frIcon = document.getElementById('cfgFooterRightIcon');
      const frClr = document.getElementById('btnClearFooterRightImg');
      if (p.footerRightImage) {
        frImg.src = p.footerRightImage; frImg.classList.remove('hidden');
        frPrev.src = p.footerRightImage; frPrev.classList.remove('hidden'); frIcon.classList.add('hidden'); frClr.classList.remove('hidden');
      } else {
        frImg.src = ''; frImg.classList.add('hidden');
        frPrev.src = ''; frPrev.classList.add('hidden'); frIcon.classList.remove('hidden'); frClr.classList.add('hidden');
      }

      // Sync print-repeating Header & Footer
      const pHdr = document.getElementById('printHeader');
      const pHdrOv = document.getElementById('printHeaderOverlay');
      if (p.headerBgImage) {
        pHdr.style.backgroundImage = `url(${p.headerBgImage})`;
        pHdr.style.backgroundColor = bgColor;
        pHdrOv.classList.toggle('hidden', !useOverlay);
      } else {
        pHdr.style.backgroundImage = `linear-gradient(to right, ${bgColor}, #173b66)`;
        pHdr.style.backgroundColor = bgColor;
        pHdrOv.classList.add('hidden');
      }
      const pFtr = document.getElementById('printFooter');
      pFtr.style.backgroundColor = fBg;
      document.getElementById('printFooterLeftText').textContent = leftText;
      document.getElementById('printFooterRightText').textContent = rightText;
      const flSize = Math.min(96, Math.max(16, Number(p.footerLeftLogoHeight) || 32));
      const frSize = Math.min(96, Math.max(16, Number(p.footerRightLogoHeight) || 32));

      flImg.style.height = flSize + 'px';
      flImg.style.maxWidth = Math.round(flSize * 5) + 'px';
      frImg.style.height = frSize + 'px';
      frImg.style.maxWidth = Math.round(frSize * 5) + 'px';

      const pflImg = document.getElementById('printFooterLeftImg');
      pflImg.style.height = flSize + 'px';
      pflImg.style.maxWidth = Math.round(flSize * 5) + 'px';
      if (p.footerLeftImage) { pflImg.src = p.footerLeftImage; pflImg.classList.remove('hidden'); }
      else { pflImg.src = ''; pflImg.classList.add('hidden'); }

      const pfrImg = document.getElementById('printFooterRightImg');
      pfrImg.style.height = frSize + 'px';
      pfrImg.style.maxWidth = Math.round(frSize * 5) + 'px';
      if (p.footerRightImage) { pfrImg.src = p.footerRightImage; pfrImg.classList.remove('hidden'); }
      else { pfrImg.src = ''; pfrImg.classList.add('hidden'); }

      // Sync size controls & print footer spacer height
      const flRange = document.getElementById('cfgFooterLeftSize');
      const flVal = document.getElementById('cfgFooterLeftSizeVal');
      if (flRange) flRange.value = String(flSize);
      if (flVal) flVal.textContent = flSize + 'px';

      const frRange = document.getElementById('cfgFooterRightSize');
      const frVal = document.getElementById('cfgFooterRightSizeVal');
      if (frRange) frRange.value = String(frSize);
      if (frVal) frVal.textContent = frSize + 'px';

      const spacerEl = document.getElementById('printFooterSpacer');
      if (spacerEl) {
        const maxLogoPx = Math.max(p.footerLeftImage ? flSize : 0, p.footerRightImage ? frSize : 0, 32);
        const spacerMm = Math.max(22, Math.round(maxLogoPx * 0.265 + 14));
        spacerEl.style.height = spacerMm + 'mm';
      }
    }

    function renderLogos() {
      const cLogo = state.project.contractorLogo || '';
      const clLogo = state.project.clientLogo || '';

      const hdrCImg = document.getElementById('hdrContractorLogoImg');
      const hdrCPh = document.getElementById('hdrContractorLogoPlaceholder');
      const cfgCImg = document.getElementById('cfgContractorLogoPreview');
      const cfgCIcon = document.getElementById('cfgContractorLogoIcon');
      const btnClrC = document.getElementById('btnClearContractorLogo');

      if (cLogo) {
        hdrCImg.src = cLogo; hdrCImg.classList.remove('hidden'); hdrCPh.classList.add('hidden');
        cfgCImg.src = cLogo; cfgCImg.classList.remove('hidden'); cfgCIcon.classList.add('hidden');
        btnClrC.classList.remove('hidden');
      } else {
        hdrCImg.src = ''; hdrCImg.classList.add('hidden'); hdrCPh.classList.remove('hidden');
        cfgCImg.src = ''; cfgCImg.classList.add('hidden'); cfgCIcon.classList.remove('hidden');
        btnClrC.classList.add('hidden');
      }

      const hdrClWrap = document.getElementById('hdrClientLogoWrap');
      const hdrClImg = document.getElementById('hdrClientLogoImg');
      const hdrClPh = document.getElementById('hdrClientLogoPlaceholder');
      const cfgClImg = document.getElementById('cfgClientLogoPreview');
      const cfgClIcon = document.getElementById('cfgClientLogoIcon');
      const btnClrCl = document.getElementById('btnClearClientLogo');

      if (clLogo) {
        hdrClImg.src = clLogo; hdrClImg.classList.remove('hidden'); hdrClPh.classList.add('hidden');
        hdrClWrap.classList.remove('no-print', 'border-dashed');
        hdrClWrap.classList.add('border-white/40');
        cfgClImg.src = clLogo; cfgClImg.classList.remove('hidden'); cfgClIcon.classList.add('hidden');
        btnClrCl.classList.remove('hidden');
      } else {
        hdrClImg.src = ''; hdrClImg.classList.add('hidden'); hdrClPh.classList.remove('hidden');
        hdrClWrap.classList.add('no-print', 'border-dashed');
        cfgClImg.src = ''; cfgClImg.classList.add('hidden'); cfgClIcon.classList.remove('hidden');
        btnClrCl.classList.add('hidden');
      }

      const pCBox = document.getElementById('printContractorLogoBox');
      const pCImg = document.getElementById('printContractorLogoImg');
      if (cLogo) { pCImg.src = cLogo; pCBox.classList.remove('hidden'); }
      else { pCImg.src = ''; pCBox.classList.add('hidden'); }

      const pClBox = document.getElementById('printClientLogoBox');
      const pClImg = document.getElementById('printClientLogoImg');
      if (clLogo) { pClImg.src = clLogo; pClBox.classList.remove('hidden'); }
      else { pClImg.src = ''; pClBox.classList.add('hidden'); }
    }

    function bindLogoUpload(inputId, fieldKey, label) {
      document.getElementById(inputId).addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const rawUrl = reader.result;
          if (file.type === 'image/svg+xml') {
            state.project[fieldKey] = rawUrl;
            if (typeof syncLogoAToB === 'function') syncLogoAToB(fieldKey, rawUrl);
            renderLogos();
            renderHeaderFooter();
            showToast(`Đã cập nhật ${label} và đồng bộ sang Mục B (nhớ bấm Lưu Cloud)`);
            return;
          }
          const img = new Image();
          img.onload = () => {
            const maxDim = fieldKey === 'headerBgImage' ? 1400 : 480;
            let w = img.width, h = img.height;
            if (w > maxDim || h > maxDim) {
              if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
              else { w = Math.round((w * maxDim) / h); h = maxDim; }
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            const outType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
            const outUrl = canvas.toDataURL(outType, 0.88);
            state.project[fieldKey] = outUrl;
            if (typeof syncLogoAToB === 'function') syncLogoAToB(fieldKey, outUrl);
            renderLogos();
            renderHeaderFooter();
            showToast(`Đã cập nhật ${label} (nhớ bấm Lưu lên Web)`);
          };
          img.onerror = () => {
            state.project[fieldKey] = rawUrl;
            renderLogos();
            renderHeaderFooter();
            showToast(`Đã cập nhật ${label}`);
          };
          img.src = rawUrl;
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      });
    }

    function renderHeaderAndKPIs(periods, metrics) {
      document.getElementById('hdrContractor').textContent = state.project.contractor;
      document.getElementById('hdrClient').textContent = state.project.client;
      document.getElementById('hdrProjectName').textContent = state.project.name;
      document.getElementById('printHdrProjectName').textContent = state.project.name;
      document.getElementById('hdrPackageName').textContent = t('packagePrefix') + state.project.packageName;
      document.getElementById('printHdrPackageName').textContent = t('packagePrefix') + state.project.packageName;
      const printLocEl = document.getElementById('printHdrLocation');
      if (printLocEl) {
        const locVal = (state.project.location || '').trim();
        printLocEl.textContent = locVal ? (t('locationPrefix') + locVal) : '';
        printLocEl.classList.toggle('hidden', !locVal);
      }
      renderLogos();

      document.getElementById('kpiManHours').textContent = metrics.totalManHours.toLocaleString('en-US');
      document.getElementById('kpiManHoursSub').textContent = `Giờ công (${state.project.workDaysPerPeriod} ngày/kỳ × ${state.project.hoursPerDay}h)`;

      document.getElementById('kpiPeakWorkers').textContent = metrics.peakWorkers.toLocaleString('en-US');
      const pW = periods[metrics.peakWorkerIdx];
      document.getElementById('kpiPeakWorkersSub').textContent = pW ? `Đạt đỉnh tại ${pW.weekLabel} (${pW.monthKey})` : '';

      document.getElementById('kpiAvgWorkers').textContent = metrics.avgWorkers.toLocaleString('en-US');
      document.getElementById('kpiPeakStaff').textContent = metrics.peakStaff.toLocaleString('en-US');
      const pS = periods[metrics.peakStaffIdx];
      document.getElementById('kpiPeakStaffSub').textContent = pS ? `Đạt đỉnh tại ${pS.weekLabel} (${pS.monthKey})` : '';

      document.getElementById('kpiTotalEquip').textContent = metrics.totalEquipUnits.toLocaleString('en-US');
      document.getElementById('kpiTotalEquipSub').textContent = `${state.equipment.length} chủng loại máy móc`;

      if (periods.length > 0) {
        const firstM = periods[0].monthKey.replace('-', '/');
        const lastM = periods[periods.length - 1].monthKey.replace('-', '/');
        document.getElementById('projectDateRangeBadge').textContent = `${firstM} — ${lastM} (${periods.length} kỳ)`;
      }

      // Insights
      const peakW = metrics.peakWorkers;
      const peakS = metrics.staffTotals[metrics.peakWorkerIdx];
      const peakPeriodStr = pW ? `${pW.weekLabel} (${pW.monthKey})` : '';
      const peakManpowerTextMap = {
        vi: `${peakW} công nhân + ${peakS} kỹ sư tại ${peakPeriodStr}`,
        bi: `${peakW} công nhân + ${peakS} kỹ sư tại ${peakPeriodStr} / ${peakW} workers + ${peakS} engineers at ${peakPeriodStr}`,
        bz: `${peakW} công nhân + ${peakS} kỹ sư tại ${peakPeriodStr} / ${peakW}名工人 + ${peakS}名工程师 (${peakPeriodStr})`,
        en: `${peakW} workers + ${peakS} engineers at ${peakPeriodStr}`,
        zh: `${peakW}名工人 + ${peakS}名工程师 (${peakPeriodStr})`
      };
      document.getElementById('insightPeakPeriod').textContent = pW
        ? (peakManpowerTextMap[currentLang] || peakManpowerTextMap.bi)
        : '—';

      const totalWorkerSum = metrics.workerTotals.reduce((a, b) => a + b, 0);
      let hsseSum = 0;
      let siteSupSum = 0;
      state.staffRoles.forEach(r => {
        const g = (r.group || '').toLowerCase();
        const n = (r.name || '').toLowerCase();
        const rowSum = r.values.reduce((a, b) => a + Number(b || 0), 0);
        if (g.includes('hsse') || g.includes('an toàn') || n.includes('hsse') || n.includes('an toàn')) {
          hsseSum += rowSum;
        } else if (g.includes('giám sát') || g.includes('mepf') || n.includes('kỹ sư xây dựng') || n.includes('mepf')) {
          siteSupSum += rowSum;
        }
      });
      const hsseRatio = hsseSum > 0 ? (totalWorkerSum / hsseSum).toFixed(1) : '0';
      const siteRatio = siteSupSum > 0 ? (totalWorkerSum / siteSupSum).toFixed(1) : '0';

      const ratioDict = {
        vi: { hsse: 'An toàn (HSSE):', site: 'Thi công (XD + MEPF):', sup: 'GS', worker: 'CN' },
        bi: { hsse: 'An toàn / Safety (HSSE):', site: 'Thi công / Site (XD+MEPF):', sup: 'GS / Sup', worker: 'CN / workers' },
        bz: { hsse: 'An toàn / 安全 (HSSE):', site: 'Thi công / 施工 (土建+机电):', sup: 'GS / 监理', worker: 'CN / 工人' },
        en: { hsse: 'Safety (HSSE):', site: 'Construction (Civil+MEPF):', sup: 'Sup', worker: 'workers' },
        zh: { hsse: '安全 (HSSE):', site: '施工 (土建+机电):', sup: '监理', worker: '工人' }
      };
      const rd = ratioDict[currentLang] || ratioDict.bi;

      document.getElementById('insightRatio').innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <span class="text-rose-700 font-semibold">${rd.hsse}</span>
          <span>1 ${rd.sup} / ~${hsseRatio} ${rd.worker}</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="text-amber-800 font-semibold">${rd.site}</span>
          <span>1 ${rd.sup} / ~${siteRatio} ${rd.worker}</span>
        </div>
      `;

      const pE = periods[metrics.peakEquipIdx];
      const equipPeriodStr = pE ? `${pE.weekLabel} (${pE.monthKey})` : '';
      const peakEquipTextMap = {
        vi: `${metrics.peakEquip} thiết bị hoạt động đồng thời tại ${equipPeriodStr}`,
        bi: `${metrics.peakEquip} thiết bị hoạt động đồng thời tại ${equipPeriodStr} / ${metrics.peakEquip} active units at ${equipPeriodStr}`,
        bz: `${metrics.peakEquip} thiết bị hoạt động đồng thời tại ${equipPeriodStr} / ${metrics.peakEquip}台设备同时运行 (${equipPeriodStr})`,
        en: `${metrics.peakEquip} active equipment units at ${equipPeriodStr}`,
        zh: `${metrics.peakEquip}台设备同时运行 (${equipPeriodStr})`
      };
      document.getElementById('insightEquipPeak').textContent = pE
        ? (peakEquipTextMap[currentLang] || peakEquipTextMap.bi)
        : '—';
    }

    function renderMilestoneRibbon(periods) {
      const el = document.getElementById('milestoneRibbon');
      if (!state.milestones.length || !periods.length) {
        el.innerHTML = '<span class="text-xs text-slate-400 italic">Chưa có mốc tiến độ nào. Nhấn "Tùy chỉnh mốc" để thêm.</span>';
        return;
      }

      const timelineStartMs = periods[0].start.getTime();
      const timelineEndMs = periods[periods.length - 1].end.getTime();
      const totalSpanMs = Math.max(86400000, timelineEndMs - timelineStartMs);
      const totalProjectDays = Math.max(1, Math.round(totalSpanMs / 86400000) + 1);

      const sorted = [...state.milestones].sort((a, b) => {
        const ra = resolveMilestoneRange(a, periods);
        const rb = resolveMilestoneRange(b, periods);
        return parseISODate(ra.startDate) - parseISODate(rb.startDate);
      });

      const dayUnit = currentLang === 'en' ? 'days' : (currentLang === 'vi' ? 'ngày' : 'ngày / days');
      const phaseWord = currentLang === 'en' ? 'Phase' : (currentLang === 'vi' ? 'GĐ' : 'GĐ');

      // Find period range label for a milestone
      const getPeriodSpanText = (sMs, eMs) => {
        let firstIdx = -1, lastIdx = -1;
        periods.forEach((p, idx) => {
          if (p.end.getTime() >= sMs && p.start.getTime() <= eMs) {
            if (firstIdx === -1) firstIdx = idx;
            lastIdx = idx;
          }
        });
        if (firstIdx === -1) return '';
        return firstIdx === lastIdx
          ? periods[firstIdx].weekLabel
          : `${periods[firstIdx].weekLabel} → ${periods[lastIdx].weekLabel}`;
      };

      // Part 1: Proportional Visual Timeline
      const axisColsHtml = periods.map(p => `
        <div class="text-center py-1.5 border-r border-slate-200/80 last:border-r-0 ${p.isHoliday ? 'bg-rose-50 text-rose-700 font-bold' : (p.isRainy ? 'bg-sky-50/70 text-sky-700' : 'text-slate-600')}">
          <div class="text-[10px] font-bold leading-tight">${p.weekLabel}</div>
          <div class="text-[9px] opacity-75 leading-tight">${p.monthKey}</div>
        </div>
      `).join('');

      const bgGridHtml = periods.map(p => `
        <div class="h-full border-r border-slate-200/50 last:border-r-0 ${p.isHoliday ? 'bg-rose-50/70' : (p.isRainy ? 'bg-sky-50/40' : '')}"></div>
      `).join('');

      const rowsHtml = sorted.map((ms, idx) => {
        const r = resolveMilestoneRange(ms, periods);
        const sMs = parseISODate(r.startDate).getTime();
        const eMs = parseISODate(r.endDate).getTime();
        const clampedStart = Math.max(timelineStartMs, Math.min(timelineEndMs, sMs));
        const clampedEnd = Math.max(clampedStart, Math.min(timelineEndMs, eMs));
        const leftPct = ((clampedStart - timelineStartMs) / totalSpanMs) * 100;
        const widthPct = Math.max(2.5, ((clampedEnd - clampedStart) / totalSpanMs) * 100);
        const durDays = Math.max(1, Math.round((eMs - sMs) / 86400000) + 1);
        const dateText = r.startDate === r.endDate
          ? formatDDMMYYYY(r.startDate)
          : `${formatDDMMYYYY(r.startDate)} → ${formatDDMMYYYY(r.endDate)}`;
        const showInside = widthPct >= 22;
        const labelRightPos = Math.min(leftPct + widthPct + 1, 74);

        return `
          <div class="ms-tl-row flex items-center gap-3 py-1.5 border-b border-slate-200/60 last:border-b-0">
            <div class="w-[30%] min-w-[210px] shrink-0 flex items-center justify-between gap-2 pr-1">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-5 h-5 rounded-md text-white text-[10px] font-extrabold flex items-center justify-center shrink-0" style="background:${ms.color}">${String(idx + 1).padStart(2, '0')}</span>
                <span class="text-xs font-bold text-slate-800 truncate" title="${escapeHtml(msLabel(ms))}">${escapeHtml(msLabel(ms))}</span>
              </div>
              <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">${durDays} ${dayUnit}</span>
            </div>
            <div class="ms-tl-track flex-1 relative h-7 bg-white rounded-md border border-slate-200/80 overflow-hidden">
              <div class="absolute inset-0 grid pointer-events-none" style="grid-template-columns: repeat(${periods.length}, minmax(0, 1fr));">
                ${bgGridHtml}
              </div>
              <div class="absolute top-1 bottom-1 rounded-md flex items-center px-2 text-[10px] font-bold text-white shadow-sm"
                style="left:${leftPct.toFixed(2)}%; width:${widthPct.toFixed(2)}%; background:${ms.color};">
                ${showInside ? `<span class="truncate drop-shadow-sm">${dateText}</span>` : ''}
              </div>
              ${!showInside ? `
                <div class="absolute top-0 bottom-0 flex items-center text-[10px] font-semibold text-slate-700 whitespace-nowrap pointer-events-none"
                  style="left:${labelRightPos.toFixed(2)}%;">
                  ${dateText}
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');

      const timelineHtml = `
        <div class="bg-slate-50/80 border border-slate-200/90 rounded-xl p-3.5 overflow-x-auto custom-scroll">
          <div class="min-w-[820px]">
            <div class="flex items-stretch gap-3 pb-2 mb-1 border-b border-slate-300/80">
              <div class="w-[30%] min-w-[210px] shrink-0 flex items-center text-[11px] font-bold text-slate-600 uppercase tracking-wide">
                ${currentLang === 'en' ? 'Milestone / Phase' : (currentLang === 'vi' ? 'Giai đoạn / Mốc tiến độ' : 'Giai đoạn / Milestone Phase')}
              </div>
              <div class="flex-1 grid rounded-md overflow-hidden border border-slate-200 bg-white" style="grid-template-columns: repeat(${periods.length}, minmax(0, 1fr));">
                ${axisColsHtml}
              </div>
            </div>
            <div class="ms-tl-rows-wrap">
              ${rowsHtml}
            </div>
          </div>
        </div>
      `;

      // Part 2: Executive Phase Infographic Cards
      const cardsHtml = `
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 print-ms-grid ${sorted.length > 9 ? 'ms-grid-4' : ''} gap-3">
          ${sorted.map((ms, idx) => {
            const r = resolveMilestoneRange(ms, periods);
            const sMs = parseISODate(r.startDate).getTime();
            const eMs = parseISODate(r.endDate).getTime();
            const durDays = Math.max(1, Math.round((eMs - sMs) / 86400000) + 1);
            const spanText = getPeriodSpanText(sMs, eMs);
            const dateText = r.startDate === r.endDate
              ? formatDDMMYYYY(r.startDate)
              : `${formatDDMMYYYY(r.startDate)} → ${formatDDMMYYYY(r.endDate)}`;
            return `
              <div class="bg-white rounded-xl border border-slate-200/90 p-3 flex items-start gap-3 border-l-4" style="border-left-color:${ms.color}">
                <div class="w-8 h-8 rounded-lg text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5" style="background:${ms.color}">
                  ${String(idx + 1).padStart(2, '0')}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">${phaseWord} ${idx + 1}</span>
                    ${spanText ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${spanText}</span>` : ''}
                  </div>
                  <div class="text-xs sm:text-sm font-bold text-slate-900 leading-snug mt-0.5">${escapeHtml(msLabel(ms))}</div>
                  <div class="flex items-center justify-between gap-2 mt-1.5 text-[11px] text-slate-500">
                    <span class="font-medium">${dateText}</span>
                    <span class="font-bold text-slate-700 shrink-0">${durDays} ${dayUnit}</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      // Part 3: Compact Timeline Summary Footer
      const summaryHtml = `
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
          <div class="flex flex-wrap items-center gap-4">
            <span><strong class="text-slate-700">${sorted.length}</strong> ${currentLang === 'en' ? 'key phases' : (currentLang === 'vi' ? 'giai đoạn chính' : 'giai đoạn / phases')}</span>
            <span>•</span>
            <span>${currentLang === 'en' ? 'Total span:' : (currentLang === 'vi' ? 'Tổng thời gian:' : 'Tổng thời gian / Total span:')} <strong class="text-slate-700">${totalProjectDays} ${dayUnit}</strong> (${periods.length} ${currentLang === 'en' ? 'periods' : 'kỳ'})</span>
          </div>
          <div class="flex items-center gap-3">
            <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-rose-200 border border-rose-300 inline-block"></span> ${currentLang === 'en' ? 'Holiday' : 'Nghỉ lễ / Holiday'}</span>
            <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-sky-100 border border-sky-200 inline-block"></span> ${currentLang === 'en' ? 'Rainy season' : 'Mùa mưa / Rainy'}</span>
          </div>
        </div>
      `;

      el.innerHTML = timelineHtml + cardsHtml + summaryHtml;
    }

    function renderManpowerCharts(periods, metrics) {
      if (typeof Chart === 'undefined') return;
      const ctx = document.getElementById('manpowerChart').getContext('2d');
      if (manpowerChartInstance) manpowerChartInstance.destroy();

      const labels = periods.map(p => [p.weekLabel, p.monthKey]);
      let datasets = [];
      let stackedX = false;
      let stackedY = false;
      let showRightAxis = false;

      if (currentChartMode === 'summary') {
        showRightAxis = false;
        datasets = [
          {
            type: 'bar',
            label: t('dsWorkers'),
            data: metrics.workerTotals,
            backgroundColor: periods.map(p => p.isHoliday ? 'rgba(239,68,68,0.35)' : 'rgba(245, 158, 11, 0.85)'),
            borderColor: periods.map(p => p.isHoliday ? '#ef4444' : '#d97706'),
            borderWidth: 1,
            borderRadius: 5,
            yAxisID: 'y',
            order: 3
          },
          {
            type: 'bar',
            label: t('dsStaff'),
            data: metrics.staffTotals,
            backgroundColor: periods.map(p => p.isHoliday ? 'rgba(15,41,66,0.35)' : 'rgba(14, 165, 233, 0.88)'),
            borderColor: '#0284c7',
            borderWidth: 1,
            borderRadius: 5,
            yAxisID: 'y',
            order: 4
          },
          {
            type: 'line',
            label: currentLang === 'en' ? 'Workers Trend Line' : currentLang === 'vi' ? 'Đường nối Công nhân' : 'Đường nối CN / Workers Line',
            hideLegend: true,
            data: metrics.workerTotals,
            borderColor: '#b45309',
            backgroundColor: '#b45309',
            borderWidth: 2,
            pointRadius: 3.5,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#b45309',
            pointBorderWidth: 2,
            tension: 0.2,
            fill: false,
            yAxisID: 'y',
            order: 1
          },
          {
            type: 'line',
            label: currentLang === 'en' ? 'Staff Trend Line' : currentLang === 'vi' ? 'Đường nối Kỹ sư' : 'Đường nối KS / Staff Line',
            hideLegend: true,
            data: metrics.staffTotals,
            borderColor: '#0369a1',
            backgroundColor: '#0369a1',
            borderWidth: 2,
            pointRadius: 3.5,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#0369a1',
            pointBorderWidth: 2,
            tension: 0.2,
            fill: false,
            yAxisID: 'y',
            order: 2
          }
        ];
      } else if (currentChartMode === 'workers') {
        stackedX = true;
        stackedY = true;
        datasets = state.workerTrades.map((w, idx) => ({
          type: 'bar',
          label: roleNamePlain(w),
          data: w.values,
          backgroundColor: TRADE_COLORS[idx % TRADE_COLORS.length],
          borderRadius: 2
        }));
      } else {
        stackedX = true;
        stackedY = true;
        const grouped = {};
        state.staffRoles.forEach(r => {
          if (!grouped[r.group]) grouped[r.group] = Array(periods.length).fill(0);
          r.values.forEach((v, i) => { grouped[r.group][i] += Number(v || 0); });
        });
        datasets = Object.keys(grouped).map((grp, idx) => ({
          type: 'bar',
          label: roleGroupDisplay(grp),
          data: grouped[grp],
          backgroundColor: STAFF_GROUP_COLORS[grp] || TRADE_COLORS[idx % TRADE_COLORS.length],
          borderRadius: 2
        }));
      }

      manpowerChartInstance = new Chart(ctx, {
        type: 'bar',
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { top: 10 } },
          interaction: { mode: 'index', intersect: false },
          plugins: {
            overlayAnnotations: { periods },
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 12,
                font: { size: 11, weight: '600' },
                padding: 14,
                filter: (legendItem, data) => !data.datasets[legendItem.datasetIndex]?.hideLegend
              }
            },
            tooltip: {
              backgroundColor: 'rgba(15, 23, 42, 0.94)',
              padding: 10,
              titleFont: { size: 12, weight: 'bold' },
              bodyFont: { size: 11 },
              callbacks: {
                title(items) {
                  const idx = items[0].dataIndex;
                  const p = periods[idx];
                  const ms = state.milestones.filter(m => { const r = resolveMilestoneRange(m, periods); return idx >= r.startIdx && idx <= r.endIdx; }).map(m => msLabel(m));
                  let title = `${p.weekLabel} (${formatDDMM(p.start)} - ${formatDDMM(p.end)}/${p.start.getFullYear()})`;
                  if (p.isHoliday) title += ` — ${getHolidayDisplayLabel()}`;
                  if (p.isRainy) title += ` — ${getRainyDisplayLabel()}`;
                  if (ms.length) title += ` | ${currentLang === 'en' ? 'Milestone' : currentLang === 'zh' ? '节点' : 'Mốc'}: ${ms.join(', ')}`;
                  return title;
                },
                label(ctxItem) {
                  const val = ctxItem.parsed.y;
                  if (ctxItem.dataset.yAxisID === 'y1') {
                    return ` ${ctxItem.dataset.label}: ${val.toLocaleString('en-US')} giờ`;
                  }
                  return ` ${ctxItem.dataset.label}: ${val} người`;
                }
              }
            }
          },
          scales: {
            x: {
              stacked: stackedX,
              grid: { display: false },
              ticks: { font: { size: 10 }, maxRotation: 0 }
            },
            y: {
              stacked: stackedY,
              beginAtZero: true,
              grace: '14%',
              title: { display: true, text: t('yAxisStaffWorker'), font: { size: 11, weight: '600' } },
              grid: { color: '#f1f5f9' }
            },
            y1: {
              display: showRightAxis,
              position: 'right',
              beginAtZero: true,
              grid: { drawOnChartArea: false },
              title: { display: true, text: 'Lũy kế giờ công', font: { size: 11, weight: '600' } },
              ticks: {
                font: { size: 10 },
                callback: v => v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v
              }
            }
          }
        },
        plugins: [overlayAnnotationsPlugin, valueLabelsPlugin]
      });

    }

    // =========================================================================
    // 8. RENDER INTERACTIVE MATRIX & HEATMAP TABLE
    // =========================================================================
    function getHeatColor(val, maxVal, isStaff) {
      if (!val || val <= 0) return 'background: transparent; color: #94a3b8;';
      const ratio = Math.min(1, val / Math.max(1, maxVal));
      if (isStaff) {
        const alpha = (0.12 + ratio * 0.45).toFixed(2);
        return `background: rgba(14, 165, 233, ${alpha}); color: ${ratio > 0.65 ? '#0c4a6e' : '#0369a1'};`;
      }
      const alpha = (0.12 + ratio * 0.52).toFixed(2);
      return `background: rgba(245, 158, 11, ${alpha}); color: ${ratio > 0.65 ? '#78350f' : '#92400e'};`;
    }

    function renderMatrixTable(periods, metrics) {
      const table = document.getElementById('matrixTable');
      const maxStaffCell = Math.max(1, ...state.staffRoles.flatMap(r => r.values));
      const maxWorkerCell = Math.max(1, ...state.workerTrades.flatMap(w => w.values));

      let html = `
        <thead>
          <tr class="bg-[#0b1f3a] text-white">
            <th class="sticky-col-header bg-[#0b1f3a] px-3 py-2.5 min-w-[230px] border-r border-slate-700">${t("matrixColRole")}</th>
            ${periods.map(p => `
              <th class="px-1.5 py-2 text-center border-r border-slate-700/60 min-w-[54px] ${p.isHoliday ? 'bg-rose-700' : ''}">
                <div class="font-bold text-[11px]">${p.weekLabel}</div>
                <div class="text-[10px] text-sky-200 font-normal">${p.dateLabel}</div>
              </th>
            `).join('')}
            <th class="admin-only no-print px-2 py-2 text-center min-w-[56px] ${!isAdmin ? 'hidden' : ''}">Xóa</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200">
          <!-- SUMMARY ROW A: KỸ SƯ -->
          <tr class="bg-sky-50 font-bold text-sky-900">
            <td class="sticky-col bg-sky-50 px-3 py-2 border-r border-slate-200">${t("matrixRowStaff")}</td>
            ${metrics.staffTotals.map((v, i) => `
              <td class="text-center py-2 border-r border-slate-200 ${periods[i].isHoliday ? 'holiday-hatch text-rose-700' : ''}">${v}</td>
            `).join('')}
            <td class="admin-only no-print ${!isAdmin ? 'hidden' : ''}"></td>
          </tr>
      `;

      const staffLen = state.staffRoles.length;
      state.staffRoles.forEach((role, rIdx) => {
        html += `
          <tr class="hover:bg-slate-50">
            <td class="sticky-col px-3 py-1.5 border-r border-slate-200">
              <div class="flex items-start gap-2">
                <div class="admin-only no-print ${!isAdmin ? 'hidden' : 'flex'} flex-col items-center gap-0.5 pt-0.5 shrink-0">
                  <input type="number" min="1" max="${staffLen}" value="${rIdx + 1}" title="Nhập số thứ tự mới (1–${staffLen})"
                    onchange="moveManpowerRoleTo('staff', ${rIdx}, this.value)" onclick="event.stopPropagation()"
                    class="w-8 px-1 py-0.5 text-center text-[10px] font-bold text-sky-800 bg-sky-50 border border-sky-200 rounded focus:outline-none focus:ring-1 focus:ring-sky-500 tabular-nums" />
                  <div class="flex items-center gap-0.5">
                    <button type="button" onclick="moveManpowerRole('staff', ${rIdx}, -1)" ${rIdx === 0 ? 'disabled' : ''} title="Đưa lên trên"
                      class="w-4 h-4 flex items-center justify-center rounded bg-slate-100 hover:bg-sky-100 text-slate-600 hover:text-sky-700 disabled:opacity-30 text-[9px] leading-none">▲</button>
                    <button type="button" onclick="moveManpowerRole('staff', ${rIdx}, 1)" ${rIdx === staffLen - 1 ? 'disabled' : ''} title="Đưa xuống dưới"
                      class="w-4 h-4 flex items-center justify-center rounded bg-slate-100 hover:bg-sky-100 text-slate-600 hover:text-sky-700 disabled:opacity-30 text-[9px] leading-none">▼</button>
                  </div>
                </div>
                <div class="min-w-0 flex-1" ${Array.isArray(role.orgMembers) && role.orgMembers.length ? `title="Đồng bộ từ Phân hệ 1 (${role.orgMembers.length} NS): ${escapeHtml(role.orgMembers.join(', '))}"` : ''}>
                  <div class="font-semibold text-slate-800 leading-snug flex items-center gap-1.5 flex-wrap">
                    <span>${escapeHtml(roleNameParts(role)[0])}</span>
                    ${role.orgSynced && role.orgCount > 1 ? `<span class="no-print inline-flex items-center px-1.5 py-0 rounded bg-sky-100 text-sky-700 text-[9.5px] font-bold">×${role.orgCount}</span>` : ''}
                  </div>
                  ${roleNameParts(role)[1] ? `<div class="text-[11px] font-medium text-sky-700 leading-snug">${escapeHtml(roleNameParts(role)[1])}</div>` : ''}
                  <div class="text-[10px] text-slate-400">${escapeHtml(roleGroupDisplay(role.group))}</div>
                </div>
              </div>
            </td>
            ${role.values.map((val, pIdx) => `
              <td class="p-0.5 text-center border-r border-slate-100 ${periods[pIdx].isHoliday ? 'holiday-hatch' : (periods[pIdx].isRainy ? 'rainy-hatch' : '')}" style="${periods[pIdx].isHoliday ? '' : getHeatColor(val, maxStaffCell, true)}">
                <input type="number" min="0" value="${val}"
                  data-kind="staff" data-row="${rIdx}" data-col="${pIdx}"
                  ${!isAdmin ? "disabled" : ""} class="matrix-input" aria-label="${escapeHtml(roleNamePlain(role))} ${periods[pIdx].weekLabel}" />
              </td>
            `).join('')}
            <td class="admin-only no-print text-center ${!isAdmin ? 'hidden' : ''}">
              <button type="button" data-delrole="staff:${role.id}" class="text-slate-400 hover:text-rose-600 p-1" title="Xóa dòng">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </td>
          </tr>
        `;
      });

      // SUMMARY ROW B: CÔNG NHÂN
      html += `
          <tr class="bg-amber-50 font-bold text-amber-900">
            <td class="sticky-col bg-amber-50 px-3 py-2 border-r border-slate-200">${t("matrixRowWorkers")}</td>
            ${metrics.workerTotals.map((v, i) => `
              <td class="text-center py-2 border-r border-slate-200 ${periods[i].isHoliday ? 'holiday-hatch text-rose-700' : ''}">${v}</td>
            `).join('')}
            <td class="admin-only no-print ${!isAdmin ? 'hidden' : ''}"></td>
          </tr>
      `;

      const workerLen = state.workerTrades.length;
      state.workerTrades.forEach((trade, wIdx) => {
        html += `
          <tr class="hover:bg-slate-50">
            <td class="sticky-col px-3 py-1.5 border-r border-slate-200">
              <div class="flex items-start gap-2">
                <div class="admin-only no-print ${!isAdmin ? 'hidden' : 'flex'} flex-col items-center gap-0.5 pt-0.5 shrink-0">
                  <input type="number" min="1" max="${workerLen}" value="${wIdx + 1}" title="Nhập số thứ tự mới (1–${workerLen})"
                    onchange="moveManpowerRoleTo('worker', ${wIdx}, this.value)" onclick="event.stopPropagation()"
                    class="w-8 px-1 py-0.5 text-center text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded focus:outline-none focus:ring-1 focus:ring-amber-500 tabular-nums" />
                  <div class="flex items-center gap-0.5">
                    <button type="button" onclick="moveManpowerRole('worker', ${wIdx}, -1)" ${wIdx === 0 ? 'disabled' : ''} title="Đưa lên trên"
                      class="w-4 h-4 flex items-center justify-center rounded bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-700 disabled:opacity-30 text-[9px] leading-none">▲</button>
                    <button type="button" onclick="moveManpowerRole('worker', ${wIdx}, 1)" ${wIdx === workerLen - 1 ? 'disabled' : ''} title="Đưa xuống dưới"
                      class="w-4 h-4 flex items-center justify-center rounded bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-700 disabled:opacity-30 text-[9px] leading-none">▼</button>
                  </div>
                </div>
                <div class="min-w-0 flex-1">
                  <div class="font-semibold text-slate-800 leading-snug">${escapeHtml(roleNameParts(trade)[0])}</div>
                  ${roleNameParts(trade)[1] ? `<div class="text-[11px] font-medium text-amber-700 leading-snug">${escapeHtml(roleNameParts(trade)[1])}</div>` : ''}
                </div>
              </div>
            </td>
            ${trade.values.map((val, pIdx) => `
              <td class="p-0.5 text-center border-r border-slate-100 ${periods[pIdx].isHoliday ? 'holiday-hatch' : (periods[pIdx].isRainy ? 'rainy-hatch' : '')}" style="${periods[pIdx].isHoliday ? '' : getHeatColor(val, maxWorkerCell, false)}">
                <input type="number" min="0" value="${val}"
                  data-kind="worker" data-row="${wIdx}" data-col="${pIdx}"
                  ${!isAdmin ? "disabled" : ""} class="matrix-input" aria-label="${escapeHtml(roleNamePlain(trade))} ${periods[pIdx].weekLabel}" />
              </td>
            `).join('')}
            <td class="admin-only no-print text-center ${!isAdmin ? 'hidden' : ''}">
              <button type="button" data-delrole="worker:${trade.id}" class="text-slate-400 hover:text-rose-600 p-1" title="Xóa dòng">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </td>
          </tr>
        `;
      });

      html += '</tbody>';
      table.innerHTML = html;
      if (typeof updateMatrixOrgSyncBadge === 'function') updateMatrixOrgSyncBadge();
    }

    // =========================================================================
    // 9. RENDER EQUIPMENT HISTOGRAM & VIVID GANTT
    // =========================================================================
    function renderEquipmentHistogram(periods, metrics) {
      // Category legend chips
      ensureEquipCategories();
      const legEl = document.getElementById('equipCategoryLegend');
      legEl.innerHTML = state.equipCategories.map(raw => {
        const c = getCategoryInfo(raw.id);
        return `
          <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-medium" style="background:${c.bg}; color:${c.text}">
            <span class="w-2 h-2 rounded-full" style="background:${c.color}"></span>
            ${escapeHtml(catLabel(c.id))}
          </span>
        `;
      }).join('');

      if (typeof Chart === 'undefined') return;
      const ctx = document.getElementById('equipmentHistogramChart').getContext('2d');
      if (equipHistChartInstance) equipHistChartInstance.destroy();

      equipHistChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: periods.map(p => [p.weekLabel, p.monthKey]),
          datasets: [{
            label: 'Tổng thiết bị hoạt động',
            data: metrics.equipPerPeriod,
            backgroundColor: periods.map(p => p.isHoliday ? 'rgba(239,68,68,0.25)' : 'rgba(14, 165, 233, 0.85)'),
            borderColor: '#0284c7',
            borderWidth: 1,
            borderRadius: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            overlayAnnotations: { periods },
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: c => ` ${c.parsed.y} thiết bị trên công trường`
              }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 0 } },
            y: { beginAtZero: true, title: { display: true, text: t('yAxisEquip'), font: { size: 11 } }, grid: { color: '#f1f5f9' } }
          }
        },
        plugins: [overlayAnnotationsPlugin]
      });
    }

    function renderEquipmentGantt(periods) {
      const container = document.getElementById('ganttContainer');
      const catFilter = document.getElementById('equipCategoryFilter').value;
      const searchQ = (document.getElementById('equipSearchInput').value || '').trim().toLowerCase();

      const filtered = state.equipment.filter(eq => {
        if (catFilter !== 'all' && eq.category !== catFilter) return false;
        if (searchQ && ![eq.name, eqNameEn(eq), eqNameZh(eq)].some(n => (n || '').toLowerCase().includes(searchQ))) return false;
        return true;
      });

      if (!periods.length) {
        container.innerHTML = '';
        return;
      }

      const timelineStartMs = periods[0].start.getTime();
      const timelineEndMs = periods[periods.length - 1].end.getTime();
      const totalSpanMs = Math.max(1, timelineEndMs - timelineStartMs);

      const holIndices = periods.map((p, i) => p.isHoliday ? i : -1).filter(i => i >= 0);
      const holidayIdx = holIndices.length ? holIndices[0] : -1;
      const holidayLeftPct = holidayIdx >= 0 ? (holidayIdx / periods.length) * 100 : -1;
      const holidayWidthPct = holIndices.length ? (holIndices.length / periods.length) * 100 : 0;

      let html = `
        <table class="w-full border-collapse table-fixed">
          <thead class="table-header-group">
            <tr class="bg-[#0b1f3a] text-white text-xs font-semibold border-b border-slate-700">
              <th class="w-[34%] px-3 py-2.5 text-left border-r border-slate-700">
                <div class="flex items-center justify-between">
                  <span>${t("ganttColEquip")}</span>
                  <span class="text-sky-200 font-normal">${t("ganttColTimeQty")}</span>
                </div>
              </th>
              <th class="w-[66%] p-0 text-center">
                <div class="grid" style="grid-template-columns: repeat(${periods.length}, minmax(0, 1fr));">
                  ${periods.map(p => `
                    <div class="text-center py-1.5 border-r border-slate-700/50 ${p.isHoliday ? 'bg-rose-700' : ''}">
                      <div class="text-[10px] font-bold leading-tight">${p.weekLabel.replace('W', '')}</div>
                      <div class="text-[9px] text-sky-200 leading-tight font-normal">${p.dateLabel}</div>
                    </div>
                  `).join('')}
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
      `;

      if (!filtered.length) {
        html += `<tr><td colspan="2" class="p-8 text-center text-sm text-slate-400">Không tìm thấy thiết bị phù hợp với bộ lọc.</td></tr></tbody></table>`;
        container.innerHTML = html;
        return;
      }

      filtered.forEach((eq, idx) => {
        const cat = getCategoryInfo(eq.category);
        const eqStartMs = Math.max(timelineStartMs, parseISODate(eq.startDate).getTime());
        const eqEndMs = Math.min(timelineEndMs, parseISODate(eq.endDate).getTime());
        const isVisible = eqEndMs >= timelineStartMs && eqStartMs <= timelineEndMs;

        const leftPct = isVisible ? ((eqStartMs - timelineStartMs) / totalSpanMs) * 100 : 0;
        const widthPct = isVisible ? Math.max(2.5, ((eqEndMs - eqStartMs) / totalSpanMs) * 100) : 0;
        const qtyDisplay = eq.qtyLabel || String(eq.qty);

        html += `
          <tr data-eq-row-id="${eq.id}" class="print-avoid-break border-b border-slate-100 hover:bg-slate-50/80 text-xs transition-colors">
            <td class="w-[34%] px-3 py-1.5 border-r border-slate-200 align-middle">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="flex flex-col items-center gap-0.5 shrink-0">
                    <span class="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0" style="background:${cat.bg}; color:${cat.text}">${idx + 1}</span>
                    <div class="admin-only no-print ${!isAdmin ? 'hidden' : ''} inline-flex items-center gap-0.5">
                      <button type="button" onclick="moveEquipmentRow('${eq.id}', -1)" ${idx === 0 ? 'disabled' : ''} class="px-0.5 py-0.5 rounded text-[9px] leading-none text-slate-400 hover:text-sky-700 hover:bg-sky-100 disabled:opacity-25 disabled:pointer-events-none cursor-pointer" title="Di chuyển lên">▲</button>
                      <button type="button" onclick="moveEquipmentRow('${eq.id}', 1)" ${idx === filtered.length - 1 ? 'disabled' : ''} class="px-0.5 py-0.5 rounded text-[9px] leading-none text-slate-400 hover:text-sky-700 hover:bg-sky-100 disabled:opacity-25 disabled:pointer-events-none cursor-pointer" title="Di chuyển xuống">▼</button>
                    </div>
                  </div>
                  <img src="${getEquipImageSrc(eq)}" alt="${escapeHtml(eqNamePlain(eq))}" loading="eager" decoding="sync"
                    class="w-12 h-9 object-contain rounded-md bg-white border border-slate-200 p-0.5 shrink-0 shadow-sm" />
                  <div class="min-w-0">
                    <div class="font-semibold text-slate-800 leading-snug break-words" title="${escapeHtml(eqNamePlain(eq))}">${escapeHtml(eqNameParts(eq)[0])}</div>
                    ${eqNameParts(eq)[1] ? `<div class="text-[11px] font-medium text-slate-500 leading-snug break-words">${escapeHtml(eqNameParts(eq)[1])}</div>` : ''}
                    <div class="text-[10px] text-slate-400">${formatDDMMYYYY(eq.startDate)} → ${formatDDMMYYYY(eq.endDate)}</div>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <span class="px-2 py-0.5 rounded-full font-bold text-[11px]" style="background:${cat.bg}; color:${cat.text}">${qtyDisplay}</span>
                  <button type="button" data-editeq="${eq.id}" class="admin-only no-print ${!isAdmin ? 'hidden' : ''} text-slate-400 hover:text-sky-600 p-0.5" title="Sửa">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                  </button>
                  <button type="button" data-deleq="${eq.id}" class="admin-only no-print ${!isAdmin ? 'hidden' : ''} text-slate-400 hover:text-rose-600 p-0.5" title="Xóa">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>
            </td>
            <td class="w-[66%] p-0 align-middle relative h-12">
              <div class="relative w-full h-12 flex items-center">
                <div class="absolute inset-0 grid pointer-events-none" style="grid-template-columns: repeat(${periods.length}, minmax(0, 1fr));">
                  ${periods.map(p => `<div class="border-r border-slate-100 h-full ${(!p.isHoliday && p.isRainy) ? 'rainy-hatch' : ''}"></div>`).join('')}
                </div>
                ${holidayIdx >= 0 ? `<div class="absolute top-0 bottom-0 holiday-hatch border-x border-rose-300/60 pointer-events-none z-10" style="left:${holidayLeftPct}%; width:${holidayWidthPct}%;"></div>` : ''}
                ${isVisible ? `
                  <div class="gantt-bar absolute h-6 rounded-full flex items-center justify-between px-2.5 text-white font-semibold text-[10px] shadow-sm cursor-pointer z-0"
                       data-editeq="${eq.id}"
                       title="${escapeHtml(eqNamePlain(eq))} | SL: ${qtyDisplay} | ${formatDDMMYYYY(eq.startDate)} - ${formatDDMMYYYY(eq.endDate)}"
                       style="left:${leftPct}%; width:${widthPct}%; background: linear-gradient(90deg, ${cat.color}, ${cat.color}dd);">
                    <span class="truncate">${qtyDisplay} ${t("ganttUnit")}</span>
                    <span class="hidden sm:inline opacity-85 text-[9px] truncate ml-1">${catLabel(eq.category)}</span>
                  </div>
                ` : `<span class="text-[10px] text-slate-400 italic pl-3">Ngoài khung thời gian dự án</span>`}
              </div>
            </td>
          </tr>
        `;
      });

      html += `</tbody></table>`;
      container.innerHTML = html;
    }

    function moveEquipmentRow(eqId, delta) {
      if (typeof requireAdminAccess === 'function' && !requireAdminAccess()) return;
      if (!state || !Array.isArray(state.equipment) || state.equipment.length < 2) return;

      const catFilter = document.getElementById('equipCategoryFilter')?.value || 'all';
      const searchQ = (document.getElementById('equipSearchInput')?.value || '').trim().toLowerCase();

      const filtered = state.equipment.filter(eq => {
        if (catFilter !== 'all' && eq.category !== catFilter) return false;
        if (searchQ && ![eq.name, eqNameEn(eq), eqNameZh(eq)].some(n => (n || '').toLowerCase().includes(searchQ))) return false;
        return true;
      });

      const visIdx = filtered.findIndex(eq => eq.id === eqId);
      const targetVisIdx = visIdx + Number(delta || 0);
      if (visIdx < 0 || targetVisIdx < 0 || targetVisIdx >= filtered.length) return;

      const targetId = filtered[targetVisIdx].id;
      const idxA = state.equipment.findIndex(eq => eq.id === eqId);
      const idxB = state.equipment.findIndex(eq => eq.id === targetId);
      if (idxA < 0 || idxB < 0 || idxA === idxB) return;

      const tmp = state.equipment[idxA];
      state.equipment[idxA] = state.equipment[idxB];
      state.equipment[idxB] = tmp;

      if (typeof saveStateLocal === 'function') {
        try { saveStateLocal(); } catch (e) {}
      }
      if (typeof renderMobAll === 'function') renderMobAll();

      setTimeout(() => {
        const movedRow = document.querySelector(`tr[data-eq-row-id="${eqId}"]`);
        if (movedRow) {
          movedRow.classList.add('bg-sky-100/70');
          setTimeout(() => movedRow.classList.remove('bg-sky-100/70'), 900);
        }
      }, 20);
    }

    // =========================================================================
    // 10. RENDER CONFIG TAB
    // =========================================================================
    function renderConfigForm(periods) {
      renderEquipCategoryConfig();
      document.getElementById('cfgProjectName').value = state.project.name;
      document.getElementById('cfgPackageName').value = state.project.packageName;
      document.getElementById('cfgProjectLocation').value = state.project.location || '';
      document.getElementById('cfgContractor').value = state.project.contractor;
      document.getElementById('cfgClient').value = state.project.client;
      document.getElementById('cfgStartDate').value = state.project.startDate;
      document.getElementById('cfgNumPeriods').value = state.project.numPeriods;
      document.getElementById('cfgNumPeriodsVal').textContent = state.project.numPeriods;
      document.getElementById('cfgHolidayLabel').value = state.project.holidayLabel;
      document.getElementById('cfgWorkDays').value = state.project.workDaysPerPeriod;

      document.getElementById('cfgHolidayStart').value = state.project.holidayStartDate || '';
      document.getElementById('cfgHolidayEnd').value = state.project.holidayEndDate || state.project.holidayStartDate || '';
      updateHolidayPeriodPreviewBadge();

      document.getElementById('cfgShowRainy').checked = !!state.project.showRainy;
      document.getElementById('cfgRainyStart').value = state.project.rainyStartDate || '';
      document.getElementById('cfgRainyEnd').value = state.project.rainyEndDate || state.project.rainyStartDate || '';
      document.getElementById('cfgRainyLabel').value = state.project.rainyLabel || '';
      updateRainyPeriodPreviewBadge();

      if (periods.length) {
        if (!document.getElementById('newMsStart').value) document.getElementById('newMsStart').value = formatISO(periods[0].start);
        if (!document.getElementById('newMsEnd').value) document.getElementById('newMsEnd').value = formatISO(periods[Math.min(3, periods.length - 1)].end);
      }

      const msListEl = document.getElementById('milestoneConfigList');
      const sorted = [...state.milestones].sort((a, b) => {
        const ra = resolveMilestoneRange(a, periods);
        const rb = resolveMilestoneRange(b, periods);
        return parseISODate(ra.startDate) - parseISODate(rb.startDate);
      });
      if (!sorted.length) {
        msListEl.innerHTML = '<div class="text-xs text-slate-400 italic py-4 text-center">Chưa có mốc tiến độ nào.</div>';
      } else {
        msListEl.innerHTML = sorted.map(ms => {
          const r = resolveMilestoneRange(ms, periods);
          return `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200/80 text-xs">
              <div class="flex items-start gap-2 min-w-0 flex-1">
                <span class="w-3 h-3 rounded-full shrink-0 mt-1.5" style="background:${ms.color}"></span>
                <div class="flex flex-col gap-0.5 min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="text-[9px] font-bold text-slate-400 w-5 shrink-0">VI</span>
                    <input type="text" value="${escapeHtml(ms.label)}" data-mslabel="${ms.id}" placeholder="Tên tiếng Việt..."
                      class="font-bold text-slate-800 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-sky-500 focus:bg-white focus:outline-none px-1 py-0.5 min-w-0 flex-1" />
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-[9px] font-bold text-slate-400 w-5 shrink-0">EN</span>
                    <input type="text" value="${escapeHtml(msLabelEn(ms))}" data-mslabelen="${ms.id}" placeholder="English name..."
                      class="text-slate-600 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-sky-500 focus:bg-white focus:outline-none px-1 py-0.5 min-w-0 flex-1" />
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-[9px] font-bold text-slate-400 w-5 shrink-0">中文</span>
                    <input type="text" value="${escapeHtml(msLabelZh(ms))}" data-mslabelzh="${ms.id}" placeholder="中文名称..."
                      class="text-slate-600 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-sky-500 focus:bg-white focus:outline-none px-1 py-0.5 min-w-0 flex-1" />
                  </div>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <input type="date" value="${r.startDate}" data-msstart="${ms.id}" class="bg-white border border-slate-200 rounded px-1.5 py-1 text-[11px]" />
                <span class="text-slate-400">→</span>
                <input type="date" value="${r.endDate}" data-msend="${ms.id}" class="bg-white border border-slate-200 rounded px-1.5 py-1 text-[11px]" />
                <button type="button" data-delms="${ms.id}" class="text-slate-400 hover:text-rose-600 p-1" title="Xóa mốc">
                  <i data-lucide="x" class="w-4 h-4"></i>
                </button>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // =========================================================================
    // 11. INTERACTIONS & EVENT HANDLERS
    // =========================================================================
    function showToast(msg, isError = false) {
      const t = document.getElementById('toast');
      if (!t) return;
      document.getElementById('toastMsg').textContent = msg;
      t.style.background = isError ? '#be123c' : '';
      t.classList.remove('hidden');
      t.classList.add('flex');
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => {
        t.classList.add('hidden');
        t.classList.remove('flex');
      }, isError ? 4200 : 3000);
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function toggleMobSidebar(forceClose = false) {
      const sb = document.getElementById('mob-left-sidebar');
      const bd = document.getElementById('mob-sidebar-backdrop');
      if (!sb || !bd) return;
      const shouldOpen = forceClose ? false : sb.classList.contains('-translate-x-full');
      sb.classList.toggle('-translate-x-full', !shouldOpen);
      bd.classList.toggle('hidden', !shouldOpen);
    }

    function updateMobSidebarBadges(periods, metrics) {
      const ov = document.getElementById('mob-badge-overview');
      const mx = document.getElementById('mob-badge-matrix');
      const eq = document.getElementById('mob-badge-equip');
      if (ov && periods) ov.textContent = periods.length + ' kỳ';
      if (mx && state) mx.textContent = String((state.staffRoles?.length || 0) + (state.workerTrades?.length || 0));
      if (eq && state) {
        const totalQty = (state.equipment || []).reduce((s, e) => s + (Number(e.qty) || 0), 0);
        eq.textContent = String(totalQty);
      }
    }

    function switchTab(tabId) {
      if (tabId === 'config') {
        switchActiveModule('settings');
        if (typeof switchSettingsSubTab === 'function') switchSettingsSubTab('project');
        return;
      }
      currentTab = tabId;
      document.querySelectorAll('.tab-panel').forEach(el => el.classList.add('hidden'));
      const target = document.getElementById('tab-' + tabId);
      if (target) target.classList.remove('hidden');

      document.querySelectorAll('.tab-btn').forEach(btn => {
        const active = btn.dataset.tab === tabId;
        const isAdminTab = btn.dataset.tab === 'config';
        btn.className = (isAdminTab ? 'admin-only ' : '') + (active
          ? 'tab-btn w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 transition text-left'
          : 'tab-btn w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition text-left')
          + (isAdminTab && !isAdmin ? ' hidden' : '');
      });
      if (window.innerWidth < 1024) toggleMobSidebar(true);
      if (tabId === 'overview' && manpowerChartInstance) setTimeout(() => manpowerChartInstance.resize(), 40);
      if (tabId === 'equipment' && equipHistChartInstance) setTimeout(() => equipHistChartInstance.resize(), 40);
    }


    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        currentLang = btn.dataset.lang;
        if (typeof appState !== 'undefined') {
          appState.lang = currentLang === 'en' ? 'en' : (currentLang === 'zh' ? 'zh' : 'vi');
        }
        renderAll();
      });
    });

    // Tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.getElementById('btnGoToConfig').addEventListener('click', () => switchTab('config'));

    // Chart mode toggle
    document.querySelectorAll('.chart-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        currentChartMode = btn.dataset.chartmode;
        document.querySelectorAll('.chart-mode-btn').forEach(b => {
          b.className = b.dataset.chartmode === currentChartMode
            ? 'chart-mode-btn px-2.5 py-1 text-xs font-semibold rounded-md bg-white text-slate-900 shadow-sm'
            : 'chart-mode-btn px-2.5 py-1 text-xs font-semibold rounded-md text-slate-600 hover:text-slate-900';
        });
        renderAll();
      });
    });

    // Template switcher
    document.getElementById('templateSelect').addEventListener('change', (e) => {
      const v = e.target.value;
      if (v === 'th_hung_yen') state = getTHHungYenTemplate();
      else if (v === 'industrial_8m') state = getIndustrial8MTemplate();
      else state = getMegaPlant14MTemplate();
      if (typeof syncSettingsAToB === 'function') {
        syncSettingsAToB({ fromState: true, includeLogos: true, notify: false });
      }
      loadedSlug = '';
      renderAll();
      showToast('Đã chuyển sang mẫu dự án mới & đồng bộ sang Mục B!');
    });

    // Matrix inline edit & delete delegation
    document.getElementById('matrixTable').addEventListener('change', (e) => {
      const inp = e.target.closest('.matrix-input');
      if (!inp) return;
      const kind = inp.dataset.kind;
      const r = Number(inp.dataset.row);
      const c = Number(inp.dataset.col);
      const val = Math.max(0, parseInt(inp.value, 10) || 0);
      if (kind === 'staff' && state.staffRoles[r]) state.staffRoles[r].values[c] = val;
      if (kind === 'worker' && state.workerTrades[r]) state.workerTrades[r].values[c] = val;
      renderAll();
    });

    document.getElementById('matrixTable').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delrole]');
      if (!delBtn) return;
      const [kind, id] = delBtn.dataset.delrole.split(':');
      if (kind === 'staff') state.staffRoles = state.staffRoles.filter(r => r.id !== id);
      else state.workerTrades = state.workerTrades.filter(w => w.id !== id);
      renderAll();
      showToast('Đã xóa vị trí nhân sự');
    });

    // Quick scale buttons
    document.querySelectorAll('.scale-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const factor = parseFloat(btn.dataset.scale);
        state.workerTrades.forEach(w => {
          w.values = w.values.map(v => Math.round(v * factor));
        });
        renderAll();
        showToast(`Đã điều chỉnh quy mô công nhân (${factor > 1 ? '+' : ''}${Math.round((factor - 1) * 100)}%)`);
      });
    });

    // Equipment filter & search
    document.getElementById('equipCategoryFilter').addEventListener('change', () => renderEquipmentGantt(generatePeriods()));
    document.getElementById('equipSearchInput').addEventListener('input', () => renderEquipmentGantt(generatePeriods()));

    // Equipment Gantt edit / delete delegation
    document.getElementById('ganttContainer').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-deleq]');
      if (delBtn) {
        const id = delBtn.dataset.deleq;
        state.equipment = state.equipment.filter(eq => eq.id !== id);
        renderAll();
        showToast('Đã xóa thiết bị khỏi biểu đồ');
        return;
      }
      const editBtn = e.target.closest('[data-editeq]');
      if (editBtn && isAdmin) {
        const id = editBtn.dataset.editeq;
        const eq = state.equipment.find(x => x.id === id);
        if (eq) openEquipModal(eq);
      }
    });

    // Equipment Modal
    let tempEqCustomImg = '';

    function updateEqModalImgPreview() {
      const prev = document.getElementById('eqImgPreview');
      const clrBtn = document.getElementById('btnClearEqCustomImg');
      if (tempEqCustomImg) {
        prev.src = tempEqCustomImg;
        clrBtn.classList.remove('hidden');
      } else {
        const key = document.getElementById('eqImgKey').value || 'excavator';
        prev.src = (state.customEquipImages && state.customEquipImages[key]) || EQUIP_IMAGES[key] || EQUIP_IMAGES['excavator'];
        clrBtn.classList.add('hidden');
      }
    }

    function openEquipModal(eq = null) {
      document.getElementById('equipModalTitle').textContent = eq ? 'Chỉnh Sửa Thiết Bị' : 'Thêm Thiết Bị Huy Động';
      document.getElementById('eqEditId').value = eq ? eq.id : '';
      document.getElementById('eqName').value = eq ? eq.name : '';
      document.getElementById('eqNameEn').value = eq ? eqNameEn(eq) : '';
      document.getElementById('eqNameZh').value = eq ? eqNameZh(eq) : '';
      delete document.getElementById('eqNameEn').dataset.touched;
      delete document.getElementById('eqNameZh').dataset.touched;
      document.getElementById('eqCategory').value = eq ? eq.category : 'earthwork';
      const defaultKey = eq ? (eq.imgKey || CATEGORY_DEFAULT_IMG[eq.category] || 'excavator') : 'excavator';
      syncEquipImgDropdown(defaultKey);
      tempEqCustomImg = (eq && eq.customImg) ? eq.customImg : '';
      updateEqModalImgPreview();
      document.getElementById('eqQty').value = eq ? eq.qty : 1;
      document.getElementById('eqStart').value = eq ? eq.startDate : state.project.startDate;
      const periods = generatePeriods();
      const defaultEnd = periods.length ? formatISO(periods[periods.length - 1].end) : state.project.startDate;
      document.getElementById('eqEnd').value = eq ? eq.endDate : defaultEnd;

      const m = document.getElementById('equipModal');
      m.classList.remove('hidden');
      m.classList.add('flex');
      if (window.lucide) window.lucide.createIcons();
    }

    function closeEquipModal() {
      const m = document.getElementById('equipModal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    document.getElementById('eqImgKey').addEventListener('change', () => {
      tempEqCustomImg = '';
      updateEqModalImgPreview();
    });

    document.getElementById('inputEqCustomImg').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      compressEquipImageFile(file, (dataUrl) => {
        tempEqCustomImg = dataUrl;
        updateEqModalImgPreview();
        showToast('Đã chọn ảnh thiết bị từ máy tính');
      });
      e.target.value = '';
    });

    document.getElementById('btnClearEqCustomImg').addEventListener('click', () => {
      tempEqCustomImg = '';
      updateEqModalImgPreview();
    });

    document.getElementById('btnAddEquipModal').addEventListener('click', () => openEquipModal(null));
    document.getElementById('btnCloseEquipModal').addEventListener('click', closeEquipModal);
    document.getElementById('btnCancelEquip').addEventListener('click', closeEquipModal);
    document.getElementById('btnSaveEquip').addEventListener('click', async () => {
      const id = document.getElementById('eqEditId').value;
      const name = document.getElementById('eqName').value.trim();
      let nameEn = document.getElementById('eqNameEn').value.trim();
      let nameZh = document.getElementById('eqNameZh').value.trim();
      if (name && (!nameEn || !nameZh)) {
        const tr = await autoTranslate(name);
        nameEn = nameEn || tr.en;
        nameZh = nameZh || tr.zh;
      }
      if (name && (document.getElementById('eqNameEn').dataset.touched === '1' || document.getElementById('eqNameZh').dataset.touched === '1')) learnTranslation(name, nameEn, nameZh);
      const category = document.getElementById('eqCategory').value;
      const imgKey = document.getElementById('eqImgKey').value;
      const customImg = tempEqCustomImg || '';
      const qty = Math.max(1, parseInt(document.getElementById('eqQty').value, 10) || 1);
      const startDate = document.getElementById('eqStart').value;
      const endDate = document.getElementById('eqEnd').value;
      if (!name || !startDate || !endDate) {
        showToast('Vui lòng nhập đầy đủ tên và thời gian thiết bị');
        return;
      }
      if (id) {
        const target = state.equipment.find(x => x.id === id);
        if (target) {
          Object.assign(target, { name, nameEn, nameZh, category, imgKey, qty, startDate, endDate });
          if (customImg) target.customImg = customImg;
          else delete target.customImg;
          delete target.qtyLabel;
        }
      } else {
        const newItem = { id: 'eq_' + Date.now(), name, nameEn, nameZh, category, imgKey, qty, startDate, endDate };
        if (customImg) newItem.customImg = customImg;
        state.equipment.push(newItem);
      }
      closeEquipModal();
      renderAll();
      showToast(id ? 'Đã cập nhật thiết bị' : 'Đã thêm thiết bị mới');
    });

    // Equipment Gallery Upload Modal (Toolbar button)
    let tempGalDataUrl = '';

    function openEquipGalleryModal() {
      tempGalDataUrl = '';
      document.getElementById('galImgPreview').src = '';
      document.getElementById('galImgPreview').classList.add('hidden');
      document.getElementById('galImgPlaceholder').classList.remove('hidden');
      document.getElementById('galPresetLabel').value = '';

      const targetSel = document.getElementById('galAssignTarget');
      targetSel.innerHTML = `<option value="__new_preset__">+ Lưu vào thư viện mẫu chung (dùng khi thêm máy mới)</option>` +
        state.equipment.map((eq, i) => `<option value="${escapeHtml(eq.id)}">Gán trực tiếp cho: #${i + 1} ${escapeHtml(eq.name)}</option>`).join('');
      targetSel.value = '__new_preset__';
      document.getElementById('galPresetLabelWrap').classList.remove('hidden');

      const m = document.getElementById('equipGalleryModal');
      m.classList.remove('hidden');
      m.classList.add('flex');
      if (window.lucide) window.lucide.createIcons();
    }

    function closeEquipGalleryModal() {
      const m = document.getElementById('equipGalleryModal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    document.getElementById('btnUploadEquipGallery').addEventListener('click', openEquipGalleryModal);
    document.getElementById('btnCloseGalleryModal').addEventListener('click', closeEquipGalleryModal);
    document.getElementById('btnCancelGalleryModal').addEventListener('click', closeEquipGalleryModal);

    document.getElementById('galAssignTarget').addEventListener('change', (e) => {
      document.getElementById('galPresetLabelWrap').classList.toggle('hidden', e.target.value !== '__new_preset__');
    });

    document.getElementById('inputGalleryFile').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
      if (!document.getElementById('galPresetLabel').value.trim() && baseName) {
        document.getElementById('galPresetLabel').value = baseName;
      }
      compressEquipImageFile(file, (dataUrl) => {
        tempGalDataUrl = dataUrl;
        const prev = document.getElementById('galImgPreview');
        prev.src = dataUrl;
        prev.classList.remove('hidden');
        document.getElementById('galImgPlaceholder').classList.add('hidden');
      });
      e.target.value = '';
    });

    document.getElementById('btnSaveGalleryImg').addEventListener('click', () => {
      if (!tempGalDataUrl) {
        showToast('Vui lòng chọn một file ảnh từ máy tính');
        return;
      }
      const targetVal = document.getElementById('galAssignTarget').value;
      if (targetVal === '__new_preset__') {
        const label = document.getElementById('galPresetLabel').value.trim();
        if (!label) {
          showToast('Vui lòng nhập tên chủng loại máy');
          return;
        }
        const key = 'custom_eq_' + Date.now();
        if (!state.customEquipImages) state.customEquipImages = {};
        if (!Array.isArray(state.customEquipGallery)) state.customEquipGallery = [];
        state.customEquipImages[key] = tempGalDataUrl;
        state.customEquipGallery.push({ id: key, label });
        closeEquipGalleryModal();
        showToast(`Đã lưu "${label}" vào thư viện ảnh cơ giới!`);
      } else {
        const eq = state.equipment.find(x => x.id === targetVal);
        if (eq) {
          eq.customImg = tempGalDataUrl;
          closeEquipGalleryModal();
          renderAll();
          showToast(`Đã cập nhật ảnh minh họa cho "${eq.name}"!`);
        }
      }
    });

    // Role Modal & Manpower Row Reordering
    function populateRoleInsertOrder() {
      const sel = document.getElementById('roleInsertOrder');
      const typeEl = document.getElementById('roleType');
      if (!sel || !typeEl || typeof state === 'undefined' || !state) return;
      const list = typeEl.value === 'staff' ? (state.staffRoles || []) : (state.workerTrades || []);
      let opts = `<option value="-1">Cuối danh sách (STT ${list.length + 1})</option>`;
      list.forEach((item, idx) => {
        const label = String(item.name || '').slice(0, 36);
        const prefix = idx === 0 ? `STT 1 — Đầu bảng (trên ${label})` : `STT ${idx + 1} — Trên "${label}"`;
        opts += `<option value="${idx}">${escapeHtml(prefix)}</option>`;
      });
      sel.innerHTML = opts;
      sel.value = '-1';
    }

    function moveManpowerRole(kind, fromIdx, delta) {
      if (typeof isAdmin === 'undefined' || !isAdmin) return;
      const list = kind === 'staff' ? state.staffRoles : state.workerTrades;
      if (!Array.isArray(list)) return;
      const toIdx = fromIdx + delta;
      if (fromIdx < 0 || fromIdx >= list.length || toIdx < 0 || toIdx >= list.length) return;
      const [item] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, item);
      renderAll();
    }

    function moveManpowerRoleTo(kind, fromIdx, targetOneBased) {
      if (typeof isAdmin === 'undefined' || !isAdmin) return;
      const list = kind === 'staff' ? state.staffRoles : state.workerTrades;
      if (!Array.isArray(list) || !list.length) return;
      const parsed = parseInt(targetOneBased, 10);
      if (isNaN(parsed)) { renderAll(); return; }
      const toIdx = Math.max(0, Math.min(list.length - 1, parsed - 1));
      if (toIdx === fromIdx) { renderAll(); return; }
      const [item] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, item);
      renderAll();
      showToast(`Đã chuyển "${item.name}" sang STT ${toIdx + 1}`);
    }

    function closeRoleModal() {
      const m = document.getElementById('roleModal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }
    document.getElementById('roleType').addEventListener('change', populateRoleInsertOrder);
    document.getElementById('btnAddRoleModal').addEventListener('click', () => {
      document.getElementById('roleName').value = '';
      document.getElementById('roleNameEn').value = '';
      document.getElementById('roleNameZh').value = '';
      delete document.getElementById('roleNameEn').dataset.touched;
      delete document.getElementById('roleNameZh').dataset.touched;
      document.getElementById('roleGroup').value = '';
      populateRoleInsertOrder();
      const m = document.getElementById('roleModal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    });
    document.getElementById('btnCloseRoleModal').addEventListener('click', closeRoleModal);
    document.getElementById('btnCancelRole').addEventListener('click', closeRoleModal);
    document.getElementById('btnSaveRole').addEventListener('click', async () => {
      const type = document.getElementById('roleType').value;
      const name = document.getElementById('roleName').value.trim();
      let nameEn = document.getElementById('roleNameEn').value.trim();
      let nameZh = document.getElementById('roleNameZh').value.trim();
      const group = document.getElementById('roleGroup').value.trim() || (type === 'staff' ? 'Giám sát xây dựng' : 'Công nhân');
      const defVal = Math.max(0, parseInt(document.getElementById('roleDefaultVal').value, 10) || 0);
      const orderRaw = parseInt(document.getElementById('roleInsertOrder')?.value ?? '-1', 10);
      if (!name) {
        showToast('Vui lòng nhập tên vị trí / tổ đội');
        return;
      }
      if (name && (!nameEn || !nameZh)) {
        const tr = await autoTranslate(name);
        nameEn = nameEn || tr.en;
        nameZh = nameZh || tr.zh;
      }
      if (name && (document.getElementById('roleNameEn').dataset.touched === '1' || document.getElementById('roleNameZh').dataset.touched === '1')) learnTranslation(name, nameEn, nameZh);
      const vals = Array.from({ length: state.project.numPeriods }, (_, i) => i === state.project.holidayPeriodIndex ? 0 : defVal);
      const targetList = type === 'staff' ? state.staffRoles : state.workerTrades;
      const newObj = type === 'staff'
        ? { id: 's_' + Date.now(), group, name, nameEn, nameZh, values: vals, manualOnly: true }
        : { id: 'w_' + Date.now(), group: 'Công nhân', name, nameEn, nameZh, values: vals };
      if (!isNaN(orderRaw) && orderRaw >= 0 && orderRaw <= targetList.length) {
        targetList.splice(orderRaw, 0, newObj);
      } else {
        targetList.push(newObj);
      }
      closeRoleModal();
      renderAll();
      showToast(`Đã thêm "${name}" vào STT ${targetList.indexOf(newObj) + 1}`);
    });

    function updateHolidayPeriodPreviewBadge() {
      const badge = document.getElementById('cfgHolidayAutoPeriodBadge');
      if (!badge) return;
      const hStart = document.getElementById('cfgHolidayStart').value;
      const hEnd = document.getElementById('cfgHolidayEnd').value || hStart;
      if (!hStart) {
        badge.textContent = 'Không nghỉ lễ';
        badge.className = 'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600';
        return;
      }
      const periods = generatePeriods();
      const sMs = parseISODate(hStart).getTime();
      const eMs = Math.max(sMs, parseISODate(hEnd).getTime());
      const matched = periods.filter(p => sMs <= p.end.getTime() && eMs >= p.start.getTime());
      if (matched.length) {
        badge.textContent = 'Thuộc kỳ: ' + matched.map(p => `${p.weekLabel} (${p.dateLabel}/${p.start.getFullYear()})`).join(', ');
        badge.className = 'text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-600 text-white';
      } else {
        badge.textContent = 'Ngoài khung thời gian dự án';
        badge.className = 'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800';
      }
    }

    // Config Apply
    document.getElementById('cfgNumPeriods').addEventListener('input', (e) => {
      document.getElementById('cfgNumPeriodsVal').textContent = e.target.value;
    });

    document.getElementById('cfgHolidayStart').addEventListener('change', (e) => {
      const st = e.target.value;
      const endEl = document.getElementById('cfgHolidayEnd');
      if (st && (!endEl.value || endEl.value < st)) endEl.value = st;
      state.project.holidayStartDate = st;
      state.project.holidayEndDate = endEl.value || st;
      renderAll();
      if (st) {
        const matched = generatePeriods().filter(p => p.isHoliday);
        showToast(matched.length
          ? `Đã tự động khớp kỳ nghỉ vào ${matched.map(p => p.weekLabel).join(', ')}`
          : 'Ngày nghỉ đang nằm ngoài khung thời gian dự án');
      }
    });

    document.getElementById('cfgHolidayEnd').addEventListener('change', (e) => {
      const st = document.getElementById('cfgHolidayStart').value;
      let en = e.target.value;
      if (st && en && en < st) { en = st; e.target.value = st; }
      state.project.holidayStartDate = st;
      state.project.holidayEndDate = en || st;
      renderAll();
      if (st) {
        const matched = generatePeriods().filter(p => p.isHoliday);
        showToast(matched.length
          ? `Đã tự động khớp kỳ nghỉ vào ${matched.map(p => p.weekLabel).join(', ')}`
          : 'Ngày nghỉ đang nằm ngoài khung thời gian dự án');
      }
    });

    document.getElementById('btnClearHoliday').addEventListener('click', () => {
      state.project.holidayStartDate = '';
      state.project.holidayEndDate = '';
      state.project.holidayPeriodIndex = -1;
      renderAll();
      showToast('Đã xóa kỳ nghỉ lễ');
    });

    function updateRainyPeriodPreviewBadge() {
      const badge = document.getElementById('cfgRainyAutoPeriodBadge');
      if (!badge) return;
      const rStart = document.getElementById('cfgRainyStart').value;
      const rEnd = document.getElementById('cfgRainyEnd').value || rStart;
      if (!rStart) {
        badge.textContent = 'Chưa chọn ngày';
        badge.className = 'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600';
        return;
      }
      const periods = generatePeriods();
      const sMs = parseISODate(rStart).getTime();
      const eMs = Math.max(sMs, parseISODate(rEnd).getTime());
      const matched = periods.filter(p => sMs <= p.end.getTime() && eMs >= p.start.getTime());
      if (matched.length) {
        const first = matched[0], last = matched[matched.length - 1];
        const spanText = matched.length === 1
          ? `${first.weekLabel} (${first.monthKey})`
          : `${first.weekLabel} → ${last.weekLabel} (${matched.length} kỳ)`;
        badge.textContent = 'Thuộc: ' + spanText;
        badge.className = 'text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-600 text-white';
      } else {
        badge.textContent = 'Ngoài khung thời gian dự án';
        badge.className = 'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800';
      }
    }

    function getDefaultRainyDatesForProject() {
      const start = parseISODate(state.project.startDate);
      const yr = start.getFullYear();
      // Default Vietnam rainy season: May 15 to Oct 31 of the year overlapping the project
      const periods = generatePeriods();
      const pEnd = periods.length ? periods[periods.length - 1].end : start;
      let rStart = new Date(yr, 4, 15);
      let rEnd = new Date(yr, 9, 31);
      if (rEnd < start) {
        rStart = new Date(yr + 1, 4, 15);
        rEnd = new Date(yr + 1, 9, 31);
      }
      if (rStart > pEnd && periods.length) {
        rStart = periods[0].start;
        rEnd = periods[Math.min(periods.length - 1, 5)].end;
      }
      return { start: formatISO(rStart), end: formatISO(rEnd) };
    }

    document.getElementById('btnToggleRainyChart').addEventListener('click', () => {
      if (state.project.showRainy && state.project.rainyStartDate) {
        state.project.showRainy = false;
        renderAll();
        showToast('Đã ẩn vùng Mùa mưa trên biểu đồ');
      } else {
        if (!state.project.rainyStartDate) {
          if (!isAdmin) {
            showToast('Dự án này chưa thiết lập lịch Mùa mưa (Admin có thể cấu hình trong tab Cấu hình)');
            return;
          }
          const def = getDefaultRainyDatesForProject();
          state.project.rainyStartDate = def.start;
          state.project.rainyEndDate = def.end;
        }
        state.project.showRainy = true;
        renderAll();
        showToast('Đã bật hiển thị vùng Mùa mưa trên biểu đồ');
      }
    });

    document.getElementById('cfgShowRainy').addEventListener('change', (e) => {
      state.project.showRainy = e.target.checked;
      if (state.project.showRainy && !state.project.rainyStartDate) {
        const def = getDefaultRainyDatesForProject();
        state.project.rainyStartDate = def.start;
        state.project.rainyEndDate = def.end;
      }
      renderAll();
    });

    document.getElementById('cfgRainyStart').addEventListener('change', (e) => {
      const st = e.target.value;
      const endEl = document.getElementById('cfgRainyEnd');
      if (st && (!endEl.value || endEl.value < st)) endEl.value = st;
      state.project.rainyStartDate = st;
      state.project.rainyEndDate = endEl.value || st;
      if (st) state.project.showRainy = true;
      renderAll();
      if (st) {
        const matched = generatePeriods().filter(p => p.isRainy);
        showToast(matched.length
          ? `Đã tự động khớp Mùa mưa vào ${matched[0].weekLabel} → ${matched[matched.length - 1].weekLabel}`
          : 'Ngày mùa mưa đang nằm ngoài khung thời gian dự án');
      }
    });

    document.getElementById('cfgRainyEnd').addEventListener('change', (e) => {
      const st = document.getElementById('cfgRainyStart').value;
      let en = e.target.value;
      if (st && en && en < st) { en = st; e.target.value = st; }
      state.project.rainyStartDate = st;
      state.project.rainyEndDate = en || st;
      if (st) state.project.showRainy = true;
      renderAll();
      if (st) {
        const matched = generatePeriods().filter(p => p.isRainy);
        showToast(matched.length
          ? `Đã tự động khớp Mùa mưa vào ${matched[0].weekLabel} → ${matched[matched.length - 1].weekLabel}`
          : 'Ngày mùa mưa đang nằm ngoài khung thời gian dự án');
      }
    });

    document.getElementById('btnClearRainy').addEventListener('click', () => {
      state.project.showRainy = false;
      state.project.rainyStartDate = '';
      state.project.rainyEndDate = '';
      renderAll();
      showToast('Đã xóa lịch Mùa mưa');
    });

    document.getElementById('btnApplyConfig').addEventListener('click', () => {
      const oldStartMs = parseISODate(state.project.startDate).getTime();
      const newStartStr = document.getElementById('cfgStartDate').value || state.project.startDate;
      const newStartMs = parseISODate(newStartStr).getTime();
      const deltaMs = newStartMs - oldStartMs;
      const shouldShift = document.getElementById('cfgShiftEquip').checked;

      state.project.name = document.getElementById('cfgProjectName').value.trim() || state.project.name;
      state.project.packageName = document.getElementById('cfgPackageName').value.trim() || state.project.packageName;
      state.project.location = document.getElementById('cfgProjectLocation').value.trim();
      state.project.contractor = document.getElementById('cfgContractor').value.trim() || state.project.contractor;
      state.project.client = document.getElementById('cfgClient').value.trim() || state.project.client;
      state.project.startDate = newStartStr;
      state.project.numPeriods = parseInt(document.getElementById('cfgNumPeriods').value, 10) || 22;
      state.project.holidayStartDate = document.getElementById('cfgHolidayStart').value || '';
      state.project.holidayEndDate = document.getElementById('cfgHolidayEnd').value || state.project.holidayStartDate;
      state.project.holidayLabel = document.getElementById('cfgHolidayLabel').value.trim() || 'NGHỈ LỄ';
      state.project.showRainy = document.getElementById('cfgShowRainy').checked;
      state.project.rainyStartDate = document.getElementById('cfgRainyStart').value || '';
      state.project.rainyEndDate = document.getElementById('cfgRainyEnd').value || state.project.rainyStartDate;
      state.project.rainyLabel = document.getElementById('cfgRainyLabel').value.trim();
      state.project.workDaysPerPeriod = Math.max(1, parseInt(document.getElementById('cfgWorkDays').value, 10) || 15);

      if (shouldShift && deltaMs !== 0) {
        state.equipment.forEach(eq => {
          eq.startDate = formatISO(new Date(parseISODate(eq.startDate).getTime() + deltaMs));
          eq.endDate = formatISO(new Date(parseISODate(eq.endDate).getTime() + deltaMs));
        });
        state.milestones.forEach(ms => {
          if (ms.startDate) ms.startDate = formatISO(new Date(parseISODate(ms.startDate).getTime() + deltaMs));
          if (ms.endDate) ms.endDate = formatISO(new Date(parseISODate(ms.endDate).getTime() + deltaMs));
        });
        if (state.project.rainyStartDate) {
          state.project.rainyStartDate = formatISO(new Date(parseISODate(state.project.rainyStartDate).getTime() + deltaMs));
          if (state.project.rainyEndDate) state.project.rainyEndDate = formatISO(new Date(parseISODate(state.project.rainyEndDate).getTime() + deltaMs));
        }
      }

      if (typeof syncSettingsAToB === 'function') syncSettingsAToB({ includeLogos: true, notify: false });
      renderAll();
      showToast('Đã cập nhật cấu hình & đồng bộ sang Mục B!');
    });


    // Equipment Category Manager handlers
    document.getElementById('btnAddCategory').addEventListener('click', () => {
      const labelVi = document.getElementById('newCatVi').value.trim();
      const labelEn = document.getElementById('newCatEn').value.trim() || labelVi;
      const color = document.getElementById('newCatColor').value || '#0ea5e9';
      if (!labelVi) {
        showToast('Vui lòng nhập tên nhóm thiết bị');
        return;
      }
      ensureEquipCategories();
      state.equipCategories.push({ id: 'cat_' + Date.now(), labelVi, labelEn, color });
      document.getElementById('newCatVi').value = '';
      document.getElementById('newCatEn').value = '';
      renderAll();
      showToast('Đã thêm nhóm thiết bị mới');
    });

    document.getElementById('equipCategoryConfigList').addEventListener('change', (e) => {
      const viInp = e.target.closest('[data-catvi]');
      const enInp = e.target.closest('[data-caten]');
      const colInp = e.target.closest('[data-catcolor]');
      if (viInp) {
        const cat = state.equipCategories.find(c => c.id === viInp.dataset.catvi);
        if (cat && viInp.value.trim()) { cat.labelVi = viInp.value.trim(); renderAll(); showToast('Đã cập nhật tên nhóm'); }
      } else if (enInp) {
        const cat = state.equipCategories.find(c => c.id === enInp.dataset.caten);
        if (cat) { cat.labelEn = enInp.value.trim() || cat.labelVi; renderAll(); showToast('Đã cập nhật tên tiếng Anh'); }
      } else if (colInp) {
        const cat = state.equipCategories.find(c => c.id === colInp.dataset.catcolor);
        if (cat) { cat.color = colInp.value; renderAll(); showToast('Đã đổi màu nhóm thiết bị'); }
      }
    });

    document.getElementById('equipCategoryConfigList').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delcat]');
      if (!delBtn) return;
      if (state.equipCategories.length <= 1) {
        showToast('Cần giữ lại ít nhất 1 nhóm thiết bị');
        return;
      }
      const id = delBtn.dataset.delcat;
      state.equipCategories = state.equipCategories.filter(c => c.id !== id);
      const fallbackId = state.equipCategories[0].id;
      state.equipment.forEach(eq => {
        if (eq.category === id) eq.category = fallbackId;
      });
      renderAll();
      showToast('Đã xóa nhóm thiết bị');
    });

    // Milestone Add / Delete
    document.getElementById('btnAddMilestone').addEventListener('click', async () => {
      const startDate = document.getElementById('newMsStart').value;
      const endDate = document.getElementById('newMsEnd').value || startDate;
      const label = document.getElementById('newMsLabel').value.trim();
      let labelEn = document.getElementById('newMsLabelEn').value.trim();
      let labelZh = document.getElementById('newMsLabelZh').value.trim();
      const enLocked = document.getElementById('newMsLabelEn').dataset.touched === '1';
      const zhLocked = document.getElementById('newMsLabelZh').dataset.touched === '1';
      const color = document.getElementById('newMsColor').value;
      if (!label || !startDate) {
        showToast('Vui lòng nhập tên mốc và dải ngày tiến độ');
        return;
      }
      if (label && (!labelEn || !labelZh)) {
        const tr = await autoTranslate(label);
        labelEn = labelEn || tr.en;
        labelZh = labelZh || tr.zh;
      }
      if (label && (enLocked || zhLocked)) learnTranslation(label, labelEn, labelZh);
      state.milestones.push({ id: 'ms_' + Date.now(), labelEnLocked: enLocked, labelZhLocked: zhLocked, startDate, endDate: endDate < startDate ? startDate : endDate, label, labelEn, labelZh, color });
      document.getElementById('newMsLabel').value = '';
      document.getElementById('newMsLabelEn').value = '';
      document.getElementById('newMsLabelZh').value = '';
      delete document.getElementById('newMsLabelEn').dataset.touched;
      delete document.getElementById('newMsLabelZh').dataset.touched;
      renderAll();
      showToast('Đã thêm mốc tiến độ mới');
    });

    document.getElementById('milestoneConfigList').addEventListener('change', (e) => {
      const lbl = e.target.closest('[data-mslabel]');
      const lblEn = e.target.closest('[data-mslabelen]');
      const lblZh = e.target.closest('[data-mslabelzh]');
      const st = e.target.closest('[data-msstart]');
      const en = e.target.closest('[data-msend]');
      if (lblEn) {
        const m = state.milestones.find(x => x.id === lblEn.dataset.mslabelen);
        if (m) { m.labelEn = lblEn.value.trim(); m.labelEnLocked = !!m.labelEn; if (m.labelEn) learnTranslation(m.label, m.labelEn, msLabelZh(m)); renderAll(); showToast('Đã cập nhật tên tiếng Anh của mốc'); }
      } else if (lblZh) {
        const m = state.milestones.find(x => x.id === lblZh.dataset.mslabelzh);
        if (m) { m.labelZh = lblZh.value.trim(); m.labelZhLocked = !!m.labelZh; if (m.labelZh) learnTranslation(m.label, msLabelEn(m), m.labelZh); renderAll(); showToast('Đã cập nhật tên tiếng Trung của mốc'); }
      } else if (lbl) {
        const m = state.milestones.find(x => x.id === lbl.dataset.mslabel);
        if (m && lbl.value.trim()) {
          m.label = lbl.value.trim();
          if (!m.labelEnLocked) m.labelEn = '';
          if (!m.labelZhLocked) m.labelZh = '';
          renderAll();
          showToast('Đã cập nhật tên mốc — đang tự dịch Anh/Trung...');
          const mid = m.id, viNow = m.label;
          autoTranslate(viNow).then(tr => {
            const mm = state.milestones.find(x => x.id === mid);
            if (!mm || mm.label !== viNow) return;
            if (!mm.labelEnLocked) mm.labelEn = tr.en;
            if (!mm.labelZhLocked) mm.labelZh = tr.zh;
            renderAll();
            showToast(tr.en || tr.zh ? 'Đã tự động cập nhật tên Anh & Trung' : 'Chưa dịch được — hãy nhập tay tên Anh/Trung');
          });
        }
      } else if (st) {
        const m = state.milestones.find(x => x.id === st.dataset.msstart);
        if (m && st.value) {
          m.startDate = st.value;
          if (!m.endDate || m.endDate < m.startDate) m.endDate = m.startDate;
          renderAll(); showToast('Đã cập nhật ngày bắt đầu mốc');
        }
      } else if (en) {
        const m = state.milestones.find(x => x.id === en.dataset.msend);
        if (m && en.value) {
          m.endDate = en.value < (m.startDate || en.value) ? m.startDate : en.value;
          renderAll(); showToast('Đã cập nhật ngày kết thúc mốc');
        }
      }
    });

    document.getElementById('milestoneConfigList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-delms]');
      if (!btn) return;
      state.milestones = state.milestones.filter(m => m.id !== btn.dataset.delms);
      renderAll();
      showToast('Đã xóa mốc tiến độ');
    });

    // JSON Export / Import
    document.getElementById('btnExportJson').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(serializeUnifiedPayload(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = (currentSlug || 'du-an') + '.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Đã tải xuống file cấu hình JSON');
    });

    document.getElementById('inputImportJson').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (parsed && parsed.project && Array.isArray(parsed.workerTrades) && Array.isArray(parsed.equipment)) {
            hydrateUnifiedPayload(parsed, '').then(() => {
              loadedSlug = '';
              renderAll();
              showToast('Đã mở dữ liệu dự án (cả 2 phân hệ) từ file JSON!');
            });
          } else {
            showToast('File JSON không đúng định dạng dự án');
          }
        } catch (err) {
          showToast('Lỗi đọc file JSON');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // CSV Export
    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const periods = generatePeriods();
      const header = ['Loại', 'Nhóm', 'Vị trí / Tổ đội', 'English title', '中文职务', ...periods.map(p => `${p.weekLabel} (${p.dateLabel})`)];
      const rows = [header];
      state.staffRoles.forEach(r => rows.push(['Kỹ sư', r.group, r.name, roleNameEn(r), roleNameZh(r), ...r.values]));
      state.workerTrades.forEach(w => rows.push(['Công nhân', w.group, w.name, roleNameEn(w), roleNameZh(w), ...w.values]));
      rows.push([]);
      rows.push(['DANH MỤC THIẾT BỊ', 'Nhóm', 'Bắt đầu', 'Kết thúc', 'Số lượng', 'English name', '中文名称']);
      state.equipment.forEach(eq => {
        const cat = catLabel(eq.category);
        rows.push([eq.name, cat, eq.startDate, eq.endDate, eq.qtyLabel || eq.qty, eqNameEn(eq), eqNameZh(eq)]);
      });
      const csvContent = '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bieu-do-huy-dong-nhan-luc-thiet-bi.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Đã xuất file CSV (mở trực tiếp bằng Excel)');
    });

    // Print PDF (Default A3 Landscape + fast single-pass hidden-tab Chart.js sizing)
    let _prePrintActiveTabId = null;
    let _isPreparedForPrint = false;
    function captureChartPrintSnapshot(chartInstance, imgId, targetW, targetH) {
      if (!chartInstance) return;
      const imgEl = document.getElementById(imgId);
      const wrap = imgEl ? imgEl.closest('.print-chart-wrap') : null;
      if (!imgEl || !wrap) return;
      const prevResponsive = chartInstance.options.responsive;
      const prevAnim = chartInstance.options.animation;
      const prevDpr = chartInstance.options.devicePixelRatio;
      try {
        // Ép DPR = 3 (~300 DPI trên khổ A3) để biểu đồ PNG sắc nét, không mờ chữ khi zoom lớn
        chartInstance.options.responsive = false;
        chartInstance.options.animation = false;
        chartInstance.options.devicePixelRatio = 3;
        chartInstance.resize(targetW, targetH);
        chartInstance.update('none');
        chartInstance.draw();
        const dataUrl = chartInstance.toBase64Image('image/png', 1);
        if (dataUrl && dataUrl.length > 100) {
          imgEl.src = dataUrl;
          wrap.classList.add('has-print-snapshot');
        }
      } catch (e) {
        console.warn('Print chart snapshot fallback:', e);
      } finally {
        chartInstance.options.responsive = prevResponsive;
        chartInstance.options.animation = prevAnim;
        if (typeof prevDpr === 'undefined') delete chartInstance.options.devicePixelRatio;
        else chartInstance.options.devicePixelRatio = prevDpr;
        chartInstance.resize();
        chartInstance.update('none');
      }
    }

    function buildBalancedMatrixPrintPages() {
      const tabMatrix = document.getElementById('tab-matrix');
      const host = document.getElementById('matrixPrintPages');
      if (!tabMatrix || !host) return;
      try {
        if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('matrix-input')) {
          document.activeElement.blur();
        }
        const periods = generatePeriods();
        const metrics = computeMetrics(periods);
        const maxStaffCell = Math.max(1, ...(state.staffRoles || []).flatMap(r => r.values || []));
        const maxWorkerCell = Math.max(1, ...(state.workerTrades || []).flatMap(w => w.values || []));

        const allRows = [];
        allRows.push({ kind: 'summaryA', label: t('matrixRowStaff'), totals: metrics.staffTotals });
        (state.staffRoles || []).forEach(role => allRows.push({ kind: 'staff', role }));
        const summaryBIndex = allRows.length;
        allRows.push({ kind: 'summaryB', label: t('matrixRowWorkers'), totals: metrics.workerTotals });
        (state.workerTrades || []).forEach(trade => allRows.push({ kind: 'worker', trade }));

        const N = allRows.length;
        if (!N) {
          host.innerHTML = '';
          tabMatrix.classList.remove('has-print-pages');
          return;
        }

        // Quy tắc chia trang thông minh:
        // - <= 10 dòng: gói gọn sắc nét trên 1 trang A3 đầy đặn
        // - 11..44 dòng: luôn giãn đều đúng 2 trang A3 cân đối khi tăng/giảm dòng (không bao giờ rơi 1-2 dòng lẻ)
        // - > 44 dòng: chia đều 3+ trang để không bị cắt dòng
        const pageCount = N <= 10 ? 1 : (N <= 44 ? 2 : Math.ceil(N / 22));
        let chunks = [];
        if (pageCount === 1) {
          chunks = [allRows.slice()];
        } else if (pageCount === 2) {
          let splitIdx = Math.ceil(N / 2);
          // Tránh để dòng tiêu đề mục B nằm trơ trọi ở cuối Trang 1
          if (summaryBIndex === splitIdx - 1) {
            splitIdx = summaryBIndex;
          } else if (Math.abs(summaryBIndex - splitIdx) <= 1 && summaryBIndex >= 4 && (N - summaryBIndex) >= 4) {
            // Nếu ranh giới mục A/B ngay sát điểm giữa (±1 dòng), tách đúng tại mục B cho đẹp bố cục
            splitIdx = summaryBIndex;
          }
          chunks = [allRows.slice(0, splitIdx), allRows.slice(splitIdx)];
        } else {
          let start = 0;
          for (let p = 0; p < pageCount; p++) {
            const remPages = pageCount - p;
            let count = Math.ceil((N - start) / remPages);
            let end = Math.min(N, start + count);
            if (p < pageCount - 1 && summaryBIndex === end - 1 && end - start > 2) {
              end = summaryBIndex;
            }
            chunks.push(allRows.slice(start, end));
            start = end;
          }
        }

        // Thêm thanh phụ tiếp nối mảnh nếu 1 khối (A hoặc B) vắt sang trang kế tiếp
        const finalChunks = chunks.map((chunk, pageIdx) => {
          if (pageIdx === 0 || !chunk.length) return chunk;
          const first = chunk[0];
          if (first.kind === 'staff') {
            return [{ kind: 'contA', label: `${t('matrixRowStaff')} (tiếp theo / cont.)` }, ...chunk];
          }
          if (first.kind === 'worker') {
            return [{ kind: 'contB', label: `${t('matrixRowWorkers')} (tiếp theo / cont.)` }, ...chunk];
          }
          return chunk;
        });

        const maxRowsPerPage = Math.max(...finalChunks.map(c => c.length));
        const col1W = periods.length > 26 ? '160px' : (periods.length > 20 ? '186px' : '212px');

        // Tự động chỉnh cỡ chữ & padding đồng nhất giữa các trang theo mật độ dòng
        let fsTitle = '10px', fsSub = '8.8px', fsGrp = '8px', fsNum = '9.8px', fsTh = '8.8px', fsThSub = '7.6px', padY = '3.5px';
        if (maxRowsPerPage <= 10) {
          fsTitle = '11px'; fsSub = '9.5px'; fsGrp = '8.5px'; fsNum = '10.6px'; fsTh = '9.2px'; fsThSub = '8px'; padY = '5px';
        } else if (maxRowsPerPage <= 13) {
          fsTitle = '10px'; fsSub = '8.8px'; fsGrp = '8px'; fsNum = '9.8px'; fsTh = '8.8px'; fsThSub = '7.6px'; padY = '3.5px';
        } else if (maxRowsPerPage <= 17) {
          fsTitle = '9px'; fsSub = '8px'; fsGrp = '7.4px'; fsNum = '9px'; fsTh = '8.4px'; fsThSub = '7.2px'; padY = '2.2px';
        } else {
          fsTitle = '8.2px'; fsSub = '7.4px'; fsGrp = '6.8px'; fsNum = '8.2px'; fsTh = '7.8px'; fsThSub = '6.8px'; padY = '1.3px';
        }

        // Giãn đều chiều cao bảng theo trang A3 (khống chế chiều cao tối đa hợp lý nếu quá ít dòng để tránh bị thưa quá mức)
        const tableH = maxRowsPerPage >= 8 ? '100%' : `${Math.min(204, maxRowsPerPage * 26 + 18)}mm`;
        const cssVars = `--mx-col1-w:${col1W};--mx-fs-title:${fsTitle};--mx-fs-sub:${fsSub};--mx-fs-grp:${fsGrp};--mx-fs-num:${fsNum};--mx-fs-th:${fsTh};--mx-fs-th-sub:${fsThSub};--mx-pad-y:${padY};--mx-table-h:${tableH};`;

        const theadHtml = `
          <thead>
            <tr>
              <th>${t('matrixColRole')}</th>
              ${periods.map(p => `
                <th class="${p.isHoliday ? 'mx-hol-th' : ''}">
                  <div class="mx-wk">${p.weekLabel}</div>
                  <div class="mx-dt">${p.dateLabel}</div>
                </th>
              `).join('')}
            </tr>
          </thead>
        `;

        const renderRowHtml = (item) => {
          if (item.kind === 'summaryA') {
            return `
              <tr class="mx-summary-row" style="background:#e0f2fe !important; color:#0c4a6e !important;">
                <td>${item.label}</td>
                ${item.totals.map((v, i) => `<td class="${periods[i].isHoliday ? 'holiday-hatch' : ''}" style="${periods[i].isHoliday ? 'color:#be123c !important;' : ''}">${v}</td>`).join('')}
              </tr>
            `;
          }
          if (item.kind === 'summaryB') {
            return `
              <tr class="mx-summary-row" style="background:#fef3c7 !important; color:#78350f !important;">
                <td>${item.label}</td>
                ${item.totals.map((v, i) => `<td class="${periods[i].isHoliday ? 'holiday-hatch' : ''}" style="${periods[i].isHoliday ? 'color:#be123c !important;' : ''}">${v}</td>`).join('')}
              </tr>
            `;
          }
          if (item.kind === 'contA') {
            return `<tr class="mx-cont-row" style="background:#f0f9ff !important; color:#0369a1 !important;"><td colspan="${periods.length + 1}">${item.label}</td></tr>`;
          }
          if (item.kind === 'contB') {
            return `<tr class="mx-cont-row" style="background:#fffbeb !important; color:#b45309 !important;"><td colspan="${periods.length + 1}">${item.label}</td></tr>`;
          }
          const isStaff = item.kind === 'staff';
          const obj = isStaff ? item.role : item.trade;
          const parts = roleNameParts(obj);
          const maxCell = isStaff ? maxStaffCell : maxWorkerCell;
          const vals = Array.isArray(obj.values) ? obj.values : [];
          return `
            <tr>
              <td>
                <div class="mx-role-vi">${escapeHtml(parts[0])}</div>
                ${parts[1] ? `<div class="mx-role-en" style="color:${isStaff ? '#0369a1' : '#b45309'};">${escapeHtml(parts[1])}</div>` : ''}
                ${isStaff && obj.group ? `<div class="mx-role-grp">${escapeHtml(roleGroupDisplay(obj.group))}</div>` : ''}
              </td>
              ${periods.map((p, pIdx) => {
                const val = Number(vals[pIdx] || 0);
                const heatStyle = p.isHoliday ? '' : getHeatColor(val, maxCell, isStaff);
                const zeroRainyCls = (!p.isHoliday && p.isRainy && val === 0) ? 'mx-zero-rainy' : '';
                return `<td class="${p.isHoliday ? 'holiday-hatch' : zeroRainyCls}" style="${heatStyle}"><span class="mx-val ${val === 0 ? 'mx-val-zero' : ''}">${val}</span></td>`;
              }).join('')}
            </tr>
          `;
        };

        const totalPages = finalChunks.length;
        const baseTitle = t('matrixTitle') || 'Bảng Chi Tiết Huy Động Nhân Lực / Manpower Detail';
        host.innerHTML = finalChunks.map((chunk, idx) => {
          const dataRowCount = chunk.filter(r => r.kind === 'staff' || r.kind === 'worker').length;
          const pageTitle = idx === 0 ? baseTitle : `${baseTitle} (Tiếp theo / Cont.)`;
          const badge = totalPages > 1
            ? `Trang ${idx + 1}/${totalPages} • ${dataRowCount} vị trí`
            : `${dataRowCount} vị trí nhân sự`;
          return `
            <div class="matrix-print-page" style="${cssVars}">
              <div class="matrix-print-head">
                <h3>${escapeHtml(pageTitle)}</h3>
                <span class="matrix-print-badge">${escapeHtml(badge)}</span>
              </div>
              <div class="matrix-print-table-wrap">
                <table class="matrix-print-table">
                  ${theadHtml}
                  <tbody>
                    ${chunk.map(renderRowHtml).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `;
        }).join('');

        tabMatrix.classList.add('has-print-pages');
      } catch (err) {
        console.warn('[Matrix Print] Balanced pagination fallback:', err);
        host.innerHTML = '';
        tabMatrix.classList.remove('has-print-pages');
      }
    }

    function buildBalancedGanttPrintPages() {
      const tabEquip = document.getElementById('tab-equipment');
      const host = document.getElementById('ganttPrintPages');
      if (!tabEquip || !host) return;
      try {
        const periods = generatePeriods();
        const catFilter = document.getElementById('equipCategoryFilter')?.value || 'all';
        const searchQ = (document.getElementById('equipSearchInput')?.value || '').trim().toLowerCase();
        const list = (state.equipment || []).filter(eq => {
          if (catFilter !== 'all' && eq.category !== catFilter) return false;
          if (searchQ && ![eq.name, eqNameEn(eq), eqNameZh(eq)].some(n => (n || '').toLowerCase().includes(searchQ))) return false;
          return true;
        });

        const N = list.length;
        if (!N || !periods.length) {
          host.innerHTML = '';
          tabEquip.classList.remove('has-gantt-print-pages');
          return;
        }

        // Chia đều theo tỷ lệ chiều cao khả dụng: Trang 1 có biểu đồ mật độ ở trên (tỷ trọng ~0.62 trang),
        // các trang tiếp theo full 222mm (tỷ trọng 1.0 trang) → mật độ dòng đồng đều giữa mọi trang.
        let chunks = [];
        if (N <= 8) {
          chunks = [list.map((eq, idx) => ({ eq, idx }))];
        } else {
          const extraPages = Math.max(1, Math.ceil((N - 8) / 14));
          const totalWeight = 0.62 + extraPages;
          const p1Count = Math.max(5, Math.min(9, Math.round(N * (0.62 / totalWeight))));
          const indexed = list.map((eq, idx) => ({ eq, idx }));
          chunks.push(indexed.slice(0, p1Count));
          let start = p1Count;
          for (let p = 0; p < extraPages; p++) {
            const remPages = extraPages - p;
            const take = Math.ceil((N - start) / remPages);
            chunks.push(indexed.slice(start, start + take));
            start += take;
          }
        }

        const timelineStartMs = periods[0].start.getTime();
        const timelineEndMs = periods[periods.length - 1].end.getTime();
        const totalSpanMs = Math.max(1, timelineEndMs - timelineStartMs);
        const holIndices = periods.map((p, i) => p.isHoliday ? i : -1).filter(i => i >= 0);
        const holidayIdx = holIndices.length ? holIndices[0] : -1;
        const holidayLeftPct = holidayIdx >= 0 ? (holidayIdx / periods.length) * 100 : -1;
        const holidayWidthPct = holIndices.length ? (holIndices.length / periods.length) * 100 : 0;

        // Đồng nhất tỷ lệ chữ & kích thước ảnh theo mật độ trang đầy nhất (chuẩn hóa trang 1 về thang trang đầy)
        const equivMax = Math.max(
          Math.round((chunks[0]?.length || 0) / 0.62),
          ...chunks.slice(1).map(c => c.length)
        );
        let imgW = '42px', imgH = '30px', fsName = '10px', fsSub = '8.8px', fsDate = '8px', barH = '21px', fsBar = '9px', padY = '3px';
        if (equivMax <= 10) {
          imgW = '46px'; imgH = '34px'; fsName = '10.8px'; fsSub = '9.2px'; fsDate = '8.4px'; barH = '23px'; fsBar = '9.5px'; padY = '4px';
        } else if (equivMax <= 13) {
          imgW = '42px'; imgH = '30px'; fsName = '10px'; fsSub = '8.6px'; fsDate = '7.8px'; barH = '20px'; fsBar = '9px'; padY = '3px';
        } else {
          imgW = '36px'; imgH = '26px'; fsName = '9px'; fsSub = '7.8px'; fsDate = '7.2px'; barH = '18px'; fsBar = '8.4px'; padY = '2px';
        }

        const theadHtml = `
          <thead>
            <tr>
              <th style="width:34%; padding:4px 8px; text-align:left; border-right:1px solid rgba(255,255,255,0.18);">
                <div style="display:flex; align-items:center; justify-content:space-between; font-size:9.5px;">
                  <span>${t('ganttColEquip')}</span>
                  <span style="color:#bae6fd; font-weight:500;">${t('ganttColTimeQty')}</span>
                </div>
              </th>
              <th style="width:66%; padding:0;">
                <div style="display:grid; grid-template-columns:repeat(${periods.length}, minmax(0, 1fr));">
                  ${periods.map(p => `
                    <div style="text-align:center; padding:3px 1px; border-right:1px solid rgba(255,255,255,0.14); ${p.isHoliday ? 'background:#be123c;' : ''}">
                      <div style="font-size:8.5px; font-weight:700; line-height:1.15;">${p.weekLabel.replace('W', '')}</div>
                      <div style="font-size:7.5px; color:#bae6fd; font-weight:500; line-height:1.15;">${p.dateLabel}</div>
                    </div>
                  `).join('')}
                </div>
              </th>
            </tr>
          </thead>
        `;

        const renderEquipRow = ({ eq, idx }) => {
          const cat = getCategoryInfo(eq.category);
          const eqStartMs = Math.max(timelineStartMs, parseISODate(eq.startDate).getTime());
          const eqEndMs = Math.min(timelineEndMs, parseISODate(eq.endDate).getTime());
          const isVisible = eqEndMs >= timelineStartMs && eqStartMs <= timelineEndMs;
          const leftPct = isVisible ? ((eqStartMs - timelineStartMs) / totalSpanMs) * 100 : 0;
          const widthPct = isVisible ? Math.max(2.5, ((eqEndMs - eqStartMs) / totalSpanMs) * 100) : 0;
          const qtyDisplay = eq.qtyLabel || String(eq.qty);
          const parts = eqNameParts(eq);
          return `
            <tr>
              <td class="gt-info-cell">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
                  <div style="display:flex; align-items:center; gap:6px; min-width:0; flex:1;">
                    <span style="width:19px; height:19px; border-radius:5px; display:inline-flex; align-items:center; justify-content:center; font-size:9px; font-weight:700; flex-shrink:0; background:${cat.bg}; color:${cat.text};">${idx + 1}</span>
                    <img src="${getEquipImageSrc(eq)}" alt="${escapeHtml(eqNamePlain(eq))}" loading="eager" decoding="sync" class="gt-thumb" />
                    <div style="min-width:0; flex:1;">
                      <div class="gt-name-vi">${escapeHtml(parts[0])}</div>
                      ${parts[1] ? `<div class="gt-name-en">${escapeHtml(parts[1])}</div>` : ''}
                      <div class="gt-date">${formatDDMMYYYY(eq.startDate)} → ${formatDDMMYYYY(eq.endDate)}</div>
                    </div>
                  </div>
                  <span style="padding:2px 7px; border-radius:999px; font-weight:700; font-size:9.5px; flex-shrink:0; background:${cat.bg}; color:${cat.text};">${escapeHtml(qtyDisplay)}</span>
                </div>
              </td>
              <td class="gt-bar-cell">
                <div class="gt-bar-track">
                  <div style="position:absolute; inset:0; display:grid; grid-template-columns:repeat(${periods.length}, minmax(0, 1fr)); pointer-events:none;">
                    ${periods.map(p => `<div style="border-right:1px solid #f1f5f9; height:100%;" class="${(!p.isHoliday && p.isRainy) ? 'mx-zero-rainy' : ''}"></div>`).join('')}
                  </div>
                  ${holidayIdx >= 0 ? `<div class="holiday-hatch" style="position:absolute; top:0; bottom:0; border-left:1px solid rgba(252,165,165,0.65); border-right:1px solid rgba(252,165,165,0.65); left:${holidayLeftPct}%; width:${holidayWidthPct}%; z-index:2; pointer-events:none;"></div>` : ''}
                  ${isVisible ? `
                    <div class="gt-bar-pill" style="left:${leftPct}%; width:${widthPct}%; background:linear-gradient(90deg, ${cat.color}, ${cat.color}dd); z-index:1;">
                      <span style="overflow:hidden; text-overflow:ellipsis;">${escapeHtml(qtyDisplay)} ${t('ganttUnit')}</span>
                      <span style="opacity:0.88; font-size:8px; margin-left:6px; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(catLabel(eq.category))}</span>
                    </div>
                  ` : `<span style="font-size:8.5px; color:#94a3b8; font-style:italic; padding-left:10px;">Ngoài khung thời gian dự án</span>`}
                </div>
              </td>
            </tr>
          `;
        };

        const totalPages = chunks.length;
        const baseTitle = t('equipGanttTitle') || 'Tiến Độ Huy Động Thiết Bị / Equipment Mobilization Gantt';
        host.innerHTML = chunks.map((chunk, pIdx) => {
          const isFirst = pIdx === 0;
          const bodyAvailMm = isFirst ? 119.5 : 203.5;
          const rowHMm = Math.min(24, Math.max(10.5, bodyAvailMm / Math.max(1, chunk.length)));
          const cssVars = `--gt-img-w:${imgW};--gt-img-h:${imgH};--gt-fs-name:${fsName};--gt-fs-sub:${fsSub};--gt-fs-date:${fsDate};--gt-bar-h:${barH};--gt-fs-bar:${fsBar};--gt-pad-y:${padY};--gt-row-h:${rowHMm.toFixed(2)}mm;`;
          const pageTitle = isFirst ? baseTitle : `${baseTitle} (Tiếp theo / Cont.)`;
          const badge = totalPages > 1
            ? `Trang ${pIdx + 1}/${totalPages} • ${chunk.length} thiết bị`
            : `${chunk.length} thiết bị`;
          return `
            <div class="gantt-print-page ${isFirst ? 'is-first-page' : ''}" style="${cssVars}">
              <div class="gantt-print-head">
                <h3>${escapeHtml(pageTitle)}</h3>
                <span class="gantt-print-badge">${escapeHtml(badge)}</span>
              </div>
              <div class="gantt-print-table-wrap">
                <table class="gantt-print-table">
                  ${theadHtml}
                  <tbody>
                    ${chunk.map(renderEquipRow).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `;
        }).join('');

        tabEquip.classList.add('has-gantt-print-pages');
      } catch (err) {
        console.warn('[Gantt Print] Balanced pagination fallback:', err);
        host.innerHTML = '';
        tabEquip.classList.remove('has-gantt-print-pages');
      }
    }

    function prepareForPrint() {
      const mode = document.body.dataset.printMode;
      if (mode === 'org' || mode === 'timeline' || mode === 'schedule-pdf' || mode === 'iso' || mode === 'none') return;
      const _isoSt = document.getElementById('cbcDynamicIsoPageStyle'); if (_isoSt) _isoSt.remove();
      document.body.dataset.printMode = 'mob';
      if (_isPreparedForPrint) return;
      _isPreparedForPrint = true;
      const coverSec = document.getElementById('printCoverSection');
      if (coverSec) {
        if (state.project.showCoverPage === false) coverSec.style.setProperty('display', 'none', 'important');
        else coverSec.style.removeProperty('display');
      }
      const activePanel = document.querySelector('.tab-panel:not(.hidden)');
      _prePrintActiveTabId = activePanel ? activePanel.id : 'tab-overview';

      // Tạm mở các tab biểu đồ để chụp snapshot PNG sắc nét đúng tỷ lệ full chiều ngang A3 (1480px)
      const tabOverview = document.getElementById('tab-overview');
      const tabEquip = document.getElementById('tab-equipment');
      if (tabOverview) tabOverview.classList.remove('hidden');
      if (tabEquip) tabEquip.classList.remove('hidden');

      captureChartPrintSnapshot(manpowerChartInstance, 'manpowerChartPrintImg', 1480, 475);
      captureChartPrintSnapshot(equipHistChartInstance, 'equipHistChartPrintImg', 1480, 230);
      fitMilestonesToSinglePrintPage();
      buildBalancedMatrixPrintPages();
      buildBalancedGanttPrintPages();
    }
    function fitMilestonesToSinglePrintPage() {
      const sec = document.getElementById('mobMilestoneSection');
      if (!sec) return;
      // Bố cục in 1 trang A3 đã dùng flex/grid 216mm tự giãn đều khi thêm/bớt mốc (không dùng zoom làm nhỏ trang)
      sec.style.zoom = '';
      const count = (state && Array.isArray(state.milestones)) ? state.milestones.length : 0;
      const tracks = sec.querySelectorAll('.ms-tl-track');
      const trackH = count >= 13 ? '17px' : (count >= 11 ? '20px' : (count <= 6 ? '28px' : '24px'));
      tracks.forEach(tr => tr.style.setProperty('height', trackH, 'important'));
    }
    function restoreAfterPrint() {
      if (!_isPreparedForPrint) return;
      const msSec = document.getElementById('mobMilestoneSection');
      if (msSec) {
        msSec.style.zoom = '';
        msSec.querySelectorAll('.ms-tl-track').forEach(tr => tr.style.removeProperty('height'));
      }
      const tabMatrix = document.getElementById('tab-matrix');
      const host = document.getElementById('matrixPrintPages');
      if (host) host.innerHTML = '';
      if (tabMatrix) tabMatrix.classList.remove('has-print-pages');
      const tabEquip = document.getElementById('tab-equipment');
      const gHost = document.getElementById('ganttPrintPages');
      if (gHost) gHost.innerHTML = '';
      if (tabEquip) tabEquip.classList.remove('has-gantt-print-pages');
      const targetId = _prePrintActiveTabId || 'tab-overview';
      document.querySelectorAll('.tab-panel').forEach(el => {
        if (el.id === targetId) el.classList.remove('hidden');
        else el.classList.add('hidden');
      });
      _prePrintActiveTabId = null;
      _isPreparedForPrint = false;
      requestAnimationFrame(() => {
        if (manpowerChartInstance) { manpowerChartInstance.resize(); manpowerChartInstance.update('none'); }
        if (equipHistChartInstance) { equipHistChartInstance.resize(); equipHistChartInstance.update('none'); }
      });
    }
    window.addEventListener('beforeprint', () => {
      try { if (typeof gsap !== 'undefined' && gsap.globalTimeline) gsap.globalTimeline.pause(); } catch (e) {}
      prepareForPrint();
    });
    window.addEventListener('afterprint', () => {
      restoreAfterPrint();
      try { if (typeof gsap !== 'undefined' && gsap.globalTimeline) gsap.globalTimeline.resume(); } catch (e) {}
    });
    async function triggerMobPrint() {
      document.body.dataset.printMode = 'mob';
      prepareForPrint();
      const mobRoot = document.getElementById('module-mob-shell') || document.body;
      await preloadAndDecodePrintImages(mobRoot);
      requestAnimationFrame(() => setTimeout(() => window.print(), 100));
    }
    document.getElementById('btnPrint').addEventListener('click', () => {
      triggerMobPrint();
    });


    // Admin Auth & Cloud Publishing Events
    function closeAdminModal() {
      const m = document.getElementById('adminLoginModal');
      m.classList.add('hidden');
      m.classList.remove('flex');
      document.getElementById('adminLoginError').classList.add('hidden');
    }

    document.getElementById('btnAdminAuth').addEventListener('click', () => {
      if (isAdmin) {
        isAdmin = false;
        adminAccessToken = '';
        adminRefreshToken = '';
        adminTokenExpiresAt = 0;
        renderAll();
        showToast('Đã chuyển sang chế độ Chỉ xem (Viewer)');
      } else {
        const cfg = getActiveCloudConfig();
        const hint = document.getElementById('adminLoginHint');
        hint.textContent = (cfg.supabaseUrl && cfg.supabaseAnonKey)
          ? 'Đăng nhập 1 lần để mở khóa chỉnh sửa & lưu Cloud cho cả Nhân lực & Thiết bị và Tổ chức & RACI.'
          : 'Chưa cấu hình Supabase: nhập mật khẩu Admin cục bộ đã thiết lập trong Cài đặt để mở khóa.';
        const m = document.getElementById('adminLoginModal');
        m.classList.remove('hidden');
        m.classList.add('flex');
      }
    });

    document.getElementById('btnCloseAdminModal').addEventListener('click', closeAdminModal);
    document.getElementById('btnCancelAdmin').addEventListener('click', closeAdminModal);

    document.getElementById('btnSubmitAdminLogin').addEventListener('click', async () => {
      const email = document.getElementById('adminEmail').value.trim();
      const password = document.getElementById('adminPassword').value;
      const errEl = document.getElementById('adminLoginError');
      const cfg = getActiveCloudConfig();

      if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
        try {
          const res = await fetch(`${cfg.supabaseUrl}/auth/v1/token?grant_type=password`, {
            method: 'POST',
            headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
          });
          const data = await res.json();
          if (res.ok && data.access_token) {
            adminAccessToken = data.access_token;
            adminRefreshToken = data.refresh_token || '';
            adminTokenExpiresAt = Date.now() + Math.max(60, (Number(data.expires_in) || 3600) - 90) * 1000;
            isAdmin = true;
            closeAdminModal();
            renderAll();
            showToast('Đăng nhập Admin thành công!');
            fetchCloudProjectList();
          } else {
            errEl.textContent = data.error_description || data.msg || data.message || ('Lỗi (' + res.status + '): Sai Email hoặc Mật khẩu Admin');
            errEl.classList.remove('hidden');
          }
        } catch (e) {
          errEl.textContent = 'Không thể kết nối Supabase Auth';
          errEl.classList.remove('hidden');
        }
      } else {
        const _localAdminPwd = (typeof appState !== 'undefined' && appState && appState.adminPassword) ? String(appState.adminPassword).trim() : ''; if (_localAdminPwd && password === _localAdminPwd) {
          isAdmin = true;
          closeAdminModal();
          renderAll();
          showToast('Đã mở khóa Admin (Cục bộ)');
        } else {
          errEl.textContent = 'Sai mật khẩu Admin hoặc chưa cấu hình Supabase Auth.';
          errEl.classList.remove('hidden');
        }
      }
    });

    document.getElementById('btnPublishCloud').addEventListener('click', saveToSupabase);

    wireProjectManager();

    // Tự động điền tên Anh/Trung khi đang gõ tên Việt (trừ ô người dùng đã tự nhập)
    (function wireAutoTranslateInputs() {
      function wire(viId, enId, zhId) {
        const vi = document.getElementById(viId), en = document.getElementById(enId), zh = document.getElementById(zhId);
        if (!vi || !en || !zh) return;
        let timer = null, seq = 0;
        [en, zh].forEach(el => el.addEventListener('input', () => {
          if (el.value.trim()) el.dataset.touched = '1'; else delete el.dataset.touched;
        }));
        vi.addEventListener('input', () => {
          clearTimeout(timer);
          timer = setTimeout(async () => {
            const my = ++seq;
            const tr = await autoTranslate(vi.value);
            if (my !== seq) return;
            if (!en.dataset.touched) en.value = tr.en;
            if (!zh.dataset.touched) zh.value = tr.zh;
          }, 450);
        });
      }
      wire('newMsLabel', 'newMsLabelEn', 'newMsLabelZh');
      wire('eqName', 'eqNameEn', 'eqNameZh');
      wire('roleName', 'roleNameEn', 'roleNameZh');
    })();

    // Init
    window.addEventListener('DOMContentLoaded', () => {
      bindLogoUpload('inputContractorLogo', 'contractorLogo', 'Logo Tổng thầu');
      bindLogoUpload('inputClientLogo', 'clientLogo', 'Logo Chủ đầu tư');
      bindLogoUpload('inputHeaderBgImage', 'headerBgImage', 'Ảnh nền Header');
      bindLogoUpload('inputFooterLeftImage', 'footerLeftImage', 'Ảnh trái Footer');
      bindLogoUpload('inputFooterRightImage', 'footerRightImage', 'Ảnh phải Footer');
      document.getElementById('btnClearHeaderBg').addEventListener('click', () => {
        delete state.project.headerBgImage; renderHeaderFooter(); showToast('Đã xóa ảnh nền Header');
      });
      document.getElementById('btnClearFooterLeftImg').addEventListener('click', () => {
        delete state.project.footerLeftImage; renderHeaderFooter(); showToast('Đã xóa ảnh trái Footer');
      });
      document.getElementById('btnClearFooterRightImg').addEventListener('click', () => {
        delete state.project.footerRightImage; renderHeaderFooter(); showToast('Đã xóa ảnh phải Footer');
      });
      document.getElementById('cfgHeaderBgColor').addEventListener('input', (e) => {
        state.project.headerBgColor = e.target.value; renderHeaderFooter();
      });
      document.getElementById('cfgHeaderOverlay').addEventListener('change', (e) => {
        state.project.headerOverlay = e.target.checked; renderHeaderFooter();
      });
      document.getElementById('cfgFooterBgColor').addEventListener('input', (e) => {
        state.project.footerBgColor = e.target.value; renderHeaderFooter();
      });
      document.getElementById('cfgFooterLeftText').addEventListener('input', (e) => {
        state.project.footerLeftText = e.target.value;
        document.getElementById('footerLeftText').textContent = e.target.value;
        document.getElementById('printFooterLeftText').textContent = e.target.value;
      });
      document.getElementById('cfgFooterRightText').addEventListener('input', (e) => {
        state.project.footerRightText = e.target.value;
        document.getElementById('footerRightText').textContent = e.target.value;
        document.getElementById('printFooterRightText').textContent = e.target.value;
      });
      document.getElementById('cfgShowCoverPage').addEventListener('change', (e) => {
        state.project.showCoverPage = e.target.checked;
        renderCoverPage(generatePeriods(), computeMetrics(generatePeriods()));
      });
      [
        ['cfgCoverTitleVi', 'coverTitleVi'],
        ['cfgCoverTitleEn', 'coverTitleEn'],
        ['cfgCoverTitleZh', 'coverTitleZh'],
        ['cfgCoverDocTag', 'coverDocTag'],
        ['cfgCoverDocTagEn', 'coverDocTagEn'],
        ['cfgCoverDocTagZh', 'coverDocTagZh'],
        ['cfgCoverDocCode', 'coverDocCode'],
        ['cfgCoverClient', 'coverClient'],
        ['cfgCoverContractor', 'coverContractor'],
        ['cfgCoverPackage', 'coverPackage'],
        ['cfgCoverLocation', 'coverLocation'],
        ['cfgCoverIssueDate', 'coverIssueDate'],
        ['cfgCoverSubtitle', 'coverSubtitle']
      ].forEach(([elId, propKey]) => {
        const el = document.getElementById(elId);
        if (el) {
          el.addEventListener('input', (e) => {
            state.project[propKey] = e.target.value;
            renderCoverPage(generatePeriods(), computeMetrics(generatePeriods()));
          });
        }
      });
      const updateFooterLogoSize = (key, val) => {
        const clamped = Math.min(96, Math.max(16, Number(val) || 32));
        state.project[key] = clamped;
        renderHeaderFooter();
      };
      document.getElementById('cfgFooterLeftSize').addEventListener('input', (e) => {
        updateFooterLogoSize('footerLeftLogoHeight', e.target.value);
      });
      document.getElementById('btnFooterLeftSizeDec').addEventListener('click', () => {
        updateFooterLogoSize('footerLeftLogoHeight', (Number(state.project.footerLeftLogoHeight) || 32) - 4);
      });
      document.getElementById('btnFooterLeftSizeInc').addEventListener('click', () => {
        updateFooterLogoSize('footerLeftLogoHeight', (Number(state.project.footerLeftLogoHeight) || 32) + 4);
      });
      document.getElementById('cfgFooterRightSize').addEventListener('input', (e) => {
        updateFooterLogoSize('footerRightLogoHeight', e.target.value);
      });
      document.getElementById('btnFooterRightSizeDec').addEventListener('click', () => {
        updateFooterLogoSize('footerRightLogoHeight', (Number(state.project.footerRightLogoHeight) || 32) - 4);
      });
      document.getElementById('btnFooterRightSizeInc').addEventListener('click', () => {
        updateFooterLogoSize('footerRightLogoHeight', (Number(state.project.footerRightLogoHeight) || 32) + 4);
      });
      [
        ['cfgProjectName', 'name'],
        ['cfgPackageName', 'packageName'],
        ['cfgProjectLocation', 'location'],
        ['cfgContractor', 'contractor'],
        ['cfgClient', 'client']
      ].forEach(([elId, fieldKey]) => {
        const el = document.getElementById(elId);
        if (el) {
          el.addEventListener('input', (e) => {
            if (typeof state !== 'undefined' && state && state.project) {
              state.project[fieldKey] = e.target.value;
            }
            if (typeof syncSettingsAToB === 'function') {
              syncSettingsAToB({ includeLogos: false, notify: false });
            }
            if (typeof renderHeaderFooter === 'function') renderHeaderFooter();
            if (typeof syncDossierFramesMeta === 'function') syncDossierFramesMeta();
          });
        }
      });
      document.getElementById('btnClearContractorLogo').addEventListener('click', () => {
        delete state.project.contractorLogo;
        if (typeof syncLogoAToB === 'function') syncLogoAToB('contractorLogo', '');
        renderLogos();
        showToast('Đã xóa Logo Tổng thầu');
      });
      document.getElementById('btnClearClientLogo').addEventListener('click', () => {
        delete state.project.clientLogo;
        if (typeof syncLogoAToB === 'function') syncLogoAToB('clientLogo', '');
        renderLogos();
        showToast('Đã xóa Logo Chủ đầu tư');
      });
      const now = new Date();
      const tsText = `Cập nhật: ${now.toLocaleDateString('vi-VN')}`;
      document.getElementById('footerTimestamp').textContent = tsText;
      document.getElementById('printFooterTimestamp').textContent = tsText;
      const cfg = getActiveCloudConfig();
      document.getElementById('cfgSupaUrl').value = cfg.supabaseUrl;
      document.getElementById('cfgSupaKey').value = cfg.supabaseAnonKey;
      document.getElementById('cfgProjectSlug').value = cfg.projectSlug;
      initAstryxTheme();
      initOrgModuleLocal().then(() => {
        renderAll();
        const mainEl = document.getElementById('appMain');
        if (URL_SLUG && cfg.supabaseUrl && cfg.supabaseAnonKey) mainEl.classList.add('project-loading');
        loadFromSupabase().then(loaded => {
          if (loaded) showToast('Đã tải dữ liệu mới nhất (Nhân lực + Tổ chức & RACI) từ Supabase!');
        }).finally(() => {
          mainEl.classList.remove('project-loading');
          renderAll();
          fetchCloudProjectList();
        });
        loadGlossaryFromCloud();
      });
    });
  


    if (typeof pdfjsLib !== 'undefined') {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }

    // =========================================================================
    // GLOBAL RUNTIME VARIABLES & ADMIN AUTH STATE
    // =========================================================================
    const DB_NAME = 'SiteOrgChartManagerDB_v1';
    const STORE_NAME = 'app_state_store';
    let dbInstance = null;

    let pdfDoc = null;
    let pdfCurrentPage = 1;
    let viewerState = {
      scale: 1,
      translateX: 0,
      translateY: 0,
      rotation: 0,
      naturalWidth: 1200,
      naturalHeight: 850,
      isDragging: false,
      startX: 0,
      startY: 0
    };

    let tempScannedList = [];
    let selectingStandardJdForPersonId = null;
    let currentEditingRole = { groupIdx: 0, roleIdx: 0 };

    // Admin Mode State (Đồng bộ 100% với phân quyền Supabase Auth của Phân hệ 1)
    let isAdminAuthenticated = false;

    function applyAdminModeUI() {
      isAdminAuthenticated = !!isAdmin;
      document.body.classList.toggle('viewer-mode', !isAdminAuthenticated);
      const btn = document.getElementById('btn-admin-mode');
      const icon = document.getElementById('admin-mode-icon');
      const lbl = document.getElementById('admin-mode-label');
      const notice = document.getElementById('viewer-mode-notice');

      if (btn && lbl) {
        if (isAdminAuthenticated) {
          btn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold shadow-sm transition';
          lbl.textContent = 'Admin (Đang mở)';
          if (icon) icon.setAttribute('data-lucide', 'unlock');
        } else {
          btn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold shadow-sm transition';
          lbl.textContent = 'Chế độ Xem';
          if (icon) icon.setAttribute('data-lucide', 'lock');
        }
      }
      if (notice) {
        notice.classList.add('hidden', 'ax-dedup-hidden');
      }
      const setupPwdInp = document.getElementById('setup-admin-password');
      if (setupPwdInp) setupPwdInp.value = appState.adminPassword || '';
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function handleAdminModeButtonClick() {
      document.getElementById('btnAdminAuth')?.click();
    }

    function openAdminLoginModal() {
      if (!isAdmin) {
        document.getElementById('btnAdminAuth')?.click();
      }
    }

    function submitAdminLogin() {
      const entered = (document.getElementById('admin-password-input')?.value || '').trim();
      const validPwd = (appState.adminPassword || '').trim();
      if (validPwd && entered === validPwd) {
        isAdmin = true;
        isAdminAuthenticated = true;
        closeModal('admin-login-modal');
        applyAdminUI();
        renderAll();
        showToast('Đã mở khóa Chế độ Admin cục bộ!');
      } else {
        showToast('Mật khẩu Admin không chính xác!', true);
      }
    }

    function lockAdminMode() {
      isAdmin = false;
      adminAccessToken = '';
      adminRefreshToken = '';
      adminTokenExpiresAt = 0;
      isAdminAuthenticated = false;
      selectingStandardJdForPersonId = null;
      const setupSec = document.getElementById('folder-setup');
      if (setupSec && !setupSec.classList.contains('hidden')) {
        switchFolder('org');
      }
      applyAdminUI();
      renderAll();
      showToast('Đã khóa về Chế độ Xem (Chỉ đọc).');
    }

    function updateAdminPassword() {
      if (!requireAdminAccess()) return;
      const newPwd = (document.getElementById('setup-admin-password')?.value || '').trim();
      if (!newPwd || newPwd.length < 4) {
        return showToast('Mật khẩu Admin phải có ít nhất 4 ký tự!', true);
      }
      appState.adminPassword = newPwd;
      saveToIndexedDB();
      showToast('Đã cập nhật mật khẩu cục bộ dự phòng! (Admin Cloud dùng tài khoản Supabase Auth của hệ thống).');
    }

    function requireAdminAccess() {
      if (isAdmin || isAdminAuthenticated) return true;
      openAdminLoginModal();
      showToast('Vui lòng đăng nhập Tài khoản Admin Supabase để chỉnh sửa!', true);
      return false;
    }

    // =========================================================================
    // UNIFIED SUPABASE CLOUD ENGINE (DÙNG CHUNG NỀN TẢNG SUPABASE INDEX 1)
    // =========================================================================
    function getCloudProjectId() {
      return currentSlug || 'th-hung-yen';
    }

    function updateSupabaseStatusBadge(text, isError = false) {
      const el = document.getElementById('supabase-sync-status');
      if (!el) return;
      el.textContent = text;
      el.className = isError
        ? 'px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[11px]'
        : 'px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]';
    }

    const SUPABASE_SETUP_SQL = `CREATE TABLE IF NOT EXISTS tender_projects (
  slug TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE tender_projects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Read" ON tender_projects;
CREATE POLICY "Public Read" ON tender_projects FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin Write" ON tender_projects;
CREATE POLICY "Admin Write" ON tender_projects FOR ALL TO authenticated USING (true) WITH CHECK (true);`;

    function copySupabaseGrantSql() {
      const ta = document.createElement('textarea');
      ta.value = SUPABASE_SETUP_SQL;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Đã copy lệnh SQL chuẩn bảng tender_projects (Supabase Index 1)!');
    }

    let cloudProjectsCache = [];

    function syncOrgCloudProjectsFromUnified() {
      cloudProjectsCache = (cloudProjects || []).map(p => ({
        id: p.slug,
        project_name: p.name || p.slug,
        updated_at: p.updated_at,
        data: { project: { name: p.name || p.slug, client: p.client || '' } }
      }));
      const cfg = getActiveCloudConfig();
      const idInp = document.getElementById('sb-cloud-project-id');
      const urlInp = document.getElementById('sb-cloud-url');
      const keyInp = document.getElementById('sb-cloud-key');
      if (idInp && document.activeElement !== idInp) idInp.value = currentSlug;
      if (urlInp && document.activeElement !== urlInp) urlInp.value = cfg.supabaseUrl;
      if (keyInp && document.activeElement !== keyInp) keyInp.value = cfg.supabaseAnonKey;
      renderCloudProjectsUI();
    }

    function renderCloudProjectsUI() {
      const currentId = getCloudProjectId();
      const wrap = document.getElementById('public-project-switcher-wrap');
      const sel = document.getElementById('public-project-switcher');

      if (wrap && sel) {
        if (cloudProjectsCache.length > 0 && isAdminAuthenticated) {
          wrap.classList.remove('hidden');
          wrap.classList.add('inline-flex');
          const exists = cloudProjectsCache.some(r => r.id === currentId);
          let opts = cloudProjectsCache.map(r => {
            const labelName = r.project_name || r.id;
            return `<option value="${escapeHtml(r.id)}" ${r.id === currentId ? 'selected' : ''}>${escapeHtml(labelName)} (${escapeHtml(r.id)})</option>`;
          }).join('');
          if (!exists) {
            opts = `<option value="${escapeHtml(currentId)}" selected>[Chưa lưu] ${escapeHtml(appState.project?.name || currentId)}</option>` + opts;
          }
          sel.innerHTML = opts;
        } else {
          wrap.classList.add('hidden');
          wrap.classList.remove('inline-flex');
        }
      }

      const cntEl = document.getElementById('cloud-projects-total-count');
      const listBox = document.getElementById('cloud-projects-list-box');
      if (cntEl) cntEl.textContent = String(cloudProjectsCache.length);
      if (listBox) {
        if (!cloudProjectsCache.length) {
          listBox.innerHTML = `<div class="text-slate-400 italic text-[11px] col-span-2">Chưa có dự án nào trên bảng tender_projects. Hãy đăng nhập Admin và bấm "Lưu Cloud".</div>`;
        } else {
          listBox.innerHTML = cloudProjectsCache.map(r => {
            const active = r.id === currentId;
            const title = r.project_name || r.id;
            const clientName = r.data?.project?.client || '';
            const upd = r.updated_at ? new Date(r.updated_at).toLocaleDateString('vi-VN') : '';
            return `
              <div class="p-2.5 rounded-xl border ${active ? 'border-emerald-400 bg-emerald-50/70' : 'border-slate-200 bg-slate-50/60'} flex items-center justify-between gap-2">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    ${active ? '<span class="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold shrink-0">ĐANG MỞ</span>' : ''}
                    <span class="font-bold text-slate-900 truncate">${escapeHtml(title)}</span>
                  </div>
                  <div class="text-[10px] text-slate-500 truncate mt-0.5">
                    Slug: <code class="text-slate-700 font-semibold">${escapeHtml(r.id)}</code> ${clientName ? `• CĐT: ${escapeHtml(clientName)}` : ''} ${upd ? `• ${upd}` : ''}
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  ${!active ? `<button type="button" onclick="switchCloudProjectById('${escapeHtml(r.id)}')" class="px-2 py-1 rounded-lg bg-white hover:bg-emerald-100 border border-slate-200 text-[11px] font-bold text-slate-800">Mở</button>` : ''}
                  <button type="button" onclick="copyShareLinkForId('${escapeHtml(r.id)}')" class="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[11px] font-semibold text-blue-700" title="Copy link gửi khách">Link</button>
                </div>
              </div>
            `;
          }).join('');
        }
      }
    }

    async function switchCloudProjectById(projectId) {
      if (!projectId) return;
      await openProject(projectId);
    }

    function createNewProjectFromTemplate() {
      if (!requireAdminAccess()) return;
      document.getElementById('btnCloneCurrentProject')?.click();
    }

    function copyShareLinkForId(projectId) {
      copyShareUrl(projectId);
    }

    function copyClientShareLink() {
      copyShareUrl(currentSlug);
    }

    async function saveProjectToSupabase(silent = false) {
      if (!requireAdminAccess()) return;
      const inpSlug = document.getElementById('sb-cloud-project-id')?.value.trim();
      if (inpSlug) {
        const cleanSlug = slugify(inpSlug);
        if (cleanSlug) currentSlug = cleanSlug;
      }
      await saveToSupabase();
      updateSupabaseStatusBadge('Đã đồng bộ lên tender_projects (' + new Date().toLocaleTimeString('vi-VN') + ')');
    }

    async function loadProjectFromSupabase(silent = false) {
      const inpSlug = document.getElementById('sb-cloud-project-id')?.value.trim();
      const target = (inpSlug ? slugify(inpSlug) : '') || currentSlug;
      if (!silent) showAiProgress('Đang tải hồ sơ từ Supabase Cloud...', `Mã hồ sơ: ${target}`);
      const ok = await loadFromSupabase(target);
      if (!silent) hideAiProgress();
      if (ok) {
        currentSlug = target;
        renderAll();
        updateSupabaseStatusBadge('Đã tải bản Cloud (' + target + ')');
        if (!silent) showToast(`Đã tải dữ liệu dự án "${target}" (cả 2 phân hệ) từ Supabase!`);
      } else if (!silent) {
        updateSupabaseStatusBadge('Chưa có dữ liệu trên Cloud cho mã ' + target, true);
        showToast(`Chưa có dữ liệu trên bảng tender_projects cho mã "${target}"!`, true);
      }
      return ok;
    }

    // =========================================================================
    // DEFAULT DATA LIBRARIES
    // =========================================================================
    const DEFAULT_ROLE_GROUPS = [
      {
        groupName: 'An toàn – HSE',
        roles: [
          { title: 'Trưởng ban An toàn (HSE Manager)', func: 'Tổ chức, điều hành toàn bộ hệ thống quản lý An toàn – Sức khỏe – Môi trường (HSE) tại công trường.', duties: '- Lập kế hoạch HSE tổng thể, đánh giá rủi ro (JSA/HIRA) trước thi công.\n- Kiểm soát cấp phép làm việc nguy hiểm (PTW: làm việc trên cao, không gian hạn chế, hàn cắt, nâng hạ).\n- Tổ chức huấn luyện an toàn đầu vào, Toolbox Meeting hàng ngày và diễn tập ứng phó khẩn cấp.\n- Báo cáo trực tiếp Giám đốc dự án / Chỉ huy trưởng và đình chỉ thi công ngay khi mất an toàn.', auth: '- Quyền đình chỉ ngay các hoạt động thi công vi phạm nghiêm trọng quy định an toàn.\n- Yêu cầu nhà thầu phụ bổ sung biện pháp che chắn, PPE đạt chuẩn.', req: 'Tốt nghiệp ĐH BHLĐ/Kỹ thuật; Chứng chỉ hành nghề ATVSLĐ; Tối thiểu 5 năm kinh nghiệm.', kpi: '0 tai nạn lao động nghiêm trọng; 100% công nhân được huấn luyện đầu vào.' },
          { title: 'Cán bộ an toàn (HSE Officer)', func: 'Giám sát trực tiếp việc tuân thủ nội quy an toàn, vệ sinh môi trường và PCCC tại hiện trường.', duties: '- Tuần tra hiện trường hàng ngày, ghi nhận và đôn đốc khắc phục các điểm mất an toàn.\n- Kiểm tra tình trạng giàn giáo, thiết bị nâng, tủ điện thi công, bình chữa cháy.\n- Hướng dẫn công nhân sử dụng đúng phương tiện bảo vệ cá nhân (PPE).', auth: '- Nhắc nhở, lập biên bản vi phạm an toàn đối với tổ đội/thầu phụ.\n- Tạm dừng công việc cục bộ tại vị trí chưa đảm bảo an toàn.', req: 'CĐ/ĐH chuyên ngành liên quan; Chứng chỉ huấn luyện ATVSLĐ nhóm 2.', kpi: 'Tỷ lệ khắc phục lỗi an toàn trong ngày đạt >95%.' },
          { title: 'Y tế công trường', func: 'Chăm sóc sức khỏe ban đầu, sơ cấp cứu và kiểm soát vệ sinh dịch tễ tại công trường.', duties: '- Trực trạm y tế công trường, thực hiện sơ cấp cứu kịp thời khi có sự cố.\n- Quản lý tủ thuốc, vật tư y tế và hồ sơ khám sức khỏe định kỳ của người lao động.\n- Kiểm tra vệ sinh an toàn thực phẩm, nước uống và điều kiện vệ sinh lán trại.', auth: '- Đề xuất chuyển tuyến cấp cứu và tạm nghỉ đối với công nhân không đủ sức khỏe làm việc.', req: 'Trung cấp/Cao đẳng Y sĩ hoặc Điều dưỡng; Chứng chỉ hành nghề khám chữa bệnh.', kpi: '100% ca sơ cứu được xử lý đúng quy trình trong <5 phút.' },
          { title: 'Bảo vệ', func: 'Đảm bảo an ninh trật tự, kiểm soát người và phương tiện, vật tư ra vào cổng công trường.', duties: '- Trực gác 24/7 tại các cổng và tuần tra hàng rào bảo vệ công trường.\n- Kiểm tra thẻ ra vào, đăng ký khách đến làm việc, đối chiếu phiếu xuất/nhập vật tư.\n- Ngăn chặn mất cắp tài sản, thiết bị và hỗ trợ phân luồng xe cơ giới.', auth: '- Từ chối cho vào công trường đối với người không có thẻ/PPE hoặc không đăng ký trước.\n- Tạm giữ phương tiện/vật tư ra cổng không có phiếu hợp lệ.', req: 'Sức khỏe tốt, lý lịch rõ ràng, ưu tiên có nghiệp vụ bảo vệ chuyên nghiệp.', kpi: '0 vụ thất thoát tài sản lớn; 100% xe ra vào được ghi sổ.' }
        ]
      },
      {
        groupName: 'Hiện trường',
        roles: [
          { title: 'Trưởng nhóm Kết cấu', func: 'Quản lý toàn diện kỹ thuật, chất lượng và tiến độ thi công phần kết cấu công trình.', duties: '- Điều phối kỹ sư giám sát kết cấu theo từng khu vực/phân khu thi công.\n- Kiểm tra bản vẽ Shopdrawing kết cấu, biện pháp cốp pha, giàn giáo, cốt thép, bê tông.\n- Chủ trì nghiệm thu nội bộ trước khi mời TVGS nghiệm thu.', auth: '- Phân công công việc cho các giám sát kết cấu và đôn đốc đội thi công.', req: 'Kỹ sư Xây dựng; Tối thiểu 5 năm kinh nghiệm thi công kết cấu.', kpi: 'Đạt 100% tiến độ đổ bê tông theo kế hoạch tuần/tháng.' },
          { title: 'Trưởng nhóm Kiến trúc', func: 'Điều hành thi công và kiểm soát chất lượng toàn bộ hạng mục xây trát, ốp lát, hoàn thiện.', duties: '- Lập kế hoạch triển khai hoàn thiện cuốn chiếu theo từng tầng/khu vực.\n- Kiểm soát mẫu vật liệu hoàn thiện, mockup căn hộ/khu vực mẫu trước khi thi công đại trà.\n- Phối hợp chặt chẽ với nhóm MEP để xử lý giao cắt trước khi đóng trần/trát tường.', auth: '- Yêu cầu làm lại các hạng mục hoàn thiện không đạt độ phẳng, thẩm mỹ.', req: 'Kỹ sư Xây dựng / Kiến trúc sư; Tối thiểu 4 năm kinh nghiệm hoàn thiện.', kpi: 'Tỷ lệ nghiệm thu đạt ngay lần đầu >95%.' },
          { title: 'Trưởng nhóm MEP', func: 'Quản lý toàn bộ công tác thi công, đấu nối, chạy thử hệ thống Cơ – Điện – Cấp thoát nước – PCCC.', duties: '- Chủ trì chồng ghép bản vẽ Combined MEP với kết cấu/kiến trúc để xử lý xung đột.\n- Giám sát lắp đặt đường ống, máng cáp, tủ điện, thiết bị và công tác Testing & Commissioning.\n- Phối hợp nghiệm thu PCCC với cơ quan chức năng.', auth: '- Điều phối các giám sát bộ môn Điện, HVAC, Cấp thoát nước, PCCC, ELV.', req: 'Kỹ sư Cơ điện; Tối thiểu 5 năm kinh nghiệm quản lý MEP dự án.', kpi: 'Hoàn thành T&C đúng tiến độ bàn giao.' },
          { title: 'Giám sát Kết cấu', func: 'Trực tiếp giám sát thi công cốt thép, cốp pha, bê tông, kết cấu thép tại khu vực được giao.', duties: '- Kiểm tra tim trục, cao độ, quy cách thép, chiều dày lớp bảo vệ trước khi đổ bê tông.\n- Theo dõi quá trình đổ bê tông, lấy mẫu nén và bảo dưỡng bê tông đúng tiêu chuẩn.\n- Lập nhật ký thi công và hồ sơ nghiệm thu công việc.', auth: '- Yêu cầu tổ đội chỉnh sửa ngay các sai lệch lắp dựng trước khi nghiệm thu.', req: 'Kỹ sư Xây dựng; Tối thiểu 2 năm kinh nghiệm.', kpi: '0 lỗi sai lệch hình học vượt dung sai TCVN.' },
          {
            title: 'Kỹ sư Giám sát Kết cấu thép',
            func: 'Chịu trách nhiệm giám sát kỹ thuật, chất lượng, tiến độ và an toàn lao động cho hạng mục gia công, vận chuyển và lắp dựng kết cấu thép tại công trường. Phối hợp với Ban chỉ huy công trường, Tư vấn giám sát và nhà thầu phụ để đảm bảo công trình thi công đúng bản vẽ thiết kế và tiêu chuẩn hiện hành.',
            duties: '- Giám sát kỹ thuật & lắp dựng: Kiểm tra cao độ, tim trục, bu lông neo trước khi lắp dựng; giám sát quy trình cẩu lắp, căn chỉnh, xiết bu lông, hàn liên kết và hoàn thiện hệ mái/vách tôn.\n- Kiểm soát chất lượng (QC): Đối chiếu vật tư, cấu kiện thép đầu vào với chứng chỉ chất lượng và bản vẽ shop drawing; theo dõi công tác sơn chống rỉ/chống cháy và lập hồ sơ nghiệm thu công việc, giai đoạn.\n- Quản lý tiến độ & biện pháp: Rà soát biện pháp thi công lắp dựng, kế hoạch cẩu/thiết bị nâng hạ; theo dõi tiến độ hàng ngày và đề xuất giải pháp xử lý vướng mắc ngoài hiện trường.\n- Điều phối & an toàn lao động: Điều phối tổ đội/nhà thầu phụ, kiểm tra trang bị bảo hộ, an toàn làm việc trên cao và thiết bị nâng hạ; ghi chép nhật ký công trường và báo cáo định kỳ.',
            auth: '- Kiểm tra, xác nhận nghiệm thu tim trục, cao độ bu lông neo và cấu kiện thép trước khi lắp dựng.\n- Yêu cầu tổ đội/nhà thầu phụ chỉnh sửa hoặc tạm dừng lắp dựng nếu phát hiện sai lệch kỹ thuật, bu lông/mối hàn không đạt chuẩn hoặc mất an toàn làm việc trên cao.',
            req: '- Học vấn: Tốt nghiệp Cao đẳng/Đại học chuyên ngành Xây dựng dân dụng & công nghiệp, Kết cấu công trình hoặc Cơ khí chế tạo/Xây dựng liên quan.\n- Kinh nghiệm: Ưu tiên có kinh nghiệm giám sát lắp dựng kết cấu thép/nhà xưởng công nghiệp (1–5 năm).\n- Chuyên môn & kỹ năng: Đọc hiểu tốt bản vẽ thiết kế, bản vẽ shop drawing và biện pháp thi công; nắm vững tiêu chuẩn/quy chuẩn thi công và nghiệm thu kết cấu thép. Thành thạo AutoCAD, MS Office (đặc biệt Excel).',
            kpi: '100% cấu kiện lắp dựng đạt dung sai TCVN; 0 sự cố mất an toàn cẩu lắp & làm việc trên cao; hoàn thành tiến độ lắp dựng đúng kế hoạch.'
          },
          { title: 'Giám sát Kiến trúc', func: 'Giám sát trực tiếp công tác xây, trát, chống thấm, ốp lát, sơn bả, lắp đặt cửa và nội thất.', duties: '- Kiểm tra chất lượng vữa xây, mạch vữa, độ thẳng đứng tường xây và thử nước chống thấm.\n- Kiểm soát cao độ trần, đường ron gạch, bề mặt sơn hoàn thiện.\n- Nghiệm thu khối lượng hoàn thành với tổ đội/thầu phụ.', auth: '- Từ chối nghiệm thu các vị trí hoàn thiện lỗi thẩm mỹ.', req: 'Kỹ sư Xây dựng / Kiến trúc; Tối thiểu 2 năm kinh nghiệm.', kpi: 'Đảm bảo tiến độ và chất lượng hoàn thiện khu vực phụ trách.' },
          { title: 'Giám sát Hoàn thiện', func: 'Chuyên trách kiểm soát chi tiết chất lượng hoàn thiện tinh và công tác bàn giao.', duties: '- Rà soát danh mục lỗi (Punchlist) từng phòng/khu vực trước khi bàn giao.\n- Đôn đốc nhà thầu phụ khắc phục triệt để các lỗi trầy xước, thấm dột, khe hở.', auth: '- Ký xác nhận hoàn thành khắc phục lỗi cho tổ đội.', req: 'Kỹ sư Xây dựng; Tỉ mỉ, có kinh nghiệm hoàn thiện cao cấp.', kpi: '100% punchlist đóng đúng hạn.' },
          { title: 'Giám sát Điện', func: 'Giám sát thi công hệ thống điện động lực, chiếu sáng, chống sét và tiếp địa.', duties: '- Kiểm tra lắp đặt ống luồn dây, thang máng cáp, kéo rải cáp, đấu nối tủ điện.\n- Thực hiện đo điện trở cách điện, điện trở tiếp địa theo tiêu chuẩn.', auth: '- Tạm dừng kéo cáp nếu tuyến ống/máng chưa được nghiệm thu.', req: 'Kỹ sư Điện; Tối thiểu 2 năm kinh nghiệm.', kpi: 'Đạt 100% thông số thí nghiệm điện.' },
          { title: 'Giám sát Cấp thoát nước', func: 'Giám sát thi công hệ thống cấp nước, thoát nước mưa, nước thải và trạm bơm.', duties: '- Kiểm tra độ dốc ống thoát nước, mối hàn ống PPR/HDPE và thử áp lực đường ống.\n- Giám sát lắp đặt thiết bị vệ sinh, bể tự hoại, hố ga.', auth: '- Yêu cầu thử áp lại nếu phát hiện rò rỉ.', req: 'Kỹ sư Cấp thoát nước; Tối thiểu 2 năm kinh nghiệm.', kpi: '0 sự cố rò rỉ đường ống sau thử áp.' },
          { title: 'Giám sát HVAC', func: 'Giám sát lắp đặt hệ thống điều hòa không khí, thông gió, tăng áp hút khói.', duties: '- Kiểm tra lắp đặt ống gió, bảo ôn, ống đồng, dàn lạnh, chiller/VRV và quạt thông gió.\n- Tham gia cân chỉnh lưu lượng gió và chạy thử hệ thống.', auth: '- Kiểm soát vật tư bảo ôn, tôn ống gió đúng chủng loại phê duyệt.', req: 'Kỹ sư Nhiệt lạnh / HVAC; Tối thiểu 2 năm kinh nghiệm.', kpi: 'Hệ thống đạt thông số thiết kế khi chạy thử.' },
          { title: 'Giám sát PCCC', func: 'Giám sát thi công hệ thống báo cháy tự động và chữa cháy Sprinkler, vách tường, trạm bơm PCCC.', duties: '- Kiểm tra lắp đặt đầu phun, van, ống chữa cháy, đầu báo khói/nhiệt theo bản vẽ thẩm duyệt.\n- Thực hiện thử áp lực tuyến ống PCCC và liên động hệ thống báo cháy.', auth: '- Ngăn chặn lắp đặt sai chủng loại thiết bị PCCC đã được thẩm duyệt.', req: 'Kỹ sư PCCC / Cơ điện; Có chứng chỉ bồi dưỡng PCCC.', kpi: 'Đạt nghiệm thu Cảnh sát PCCC ngay lần đầu.' },
          { title: 'Giám sát ELV', func: 'Giám sát thi công hệ thống điện nhẹ (Mạng LAN/Wifi, Camera CCTV, Âm thanh PA, Kiểm soát ra vào).', duties: '- Kiểm tra đi dây cáp tín hiệu, lắp đặt tủ rack, camera, loa, thiết bị kiểm soát cửa.\n- Phối hợp cấu hình và chạy thử tích hợp hệ thống.', auth: '- Yêu cầu đi lại tuyến cáp nếu bị nhiễu hoặc không đúng sơ đồ nguyên lý.', req: 'Kỹ sư Điện tử viễn thông / Tự động hóa.', kpi: '100% tín hiệu thông suốt, ổn định.' },
          { title: 'Kỹ sư hiện trường', func: 'Tổ chức điều hành trực tiếp công tác thi công ngoài hiện trường theo phân công của Chỉ huy phó/Trưởng nhóm.', duties: '- Triển khai bản vẽ thi công cho tổ đội, kiểm soát vật tư cấp phát tại hiện trường.\n- Theo dõi tiến độ hàng ngày, lập báo cáo ngày và xử lý vướng mắc kỹ thuật tại chỗ.', auth: '- Điều phối nhân lực giữa các tổ đội trong phạm vi khu vực phụ trách.', req: 'Kỹ sư Xây dựng / Kỹ thuật.', kpi: 'Hoàn thành kế hoạch sản lượng ngày/tuần.' },
          { title: 'Trắc đạc trưởng', func: 'Quản lý toàn bộ hệ thống mốc tọa độ, cao độ và công tác trắc đạc tại công trường.', duties: '- Tiếp nhận mốc từ Chủ đầu tư, lập lưới khống chế mặt bằng và cao độ công trường.\n- Kiểm tra định kỳ độ chính xác máy toàn đạc, máy thủy bình và hồ sơ hiệu chuẩn.\n- Kiểm soát độ thẳng đứng, độ lún, chuyển vị công trình.', auth: '- Ký xác nhận bàn giao tim trục, cao độ cho các bộ phận thi công.', req: 'Kỹ sư Trắc địa; Tối thiểu 4 năm kinh nghiệm.', kpi: '0 sai sót hệ thống mốc chuẩn công trường.' },
          { title: 'Nhân viên trắc đạc', func: 'Thực hiện đo đạc, gửi mốc, kiểm tra tim trục và cao độ phục vụ thi công hàng ngày.', duties: '- Bật mực tim trục, gửi cốt cao độ lên các tầng/kết cấu.\n- Đo kiểm tra trước và sau khi đổ bê tông, lắp dựng kết cấu thép.', auth: '- Cảnh báo ngay cho giám sát khi phát hiện sai lệch kích thước hình học.', req: 'Trung cấp/CĐ/ĐH Trắc địa; Thành thạo máy toàn đạc, thủy bình.', kpi: 'Cấp mốc kịp thời, chính xác cho thi công.' },
          { title: 'Đội trưởng thi công', func: 'Trực tiếp quản lý, điều hành tổ đội công nhân thực hiện công việc thi công ngoài hiện trường.', duties: '- Nhận kế hoạch thi công từ kỹ sư hiện trường, bố trí nhân lực và máy móc thiết bị.\n- Hướng dẫn tay nghề, kiểm soát năng suất, chất lượng và an toàn của công nhân trong đội.\n- Chấm công và xác nhận khối lượng hoàn thành cho công nhân.', auth: '- Điều động công nhân trong đội để đáp ứng tiến độ.', req: 'Có kinh nghiệm tổ chức đội thi công xây dựng tối thiểu 3 năm.', kpi: 'Đạt năng suất định mức và tuân thủ 100% an toàn.' },
          { title: 'Cán bộ quản lý thầu phụ', func: 'Quản lý tiến độ, nhân lực, hợp đồng và sự phối hợp giữa các nhà thầu phụ tại công trường.', duties: '- Theo dõi huy động nhân lực, thiết bị của từng nhà thầu phụ theo cam kết.\n- Tổ chức họp điều phối tuần với thầu phụ, lập biên bản đánh giá tiến độ/chất lượng.\n- Phối hợp QS kiểm soát khối lượng tạm ứng, thanh toán cho thầu phụ.', auth: '- Đề xuất cảnh cáo, phạt tiến độ hoặc cắt chuyển khối lượng nếu thầu phụ chậm trễ.', req: 'Kỹ sư Xây dựng / Kinh tế xây dựng.', kpi: 'Các thầu phụ đáp ứng đúng mốc tiến độ hợp đồng.' },
          { title: 'Quản lý thiết bị – cơ giới', func: 'Quản lý vận hành, bảo dưỡng và an toàn toàn bộ máy móc, thiết bị thi công (cẩu tháp, vận thăng, máy đào...).', duties: '- Lập lịch điều động thiết bị cơ giới phục vụ thi công hàng ngày.\n- Kiểm soát hồ sơ kiểm định an toàn, bảo dưỡng định kỳ và tiêu hao nhiên liệu.\n- Quản lý thợ vận hành thiết bị có chứng chỉ hợp lệ.', auth: '- Dừng hoạt động thiết bị ngay nếu hết hạn kiểm định hoặc có dấu hiệu hư hỏng.', req: 'Kỹ sư Cơ khí / Thiết bị xây dựng.', kpi: 'Tỷ lệ sẵn sàng thiết bị đạt >95%, 0 sự cố cơ giới.' }
        ]
      },
      {
        groupName: 'PMO – Ban CHCT chuẩn (24)',
        roles: [
          { title: 'Giám đốc dự án', func: 'Đại diện cao nhất của Nhà thầu điều hành toàn diện dự án về tiến độ, chất lượng, an toàn, chi phí và đối ngoại.', duties: '- Chịu trách nhiệm trước Ban Giám đốc công ty về hiệu quả tài chính và uy tín dự án.\n- Làm việc trực tiếp với Chủ đầu tư, TVGS và cơ quan quản lý nhà nước.\n- Phê duyệt kế hoạch tổng thể, ngân sách dự án và lựa chọn nhà thầu phụ chính.', auth: '- Toàn quyền điều hành nhân sự, tài chính và ký kết các văn bản đối ngoại dự án.', req: 'Kỹ sư Xây dựng; Chứng chỉ QLDA hạng I/II; Tối thiểu 10 năm kinh nghiệm.', kpi: 'Hoàn thành dự án đúng tiến độ, đạt lợi nhuận mục tiêu.' },
          { title: 'Chỉ huy trưởng', func: 'Chỉ huy trực tiếp mọi hoạt động thi công tại công trường, đảm bảo an toàn, chất lượng và tiến độ.', duties: '- Tổ chức bộ máy Ban chỉ huy công trường, phân công nhiệm vụ rõ ràng cho từng bộ phận.\n- Phê duyệt tiến độ chi tiết, biện pháp thi công và kế hoạch cung ứng vật tư/nhân lực.\n- Chủ trì họp giao ban công trường hàng ngày/tuần.', auth: '- Quyết định điều phối nhân lực, thiết bị và ký nghiệm thu nội bộ công trường.', req: 'Kỹ sư Xây dựng; Chứng chỉ hành nghề Giám sát/Chỉ huy trưởng; Tối thiểu 7 năm KN.', kpi: 'Đạt 100% các mốc tiến độ chính (Milestones).' },
          { title: 'Chỉ huy phó – Văn phòng', func: 'Phụ trách toàn bộ công tác kỹ thuật văn phòng, hồ sơ chất lượng, khối lượng QS, kế hoạch và hành chính công trường.', duties: '- Điều hành nhóm Shopdrawing, QA/QC, QS, Kế hoạch, Thủ kho, Kế toán công trình.\n- Kiểm soát hồ sơ thanh quyết toán, phát sinh (VO) và hồ sơ hoàn công.\n- Rà soát các đệ trình vật liệu (MAR), biện pháp (MOS) trước khi trình TVGS.', auth: '- Ký kiểm tra các hồ sơ kỹ thuật, thanh toán và điều phối bộ phận văn phòng.', req: 'Kỹ sư Xây dựng / Kinh tế xây dựng; Tối thiểu 5 năm kinh nghiệm.', kpi: 'Hồ sơ thanh toán và hoàn công đúng hạn 100%.' },
          { title: 'Chỉ huy phó – Thi công', func: 'Trực tiếp điều hành thi công ngoài hiện trường, quản lý các nhóm giám sát và đội thi công.', duties: '- Triển khai kế hoạch thi công tuần/tháng xuống các nhóm hiện trường.\n- Giải quyết kịp thời các vướng mắc thi công, chồng chéo mặt bằng giữa các tổ đội.\n- Kiểm soát chất lượng và an toàn trực tiếp tại hiện trường.', auth: '- Điều động tổ đội thi công và yêu cầu làm lại các hạng mục không đạt chất lượng.', req: 'Kỹ sư Xây dựng; Tối thiểu 5 năm kinh nghiệm thi công.', kpi: 'Đạt sản lượng thi công tuần/tháng theo kế hoạch.' },
          { title: 'Trưởng nhóm QS', func: 'Quản lý toàn bộ công tác đo bóc khối lượng, kiểm soát chi phí, thanh quyết toán A-B và thầu phụ.', duties: '- Kiểm soát khối lượng hợp đồng, khối lượng phát sinh (VO) và lập hồ sơ thanh toán đợt (IPC).\n- Kiểm tra khối lượng thanh toán cho nhà thầu phụ, tổ đội và đối chiếu hao hụt vật tư.\n- Lập báo cáo chi phí – doanh thu dự án định kỳ.', auth: '- Xác nhận khối lượng thanh toán cho thầu phụ và đề xuất đơn giá phát sinh.', req: 'Kỹ sư Kinh tế xây dựng; Chứng chỉ định giá xây dựng; Tối thiểu 4 năm KN.', kpi: 'Hồ sơ thanh toán được duyệt đúng hạn, kiểm soát hao hụt trong định mức.' },
          { title: 'Trưởng nhóm HSE (An toàn)', func: 'Phụ trách chuyên môn an toàn vệ sinh lao động, môi trường và PCCC của Ban chỉ huy công trường.', duties: '- Thiết lập hệ thống biển báo, rào chắn, quy trình cấp phép làm việc an toàn.\n- Đào tạo an toàn, kiểm tra hiện trường và lập báo cáo HSE gửi CĐT/TVGS.', auth: '- Đình chỉ thi công khi phát hiện nguy cơ mất an toàn.', req: 'Kỹ sư BHLĐ / Kỹ thuật; Chứng chỉ ATVSLĐ.', kpi: '0 tai nạn lao động mất ngày công (LTI).' },
          { title: 'Trưởng nhóm Shop Drawing (SDW)', func: 'Quản lý công tác triển khai bản vẽ thi công chi tiết (Shopdrawing) và biện pháp thi công.', duties: '- Lập kế hoạch trình duyệt Shopdrawing theo tiến độ thi công.\n- Kiểm tra sự đồng bộ giữa bản vẽ kiến trúc, kết cấu và MEP, phát hiện xung đột sớm (RFI).\n- Quản lý phiên bản bản vẽ phát hành ra hiện trường.', auth: '- Kiểm soát và ký nháy bản vẽ Shopdrawing trước khi trình duyệt.', req: 'Kỹ sư Xây dựng / Kiến trúc; Thành thạo AutoCAD, Revit/BIM.', kpi: '100% bản vẽ Shopdrawing được duyệt trước thi công tối thiểu 7 ngày.' },
          { title: 'Giám sát trưởng', func: 'Điều phối chung toàn bộ đội ngũ kỹ sư giám sát hiện trường.', duties: '- Phân công khu vực giám sát, kiểm tra nhật ký thi công và nghiệm thu nội bộ.\n- Hỗ trợ Chỉ huy phó xử lý kỹ thuật hiện trường.', auth: '- Ký biên bản nghiệm thu nội bộ công việc xây dựng.', req: 'Kỹ sư Xây dựng; Tối thiểu 5 năm kinh nghiệm.', kpi: 'Đảm bảo chất lượng thi công đồng đều toàn công trường.' },
          { title: 'Trưởng nhóm MEP', func: 'Quản lý toàn bộ công tác kỹ thuật và thi công hệ thống Cơ Điện công trường.', duties: '- Điều phối triển khai bản vẽ Shopdrawing MEP, trình duyệt vật tư và giám sát lắp đặt.\n- Chủ trì chạy thử liên động và bàn giao hệ thống MEP.', auth: '- Điều hành toàn bộ kỹ sư và đội thi công MEP.', req: 'Kỹ sư Cơ điện; Tối thiểu 5 năm kinh nghiệm.', kpi: 'Hệ thống MEP vận hành ổn định, đạt nghiệm thu.' },
          { title: 'Trưởng nhóm QA/QC', func: 'Quản lý hệ thống đảm bảo và kiểm soát chất lượng (ITP, kiểm tra vật liệu đầu vào, nghiệm thu, NCR).', duties: '- Lập kế hoạch kiểm tra thử nghiệm (ITP), kiểm soát lấy mẫu thí nghiệm vật liệu.\n- Quản lý hồ sơ nghiệm thu công việc (RFI/IR), xử lý phiếu không phù hợp (NCR) và hồ sơ hoàn công.', auth: '- Từ chối vật tư đầu vào không đạt chuẩn và từ chối nghiệm thu hạng mục lỗi.', req: 'Kỹ sư Xây dựng; Chứng chỉ giám sát; Tối thiểu 4 năm KN QA/QC.', kpi: '0 lỗi NCR tái diễn; 100% hồ sơ nghiệm thu ký đúng tiến độ.' },
          { title: 'Nhân viên QS', func: 'Thực hiện đo bóc khối lượng từ bản vẽ, lập bảng tính thanh toán và kiểm soát khối lượng vật tư.', duties: '- Đo bóc chi tiết khối lượng từng hạng mục phục vụ đặt hàng vật tư và thanh toán.\n- Lập bảng khối lượng hoàn thành hàng tháng cho tổ đội/thầu phụ.', auth: '- Đối chiếu số liệu khối lượng với giám sát hiện trường và thầu phụ.', req: 'Kỹ sư Kinh tế xây dựng / Xây dựng.', kpi: 'Độ chính xác đo bóc >99%.' },
          { title: 'Nhân viên QA/QC', func: 'Thực hiện kiểm tra chất lượng hiện trường, thí nghiệm vật liệu và lập hồ sơ nghiệm thu.', duties: '- Kiểm tra vật tư nhập kho (MIR), lấy mẫu thí nghiệm bê tông, thép, gạch...\n- Mời TVGS nghiệm thu công việc (RFI) và lưu trữ biên bản nghiệm thu.', auth: '- Lập biên bản ghi nhận lỗi chất lượng tại hiện trường.', req: 'Kỹ sư Xây dựng / Vật liệu.', kpi: '100% vật tư và công việc được nghiệm thu trước khi chuyển bước.' },
          { title: 'Nhân viên vật tư', func: 'Lập kế hoạch cung ứng, theo dõi đặt hàng và điều phối vật tư về công trường kịp tiến độ.', duties: '- Tổng hợp yêu cầu vật tư từ các bộ phận, gửi phòng cung ứng/mua hàng.\n- Theo dõi lịch giao hàng, kiểm tra chứng chỉ CO/CQ kèm theo.', auth: '- Điều phối lịch nhập vật tư phù hợp mặt bằng bãi tập kết.', req: 'CĐ/ĐH Kinh tế / Kỹ thuật.', kpi: 'Không để thiếu vật tư gây gián đoạn thi công.' },
          { title: 'Thủ kho', func: 'Quản lý nhập – xuất – tồn kho vật tư, thiết bị cầm tay tại công trường.', duties: '- Kiểm đếm thực tế số lượng vật tư nhập kho, xuất kho theo phiếu đã duyệt.\n- Sắp xếp, bảo quản vật tư đúng quy cách (chống ẩm, chống gỉ, phân loại rõ ràng).\n- Lập báo cáo tồn kho hàng ngày/tuần.', auth: '- Từ chối xuất vật tư nếu phiếu xuất không đủ chữ ký phê duyệt.', req: 'Trung cấp/CĐ Kế toán hoặc Quản lý kho; Trung thực, cẩn thận.', kpi: 'Số liệu tồn kho thực tế khớp 100% sổ sách.' },
          { title: 'Kế toán kho', func: 'Hạch toán chứng từ nhập xuất kho, đối chiếu công nợ vật tư và theo dõi định mức sử dụng.', duties: '- Nhập liệu phiếu nhập/xuất kho lên phần mềm, đối chiếu hóa đơn giao hàng.\n- Phối hợp kiểm kê kho định kỳ cuối tháng.', auth: '- Yêu cầu thủ kho và bộ phận sử dụng giải trình chênh lệch số liệu.', req: 'CĐ/ĐH Kế toán.', kpi: 'Báo cáo nhập xuất tồn chính xác đúng hạn.' },
          { title: 'Kế toán công trình', func: 'Quản lý thu chi nội bộ, tạm ứng, thanh toán chi phí vận hành và lương công nhân tại công trường.', duties: '- Kiểm tra tính hợp lệ của chứng từ chi phí công trường, lập đề nghị thanh toán.\n- Quản lý quỹ tiền mặt công trường và đối chiếu chi phí theo ngân sách.', auth: '- Từ chối chi các khoản không có chứng từ hợp lệ hoặc vượt định mức.', req: 'ĐH Kế toán – Tài chính.', kpi: 'Sổ sách minh bạch, quyết toán chi phí đúng hạn.' },
          { title: 'Thư ký công trình', func: 'Quản lý văn thư, công văn đi/đến, biên bản họp và hành chính văn phòng công trường.', duties: '- Tiếp nhận, phân phối và lưu trữ toàn bộ công văn, bản vẽ, hồ sơ pháp lý dự án.\n- Ghi chép biên bản họp giao ban, chuẩn bị hậu cần văn phòng.', auth: '- Kiểm soát số hiệu văn bản phát hành của Ban chỉ huy công trường.', req: 'CĐ/ĐH Hành chính / Văn thư / Ngoại ngữ.', kpi: '100% hồ sơ lưu trữ khoa học, tra cứu nhanh trong <2 phút.' },
          { title: 'Họa viên', func: 'Triển khai bản vẽ Shopdrawing, bản vẽ hoàn công theo hướng dẫn của kỹ sư.', duties: '- Vẽ chi tiết cấu tạo, thống kê thép, triển khai bản vẽ lắp đặt từ bản vẽ thiết kế.\n- Cập nhật thay đổi thực tế lên bản vẽ hoàn công.', auth: '- Đề xuất giải pháp thể hiện bản vẽ rõ ràng, dễ thi công.', req: 'Trung cấp/CĐ Kiến trúc / Xây dựng; Thành thạo AutoCAD.', kpi: 'Hoàn thành bản vẽ đúng tiến độ giao.' },
          { title: 'Kỹ sư kế hoạch (Planning)', func: 'Lập, theo dõi và cập nhật tiến độ tổng thể, tiến độ 3 tuần và báo cáo dự án.', duties: '- Xây dựng tiến độ chi tiết (MS Project/Primavera), phân tích đường găng (Critical Path).\n- Cập nhật tiến độ thực tế hàng tuần, cảnh báo nguy cơ chậm trễ và đề xuất giải pháp bù tiến độ.', auth: '- Yêu cầu các bộ phận báo cáo tiến độ định kỳ.', req: 'Kỹ sư Xây dựng; Thành thạo MS Project / Primavera P6.', kpi: 'Báo cáo tiến độ tuần/tháng chính xác, kịp thời.' },
          { title: 'Kỹ sư biện pháp (MOS)', func: 'Lập thuyết minh và bản vẽ biện pháp thi công cho từng hạng mục công trình.', duties: '- Nghiên cứu điều kiện mặt bằng, địa chất, thiết bị để lập biện pháp thi công an toàn, khả thi.\n- Tính toán kiểm tra ổn định cốp pha, giàn giáo, cẩu lắp.', auth: '- Đề xuất phương án tổ chức thi công tối ưu chi phí và tiến độ.', req: 'Kỹ sư Xây dựng; Vững chuyên môn kết cấu và tổ chức thi công.', kpi: 'Biện pháp thi công được TVGS phê duyệt đúng hạn.' },
          { title: 'Giám sát viên', func: 'Hỗ trợ giám sát hiện trường kiểm tra công tác thi công hàng ngày.', duties: '- Theo dõi các mũi thi công, kiểm tra vật tư tại chỗ và ghi nhận tiến độ.', auth: '- Báo cáo ngay các sai sót tại hiện trường cho giám sát chính.', req: 'Trung cấp/CĐ/ĐH Xây dựng.', kpi: 'Hoàn thành tốt nhiệm vụ giám sát được giao.' },
          { title: 'Nhân viên trắc đạc', func: 'Thực hiện công tác đo đạc, bố trí tim trục, cao độ tại hiện trường.', duties: '- Cắm mốc, kiểm tra cao độ sàn, cột, vách trước và sau đổ bê tông.', auth: '- Cảnh báo sai lệch trắc đạc kịp thời.', req: 'Trung cấp/CĐ Trắc địa.', kpi: 'Đo đạc chính xác, không để xảy ra lỗi thi công.' },
          { title: 'Y tá công trường', func: 'Trực sơ cấp cứu và chăm sóc sức khỏe người lao động tại công trường.', duties: '- Sơ cứu tai nạn, cấp phát thuốc thông thường và kiểm tra y tế đầu vào.', auth: '- Đề xuất chuyển viện khẩn cấp khi cần thiết.', req: 'Trung cấp/CĐ Y tế.', kpi: 'Đảm bảo trực y tế 100% thời gian thi công.' },
          { title: 'Bảo vệ công trường', func: 'Kiểm soát an ninh cổng và bảo vệ tài sản công trường.', duties: '- Kiểm soát người và phương tiện ra vào, tuần tra ban đêm.', auth: '- Kiểm tra giấy tờ xuất nhập vật tư qua cổng.', req: 'Nghiệp vụ bảo vệ.', kpi: 'An ninh công trường đảm bảo tuyệt đối.' }
        ]
      },
      {
        groupName: 'Mô hình BCH theo quy mô (19)',
        roles: [
          { title: 'Chỉ huy trưởng công trình', func: 'Người đứng đầu Ban chỉ huy công trình, chịu trách nhiệm toàn diện trước Công ty và Chủ đầu tư.', duties: '- Điều hành tổng thể tiến độ, chất lượng, an toàn và chi phí công trình.\n- Đại diện làm việc với CĐT, TVGS và chính quyền địa phương.', auth: '- Quyết định mọi vấn đề điều hành thi công tại công trình.', req: 'Kỹ sư Xây dựng; Chứng chỉ Chỉ huy trưởng.', kpi: 'Hoàn thành công trình đúng hạn, an toàn, chất lượng.' },
          { title: 'Phó Chỉ huy trưởng – phụ trách thi công', func: 'Trực tiếp điều phối các mũi thi công ngoài hiện trường.', duties: '- Tổ chức mặt bằng thi công, điều phối nhân lực, thiết bị giữa các phân khu.\n- Giải quyết vướng mắc kỹ thuật hiện trường.', auth: '- Điều động các đội thi công đáp ứng tiến độ.', req: 'Kỹ sư Xây dựng; Tối thiểu 5 năm KN.', kpi: 'Đạt 100% kế hoạch sản lượng tuần/tháng.' },
          { title: 'Trưởng bộ phận Kỹ thuật – Chất lượng', func: 'Quản lý toàn bộ công tác kỹ thuật, bản vẽ Shopdrawing, biện pháp và QA/QC.', duties: '- Kiểm soát chất lượng thi công, hồ sơ nghiệm thu và bản vẽ hoàn công.\n- Chủ trì giải quyết các vấn đề kỹ thuật phát sinh.', auth: '- Đình chỉ hạng mục thi công không đúng bản vẽ hoặc không đạt chất lượng.', req: 'Kỹ sư Xây dựng; Tối thiểu 5 năm KN.', kpi: '0 lỗi chất lượng nghiêm trọng.' },
          { title: 'KS giám sát Phần thô', func: 'Giám sát thi công phần móng, hầm, thân (bê tông, cốt thép, cốp pha, xây thô).', duties: '- Kiểm tra lắp dựng thép, cốp pha, nghiệm thu trước đổ bê tông và kiểm tra tường xây.', auth: '- Yêu cầu chỉnh sửa sai sót trước khi đổ bê tông.', req: 'Kỹ sư Xây dựng.', kpi: 'Đảm bảo tiến độ và chất lượng phần thô.' },
          { title: 'KS giám sát Hoàn thiện', func: 'Giám sát thi công trát, ốp lát, chống thấm, trần, sơn, cửa.', duties: '- Kiểm tra chất lượng bề mặt hoàn thiện, chống thấm và bàn giao căn hộ/khu vực.', auth: '- Từ chối nghiệm thu hạng mục hoàn thiện chưa đạt thẩm mỹ.', req: 'Kỹ sư Xây dựng / Kiến trúc.', kpi: 'Tỷ lệ đạt nghiệm thu lần đầu >95%.' },
          { title: 'KS giám sát MEP', func: 'Giám sát thi công hệ thống Cơ – Điện – Nước – PCCC tại công trình.', duties: '- Kiểm tra lắp đặt ống âm sàn/tường, trục đứng, thiết bị và chạy thử hệ thống.', auth: '- Phối hợp dừng đóng trần/trát nếu MEP chưa nghiệm thu.', req: 'Kỹ sư Cơ điện.', kpi: 'Hệ thống MEP hoạt động đồng bộ, an toàn.' },
          { title: 'KS QS / Khối lượng công trường', func: 'Đo bóc khối lượng, lập thanh toán và kiểm soát chi phí vật tư, thầu phụ.', duties: '- Tính toán khối lượng thực hiện hàng tháng, kiểm soát phát sinh và thanh toán tổ đội.', auth: '- Xác nhận khối lượng hoàn thành làm cơ sở thanh toán.', req: 'Kỹ sư Kinh tế xây dựng.', kpi: 'Hồ sơ thanh toán chính xác, đúng hạn.' },
          { title: 'KS Kế hoạch – Tiến độ', func: 'Lập và kiểm soát tiến độ thi công chi tiết của dự án.', duties: '- Theo dõi tiến độ hàng tuần, lập báo cáo tiến độ gửi CĐT và Ban Giám đốc.', auth: '- Cảnh báo chậm tiến độ và đề xuất điều chỉnh nhân lực.', req: 'Kỹ sư Xây dựng.', kpi: 'Cập nhật tiến độ chính xác hàng tuần.' },
          { title: 'KS Shopdrawing – Hoàn công', func: 'Triển khai bản vẽ thi công chi tiết và lập bộ bản vẽ hoàn công.', duties: '- Vẽ Shopdrawing các bộ môn và cập nhật thay đổi thực tế lên bản vẽ hoàn công.', auth: '- Quản lý danh mục bản vẽ hiệu lực tại công trường.', req: 'Kỹ sư Xây dựng / Kiến trúc.', kpi: 'Bản vẽ cấp kịp thời cho thi công.' },
          { title: 'Cán bộ An toàn (HSE)', func: 'Kiểm soát an toàn lao động, vệ sinh môi trường và PCCC.', duties: '- Huấn luyện an toàn, kiểm tra hiện trường hàng ngày và giám sát công việc nguy hiểm.', auth: '- Dừng ngay công việc mất an toàn.', req: 'Chứng chỉ ATVSLĐ.', kpi: '0 tai nạn lao động.' },
          { title: 'Cán bộ Trắc đạc', func: 'Quản lý tim trục, cao độ và đo đạc kiểm tra hình học công trình.', duties: '- Bật mực, gửi cốt cao độ và kiểm tra độ thẳng đứng kết cấu.', auth: '- Xác nhận tim cốt trước khi thi công.', req: 'Kỹ sư / CĐ Trắc địa.', kpi: 'Chính xác tuyệt đối tim trục, cao độ.' },
          { title: 'Thủ kho công trường', func: 'Quản lý nhập xuất tồn kho vật tư, thiết bị tại công trường.', duties: '- Kiểm đếm vật tư nhập/xuất, bảo quản kho và báo cáo tồn kho.', auth: '- Từ chối xuất kho không có phiếu duyệt.', req: 'Trung cấp/CĐ Kế toán / Kho.', kpi: 'Tồn kho khớp 100% sổ sách.' },
          { title: 'Kế toán công trình', func: 'Quản lý thu chi, tạm ứng và chứng từ kế toán tại công trường.', duties: '- Kiểm tra chứng từ chi phí, lập đề nghị thanh toán và quản lý quỹ công trường.', auth: '- Kiểm soát chi tiêu theo ngân sách được duyệt.', req: 'ĐH Kế toán.', kpi: 'Báo cáo tài chính công trường đúng hạn.' },
          { title: 'Hành chính – Văn thư', func: 'Quản lý công văn, lưu trữ hồ sơ và công tác hành chính công trường.', duties: '- Tiếp nhận, phát hành công văn, lập biên bản họp và quản lý văn phòng phẩm.', auth: '- Quản lý con dấu/sổ công văn công trường.', req: 'CĐ/ĐH Hành chính.', kpi: 'Lưu trữ hồ sơ đầy đủ, khoa học.' },
          { title: 'Bảo vệ công trường', func: 'Đảm bảo an ninh trật tự và bảo vệ tài sản tại công trường.', duties: '- Trực cổng 24/7, kiểm soát người và vật tư ra vào.', auth: '- Kiểm tra giấy tờ ra vào cổng.', req: 'Nghiệp vụ bảo vệ.', kpi: '0 mất mát tài sản.' },
          { title: 'Đội trưởng thi công – Phần thô', func: 'Điều hành trực tiếp công nhân thi công kết cấu và xây thô.', duties: '- Bố trí nhân lực cốp pha, cốt thép, bê tông, xây tường đạt năng suất và chất lượng.', auth: '- Quản lý trực tiếp công nhân trong đội.', req: 'Kinh nghiệm đội trưởng phần thô.', kpi: 'Đạt tiến độ và chất lượng phần thô.' },
          { title: 'Đội trưởng thi công – Hoàn thiện', func: 'Điều hành trực tiếp công nhân thi công trát, ốp lát, sơn, chống thấm.', duties: '- Tổ chức thi công cuốn chiếu các hạng mục hoàn thiện đúng kỹ thuật.', auth: '- Phân công thợ theo tay nghề từng hạng mục.', req: 'Kinh nghiệm đội trưởng hoàn thiện.', kpi: 'Bề mặt hoàn thiện sắc nét, đạt nghiệm thu.' },
          { title: 'Đội trưởng thi công – MEP', func: 'Điều hành trực tiếp tổ thợ lắp đặt điện, nước, điều hòa, PCCC.', duties: '- Triển khai lắp đặt đường ống, dây cáp, thiết bị MEP đúng bản vẽ.', auth: '- Quản lý tổ thợ MEP tại hiện trường.', req: 'Kinh nghiệm đội trưởng MEP.', kpi: 'Lắp đặt an toàn, đúng kỹ thuật.' },
          { title: 'Tổ đội Vệ sinh & Phục vụ chung', func: 'Duy trì vệ sinh công trường, thu gom phế thải và hỗ trợ hậu cần hiện trường.', duties: '- Dọn dẹp xà bần, vệ sinh đường nội bộ, nhà vệ sinh tạm và hỗ trợ che chắn.', auth: '- Nhắc nhở các tổ đội để vật tư gọn gàng.', req: 'Chăm chỉ, tuân thủ nội quy an toàn.', kpi: 'Công trường luôn sạch sẽ, gọn gàng (5S).' }
        ]
      }
    ];

    const DEFAULT_PROCESSES = [
      { id: 'proc-1', code: 'QT-01', name: 'Trình duyệt Biện pháp Thi công (MOS) & Shopdrawing', owner: 'TECHNICAL - Shopdrawing và biện pháp thi công', steps: '1. Lập bản vẽ Shopdrawing & Thuyết minh MOS → 2. Kiểm tra nội bộ QA.QC / QS & HSSE - An toàn → 3. Chỉ huy trưởng duyệt → 4. Trình TVGS/CĐT phê duyệt → 5. Phát hành thi công.' },
      { id: 'proc-2', code: 'QT-02', name: 'Trình duyệt & Nghiệm thu Vật tư Đầu vào (MAR / MIR)', owner: 'QA.QC / QS', steps: '1. Trình mẫu vật tư & CO/CQ (MAR) → 2. Nhập vật tư về kho → 3. Kiểm tra ngoại quan & lấy mẫu thí nghiệm → 4. Mời TVGS nghiệm thu vật tư (MIR) → 5. Nhập kho sử dụng.' },
      { id: 'proc-3', code: 'QT-03', name: 'Nghiệm thu Công việc Xây dựng (RFI) & Xử lý Lỗi (NCR)', owner: 'QA.QC / QS', steps: '1. Giám sát & Đội thi công hoàn thành → 2. Nghiệm thu nội bộ QA.QC / QS → 3. Gửi phiếu yêu cầu nghiệm thu (RFI) cho TVGS → 4. Nghiệm thu hiện trường & ký biên bản → 5. Khắc phục NCR (nếu có).' },
      { id: 'proc-4', code: 'QT-04', name: 'Kiểm soát An toàn Lao động & Cấp phép Làm việc (HSSE / PTW)', owner: 'HSSE - An toàn', steps: '1. Huấn luyện an toàn đầu vào → 2. Đánh giá rủi ro (JSA) & cấp giấy phép làm việc (PTW) → 3. Toolbox Meeting đầu ca → 4. Tuần tra giám sát hiện trường → 5. Xử lý vi phạm / sự cố.' },
      { id: 'proc-5', code: 'QT-05', name: 'Kiểm soát Tiến độ 3 Tuần & Họp Giao ban Công trường', owner: 'Ban Chỉ huy Công trường', steps: '1. Cập nhật sản lượng thực tế tuần → 2. Lập kế hoạch cuốn chiếu 3 tuần tới → 3. Họp giao ban điều phối các bộ phận & thầu phụ → 4. Chốt giải pháp bù tiến độ.' },
      { id: 'proc-6', code: 'QT-06', name: 'Đo bóc Khối lượng, Phát sinh (VO) & Thanh toán (IPC)', owner: 'QA.QC / QS', steps: '1. Tổng hợp biên bản nghiệm thu đợt → 2. Đo bóc khối lượng hoàn thành & phát sinh → 3. Đối chiếu số liệu với TVGS/CĐT → 4. Lập hồ sơ thanh toán IPC & thanh toán thầu phụ.' }
    ];

    const STANDARD_BCH_DEPARTMENTS = [
      { id: 'd-1', code: 'BCH', name: 'Ban Chỉ huy Công trường' },
      { id: 'd-2', code: 'HSSE', name: 'HSSE - An toàn' },
      { id: 'd-3', code: 'QAQC', name: 'QA.QC / QS' },
      { id: 'd-4', code: 'CSA', name: 'CSA WORKS - Giám sát hiện trường' },
      { id: 'd-5', code: 'MEPF', name: 'MEPF - Cơ điện' },
      { id: 'd-6', code: 'SUR', name: 'SURVEYOR - Trắc đạc' },
      { id: 'd-7', code: 'TECH', name: 'TECHNICAL - Shopdrawing và biện pháp thi công' },
      { id: 'd-8', code: 'STORE', name: 'TEMPORARY MEP, STOREKEEPER - Điện nước tạm, thủ kho' }
    ];

    function normalizeStandardDepartmentName(rawName) {
      const s = String(rawName || '').trim();
      if (!s) return 'Ban Chỉ huy Công trường';
      if (/^hsse(\s*-\s*an\s*toàn)?$/i.test(s)) return 'HSSE - An toàn';
      if (/^qa[\s./]*qc[\s./]*qs$/i.test(s)) return 'QA.QC / QS';
      if (/^c\.?s\.?a\s*works/i.test(s)) return 'CSA WORKS - Giám sát hiện trường';
      if (/^mepf(\s*-\s*cơ\s*điện)?$/i.test(s)) return 'MEPF - Cơ điện';
      if (/^surveyor/i.test(s)) return 'SURVEYOR - Trắc đạc';
      if (/^technical|mos\/shopdrawing/i.test(s)) return 'TECHNICAL - Shopdrawing và biện pháp thi công';
      if (/^temporary\s*mep|storekeeper/i.test(s)) return 'TEMPORARY MEP, STOREKEEPER - Điện nước tạm, thủ kho';
      return s;
    }

    let appState = {
      lang: 'vi',
      adminPassword: '',
      project: {
        name: 'DỰ ÁN NHÀ MÁY SẢN XUẤT NHỰA DUY TÂN LONG AN',
        code: 'ASRS Building (CSA + MEPF)',
        location: 'Long An, Việt Nam',
        client: 'CÔNG TY CP SẢN XUẤT NHỰA DUY TÂN',
        tvgs: 'TƯ VẤN GIÁM SÁT DỰ ÁN',
        contractor: 'CÔNG TY CP XÂY DỰNG DÂN DỤNG & CÔNG NGHIỆP (CBC)',
        date: '12/12/2026'
      },
      logos: { client: '', tvgs: '', contractor: '' },
      hf: {
        showOnWeb: true,
        headerLeft: 'HỒ SƠ TỔ CHỨC CÔNG TRƯỜNG',
        headerCenter: 'DỰ ÁN NHÀ MÁY NHỰA DUY TÂN LONG AN',
        headerRight: 'MÃ HS: CBC-ORG-01',
        footerLeft: 'CÔNG TY CP XÂY DỰNG DÂN DỤNG & CÔNG NGHIỆP (CBCONS)',
        footerCenter: 'Tổng thầu Thiết kế & Thi công Nhà xưởng Công nghiệp • Hotline: 0935.233.600',
        footerRight: 'www.cbcons.com.vn • Trang {page}',
        footerImage: '',
        footerImgPos: 'banner',
        footerImgHeight: 36,
        footerLink: 'https://cbcons.com.vn'
      },
      orgFile: null,
      departments: JSON.parse(JSON.stringify(STANDARD_BCH_DEPARTMENTS)),
      personnel: [],
      lookupDirectory: [],
      processes: JSON.parse(JSON.stringify(DEFAULT_PROCESSES)),
      raciTasks: [],
      raciViewMode: 'matrix',
      raciColMode: 'dept',
      roleGroups: JSON.parse(JSON.stringify(DEFAULT_ROLE_GROUPS)),
      narrativeText: ''
    };
    const ORG_BLANK_JSON = JSON.stringify(appState); // hồ sơ tổ chức trống, dùng khi chuyển dự án

    // =========================================================================
    // MULTI-LANGUAGE DICTIONARY (VIỆT - ANH - TRUNG)
    // =========================================================================
    const ORG_I18N = {
      vi: {
        appTitle: 'Hồ Sơ Tổ Chức, Trách Nhiệm Quyền Hạn & RACI Công Trường',
        appSubtitle: 'Bản gốc Sơ đồ tổ chức • Phân tích Excel • RACI / OBS • Thư viện JD',
        btnExportExcel: 'Xuất Excel (6 Sheet)',
        btnPrintPdf: 'In / Xuất PDF (A3)',
        btnOpenJson: 'Mở JSON',
        sidebarHeader: 'Thư mục hồ sơ dự án',
        navOrg: '1. Sơ đồ Tổ chức',
        badgeOriginal: 'Bản gốc',
        navAnalytics: '2. Bảng Phân tích & TH',
        navDirectory: '3. Danh sách Nhân sự',
        navJd: '4. Trách nhiệm & Quyền hạn',
        navProcess: '5. Quy trình phối hợp',
        navRaci: '6. Ma trận RACI / OBS',
        navRoles: '7. Chức danh & JD mẫu',
        navSetup: '8. Cài đặt / Setup',
        badgeProject: 'Admin',
        projectInfoTitle: 'Thông tin dự án',
        btnEdit: 'Sửa',
        lblPackage: 'Gói thầu:',
        lblClientShort: 'CĐT:',
        lblDate: 'Ngày lập:',
        btnUploadChart: 'Upload Sơ đồ (Ảnh/PDF A3)',
        btnSampleChart: 'Sơ đồ mẫu',
        btnLookupRepo: 'Kho Tên → SĐT/Email',
        panelExtractTitle: 'Bóc tách Nhân sự (Chỉ vùng ON-SITE)',
        btnAiScan: 'AI Quét Sơ đồ',
        btnPdfScan: 'Quét nhanh PDF (Offline)',
        btnBulkImport: 'Nhập nhanh Excel/Text',
        btnAddRole: 'Thêm vị trí',
        printPart1: 'PHẦN 1: SƠ ĐỒ TỔ CHỨC CÔNG TRƯỜNG (BẢN GỐC)',
        printPart2: 'PHẦN 2: PHÂN CÔNG TRÁCH NHIỆM & QUYỀN HẠN NHÂN SỰ CÔNG TRƯỜNG',
        printPart3: 'PHẦN 3: QUY TRÌNH PHỐI HỢP GIỮA CÁC BỘ PHẬN TẠI CÔNG TRƯỜNG',
        printPart4: 'PHẦN 4: MA TRẬN PHỐI HỢP RACI GIỮA CÁC BỘ PHẬN',
        aiLangInstruction: 'Viết hoàn toàn bằng tiếng Việt chuẩn chuyên ngành xây dựng.'
      },
      en: {
        appTitle: 'Site Organization Chart, R&A & RACI Dossier Management',
        appSubtitle: 'Original A3 Org Chart • Excel Analytics • RACI / OBS • JD Library',
        btnExportExcel: 'Export Excel (6 Sheets)',
        btnPrintPdf: 'Print / Export PDF (A3)',
        btnOpenJson: 'Load JSON',
        sidebarHeader: 'Project Dossier Folders',
        navOrg: '1. Org Chart',
        badgeOriginal: 'Original',
        navAnalytics: '2. Analytics & Summary',
        navDirectory: '3. Site Personnel',
        navJd: '4. Responsibilities & Authority',
        navProcess: '5. Site Workflows',
        navRaci: '6. RACI / OBS Matrix',
        navRoles: '7. Roles & JD Library',
        navSetup: '8. Project Setup',
        badgeProject: 'Admin',
        projectInfoTitle: 'Project Details',
        btnEdit: 'Edit',
        lblPackage: 'Work Package:',
        lblClientShort: 'Employer:',
        lblDate: 'Issue Date:',
        btnUploadChart: 'Upload Chart (Image / A3 PDF)',
        btnSampleChart: 'Sample Chart',
        btnLookupRepo: 'Name → Contact Directory',
        panelExtractTitle: 'Extracted Personnel (ON-SITE Only)',
        btnAiScan: 'AI Scan Chart',
        btnPdfScan: 'Fast PDF Scan (Offline)',
        btnBulkImport: 'Quick Import Excel/Text',
        btnAddRole: 'Add Role',
        printPart1: 'PART 1: SITE ORGANIZATION CHART (ORIGINAL A3)',
        printPart2: 'PART 2: SITE PERSONNEL RESPONSIBILITIES & AUTHORITIES',
        printPart3: 'PART 3: INTER-DEPARTMENTAL SITE COORDINATION WORKFLOWS',
        printPart4: 'PART 4: INTER-DEPARTMENTAL RACI ASSIGNMENT MATRIX',
        aiLangInstruction: 'Write in standard FIDIC/NEC & industrial construction engineering English (use terms such as Method Statement, Shop Drawing, Inspection & Test Plan, Request for Inspection, Non-Conformance Report, Permit to Work, Testing & Commissioning).'
      },
      zh: {
        appTitle: '施工现场组织架构、岗位职责权限与 RACI 管理系统',
        appSubtitle: 'A3 原始组织架构图 • Excel 数据分析 • RACI / OBS 矩阵 • 岗位说明书库',
        btnExportExcel: '导出 Excel (6个工作表)',
        btnPrintPdf: '打印 / 导出 PDF (A3)',
        btnOpenJson: '加载 JSON',
        sidebarHeader: '项目档案目录',
        navOrg: '1. 组织架构图',
        badgeOriginal: '原图',
        navAnalytics: '2. 数据分析与汇总',
        navDirectory: '3. 现场人员名录',
        navJd: '4. 岗位职责与权限',
        navProcess: '5. 协同工作流程',
        navRaci: '6. RACI / OBS 矩阵',
        navRoles: '7. 岗位库与 JD 模板',
        navSetup: '8. 项目设置',
        badgeProject: 'Admin',
        projectInfoTitle: '项目概况',
        btnEdit: '编辑',
        lblPackage: '标段/合同包:',
        lblClientShort: '业主:',
        lblDate: '编制日期:',
        btnUploadChart: '上传架构图 (图片 / A3 PDF)',
        btnSampleChart: '示例架构图',
        btnLookupRepo: '姓名→电话/邮箱库',
        panelExtractTitle: '人员提取 (仅限 ON-SITE 现场区域)',
        btnAiScan: 'AI 识别架构图',
        btnPdfScan: 'PDF 快速提取 (离线)',
        btnBulkImport: '快速导入 Excel/文本',
        btnAddRole: '添加岗位',
        printPart1: '第一部分：施工现场组织架构图（A3 原图）',
        printPart2: '第二部分：施工现场管理人员岗位职责与权限表',
        printPart3: '第三部分：施工现场各部门协同工作流程',
        printPart4: '第四部分：各部门协同 RACI 责任分配矩阵',
        aiLangInstruction: '请使用规范的工业建筑与工程项目管理简体中文撰写（准确使用施工方案 MOS、深化设计图纸 Shop Drawing、检验与试验计划 ITP、报验单 RFI、不合格项报告 NCR、动火/高处作业许可证 PTW、调试与试运行 T&C 等工程术语）。'
      }
    };

    function tOrg(key) {
      const lang = appState.lang || 'vi';
      return (ORG_I18N[lang] && ORG_I18N[lang][key]) || ORG_I18N.vi[key] || key;
    }

    function setAppLanguage(lang) {
      if (!ORG_I18N[lang]) return;
      appState.lang = lang;
      currentLang = lang === 'en' ? 'en' : (lang === 'zh' ? 'zh' : 'vi');
      if (isAdminAuthenticated) saveToIndexedDB();
      applyAppLanguage();
      if (typeof renderMobAll === 'function') renderMobAll();
      const labels = { vi: 'Đã chuyển ngôn ngữ sang Tiếng Việt', en: 'Switched language to English', zh: '已切换语言为简体中文' };
      showToast(labels[lang]);
    }

    function applyAppLanguage() {
      const lang = appState.lang || 'vi';
      document.documentElement.lang = lang;
      ['vi', 'en', 'zh'].forEach(code => {
        const btn = document.getElementById('lang-btn-' + code);
        if (!btn) return;
        btn.className = code === lang
          ? 'px-2 py-1 rounded-lg bg-white text-blue-700 shadow-sm transition'
          : 'px-2 py-1 rounded-lg text-slate-600 hover:text-slate-900 transition';
      });
      document.querySelectorAll('#module-org-shell [data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = tOrg(key);
      });
    }

    // =========================================================================
    // INDEXEDDB STORAGE
    // =========================================================================
    function initIndexedDB() {
      return new Promise((resolve) => {
        try {
          const req = indexedDB.open(DB_NAME, 1);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              db.createObjectStore(STORE_NAME);
            }
          };
          req.onsuccess = (e) => {
            dbInstance = e.target.result;
            resolve(dbInstance);
          };
          req.onerror = () => resolve(null);
        } catch (err) {
          resolve(null);
        }
      });
    }

    async function saveToIndexedDB() {
      try {
        if (!dbInstance) await initIndexedDB();
        if (!dbInstance) return;
        const tx = dbInstance.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(appState, 'main_state');
      } catch (e) {
        console.warn('IndexedDB save warning:', e);
      }
    }

    async function loadFromIndexedDB() {
      try {
        if (!dbInstance) await initIndexedDB();
        if (!dbInstance) return null;
        return new Promise((resolve) => {
          const tx = dbInstance.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get('main_state');
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        });
      } catch (e) {
        return null;
      }
    }

    // =========================================================================
    // SINGLE UNIFIED WINDOW.ONLOAD INITIALIZATION
    // =========================================================================
    async function initOrgModuleLocal() {
      try {
        applyAdminModeUI();
        if (typeof lucide !== 'undefined') lucide.createIcons();
        updateApiKeyBadge();
        initViewerPanZoomEvents();

        const saved = await loadFromIndexedDB();
        if (saved) {
          appState = { ...appState, ...saved };
          if (!appState.roleGroups || !appState.roleGroups.length) {
            appState.roleGroups = JSON.parse(JSON.stringify(DEFAULT_ROLE_GROUPS));
          } else {
            const fieldGroup = appState.roleGroups.find(g => /hiện trường/i.test(g.groupName)) || appState.roleGroups[1];
            const steelRoleTpl = DEFAULT_ROLE_GROUPS[1]?.roles.find(r => r.title === 'Kỹ sư Giám sát Kết cấu thép');
            if (fieldGroup && steelRoleTpl && !fieldGroup.roles.some(r => normalizeVNName(r.title) === normalizeVNName(steelRoleTpl.title))) {
              fieldGroup.roles.splice(4, 0, JSON.parse(JSON.stringify(steelRoleTpl)));
            }
          }
          if (!appState.processes || !appState.processes.length) {
            appState.processes = JSON.parse(JSON.stringify(DEFAULT_PROCESSES));
          }
        } else {
          seedInitialDemoData();
        }

        if (!appState.raciTasks || !appState.raciTasks.length) {
          initDefaultRaciTasks();
        }

        applyAdminModeUI();
        if (typeof syncStaffRolesFromOrgPersonnel === 'function' && syncStaffRolesFromOrgPersonnel()) {
          if (typeof renderMobAll === 'function') renderMobAll();
        }
        if (appState.orgFile) {
          await restoreOrgViewerFromState();
        }
      } catch (err) {
        console.error('Org module init error:', err);
      }
    }

    function seedInitialDemoData() {
      appState.departments = JSON.parse(JSON.stringify(STANDARD_BCH_DEPARTMENTS));
      appState.personnel = [
        { id: 'p-1', isStandalone: true, isKey: true, department: 'Ban Chỉ huy Công trường', title: 'PROJECT MANAGER', name: 'LE TON BAO', phone: '0935.233.600', email: 'ltb@cbcons.com.vn', reportsTo: 'Board of Director', cert: 'Chứng chỉ QLDA Hạng I', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-2', isStandalone: true, isKey: true, department: 'HSSE - An toàn', title: 'HSSE MANAGER', name: 'PHAN HOANG PHUONG', phone: '0385.489.491', email: 'php@cbcons.com.vn', reportsTo: 'Project Manager', cert: 'Chứng chỉ ATVSLĐ Hạng I', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-3', isStandalone: true, isKey: true, department: 'Ban Chỉ huy Công trường', title: 'SITE MANAGER', name: 'NGUYEN NGOC ANH', phone: '0931.349.345', email: 'nna@cbcons.com.vn', reportsTo: 'Project Manager', cert: 'Chứng chỉ Chỉ huy trưởng Hạng I', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-4', isStandalone: false, isKey: false, department: 'HSSE - An toàn', title: 'HSSE Supervisor', name: 'Truong Dinh Quyet', phone: '0846.586.896', email: 'quyet87tdh@gmail.com', reportsTo: 'HSSE Manager', cert: 'Chứng chỉ ATVSLĐ', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-5', isStandalone: false, isKey: false, department: 'HSSE - An toàn', title: 'HSSE Supervisor', name: 'Luong Ngoc Huy', phone: '0354.828.373', email: 'luonghuy926@gmail.com', reportsTo: 'HSSE Manager', cert: 'Chứng chỉ ATVSLĐ', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-6', isStandalone: false, isKey: true, department: 'QA.QC / QS', title: 'QA/QC Engineer', name: 'Ho Van Truong An', phone: '0941.205.080', email: 'hovantruongan5080@gmail.com', reportsTo: 'Site Manager', cert: 'Chứng chỉ Giám sát XD', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-7', isStandalone: false, isKey: true, department: 'QA.QC / QS', title: 'QS Engineer', name: 'Do Van Truong', phone: '0385.449.037', email: 'truongdoxd449@gmail.com', reportsTo: 'Site Manager', cert: 'Chứng chỉ Định giá XD', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-8', isStandalone: false, isKey: false, department: 'CSA WORKS - Giám sát hiện trường', title: 'Civil & Structural Supervisor (CSA)', name: 'Le Viet Thinh', phone: '0979.037.480', email: 'levietthinh.thd@gmail.com', reportsTo: 'Site Manager', cert: 'Kỹ sư Xây dựng', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-9', isStandalone: false, isKey: false, department: 'CSA WORKS - Giám sát hiện trường', title: 'Civil & Structural Supervisor (CSA)', name: 'Duong Ngoc Thanh', phone: '0343.034.230', email: 'duongngocthanh123@gmail.com', reportsTo: 'Site Manager', cert: 'Kỹ sư Xây dựng', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-10', isStandalone: false, isKey: false, department: 'CSA WORKS - Giám sát hiện trường', title: 'Steel Structure Supervisor', name: 'Bui Tien Hung', phone: '', email: '', reportsTo: 'Site Manager', cert: 'Kỹ sư Kết cấu thép', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-11', isStandalone: false, isKey: false, department: 'CSA WORKS - Giám sát hiện trường', title: 'Steel Structure Supervisor', name: 'Nguyen Van Duong', phone: '', email: '', reportsTo: 'Site Manager', cert: 'Kỹ sư Kết cấu thép', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-12', isStandalone: false, isKey: true, department: 'MEPF - Cơ điện', title: 'MEPF Coordinator', name: 'Nguyen Van Thang', phone: '0961.831.443', email: 'nvt0801@gmail.com', reportsTo: 'Site Manager', cert: 'Kỹ sư Cơ điện', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-13', isStandalone: false, isKey: false, department: 'SURVEYOR - Trắc đạc', title: 'Surveyor', name: 'Ngo Cong Huy', phone: '0962.498.910', email: 'hncc.dt@gmail.com', reportsTo: 'Site Manager', cert: 'Kỹ sư Trắc địa', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-14', isStandalone: false, isKey: false, department: 'SURVEYOR - Trắc đạc', title: 'Surveyor – Steel Structure', name: 'Bui Van Trieu', phone: '0789.164.111', email: 'vantrieucx1@gmail.com', reportsTo: 'Site Manager', cert: 'Kỹ sư Trắc địa', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-15', isStandalone: false, isKey: false, department: 'TECHNICAL - Shopdrawing và biện pháp thi công', title: 'Shop Drawing & Method Statement Engineer', name: 'Nguyen Vinh Quynh', phone: '0972.333.223', email: 'ksvinhquynh@gmail.com', reportsTo: 'Site Manager', cert: 'Kỹ sư Xây dựng', jdFunc: '', jdDuties: '', jdAuth: '' },
        { id: 'p-16', isStandalone: false, isKey: false, department: 'TEMPORARY MEP, STOREKEEPER - Điện nước tạm, thủ kho', title: 'Temporary MEP & Storekeeper', name: 'Le Van Phuc', phone: '0905.908.938', email: 'marcophuc97@gmail.com', reportsTo: 'Site Manager', cert: 'Quản lý kho & Điện tạm', jdFunc: '', jdDuties: '', jdAuth: '' }
      ];
      bulkFillOfflineJDs(true);
    }

    function renderOrgAll() {
      applyAppLanguage();
      renderProjectInfo();
      renderSyncBadges();
      renderLookupDatalist();
      renderExtractedPersonnelList();
      renderAnalyticsFolder();
      renderPersonnelDirectory();
      renderJdFolder();
      renderProcessesFolder();
      renderRaciMatrix();
      renderRolesLibrary();
      renderSetupFolder();
      renderCloudProjectsUI();
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    // =========================================================================
    // NAVIGATION & UI HELPERS
    // =========================================================================
    function switchFolder(folderId) {
      if (folderId === 'setup') {
        switchActiveModule('settings');
        if (typeof switchSettingsSubTab === 'function') switchSettingsSubTab('org');
        return;
      }
      const folders = ['cover', 'org', 'analytics', 'directory', 'jd', 'process', 'raci', 'roles'];
      folders.forEach(f => {
        const sec = document.getElementById('folder-' + f);
        const btn = document.getElementById('nav-' + f);
        if (sec) sec.classList.toggle('hidden', f !== folderId);
        if (btn) {
          if (f === folderId) {
            btn.className = 'nav-btn w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 transition';
          } else {
            btn.className = 'nav-btn w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition';
          }
        }
      });

      if (folderId === 'org' && appState.orgFile) {
        setTimeout(fitViewerToScreen, 60);
      }
      if (folderId === 'cover') renderCoverFolder();
      if (folderId === 'analytics') renderAnalyticsFolder();
      if (folderId === 'directory') renderPersonnelDirectory();
      if (folderId === 'jd') renderJdFolder();
      if (folderId === 'process') renderProcessesFolder();
      if (folderId === 'raci') renderRaciMatrix();
      if (folderId === 'roles') renderRolesLibrary();
      if (folderId !== 'roles' && selectingStandardJdForPersonId) {
        selectingStandardJdForPersonId = null;
      }
      if (folderId === 'setup') renderSetupFolder();

      const sidebar = document.getElementById('left-sidebar');
      if (window.innerWidth < 1024 && !sidebar.classList.contains('-translate-x-full')) {
        toggleSidebar();
      }
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function toggleSidebar() {
      const sidebar = document.getElementById('left-sidebar');
      const backdrop = document.getElementById('sidebar-backdrop');
      sidebar.classList.toggle('-translate-x-full');
      backdrop.classList.toggle('hidden');
    }

    function openModal(id) {
      document.getElementById(id)?.classList.remove('hidden');
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function closeModal(id) {
      document.getElementById(id)?.classList.add('hidden');
    }


    function renderSyncBadges() {
      const total = appState.personnel.length;
      const jdDone = appState.personnel.filter(p => (p.jdFunc || '').trim() || (p.jdDuties || '').trim()).length;
      const totalRoles = appState.roleGroups.reduce((acc, g) => acc + g.roles.length, 0);

      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setTxt('extracted-count-badge', `${total} vị trí`);
      setTxt('badge-analytics-count', total);
      setTxt('badge-dir-count', total);
      setTxt('badge-jd-count', `${jdDone}/${total}`);
      setTxt('badge-process-count', appState.processes.length);
      setTxt('badge-raci-count', appState.raciTasks.length);
      setTxt('badge-roles-count', totalRoles);

      const lookupCount = (appState.lookupDirectory || []).length;
      setTxt('dir-lookup-count-1', lookupCount);
      setTxt('dir-lookup-count-2', lookupCount);
      setTxt('dir-lookup-count-3', lookupCount);
    }

    function renderProjectInfo() {
      const p = appState.project || {};
      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v || ''; };
      setTxt('sb-project-name', p.name);
      setTxt('sb-project-code', p.code);
      setTxt('sb-client', p.client);
      setTxt('sb-date', p.date);

      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
      setVal('setup-project-name', p.name);
      setVal('setup-project-code', p.code);
      setVal('setup-project-location', p.location);
      setVal('setup-client', p.client);
      setVal('setup-tvgs', p.tvgs);
      setVal('setup-contractor', p.contractor);
      setVal('setup-admin-password', appState.adminPassword || '');

      ['client', 'tvgs', 'contractor'].forEach(k => {
        const src = appState.logos?.[k] || '';
        const hdrImg = document.getElementById('hdr-logo-' + k);
        const prvImg = document.getElementById('preview-logo-' + k);
        if (hdrImg) {
          if (src) { hdrImg.src = src; hdrImg.classList.remove('hidden'); }
          else hdrImg.classList.add('hidden');
        }
        if (prvImg) {
          if (src) { prvImg.src = src; prvImg.classList.remove('hidden'); }
          else prvImg.classList.add('hidden');
        }
      });

      const hf = appState.hf || {};
      setVal('hf-header-left', hf.headerLeft);
      setVal('hf-header-center', hf.headerCenter);
      setVal('hf-header-right', hf.headerRight);
      setVal('hf-footer-left', hf.footerLeft);
      setVal('hf-footer-center', hf.footerCenter);
      setVal('hf-footer-right', hf.footerRight);

      const chk = document.getElementById('setup-show-web-hf');
      if (chk) chk.checked = !!hf.showOnWeb;
      const posSel = document.getElementById('hf-footer-img-pos');
      if (posSel) posSel.value = hf.footerImgPos || 'banner';
      const hRange = document.getElementById('hf-footer-img-height');
      if (hRange) hRange.value = hf.footerImgHeight || 36;
      const hLbl = document.getElementById('hf-footer-img-height-lbl');
      if (hLbl) hLbl.textContent = (hf.footerImgHeight || 36) + 'px';
      const linkInp = document.getElementById('hf-footer-link');
      if (linkInp) linkInp.value = hf.footerLink || '';
      applyWebHeaderFooter();
    }

    // =========================================================================
    // LIVE NAME -> AUTO PHONE & EMAIL LOOKUP ENGINE
    // =========================================================================
    function normalizeVNName(str) {
      return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd').replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    function findDirectoryContactByName(name) {
      const norm = normalizeVNName(name);
      if (!norm || norm.length < 2) return null;
      const list = appState.lookupDirectory || [];
      let exact = list.find(item => normalizeVNName(item.name) === norm);
      if (exact) return exact;
      return list.find(item => {
        const n = normalizeVNName(item.name);
        return n.length >= 4 && (n.endsWith(' ' + norm) || norm.endsWith(' ' + n));
      }) || null;
    }

    function renderLookupDatalist() {
      const dl = document.getElementById('directory-names-datalist');
      if (!dl) return;
      const seen = new Set();
      let html = '';
      (appState.lookupDirectory || []).forEach(item => {
        if (item.name && !seen.has(item.name)) {
          seen.add(item.name);
          const meta = [item.phone, item.email].filter(Boolean).join(' • ');
          html += `<option value="${escapeHtml(item.name)}">${escapeHtml(meta)}</option>`;
        }
      });
      dl.innerHTML = html;
    }

    function handleLiveNameLookup(personId, newName) {
      if (!requireAdminAccess()) return;
      const p = appState.personnel.find(x => x.id === personId);
      if (!p) return;
      p.name = newName;
      const found = findDirectoryContactByName(newName);
      if (found) {
        if (found.phone) p.phone = found.phone;
        if (found.email) p.email = found.email;
        showToast(`Đã tự động điền SĐT & Email cho ${found.name}`);
        saveToIndexedDB();
        renderSyncBadges();
        renderExtractedPersonnelList();
        renderAnalyticsFolder();
        renderPersonnelDirectory();
        renderJdFolder();
        return;
      }
      saveToIndexedDB();
      renderSyncBadges();
    }

    function openUploadDirectoryModal() {
      if (!requireAdminAccess()) return;
      renderLookupDirectoryTable();
      openModal('upload-directory-modal');
    }

    function handleDirectoryLookupUpload(event) {
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          await ensureXlsxLoaded();
          const wb = XLSX.read(e.target.result, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
          let added = 0;
          rows.forEach(r => {
            const keys = Object.keys(r);
            const nameKey = keys.find(k => /tên|name|nhân sự|họ/i.test(k)) || keys[0];
            const phoneKey = keys.find(k => /điện thoại|sdt|sđt|phone|mobile|tel/i.test(k)) || keys[1];
            const emailKey = keys.find(k => /email|mail|thư/i.test(k)) || keys[2];

            const name = String(r[nameKey] || '').trim();
            const phone = String(r[phoneKey] || '').trim();
            const email = String(r[emailKey] || '').trim();
            if (name && name.length >= 2) {
              upsertLookupEntry(name, phone, email);
              added++;
            }
          });
          saveToIndexedDB();
          renderSyncBadges();
          renderLookupDatalist();
          renderLookupDirectoryTable();
          applyLookupToAllPersonnel(true);
          showToast(`Đã nạp ${added} nhân sự vào kho tra cứu & tự động khớp SĐT/Email!`);
        } catch (err) {
          showToast('Lỗi đọc file Excel/CSV: ' + err.message, true);
        }
      };
      reader.readAsArrayBuffer(file);
      event.target.value = '';
    }

    function upsertLookupEntry(name, phone, email) {
      if (!appState.lookupDirectory) appState.lookupDirectory = [];
      const norm = normalizeVNName(name);
      const existing = appState.lookupDirectory.find(x => normalizeVNName(x.name) === norm);
      if (existing) {
        existing.name = name;
        if (phone) existing.phone = phone;
        if (email) existing.email = email;
      } else {
        appState.lookupDirectory.push({ name, phone, email });
      }
    }

    function addManualLookupEntry() {
      const name = document.getElementById('manual-lookup-name').value.trim();
      const phone = document.getElementById('manual-lookup-phone').value.trim();
      const email = document.getElementById('manual-lookup-email').value.trim();
      if (!name) return showToast('Vui lòng nhập Họ và tên!', true);
      upsertLookupEntry(name, phone, email);
      document.getElementById('manual-lookup-name').value = '';
      document.getElementById('manual-lookup-phone').value = '';
      document.getElementById('manual-lookup-email').value = '';
      saveToIndexedDB();
      renderSyncBadges();
      renderLookupDatalist();
      renderLookupDirectoryTable();
      applyLookupToAllPersonnel(true);
      showToast(`Đã thêm ${name} vào kho dữ liệu.`);
    }

    function renderLookupDirectoryTable() {
      const tbody = document.getElementById('lookup-directory-tbody');
      const stats = document.getElementById('lookup-modal-stats');
      const q = normalizeVNName(document.getElementById('lookup-modal-search')?.value || '');
      const list = (appState.lookupDirectory || []).filter(x => !q || normalizeVNName(x.name).includes(q) || (x.phone || '').includes(q) || (x.email || '').toLowerCase().includes(q));
      if (stats) stats.textContent = `Đã lưu ${(appState.lookupDirectory || []).length} nhân sự tra cứu`;
      if (!tbody) return;
      if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">Chưa có dữ liệu. Hãy upload file Excel/CSV hoặc nhập tay bên trên.</td></tr>`;
        return;
      }
      tbody.innerHTML = list.map((item, idx) => `
        <tr class="hover:bg-slate-50">
          <td class="py-2 px-3 text-slate-400">${idx + 1}</td>
          <td class="py-2 px-3 font-semibold text-slate-800">${escapeHtml(item.name)}</td>
          <td class="py-2 px-3 text-slate-700">${escapeHtml(item.phone || '—')}</td>
          <td class="py-2 px-3 text-blue-600">${escapeHtml(item.email || '—')}</td>
          <td class="py-2 px-3 text-center">
            <button onclick="removeLookupEntry('${escapeHtml(item.name)}')" class="text-rose-500 hover:text-rose-700 p-1"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
          </td>
        </tr>
      `).join('');
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function removeLookupEntry(name) {
      appState.lookupDirectory = (appState.lookupDirectory || []).filter(x => x.name !== name);
      saveToIndexedDB();
      renderSyncBadges();
      renderLookupDatalist();
      renderLookupDirectoryTable();
    }

    function clearLookupDirectory() {
      appState.lookupDirectory = [];
      saveToIndexedDB();
      renderSyncBadges();
      renderLookupDatalist();
      renderLookupDirectoryTable();
      showToast('Đã xóa kho dữ liệu tra cứu.');
    }

    function applyLookupToAllPersonnel(silent = false) {
      let updated = 0;
      appState.personnel.forEach(p => {
        const found = findDirectoryContactByName(p.name);
        if (found) {
          let changed = false;
          if (found.phone && p.phone !== found.phone) { p.phone = found.phone; changed = true; }
          if (found.email && p.email !== found.email) { p.email = found.email; changed = true; }
          if (changed) updated++;
        }
      });
      saveToIndexedDB();
      renderAll();
      if (!silent) showToast(`Đã tự động cập nhật SĐT & Email cho ${updated} nhân sự trên sơ đồ!`);
    }

    async function downloadLookupTemplateExcel() {
      await ensureXlsxLoaded();
      const ws = XLSX.utils.aoa_to_sheet([
        ['Họ và tên', 'Số điện thoại', 'Email'],
        ['LE TON BAO', '0935.233.600', 'ltb@cbcons.com.vn'],
        ['PHAN HOANG PHUONG', '0385.489.491', 'php@cbcons.com.vn'],
        ['NGUYEN NGOC ANH', '0931.349.345', 'nna@cbcons.com.vn']
      ]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'DanhSachTraCuu');
      XLSX.writeFile(wb, 'Mau_Upload_Ten_SDT_Email.xlsx');
    }

    // =========================================================================
    // FOLDER 1: ORIGINAL ORG CHART VIEWER (IMAGE / PDF A3 ZOOM & PAN)
    // =========================================================================
    async function handleOrgFileUpload(event) {
      if (!requireAdminAccess()) return;
      const file = event.target.files?.[0];
      if (!file) return;

      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const buffer = await file.arrayBuffer();
        window._orgCloudLoadedSlug = null;
        if (typeof invalidateOrgPrintCache === 'function') invalidateOrgPrintCache();
        appState.orgFile = { type: 'pdf', name: file.name, pdfBytes: buffer };
        await saveToIndexedDB();
        await restoreOrgViewerFromState();
        showToast(`Đã tải lên PDF: ${file.name}. Bấm "Quét Sơ đồ ON-SITE" để bóc tách nhân sự (khi Lưu Cloud sẽ tự nén WebP siêu nhẹ).`);
      } else {
        const reader = new FileReader();
        reader.onload = async (e) => {
          window._orgCloudLoadedSlug = null;
          if (typeof invalidateOrgPrintCache === 'function') invalidateOrgPrintCache();
          const rawUrl = e.target.result;
          // Giữ nguyên độ phân giải cao (tối đa 4800px) để bản in A3 không bị vỡ nét khi zoom lớn
          const compressedUrl = (rawUrl && rawUrl.length > 2.2 * 1024 * 1024 && typeof compressImageDataUrlToWebp === 'function')
            ? await compressImageDataUrlToWebp(rawUrl, 4800, 0.93)
            : rawUrl;
          const kb = Math.round((compressedUrl.length * 0.75) / 1024);
          appState.orgFile = { type: 'image', name: file.name, dataUrl: compressedUrl };
          await saveToIndexedDB();
          await restoreOrgViewerFromState();
          showToast(`Đã tải lên ảnh sơ đồ sắc nét: ${file.name} (~${kb} KB)`);
        };
        reader.readAsDataURL(file);
      }
      event.target.value = '';
    }

    async function restoreOrgViewerFromState() {
      if (!appState.orgFile) return;
      const empty = document.getElementById('viewer-empty-state');
      const layer = document.getElementById('viewer-transform-layer');
      const imgEl = document.getElementById('viewer-image');
      const pdfCanvas = document.getElementById('viewer-pdf-canvas');
      const pdfControls = document.getElementById('pdf-page-controls');

      empty.classList.add('hidden');
      layer.classList.remove('hidden');

      if (appState.orgFile.type === 'pdf' && !appState.orgFile.pdfBytes && appState.orgFile.r2Url) {
        try {
          const r2Resp = await fetch(appState.orgFile.r2Url);
          if (r2Resp.ok) appState.orgFile.pdfBytes = await r2Resp.arrayBuffer();
        } catch (e) { console.warn('[ORG R2] Fetch warning:', e); }
      }
      if (appState.orgFile.type === 'pdf' && appState.orgFile.pdfBytes) {
        imgEl.classList.add('hidden');
        pdfCanvas.classList.remove('hidden');
        pdfControls.classList.remove('hidden');
        pdfControls.classList.add('flex');

        if (pdfDoc && typeof pdfDoc.destroy === 'function') {
          try { await pdfDoc.destroy(); } catch (e) {}
          pdfDoc = null;
        }
        const loadingTask = pdfjsLib.getDocument({ data: appState.orgFile.pdfBytes.slice(0) });
        pdfDoc = await loadingTask.promise;
        pdfCurrentPage = 1;
        await renderPdfPage(pdfCurrentPage);
      } else if (appState.orgFile.dataUrl) {
        pdfCanvas.classList.add('hidden');
        pdfControls.classList.add('hidden');
        pdfControls.classList.remove('flex');
        imgEl.classList.remove('hidden');
        imgEl.onload = () => {
          viewerState.naturalWidth = imgEl.naturalWidth || 1200;
          viewerState.naturalHeight = imgEl.naturalHeight || 850;
          viewerState.rotation = 0;
          fitViewerToScreen();
        };
        imgEl.src = appState.orgFile.dataUrl;
      }
    }

    let pdfRenderTask = null;
    async function renderPdfPage(pageNum) {
      if (!pdfDoc) return;
      try {
        if (pdfRenderTask && pdfRenderTask.cancel) {
          pdfRenderTask.cancel();
        }
      } catch (e) {}
      const page = await pdfDoc.getPage(pageNum);
      // Adaptive high-clarity screen scale for A3/Visio PDFs (target ~3600px long side on screen)
      const baseVp = page.getViewport({ scale: 1.0 });
      const maxSide = Math.max(baseVp.width, baseVp.height) || 1200;
      const scale = Math.min(3.2, Math.max(0.9, 3600 / Math.max(800, maxSide)));
      const viewport = page.getViewport({ scale });
      const canvas = document.getElementById('viewer-pdf-canvas');
      const ctx = canvas.getContext('2d', { alpha: false });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      pdfRenderTask = page.render({ canvasContext: ctx, viewport });
      try {
        await pdfRenderTask.promise;
      } catch (err) {
        if (err && err.name === 'RenderingCancelledException') return;
        throw err;
      }

      viewerState.naturalWidth = canvas.width;
      viewerState.naturalHeight = canvas.height;
      document.getElementById('pdf-page-label').textContent = `${pageNum}/${pdfDoc.numPages}`;
      fitViewerToScreen();
    }

    async function changePdfPage(delta) {
      if (!pdfDoc) return;
      const next = pdfCurrentPage + delta;
      if (next >= 1 && next <= pdfDoc.numPages) {
        pdfCurrentPage = next;
        await renderPdfPage(pdfCurrentPage);
      }
    }

    let viewerRafId = null;
    function applyViewerTransform() {
      if (viewerRafId) return;
      viewerRafId = requestAnimationFrame(() => {
        viewerRafId = null;
        const layer = document.getElementById('viewer-transform-layer');
        if (!layer) return;
        layer.style.transform = `translate3d(${viewerState.translateX.toFixed(1)}px, ${viewerState.translateY.toFixed(1)}px, 0) scale(${viewerState.scale.toFixed(4)}) rotate(${viewerState.rotation}deg)`;
        const lbl = document.getElementById('zoom-percent-label');
        if (lbl) lbl.textContent = Math.round(viewerState.scale * 100) + '%';
      });
    }

    function fitViewerToScreen() {
      const vp = document.getElementById('viewer-viewport');
      if (!vp || !viewerState.naturalWidth) return;
      const rect = vp.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const isRotated = viewerState.rotation % 180 !== 0;
      const w = isRotated ? viewerState.naturalHeight : viewerState.naturalWidth;
      const h = isRotated ? viewerState.naturalWidth : viewerState.naturalHeight;

      const scale = Math.max(0.05, Math.min((rect.width - 32) / w, (rect.height - 32) / h));
      viewerState.scale = scale;
      viewerState.translateX = (rect.width - w * scale) / 2;
      viewerState.translateY = (rect.height - h * scale) / 2;
      applyViewerTransform();
    }

    function fitViewerWidth() {
      const vp = document.getElementById('viewer-viewport');
      if (!vp || !viewerState.naturalWidth) return;
      const rect = vp.getBoundingClientRect();
      const isRotated = viewerState.rotation % 180 !== 0;
      const w = isRotated ? viewerState.naturalHeight : viewerState.naturalWidth;
      const scale = Math.max(0.05, (rect.width - 24) / w);
      viewerState.scale = scale;
      viewerState.translateX = 12;
      viewerState.translateY = 12;
      applyViewerTransform();
    }

    function zoomViewer(factor) {
      const vp = document.getElementById('viewer-viewport');
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const nextScale = Math.min(5, Math.max(0.05, viewerState.scale * factor));
      const ratio = nextScale / viewerState.scale;
      viewerState.translateX = cx - (cx - viewerState.translateX) * ratio;
      viewerState.translateY = cy - (cy - viewerState.translateY) * ratio;
      viewerState.scale = nextScale;
      applyViewerTransform();
    }

    function rotateViewer() {
      viewerState.rotation = (viewerState.rotation + 90) % 360;
      fitViewerToScreen();
    }

    function toggleViewerFullscreen() {
      const vp = document.getElementById('viewer-viewport');
      if (!document.fullscreenElement) {
        vp?.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    }

    function initViewerPanZoomEvents() {
      const vp = document.getElementById('viewer-viewport');
      if (!vp) return;

      vp.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = vp.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        const nextScale = Math.min(5, Math.max(0.05, viewerState.scale * factor));
        const ratio = nextScale / viewerState.scale;
        viewerState.translateX = mx - (mx - viewerState.translateX) * ratio;
        viewerState.translateY = my - (my - viewerState.translateY) * ratio;
        viewerState.scale = nextScale;
        applyViewerTransform();
      }, { passive: false });

      vp.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        viewerState.isDragging = true;
        viewerState.startX = e.clientX - viewerState.translateX;
        viewerState.startY = e.clientY - viewerState.translateY;
      });

      window.addEventListener('mousemove', (e) => {
        if (!viewerState.isDragging) return;
        viewerState.translateX = e.clientX - viewerState.startX;
        viewerState.translateY = e.clientY - viewerState.startY;
        applyViewerTransform();
      });

      window.addEventListener('mouseup', () => {
        viewerState.isDragging = false;
      });
    }

    function loadDemoSampleChart() {
      if (!requireAdminAccess()) return;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="900" viewBox="0 0 1400 900">
        <rect width="1400" height="900" fill="#ffffff"/>
        <text x="700" y="45" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="#0f172a">SITE ORGANIZATION CHART (CSA + MEPF)</text>
        <text x="700" y="70" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#334155">PROJECT: Duy Tan Long An Plastic Products Manufacturing Plant</text>
        <rect x="520" y="90" width="360" height="32" fill="#0f172a"/><text x="700" y="111" text-anchor="middle" font-family="Arial" font-size="13" font-weight="bold" fill="#ffffff">BOARD OF DIRECTOR</text>
        <g font-family="Arial" font-size="10" font-weight="bold" text-anchor="middle">
          <rect x="60" y="140" width="100" height="36" fill="#fef08a" stroke="#ca8a04"/><text x="110" y="162">HSE DEPT.</text>
          <rect x="170" y="140" width="100" height="36" fill="#fef08a" stroke="#ca8a04"/><text x="220" y="162">QA/QC DEPT.</text>
          <rect x="280" y="140" width="100" height="36" fill="#fef08a" stroke="#ca8a04"/><text x="330" y="162">CONTRACTS</text>
          <rect x="1130" y="140" width="100" height="36" fill="#fef08a" stroke="#ca8a04"/><text x="1180" y="162">DESIGN DEPT.</text>
          <rect x="1240" y="140" width="100" height="36" fill="#fef08a" stroke="#ca8a04"/><text x="1290" y="162">EQUIPMENT</text>
        </g>
        <line x1="40" y1="215" x2="1360" y2="215" stroke="#475569" stroke-dasharray="6,4" stroke-width="1.5"/>
        <text x="50" y="207" font-family="Arial" font-size="11" font-weight="bold" fill="#475569">OFF - SITE</text>
        <text x="50" y="232" font-family="Arial" font-size="11" font-weight="bold" fill="#0f172a">ON - SITE</text>
        <rect x="560" y="195" width="280" height="72" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>
        <text x="700" y="215" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold">PROJECT MANAGER</text>
        <text x="700" y="232" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold">LE TON BAO</text>
        <text x="700" y="247" text-anchor="middle" font-family="Arial" font-size="10">Email: ltb@cbcons.com.vn</text>
        <text x="700" y="261" text-anchor="middle" font-family="Arial" font-size="10">Phone: 0935.233.600</text>
        <rect x="70" y="310" width="220" height="72" fill="#cbd5e1" stroke="#475569"/>
        <text x="180" y="330" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold">HSSE MANAGER</text>
        <text x="180" y="347" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold">PHAN HOANG PHUONG</text>
        <text x="180" y="362" text-anchor="middle" font-family="Arial" font-size="10">Email: php@cbcons.com.vn</text>
        <text x="180" y="376" text-anchor="middle" font-family="Arial" font-size="10">Phone: 0385.489.491</text>
        <rect x="560" y="310" width="280" height="72" fill="#cbd5e1" stroke="#475569"/>
        <text x="700" y="330" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold">SITE MANAGER</text>
        <text x="700" y="347" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold">NGUYEN NGOC ANH</text>
        <text x="700" y="362" text-anchor="middle" font-family="Arial" font-size="10">Email: nna@cbcons.com.vn</text>
        <text x="700" y="376" text-anchor="middle" font-family="Arial" font-size="10">Phone: 0931.349.345</text>
        <g font-family="Arial" font-size="11" font-weight="bold" fill="#ffffff" text-anchor="middle">
          <rect x="60" y="450" width="165" height="36" fill="#2563eb"/><text x="142" y="472">HSSE</text>
          <rect x="240" y="450" width="175" height="36" fill="#2563eb"/><text x="327" y="472">QA/QC/QS</text>
          <rect x="430" y="450" width="185" height="36" fill="#2563eb"/><text x="522" y="472">C.S.A WORKS</text>
          <rect x="630" y="450" width="165" height="36" fill="#2563eb"/><text x="712" y="472">MEPF</text>
          <rect x="810" y="450" width="165" height="36" fill="#2563eb"/><text x="892" y="472">SURVEYOR</text>
          <rect x="990" y="450" width="175" height="36" fill="#2563eb"/><text x="1077" y="472">TECHNICAL MOS/SDW</text>
          <rect x="1180" y="450" width="165" height="36" fill="#2563eb"/><text x="1262" y="472">STOREKEEPER</text>
        </g>
        <g font-family="Arial" font-size="10" fill="#0f172a">
          <rect x="60" y="505" width="165" height="150" fill="#f1f5f9" stroke="#94a3b8"/>
          <text x="70" y="525" font-weight="bold">HSSE Supervisor Team</text>
          <text x="70" y="545">1. Truong Dinh Quyet</text><text x="70" y="560">Phone: 0846.586.896</text>
          <text x="70" y="585">2. Luong Ngoc Huy</text><text x="70" y="600">Phone: 0354.828.373</text>
          <rect x="240" y="505" width="175" height="150" fill="#f1f5f9" stroke="#94a3b8"/>
          <text x="250" y="525" font-weight="bold">QA.QC Engineer</text>
          <text x="250" y="542">1. Ho Van Truong An</text><text x="250" y="556">Phone: 0941.205.080</text>
          <text x="250" y="582" font-weight="bold">QS Engineer</text>
          <text x="250" y="599">1. Do Van Truong</text><text x="250" y="613">Phone: 0385.449.037</text>
          <rect x="430" y="505" width="185" height="175" fill="#f1f5f9" stroke="#94a3b8"/>
          <text x="440" y="525" font-weight="bold">Supervisor – CSA:</text>
          <text x="440" y="542">1. Le Viet Thinh (0979.037.480)</text>
          <text x="440" y="560">2. Duong Ngoc Thanh (0343.034.230)</text>
          <text x="440" y="588" font-weight="bold">Supervisor – Steel Str:</text>
          <text x="440" y="605">1. Bui Tien Hung</text><text x="440" y="622">2. Nguyen Van Duong</text>
          <rect x="630" y="505" width="165" height="150" fill="#f1f5f9" stroke="#94a3b8"/>
          <text x="640" y="525" font-weight="bold">MEPF Coordinator</text>
          <text x="640" y="545">1. Nguyen Van Thang</text><text x="640" y="560">Phone: 0961.831.443</text>
          <rect x="810" y="505" width="165" height="150" fill="#f1f5f9" stroke="#94a3b8"/>
          <text x="820" y="525" font-weight="bold">Surveyor Team</text>
          <text x="820" y="545">1. Ngo Cong Huy (0962.498.910)</text>
          <text x="820" y="575">2. Bui Van Trieu (0789.164.111)</text>
          <rect x="990" y="505" width="175" height="150" fill="#f1f5f9" stroke="#94a3b8"/>
          <text x="1000" y="525" font-weight="bold">Shop Drw. Engineer</text>
          <text x="1000" y="545">1. Nguyen Vinh Quynh</text><text x="1000" y="560">Phone: 0972.333.223</text>
          <rect x="1180" y="505" width="165" height="150" fill="#f1f5f9" stroke="#94a3b8"/>
          <text x="1190" y="525" font-weight="bold">Temporary MEP, Storekeeper</text>
          <text x="1190" y="545">1. Le Van Phuc</text><text x="1190" y="560">Phone: 0905.908.938</text>
        </g>
        <g font-family="Arial" font-size="11" font-weight="bold" text-anchor="middle">
          <rect x="80" y="810" width="240" height="36" fill="#bef264" stroke="#65a30d"/><text x="200" y="832">LABOUR TEAM</text>
          <rect x="360" y="810" width="240" height="36" fill="#bef264" stroke="#65a30d"/><text x="480" y="832">STRUCTURE &amp; FINISHING TEAM</text>
          <rect x="640" y="810" width="240" height="36" fill="#bef264" stroke="#65a30d"/><text x="760" y="832">STEEL STRUCTURAL TEAM</text>
          <rect x="920" y="810" width="240" height="36" fill="#bef264" stroke="#65a30d"/><text x="1040" y="832">MEPF TEAM</text>
        </g>
      </svg>`;
      const dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      appState.orgFile = { type: 'image', name: 'SoDoToChuc_Mau_A3.svg', dataUrl };
      seedInitialDemoData();
      saveToIndexedDB();
      restoreOrgViewerFromState();
      renderAll();
      showToast('Đã nạp Sơ đồ tổ chức mẫu chuẩn (vùng ON-SITE)!');
    }

    // =========================================================================
    // OFFLINE PDF SCANNER (STRICTLY BELOW ON-SITE + STANDALONE + DEPT COLUMNS)
    // =========================================================================
    async function scanPdfTextOffline() {
      if (!requireAdminAccess()) return;
      if (!pdfDoc || appState.orgFile?.type !== 'pdf') {
        return showToast('Tính năng này dành cho file PDF. Với file ảnh, vui lòng dùng nút "AI Quét Sơ đồ".', true);
      }

      try {
        showAiProgress('Đang quét chữ trực tiếp từ PDF...', 'Chỉ lấy các vị trí bên dưới đường kẻ ON - SITE');
        const page = await pdfDoc.getPage(pdfCurrentPage);
        const viewport = page.getViewport({ scale: 1.0 });
        const textContent = await page.getTextContent();

        const items = textContent.items
          .map(it => {
            const tx = pdfjsLib.Util.transform(viewport.transform, it.transform);
            return {
              str: (it.str || '').trim(),
              x: tx[4],
              y: tx[5],
              w: it.width || 20,
              cx: tx[4] + (it.width || 20) / 2
            };
          })
          .filter(i => i.str.length > 0);

        const deptBoxItems = items.filter(i => /\bdept\.?\b/i.test(i.str));
        const offsiteMarker = items.find(i => /off[\s-]*site/i.test(i.str));
        const onsiteMarker = items.find(i => /on[\s-]*site/i.test(i.str));
        const labourMarker = items.find(i => /labour\s*team|other\s*team/i.test(i.str));

        let minY = viewport.height * 0.18;
        if (onsiteMarker && offsiteMarker) {
          minY = Math.max(offsiteMarker.y - 4, onsiteMarker.y - 18);
        } else if (onsiteMarker) {
          minY = onsiteMarker.y - 18;
        } else if (offsiteMarker) {
          minY = offsiteMarker.y - 4;
        } else if (deptBoxItems.length) {
          minY = Math.max(...deptBoxItems.map(i => i.y)) + 10;
        }
        const maxY = labourMarker ? labourMarker.y - 15 : viewport.height * 0.86;
        const validItems = items.filter(i => i.y >= minY && i.y <= maxY && !/\bdept\.?\b|board of director|off[\s-]*site|on[\s-]*site|max pm team|site organization|project\s*:|package\s*:/i.test(i.str));

        const headerKeywords = /^(hsse|qa\/qc\/qs|qa\/qc|c\.?s\.?a\s*works|mepf|surveyor|technical.*|mos\/shopdrawing|temporary\s*mep.*|storekeeper)$/i;
        const headerCandidates = validItems.filter(i => headerKeywords.test(i.str) && !/manager|supervisor|engineer|coordinator/i.test(i.str));

        const deptCols = [];
        headerCandidates.sort((a, b) => a.cx - b.cx || a.y - b.y).forEach(it => {
          const existing = deptCols.find(c => Math.abs(c.cx - it.cx) < 75 && Math.abs(c.y - it.y) < 38);
          if (existing) {
            existing.name += ' ' + it.str;
            existing.y = Math.max(existing.y, it.y);
            existing.cx = (existing.cx + it.cx) / 2;
          } else {
            deptCols.push({ name: it.str, cx: it.cx, y: it.y });
          }
        });
        deptCols.forEach(c => {
          c.name = normalizeStandardDepartmentName(c.name);
        });

        const deptRowY = deptCols.length ? Math.min(...deptCols.map(c => c.y)) : viewport.height * 0.45;
        const extracted = [];

        const standaloneItems = validItems.filter(i => i.y < deptRowY - 18);
        const standaloneClusters = [];
        standaloneItems.sort((a, b) => a.y - b.y).forEach(it => {
          const cluster = standaloneClusters.find(c => Math.abs(c.cx - it.cx) < 95 && Math.abs(c.lastY - it.y) < 42);
          if (cluster) {
            cluster.lines.push(it.str);
            cluster.lastY = Math.max(cluster.lastY, it.y);
            cluster.cx = (cluster.cx + it.cx) / 2;
          } else {
            standaloneClusters.push({ cx: it.cx, lastY: it.y, lines: [it.str] });
          }
        });

        standaloneClusters.forEach(cl => {
          const parsed = parsePersonBlockLines(cl.lines);
          if (parsed.title || parsed.name) {
            const dept = /hsse/i.test(parsed.title) ? 'HSSE - An toàn' : 'Ban Chỉ huy Công trường';
            extracted.push({
              isStandalone: true,
              isKey: true,
              department: dept,
              title: parsed.title || 'Quản lý dự án',
              name: parsed.name || 'Chưa bổ nhiệm',
              phone: parsed.phone,
              email: parsed.email,
              reportsTo: /project manager/i.test(parsed.title) ? 'Board of Director' : 'Project Manager'
            });
          }
        });

        if (deptCols.length) {
          deptCols.sort((a, b) => a.cx - b.cx);
          const colBounds = deptCols.map((col, idx) => {
            const left = idx === 0 ? 0 : (deptCols[idx - 1].cx + col.cx) / 2;
            const right = idx === deptCols.length - 1 ? viewport.width : (col.cx + deptCols[idx + 1].cx) / 2;
            return { ...col, left, right };
          });

          const staffItems = validItems.filter(i => i.y > deptRowY + 12);
          colBounds.forEach(col => {
            const colLines = staffItems
              .filter(i => i.cx >= col.left && i.cx < col.right)
              .sort((a, b) => a.y - b.y || a.x - b.x)
              .map(i => i.str);

            const peopleInCol = parseColumnStaffLines(col.name, colLines);
            peopleInCol.forEach(p => extracted.push(p));
          });
        }

        extracted.forEach(p => {
          const found = findDirectoryContactByName(p.name);
          if (found) {
            if (!p.phone && found.phone) p.phone = found.phone;
            if (!p.email && found.email) p.email = found.email;
          }
        });

        hideAiProgress();
        if (!extracted.length) {
          return showToast('Không tìm thấy lớp chữ phù hợp trong PDF. Vui lòng thử nút "AI Quét Sơ đồ".', true);
        }

        tempScannedList = extracted;
        renderScanPreviewTable();
        openModal('scan-preview-modal');
      } catch (err) {
        hideAiProgress();
        showToast('Lỗi quét PDF: ' + err.message, true);
      }
    }

    function parsePersonBlockLines(lines) {
      let title = '', name = '', phone = '', email = '';
      lines.forEach(line => {
        const clean = line.replace(/\s+/g, ' ').trim();
        const emailMatch = clean.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        const phoneMatch = clean.match(/(?:0|\+84)[0-9.\s-]{8,13}/);
        if (emailMatch) email = emailMatch[0];
        if (phoneMatch) phone = phoneMatch[0].replace(/^phone\s*:\s*/i, '').trim();

        if (!emailMatch && !phoneMatch && !/^(email|phone)\s*:?$/i.test(clean)) {
          if (!title && /(manager|director|engineer|supervisor|coordinator|surveyor|storekeeper)/i.test(clean)) {
            title = clean;
          } else if (!name && /^[A-ZÀ-Ỹa-zà-ỹ\s.]{4,}$/.test(clean) && !/(team|works|dept)/i.test(clean)) {
            name = clean;
          } else if (!title) {
            title = clean;
          }
        }
      });
      return { title, name, phone, email };
    }

    function parseColumnStaffLines(deptName, lines) {
      const results = [];
      let currentSubTitle = deptName;
      let currentPerson = null;

      const pushCurrent = () => {
        if (currentPerson && (currentPerson.name || currentPerson.title)) {
          results.push({
            isStandalone: false,
            isKey: false,
            department: deptName,
            title: currentPerson.title || currentSubTitle,
            name: currentPerson.name || 'Chưa bổ nhiệm',
            phone: currentPerson.phone || '',
            email: currentPerson.email || '',
            reportsTo: /hsse/i.test(deptName) ? 'HSSE Manager' : 'Site Manager'
          });
        }
        currentPerson = null;
      };

      lines.forEach(raw => {
        const line = raw.replace(/\s+/g, ' ').trim();
        if (!line || /^(email|phone)\s*:?$/i.test(line)) return;

        if (/^(•?\s*)?(qa\.?qc\s*engineer|qs\s*engineer|supervisor\s*[–-].*|mepf\s*coordinator|mepf\s*engineers.*|shop\s*drw\.?\s*engineer|temporary\s*mep.*|storekeeper|hsse\s*supervisor\s*team|site\s*supervisor\s*team|surveyor\s*team):?$/i.test(line)) {
          pushCurrent();
          currentSubTitle = line.replace(/^[•\s]+|:$/g, '').trim();
          return;
        }

        const numMatch = line.match(/^\d+\.\s*(.+)$/);
        if (numMatch) {
          pushCurrent();
          let rest = numMatch[1].trim();
          let phone = '';
          const inlinePhone = rest.match(/\((0[0-9.\s-]{8,13})\)/);
          if (inlinePhone) {
            phone = inlinePhone[1];
            rest = rest.replace(inlinePhone[0], '').trim();
          }
          currentPerson = { title: currentSubTitle, name: rest, phone, email: '' };
          return;
        }

        const emailMatch = line.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        if (emailMatch) {
          if (!currentPerson) currentPerson = { title: currentSubTitle, name: '', phone: '', email: '' };
          currentPerson.email = emailMatch[0];
          return;
        }

        const phoneMatch = line.match(/(?:0|\+84)[0-9.\s-]{8,13}/);
        if (phoneMatch) {
          if (!currentPerson) currentPerson = { title: currentSubTitle, name: '', phone: '', email: '' };
          currentPerson.phone = phoneMatch[0].trim();
        }
      });

      pushCurrent();
      return results;
    }

    // =========================================================================
    // AI VISION SCANNER (STRICTLY BELOW ON-SITE)
    // =========================================================================
    function getEffectiveApiKey() {
      return localStorage.getItem('user_gemini_api_key') || '';
    }

    function updateApiKeyBadge() {
      const dot = document.getElementById('api-key-status-dot');
      if (!dot) return;
      const hasKey = !!getEffectiveApiKey();
      dot.className = `w-2 h-2 rounded-full ${hasKey ? 'bg-blue-500' : 'bg-emerald-500'}`;
    }

    function openApiKeyModal() {
      if (!requireAdminAccess()) return;
      document.getElementById('user-api-key-input').value = getEffectiveApiKey();
      openModal('api-key-modal');
    }

    function saveUserApiKey() {
      const val = document.getElementById('user-api-key-input').value.trim();
      if (val) localStorage.setItem('user_gemini_api_key', val);
      else localStorage.removeItem('user_gemini_api_key');
      updateApiKeyBadge();
      closeModal('api-key-modal');
      showToast('Đã lưu cấu hình API Key.');
    }

    function clearUserApiKey() {
      localStorage.removeItem('user_gemini_api_key');
      document.getElementById('user-api-key-input').value = '';
      updateApiKeyBadge();
      closeModal('api-key-modal');
      showToast('Đã xóa API Key cá nhân.');
    }

    function showAiProgress(title, desc) {
      document.getElementById('ai-progress-title').textContent = title;
      document.getElementById('ai-progress-desc').textContent = desc;
      document.getElementById('ai-progress-overlay').classList.remove('hidden');
    }

    function hideAiProgress() {
      document.getElementById('ai-progress-overlay').classList.add('hidden');
    }

    async function prepareImageForAiVision() {
      if (!appState.orgFile) throw new Error('Chưa có file sơ đồ tổ chức.');
      const offCanvas = document.createElement('canvas');
      const ctx = offCanvas.getContext('2d');
      const maxDim = 2048;

      if (appState.orgFile.type === 'pdf') {
        const srcCanvas = document.getElementById('viewer-pdf-canvas');
        const scale = Math.min(1, maxDim / Math.max(srcCanvas.width, srcCanvas.height));
        offCanvas.width = Math.round(srcCanvas.width * scale);
        offCanvas.height = Math.round(srcCanvas.height * scale);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, offCanvas.width, offCanvas.height);
        ctx.drawImage(srcCanvas, 0, 0, offCanvas.width, offCanvas.height);
      } else {
        const img = document.getElementById('viewer-image');
        const nw = img.naturalWidth || 1200;
        const nh = img.naturalHeight || 850;
        const scale = Math.min(1, maxDim / Math.max(nw, nh));
        offCanvas.width = Math.round(nw * scale);
        offCanvas.height = Math.round(nh * scale);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, offCanvas.width, offCanvas.height);
        ctx.drawImage(img, 0, 0, offCanvas.width, offCanvas.height);
      }
      const dataUrl = offCanvas.toDataURL('image/jpeg', 0.92);
      return { mimeType: 'image/jpeg', data: dataUrl.split(',')[1] };
    }

    function safeParseJSON(rawText) {
      const cleaned = String(rawText || '').replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
      try {
        return JSON.parse(cleaned);
      } catch (e) {
        const arrMatch = cleaned.match(/\[[\s\S]*\]/);
        if (arrMatch) return JSON.parse(arrMatch[0]);
        const objMatch = cleaned.match(/\{[\s\S]*\}/);
        if (objMatch) return JSON.parse(objMatch[0]);
        throw new Error('Không phân tích được định dạng JSON từ AI.');
      }
    }

    async function callGeminiAPI(prompt, imageObj = null) {
      const apiKey = getEffectiveApiKey();
      if (!apiKey) {
        throw new Error('Chưa cấu hình Gemini API Key. Vui lòng bấm nút "API Key" để nhập khóa trước khi sử dụng AI.');
      }
      const models = ['gemini-3-flash-preview', 'gemini-2.5-flash'];

      const parts = [{ text: prompt }];
      if (imageObj) {
        parts.push({ inlineData: { mimeType: imageObj.mimeType, data: imageObj.data } });
      }

      let lastErr = null;
      for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const res = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ contents: [{ parts }] })
            });
            if (!res.ok) {
              const errTxt = await res.text();
              throw new Error(`HTTP ${res.status}: ${errTxt.slice(0, 140)}`);
            }
            const json = await res.json();
            const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!text) throw new Error('AI trả về nội dung trống.');
            return text;
          } catch (err) {
            lastErr = err;
            await new Promise(r => setTimeout(r, 900 * (attempt + 1)));
          }
        }
      }
      throw lastErr || new Error('Không thể kết nối AI.');
    }


    // =========================================================================
    // TRỢ LÝ CHATBOT AI SƠ ĐỒ TỔ CHỨC ON-SITE (CHỈ ADMIN — PHƯƠNG ÁN A)
    // =========================================================================
    let orgAiChatHistory = [];
    let orgAiChatBusy = false;
    let cachedOrgPdfTextKey = '';
    let cachedOrgPdfText = '';

    function updateOrgAiChatStatus() {
      const el = document.getElementById('orgAiChatStatus');
      if (!el) return;
      const hasFile = !!(appState && appState.orgFile);
      const hasKey = typeof getEffectiveApiKey === 'function' && !!getEffectiveApiKey();
      const count = (appState && Array.isArray(appState.personnel)) ? appState.personnel.length : 0;
      const fileTxt = hasFile ? `PDF/Ảnh gốc sẵn sàng` : `Chưa tải PDF gốc`;
      const modeTxt = hasKey ? 'Gemini Vision AI' : 'Tra cứu cục bộ (chưa có API Key)';
      el.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${hasKey ? 'bg-emerald-400' : 'bg-amber-300'} shrink-0"></span><span>${fileTxt} • ${count} vị trí • ${modeTxt}</span>`;
    }

    function toggleOrgAiChatbot(open) {
      if (!requireAdminAccess()) return;
      const drawer = document.getElementById('orgAiChatbotDrawer');
      const hdrBtn = document.getElementById('orgAiHeaderBtn');
      if (!drawer) return;
      const willOpen = typeof open === 'boolean' ? open : drawer.classList.contains('hidden');
      drawer.classList.toggle('hidden', !willOpen);
      if (hdrBtn) {
        hdrBtn.classList.toggle('ring-2', willOpen);
        hdrBtn.classList.toggle('ring-blue-500', willOpen);
      }
      if (willOpen) {
        updateOrgAiChatStatus();
        if (!orgAiChatHistory.length) renderOrgAiWelcome();
        if (window.lucide) window.lucide.createIcons();
        setTimeout(() => document.getElementById('orgAiChatInput')?.focus(), 50);
      }
    }

    function clearOrgAiChat() {
      if (!requireAdminAccess()) return;
      orgAiChatHistory = [];
      renderOrgAiWelcome();
      showToast('Đã làm mới hội thoại Trợ lý AI');
    }

    function renderOrgAiWelcome() {
      const box = document.getElementById('orgAiChatMessages');
      if (!box) return;
      const count = (appState && Array.isArray(appState.personnel)) ? appState.personnel.length : 0;
      const hasFile = !!(appState && appState.orgFile);
      box.innerHTML = `
        <div class="bg-white border border-blue-100 rounded-2xl p-3.5 shadow-sm space-y-2">
          <div class="flex items-center gap-2 text-blue-800 font-bold text-xs">
            <i data-lucide="sparkles" class="w-4 h-4 text-amber-500 shrink-0"></i>
            <span>Trợ lý AI Tổng hợp Nhân sự ON-SITE</span>
          </div>
          <p class="text-[11px] text-slate-600 leading-relaxed">
            Tôi có thể đọc trực tiếp <strong>file PDF/Ảnh Sơ đồ Tổ chức</strong> kết hợp với <strong>${count} vị trí đã bóc tách</strong> để tổng hợp nhân sự vùng <strong>ON-SITE</strong> (từ <em>Project Manager, HSSE Manager, Site Manager</em> và các bộ phận công trường bên dưới). Khi kết quả bóc tách chính xác, bấm <strong>Cập nhật DS Nhân sự &amp; JD</strong> ngay dưới bảng để đồng bộ toàn bộ Phân hệ 2.
          </p>
          <div class="text-[10px] text-slate-500 flex flex-wrap items-center gap-1.5 pt-1">
            <span class="px-2 py-0.5 rounded-full ${hasFile ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'} font-semibold">
              ${hasFile ? '✓ Đã nhận file Sơ đồ gốc' : '⚠ Chưa tải PDF Sơ đồ (đang dùng danh sách bóc tách)'}
            </span>
          </div>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
    }

    async function extractOrgPdfTextLayer() {
      if (!appState || !appState.orgFile || appState.orgFile.type !== 'pdf' || typeof pdfjsLib === 'undefined') return '';
      const key = (appState.orgFile.name || '') + '_' + (appState.orgFile.dataUrl || '').length;
      if (cachedOrgPdfTextKey === key && cachedOrgPdfText) return cachedOrgPdfText;
      try {
        const b64 = (appState.orgFile.dataUrl || '').split(',')[1] || '';
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
        let fullText = '';
        const maxPages = Math.min(pdf.numPages, 3);
        for (let p = 1; p <= maxPages; p++) {
          const page = await pdf.getPage(p);
          const tc = await page.getTextContent();
          const line = tc.items.map(it => it.str).filter(Boolean).join(' ');
          fullText += `[Trang ${p}] ${line}\n`;
        }
        cachedOrgPdfTextKey = key;
        cachedOrgPdfText = fullText.slice(0, 12000);
        return cachedOrgPdfText;
      } catch (err) {
        return '';
      }
    }

    function renderOrgAiMarkdown(mdText) {
      const lines = String(mdText || '').split('\n');
      let out = [];
      let i = 0;
      const fmtInline = (s) => escapeHtml(s)
        .replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold text-slate-900">$1</strong>')
        .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-slate-100 text-blue-700 font-mono text-[10px]">$1</code>');

      while (i < lines.length) {
        const line = lines[i].trim();
        // Markdown table
        if (line.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().match(/^\|[\s:\-|]+\|?$/)) {
          const parseRow = (r) => r.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
          const headers = parseRow(line);
          i += 2;
          const rows = [];
          while (i < lines.length && lines[i].trim().startsWith('|')) {
            rows.push(parseRow(lines[i].trim()));
            i++;
          }
          const ths = headers.map(h => `<th class="px-2 py-1.5 text-left font-bold bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap">${fmtInline(h)}</th>`).join('');
          const trs = rows.map(r => `<tr>${headers.map((_, idx) => `<td class="px-2 py-1 border border-slate-200 align-top">${fmtInline(r[idx] || '')}</td>`).join('')}</tr>`).join('');
          out.push(`<div class="overflow-x-auto custom-scrollbar my-2 rounded-lg border border-slate-200"><table class="w-full border-collapse text-[10.5px] leading-snug bg-white"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`);
          continue;
        }
        if (line.startsWith('### ')) {
          out.push(`<div class="font-bold text-slate-900 text-xs mt-2 mb-1">${fmtInline(line.slice(4))}</div>`);
        } else if (line.startsWith('## ')) {
          out.push(`<div class="font-extrabold text-blue-900 text-xs mt-2.5 mb-1">${fmtInline(line.slice(3))}</div>`);
        } else if (/^[-*•]\s+/.test(line)) {
          out.push(`<div class="flex items-start gap-1.5 pl-1 my-0.5"><span class="text-blue-600 font-bold">•</span><span>${fmtInline(line.replace(/^[-*•]\s+/, ''))}</span></div>`);
        } else if (/^\d+\.\s+/.test(line)) {
          const m = line.match(/^(\d+\.)\s+(.*)$/);
          out.push(`<div class="flex items-start gap-1.5 pl-1 my-0.5"><span class="font-bold text-blue-700 shrink-0">${m[1]}</span><span>${fmtInline(m[2])}</span></div>`);
        } else if (line === '') {
          out.push('<div class="h-1"></div>');
        } else {
          out.push(`<p class="leading-relaxed my-0.5">${fmtInline(line)}</p>`);
        }
        i++;
      }
      return out.join('');
    }

    function extractMarkdownTableCsv(mdText) {
      const lines = String(mdText || '').split('\n').map(l => l.trim());
      const tblLines = [];
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].startsWith('|') && i + 1 < lines.length && lines[i + 1].match(/^\|[\s:\-|]+\|?$/)) {
          tblLines.push(lines[i]);
          i += 2;
          while (i < lines.length && lines[i].startsWith('|')) {
            tblLines.push(lines[i]);
            i++;
          }
          break;
        }
      }
      if (!tblLines.length) return '';
      return tblLines.map(r => r.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => '"' + c.trim().replace(/"/g, '""') + '"').join(',')).join('\n');
    }

    function copyOrgAiMessage(idx) {
      const msg = orgAiChatHistory[idx];
      if (!msg) return;
      navigator.clipboard.writeText(msg.text || '').then(() => showToast('Đã sao chép nội dung AI!')).catch(() => showToast('Không thể sao chép tự động', true));
    }

    function exportOrgAiMessageCsv(idx) {
      const msg = orgAiChatHistory[idx];
      if (!msg) return;
      const csv = extractMarkdownTableCsv(msg.text);
      if (!csv) return;
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tong-hop-nhan-su-onsite-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Đã xuất bảng tổng hợp CSV!');
    }

    function extractPersonnelFromOrgAiMessage(mdText) {
      const lines = String(mdText || '').split('\n').map(l => l.trim());
      const cleanCell = (s) => String(s || '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/\*(.+?)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/<[^>]+>/g, '')
        .trim();
      const isPlaceholder = (s) => !s || /^[-—–_]+$/.test(s) || /^(n\/a|none|null|trống|không có|chưa có)$/i.test(s);

      for (let i = 0; i < lines.length; i++) {
        if (!(lines[i].startsWith('|') && i + 1 < lines.length && /^\|[\s:\-|]+\|?$/.test(lines[i + 1]))) continue;
        const parseRow = (r) => r.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => cleanCell(c));
        const headers = parseRow(lines[i]);
        const normHeaders = headers.map(h => h.toLowerCase());

        const findCol = (patterns) => normHeaders.findIndex(h => patterns.some(p => p.test(h)));
        const idxDept = findCol([/phòng ban|bộ phận|khối|dept|department|nhóm/]);
        const idxTitle = findCol([/chức danh|vị trí|chức vụ|vai trò|title|role|position/]);
        const idxName = findCol([/họ.*tên|tên nhân sự|nhân sự|cá nhân|name/]);
        const idxPhone = findCol([/sđt|điện thoại|phone|tel|di động/]);
        const idxEmail = findCol([/email|mail|thư điện tử/]);
        const idxReports = findCol([/báo cáo|cấp trên|reports|quản lý/]);
        const idxKey = findCol([/\bkey\b|chủ chốt|quan trọng/]);

        // Must have at least a title or name column (skip pure department count tables)
        if (idxTitle === -1 && idxName === -1) {
          i += 2;
          while (i < lines.length && lines[i].startsWith('|')) i++;
          continue;
        }
        // Skip "Thiếu thông tin" issue-only tables if they are partial diagnostics
        const isIssueTable = normHeaders.some(h => /thiếu thông tin|lỗi|sai lệch/.test(h));
        if (isIssueTable) {
          i += 2;
          while (i < lines.length && lines[i].startsWith('|')) i++;
          continue;
        }

        i += 2;
        const parsed = [];
        while (i < lines.length && lines[i].startsWith('|')) {
          const cols = parseRow(lines[i]);
          i++;
          const rawDept = idxDept >= 0 ? (cols[idxDept] || '') : '';
          const rawTitle = idxTitle >= 0 ? (cols[idxTitle] || '') : '';
          const rawName = idxName >= 0 ? (cols[idxName] || '') : '';
          const rawPhone = idxPhone >= 0 ? (cols[idxPhone] || '') : '';
          const rawEmail = idxEmail >= 0 ? (cols[idxEmail] || '') : '';
          const rawReports = idxReports >= 0 ? (cols[idxReports] || '') : '';
          const rawKey = idxKey >= 0 ? (cols[idxKey] || '') : '';

          const joined = `${rawDept} ${rawTitle} ${rawName}`.toLowerCase();
          if (/tổng cộng|tổng số|\btotal\b/.test(joined)) continue;
          if (isPlaceholder(rawTitle) && isPlaceholder(rawName)) continue;

          const title = isPlaceholder(rawTitle) ? 'Kỹ sư công trường' : rawTitle;
          const name = isPlaceholder(rawName) ? 'Chưa bổ nhiệm' : rawName;
          const found = typeof findDirectoryContactByName === 'function' ? findDirectoryContactByName(name) : null;
          const phone = !isPlaceholder(rawPhone) ? rawPhone : (found?.phone || '');
          const email = !isPlaceholder(rawEmail) ? rawEmail : (found?.email || '');

          const titleLow = title.toLowerCase();
          const isStandalone = /project manager|site manager|hsse manager|hse manager|giám đốc dự án|chỉ huy trưởng|trưởng ban an toàn/.test(titleLow);
          const isKey = isStandalone || /key|★|có|yes|✓|x/i.test(rawKey) || /manager|trưởng|chỉ huy|coordinator|điều phối/.test(titleLow);
          const defaultReports = /project manager|giám đốc dự án/.test(titleLow)
            ? 'Board of Director'
            : (/site manager|hsse manager|hse manager|chỉ huy trưởng/.test(titleLow) ? 'Project Manager' : 'Site Manager');

          parsed.push({
            isStandalone,
            isKey,
            department: typeof normalizeStandardDepartmentName === 'function'
              ? normalizeStandardDepartmentName(isPlaceholder(rawDept) ? 'Ban Chỉ huy Công trường' : rawDept)
              : (isPlaceholder(rawDept) ? 'Ban Chỉ huy Công trường' : rawDept),
            title,
            name,
            phone,
            email,
            reportsTo: !isPlaceholder(rawReports) ? rawReports : defaultReports
          });
        }
        if (parsed.length) return parsed;
      }
      return [];
    }

    function previewOrgAiPersonnelUpdate(idx) {
      if (!requireAdminAccess()) return;
      const msg = orgAiChatHistory[idx];
      if (!msg) return;
      const parsed = extractPersonnelFromOrgAiMessage(msg.text);
      if (!parsed.length) return showToast('Không tìm thấy bảng danh sách nhân sự hợp lệ trong tin nhắn này!', true);
      tempScannedList = parsed;
      renderScanPreviewTable();
      openModal('scan-preview-modal');
    }

    async function applyOrgAiPersonnelUpdate(idx) {
      if (!requireAdminAccess()) return;
      const msg = orgAiChatHistory[idx];
      if (!msg) return;
      const parsed = extractPersonnelFromOrgAiMessage(msg.text);
      if (!parsed.length) return showToast('Không tìm thấy bảng danh sách nhân sự hợp lệ để cập nhật!', true);

      const ok = await axConfirm(
        `Cập nhật ${parsed.length} nhân sự ON-SITE từ kết quả AI vào Danh sách nhân sự, tự động khớp JD mẫu và đồng bộ toàn bộ Phân hệ 2 (Bảng Phân tích & TH, Danh sách Nhân sự, Trách nhiệm & Quyền hạn, Quy trình phối hợp, Ma trận RACI / OBS)?`,
        'Cập nhật Danh sách Nhân sự & JD'
      );
      if (!ok) return;

      applyUnifiedPersonnelSync(parsed, { syncDepts: true });
      msg.appliedCount = appState.personnel.length;
      renderOrgAiChatMessages();
      showToast(`Đã cập nhật ${appState.personnel.length} nhân sự ON-SITE, tự động khớp JD và đồng bộ toàn bộ Phân hệ 2!`);
    }

    function renderOrgAiChatMessages() {
      const box = document.getElementById('orgAiChatMessages');
      if (!box) return;
      if (!orgAiChatHistory.length) {
        renderOrgAiWelcome();
        return;
      }
      box.innerHTML = orgAiChatHistory.map((m, idx) => {
        if (m.role === 'user') {
          return `<div class="flex justify-end">
            <div class="max-w-[88%] rounded-2xl rounded-br-md px-3.5 py-2.5 bg-blue-600 text-white shadow-sm leading-relaxed whitespace-pre-wrap">${escapeHtml(m.text)}</div>
          </div>`;
        }
        const hasTable = !!extractMarkdownTableCsv(m.text);
        const parsedPersonnel = extractPersonnelFromOrgAiMessage(m.text);
        const canApply = parsedPersonnel.length > 0;
        const applyBar = canApply ? `
            <div class="pt-2 mt-1 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5">
              <button type="button" onclick="applyOrgAiPersonnelUpdate(${idx})"
                class="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-white ${m.appliedCount ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'} shadow-sm transition inline-flex items-center justify-center gap-1.5">
                <i data-lucide="${m.appliedCount ? 'check-circle-2' : 'refresh-cw'}" class="w-3.5 h-3.5 shrink-0"></i>
                <span>${m.appliedCount ? `Đã cập nhật ${m.appliedCount} vị trí &amp; JD` : `Cập nhật DS Nhân sự &amp; JD (${parsedPersonnel.length})`}</span>
              </button>
              <button type="button" onclick="previewOrgAiPersonnelUpdate(${idx})"
                class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition inline-flex items-center gap-1"
                title="Mở bảng xem trước để chỉnh sửa nhanh trước khi đồng bộ">
                <i data-lucide="sliders-horizontal" class="w-3 h-3"></i>
                <span>Sửa trước</span>
              </button>
            </div>` : '';
        return `<div class="flex justify-start">
          <div class="max-w-[96%] bg-white border border-slate-200/90 rounded-2xl rounded-bl-md p-3 shadow-sm space-y-2 text-slate-700">
            <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
              <span class="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700">
                <i data-lucide="sparkles" class="w-3 h-3 text-amber-500"></i>
                <span>${escapeHtml(m.sourceLabel || 'Gemini AI')}</span>
              </span>
              <div class="flex items-center gap-1">
                <button type="button" onclick="copyOrgAiMessage(${idx})" class="px-1.5 py-0.5 rounded text-[10px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-blue-700 transition inline-flex items-center gap-1">
                  <i data-lucide="copy" class="w-3 h-3"></i><span>Copy</span>
                </button>
                ${hasTable ? `<button type="button" onclick="exportOrgAiMessageCsv(${idx})" class="px-1.5 py-0.5 rounded text-[10px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition inline-flex items-center gap-1">
                  <i data-lucide="file-spreadsheet" class="w-3 h-3"></i><span>CSV</span>
                </button>` : ''}
              </div>
            </div>
            <div>${renderOrgAiMarkdown(m.text)}</div>
            ${applyBar}
          </div>
        </div>`;
      }).join('');

      if (orgAiChatBusy) {
        box.innerHTML += `<div class="flex justify-start">
          <div class="bg-white border border-blue-100 rounded-2xl px-3.5 py-2.5 shadow-sm flex items-center gap-2 text-blue-700 font-medium">
            <i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i>
            <span>AI đang phân tích sơ đồ ON-SITE...</span>
          </div>
        </div>`;
      }
      if (window.lucide) window.lucide.createIcons();
      box.scrollTop = box.scrollHeight;
    }

    function runLocalOrgAiFallback(question) {
      const list = (appState && Array.isArray(appState.personnel)) ? appState.personnel : [];
      const q = String(question || '').toLowerCase();
      if (!list.length) {
        return 'Hiện chưa có dữ liệu nhân sự ON-SITE nào được bóc tách. Vui lòng nhập **Gemini API Key** (nút `API Key` trên thanh header) hoặc tải file PDF sơ đồ lên để AI quét trực tiếp.';
      }

      if (q.includes('thiếu') || q.includes('sđt') || q.includes('email') || q.includes('trống') || q.includes('kiểm tra')) {
        const missingPhone = list.filter(p => !p.phone || !p.phone.trim());
        const missingEmail = list.filter(p => !p.email || !p.email.trim());
        const unnamed = list.filter(p => !p.name || p.name.toLowerCase().includes('chưa'));
        let res = `### Kiểm tra dữ liệu nhân sự ON-SITE (${list.length} vị trí)\n`;
        res += `- **Thiếu SĐT**: ${missingPhone.length} vị trí\n`;
        res += `- **Thiếu Email**: ${missingEmail.length} vị trí\n`;
        res += `- **Chưa bổ nhiệm tên**: ${unnamed.length} vị trí\n\n`;
        const issues = list.filter(p => !p.phone || !p.email || !p.name || p.name.toLowerCase().includes('chưa'));
        if (issues.length) {
          res += `| STT | Phòng ban | Chức danh | Họ tên | Thiếu thông tin |\n|---|---|---|---|---|\n`;
          issues.forEach((p, idx) => {
            const miss = [!p.phone ? 'SĐT' : '', !p.email ? 'Email' : '', (!p.name || p.name.toLowerCase().includes('chưa')) ? 'Họ tên' : ''].filter(Boolean).join(', ');
            res += `| ${idx + 1} | ${p.department || ''} | ${p.title || ''} | ${p.name || '—'} | ${miss} |\n`;
          });
        } else {
          res += 'Tất cả nhân sự ON-SITE đã có đầy đủ Họ tên, SĐT và Email.';
        }
        return res;
      }

      if (q.includes('đếm') || q.includes('thống kê') || q.includes('phòng ban')) {
        const byDept = {};
        list.forEach(p => {
          const d = p.department || 'Khác';
          if (!byDept[d]) byDept[d] = { total: 0, key: 0, names: [] };
          byDept[d].total++;
          if (p.isKey) byDept[d].key++;
          byDept[d].names.push(`${p.title}: ${p.name}`);
        });
        const keyTotal = list.filter(p => p.isKey).length;
        let res = `### Thống kê nhân sự ON-SITE theo phòng ban\nTổng cộng: **${list.length} nhân sự** (trong đó **${keyTotal} nhân sự KEY**).\n\n`;
        res += `| STT | Phòng ban | SL | KEY | Chi tiết vị trí |\n|---|---|---|---|---|\n`;
        Object.entries(byDept).forEach(([dept, info], idx) => {
          res += `| ${idx + 1} | ${dept} | ${info.total} | ${info.key} | ${info.names.join('; ')} |\n`;
        });
        return res;
      }

      // Keyword search or full table summary
      const matched = list.filter(p => {
        const hay = `${p.department} ${p.title} ${p.name} ${p.phone} ${p.email} ${p.reportsTo}`.toLowerCase();
        const tokens = q.split(/\s+/).filter(t => t.length >= 2 && !['tổng', 'hợp', 'toàn', 'bộ', 'nhân', 'sự', 'vùng', 'on-site', 'từ', 'file', 'sơ', 'đồ', 'tổ', 'chức', 'bảng', 'thành', 'đầy', 'đủ', 'và', 'đếm', 'số', 'lượng'].includes(t));
        return tokens.length ? tokens.some(t => hay.includes(t)) : true;
      });
      const target = matched.length ? matched : list;
      let res = `### Tổng hợp nhân sự ON-SITE (${target.length} vị trí)\n\n`;
      res += `| STT | Phòng ban | Chức danh | Họ tên | SĐT | Email | KEY |\n|---|---|---|---|---|---|---|\n`;
      target.forEach((p, idx) => {
        res += `| ${idx + 1} | ${p.department || ''} | ${p.title || ''} | ${p.name || '—'} | ${p.phone || '—'} | ${p.email || '—'} | ${p.isKey ? '★ KEY' : ''} |\n`;
      });
      return res;
    }

    function sendOrgAiQuickPrompt(text) {
      if (!requireAdminAccess()) return;
      const inp = document.getElementById('orgAiChatInput');
      if (inp) inp.value = text;
      sendOrgAiChatMessage();
    }

    async function sendOrgAiChatMessage() {
      if (!requireAdminAccess()) return;
      if (orgAiChatBusy) return;
      const inp = document.getElementById('orgAiChatInput');
      const question = (inp?.value || '').trim();
      if (!question) return;

      inp.value = '';
      orgAiChatHistory.push({ role: 'user', text: question });
      orgAiChatBusy = true;
      const sendBtn = document.getElementById('orgAiSendBtn');
      if (sendBtn) sendBtn.disabled = true;
      renderOrgAiChatMessages();

      const hasKey = typeof getEffectiveApiKey === 'function' && !!getEffectiveApiKey();
      const attachPdf = !!document.getElementById('orgAiAttachPdfChk')?.checked;

      try {
        if (!hasKey) {
          const localReply = runLocalOrgAiFallback(question) + '\n\n> *(Đang chạy chế độ tra cứu cục bộ trên dữ liệu đã bóc tách. Nhập **Gemini API Key** ở nút API Key trên thanh header để AI đọc trực tiếp ảnh/PDF sơ đồ tổ chức.)*';
          orgAiChatHistory.push({ role: 'assistant', text: localReply, sourceLabel: 'Tra cứu cục bộ ON-SITE' });
        } else {
          let imgData = null;
          let pdfTextLayer = '';
          if (attachPdf && appState && appState.orgFile) {
            try { imgData = await prepareImageForAiVision(); } catch (e) {}
            try { pdfTextLayer = await extractOrgPdfTextLayer(); } catch (e) {}
          }

          const personnelList = (appState && Array.isArray(appState.personnel)) ? appState.personnel : [];
          const personnelSummary = personnelList.map((p, i) =>
            `${i + 1}. [${p.department}] ${p.title} — ${p.name} | SĐT: ${p.phone || 'trống'} | Email: ${p.email || 'trống'} | Báo cáo: ${p.reportsTo || '—'} | ${p.isKey ? 'KEY' : ''}${p.isStandalone ? ' (Đơn lẻ)' : ''}`
          ).join('\n');

          const recentHistory = orgAiChatHistory.slice(-7, -1).map(m => `${m.role === 'user' ? 'Admin' : 'AI'}: ${m.text}`).join('\n');

          const systemPrompt = `Bạn là Trợ lý AI chuyên ngành Kỹ thuật & Quản lý Thi công, phụ trách tổng hợp và kiểm tra nhân sự từ Sơ đồ Tổ chức công trường (PDF/Ảnh) trong Phân hệ 2.

QUY TẮC PHẠM VI BẮT BUỘC (CHỈ VÙNG ON-SITE):
1. CHỈ tổng hợp và phân tích nhân sự thuộc vùng ON-SITE (bắt đầu từ ô PROJECT MANAGER nằm ngay đường phân cách OFF-SITE / ON-SITE, các ô quản lý đơn lẻ như HSSE MANAGER, SITE MANAGER, và toàn bộ các cột phòng ban công trường bên dưới như: HSSE, QA/QC/QS, C.S.A WORKS, MEPF, SURVEYOR, TECHNICAL MOS/Shopdrawing, TEMPORARY MEP / STOREKEEPER, bao gồm cả các ô ghi số lượng như "MEPF Engineers (1 Person)" hoặc "Security Team" nếu có trên sơ đồ).
2. TUYỆT ĐỐI KHÔNG đưa các phòng ban trụ sở vùng OFF-SITE (BOARD OF DIRECTOR, HSE DEPT., QA/QC DEPT., CONTRACTS DEPT., ESTIMATION DEPT., QS-PLANNING DEPT., ACCOUNTANT DEPT., H.R DEPT., TECHNICAL DEPT., MEP DEPT., DESIGN DEPT., LEGAL DEPT., EQUIPMENT DEPT.) và bỏ qua hàng tổ đội công nhân (LABOUR TEAM) ở đáy sơ đồ.
3. Khi trích xuất hoặc đối chiếu, kết hợp cả ảnh sơ đồ gốc (nếu đính kèm), lớp chữ gốc PDF và danh sách đã bóc tách để đảm bảo đúng chính xác họ tên, chức danh, SĐT, email.
4. Trình bày gọn gàng, súc tích bằng tiếng Việt (hoặc theo ngôn ngữ câu hỏi). Khi bóc tách hoặc tổng hợp danh sách nhân sự, BẮT BUỘC dùng bảng Markdown chuẩn với đúng các cột: | STT | Phòng ban | Chức danh | Họ tên | SĐT | Email | KEY | (mỗi nhân sự 1 dòng riêng, không gộp nhiều người vào cùng 1 ô, không thêm dòng Tổng cộng vào trong bảng) để Admin bấm nút cập nhật trực tiếp vào Danh sách nhân sự & JD.

THÔNG TIN DỰ ÁN:
- Dự án: ${appState?.project?.name || state?.project?.name || 'Dự án xây dựng'}
- Gói thầu: ${appState?.project?.code || state?.project?.packageName || ''}

DANH SÁCH NHÂN SỰ ON-SITE HIỆN ĐÃ BÓC TÁCH (${personnelList.length} vị trí):
${personnelSummary || '(Chưa có dữ liệu bóc tách)'}

${pdfTextLayer ? `LỚP VĂN BẢN GỐC TRÍCH TỪ PDF SƠ ĐỒ:\n${pdfTextLayer}\n` : ''}
${recentHistory ? `LỊCH SỬ HỘI THOẠI GẦN ĐÂY:\n${recentHistory}\n` : ''}
CÂU HỎI CỦA ADMIN:
${question}`;

          const reply = await callGeminiAPI(systemPrompt, imgData);
          orgAiChatHistory.push({
            role: 'assistant',
            text: reply,
            sourceLabel: imgData ? 'Gemini Vision AI (PDF gốc + Dữ liệu)' : 'Gemini AI (Dữ liệu ON-SITE)'
          });
        }
      } catch (err) {
        const fallback = runLocalOrgAiFallback(question);
        orgAiChatHistory.push({
          role: 'assistant',
          text: `*(Không thể kết nối Gemini API: ${err?.message || 'Lỗi mạng'} — tự động chuyển sang tổng hợp cục bộ)*\n\n${fallback}`,
          sourceLabel: 'Dự phòng cục bộ ON-SITE'
        });
      } finally {
        orgAiChatBusy = false;
        if (sendBtn) sendBtn.disabled = false;
        updateOrgAiChatStatus();
        renderOrgAiChatMessages();
      }
    }

    async function smartScanOrgChart() {
      if (!requireAdminAccess()) return;
      if (!appState.orgFile) return showToast('Vui lòng upload ảnh hoặc PDF sơ đồ tổ chức trước!', true);
      const hasKey = typeof getEffectiveApiKey === 'function' && !!getEffectiveApiKey();
      if (hasKey) {
        await aiScanOriginalOrgChart();
      } else if (appState.orgFile.type === 'pdf') {
        showToast('Chưa có Gemini API Key — đang tự động quét lớp chữ PDF (Offline)...');
        await scanPdfTextOffline();
      } else {
        showToast('File ảnh cần Gemini API Key để AI đọc sơ đồ (bấm nút API Key trên thanh header) hoặc dùng "Nhập Excel/Text".', true);
      }
    }

    async function aiScanOriginalOrgChart() {
      if (!requireAdminAccess()) return;
      if (!appState.orgFile) return showToast('Vui lòng upload ảnh hoặc PDF sơ đồ tổ chức trước!', true);
      try {
        showAiProgress('AI đang quét 2 lớp Sơ đồ ON-SITE...', 'Kết hợp ảnh độ nét cao + lớp chữ gốc PDF để đọc chuẩn SĐT & Email');
        const imgData = await prepareImageForAiVision();
        let pdfTextLayer = '';
        if (appState.orgFile.type === 'pdf' && typeof extractOrgPdfTextLayer === 'function') {
          try { pdfTextLayer = await extractOrgPdfTextLayer(); } catch (e) {}
        }
        const prompt = `Phân tích sơ đồ tổ chức công trường trong ảnh${pdfTextLayer ? ' kết hợp với lớp văn bản gốc trích từ file PDF bên dưới' : ''}.
QUY TẮC BẮT BUỘC:
1. CHỈ nhận diện các nhân sự nằm BÊN DƯỚI đường phân cách "ON - SITE" (bắt đầu từ PROJECT MANAGER, các ô quản lý đơn lẻ như HSSE MANAGER, SITE MANAGER và các cột phòng ban công trường bên dưới như HSSE, QA/QC/QS, C.S.A WORKS, MEPF, SURVEYOR, TECHNICAL MOS/Shopdrawing, TEMPORARY MEP / STOREKEEPER).
2. TUYỆT ĐỐI KHÔNG lấy phòng ban trụ sở vùng "OFF - SITE" (BOARD OF DIRECTOR, HSE DEPT., QA/QC DEPT., CONTRACTS DEPT., ESTIMATION DEPT., QS-PLANNING DEPT., ACCOUNTANT DEPT., H.R DEPT., TECHNICAL DEPT., MEP DEPT., DESIGN DEPT., LEGAL DEPT., EQUIPMENT DEPT.) và bỏ qua hàng tổ đội công nhân LABOUR TEAM phía dưới cùng.
3. Đối chiếu kỹ lớp văn bản gốc PDF (nếu có) để ghi chính xác tuyệt đối Họ tên, SĐT và Email từng người. Mỗi nhân sự 1 phần tử riêng.
${pdfTextLayer ? `\nLỚP VĂN BẢN GỐC TỪ PDF:\n${pdfTextLayer}\n` : ''}
Trả về JSON array thuần túy, mỗi phần tử gồm:
{"department":"Tên bộ phận","title":"Chức danh","name":"Họ và tên","phone":"SĐT nếu có","email":"Email nếu có","reportsTo":"Cấp trên","isKey":true/false,"isStandalone":true nếu là ô quản lý đơn lẻ nằm ngay dưới ON-SITE như Project Manager/Site Manager/HSSE Manager, false nếu thuộc cột phòng ban bên dưới}`;

        const raw = await callGeminiAPI(prompt, imgData);
        const list = safeParseJSON(raw);
        if (!Array.isArray(list) || !list.length) throw new Error('Không trích xuất được nhân sự nào.');

        tempScannedList = list.map(item => {
          const found = findDirectoryContactByName(item.name);
          return {
            isStandalone: !!item.isStandalone,
            isKey: !!item.isKey || !!item.isStandalone,
            department: normalizeStandardDepartmentName(item.department || 'Ban Chỉ huy Công trường'),
            title: (item.title || '').trim(),
            name: (item.name || 'Chưa bổ nhiệm').trim(),
            phone: (item.phone || found?.phone || '').trim(),
            email: (item.email || found?.email || '').trim(),
            reportsTo: (item.reportsTo || 'Site Manager').trim()
          };
        });

        hideAiProgress();
        renderScanPreviewTable();
        openModal('scan-preview-modal');
      } catch (err) {
        hideAiProgress();
        if (appState.orgFile && appState.orgFile.type === 'pdf') {
          showToast('AI quét gặp lỗi (' + err.message + ') — tự động chuyển sang quét PDF Offline...', true);
          await scanPdfTextOffline();
        } else {
          showToast('Lỗi AI quét sơ đồ: ' + err.message + ' (Bạn có thể dùng "Nhập Excel/Text")', true);
        }
      }
    }

    function addScanPreviewRow() {
      tempScannedList.push({
        isStandalone: false,
        isKey: false,
        department: appState.departments[0]?.name || 'Ban Chỉ huy Công trường',
        title: 'Kỹ sư công trường',
        name: 'Chưa bổ nhiệm',
        phone: '',
        email: '',
        reportsTo: 'Site Manager'
      });
      renderScanPreviewTable();
    }

    function updateScanPreviewSummary() {
      const el = document.getElementById('scan-preview-summary');
      if (!el) return;
      const total = tempScannedList.length;
      const missPhone = tempScannedList.filter(p => !(p.phone || '').trim()).length;
      const missEmail = tempScannedList.filter(p => !(p.email || '').trim()).length;
      const unnamed = tempScannedList.filter(p => !(p.name || '').trim() || /chưa bổ nhiệm/i.test(p.name)).length;
      el.innerHTML = `
        <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold">Tổng: ${total} vị trí ON-SITE</span>
        ${missPhone ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">Thiếu SĐT: ${missPhone}</span>` : ''}
        ${missEmail ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">Thiếu Email: ${missEmail}</span>` : ''}
        ${unnamed ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-semibold">Chưa có tên: ${unnamed}</span>` : ''}
        ${(!missPhone && !missEmail && !unnamed && total) ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">✓ Đầy đủ thông tin</span>` : ''}
      `;
    }

    function renderScanPreviewTable() {
      const tbody = document.getElementById('scan-preview-tbody');
      if (!tbody) return;
      updateScanPreviewSummary();
      const warnCls = (val, isName = false) => {
        const empty = !(val || '').trim() || (isName && /chưa bổ nhiệm/i.test(val));
        return empty ? 'border-amber-300 bg-amber-50/70' : 'border-slate-200';
      };
      tbody.innerHTML = tempScannedList.map((p, idx) => `
        <tr class="hover:bg-slate-50">
          <td class="py-1.5 px-2 text-slate-400 font-semibold">${idx + 1}</td>
          <td class="py-1.5 px-2 text-center">
            <input type="checkbox" ${p.isStandalone ? 'checked' : ''} onchange="tempScannedList[${idx}].isStandalone = this.checked" class="rounded text-amber-600" />
          </td>
          <td class="py-1.5 px-2"><input type="text" value="${escapeHtml(p.department)}" onchange="tempScannedList[${idx}].department = this.value" class="w-full px-2 py-1 rounded border border-slate-200" /></td>
          <td class="py-1.5 px-2"><input type="text" value="${escapeHtml(p.title)}" onchange="tempScannedList[${idx}].title = this.value; updateScanPreviewSummary();" class="w-full px-2 py-1 rounded border ${warnCls(p.title)} font-semibold" /></td>
          <td class="py-1.5 px-2"><input type="text" value="${escapeHtml(p.name)}" onchange="tempScannedList[${idx}].name = this.value; updateScanPreviewSummary();" class="w-full px-2 py-1 rounded border ${warnCls(p.name, true)}" /></td>
          <td class="py-1.5 px-2"><input type="text" value="${escapeHtml(p.phone)}" onchange="tempScannedList[${idx}].phone = this.value; updateScanPreviewSummary();" placeholder="Thiếu SĐT" class="w-full px-2 py-1 rounded border ${warnCls(p.phone)}" /></td>
          <td class="py-1.5 px-2"><input type="text" value="${escapeHtml(p.email)}" onchange="tempScannedList[${idx}].email = this.value; updateScanPreviewSummary();" placeholder="Thiếu Email" class="w-full px-2 py-1 rounded border ${warnCls(p.email)}" /></td>
          <td class="py-1.5 px-2 text-center"><button onclick="tempScannedList.splice(${idx},1); renderScanPreviewTable();" class="text-rose-500 hover:text-rose-700 font-bold text-sm">×</button></td>
        </tr>
      `).join('');
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function applyUnifiedPersonnelSync(rawList, options = {}) {
      const prevList = Array.isArray(appState.personnel) ? appState.personnel : [];
      appState.personnel = (rawList || []).map((item, i) => {
        const normDept = typeof normalizeStandardDepartmentName === 'function'
          ? normalizeStandardDepartmentName(item.department || 'Ban Chỉ huy Công trường')
          : (item.department || 'Ban Chỉ huy Công trường');
        const matchPrev = prevList.find(p =>
          (p.name && item.name && p.name.trim().toLowerCase() === item.name.trim().toLowerCase() && !/chưa bổ nhiệm/i.test(item.name)) ||
          (p.title && item.title && p.title.trim().toLowerCase() === item.title.trim().toLowerCase() && p.department === normDept)
        );
        return {
          id: 'p-' + Date.now() + '-' + i,
          isStandalone: !!item.isStandalone,
          isKey: !!item.isKey || !!item.isStandalone,
          department: normDept,
          title: (item.title || 'Chức danh').trim(),
          name: (item.name || 'Chưa bổ nhiệm').trim(),
          phone: (item.phone || '').trim(),
          email: (item.email || '').trim(),
          reportsTo: (item.reportsTo || 'Site Manager').trim(),
          cert: item.cert || matchPrev?.cert || '',
          jdFunc: item.jdFunc || matchPrev?.jdFunc || '',
          jdDuties: item.jdDuties || matchPrev?.jdDuties || '',
          jdAuth: item.jdAuth || matchPrev?.jdAuth || ''
        };
      });

      if (options.syncDepts !== false) {
        syncDepartmentsFromPersonnel(true);
      }
      bulkFillOfflineJDs(true);
      initDefaultRaciTasks();
      saveToIndexedDB();
      renderAll();
      if (typeof updateOrgAiChatStatus === 'function') updateOrgAiChatStatus();
    }

    function confirmApplyScannedPersonnel() {
      if (!requireAdminAccess()) return;
      const syncDepts = document.getElementById('sync-depts-on-confirm')?.checked !== false;
      applyUnifiedPersonnelSync(tempScannedList, { syncDepts });
      closeModal('scan-preview-modal');
      showToast(`Đã đồng bộ ${appState.personnel.length} vị trí ON-SITE, tự động khớp JD và cập nhật toàn bộ Phân hệ 2!`);
    }

    // =========================================================================
    // EXTRACTED PERSONNEL PANEL (RIGHT SIDEBAR OF FOLDER 1)
    // =========================================================================
    const expandedOrgPersonIds = new Set();

    function toggleExpandOrgPerson(id) {
      if (expandedOrgPersonIds.has(id)) expandedOrgPersonIds.delete(id);
      else expandedOrgPersonIds.add(id);
      renderExtractedPersonnelList();
    }

    function renderExtractedPersonnelList() {
      const container = document.getElementById('extracted-personnel-list');
      if (!container) return;
      if (!appState.personnel.length) {
        container.innerHTML = `<div class="text-center py-8 text-xs text-slate-400">Chưa có vị trí nhân sự.</div>`;
        return;
      }

      const deptOptions = appState.departments.map(d => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('');

      container.innerHTML = appState.personnel.map((p, idx) => {
        const isOpen = expandedOrgPersonIds.has(p.id);
        const missingContact = !(p.phone || '').trim() || !(p.email || '').trim();
        const contactSummary = [p.phone, p.email].filter(Boolean).join(' • ');

        return `
        <div class="rounded-xl border ${p.isStandalone ? 'border-amber-200 bg-amber-50/35' : 'border-slate-200 bg-white'} shadow-sm transition">
          <div class="px-2.5 py-2 flex items-start justify-between gap-1.5 cursor-pointer hover:bg-slate-50/70 rounded-xl" onclick="toggleExpandOrgPerson('${p.id}')">
            <div class="min-w-0 flex-1 space-y-0.5">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">#${idx + 1}</span>
                ${p.isKey ? `<span class="px-1 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold shrink-0">★ KEY</span>` : ''}
                <span class="text-[11px] font-bold text-slate-800 truncate">${escapeHtml(p.title || 'Chức danh')}</span>
              </div>
              <div class="flex items-center gap-1.5 text-[11px] min-w-0">
                <span class="font-semibold text-blue-900 truncate">${escapeHtml(p.name || 'Chưa bổ nhiệm')}</span>
                <span class="text-slate-300">•</span>
                <span class="text-[10px] text-slate-500 truncate">${escapeHtml(p.department || '')}</span>
              </div>
              <div class="text-[10px] flex items-center gap-1.5 truncate ${missingContact ? 'text-amber-700' : 'text-slate-500'}">
                <span class="truncate">${escapeHtml(contactSummary || 'Chưa có SĐT / Email')}</span>
                ${missingContact ? `<span class="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-semibold shrink-0">Thiếu LH</span>` : ''}
              </div>
            </div>
            <div class="flex items-center gap-0.5 shrink-0 pt-0.5" onclick="event.stopPropagation()">
              <button onclick="jumpToJdPerson('${p.id}')" class="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-semibold" title="Xem / sửa JD">JD →</button>
              <button onclick="toggleExpandOrgPerson('${p.id}')" class="admin-only p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-blue-700" title="${isOpen ? 'Thu gọn' : 'Chỉnh sửa chi tiết'}">
                <i data-lucide="${isOpen ? 'chevron-up' : 'pencil'}" class="w-3.5 h-3.5"></i>
              </button>
              <button onclick="deletePersonRow('${p.id}')" class="admin-only p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600" title="Xóa vị trí">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>

          ${isOpen ? `
          <div class="px-2.5 pb-2.5 pt-2 border-t border-slate-100 space-y-2 bg-slate-50/40 rounded-b-xl">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <button onclick="toggleKeyPerson('${p.id}')" class="px-1.5 py-0.5 rounded text-[10px] font-bold ${p.isKey ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-500'}" title="Đánh dấu Nhân sự Key">★ KEY</button>
                <label class="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 cursor-pointer" title="Ô quản lý đơn lẻ ngay dưới ON-SITE">
                  <input type="checkbox" ${p.isStandalone ? 'checked' : ''} onchange="updatePersonField('${p.id}', 'isStandalone', this.checked)" class="rounded text-amber-600" />
                  <span>Ô đơn lẻ</span>
                </label>
              </div>
              <button onclick="toggleExpandOrgPerson('${p.id}')" class="text-[10px] font-semibold text-blue-600 hover:underline">Xong</button>
            </div>

            <div class="grid grid-cols-2 gap-1.5 text-xs">
              <select data-dept-person-id="${p.id}" onchange="updatePersonField('${p.id}', 'department', this.value)" class="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium">
                ${deptOptions}
                ${!appState.departments.some(d => d.name === p.department) ? `<option value="${escapeHtml(p.department)}" selected>${escapeHtml(p.department)}</option>` : ''}
              </select>
              <input type="text" value="${escapeHtml(p.title)}" onchange="updatePersonField('${p.id}', 'title', this.value)" placeholder="Chức danh..." class="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-800" />
            </div>

            <input type="text" list="directory-names-datalist" value="${escapeHtml(p.name)}" onchange="handleLiveNameLookup('${p.id}', this.value)" placeholder="Nhập Họ và tên (tự chạy SĐT/Email)..." class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-blue-900 bg-white" />

            <div class="grid grid-cols-2 gap-1.5 text-[11px]">
              <input type="text" value="${escapeHtml(p.phone || '')}" onchange="updatePersonField('${p.id}', 'phone', this.value)" placeholder="Số điện thoại..." class="px-2 py-1 rounded-lg border border-slate-200 bg-white" />
              <input type="text" value="${escapeHtml(p.email || '')}" onchange="updatePersonField('${p.id}', 'email', this.value)" placeholder="Email..." class="px-2 py-1 rounded-lg border border-slate-200 bg-white" />
            </div>
          </div>` : ''}
        </div>
      `;
      }).join('');

      container.querySelectorAll('select[data-dept-person-id]').forEach(sel => {
        const pid = sel.getAttribute('data-dept-person-id');
        const person = appState.personnel.find(x => x.id === pid);
        if (person) sel.value = person.department;
      });
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function addPersonRow(preset = {}) {
      if (!requireAdminAccess()) return;
      const defaultDept = preset.department || appState.departments[0]?.name || 'Ban Chỉ huy Công trường';
      const newP = {
        id: 'p-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        isStandalone: !!preset.isStandalone,
        isKey: !!preset.isKey,
        department: defaultDept,
        title: preset.title || 'Kỹ sư hiện trường',
        name: preset.name || 'Chưa bổ nhiệm',
        phone: preset.phone || '',
        email: preset.email || '',
        reportsTo: preset.reportsTo || 'Site Manager',
        cert: preset.cert || '',
        jdFunc: preset.jdFunc || '',
        jdDuties: preset.jdDuties || '',
        jdAuth: preset.jdAuth || ''
      };
      appState.personnel.push(newP);
      if (typeof expandedOrgPersonIds !== 'undefined') expandedOrgPersonIds.add(newP.id);
      if (!newP.jdFunc && !newP.jdDuties) {
        const matchedRole = findMatchingTemplateRole(newP.title);
        if (matchedRole) {
          newP.jdFunc = matchedRole.func;
          newP.jdDuties = matchedRole.duties;
          newP.jdAuth = matchedRole.auth;
        }
      }
      saveToIndexedDB();
      renderAll();
      showToast('Đã thêm vị trí nhân sự mới.');
    }

    function updatePersonField(id, field, value) {
      if (!requireAdminAccess()) return;
      const p = appState.personnel.find(x => x.id === id);
      if (!p) return;
      p[field] = value;
      saveToIndexedDB();
      if (field === 'title' || field === 'department' || field === 'name') {
        if (typeof syncStaffRolesFromOrgPersonnel === 'function' && syncStaffRolesFromOrgPersonnel()) {
          if (typeof renderMobAll === 'function') renderMobAll();
        }
      }
      renderSyncBadges();
      renderAnalyticsFolder();
      renderPersonnelDirectory();
      renderJdFolder();
      renderSetupFolder();
    }

    function toggleKeyPerson(id) {
      if (!requireAdminAccess()) return;
      const p = appState.personnel.find(x => x.id === id);
      if (!p) return;
      p.isKey = !p.isKey;
      saveToIndexedDB();
      renderAll();
    }

    function deletePersonRow(id) {
      if (!requireAdminAccess()) return;
      appState.personnel = appState.personnel.filter(p => p.id !== id);
      saveToIndexedDB();
      renderAll();
    }

    function jumpToJdPerson(personId) {
      switchFolder('jd');
      setTimeout(() => {
        const el = document.getElementById('jd-card-' + personId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }

    // =========================================================================
    // FOLDER 2: BẢNG PHÂN TÍCH & TỔNG HỢP (EXCEL LINKED)
    // =========================================================================
    function renderAnalyticsFolder() {
      const standalone = appState.personnel.filter(p => p.isStandalone);
      const deptStaff = appState.personnel.filter(p => !p.isStandalone);

      const sCount = document.getElementById('analytics-standalone-count');
      if (sCount) sCount.textContent = `${standalone.length} vị trí`;

      const sTbody = document.getElementById('analytics-standalone-tbody');
      if (sTbody) {
        if (!standalone.length) {
          sTbody.innerHTML = `<tr><td colspan="7" class="py-5 text-center text-slate-400">Chưa có vị trí đơn lẻ (Project Manager, Site Manager, HSSE Manager...).</td></tr>`;
        } else {
          sTbody.innerHTML = standalone.map((p, idx) => `
            <tr class="hover:bg-amber-50/40">
              <td class="py-2 px-3 font-bold text-slate-500">QL-0${idx + 1}</td>
              <td class="py-2 px-3 font-bold text-slate-900">${escapeHtml(p.title)}</td>
              <td class="py-2 px-3">
                <input type="text" list="directory-names-datalist" value="${escapeHtml(p.name)}" onchange="handleLiveNameLookup('${p.id}', this.value)" class="w-full px-2 py-1 rounded border border-slate-200 font-semibold text-blue-900" />
              </td>
              <td class="py-2 px-3">
                <input type="text" value="${escapeHtml(p.phone || '')}" onchange="updatePersonField('${p.id}', 'phone', this.value)" class="w-full px-2 py-1 rounded border border-slate-200" />
              </td>
              <td class="py-2 px-3">
                <input type="text" value="${escapeHtml(p.email || '')}" onchange="updatePersonField('${p.id}', 'email', this.value)" class="w-full px-2 py-1 rounded border border-slate-200 text-blue-700" />
              </td>
              <td class="py-2 px-3 text-slate-600">${escapeHtml(p.reportsTo || 'Board of Director')}</td>
              <td class="py-2 px-3 text-center">
                <button onclick="jumpToJdPerson('${p.id}')" class="px-2 py-1 rounded bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100">Xem JD</button>
              </td>
            </tr>
          `).join('');
        }
      }

      const grouped = {};
      deptStaff.forEach(p => {
        const d = p.department || 'Khác';
        if (!grouped[d]) grouped[d] = [];
        grouped[d].push(p);
      });
      const deptNames = Object.keys(grouped);
      const dCount = document.getElementById('analytics-dept-staff-count');
      if (dCount) dCount.textContent = `${deptNames.length} phòng ban • ${deptStaff.length} nhân sự`;

      const dTbody = document.getElementById('analytics-dept-tbody');
      if (dTbody) {
        if (!deptNames.length) {
          dTbody.innerHTML = `<tr><td colspan="7" class="py-5 text-center text-slate-400">Chưa có dữ liệu nhân sự thuộc các khối phòng ban bên dưới.</td></tr>`;
        } else {
          let rowsHtml = '';
          deptNames.forEach((deptName, dIdx) => {
            const members = grouped[deptName];
            members.forEach((m, mIdx) => {
              rowsHtml += `
                <tr data-analytics-person-id="${m.id}" class="hover:bg-blue-50/30 transition-colors">
                  ${mIdx === 0 ? `<td rowspan="${members.length}" class="py-2.5 px-3 align-top bg-blue-50/40 font-bold text-blue-900 border-r border-slate-200">[1.${dIdx + 1}] ${escapeHtml(deptName)}<div class="text-[10px] font-normal text-blue-600 mt-1">${members.length} nhân sự</div></td>` : ''}
                  <td class="py-2 px-3 text-slate-400 font-semibold">[2.${mIdx + 1}]</td>
                  <td class="py-2 px-3 font-semibold text-slate-700">${escapeHtml(m.title)}</td>
                  <td class="py-2 px-3">
                    <input type="text" list="directory-names-datalist" value="${escapeHtml(m.name)}" onchange="handleLiveNameLookup('${m.id}', this.value)" class="w-full px-2 py-1 rounded border border-slate-200 font-semibold text-slate-900" />
                  </td>
                  <td class="py-2 px-3">
                    <input type="text" value="${escapeHtml(m.phone || '')}" onchange="updatePersonField('${m.id}', 'phone', this.value)" class="w-full px-2 py-1 rounded border border-slate-200" />
                  </td>
                  <td class="py-2 px-3">
                    <input type="text" value="${escapeHtml(m.email || '')}" onchange="updatePersonField('${m.id}', 'email', this.value)" class="w-full px-2 py-1 rounded border border-slate-200 text-blue-700" />
                  </td>
                  <td class="py-2 px-3 text-center">
                    ${m.isKey ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">KEY</span>' : '<span class="text-slate-400">Nhân sự</span>'}
                  </td>
                </tr>
              `;
            });
          });
          dTbody.innerHTML = rowsHtml;
        }
      }

      const sumTbody = document.getElementById('analytics-summary-tbody');
      if (sumTbody) {
        const allDepts = Array.from(new Set([
          ...appState.departments.map(d => d.name),
          ...appState.personnel.map(p => p.department)
        ])).filter(Boolean);

        sumTbody.innerHTML = allDepts.map((dept, idx) => {
          const members = appState.personnel.filter(p => p.department === dept);
          const keyCount = members.filter(p => p.isKey).length;
          const jdCount = members.filter(p => (p.jdFunc || '').trim() || (p.jdDuties || '').trim()).length;
          const procCount = appState.processes.filter(pr => (pr.owner || '').toLowerCase().includes(dept.toLowerCase())).length;

          let cntA = 0, cntR = 0, cntC = 0, cntI = 0;
          appState.raciTasks.forEach(t => {
            const val = t.assignments?.[dept] || '';
            if (val === 'A') cntA++;
            if (val === 'R') cntR++;
            if (val === 'C') cntC++;
            if (val === 'I') cntI++;
          });

          return `
            <tr class="hover:bg-emerald-50/40">
              <td class="py-2.5 px-3 text-slate-400 font-semibold">${idx + 1}</td>
              <td class="py-2.5 px-3 font-bold text-slate-800">${escapeHtml(dept)}</td>
              <td class="py-2.5 px-3 text-center"><button onclick="switchFolder('directory')" class="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold hover:underline">${members.length}</button></td>
              <td class="py-2.5 px-3 text-center font-bold text-amber-600">${keyCount}</td>
              <td class="py-2.5 px-3 text-center"><button onclick="switchFolder('jd')" class="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-bold hover:underline">${jdCount}/${members.length}</button></td>
              <td class="py-2.5 px-3 text-center"><button onclick="switchFolder('process')" class="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-bold hover:underline">${procCount}</button></td>
              <td class="py-2.5 px-3 text-center font-mono font-bold text-slate-700">
                <span class="text-rose-600">${cntA}A</span> / <span class="text-blue-600">${cntR}R</span> / <span class="text-amber-600">${cntC}C</span> / <span class="text-slate-500">${cntI}I</span>
              </td>
              <td class="py-2.5 px-3 text-center">
                <button onclick="switchFolder('raci')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">Mở RACI →</button>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    // =========================================================================
    // CHÈN NHÂN SỰ THỦ CÔNG TẠI MỤC II (TỰ ĐỒNG BỘ MỤC 3 & PHÂN HỆ 3)
    // =========================================================================
    function populateAnalyticsManualFormOptions(preferredDept = '') {
      const deptSel = document.getElementById('anaAddDeptSelect');
      const customInp = document.getElementById('anaAddDeptCustom');
      if (deptSel) {
        const existingDepts = Array.from(new Set([
          ...appState.personnel.filter(p => !p.isStandalone).map(p => (p.department || '').trim()),
          ...appState.departments.map(d => (d.name || '').trim())
        ])).filter(Boolean);
        deptSel.innerHTML = existingDepts.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')
          + `<option value="__NEW__">+ Nhập phòng ban mới...</option>`;
        if (preferredDept && existingDepts.includes(preferredDept)) {
          deptSel.value = preferredDept;
        } else if (existingDepts.length > 0) {
          deptSel.value = existingDepts[0];
        } else {
          deptSel.value = '__NEW__';
        }
        if (customInp) {
          customInp.classList.toggle('hidden', deptSel.value !== '__NEW__');
          if (deptSel.value !== '__NEW__') customInp.value = '';
        }
      }
      const titleList = document.getElementById('analytics-role-title-datalist');
      if (titleList) {
        const titles = Array.from(new Set([
          ...appState.personnel.map(p => (p.title || '').trim()),
          ...((typeof ROLE_TEMPLATES !== 'undefined' && Array.isArray(ROLE_TEMPLATES)) ? ROLE_TEMPLATES.map(r => (r.title || '').trim()) : [])
        ])).filter(Boolean);
        titleList.innerHTML = titles.map(t => `<option value="${escapeHtml(t)}"></option>`).join('');
      }
      onAnalyticsManualDeptChange();
    }

    function onAnalyticsManualDeptChange() {
      const deptSel = document.getElementById('anaAddDeptSelect');
      const customInp = document.getElementById('anaAddDeptCustom');
      const repInp = document.getElementById('anaAddReportsTo');
      if (!deptSel) return;
      const isNew = deptSel.value === '__NEW__';
      if (customInp) {
        customInp.classList.toggle('hidden', !isNew);
        if (isNew) customInp.focus();
      }
      if (repInp && !isNew) {
        const sample = appState.personnel.find(p => !p.isStandalone && p.department === deptSel.value && (p.reportsTo || '').trim());
        repInp.value = sample ? sample.reportsTo : 'Site Manager';
      }
    }

    function handleAnalyticsManualNameLookup(val) {
      if (!val || typeof findDirectoryContactByName !== 'function') return;
      const found = findDirectoryContactByName(val);
      if (!found) return;
      const phoneEl = document.getElementById('anaAddPhone');
      const emailEl = document.getElementById('anaAddEmail');
      if (phoneEl && found.phone) phoneEl.value = found.phone;
      if (emailEl && found.email) emailEl.value = found.email;
    }

    function toggleAnalyticsManualAddPanel(forceState) {
      const panel = document.getElementById('analytics-manual-add-panel');
      if (!panel) return;
      const shouldOpen = typeof forceState === 'boolean' ? forceState : panel.classList.contains('hidden');
      if (shouldOpen && !requireAdminAccess()) return;
      panel.classList.toggle('hidden', !shouldOpen);
      if (shouldOpen) {
        populateAnalyticsManualFormOptions();
        ['anaAddTitle', 'anaAddName', 'anaAddPhone', 'anaAddEmail'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.value = '';
        });
        const keySel = document.getElementById('anaAddIsKey');
        if (keySel) keySel.value = '0';
        if (typeof lucide !== 'undefined') lucide.createIcons();
        setTimeout(() => { document.getElementById('anaAddTitle')?.focus(); }, 40);
      }
    }

    function submitAnalyticsManualPerson() {
      if (!requireAdminAccess()) return;
      const deptSel = document.getElementById('anaAddDeptSelect');
      const customInp = document.getElementById('anaAddDeptCustom');
      const titleEl = document.getElementById('anaAddTitle');
      const nameEl = document.getElementById('anaAddName');
      const phoneEl = document.getElementById('anaAddPhone');
      const emailEl = document.getElementById('anaAddEmail');
      const repEl = document.getElementById('anaAddReportsTo');
      const keyEl = document.getElementById('anaAddIsKey');

      const department = (deptSel && deptSel.value === '__NEW__')
        ? String(customInp?.value || '').trim()
        : String(deptSel?.value || '').trim();
      const title = String(titleEl?.value || '').replace(/\s+/g, ' ').trim();
      const name = String(nameEl?.value || '').replace(/\s+/g, ' ').trim() || 'Chưa bổ nhiệm';
      const phone = String(phoneEl?.value || '').trim();
      const email = String(emailEl?.value || '').trim();
      const reportsTo = String(repEl?.value || '').trim() || 'Site Manager';
      const isKey = keyEl ? keyEl.value === '1' : false;

      if (!department) {
        showToast('Vui lòng chọn hoặc nhập Tên Phòng ban!', true);
        (deptSel?.value === '__NEW__' ? customInp : deptSel)?.focus();
        return;
      }
      if (!title) {
        showToast('Vui lòng nhập Chức danh / Nhóm!', true);
        titleEl?.focus();
        return;
      }

      // Nếu là phòng ban mới chưa có trong appState.departments → bổ sung để đồng bộ Mục III, Mục 3 & RACI
      if (!appState.departments.some(d => (d.name || '').trim().toLowerCase() === department.toLowerCase())) {
        appState.departments.push({
          id: 'dept-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
          name: department
        });
      }

      const newP = {
        id: 'p-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        isStandalone: false,
        isKey,
        department,
        title,
        name,
        phone,
        email,
        reportsTo,
        cert: '',
        jdFunc: '',
        jdDuties: '',
        jdAuth: ''
      };

      if (typeof findMatchingTemplateRole === 'function') {
        const matchedRole = findMatchingTemplateRole(newP.title);
        if (matchedRole) {
          newP.jdFunc = matchedRole.func;
          newP.jdDuties = matchedRole.duties;
          newP.jdAuth = matchedRole.auth;
        }
      }

      // Chèn ngay sau thành viên cuối cùng của cùng phòng ban (hoặc cuối danh sách nếu phòng ban mới)
      let insertIdx = -1;
      for (let i = appState.personnel.length - 1; i >= 0; i--) {
        if (!appState.personnel[i].isStandalone && appState.personnel[i].department === department) {
          insertIdx = i + 1;
          break;
        }
      }
      if (insertIdx >= 0) {
        appState.personnel.splice(insertIdx, 0, newP);
      } else {
        appState.personnel.push(newP);
      }

      saveToIndexedDB();
      // Đồng bộ toàn diện: Mục II, Mục 3 Danh sách Nhân sự, Mục 4 JD, Mục III & Phân hệ 3 (Bảng chi tiết nhân lực)
      renderAll();
      toggleAnalyticsManualAddPanel(false);

      showToast(`Đã cập nhật "${name}" (${title}) vào Mục II, Danh sách Nhân sự & đồng bộ Phân hệ 3!`);
      setTimeout(() => {
        const row = document.querySelector(`tr[data-analytics-person-id="${newP.id}"]`);
        if (row) {
          row.scrollIntoView({ behavior: 'smooth', block: 'center' });
          row.classList.add('bg-emerald-100');
          setTimeout(() => row.classList.remove('bg-emerald-100'), 2200);
        }
      }, 80);
    }

    // =========================================================================
    // FOLDER 3: DANH SÁCH NHÂN SỰ & HỒ SƠ NĂNG LỰC
    // =========================================================================
    function renderPersonnelDirectory() {
      const total = appState.personnel.length;
      const keyCnt = appState.personnel.filter(p => p.isKey).length;
      const assignedCnt = appState.personnel.filter(p => p.name && !/chưa bổ nhiệm|chưa phân công/i.test(p.name)).length;
      const certCnt = appState.personnel.filter(p => (p.cert || '').trim().length > 0).length;

      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setTxt('kpi-total-staff', total);
      setTxt('kpi-key-staff', keyCnt);
      setTxt('kpi-assigned-staff', `${assignedCnt} / ${total}`);
      setTxt('kpi-cert-staff', certCnt);

      const deptFilter = document.getElementById('dir-dept-filter');
      if (deptFilter) {
        const curVal = deptFilter.value;
        const depts = Array.from(new Set([...appState.departments.map(d => d.name), ...appState.personnel.map(p => p.department)])).filter(Boolean);
        deptFilter.innerHTML = `<option value="">Tất cả Bộ phận (${depts.length})</option>` + depts.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
        deptFilter.value = curVal;
      }

      const q = normalizeVNName(document.getElementById('dir-search-input')?.value || '');
      const selectedDept = deptFilter?.value || '';
      const keyOnly = document.getElementById('dir-key-only')?.checked || false;

      const filtered = appState.personnel.filter(p => {
        if (selectedDept && p.department !== selectedDept) return false;
        if (keyOnly && !p.isKey) return false;
        if (q) {
          const hay = normalizeVNName(`${p.name} ${p.title} ${p.department} ${p.phone} ${p.email} ${p.cert}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      setTxt('dir-showing-label', `Hiển thị ${filtered.length} / ${total} nhân sự`);

      const tbody = document.getElementById('directory-tbody');
      if (!tbody) return;
      if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="9" class="py-8 text-center text-slate-400">Không có nhân sự phù hợp bộ lọc.</td></tr>`;
        return;
      }

      const deptOptions = appState.departments.map(d => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('');

      tbody.innerHTML = filtered.map((p, idx) => `
        <tr data-dir-person-id="${p.id}" class="hover:bg-slate-50/80 transition-colors">
          <td class="py-2 px-2 text-center align-middle">
            <div class="inline-flex flex-col items-center gap-0.5">
              <span class="text-xs font-bold text-slate-500 leading-none">${idx + 1}</span>
              <div class="admin-only inline-flex items-center gap-0.5 mt-0.5">
                <button type="button" onclick="movePersonnelRow('${p.id}', -1)" ${idx === 0 ? 'disabled' : ''} class="px-1 py-0.5 rounded text-[10px] leading-none text-slate-400 hover:text-blue-700 hover:bg-blue-100/80 disabled:opacity-25 disabled:pointer-events-none cursor-pointer" title="Di chuyển lên">▲</button>
                <button type="button" onclick="movePersonnelRow('${p.id}', 1)" ${idx === filtered.length - 1 ? 'disabled' : ''} class="px-1 py-0.5 rounded text-[10px] leading-none text-slate-400 hover:text-blue-700 hover:bg-blue-100/80 disabled:opacity-25 disabled:pointer-events-none cursor-pointer" title="Di chuyển xuống">▼</button>
              </div>
            </div>
          </td>
          <td class="py-2 px-2 text-center">
            <button onclick="toggleKeyPerson('${p.id}')" class="p-1.5 rounded-lg ${p.isKey ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-300 hover:text-amber-500'}" title="Đánh dấu Nhân sự Key">
              <i data-lucide="star" class="w-3.5 h-3.5 ${p.isKey ? 'fill-amber-500' : ''}"></i>
            </button>
          </td>
          <td class="py-2 px-3">
            <input type="text" list="directory-names-datalist" value="${escapeHtml(p.name)}" onchange="handleLiveNameLookup('${p.id}', this.value)" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-800 focus:border-blue-500 focus:outline-none" />
          </td>
          <td class="py-2 px-3">
            <input type="text" value="${escapeHtml(p.title)}" onchange="updatePersonField('${p.id}', 'title', this.value)" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 font-semibold text-blue-700" />
          </td>
          <td class="py-2 px-3">
            <select onchange="updatePersonField('${p.id}', 'department', this.value)" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white">
              ${deptOptions}
              ${!appState.departments.some(d => d.name === p.department) ? `<option value="${escapeHtml(p.department)}" selected>${escapeHtml(p.department)}</option>` : ''}
            </select>
          </td>
          <td class="py-2 px-3">
            <input type="text" value="${escapeHtml(p.reportsTo || '')}" onchange="updatePersonField('${p.id}', 'reportsTo', this.value)" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-600" />
          </td>
          <td class="py-2 px-3 space-y-1">
            <input type="text" value="${escapeHtml(p.phone || '')}" onchange="updatePersonField('${p.id}', 'phone', this.value)" placeholder="SĐT..." class="w-full px-2 py-1 rounded-lg border border-slate-200 text-[11px]" />
            <input type="text" value="${escapeHtml(p.email || '')}" onchange="updatePersonField('${p.id}', 'email', this.value)" placeholder="Email..." class="w-full px-2 py-1 rounded-lg border border-slate-200 text-[11px] text-blue-700" />
          </td>
          <td class="py-2 px-3">
            <input type="text" value="${escapeHtml(p.cert || '')}" onchange="updatePersonField('${p.id}', 'cert', this.value)" placeholder="CCHN / Bằng cấp..." class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200" />
          </td>
          <td class="py-2 px-3 text-center">
            <div class="inline-flex items-center gap-1">
              <button onclick="jumpToJdPerson('${p.id}')" class="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50" title="Mở JD"><i data-lucide="file-text" class="w-4 h-4"></i></button>
              <button onclick="deletePersonRow('${p.id}')" class="admin-only p-1.5 rounded-lg text-rose-500 hover:bg-rose-50" title="Xóa"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
            </div>
          </td>
        </tr>
      `).join('');

      const selects = tbody.querySelectorAll('select');
      filtered.forEach((p, idx) => {
        if (selects[idx]) selects[idx].value = p.department;
      });
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function movePersonnelRow(personId, delta) {
      if (!requireAdminAccess()) return;
      if (!Array.isArray(appState.personnel) || appState.personnel.length < 2) return;

      const deptFilter = document.getElementById('dir-dept-filter');
      const q = normalizeVNName(document.getElementById('dir-search-input')?.value || '');
      const selectedDept = deptFilter?.value || '';
      const keyOnly = document.getElementById('dir-key-only')?.checked || false;

      const filtered = appState.personnel.filter(p => {
        if (selectedDept && p.department !== selectedDept) return false;
        if (keyOnly && !p.isKey) return false;
        if (q) {
          const hay = normalizeVNName(`${p.name} ${p.title} ${p.department} ${p.phone} ${p.email} ${p.cert}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const visIdx = filtered.findIndex(p => p.id === personId);
      const targetVisIdx = visIdx + Number(delta || 0);
      if (visIdx < 0 || targetVisIdx < 0 || targetVisIdx >= filtered.length) return;

      const targetId = filtered[targetVisIdx].id;
      const idxA = appState.personnel.findIndex(p => p.id === personId);
      const idxB = appState.personnel.findIndex(p => p.id === targetId);
      if (idxA < 0 || idxB < 0 || idxA === idxB) return;

      const tmp = appState.personnel[idxA];
      appState.personnel[idxA] = appState.personnel[idxB];
      appState.personnel[idxB] = tmp;

      saveToIndexedDB();
      renderPersonnelDirectory();
      renderAnalyticsFolder();
      renderJdFolder();
      if (typeof renderExtractedPersonnelList === 'function') renderExtractedPersonnelList();
      if (typeof syncStaffRolesFromOrgPersonnel === 'function' && syncStaffRolesFromOrgPersonnel()) {
        if (typeof renderMobAll === 'function') renderMobAll();
      }

      setTimeout(() => {
        const movedRow = document.querySelector(`tr[data-dir-person-id="${personId}"]`);
        if (movedRow) {
          movedRow.classList.add('bg-blue-100/70');
          setTimeout(() => movedRow.classList.remove('bg-blue-100/70'), 900);
        }
      }, 20);
    }

    function cleanJunkPersonnelRows() {
      if (!requireAdminAccess()) return;
      const junkRe = /^(site organization|organization chart|\(?csa\s*\+\s*mepf\)?|project\s*:|package\s*:|board of director|off[\s-]*site|on[\s-]*site|max pm team|duytan|cbc|labour team|other team|security team|guardhouse|.*\bdept\.?\b.*)$/i;
      const before = appState.personnel.length;
      appState.personnel = appState.personnel.filter(p => !junkRe.test(p.title || '') && !junkRe.test(p.name || ''));
      const removed = before - appState.personnel.length;
      saveToIndexedDB();
      renderAll();
      showToast(removed > 0 ? `Đã dọn sạch ${removed} dòng tiêu đề rác!` : 'Danh sách nhân sự đã sạch, không có dòng rác.');
    }

    // =========================================================================
    // FOLDER 4: TRÁCH NHIỆM & QUYỀN HẠN (JD)
    // =========================================================================
    function findMatchingTemplateRole(title) {
      const norm = normalizeVNName(title);
      if (!norm) return null;
      const allRoles = appState.roleGroups.flatMap(g => g.roles);
      let exact = allRoles.find(r => normalizeVNName(r.title).includes(norm) || norm.includes(normalizeVNName(r.title)));
      if (exact) return exact;

      const mapRules = [
        { re: /project\s*manager|giám đốc dự án/i, key: 'giám đốc dự án' },
        { re: /site\s*manager|chỉ huy trưởng/i, key: 'chỉ huy trưởng' },
        { re: /hsse\s*manager|trưởng ban an toàn/i, key: 'trưởng ban an toàn' },
        { re: /hsse|an toàn|safety/i, key: 'cán bộ an toàn' },
        { re: /qa\.?qc|chất lượng/i, key: 'trưởng nhóm qa/qc' },
        { re: /qs|khối lượng|định giá/i, key: 'trưởng nhóm qs' },
        { re: /mepf|mep|cơ điện/i, key: 'trưởng nhóm mep' },
        { re: /surveyor|trắc đạc/i, key: 'trắc đạc trưởng' },
        { re: /shop\s*drw|shopdrawing|mos|biện pháp/i, key: 'trưởng nhóm shop drawing' },
        { re: /storekeeper|thủ kho/i, key: 'thủ kho' },
        { re: /steel|kết cấu thép/i, key: 'kỹ sư giám sát kết cấu thép' },
        { re: /kết cấu/i, key: 'giám sát kết cấu' },
        { re: /csa|supervisor|giám sát/i, key: 'kỹ sư hiện trường' }
      ];
      for (const rule of mapRules) {
        if (rule.re.test(title)) {
          return allRoles.find(r => normalizeVNName(r.title).includes(normalizeVNName(rule.key))) || null;
        }
      }
      return allRoles[0] || null;
    }

    function applySingleOfflineJD(personId) {
      if (!requireAdminAccess()) return;
      const p = appState.personnel.find(x => x.id === personId);
      if (!p) return;
      selectingStandardJdForPersonId = personId;
      const searchEl = document.getElementById('role-lib-search');
      if (searchEl) searchEl.value = '';
      switchFolder('roles');
      showToast(`Hãy chọn chức danh phù hợp cho ${p.name} (${p.title}) để cập nhật JD!`);
    }

    function cancelSelectingRoleForPerson() {
      const prevId = selectingStandardJdForPersonId;
      selectingStandardJdForPersonId = null;
      if (prevId) {
        jumpToJdPerson(prevId);
      } else {
        switchFolder('jd');
      }
    }

    function bulkFillOfflineJDs(silent = false) {
      if (!silent && !requireAdminAccess()) return;
      let filled = 0;
      appState.personnel.forEach(p => {
        if (!p.jdFunc || !p.jdDuties || !p.jdAuth) {
          const tpl = findMatchingTemplateRole(p.title);
          if (tpl) {
            if (!p.jdFunc) p.jdFunc = tpl.func;
            if (!p.jdDuties) p.jdDuties = tpl.duties;
            if (!p.jdAuth) p.jdAuth = tpl.auth;
            filled++;
          }
        }
      });
      saveToIndexedDB();
      renderSyncBadges();
      renderJdFolder();
      if (!silent) showToast(`Đã điền nhanh Chức năng, Nhiệm vụ & Quyền hạn chuẩn cho ${filled} vị trí!`);
    }

    async function aiGenerateAllJDs() {
      if (!requireAdminAccess()) return;
      if (!appState.personnel.length) return showToast('Chưa có nhân sự trên sơ đồ!', true);
      try {
        showAiProgress('AI đang soạn Chức năng, Nhiệm vụ & Quyền hạn...', `Đang xử lý ${appState.personnel.length} vị trí công trường`);
        const listStr = appState.personnel.map((p, i) => `${i + 1}. ID:${p.id} | Bộ phận:${p.department} | Chức danh:${p.title} | Họ tên:${p.name}`).join('\n');
        const prompt = `Bạn là Giám đốc Dự án Xây dựng. Hãy soạn Chức năng, Nhiệm vụ và Quyền hạn chuẩn nghiệp vụ thi công công trường (${tOrg('aiLangInstruction')}) cho danh sách nhân sự sau:
${listStr}
Trả về JSON array thuần túy:
[{"id":"ID tương ứng","jdFunc":"Chức năng chính (1-2 câu)","jdDuties":"Nhiệm vụ & Trách nhiệm chi tiết (gạch đầu dòng - )","jdAuth":"Quyền hạn cụ thể (gạch đầu dòng - )"}]`;

        const raw = await callGeminiAPI(prompt);
        const resList = safeParseJSON(raw);
        if (Array.isArray(resList)) {
          resList.forEach(item => {
            const p = appState.personnel.find(x => x.id === item.id);
            if (p) {
              if (item.jdFunc) p.jdFunc = item.jdFunc;
              if (item.jdDuties) p.jdDuties = item.jdDuties;
              if (item.jdAuth) p.jdAuth = item.jdAuth;
            }
          });
        }
        hideAiProgress();
        saveToIndexedDB();
        renderAll();
        showToast('AI đã hoàn tất soạn Trách nhiệm & Quyền hạn cho toàn bộ sơ đồ!');
      } catch (err) {
        hideAiProgress();
        bulkFillOfflineJDs(true);
        showToast('AI gặp lỗi kết nối, hệ thống đã tự động điền mẫu chuẩn Offline thay thế!');
      }
    }

    function renderJdFolder() {
      const deptFilter = document.getElementById('jd-dept-filter');
      if (deptFilter) {
        const cur = deptFilter.value;
        const depts = Array.from(new Set(appState.personnel.map(p => p.department))).filter(Boolean);
        deptFilter.innerHTML = `<option value="">Tất cả Bộ phận</option>` + depts.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
        deptFilter.value = cur;
      }

      const q = normalizeVNName(document.getElementById('jd-search-input')?.value || '');
      const selDept = deptFilter?.value || '';

      const list = appState.personnel.filter(p => {
        if (selDept && p.department !== selDept) return false;
        if (q && !normalizeVNName(`${p.name} ${p.title} ${p.department}`).includes(q)) return false;
        return true;
      });

      const done = appState.personnel.filter(p => (p.jdFunc || '').trim() || (p.jdDuties || '').trim()).length;
      const statsEl = document.getElementById('jd-stats-label');
      if (statsEl) statsEl.textContent = `${done} / ${appState.personnel.length} vị trí đã có mô tả`;

      const container = document.getElementById('jd-cards-container');
      if (!container) return;
      if (!list.length) {
        container.innerHTML = `<div class="bg-white rounded-2xl p-8 text-center text-xs text-slate-400 border border-slate-200">Không có dữ liệu phù hợp.</div>`;
        return;
      }

      container.innerHTML = list.map((p, idx) => `
        <div id="jd-card-${p.id}" class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div class="flex items-center gap-2.5">
              <span class="w-7 h-7 rounded-xl bg-amber-100 text-amber-800 font-extrabold text-xs flex items-center justify-center">${idx + 1}</span>
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold text-slate-900">${escapeHtml(p.title)}</span>
                  <span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">${escapeHtml(p.department)}</span>
                  ${p.isKey ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">KEY</span>' : ''}
                </div>
                <div class="text-xs text-slate-600 mt-0.5">
                  Họ tên: <strong class="text-slate-900">${escapeHtml(p.name)}</strong>
                  ${p.phone ? ` • SĐT: <span>${escapeHtml(p.phone)}</span>` : ''}
                  ${p.email ? ` • Email: <span class="text-blue-600">${escapeHtml(p.email)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="admin-only flex flex-wrap items-center gap-1.5">
              <button onclick="translateSingleJdToBilingual('${p.id}', 'en')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-[11px] font-semibold" title="Chuyển 3 mục JD này sang Song ngữ Việt - Anh">
                <i data-lucide="languages" class="w-3 h-3"></i> Việt – Anh
              </button>
              <button onclick="translateSingleJdToBilingual('${p.id}', 'zh')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[11px] font-semibold" title="Chuyển 3 mục JD này sang Song ngữ Việt - Trung">
                <i data-lucide="languages" class="w-3 h-3"></i> Việt – Trung
              </button>
              <button onclick="openExternalJdModal('${p.id}')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold" title="Tải file JD từ bên ngoài để thay thế cho vị trí này">
                <i data-lucide="file-up" class="w-3 h-3"></i> Nạp từ file ngoài
              </button>
              <button onclick="applySingleOfflineJD('${p.id}')" class="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold">Nạp mẫu chuẩn</button>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">1. Chức năng <span class="text-[10px] font-normal text-slate-400">(Function / 职能)</span></label>
              <textarea rows="5" onchange="updatePersonField('${p.id}', 'jdFunc', this.value)" class="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-amber-500">${escapeHtml(p.jdFunc || '')}</textarea>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">2. Nhiệm vụ & Trách nhiệm <span class="text-[10px] font-normal text-slate-400">(Duties & Responsibilities / 职责)</span></label>
              <textarea rows="5" onchange="updatePersonField('${p.id}', 'jdDuties', this.value)" class="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-amber-500">${escapeHtml(p.jdDuties || '')}</textarea>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">3. Quyền hạn <span class="text-[10px] font-normal text-slate-400">(Authorities / 权限)</span></label>
              <textarea rows="5" onchange="updatePersonField('${p.id}', 'jdAuth', this.value)" class="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-amber-500">${escapeHtml(p.jdAuth || '')}</textarea>
            </div>
          </div>
        </div>
      `).join('');
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    // =========================================================================
    // BILINGUAL TRANSLATION FOR JD FIELDS (VIỆT - ANH / VIỆT - TRUNG)
    // =========================================================================
    function buildOfflineBilingualFallback(person, targetLang) {
      const isEn = targetLang === 'en';
      const title = person.title || 'Site Engineer';
      const funcSub = isEn
        ? `[EN] Lead and execute assigned ${title} scope on site in compliance with approved drawings, specifications, ITP, and HSSE requirements.`
        : `[中文] 依据经审批的设计图纸、技术规范、检验与试验计划（ITP）及 HSSE 要求，组织实施施工现场 ${title} 职责范围内的技术、质量、安全与进度管理。`;
      const dutiesSub = isEn
        ? `[EN] - Execute site works per approved Shop Drawings, Method Statements (MOS), and the 3-week rolling schedule.\n- Coordinate with QA/QC, HSSE, and subcontractors on MAR/MIR/RFI inspections, NCR closure, and Permit to Work (PTW) controls.\n- Maintain accurate daily site logs, progress tracking, and report to the Site Manager.`
        : `[中文] - 严格按批准的深化设计图纸（Shop Drawing）、施工方案（MOS）及三周滚动计划推进现场施工。\n- 协同 QA/QC、HSSE 及分包商办理材料报审/验收（MAR/MIR）、工序报验（RFI）、不合格项（NCR）闭环及作业许可（PTW）管控。\n- 规范记录每日施工日志与进度报表，并向现场经理（Site Manager）汇报。`;
      const authSub = isEn
        ? `[EN] - Inspect, verify, and reject non-conforming materials or workmanship (NCR) within assigned responsibility.\n- Issue immediate stop-work directives for unsafe conditions (PTW/HSSE) and recommend schedule or resource adjustments.`
        : `[中文] - 对职责范围内的材料及工序质量进行检查验收，对不合格项（NCR）有权拒收并责令整改。\n- 发现违反安全规定或作业许可（PTW）的严重隐患时，有权立即责令停工并提出进度与资源调整建议。`;

      const appendIfNeeded = (orig, sub) => {
        const cleanOrig = (orig || '').trim();
        if (!cleanOrig) return sub;
        if (cleanOrig.includes(isEn ? '[EN]' : '[中文]')) return cleanOrig;
        return `${cleanOrig}\n\n${sub}`;
      };

      return {
        jdFunc: appendIfNeeded(person.jdFunc, funcSub),
        jdDuties: appendIfNeeded(person.jdDuties, dutiesSub),
        jdAuth: appendIfNeeded(person.jdAuth, authSub)
      };
    }

    async function translateSingleJdToBilingual(personId, targetLang) {
      if (!requireAdminAccess()) return;
      const p = appState.personnel.find(x => x.id === personId);
      if (!p) return;
      if (!p.jdFunc && !p.jdDuties && !p.jdAuth) {
        return showToast('Vị trí này chưa có nội dung JD để chuyển đổi!', true);
      }

      const langLabel = targetLang === 'en' ? 'Song ngữ Việt – Anh' : 'Song ngữ Việt – Trung';
      const targetDesc = targetLang === 'en'
        ? 'Tiếng Anh chuyên ngành xây dựng (English)'
        : 'Tiếng Trung giản thể chuyên ngành xây dựng (简体中文)';

      try {
        showAiProgress(`Đang chuyển đổi ${langLabel}...`, `Vị trí: ${p.title} (${p.name})`);
        const prompt = `Bạn là chuyên gia biên dịch hồ sơ quản lý dự án xây dựng. Hãy chuyển đổi 3 mục mô tả công việc (JD) dưới đây sang định dạng **${langLabel}** (giữ nguyên toàn bộ nội dung Tiếng Việt gốc ở trên, xuống dòng và bổ sung bản dịch ${targetDesc} tương ứng ở dưới với tiền tố ${targetLang === 'en' ? '[EN]' : '[中文]'}).
Chức danh: ${p.title}
1. Chức năng:
${p.jdFunc || ''}

2. Nhiệm vụ & Trách nhiệm:
${p.jdDuties || ''}

3. Quyền hạn:
${p.jdAuth || ''}

Trả về JSON object thuần túy:
{"jdFunc":"Nội dung song ngữ mục 1","jdDuties":"Nội dung song ngữ mục 2","jdAuth":"Nội dung song ngữ mục 3"}`;

        const raw = await callGeminiAPI(prompt);
        const parsed = safeParseJSON(raw);
        if (parsed.jdFunc) p.jdFunc = parsed.jdFunc;
        if (parsed.jdDuties) p.jdDuties = parsed.jdDuties;
        if (parsed.jdAuth) p.jdAuth = parsed.jdAuth;

        hideAiProgress();
        saveToIndexedDB();
        renderAll();
        showToast(`Đã chuyển đổi thành công ${langLabel} cho ${p.title}!`);
      } catch (err) {
        hideAiProgress();
        const fb = buildOfflineBilingualFallback(p, targetLang);
        p.jdFunc = fb.jdFunc;
        p.jdDuties = fb.jdDuties;
        p.jdAuth = fb.jdAuth;
        saveToIndexedDB();
        renderAll();
        showToast(`Đã chuyển sang ${langLabel} (Chế độ Offline) cho ${p.title}!`);
      }
    }

    async function bulkTranslateJDsToBilingual(targetLang) {
      if (!requireAdminAccess()) return;
      const validList = appState.personnel.filter(p => (p.jdFunc || '').trim() || (p.jdDuties || '').trim() || (p.jdAuth || '').trim());
      if (!validList.length) {
        return showToast('Chưa có vị trí nào có nội dung JD. Hãy bấm "Điền nhanh mẫu chuẩn" trước!', true);
      }

      const langLabel = targetLang === 'en' ? 'Song ngữ Việt – Anh' : 'Song ngữ Việt – Trung';
      const targetDesc = targetLang === 'en'
        ? 'Tiếng Anh chuyên ngành xây dựng (English)'
        : 'Tiếng Trung giản thể chuyên ngành xây dựng (简体中文)';

      try {
        showAiProgress(`AI đang chuyển đổi toàn bộ sang ${langLabel}...`, `Đang xử lý ${validList.length} vị trí công trường`);
        const payloadText = validList.map(p => (
          `ID: ${p.id} | Chức danh: ${p.title}\n` +
          `[FUNC]: ${p.jdFunc || ''}\n` +
          `[DUTIES]: ${p.jdDuties || ''}\n` +
          `[AUTH]: ${p.jdAuth || ''}`
        )).join('\n---\n');

        const prompt = `Bạn là chuyên gia biên dịch hồ sơ quản lý dự án xây dựng. Hãy chuyển đổi toàn bộ danh sách JD dưới đây sang định dạng **${langLabel}** (giữ nguyên toàn bộ nội dung Tiếng Việt gốc ở trên, sau đó xuống dòng bổ sung bản dịch ${targetDesc} với tiền tố ${targetLang === 'en' ? '[EN]' : '[中文]'}).

${payloadText}

Trả về JSON array thuần túy:
[{"id":"ID tương ứng","jdFunc":"Song ngữ mục 1","jdDuties":"Song ngữ mục 2","jdAuth":"Song ngữ mục 3"}]`;

        const raw = await callGeminiAPI(prompt);
        const resList = safeParseJSON(raw);
        if (Array.isArray(resList)) {
          resList.forEach(item => {
            const p = appState.personnel.find(x => x.id === item.id);
            if (p) {
              if (item.jdFunc) p.jdFunc = item.jdFunc;
              if (item.jdDuties) p.jdDuties = item.jdDuties;
              if (item.jdAuth) p.jdAuth = item.jdAuth;
            }
          });
        }
        hideAiProgress();
        saveToIndexedDB();
        renderAll();
        showToast(`Đã chuyển đổi toàn bộ ${validList.length} vị trí sang ${langLabel}!`);
      } catch (err) {
        hideAiProgress();
        validList.forEach(p => {
          const fb = buildOfflineBilingualFallback(p, targetLang);
          p.jdFunc = fb.jdFunc;
          p.jdDuties = fb.jdDuties;
          p.jdAuth = fb.jdAuth;
        });
        saveToIndexedDB();
        renderAll();
        showToast(`Đã chuyển đổi toàn bộ sang ${langLabel} (Chế độ Offline)!`);
      }
    }

    function applySelectedRoleTemplateToPerson(gIdx, rIdx, roleTitleOverride = null) {
      if (!requireAdminAccess()) return;
      if (!selectingStandardJdForPersonId) return;
      const p = appState.personnel.find(x => x.id === selectingStandardJdForPersonId);
      const role = appState.roleGroups[gIdx]?.roles[rIdx];
      if (!p || !role) return;

      const finalTitle = roleTitleOverride || role.title;
      p.title = finalTitle;
      p.jdFunc = role.func || '';
      p.jdDuties = role.duties || '';
      p.jdAuth = role.auth || '';

      const finishedPersonId = p.id;
      selectingStandardJdForPersonId = null;
      saveToIndexedDB();
      renderAll();
      jumpToJdPerson(finishedPersonId);
      showToast(`Đã cập nhật chức danh "${finalTitle}" & JD chuẩn cho ${p.name}!`);
    }

    // =========================================================================
    // IMPORT EXTERNAL JD TEMPLATES (REPLACE SINGLE OR BULK JDs)
    // =========================================================================
    let tempExternalJdRows = [];

    function openExternalJdModal(personId = '') {
      if (!requireAdminAccess()) return;
      tempExternalJdRows = [];
      document.getElementById('ext-jd-target-person-id').value = personId || '';
      document.getElementById('ext-jd-raw-textarea').value = '';
      document.getElementById('ext-jd-parsed-func').value = '';
      document.getElementById('ext-jd-parsed-duties').value = '';
      document.getElementById('ext-jd-parsed-auth').value = '';
      document.getElementById('ext-jd-excel-preview-box').classList.add('hidden');
      document.getElementById('ext-jd-text-box').classList.remove('hidden');

      const titleEl = document.getElementById('ext-jd-modal-title');
      const subEl = document.getElementById('ext-jd-modal-subtitle');
      const singleFields = document.getElementById('ext-jd-single-fields');

      if (personId) {
        const p = appState.personnel.find(x => x.id === personId);
        titleEl.textContent = `Nạp JD từ File Ngoài Thay Thế cho: ${p ? p.title + ' (' + p.name + ')' : ''}`;
        subEl.textContent = 'Chọn file Word (.docx), PDF, Text hoặc Excel để thay thế trực tiếp Chức năng, Nhiệm vụ & Quyền hạn của vị trí này.';
        singleFields.classList.remove('hidden');
        if (p) {
          document.getElementById('ext-jd-parsed-func').value = p.jdFunc || '';
          document.getElementById('ext-jd-parsed-duties').value = p.jdDuties || '';
          document.getElementById('ext-jd-parsed-auth').value = p.jdAuth || '';
        }
      } else {
        titleEl.textContent = 'Nạp Mẫu JD từ Bên Ngoài (Thay thế hàng loạt các JD đã nạp)';
        subEl.textContent = 'Tải file Excel (.xlsx/.csv) nhiều chức danh hoặc file Word/PDF mô tả JD để ghi đè thay thế các JD hiện có.';
        singleFields.classList.remove('hidden');
      }
      openModal('import-external-jd-modal');
    }

    function clearExternalJdExcelPreview() {
      tempExternalJdRows = [];
      document.getElementById('ext-jd-excel-preview-box').classList.add('hidden');
    }

    async function handleExternalJdFileUpload(event) {
      const file = event.target.files?.[0];
      if (!file) return;
      const lower = file.name.toLowerCase();

      try {
        if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
          await ensureXlsxLoaded();
          const buf = await file.arrayBuffer();
          const wb = XLSX.read(buf, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

          tempExternalJdRows = rows.map(r => {
            const keys = Object.keys(r);
            const roleKey = keys.find(k => /chức danh|vị trí|role|title|họ tên|name/i.test(k)) || keys[0];
            const funcKey = keys.find(k => /chức năng|function/i.test(k)) || keys[1];
            const dutyKey = keys.find(k => /nhiệm vụ|trách nhiệm|duties|responsibilit/i.test(k)) || keys[2];
            const authKey = keys.find(k => /quyền hạn|authority|quyền/i.test(k)) || keys[3];
            return {
              target: String(r[roleKey] || '').trim(),
              func: String(r[funcKey] || '').trim(),
              duties: String(r[dutyKey] || '').trim(),
              auth: String(r[authKey] || '').trim()
            };
          }).filter(x => x.target && (x.func || x.duties || x.auth));

          if (!tempExternalJdRows.length) {
            showToast('Không tìm thấy dòng JD hợp lệ trong file Excel.', true);
          } else {
            document.getElementById('ext-jd-excel-preview-box').classList.remove('hidden');
            document.getElementById('ext-jd-excel-count').textContent = `Đã đọc ${tempExternalJdRows.length} mẫu JD từ file "${file.name}" (sẽ thay thế JD trùng chức danh/họ tên)`;
            document.getElementById('ext-jd-excel-tbody').innerHTML = tempExternalJdRows.map(r => `
              <tr>
                <td class="py-1.5 px-2.5 font-bold text-slate-900">${escapeHtml(r.target)}</td>
                <td class="py-1.5 px-2.5 line-clamp-2">${escapeHtml(r.func)}</td>
                <td class="py-1.5 px-2.5 whitespace-pre-line">${escapeHtml(r.duties.slice(0, 120))}${r.duties.length > 120 ? '...' : ''}</td>
                <td class="py-1.5 px-2.5 whitespace-pre-line">${escapeHtml(r.auth.slice(0, 100))}${r.auth.length > 100 ? '...' : ''}</td>
              </tr>
            `).join('');

            const personId = document.getElementById('ext-jd-target-person-id').value;
            if (personId && tempExternalJdRows[0]) {
              const p = appState.personnel.find(x => x.id === personId);
              const matched = tempExternalJdRows.find(r => p && (normalizeVNName(r.target).includes(normalizeVNName(p.title)) || normalizeVNName(p.title).includes(normalizeVNName(r.target)) || normalizeVNName(r.target) === normalizeVNName(p.name))) || tempExternalJdRows[0];
              document.getElementById('ext-jd-parsed-func').value = matched.func;
              document.getElementById('ext-jd-parsed-duties').value = matched.duties;
              document.getElementById('ext-jd-parsed-auth').value = matched.auth;
            }
            showToast(`Đã đọc ${tempExternalJdRows.length} mẫu JD từ Excel!`);
          }
        } else {
          let text = '';
          if (lower.endsWith('.docx')) {
            await ensureMammothLoaded();
            const buf = await file.arrayBuffer();
            const res = await mammoth.extractRawText({ arrayBuffer: buf });
            text = res.value;
          } else if (lower.endsWith('.pdf') && typeof pdfjsLib !== 'undefined') {
            const buf = await file.arrayBuffer();
            const doc = await pdfjsLib.getDocument({ data: buf }).promise;
            for (let i = 1; i <= doc.numPages; i++) {
              const page = await doc.getPage(i);
              const tc = await page.getTextContent();
              text += tc.items.map(it => it.str).join(' ') + '\n';
            }
          } else {
            text = await file.text();
          }
          document.getElementById('ext-jd-raw-textarea').value = text;
          parseTextIntoThreeJdFields();
          showToast(`Đã đọc xong nội dung JD từ file "${file.name}"!`);
        }
      } catch (err) {
        showToast('Lỗi đọc file JD: ' + err.message, true);
      }
      event.target.value = '';
    }

    function parseTextIntoThreeJdFields() {
      const raw = document.getElementById('ext-jd-raw-textarea').value.trim();
      if (!raw) return;

      const funcMatch = raw.match(/(?:1\.|I\.|•)?\s*(?:chức năng|function|mục tiêu công việc)[^:\n]*[:\n]+([\s\S]*?)(?=(?:2\.|II\.|•)?\s*(?:nhiệm vụ|trách nhiệm|duties|responsibilit)|$)/i);
      const dutyMatch = raw.match(/(?:2\.|II\.|•)?\s*(?:nhiệm vụ(?:\s*&\s*trách nhiệm)?|trách nhiệm|duties|responsibilit)[^:\n]*[:\n]+([\s\S]*?)(?=(?:3\.|III\.|•)?\s*(?:quyền hạn|authority|quyền)|$)/i);
      const authMatch = raw.match(/(?:3\.|III\.|•)?\s*(?:quyền hạn|authority|quyền)[^:\n]*[:\n]+([\s\S]*?)(?=(?:4\.|IV\.|•)?\s*(?:yêu cầu|báo cáo|kpi|tiêu chuẩn)|$)/i);

      if (funcMatch || dutyMatch || authMatch) {
        if (funcMatch) document.getElementById('ext-jd-parsed-func').value = funcMatch[1].trim();
        if (dutyMatch) document.getElementById('ext-jd-parsed-duties').value = dutyMatch[1].trim();
        if (authMatch) document.getElementById('ext-jd-parsed-auth').value = authMatch[1].trim();
      } else {
        const lines = raw.split(/\n+/).map(l => l.trim()).filter(Boolean);
        document.getElementById('ext-jd-parsed-func').value = lines[0] || '';
        document.getElementById('ext-jd-parsed-duties').value = lines.slice(1).join('\n');
      }
    }

    async function aiParseExternalJdDocument() {
      const raw = document.getElementById('ext-jd-raw-textarea').value.trim();
      if (!raw) return showToast('Vui lòng tải file Word/PDF hoặc dán nội dung JD trước!', true);
      try {
        showAiProgress('AI đang bóc tách các mẫu JD...', 'Tự động nhận diện chức danh, chức năng, nhiệm vụ và quyền hạn');
        const prompt = `Phân tích tài liệu Mô tả công việc (JD) dưới đây và bóc tách thành từng chức danh riêng biệt.
Nội dung tài liệu:
${raw.slice(0, 8000)}

Trả về JSON array thuần túy:
[{"target":"Tên chức danh","func":"1. Chức năng chính","duties":"2. Nhiệm vụ & Trách nhiệm (gạch đầu dòng - )","auth":"3. Quyền hạn (gạch đầu dòng - )"}]`;

        const res = await callGeminiAPI(prompt);
        const list = safeParseJSON(res);
        hideAiProgress();

        if (!Array.isArray(list) || !list.length) {
          return showToast('Không bóc tách được chức danh nào từ văn bản.', true);
        }

        tempExternalJdRows = list.map(it => ({
          target: (it.target || '').trim(),
          func: (it.func || '').trim(),
          duties: (it.duties || '').trim(),
          auth: (it.auth || '').trim()
        }));

        document.getElementById('ext-jd-excel-preview-box').classList.remove('hidden');
        document.getElementById('ext-jd-excel-count').textContent = `AI đã tách được ${tempExternalJdRows.length} mẫu JD (sẽ thay thế JD tương ứng)`;
        document.getElementById('ext-jd-excel-tbody').innerHTML = tempExternalJdRows.map(r => `
          <tr>
            <td class="py-1.5 px-2.5 font-bold text-slate-900">${escapeHtml(r.target)}</td>
            <td class="py-1.5 px-2.5">${escapeHtml(r.func)}</td>
            <td class="py-1.5 px-2.5 whitespace-pre-line">${escapeHtml(r.duties)}</td>
            <td class="py-1.5 px-2.5 whitespace-pre-line">${escapeHtml(r.auth)}</td>
          </tr>
        `).join('');

        if (tempExternalJdRows[0]) {
          document.getElementById('ext-jd-parsed-func').value = tempExternalJdRows[0].func;
          document.getElementById('ext-jd-parsed-duties').value = tempExternalJdRows[0].duties;
          document.getElementById('ext-jd-parsed-auth').value = tempExternalJdRows[0].auth;
        }
        showToast(`AI đã bóc tách thành công ${tempExternalJdRows.length} mẫu JD!`);
      } catch (err) {
        hideAiProgress();
        parseTextIntoThreeJdFields();
        showToast('AI không khả dụng, đã tự động tách 3 mục Chức năng / Nhiệm vụ / Quyền hạn!');
      }
    }

    function saveExternalRoleToLibrary(title, func, duties, auth) {
      if (!title) return;
      const norm = normalizeVNName(title);
      let found = false;
      appState.roleGroups.forEach(g => {
        g.roles.forEach(r => {
          if (normalizeVNName(r.title) === norm) {
            if (func) r.func = func;
            if (duties) r.duties = duties;
            if (auth) r.auth = auth;
            found = true;
          }
        });
      });
      if (!found && appState.roleGroups[2]) {
        appState.roleGroups[2].roles.unshift({
          title,
          func: func || '',
          duties: duties || '',
          auth: auth || '',
          req: 'Theo tiêu chuẩn dự án',
          kpi: 'Hoàn thành 100% nhiệm vụ'
        });
      }
    }

    function applyExternalJdImport() {
      if (!requireAdminAccess()) return;
      const personId = document.getElementById('ext-jd-target-person-id').value;
      const saveToLib = document.getElementById('ext-jd-save-to-library')?.checked;

      if (personId) {
        const p = appState.personnel.find(x => x.id === personId);
        if (!p) return;
        const func = document.getElementById('ext-jd-parsed-func').value.trim();
        const duties = document.getElementById('ext-jd-parsed-duties').value.trim();
        const auth = document.getElementById('ext-jd-parsed-auth').value.trim();

        p.jdFunc = func;
        p.jdDuties = duties;
        p.jdAuth = auth;
        if (saveToLib) saveExternalRoleToLibrary(p.title, func, duties, auth);

        saveToIndexedDB();
        renderAll();
        closeModal('import-external-jd-modal');
        showToast(`Đã thay thế thành công JD từ file ngoài cho ${p.title} (${p.name})!`);
        return;
      }

      if (tempExternalJdRows.length > 0) {
        let replacedCount = 0;
        tempExternalJdRows.forEach(row => {
          const normTarget = normalizeVNName(row.target);
          if (!normTarget) return;
          if (saveToLib) saveExternalRoleToLibrary(row.target, row.func, row.duties, row.auth);

          appState.personnel.forEach(p => {
            const normTitle = normalizeVNName(p.title);
            const normName = normalizeVNName(p.name);
            if (
              normTitle === normTarget ||
              normName === normTarget ||
              (normTarget.length >= 4 && (normTitle.includes(normTarget) || normTarget.includes(normTitle)))
            ) {
              if (row.func) p.jdFunc = row.func;
              if (row.duties) p.jdDuties = row.duties;
              if (row.auth) p.jdAuth = row.auth;
              replacedCount++;
            }
          });
        });

        saveToIndexedDB();
        renderAll();
        closeModal('import-external-jd-modal');
        showToast(`Đã nạp ${tempExternalJdRows.length} mẫu JD ngoài & thay thế cho ${replacedCount} nhân sự trên sơ đồ!`);
        return;
      }

      const func = document.getElementById('ext-jd-parsed-func').value.trim();
      const duties = document.getElementById('ext-jd-parsed-duties').value.trim();
      const auth = document.getElementById('ext-jd-parsed-auth').value.trim();
      if (!func && !duties && !auth) {
        return showToast('Vui lòng chọn file JD hoặc nhập nội dung trước khi áp dụng!', true);
      }
      if (appState.personnel[0]) {
        appState.personnel[0].jdFunc = func;
        appState.personnel[0].jdDuties = duties;
        appState.personnel[0].jdAuth = auth;
      }
      saveToIndexedDB();
      renderAll();
      closeModal('import-external-jd-modal');
      showToast('Đã áp dụng mẫu JD từ bên ngoài!');
    }

    async function downloadExternalJdTemplateExcel() {
      await ensureXlsxLoaded();
      const rows = [
        ['Chức danh / Họ tên', '1. Chức năng', '2. Nhiệm vụ & Trách nhiệm', '3. Quyền hạn'],
        ['PROJECT MANAGER', 'Điều hành toàn diện dự án về tiến độ, chất lượng, an toàn, chi phí và đối ngoại với CĐT/TVGS.', '- Phê duyệt kế hoạch tổng thể, ngân sách dự án.\n- Chủ trì họp giao ban tuần với CĐT và TVGS.', '- Toàn quyền điều hành nhân sự, tài chính và ký kết văn bản dự án.'],
        ['QA.QC Engineer', 'Kiểm soát chất lượng vật tư đầu vào, quy trình thi công và hồ sơ nghiệm thu theo ITP.', '- Kiểm tra vật tư nhập kho (MIR), lấy mẫu thí nghiệm.\n- Mời TVGS nghiệm thu công việc (RFI) và quản lý NCR.', '- Từ chối vật tư không đạt chuẩn và tạm dừng hạng mục lỗi chất lượng.'],
        ['HSSE Supervisor', 'Giám sát trực tiếp việc tuân thủ an toàn lao động, VSMT và PCCC tại hiện trường.', '- Tuần tra hiện trường hàng ngày, kiểm tra giàn giáo, thiết bị nâng, PTW.\n- Huấn luyện Toolbox Meeting đầu ca.', '- Đình chỉ ngay công việc mất an toàn nghiêm trọng tại hiện trường.']
      ];
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [{ wch: 24 }, { wch: 36 }, { wch: 48 }, { wch: 38 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Mau_Nap_JD');
      XLSX.writeFile(wb, 'Mau_Nap_JD_Ben_Ngoai.xlsx');
    }

    // =========================================================================
    // FOLDER 5: QUY TRÌNH PHỐI HỢP
    // =========================================================================
    function renderProcessesFolder() {
      const container = document.getElementById('process-list-container');
      if (!container) return;
      container.innerHTML = appState.processes.map((pr, idx) => `
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 flex-1 min-w-[200px]">
              <span class="px-2 py-0.5 rounded-lg bg-purple-100 text-purple-800 text-xs font-extrabold shrink-0">${escapeHtml(pr.code)}</span>
              <textarea rows="2" onchange="updateProcess(${idx}, 'name', this.value)" class="flex-1 font-bold text-xs text-slate-900 border border-transparent focus:border-purple-500 focus:outline-none rounded-lg p-1 resize-none">${escapeHtml(pr.name)}</textarea>
            </div>
            <div class="admin-only flex items-center gap-1 shrink-0">
              <button onclick="translateSingleProcessToBilingual(${idx}, 'en')" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-[10px] font-semibold" title="Chuyển quy trình này sang Song ngữ Việt - Anh">
                <i data-lucide="languages" class="w-3 h-3"></i> Việt – Anh
              </button>
              <button onclick="translateSingleProcessToBilingual(${idx}, 'zh')" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[10px] font-semibold" title="Chuyển quy trình này sang Song ngữ Việt - Trung">
                <i data-lucide="languages" class="w-3 h-3"></i> Việt – Trung
              </button>
              <button onclick="deleteProcess(${idx})" class="text-slate-400 hover:text-rose-600 p-1"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </div>
          </div>
          <div class="text-xs">
            <label class="text-[11px] font-semibold text-slate-500">Bộ phận chủ trì:</label>
            <input type="text" value="${escapeHtml(pr.owner)}" onchange="updateProcess(${idx}, 'owner', this.value)" class="w-full mt-0.5 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-purple-800" />
          </div>
          <div class="text-xs">
            <label class="text-[11px] font-semibold text-slate-500">Các bước phối hợp thực hiện:</label>
            <textarea rows="4" onchange="updateProcess(${idx}, 'steps', this.value)" class="w-full mt-0.5 p-2 rounded-xl border border-slate-200 text-xs leading-relaxed">${escapeHtml(pr.steps)}</textarea>
          </div>
        </div>
      `).join('');
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function buildOfflineProcessBilingualFallback(pr, targetLang) {
      const isEn = targetLang === 'en';
      const tag = isEn ? '[EN]' : '[中文]';
      const dict = {
        'QT-01': {
          enName: '[EN] Method Statement (MOS) & Shop Drawing Submission and Approval Procedure',
          enSteps: '[EN] 1. Prepare Shop Drawings & Method Statement (MOS) → 2. Internal review by QA/QC, QS & HSSE → 3. Site Manager approval → 4. Submit to Engineer/Employer for approval → 5. Issue Approved for Construction (AFC).',
          zhName: '[中文] 施工方案（MOS）与深化设计图纸（Shop Drawing）报审流程',
          zhSteps: '[中文] 1. 编制深化设计图纸及施工方案（MOS）→ 2. QA/QC、QS 及 HSSE 内部会审 → 3. 现场经理审批 → 4. 报送监理/业主审批 → 5. 签发受控施工图（AFC）下发现场。'
        },
        'QT-02': {
          enName: '[EN] Material Approval Request (MAR) & Material Inspection Request (MIR) Procedure',
          enSteps: '[EN] 1. Submit material samples & mill/test certificates CO/CQ (MAR) → 2. Deliver materials to site laydown/warehouse → 3. Visual check & lab sampling per ITP → 4. Joint inspection with Engineer (MIR) → 5. Log & release for use.',
          zhName: '[中文] 材料报审（MAR）与进场材料报验（MIR）流程',
          zhSteps: '[中文] 1. 提交材料样品及质保书 CO/CQ（MAR）→ 2. 材料运抵现场库房或堆场 → 3. 按检验与试验计划（ITP）外观检查及取样送检 → 4. 报请监理联合进场验收（MIR）→ 5. 登记台账并放行使用。'
        },
        'QT-03': {
          enName: '[EN] Request for Inspection (RFI) & Non-Conformance Report (NCR) Closure Procedure',
          enSteps: '[EN] 1. Site Supervisor & trade team complete work → 2. Pre-inspection by QA/QC → 3. Submit Request for Inspection (RFI) to Engineer → 4. Joint site inspection & sign-off → 5. Raise & close NCR corrective actions.',
          zhName: '[中文] 工序报验（RFI）与不合格项报告（NCR）闭环流程',
          zhSteps: '[中文] 1. 现场工程师及施工班组完成工序 → 2. QA/QC 进行内部预检 → 3. 向监理提交工序报验单（RFI）→ 4. 现场联合验收并签字确认 → 5. 发起并闭环不合格项（NCR）纠正措施。'
        },
        'QT-04': {
          enName: '[EN] HSSE Control, Job Safety Analysis (JSA) & Permit to Work (PTW) Procedure',
          enSteps: '[EN] 1. Site HSSE induction training → 2. Job Safety Analysis (JSA) & Permit to Work (PTW) approval → 3. Pre-shift Toolbox Talk → 4. Daily HSSE patrol & PTW compliance check → 5. Incident reporting & corrective action.',
          zhName: '[中文] HSSE 管控、工作安全分析（JSA）与作业许可（PTW）流程',
          zhSteps: '[中文] 1. 进场安全教育培训 → 2. 开展工作安全分析（JSA）并审批作业许可证（PTW）→ 3. 班前安全交底会（Toolbox Talk）→ 4. 日常 HSSE 巡查与 PTW 合规核查 → 5. 隐患/事件上报与整改闭环。'
        },
        'QT-05': {
          enName: '[EN] 3-Week Rolling Schedule Control & Weekly Site Progress Coordination Procedure',
          enSteps: '[EN] 1. Record weekly actual progress & productivity → 2. Issue 3-week rolling look-ahead plan → 3. Conduct weekly coordination meeting with leads & subcontractors → 4. Agree & track recovery schedule.',
          zhName: '[中文] 三周滚动进度计划管控与现场周协调会流程',
          zhSteps: '[中文] 1. 统计每周实际完成工程量与工效 → 2. 编制未来三周滚动施工计划 → 3. 召开各部门及分包商周协调会 → 4. 确认并跟踪进度纠偏与赶工计划。'
        },
        'QT-06': {
          enName: '[EN] Quantity Measurement, Variation Order (VO) & Interim Payment Certificate (IPC) Procedure',
          enSteps: '[EN] 1. Consolidate signed RFI/work records → 2. Measure completed work & Variation Orders (VO) → 3. Reconcile quantities with Engineer/Employer → 4. Submit Interim Payment Certificate (IPC) & settle subcontractor claims.',
          zhName: '[中文] 工程量计量、变更签证（VO）与中期支付证书（IPC）流程',
          zhSteps: '[中文] 1. 汇总已签署的工序验收单据 → 2. 计量已完成工程量及变更签证（VO）→ 3. 与监理/业主核对工程量及单价 → 4. 提交中期支付证书（IPC）并办理分包计量结算。'
        }
      };

      const item = dict[pr.code] || {
        enName: `[EN] Site Inter-Departmental Coordination Procedure (${pr.code})`,
        enSteps: `[EN] 1. Prepare technical proposal → 2. Technical & safety review → 3. Site Manager approval → 4. Site execution & inspection sign-off.`,
        zhName: `[中文] 施工现场各部门协同工作流程 (${pr.code})`,
        zhSteps: `[中文] 1. 编制技术方案与申请 → 2. 技术与安全会审 → 3. 现场经理审批 → 4. 现场组织实施与验收。`
      };

      const appendIfNeeded = (orig, sub) => {
        const cleanOrig = (orig || '').trim();
        if (!cleanOrig) return sub;
        if (cleanOrig.includes(tag)) return cleanOrig;
        return `${cleanOrig}\n${sub}`;
      };

      return {
        name: appendIfNeeded(pr.name, isEn ? item.enName : item.zhName),
        steps: appendIfNeeded(pr.steps, isEn ? item.enSteps : item.zhSteps)
      };
    }

    async function translateSingleProcessToBilingual(idx, targetLang) {
      if (!requireAdminAccess()) return;
      const pr = appState.processes[idx];
      if (!pr) return;
      const langLabel = targetLang === 'en' ? 'Song ngữ Việt – Anh' : 'Song ngữ Việt – Trung';
      const targetDesc = targetLang === 'en'
        ? 'Tiếng Anh chuyên ngành xây dựng (English)'
        : 'Tiếng Trung giản thể chuyên ngành xây dựng (简体中文)';
      const tag = targetLang === 'en' ? '[EN]' : '[中文]';

      try {
        showAiProgress(`Đang chuyển đổi ${langLabel}...`, `Quy trình: ${pr.code}`);
        const prompt = `Bạn là chuyên gia biên dịch hồ sơ quản lý dự án xây dựng. Hãy chuyển đổi Quy trình phối hợp công trường dưới đây sang định dạng **${langLabel}** (giữ nguyên toàn bộ nội dung Tiếng Việt gốc ở trên, xuống dòng bổ sung bản dịch ${targetDesc} tương ứng ở dưới với tiền tố ${tag}).
Mã: ${pr.code}
Tên quy trình: ${pr.name}
Bộ phận chủ trì: ${pr.owner}
Các bước thực hiện: ${pr.steps}

Trả về JSON object thuần túy:
{"name":"Tên quy trình song ngữ","owner":"Bộ phận chủ trì song ngữ","steps":"Các bước thực hiện song ngữ"}`;

        const raw = await callGeminiAPI(prompt);
        const parsed = safeParseJSON(raw);
        if (parsed.name) pr.name = parsed.name;
        if (parsed.owner) pr.owner = parsed.owner;
        if (parsed.steps) pr.steps = parsed.steps;

        hideAiProgress();
        saveToIndexedDB();
        renderProcessesFolder();
        showToast(`Đã chuyển đổi thành công ${langLabel} cho ${pr.code}!`);
      } catch (err) {
        hideAiProgress();
        const fb = buildOfflineProcessBilingualFallback(pr, targetLang);
        pr.name = fb.name;
        pr.steps = fb.steps;
        saveToIndexedDB();
        renderProcessesFolder();
        showToast(`Đã chuyển sang ${langLabel} (Chế độ Offline) cho ${pr.code}!`);
      }
    }

    async function bulkTranslateProcessesToBilingual(targetLang) {
      if (!requireAdminAccess()) return;
      if (!appState.processes.length) return showToast('Chưa có quy trình phối hợp nào!', true);
      const langLabel = targetLang === 'en' ? 'Song ngữ Việt – Anh' : 'Song ngữ Việt – Trung';
      const targetDesc = targetLang === 'en'
        ? 'Tiếng Anh chuyên ngành xây dựng (English)'
        : 'Tiếng Trung giản thể chuyên ngành xây dựng (简体中文)';
      const tag = targetLang === 'en' ? '[EN]' : '[中文]';

      try {
        showAiProgress(`AI đang chuyển đổi toàn bộ Quy trình sang ${langLabel}...`, `Đang xử lý ${appState.processes.length} quy trình công trường`);
        const payload = appState.processes.map(pr => (
          `ID: ${pr.id} | Mã: ${pr.code}\n[NAME]: ${pr.name}\n[OWNER]: ${pr.owner}\n[STEPS]: ${pr.steps}`
        )).join('\n---\n');

        const prompt = `Bạn là chuyên gia biên dịch hồ sơ quản lý dự án xây dựng. Hãy chuyển đổi toàn bộ danh sách Quy trình phối hợp công trường dưới đây sang định dạng **${langLabel}** (giữ nguyên toàn bộ nội dung Tiếng Việt gốc ở trên, xuống dòng bổ sung bản dịch ${targetDesc} tương ứng ở dưới với tiền tố ${tag}).

${payload}

Trả về JSON array thuần túy:
[{"id":"ID tương ứng","name":"Tên quy trình song ngữ","owner":"Bộ phận chủ trì song ngữ","steps":"Các bước thực hiện song ngữ"}]`;

        const raw = await callGeminiAPI(prompt);
        const resList = safeParseJSON(raw);
        if (Array.isArray(resList)) {
          resList.forEach(item => {
            const pr = appState.processes.find(x => x.id === item.id);
            if (pr) {
              if (item.name) pr.name = item.name;
              if (item.owner) pr.owner = item.owner;
              if (item.steps) pr.steps = item.steps;
            }
          });
        }
        hideAiProgress();
        saveToIndexedDB();
        renderProcessesFolder();
        showToast(`Đã chuyển đổi toàn bộ ${appState.processes.length} quy trình sang ${langLabel}!`);
      } catch (err) {
        hideAiProgress();
        appState.processes.forEach(pr => {
          const fb = buildOfflineProcessBilingualFallback(pr, targetLang);
          pr.name = fb.name;
          pr.steps = fb.steps;
        });
        saveToIndexedDB();
        renderProcessesFolder();
        showToast(`Đã chuyển đổi toàn bộ Quy trình sang ${langLabel} (Chế độ Offline)!`);
      }
    }

    function addNewProcess() {
      if (!requireAdminAccess()) return;
      const num = appState.processes.length + 1;
      appState.processes.push({
        id: 'proc-' + Date.now(),
        code: `QT-0${num}`,
        name: 'Quy trình phối hợp mới tại công trường',
        owner: appState.departments[0]?.name || 'Ban Chỉ huy Công trường',
        steps: '1. Lập hồ sơ đề xuất → 2. Kiểm tra kỹ thuật & an toàn → 3. Phê duyệt → 4. Triển khai & nghiệm thu.'
      });
      saveToIndexedDB();
      renderSyncBadges();
      renderProcessesFolder();
    }

    function updateProcess(idx, field, val) {
      if (!requireAdminAccess()) return;
      if (appState.processes[idx]) {
        appState.processes[idx][field] = val;
        saveToIndexedDB();
      }
    }

    function deleteProcess(idx) {
      if (!requireAdminAccess()) return;
      appState.processes.splice(idx, 1);
      saveToIndexedDB();
      renderSyncBadges();
      renderProcessesFolder();
    }

    function syncProcessesToRaci() {
      if (!requireAdminAccess()) return;
      let added = 0;
      appState.processes.forEach(pr => {
        if (!appState.raciTasks.some(t => t.name === pr.name)) {
          appState.raciTasks.push({
            id: 'raci-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            group: pr.code,
            name: pr.name,
            assignments: {}
          });
          added++;
        }
      });
      fillOfflineRaciDefaults(true);
      saveToIndexedDB();
      renderSyncBadges();
      showToast(`Đã đồng bộ ${added} quy trình sang Ma trận RACI!`);
    }

    // =========================================================================
    // FOLDER 6: MA TRẬN RACI / OBS
    // =========================================================================
    function initDefaultRaciTasks() {
      appState.raciTasks = [
        { id: 'rt-1', group: 'QT-01', name: 'Lập và trình duyệt Biện pháp thi công (MOS)', assignments: {} },
        { id: 'rt-2', group: 'QT-01', name: 'Triển khai và phê duyệt bản vẽ Shopdrawing', assignments: {} },
        { id: 'rt-3', group: 'QT-02', name: 'Trình duyệt mẫu vật tư (MAR) & Nghiệm thu đầu vào (MIR)', assignments: {} },
        { id: 'rt-4', group: 'QT-03', name: 'Thi công lắp dựng kết cấu & hoàn thiện hiện trường', assignments: {} },
        { id: 'rt-5', group: 'QT-03', name: 'Nghiệm thu công việc xây dựng (RFI) & Xử lý lỗi (NCR)', assignments: {} },
        { id: 'rt-6', group: 'QT-04', name: 'Kiểm soát An toàn lao động & Cấp phép làm việc (PTW)', assignments: {} },
        { id: 'rt-7', group: 'QT-05', name: 'Lập và kiểm soát Tiến độ thi công 3 tuần', assignments: {} },
        { id: 'rt-8', group: 'QT-06', name: 'Đo bóc khối lượng, Phát sinh (VO) & Thanh toán (IPC)', assignments: {} }
      ];
      fillOfflineRaciDefaults(true);
    }

    function getRaciColumns() {
      if (appState.raciColMode === 'role') {
        return Array.from(new Set(appState.personnel.map(p => p.title))).filter(Boolean);
      }
      return Array.from(new Set([
        ...appState.departments.map(d => d.name),
        ...appState.personnel.map(p => p.department)
      ])).filter(Boolean);
    }

    function setRaciViewMode(mode) {
      appState.raciViewMode = mode;
      document.getElementById('raci-matrix-wrapper').classList.toggle('hidden', mode !== 'matrix');
      document.getElementById('raci-obs-wrapper').classList.toggle('hidden', mode !== 'obs');
      document.getElementById('btn-raci-view-matrix').className = mode === 'matrix' ? 'px-3 py-1 rounded-lg bg-white text-slate-900 shadow-sm' : 'px-3 py-1 rounded-lg text-slate-600';
      document.getElementById('btn-raci-view-obs').className = mode === 'obs' ? 'px-3 py-1 rounded-lg bg-white text-slate-900 shadow-sm' : 'px-3 py-1 rounded-lg text-slate-600';
      renderRaciMatrix();
    }

    function setRaciColMode(mode) {
      appState.raciColMode = mode;
      document.getElementById('btn-raci-col-dept').className = mode === 'dept' ? 'px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold' : 'px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-semibold';
      document.getElementById('btn-raci-col-role').className = mode === 'role' ? 'px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold' : 'px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-semibold';
      renderRaciMatrix();
    }

    function cycleRaciCell(taskId, colName) {
      if (!requireAdminAccess()) return;
      const task = appState.raciTasks.find(t => t.id === taskId);
      if (!task) return;
      if (!task.assignments) task.assignments = {};
      const order = ['', 'R', 'A', 'C', 'I'];
      const cur = task.assignments[colName] || '';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      task.assignments[colName] = next;
      saveToIndexedDB();
      renderRaciMatrix();
    }

    function fillOfflineRaciDefaults(silent = false) {
      if (!silent && !requireAdminAccess()) return;
      const cols = getRaciColumns();
      const bchCol = cols.find(c => /ban chỉ huy|project manager|site manager/i.test(c)) || cols[0];
      appState.raciTasks.forEach(t => {
        if (!t.assignments) t.assignments = {};
        if (bchCol && !Object.values(t.assignments).includes('A')) {
          t.assignments[bchCol] = 'A';
        }
        cols.forEach(c => {
          if (c === bchCol) return;
          if (!t.assignments[c]) {
            if (/mos|shop|biện pháp/i.test(t.name) && /tech|shop|mos/i.test(c)) t.assignments[c] = 'R';
            else if (/mar|mir|rfi|ncr|nghiệm thu|khối lượng|ipc/i.test(t.name) && /qa|qc|qs/i.test(c)) t.assignments[c] = 'R';
            else if (/an toàn|ptw|hsse/i.test(t.name) && /hsse/i.test(c)) t.assignments[c] = 'R';
            else if (/thi công|lắp dựng/i.test(t.name) && /csa|mepf|surveyor/i.test(c)) t.assignments[c] = 'R';
            else t.assignments[c] = 'I';
          }
        });
      });
      saveToIndexedDB();
      renderRaciMatrix();
      if (!silent) showToast('Đã điền phân quyền RACI chuẩn theo từng bộ phận!');
    }

    async function aiSuggestRaciMatrix() {
      if (!requireAdminAccess()) return;
      const cols = getRaciColumns();
      if (!cols.length || !appState.raciTasks.length) return;
      try {
        showAiProgress('AI đang phân quyền Ma trận RACI...', 'Đảm bảo mỗi đầu việc có đúng 1 người phê duyệt (A)');
        const tasksStr = appState.raciTasks.map(t => `${t.id}: ${t.name}`).join('\n');
        const prompt = `Phân quyền Ma trận RACI cho dự án xây dựng.
Các cột bộ phận/chức danh: ${JSON.stringify(cols)}
Danh sách đầu việc:
${tasksStr}
Quy tắc: Mỗi dòng có đúng 1 chữ "A", ít nhất 1 chữ "R", các cột còn lại là "C" hoặc "I".
Trả về JSON object dạng: {"task_id": {"Ten_Cot": "R"|"A"|"C"|"I"}}`;

        const raw = await callGeminiAPI(prompt);
        const mapping = safeParseJSON(raw);
        appState.raciTasks.forEach(t => {
          if (mapping[t.id]) t.assignments = mapping[t.id];
        });
        hideAiProgress();
        saveToIndexedDB();
        renderRaciMatrix();
        showToast('AI đã đề xuất xong Ma trận RACI!');
      } catch (err) {
        hideAiProgress();
        fillOfflineRaciDefaults(true);
        showToast('Đã tự động điền RACI chuẩn (Offline)!');
      }
    }

    function renderRaciMatrix() {
      const cols = getRaciColumns();
      const thead = document.getElementById('raci-thead');
      const tbody = document.getElementById('raci-tbody');
      const summary = document.getElementById('raci-validation-summary');

      if (thead) {
        thead.innerHTML = `
          <tr class="bg-slate-100 border-b border-slate-200 text-[11px] font-bold text-slate-700">
            <th class="py-2.5 px-3 w-12">#</th>
            <th class="py-2.5 px-3 min-w-[230px]">Đầu việc / Quy trình</th>
            ${cols.map(c => `<th class="py-2.5 px-2 text-center min-w-[95px]">${escapeHtml(c)}</th>`).join('')}
            <th class="py-2.5 px-2 text-center w-24">Kiểm tra</th>
          </tr>
        `;
      }

      let validRows = 0;
      if (tbody) {
        tbody.innerHTML = appState.raciTasks.map((t, idx) => {
          const vals = cols.map(c => t.assignments?.[c] || '');
          const cntA = vals.filter(v => v === 'A').length;
          const cntR = vals.filter(v => v === 'R').length;
          const isOk = cntA === 1 && cntR >= 1;
          if (isOk) validRows++;

          const statusHtml = isOk
            ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Hợp lệ</span>`
            : `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">${cntA === 0 ? 'Thiếu A' : cntA > 1 ? 'Thừa A' : 'Thiếu R'}</span>`;

          return `
            <tr class="hover:bg-slate-50">
              <td class="py-2 px-3 text-slate-400 font-semibold">${idx + 1}</td>
              <td class="py-2 px-3">
                <div class="flex items-center justify-between gap-1">
                  <div>
                    <span class="text-[10px] font-bold text-purple-600">${escapeHtml(t.group || '')}</span>
                    <div class="font-semibold text-slate-800">${escapeHtml(t.name)}</div>
                  </div>
                  <button onclick="openRaciTaskModal('${t.id}')" class="admin-only text-slate-400 hover:text-blue-600 p-1"><i data-lucide="edit-2" class="w-3 h-3"></i></button>
                </div>
              </td>
              ${cols.map(c => {
                const v = t.assignments?.[c] || '';
                const badgeCls = v === 'R' ? 'bg-blue-600 text-white' : v === 'A' ? 'bg-rose-600 text-white' : v === 'C' ? 'bg-amber-400 text-slate-900' : v === 'I' ? 'bg-slate-200 text-slate-700' : 'bg-slate-50 text-slate-300 border border-dashed border-slate-200';
                return `
                  <td class="py-2 px-2 text-center">
                    <button onclick="cycleRaciCell('${t.id}', '${escapeHtml(c)}')" class="raci-cell w-8 h-8 rounded-xl font-extrabold text-xs ${badgeCls}">${v || '·'}</button>
                  </td>
                `;
              }).join('')}
              <td class="py-2 px-2 text-center">${statusHtml}</td>
            </tr>
          `;
        }).join('');
      }

      if (summary) {
        summary.innerHTML = `<span class="text-emerald-700">Hợp lệ: ${validRows}/${appState.raciTasks.length} đầu việc</span>`;
      }

      const obsWrap = document.getElementById('raci-obs-wrapper');
      if (obsWrap) {
        const depts = Array.from(new Set([...appState.departments.map(d => d.name), ...appState.personnel.map(p => p.department)])).filter(Boolean);
        obsWrap.innerHTML = depts.map((dept, idx) => {
          const members = appState.personnel.filter(p => p.department === dept);
          const leadTasks = appState.raciTasks.filter(t => t.assignments?.[dept] === 'A' || t.assignments?.[dept] === 'R');
          return `
            <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
              <div class="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <span class="text-[10px] font-bold uppercase text-blue-600">OBS-0${idx + 1}</span>
                  <h4 class="text-sm font-bold text-slate-900">${escapeHtml(dept)}</h4>
                </div>
                <span class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">${members.length} NS</span>
              </div>
              <div class="space-y-1 text-xs">
                ${members.map(m => `
                  <div class="flex items-center justify-between py-1 px-2 rounded-lg bg-slate-50">
                    <span class="font-semibold text-slate-800">${escapeHtml(m.name)}</span>
                    <span class="text-[11px] text-slate-500">${escapeHtml(m.title)}</span>
                  </div>
                `).join('') || '<div class="text-slate-400 italic">Chưa phân bổ nhân sự</div>'}
              </div>
              <div class="pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                Chủ trì / Thực hiện (A/R): <strong>${leadTasks.length}</strong> đầu việc
              </div>
            </div>
          `;
        }).join('');
      }
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function openRaciTaskModal(taskId = '') {
      if (!requireAdminAccess()) return;
      const task = appState.raciTasks.find(t => t.id === taskId);
      document.getElementById('raci-edit-task-id').value = task ? task.id : '';
      document.getElementById('raci-task-group').value = task ? (task.group || '') : 'QT-MỚI';
      document.getElementById('raci-task-name').value = task ? task.name : '';
      document.getElementById('btn-delete-raci-task').classList.toggle('hidden', !task);
      openModal('raci-task-modal');
    }

    function saveRaciTask() {
      if (!requireAdminAccess()) return;
      const id = document.getElementById('raci-edit-task-id').value;
      const group = document.getElementById('raci-task-group').value.trim();
      const name = document.getElementById('raci-task-name').value.trim();
      if (!name) return showToast('Vui lòng nhập tên công việc!', true);

      if (id) {
        const t = appState.raciTasks.find(x => x.id === id);
        if (t) { t.group = group; t.name = name; }
      } else {
        appState.raciTasks.push({ id: 'rt-' + Date.now(), group, name, assignments: {} });
      }
      saveToIndexedDB();
      renderSyncBadges();
      renderRaciMatrix();
      closeModal('raci-task-modal');
    }

    function deleteRaciTask() {
      if (!requireAdminAccess()) return;
      const id = document.getElementById('raci-edit-task-id').value;
      appState.raciTasks = appState.raciTasks.filter(t => t.id !== id);
      saveToIndexedDB();
      renderSyncBadges();
      renderRaciMatrix();
      closeModal('raci-task-modal');
    }

    // =========================================================================
    // FOLDER 7: CHỨC DANH & THƯ VIỆN JD MẪU (4 NHÓM CHUẨN)
    // =========================================================================
    function renderRolesLibrary() {
      const grid = document.getElementById('roles-library-grid');
      if (!grid) return;
      const banner = document.getElementById('role-selection-banner');
      const targetInfo = document.getElementById('role-selection-target-info');
      const targetPerson = selectingStandardJdForPersonId
        ? appState.personnel.find(x => x.id === selectingStandardJdForPersonId)
        : null;

      if (banner) {
        if (targetPerson) {
          banner.classList.remove('hidden');
          if (targetInfo) {
            targetInfo.innerHTML = `Nhân sự: <strong>${escapeHtml(targetPerson.name)}</strong> • Chức danh hiện tại: <strong class="text-blue-800">${escapeHtml(targetPerson.title)}</strong> (${escapeHtml(targetPerson.department)}) — Nhấn <strong>Chọn & Cập nhật JD</strong> ở chức danh phù hợp bên dưới.`;
          }
        } else {
          banner.classList.add('hidden');
        }
      }

      const q = normalizeVNName(document.getElementById('role-lib-search')?.value || '');
      const suggestedRole = targetPerson ? findMatchingTemplateRole(targetPerson.title) : null;

      grid.innerHTML = appState.roleGroups.map((grp, gIdx) => {
        const filteredRoles = grp.roles
          .map((r, rIdx) => ({ ...r, rIdx }))
          .filter(r => !q || normalizeVNName(r.title).includes(q));

        return `
          <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm flex flex-col justify-between space-y-3">
            <div class="space-y-2">
              <div class="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 class="text-xs font-extrabold text-slate-900">${escapeHtml(grp.groupName)}</h3>
                <span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[11px] font-bold">${filteredRoles.length}</span>
              </div>
              <div class="space-y-1.5 max-h-[460px] overflow-y-auto pr-1 custom-scrollbar">
                ${filteredRoles.map(r => {
                  const isSuggested = suggestedRole && normalizeVNName(suggestedRole.title) === normalizeVNName(r.title);
                  return `
                  <div class="group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl border ${isSuggested ? 'border-amber-400 bg-amber-50/80' : 'border-slate-200/80 bg-slate-50/70'} hover:bg-teal-50 hover:border-teal-300 transition">
                    <button type="button" onclick="openRoleJdModal(${gIdx}, ${r.rIdx})" class="flex-1 text-left text-xs font-medium text-slate-800 group-hover:text-teal-900 truncate" title="Xem chi tiết JD của ${escapeHtml(r.title)}">
                      ${escapeHtml(r.title)}
                      ${isSuggested ? '<span class="ml-1 px-1.5 py-0.2 rounded bg-amber-200 text-amber-900 text-[9px] font-bold">Gợi ý</span>' : ''}
                    </button>
                    ${targetPerson && isAdminAuthenticated ? `
                      <button type="button" onclick="applySelectedRoleTemplateToPerson(${gIdx}, ${r.rIdx})" class="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold shrink-0 shadow-sm transition">
                        Chọn & Cập nhật JD
                      </button>
                    ` : `
                      <button type="button" onclick="openRoleJdModal(${gIdx}, ${r.rIdx})" class="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-teal-700 shrink-0">JD</button>
                    `}
                  </div>
                `;
                }).join('')}
              </div>
            </div>

            <div class="admin-only flex items-center gap-1.5 pt-2 border-t border-slate-100">
              <input type="text" id="new-role-input-${gIdx}" placeholder="Thêm chức danh..." class="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-teal-500" />
              <button onclick="addCustomRoleToGroup(${gIdx})" class="w-8 h-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center justify-center shrink-0">+</button>
            </div>
          </div>
        `;
      }).join('');
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function addCustomRoleToGroup(gIdx) {
      if (!requireAdminAccess()) return;
      const inp = document.getElementById('new-role-input-' + gIdx);
      const title = inp?.value.trim();
      if (!title) return;
      appState.roleGroups[gIdx].roles.push({
        title,
        func: `Thực hiện chuyên môn nghiệp vụ của vị trí ${title} tại công trường.`,
        duties: `- Triển khai công việc theo kế hoạch của Ban chỉ huy công trường.\n- Kiểm soát chất lượng, an toàn và báo cáo định kỳ.`,
        auth: `- Đề xuất giải pháp kỹ thuật và phối hợp với các bộ phận liên quan.`,
        req: 'Tốt nghiệp chuyên ngành phù hợp.',
        kpi: 'Hoàn thành 100% nhiệm vụ được giao.'
      });
      inp.value = '';
      saveToIndexedDB();
      renderSyncBadges();
      renderRolesLibrary();
    }

    function openRoleJdModal(gIdx, rIdx) {
      currentEditingRole = { groupIdx: gIdx, roleIdx: rIdx };
      const grp = appState.roleGroups[gIdx];
      const role = grp.roles[rIdx];
      document.getElementById('role-modal-group').textContent = grp.groupName;
      document.getElementById('role-modal-title').textContent = role.title;
      document.getElementById('role-modal-func').value = role.func || '';
      document.getElementById('role-modal-duties').value = role.duties || '';
      document.getElementById('role-modal-auth').value = role.auth || '';
      document.getElementById('role-modal-req').value = role.req || '';
      document.getElementById('role-modal-kpi').value = role.kpi || '';

      ['role-modal-func', 'role-modal-duties', 'role-modal-auth', 'role-modal-req', 'role-modal-kpi'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.readOnly = !isAdminAuthenticated;
      });

      const applyBtn = document.getElementById('btn-apply-role-to-selected-person');
      if (applyBtn) {
        const targetPerson = selectingStandardJdForPersonId
          ? appState.personnel.find(x => x.id === selectingStandardJdForPersonId)
          : null;
        if (targetPerson && isAdminAuthenticated) {
          applyBtn.classList.remove('hidden');
          applyBtn.textContent = `Chọn chức danh này & Cập nhật JD cho ${targetPerson.name}`;
        } else {
          applyBtn.classList.add('hidden');
        }
      }
      openModal('role-jd-modal');
    }

    function applyCurrentRoleModalToSelectedPerson() {
      if (!requireAdminAccess()) return;
      const { groupIdx, roleIdx } = currentEditingRole;
      const role = appState.roleGroups[groupIdx]?.roles[roleIdx];
      if (!role) return;
      role.func = document.getElementById('role-modal-func').value;
      role.duties = document.getElementById('role-modal-duties').value;
      role.auth = document.getElementById('role-modal-auth').value;
      role.req = document.getElementById('role-modal-req').value;
      role.kpi = document.getElementById('role-modal-kpi').value;
      closeModal('role-jd-modal');
      applySelectedRoleTemplateToPerson(groupIdx, roleIdx, role.title);
    }

    function saveRoleJdTemplate(alsoAddToChart) {
      if (!requireAdminAccess()) return;
      const { groupIdx, roleIdx } = currentEditingRole;
      const role = appState.roleGroups[groupIdx].roles[roleIdx];
      role.func = document.getElementById('role-modal-func').value;
      role.duties = document.getElementById('role-modal-duties').value;
      role.auth = document.getElementById('role-modal-auth').value;
      role.req = document.getElementById('role-modal-req').value;
      role.kpi = document.getElementById('role-modal-kpi').value;

      appState.personnel.forEach(p => {
        if (normalizeVNName(p.title) === normalizeVNName(role.title)) {
          p.jdFunc = role.func;
          p.jdDuties = role.duties;
          p.jdAuth = role.auth;
        }
      });

      if (alsoAddToChart) {
        addPersonRow({
          title: role.title,
          department: appState.departments[0]?.name || 'Ban Chỉ huy Công trường',
          jdFunc: role.func,
          jdDuties: role.duties,
          jdAuth: role.auth
        });
      }

      saveToIndexedDB();
      renderAll();
      closeModal('role-jd-modal');
      showToast(alsoAddToChart ? `Đã lưu JD & thêm "${role.title}" vào Sơ đồ!` : `Đã cập nhật mẫu JD cho "${role.title}".`);
    }

    function resetDefaultRoleLibrary() {
      if (!requireAdminAccess()) return;
      appState.roleGroups = JSON.parse(JSON.stringify(DEFAULT_ROLE_GROUPS));
      saveToIndexedDB();
      renderSyncBadges();
      renderRolesLibrary();
      showToast('Đã khôi phục đầy đủ 4 nhóm chức danh & JD mẫu chuẩn!');
    }

    // =========================================================================
    // FOLDER 8: CÀI ĐẶT / SETUP (2-WAY SYNC DEPARTMENTS <-> PERSONNEL)
    // =========================================================================
    function renderSetupFolder() {
      const deptContainer = document.getElementById('setup-departments-list');
      if (deptContainer) {
        deptContainer.innerHTML = appState.departments.map((d, idx) => `
          <div class="flex items-center gap-2">
            <input type="text" value="${escapeHtml(d.code)}" onchange="updateSetupDepartmentCode(${idx}, this.value)" class="w-20 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold uppercase text-slate-700" />
            <input type="text" value="${escapeHtml(d.name)}" onchange="updateSetupDepartmentName(${idx}, this.value)" class="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900" />
            <button onclick="removeSetupDepartment(${idx})" class="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg" title="Xóa bộ phận">×</button>
          </div>
        `).join('');
      }

      const keyContainer = document.getElementById('setup-key-personnel-list');
      if (keyContainer) {
        const keys = appState.personnel.filter(p => p.isKey);
        if (!keys.length) {
          keyContainer.innerHTML = `<div class="text-xs text-slate-400 py-4 text-center">Chưa có nhân sự Key. Hãy đánh dấu ngôi sao ★ trong mục 3. Danh sách Nhân sự.</div>`;
        } else {
          keyContainer.innerHTML = keys.map(p => `
            <div class="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/80 text-xs">
              <div>
                <div class="font-bold text-slate-900">${escapeHtml(p.name)}</div>
                <div class="text-[11px] text-slate-600">${escapeHtml(p.title)} • <span class="text-blue-700 font-semibold">${escapeHtml(p.department)}</span></div>
              </div>
              <span class="text-[11px] font-semibold text-slate-700">${escapeHtml(p.phone || '')}</span>
            </div>
          `).join('');
        }
      }

      const narr = document.getElementById('setup-narrative-text');
      if (narr) narr.value = appState.narrativeText || '';
    }

    function updateSetupDepartmentCode(idx, newCode) {
      if (!requireAdminAccess()) return;
      if (appState.departments[idx]) {
        appState.departments[idx].code = newCode.trim();
        saveToIndexedDB();
      }
    }

    function updateSetupDepartmentName(idx, newName) {
      if (!requireAdminAccess()) return;
      const dept = appState.departments[idx];
      if (!dept) return;
      const oldName = dept.name;
      const trimmed = newName.trim();
      if (!trimmed || oldName === trimmed) return;

      dept.name = trimmed;
      appState.personnel.forEach(p => {
        if (p.department === oldName) p.department = trimmed;
      });
      appState.raciTasks.forEach(t => {
        if (t.assignments && oldName in t.assignments) {
          t.assignments[trimmed] = t.assignments[oldName];
          delete t.assignments[oldName];
        }
      });

      saveToIndexedDB();
      renderAll();
      showToast(`Đã đổi tên bộ phận "${oldName}" → "${trimmed}" và đồng bộ sang Danh sách Nhân sự!`);
    }

    function addSetupDepartment() {
      if (!requireAdminAccess()) return;
      const inp = document.getElementById('setup-new-dept-input');
      const customName = inp?.value.trim();
      const num = appState.departments.length + 1;
      const newDeptName = customName || `Bộ phận Mới ${num}`;
      const deptCode = newDeptName.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || `BP0${num}`;

      if (!appState.departments.some(d => d.name.toLowerCase() === newDeptName.toLowerCase())) {
        appState.departments.push({ id: 'd-' + Date.now(), code: deptCode, name: newDeptName });
      }
      if (inp) inp.value = '';

      appState.personnel.push({
        id: 'p-' + Date.now() + '-bp',
        isStandalone: false,
        isKey: false,
        department: newDeptName,
        title: `Phụ trách ${newDeptName}`,
        name: 'Chưa bổ nhiệm',
        phone: '',
        email: '',
        reportsTo: 'Site Manager',
        cert: '',
        jdFunc: `Quản lý và điều hành toàn bộ công tác chuyên môn thuộc bộ phận ${newDeptName} tại công trường.`,
        jdDuties: `- Tổ chức triển khai công việc của bộ phận ${newDeptName} theo tiến độ dự án.\n- Phối hợp với các bộ phận liên quan và báo cáo trực tiếp Chỉ huy trưởng / Site Manager.`,
        jdAuth: `- Điều phối nhân sự trong bộ phận ${newDeptName} và đề xuất vật tư, thiết bị phục vụ thi công.`
      });

      saveToIndexedDB();
      renderAll();
      showToast(`Đã thêm bộ phận "${newDeptName}" và tự động thêm nhân sự vào mục 3. Danh sách Nhân sự!`);
    }

    function resetStandardBchDepartments() {
      if (!requireAdminAccess()) return;
      appState.departments = JSON.parse(JSON.stringify(STANDARD_BCH_DEPARTMENTS));
      appState.personnel.forEach(p => {
        p.department = normalizeStandardDepartmentName(p.department);
      });
      STANDARD_BCH_DEPARTMENTS.forEach((dept, idx) => {
        if (!appState.personnel.some(p => p.department === dept.name)) {
          appState.personnel.push({
            id: 'p-std-' + Date.now() + '-' + idx,
            isStandalone: false,
            isKey: false,
            department: dept.name,
            title: `Phụ trách ${dept.name}`,
            name: 'Chưa bổ nhiệm',
            phone: '',
            email: '',
            reportsTo: 'Site Manager',
            cert: '',
            jdFunc: '',
            jdDuties: '',
            jdAuth: ''
          });
        }
      });
      bulkFillOfflineJDs(true);
      saveToIndexedDB();
      renderAll();
      showToast('Đã nạp đầy đủ 7 bộ phận chuẩn Ban Chỉ huy & đồng bộ Danh sách Nhân sự!');
    }

    function removeSetupDepartment(idx) {
      if (!requireAdminAccess()) return;
      const removed = appState.departments.splice(idx, 1)[0];
      if (removed) {
        appState.personnel = appState.personnel.filter(p => !(p.department === removed.name && p.name === 'Chưa bổ nhiệm'));
      }
      saveToIndexedDB();
      renderAll();
    }

    function syncDepartmentsFromPersonnel(silent = false) {
      if (!silent && !requireAdminAccess()) return;
      const uniqueDepts = Array.from(new Set(appState.personnel.map(p => normalizeStandardDepartmentName(p.department)))).filter(Boolean);
      appState.departments = uniqueDepts.map((name, i) => ({
        id: 'd-sync-' + i,
        code: name.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || `BP${i + 1}`,
        name
      }));
      appState.departments.forEach((dept, i) => {
        if (!appState.personnel.some(p => p.department === dept.name)) {
          appState.personnel.push({
            id: 'p-sync-' + Date.now() + '-' + i,
            isStandalone: false,
            isKey: false,
            department: dept.name,
            title: `Phụ trách ${dept.name}`,
            name: 'Chưa bổ nhiệm',
            phone: '',
            email: '',
            reportsTo: 'Site Manager',
            cert: '',
            jdFunc: '',
            jdDuties: '',
            jdAuth: ''
          });
        }
      });
      saveToIndexedDB();
      renderAll();
      if (!silent) showToast(`Đã đồng bộ ${uniqueDepts.length} bộ phận & Danh sách Nhân sự!`);
    }

    function syncLogoAToB(fieldKey, dataUrl) {
      if (typeof appState === 'undefined' || !appState) return;
      if (!appState.logos) appState.logos = {};
      if (fieldKey === 'contractorLogo') appState.logos.contractor = dataUrl || '';
      else if (fieldKey === 'clientLogo') appState.logos.client = dataUrl || '';
      else return;
      if (typeof saveToIndexedDB === 'function') saveToIndexedDB();
      if (typeof renderProjectInfo === 'function') renderProjectInfo();
      if (typeof syncDossierFramesMeta === 'function') syncDossierFramesMeta();
    }

    function syncSettingsAToB(options = {}) {
      if (typeof state === 'undefined' || !state || !state.project) return;
      if (typeof appState === 'undefined' || !appState) return;
      if (!appState.project) appState.project = {};
      if (!appState.logos) appState.logos = {};
      if (!appState.hf) appState.hf = {};

      const readVal = (id, fallback) => {
        if (options.fromState) return fallback || '';
        const el = document.getElementById(id);
        return el ? el.value : (fallback || '');
      };

      const pName = readVal('cfgProjectName', state.project.name);
      const pPkg = readVal('cfgPackageName', state.project.packageName);
      const pLoc = readVal('cfgProjectLocation', state.project.location);
      const pCon = readVal('cfgContractor', state.project.contractor);
      const pCli = readVal('cfgClient', state.project.client);

      state.project.name = pName;
      state.project.packageName = pPkg;
      state.project.location = pLoc;
      state.project.contractor = pCon;
      state.project.client = pCli;

      if (options.fromState) {
        const setA = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
        setA('cfgProjectName', pName);
        setA('cfgPackageName', pPkg);
        setA('cfgProjectLocation', pLoc);
        setA('cfgContractor', pCon);
        setA('cfgClient', pCli);
      }

      appState.project.name = pName;
      appState.project.code = pPkg;
      appState.project.location = pLoc;
      appState.project.contractor = pCon;
      appState.project.client = pCli;
      if (pName) appState.hf.headerCenter = pName;

      if (options.includeLogos) {
        if (state.project.contractorLogo !== undefined) appState.logos.contractor = state.project.contractorLogo || '';
        if (state.project.clientLogo !== undefined) appState.logos.client = state.project.clientLogo || '';
      }

      if (typeof saveToIndexedDB === 'function') saveToIndexedDB();
      if (typeof renderProjectInfo === 'function') renderProjectInfo();
      if (typeof applyWebHeaderFooter === 'function') applyWebHeaderFooter();
      if (typeof renderHeaderFooter === 'function') renderHeaderFooter();
      if (typeof renderLogos === 'function') renderLogos();
      if (typeof syncDossierFramesMeta === 'function') syncDossierFramesMeta();
      if (options.notify && typeof showToast === 'function') {
        showToast('Đã đồng bộ toàn bộ thông tin Dự án, Chủ đầu tư & Logo từ Mục A sang Mục B!');
      }
    }

    function updateProjectMeta(field, val) {
      if (!requireAdminAccess()) return;
      appState.project[field] = val;
      if (field === 'name' && appState.hf) appState.hf.headerCenter = val;
      // Keep Mục A (state.project & #cfg*) in sync when edited from Mục B
      if (typeof state !== 'undefined' && state && state.project) {
        const bToAMap = {
          name: ['name', 'cfgProjectName'],
          code: ['packageName', 'cfgPackageName'],
          location: ['location', 'cfgProjectLocation'],
          client: ['client', 'cfgClient'],
          contractor: ['contractor', 'cfgContractor']
        };
        const m = bToAMap[field];
        if (m) {
          state.project[m[0]] = val;
          const elA = document.getElementById(m[1]);
          if (elA && elA.value !== val) elA.value = val;
          if (typeof renderHeaderFooter === 'function') renderHeaderFooter();
        }
      }
      saveToIndexedDB();
      renderProjectInfo();
      if (typeof syncDossierFramesMeta === 'function') syncDossierFramesMeta();
    }

    function handleLogoUpload(key, event) {
      if (!requireAdminAccess()) return;
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const url = e.target.result;
        appState.logos[key] = url;
        if (typeof state !== 'undefined' && state && state.project) {
          if (key === 'contractor') state.project.contractorLogo = url;
          if (key === 'client') state.project.clientLogo = url;
          if (typeof renderLogos === 'function') renderLogos();
          if (typeof renderHeaderFooter === 'function') renderHeaderFooter();
        }
        saveToIndexedDB();
        renderProjectInfo();
        if (typeof syncDossierFramesMeta === 'function') syncDossierFramesMeta();
        showToast('Đã cập nhật và đồng bộ logo!');
      };
      reader.readAsDataURL(file);
    }

    function generateSampleLogos() {
      if (!requireAdminAccess()) return;
      const makeSvg = (bg, txt) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="140" height="44"><rect width="140" height="44" rx="8" fill="${bg}"/><text x="70" y="27" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="14" fill="#ffffff">${txt}</text></svg>`);
      appState.logos.client = makeSvg('#1d4ed8', 'CHỦ ĐẦU TƯ');
      appState.logos.tvgs = makeSvg('#0f766e', 'TVGS DỰ ÁN');
      appState.logos.contractor = makeSvg('#b91c1c', 'CBCONS');
      saveToIndexedDB();
      renderProjectInfo();
      showToast('Đã tạo 3 logo mẫu!');
    }

    function updateHF(key, val) {
      if (!requireAdminAccess()) return;
      appState.hf[key] = val;
      saveToIndexedDB();
      applyWebHeaderFooter();
    }

    function toggleWebHeaderFooter(checked) {
      if (!requireAdminAccess()) return;
      appState.hf.showOnWeb = checked;
      saveToIndexedDB();
      applyWebHeaderFooter();
    }

    function handleFooterSideImageUpload(side, event) {
      if (!requireAdminAccess()) return;
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        if (!appState.hf) appState.hf = {};
        if (side === 'left') {
          appState.hf.footerLeftImage = e.target.result;
          if (!appState.hf.footerLeftImgHeight) appState.hf.footerLeftImgHeight = 32;
        } else {
          appState.hf.footerRightImage = e.target.result;
          appState.hf.footerImage = e.target.result;
          if (!appState.hf.footerRightImgHeight) appState.hf.footerRightImgHeight = 32;
        }
        appState.hf.showOnWeb = true;
        const chk = document.getElementById('setup-show-web-hf');
        if (chk) chk.checked = true;
        saveToIndexedDB();
        applyWebHeaderFooter();
        if (typeof renderCoverPreview === 'function') renderCoverPreview();
        showToast(side === 'left' ? 'Đã chèn ảnh bên trái Footer!' : 'Đã chèn ảnh bên phải Footer!');
      };
      reader.readAsDataURL(file);
      event.target.value = '';
    }

    function removeFooterSideImage(side) {
      if (!requireAdminAccess()) return;
      if (!appState.hf) appState.hf = {};
      if (side === 'left') {
        appState.hf.footerLeftImage = '';
        if (appState.hf.footerImgPos !== 'right') appState.hf.footerImage = '';
      } else {
        appState.hf.footerRightImage = '';
        if (appState.hf.footerImgPos === 'right' || !appState.hf.footerLeftImage) appState.hf.footerImage = '';
      }
      saveToIndexedDB();
      applyWebHeaderFooter();
      if (typeof renderCoverPreview === 'function') renderCoverPreview();
      showToast(side === 'left' ? 'Đã xóa ảnh trái Footer.' : 'Đã xóa ảnh phải Footer.');
    }

    function stepOrgFooterImgSize(side, delta) {
      if (!requireAdminAccess()) return;
      if (!appState.hf) appState.hf = {};
      const key = side === 'left' ? 'footerLeftImgHeight' : 'footerRightImgHeight';
      const cur = Number(appState.hf[key]) || 32;
      const next = Math.min(96, Math.max(16, cur + delta));
      updateHF(key, next);
    }

    function handleFooterImageUpload(event) {
      handleFooterSideImageUpload('right', event);
    }

    function removeFooterImage() {
      removeFooterSideImage('right');
    }

    function generateSampleFooterBanner() {
      if (!requireAdminAccess()) return;
      const company = appState.project?.contractor || 'CBCONS CONSTRUCTION';
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="56" viewBox="0 0 420 56">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#1d4ed8"/>
            <stop offset="60%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#b45309"/>
          </linearGradient>
        </defs>
        <rect width="420" height="56" rx="10" fill="url(#bg)"/>
        <circle cx="28" cy="28" r="16" fill="#facc15"/>
        <path d="M21 33 L28 19 L35 33 Z" fill="#0f172a"/>
        <text x="54" y="24" font-family="Arial" font-weight="bold" font-size="13" fill="#fde047">${escapeHtml(company.slice(0, 34))}</text>
        <text x="54" y="41" font-family="Arial" font-size="10.5" fill="#e2e8f0">TỔNG THẦU THIẾT KẾ &amp; THI CÔNG • UY TÍN - AN TOÀN - CHẤT LƯỢNG</text>
      </svg>`;
      if (!appState.hf) appState.hf = {};
      appState.hf.footerRightImage = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      appState.hf.footerImage = appState.hf.footerRightImage;
      appState.hf.showOnWeb = true;
      const chk = document.getElementById('setup-show-web-hf');
      if (chk) chk.checked = true;
      saveToIndexedDB();
      applyWebHeaderFooter();
      if (typeof renderCoverPreview === 'function') renderCoverPreview();
      showToast('Đã tạo Banner quảng cáo mẫu bên phải Footer!');
    }

    function resolveOrgFooterImages() {
      const hf = appState.hf || {};
      const mobP = (typeof state !== 'undefined' && state && state.project) ? state.project : {};
      const legacyLeft = (hf.footerImage && !hf.footerLeftImage && !hf.footerRightImage && hf.footerImgPos !== 'right') ? hf.footerImage : '';
      const legacyRight = (hf.footerImage && !hf.footerLeftImage && !hf.footerRightImage && hf.footerImgPos === 'right') ? hf.footerImage : '';
      const leftImg = hf.footerLeftImage || legacyLeft || mobP.footerLeftImage || '';
      const rightImg = hf.footerRightImage || legacyRight || mobP.footerRightImage || '';
      const leftH = Math.min(96, Math.max(16, Number(hf.footerLeftImgHeight || mobP.footerLeftLogoHeight || hf.footerImgHeight) || 32));
      const rightH = Math.min(96, Math.max(16, Number(hf.footerRightImgHeight || mobP.footerRightLogoHeight || hf.footerImgHeight) || 32));
      return { leftImg, rightImg, leftH, rightH, ownLeft: hf.footerLeftImage || legacyLeft || '', ownRight: hf.footerRightImage || legacyRight || '' };
    }

    function applyWebHeaderFooter() {
      const hf = appState.hf || {};
      const hdr = document.getElementById('custom-web-header');
      const ftr = document.getElementById('custom-web-footer');

      const mobProjName = (typeof state !== 'undefined' && state && state.project && state.project.name) ? state.project.name.trim() : '';
      if (hdr) {
        hdr.classList.toggle('hidden', !hf.showOnWeb);
        document.getElementById('web-header-left').textContent = hf.headerLeft || '';
        const isLegacyDefaultCenter = !hf.headerCenter || /DUY TÂN LONG AN/i.test(hf.headerCenter);
        document.getElementById('web-header-center').textContent = (isLegacyDefaultCenter && mobProjName)
          ? mobProjName.toUpperCase()
          : (hf.headerCenter || mobProjName.toUpperCase() || '');
        document.getElementById('web-header-right').textContent = hf.headerRight || '';
      }

      const mobP = (typeof state !== 'undefined' && state && state.project) ? state.project : {};
      const fLeft = hf.footerLeft || mobP.footerLeftText || 'Hồ sơ Tổ chức, Trách nhiệm Quyền hạn & RACI Công trường — Hồ sơ Đấu thầu';
      const fCenter = hf.footerCenter || '';
      const fRight = (hf.footerRight || '').replace(/•?\s*Trang\s*\{page\}|Page\s*\{page\}|\{page\}/gi, '').trim() || mobP.footerRightText || '';
      const nowStr = 'Cập nhật: ' + new Date().toLocaleDateString('vi-VN');
      const { leftImg, rightImg, leftH, rightH, ownLeft, ownRight } = resolveOrgFooterImages();

      if (ftr) {
        ftr.classList.remove('hidden');

        const leftImgEl = document.getElementById('web-footer-left-img');
        if (leftImgEl) {
          if (leftImg) {
            leftImgEl.src = leftImg;
            leftImgEl.style.height = leftH + 'px';
            leftImgEl.style.maxWidth = Math.round(leftH * 5) + 'px';
            leftImgEl.classList.remove('hidden');
          } else {
            leftImgEl.src = '';
            leftImgEl.classList.add('hidden');
          }
        }

        const imgLink = document.getElementById('web-footer-img-link');
        const imgEl = document.getElementById('web-footer-img');
        if (imgLink && imgEl) {
          if (rightImg) {
            imgEl.src = rightImg;
            imgEl.style.height = rightH + 'px';
            imgEl.style.maxWidth = Math.round(rightH * 5) + 'px';
            imgLink.href = hf.footerLink || '#';
            imgLink.classList.remove('hidden');
            imgLink.classList.add('inline-flex');
          } else {
            imgLink.classList.add('hidden');
            imgLink.classList.remove('inline-flex');
          }
        }

        const elL = document.getElementById('web-footer-left');
        const elC = document.getElementById('web-footer-center');
        const elR = document.getElementById('web-footer-right');
        const elT = document.getElementById('web-footer-timestamp');
        if (elL) elL.textContent = fLeft;
        if (elC) elC.textContent = fCenter ? ('• ' + fCenter) : '';
        if (elR) elR.textContent = fRight;
        if (elT) elT.textContent = nowStr;
      }

      // Sync Setup UI thumbnails, sliders & live preview
      const syncSlot = (src, h, prevId, iconId, rmId, rangeId, lblId, liveImgId) => {
        const prev = document.getElementById(prevId);
        const icon = document.getElementById(iconId);
        const rm = document.getElementById(rmId);
        const rng = document.getElementById(rangeId);
        const lbl = document.getElementById(lblId);
        const live = document.getElementById(liveImgId);
        if (rng) rng.value = String(h);
        if (lbl) lbl.textContent = h + 'px';
        if (prev && icon) {
          if (src) { prev.src = src; prev.classList.remove('hidden'); icon.classList.add('hidden'); }
          else { prev.src = ''; prev.classList.add('hidden'); icon.classList.remove('hidden'); }
        }
        if (rm) rm.classList.toggle('hidden', !src);
        if (live) {
          if (src) { live.src = src; live.style.height = Math.min(48, h) + 'px'; live.classList.remove('hidden'); }
          else { live.src = ''; live.classList.add('hidden'); }
        }
      };
      syncSlot(ownLeft || leftImg, leftH, 'hfFooterLeftPreview', 'hfFooterLeftIcon', 'btn-remove-footer-left-img', 'hf-footer-left-img-height', 'hf-footer-left-img-height-lbl', 'preview-footer-left-img');
      syncSlot(ownRight || rightImg, rightH, 'hfFooterRightPreview', 'hfFooterRightIcon', 'btn-remove-footer-right-img', 'hf-footer-right-img-height', 'hf-footer-right-img-height-lbl', 'preview-footer-right-img');

      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setTxt('prv-footer-left', fLeft);
      setTxt('prv-footer-center', fCenter ? ('• ' + fCenter) : '');
      setTxt('prv-footer-right', fRight);
      setTxt('prv-footer-timestamp', nowStr);
    }

    async function handleNarrativeFileUpload(event) {
      if (!requireAdminAccess()) return;
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        let text = '';
        if (file.name.toLowerCase().endsWith('.docx')) {
          await ensureMammothLoaded();
          const buf = await file.arrayBuffer();
          const res = await mammoth.extractRawText({ arrayBuffer: buf });
          text = res.value;
        } else if (file.name.toLowerCase().endsWith('.pdf') && typeof pdfjsLib !== 'undefined') {
          const buf = await file.arrayBuffer();
          const doc = await pdfjsLib.getDocument({ data: buf }).promise;
          for (let i = 1; i <= doc.numPages; i++) {
            const p = await doc.getPage(i);
            const tc = await p.getTextContent();
            text += tc.items.map(it => it.str).join(' ') + '\n';
          }
        } else {
          text = await file.text();
        }
        appState.narrativeText = text;
        document.getElementById('setup-narrative-text').value = text;
        saveToIndexedDB();
        showToast(`Đã đọc xong nội dung thuyết minh (${file.name})!`);
      } catch (err) {
        showToast('Lỗi đọc file thuyết minh: ' + err.message, true);
      }
    }

    function extractTasksFromNarrativeOffline() {
      if (!requireAdminAccess()) return;
      const txt = document.getElementById('setup-narrative-text').value.trim();
      if (!txt) return showToast('Vui lòng nhập hoặc tải lên nội dung thuyết minh trước!', true);
      let matched = 0;
      appState.personnel.forEach(p => {
        const lines = txt.split(/\n+/).filter(l => normalizeVNName(l).includes(normalizeVNName(p.title)) || normalizeVNName(l).includes(normalizeVNName(p.department)));
        if (lines.length) {
          p.jdDuties = (p.jdDuties ? p.jdDuties + '\n' : '') + lines.map(l => '- ' + l.trim()).join('\n');
          matched++;
        }
      });
      saveToIndexedDB();
      renderAll();
      showToast(`Đã trích xuất và bổ sung nhiệm vụ từ thuyết minh cho ${matched} vị trí!`);
    }

    async function aiExtractTasksFromNarrative() {
      if (!requireAdminAccess()) return;
      const txt = document.getElementById('setup-narrative-text').value.trim();
      if (!txt) return showToast('Vui lòng nhập nội dung thuyết minh!', true);
      try {
        showAiProgress('AI đang phân tích Thuyết minh...', 'Trích xuất chức năng & nhiệm vụ cho từng vị trí');
        const rolesStr = appState.personnel.map(p => `${p.id}: ${p.title} (${p.department})`).join('\n');
        const prompt = `Dựa vào thuyết minh tổ chức công trường dưới đây, hãy trích xuất nhiệm vụ cụ thể cho từng vị trí:
Thuyết minh:
${txt.slice(0, 6000)}

Danh sách vị trí:
${rolesStr}

Trả về JSON array: [{"id":"ID vị trí","jdDuties":"Nhiệm vụ trích xuất từ thuyết minh"}]`;
        const raw = await callGeminiAPI(prompt);
        const list = safeParseJSON(raw);
        if (Array.isArray(list)) {
          list.forEach(it => {
            const p = appState.personnel.find(x => x.id === it.id);
            if (p && it.jdDuties) p.jdDuties = it.jdDuties;
          });
        }
        hideAiProgress();
        saveToIndexedDB();
        renderAll();
        showToast('AI đã cập nhật nhiệm vụ từ thuyết minh vào Thư mục Trách nhiệm & Quyền hạn!');
      } catch (err) {
        hideAiProgress();
        extractTasksFromNarrativeOffline();
      }
    }

    function saveSetupAndNotify() {
      if (!requireAdminAccess()) return;
      saveToIndexedDB();
      renderAll();
      showToast('Đã lưu toàn bộ cấu hình Setup dự án!');
    }

    // =========================================================================
    // BULK TEXT IMPORT & JSON BACKUP
    // =========================================================================
    function openBulkImportModal() {
      if (!requireAdminAccess()) return;
      openModal('bulk-import-modal');
    }

    function applyBulkTextImport() {
      if (!requireAdminAccess()) return;
      const raw = document.getElementById('bulk-import-textarea').value.trim();
      if (!raw) return;
      const lines = raw.split(/\n+/).map(l => l.trim()).filter(Boolean);
      lines.forEach(line => {
        const parts = line.split(/\t|\|/).map(s => s.trim());
        if (parts.length >= 2) {
          const dept = parts[0] || 'Ban Chỉ huy Công trường';
          const title = parts[1] || 'Kỹ sư';
          const name = parts[2] || 'Chưa bổ nhiệm';
          const found = findDirectoryContactByName(name);
          addPersonRow({
            department: dept,
            title,
            name,
            phone: parts[3] || found?.phone || '',
            email: parts[4] || found?.email || ''
          });
        }
      });
      closeModal('bulk-import-modal');
    }

    function exportJsonBackup() {
      if (!requireAdminAccess()) return;
      const clone = { ...appState, orgFile: appState.orgFile?.type === 'image' ? appState.orgFile : null };
      const blob = new Blob([JSON.stringify(clone, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `HoSo_ToChuc_CongTruong_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function importJsonBackup(event) {
      if (!requireAdminAccess()) return;
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = JSON.parse(e.target.result);
          appState = { ...appState, ...data };
          await saveToIndexedDB();
          renderAll();
          if (appState.orgFile) await restoreOrgViewerFromState();
          showToast('Đã khôi phục dữ liệu từ file JSON!');
        } catch (err) {
          showToast('File JSON không hợp lệ!', true);
        }
      };
      reader.readAsText(file);
    }

    // =========================================================================
    // EXPORT FULL 6-SHEET EXCEL WITH FORMULAS
    // =========================================================================
    async function exportFullExcel() {
      await ensureXlsxLoaded();
      const wb = XLSX.utils.book_new();

      const allDepts = Array.from(new Set([...appState.departments.map(d => d.name), ...appState.personnel.map(p => p.department)])).filter(Boolean);
      const sumRows = [
        ['BẢNG TỔNG HỢP LIÊN KẾT HỒ SƠ TỔ CHỨC - TRÁCH NHIỆM QUYỀN HẠN & RACI'],
        ['Dự án:', appState.project.name, '', 'Gói thầu:', appState.project.code],
        [],
        ['STT', 'Khối / Phòng ban', 'Tổng nhân sự', 'Nhân sự Key', 'Đã có JD', 'Đầu việc chủ trì (A)', 'Đầu việc thực hiện (R)']
      ];
      allDepts.forEach((dept, idx) => {
        const r = idx + 5;
        const colLetter = XLSX.utils.encode_col(idx + 2);
        sumRows.push([
          idx + 1,
          dept,
          { f: `COUNTIF('1_PhanTich_SoDo'!$B$5:$B$200, B${r})` },
          { f: `COUNTIFS('1_PhanTich_SoDo'!$B$5:$B$200, B${r}, '1_PhanTich_SoDo'!$G$5:$G$200, "KEY")` },
          { f: `COUNTIFS('2_TrachNhiem_QuyenHan'!$B$4:$B$200, B${r}, '2_TrachNhiem_QuyenHan'!$E$4:$E$200, "<>")` },
          { f: `COUNTIF('3_MaTran_RACI'!$${colLetter}$4:$${colLetter}$100, "A")` },
          { f: `COUNTIF('3_MaTran_RACI'!$${colLetter}$4:$${colLetter}$100, "R")` }
        ]);
      });
      const lastSumRow = allDepts.length + 4;
      sumRows.push([
        '', 'TỔNG CỘNG TOÀN CÔNG TRƯỜNG',
        { f: `SUM(C5:C${lastSumRow})` },
        { f: `SUM(D5:D${lastSumRow})` },
        { f: `SUM(E5:E${lastSumRow})` },
        { f: `SUM(F5:F${lastSumRow})` },
        { f: `SUM(G5:G${lastSumRow})` }
      ]);
      const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
      wsSum['!cols'] = [{ wch: 6 }, { wch: 30 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 20 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, wsSum, '0_TongHop_LienKet');

      const ptRows = [
        ['BẢNG PHÂN TÍCH DỮ LIỆU SƠ ĐỒ TỔ CHỨC (VÙNG ON-SITE)'],
        ['Phân loại', '[1] Tên Phòng ban / Khối', '[2] Chức danh / Vị trí', '[2] Họ và tên', 'Số điện thoại', 'Email', 'Nhân sự Key', 'Báo cáo cho'],
        [],
        ['--- MỤC I: CÁC Ô QUẢN LÝ ĐƠN LẺ BÊN DƯỚI ON-SITE ---']
      ];
      appState.personnel.filter(p => p.isStandalone).forEach(p => {
        ptRows.push(['Đơn lẻ ON-SITE', p.department, p.title, p.name, p.phone, p.email, p.isKey ? 'KEY' : '', p.reportsTo]);
      });
      ptRows.push(['--- MỤC II: KHỐI [1] PHÒNG BAN & [2] DANH SÁCH NHÂN VIÊN ---']);
      appState.personnel.filter(p => !p.isStandalone).forEach(p => {
        ptRows.push(['Phòng ban [1]-[2]', p.department, p.title, p.name, p.phone, p.email, p.isKey ? 'KEY' : '', p.reportsTo]);
      });
      const wsPt = XLSX.utils.aoa_to_sheet(ptRows);
      wsPt['!cols'] = [{ wch: 18 }, { wch: 28 }, { wch: 26 }, { wch: 24 }, { wch: 16 }, { wch: 28 }, { wch: 12 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, wsPt, '1_PhanTich_SoDo');

      const jdRows = [
        ['BẢNG MÔ TẢ CHỨC NĂNG, NHIỆM VỤ & QUYỀN HẠN NHÂN SỰ CÔNG TRƯỜNG'],
        [],
        ['STT', 'Bộ phận', 'Chức danh', 'Họ và tên', '1. Chức năng', '2. Nhiệm vụ & Trách nhiệm', '3. Quyền hạn']
      ];
      appState.personnel.forEach((p, idx) => {
        jdRows.push([idx + 1, p.department, p.title, p.name, p.jdFunc, p.jdDuties, p.jdAuth]);
      });
      const wsJd = XLSX.utils.aoa_to_sheet(jdRows);
      wsJd['!cols'] = [{ wch: 6 }, { wch: 24 }, { wch: 24 }, { wch: 22 }, { wch: 36 }, { wch: 48 }, { wch: 38 }];
      XLSX.utils.book_append_sheet(wb, wsJd, '2_TrachNhiem_QuyenHan');

      const cols = getRaciColumns();
      const raciRows = [
        ['MA TRẬN PHÂN QUYỀN RACI GIỮA CÁC BỘ PHẬN'],
        [],
        ['Mã QT', 'Đầu việc / Quy trình phối hợp', ...cols]
      ];
      appState.raciTasks.forEach(t => {
        raciRows.push([t.group, t.name, ...cols.map(c => t.assignments?.[c] || '')]);
      });
      raciRows.push([]);
      raciRows.push(['GHI CHÚ KÝ HIỆU VIẾT TẮT RACI:']);
      raciRows.push(['R - Responsible (Người thực hiện):', 'Bộ phận/cá nhân trực tiếp triển khai thực hiện công việc (có thể có nhiều R).']);
      raciRows.push(['A - Accountable (Người phê duyệt / Chịu trách nhiệm cuối):', 'Người ra quyết định cuối cùng & chịu trách nhiệm toàn diện (mỗi dòng chỉ có duy nhất 1 A).']);
      raciRows.push(['C - Consulted (Người tham vấn):', 'Bộ phận chuyên môn được tham khảo ý kiến kỹ thuật trước khi thực hiện/phê duyệt.']);
      raciRows.push(['I - Informed (Người được thông báo):', 'Bộ phận được cập nhật kết quả/tiến độ để phối hợp công việc liên quan.']);
      const wsRaci = XLSX.utils.aoa_to_sheet(raciRows);
      wsRaci['!cols'] = [{ wch: 10 }, { wch: 42 }, ...cols.map(() => ({ wch: 18 }))];
      XLSX.utils.book_append_sheet(wb, wsRaci, '3_MaTran_RACI');

      const procRows = [
        ['DANH MỤC QUY TRÌNH PHỐI HỢP CÔNG TRƯỜNG'],
        [],
        ['Mã QT', 'Tên quy trình', 'Bộ phận chủ trì', 'Các bước thực hiện']
      ];
      appState.processes.forEach(pr => procRows.push([pr.code, pr.name, pr.owner, pr.steps]));
      const wsProc = XLSX.utils.aoa_to_sheet(procRows);
      wsProc['!cols'] = [{ wch: 10 }, { wch: 38 }, { wch: 25 }, { wch: 65 }];
      XLSX.utils.book_append_sheet(wb, wsProc, '4_QuyTrinh_PhoiHop');

      const roleRows = [
        ['THƯ VIỆN CHỨC DANH & JD CHUẨN CÔNG TRƯỜNG'],
        [],
        ['Nhóm chức danh', 'Chức danh', 'Chức năng', 'Nhiệm vụ', 'Quyền hạn', 'Yêu cầu năng lực', 'KPI']
      ];
      appState.roleGroups.forEach(g => {
        g.roles.forEach(r => roleRows.push([g.groupName, r.title, r.func, r.duties, r.auth, r.req, r.kpi]));
      });
      const wsRole = XLSX.utils.aoa_to_sheet(roleRows);
      wsRole['!cols'] = [{ wch: 24 }, { wch: 28 }, { wch: 34 }, { wch: 46 }, { wch: 36 }, { wch: 30 }, { wch: 28 }];
      XLSX.utils.book_append_sheet(wb, wsRole, '5_ThuVien_ChucDanh_JD');

      XLSX.writeFile(wb, `HoSo_ToChuc_PhanTich_RACI_${new Date().toISOString().slice(0, 10)}.xlsx`);
      showToast('Đã xuất thành công file Excel 6 Sheet có công thức liên kết!');
    }

    // =========================================================================
    // PRINT / PDF EXPORT (ORG CHART FITTED ON PAGE 1..N — ULTRA-SHARP 400+ DPI PNG)
    // =========================================================================
    let _orgPrintCache = { key: '', pages: null };
    let _orgTrimCache = { key: '', res: null };

    function invalidateOrgPrintCache() {
      if (_orgPrintCache && Array.isArray(_orgPrintCache.pages)) {
        _orgPrintCache.pages.forEach(pg => {
          if (pg && pg.isBlob && pg.src) {
            try { URL.revokeObjectURL(pg.src); } catch (e) {}
          }
        });
      }
      if (_orgTrimCache && _orgTrimCache.res && _orgTrimCache.res.isBlob && _orgTrimCache.res.src) {
        try { URL.revokeObjectURL(_orgTrimCache.res.src); } catch (e) {}
      }
      _orgPrintCache = { key: '', pages: null };
      _orgTrimCache = { key: '', res: null };
    }

    // Dò vùng nội dung (khác nền trắng) trên bản thu nhỏ ~1200px để cực nhanh và tiết kiệm RAM
    function detectCanvasInkBounds(srcCanvas) {
      const W = srcCanvas.width, H = srcCanvas.height;
      if (!W || !H) return null;
      const maxSide = Math.max(W, H);
      const probeScale = maxSide > 1200 ? (1200 / maxSide) : 1;
      const pW = Math.max(1, Math.round(W * probeScale));
      const pH = Math.max(1, Math.round(H * probeScale));
      const probe = document.createElement('canvas');
      probe.width = pW;
      probe.height = pH;
      const pCtx = probe.getContext('2d', { willReadFrequently: true, alpha: false });
      pCtx.fillStyle = '#ffffff';
      pCtx.fillRect(0, 0, pW, pH);
      pCtx.drawImage(srcCanvas, 0, 0, W, H, 0, 0, pW, pH);
      const data = pCtx.getImageData(0, 0, pW, pH).data;
      probe.width = 0;
      probe.height = 0;

      const isInk = (x, y) => {
        const i = (y * pW + x) * 4;
        return data[i] < 246 || data[i + 1] < 246 || data[i + 2] < 246;
      };
      const rowHasInk = (y) => { for (let x = 0; x < pW; x++) if (isInk(x, y)) return true; return false; };
      const colHasInk = (x) => { for (let y = 0; y < pH; y++) if (isInk(x, y)) return true; return false; };

      let top = 0, bottom = pH - 1, left = 0, right = pW - 1;
      while (top < bottom && !rowHasInk(top)) top++;
      while (bottom > top && !rowHasInk(bottom)) bottom--;
      while (left < right && !colHasInk(left)) left++;
      while (right > left && !colHasInk(right)) right--;

      const scaleX = W / pW, scaleY = H / pH;
      const pad = Math.max(8, Math.round(Math.min(W, H) * 0.005));
      const oTop = Math.max(0, Math.floor(top * scaleY) - pad);
      const oLeft = Math.max(0, Math.floor(left * scaleX) - pad);
      const oBottom = Math.min(H - 1, Math.ceil((bottom + 1) * scaleY) + pad);
      const oRight = Math.min(W - 1, Math.ceil((right + 1) * scaleX) + pad);
      const cw = oRight - oLeft + 1;
      const ch = oBottom - oTop + 1;
      if (cw < W * 0.2 || ch < H * 0.2) return null;
      return { left: oLeft, top: oTop, cw, ch, W, H };
    }

    async function canvasToLosslessPrintUrl(canvas) {
      if (typeof canvas.toBlob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = await new Promise(resolve => {
          try { canvas.toBlob(resolve, 'image/png'); } catch (e) { resolve(null); }
        });
        if (blob && blob.size > 0) {
          return { src: URL.createObjectURL(blob), isBlob: true };
        }
      }
      return { src: canvas.toDataURL('image/png'), isBlob: false };
    }

    async function renderPdfPageForHighResPrint(doc, pageNum, targetLongSide = 6800, maxArea = 36000000) {
      const page = await doc.getPage(pageNum);
      const baseVp = page.getViewport({ scale: 1.0 });
      const bw = Math.max(1, baseVp.width);
      const bh = Math.max(1, baseVp.height);
      const maxSide = Math.max(bw, bh);
      let scale = Math.min(8.0, Math.max(1.0, targetLongSide / maxSide));
      const estArea = (bw * scale) * (bh * scale);
      if (estArea > maxArea) {
        scale *= Math.sqrt(maxArea / estArea);
      }
      const vp = page.getViewport({ scale });
      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = Math.max(1, Math.round(vp.width));
      rawCanvas.height = Math.max(1, Math.round(vp.height));
      const ctx = rawCanvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, rawCanvas.width, rawCanvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, intent: 'print' }).promise;

      // Cắt viền trắng trực tiếp trên canvas gốc trước khi xuất PNG lossless (tránh nén lặp JPEG)
      const bounds = detectCanvasInkBounds(rawCanvas);
      let finalCanvas = rawCanvas;
      if (bounds && (bounds.cw < bounds.W - 4 || bounds.ch < bounds.H - 4)) {
        const cropped = document.createElement('canvas');
        cropped.width = bounds.cw;
        cropped.height = bounds.ch;
        const cCtx = cropped.getContext('2d', { alpha: false });
        cCtx.fillStyle = '#ffffff';
        cCtx.fillRect(0, 0, bounds.cw, bounds.ch);
        cCtx.drawImage(rawCanvas, bounds.left, bounds.top, bounds.cw, bounds.ch, 0, 0, bounds.cw, bounds.ch);
        rawCanvas.width = 0;
        rawCanvas.height = 0;
        finalCanvas = cropped;
      }

      const ratio = finalCanvas.width / Math.max(1, finalCanvas.height);
      const encoded = await canvasToLosslessPrintUrl(finalCanvas);
      finalCanvas.width = 0;
      finalCanvas.height = 0;
      return { src: encoded.src, ratio, isBlob: encoded.isBlob };
    }

    async function resolveOrgChartPrintPages() {
      // Đảm bảo nạp xong bản gốc nếu user bấm In trước khi mở Tab 1
      if (appState.orgFile && (appState.orgFile.type === 'static-vercel' || appState.orgFile.type === 'cloud-ref')) {
        const sl = typeof currentSlug !== 'undefined' ? currentSlug : '';
        const loadedStatic = typeof tryLoadStaticOrgFile === 'function' ? await tryLoadStaticOrgFile(sl) : false;
        if (!loadedStatic && appState.orgFile?.type === 'cloud-ref' && typeof loadOrgFileFromCloud === 'function') {
          await loadOrgFileFromCloud(sl);
        }
      }
      const org = appState.orgFile;
      if (!org) return [];

      if (org.type === 'pdf') {
        if (!pdfDoc) {
          let bytes = org.pdfBytes;
          const fetchUrl = org.staticUrl || org.r2Url || org.publicUrl || '';
          if (!bytes && fetchUrl) {
            try {
              const resp = await fetch(fetchUrl);
              if (resp.ok) {
                bytes = await resp.arrayBuffer();
                org.pdfBytes = bytes;
              }
            } catch (e) {}
          }
          if (bytes && typeof pdfjsLib !== 'undefined') {
            const bufCopy = bytes instanceof ArrayBuffer ? bytes.slice(0) : new Uint8Array(bytes).buffer.slice(0);
            pdfDoc = await pdfjsLib.getDocument({ data: bufCopy }).promise;
          } else if (fetchUrl && typeof pdfjsLib !== 'undefined') {
            try { pdfDoc = await pdfjsLib.getDocument(fetchUrl).promise; } catch (e) {}
          }
        }

        if (pdfDoc) {
          const totalPages = Math.max(1, pdfDoc.numPages || 1);
          const byteLen = org.pdfBytes ? (org.pdfBytes.byteLength || org.pdfBytes.length || 0) : 0;
          const cacheKey = `pdf:${org.name || ''}:${org.staticUrl || org.r2Url || ''}:${byteLen}:n${totalPages}:v400dpi`;
          if (_orgPrintCache.key === cacheKey && Array.isArray(_orgPrintCache.pages) && _orgPrintCache.pages.length) {
            return _orgPrintCache.pages;
          }
          const targetLongSide = totalPages > 2 ? 5200 : 6800;
          const maxArea = totalPages > 2 ? 24000000 : 36000000;
          const renderedPages = [];
          for (let p = 1; p <= totalPages; p++) {
            try {
              const hiRes = await renderPdfPageForHighResPrint(pdfDoc, p, targetLongSide, maxArea);
              renderedPages.push({ ...hiRes, pageNum: p, totalPages });
            } catch (hiErr) {
              console.warn(`[ORG Print] Page ${p} 400+ DPI fallback:`, hiErr);
              try {
                const medRes = await renderPdfPageForHighResPrint(pdfDoc, p, 4000, 16000000);
                renderedPages.push({ ...medRes, pageNum: p, totalPages });
              } catch (medErr) {
                console.warn(`[ORG Print] Page ${p} fallback failed:`, medErr);
              }
            }
          }
          if (renderedPages.length) {
            invalidateOrgPrintCache();
            _orgPrintCache = { key: cacheKey, pages: renderedPages };
            return renderedPages;
          }
        }

        const srcCanvas = document.getElementById('viewer-pdf-canvas');
        if (srcCanvas && srcCanvas.width > 0) {
          try {
            const enc = await canvasToLosslessPrintUrl(srcCanvas);
            return [{ src: enc.src, ratio: srcCanvas.width / Math.max(1, srcCanvas.height), isBlob: enc.isBlob, pageNum: 1, totalPages: 1 }];
          } catch (e) {}
        }
        return [];
      }

      const rawSrc = org.dataUrl || org.staticUrl || org.publicUrl || '';
      if (!rawSrc) return [];
      const trimmed = await trimOrgImageWhitespace(rawSrc);
      return trimmed && trimmed.src ? [{ ...trimmed, pageNum: 1, totalPages: 1 }] : [];
    }

    async function resolveOrgChartPrintPayload() {
      const pages = await resolveOrgChartPrintPages();
      return pages[0] || { src: '', ratio: 0, isBlob: false };
    }

    async function resolveOrgChartPrintSrc() {
      const payload = await resolveOrgChartPrintPayload();
      return payload.src || '';
    }

    function updateCoverMeta(key, val) {
      if (!requireAdminAccess()) return;
      if (!appState.cover) appState.cover = {};
      appState.cover[key] = val;
      saveToIndexedDB();
    }

    function buildPrintCoverHtml(force) {
      const cov = appState.cover || {};
      if (cov.showCoverPage === false && !force) return '';
      const lang = appState.lang || 'vi';
      const p = appState.project || {};

      const titleVi = (cov.titleVi || 'HỒ SƠ TỔ CHỨC, TRÁCH NHIỆM QUYỀN HẠN & RACI').trim();
      const titleEn = (cov.titleEn || 'SITE ORGANIZATION, R&A & RACI DOSSIER').trim();
      const titleZh = (cov.titleZh || '现场组织、职责权限及 RACI 文件').trim();

      const tagVi = (cov.docTagVi || 'HỒ SƠ BIỆN PHÁP TỔ CHỨC THI CÔNG').trim();
      const tagEn = (cov.docTagEn || 'CONSTRUCTION METHOD STATEMENT').trim();
      const tagZh = (cov.docTagZh || '施工组织设计文件').trim();
      const docCode = (cov.docCode || 'DOC: ORG-RACI-01 • REV 00').trim();

      let mainTitle = titleVi;
      let subTitle = titleEn;
      let tagText = `${tagVi} / ${tagEn}`;
      let badgeText = 'HỒ SƠ KỸ THUẬT • TECHNICAL DOCUMENT';
      let descText = (cov.subtitle || '').trim() || 'Sơ đồ tổ chức công trường và thuyết minh nhân sự, trách nhiệm quyền hạn & RACI';

      if (lang === 'en') {
        mainTitle = titleEn;
        subTitle = '';
        tagText = tagEn;
        badgeText = 'TECHNICAL DOCUMENT';
        descText = (cov.subtitle || '').trim() || 'Site Organization Chart & Narrative, Responsibilities, Authorities & RACI Matrix';
      } else if (lang === 'zh') {
        mainTitle = titleZh;
        subTitle = '';
        tagText = tagZh;
        badgeText = '项目技术文件';
        descText = (cov.subtitle || '').trim() || '施工现场组织架构图与说明、岗位职责权限及 RACI 矩阵';
      }

      const valClient = (cov.client || '').trim() || p.client || '';
      const valContractor = (cov.contractor || '').trim() || p.contractor || '';
      const valPackage = (cov.packageName || '').trim() || p.code || '';
      const valLocation = (cov.location || '').trim() || p.location || '';
      const issueDate = (cov.issueDate || '').trim() || p.date || '';

      const lblClient = lang === 'en' ? 'Client:' : (lang === 'zh' ? '业主单位:' : 'Chủ đầu tư / Client:');
      const lblContractor = lang === 'en' ? 'Contractor:' : (lang === 'zh' ? '总承包商:' : 'Nhà thầu / Contractor:');
      const lblPackage = lang === 'en' ? 'Package:' : (lang === 'zh' ? '合同标段:' : 'Gói thầu / Package:');
      const lblLocation = lang === 'en' ? 'Location:' : (lang === 'zh' ? '项目地点:' : 'Địa điểm / Location:');

      return `
        <div class="print-cover-page">
          <div class="print-cover-box relative flex-1 rounded-2xl border-2 border-[#0b1f3a] bg-gradient-to-br from-slate-50 via-white to-sky-50/70 p-8 flex flex-col justify-between overflow-hidden" style="border:2px solid #0b1f3a; border-radius:16px; background:linear-gradient(135deg,#f8fafc 0%,#ffffff 55%,rgba(240,249,255,0.7) 100%); padding:32px; display:flex; flex-direction:column; justify-content:space-between; position:relative; overflow:hidden; box-sizing:border-box;">
            <!-- Decorative Engineering Accent Bars (đồng bộ 100% với bìa Phân hệ 3) -->
            <div style="position:absolute; top:0; left:0; right:0; height:10px; background:linear-gradient(90deg,#0b1f3a 0%,#0ea5e9 55%,#fbbf24 100%);"></div>
            <div style="position:absolute; right:-80px; bottom:-80px; width:320px; height:320px; border-radius:9999px; background:rgba(14,165,233,0.05); border:1px solid rgba(186,230,253,0.6); pointer-events:none;"></div>
            <div style="position:absolute; left:-64px; top:96px; width:224px; height:224px; border-radius:9999px; background:rgba(251,191,36,0.05); border:1px solid rgba(253,230,138,0.6); pointer-events:none;"></div>

            <!-- Top Dossier Tag & Doc Code -->
            <div style="position:relative; z-index:10; display:flex; justify-content:space-between; align-items:center; gap:16px; border-bottom:1px solid #e2e8f0; padding-bottom:16px; flex:0 0 auto;">
              <div style="display:inline-flex; align-items:center; gap:10px; background:#0b1f3a; color:#fcd34d; padding:6px 16px; border-radius:9999px; font-size:12px; font-weight:800; letter-spacing:0.1em; text-transform:uppercase;">
                <span style="width:8px; height:8px; border-radius:9999px; background:#fbbf24; display:inline-block;"></span>
                <span>${escapeHtml(tagText)}</span>
              </div>
              <div style="font-family:'JetBrains Mono',monospace; font-size:12px; font-weight:700; color:#475569; background:#ffffff; border:1px solid #cbd5e1; padding:6px 14px; border-radius:8px;">
                ${escapeHtml(docCode)}
              </div>
            </div>

            <!-- Center Main Title & Bilingual Subtitle -->
            <div style="position:relative; z-index:10; margin:auto 0; padding:16px 0; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:16px;">
              <div style="display:inline-block; background:#fef3c7; border:1px solid #fcd34d; color:#78350f; font-size:12px; font-weight:800; letter-spacing:0.1em; padding:4px 16px; border-radius:6px; text-transform:uppercase;">
                ${escapeHtml(badgeText)}
              </div>
              <div style="display:flex; flex-direction:column; gap:8px;">
                <h1 style="margin:0; font-size:36px; font-weight:900; color:#0b1f3a; text-transform:uppercase; line-height:1.2; letter-spacing:0.025em;">
                  ${escapeHtml(mainTitle)}
                </h1>
                ${subTitle ? `<h2 style="margin:0; font-size:24px; font-weight:800; color:#0369a1; text-transform:uppercase; line-height:1.3; letter-spacing:0.025em;">${escapeHtml(subTitle)}</h2>` : ''}
              </div>
              <div style="width:128px; height:6px; border-radius:9999px; background:linear-gradient(90deg,#fbbf24 0%,#0b1f3a 50%,#0ea5e9 100%); margin:0 auto;"></div>
              <p style="margin:0 auto; max-width:896px; font-size:14px; color:#475569; font-weight:500; line-height:1.6;">
                ${escapeHtml(descText)}
              </p>
            </div>

            <!-- Bottom Project Metadata & Approval Table -->
            <div style="position:relative; z-index:10; display:grid; grid-template-columns:7fr 5fr; gap:16px; border-top:1px solid #e2e8f0; padding-top:12px; font-size:12px; flex:0 0 auto;">
              <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:14px; display:flex; flex-direction:column; gap:6px; text-align:left;">
                <div style="display:flex; gap:8px;">
                  <span style="font-weight:700; color:#64748b; width:144px; flex-shrink:0;">${escapeHtml(lblClient)}</span>
                  <span style="font-weight:800; color:#0f172a;">${escapeHtml(valClient)}</span>
                </div>
                <div style="display:flex; gap:8px;">
                  <span style="font-weight:700; color:#64748b; width:144px; flex-shrink:0;">${escapeHtml(lblContractor)}</span>
                  <span style="font-weight:800; color:#0b1f3a;">${escapeHtml(valContractor)}</span>
                </div>
                <div style="display:flex; gap:8px;">
                  <span style="font-weight:700; color:#64748b; width:144px; flex-shrink:0;">${escapeHtml(lblPackage)}</span>
                  <span style="font-weight:600; color:#1e293b;">${escapeHtml(valPackage)}</span>
                </div>
                <div style="display:flex; gap:8px;">
                  <span style="font-weight:700; color:#64748b; width:144px; flex-shrink:0;">${escapeHtml(lblLocation)}</span>
                  <span style="font-weight:600; color:#1e293b;">${escapeHtml(valLocation)}</span>
                </div>
              </div>
              <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:14px; display:grid; grid-template-columns:1fr 1fr; gap:12px; text-align:center;">
                <div style="border-right:1px solid #e2e8f0; padding-right:8px; display:flex; flex-direction:column; justify-content:space-between;">
                  <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase;">ĐẠI DIỆN NHÀ THẦU<br/><span style="font-weight:400; color:#64748b; font-size:10px;">CONTRACTOR</span></div>
                  <div style="font-size:11px; color:#64748b; padding-top:24px;">Ngày lập / Date: ${escapeHtml(issueDate || '—')}</div>
                </div>
                <div style="display:flex; flex-direction:column; justify-content:space-between;">
                  <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase;">CHỦ ĐẦU TƯ / TVGS<br/><span style="font-weight:400; color:#64748b; font-size:10px;">CLIENT / CONSULTANT</span></div>
                  <div style="font-size:11px; color:#94a3b8; padding-top:24px;">Phê duyệt / Approved</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // Cắt bỏ viền trắng thừa quanh ảnh sơ đồ để nội dung phủ kín trang khi in (xuất PNG lossless, không nén JPEG gây vỡ chữ)
    async function trimOrgImageWhitespace(src) {
      if (!src) return { src: '', ratio: 0, isBlob: false };
      const cacheKey = src.length + ':' + src.slice(0, 64) + ':' + src.slice(-32);
      if (_orgTrimCache.key === cacheKey && _orgTrimCache.res) return _orgTrimCache.res;
      try {
        const img = await new Promise((resolve, reject) => {
          const im = new Image();
          if (!/^data:|^blob:/i.test(src)) im.crossOrigin = 'anonymous';
          im.onload = () => resolve(im);
          im.onerror = reject;
          im.src = src;
        });
        const W = img.naturalWidth, H = img.naturalHeight;
        if (!W || !H) return { src, ratio: 0, isBlob: false };
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const ctx = c.getContext('2d', { alpha: false });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(img, 0, 0);
        const bounds = detectCanvasInkBounds(c); // lỗi CORS sẽ nhảy xuống catch
        if (!bounds || (bounds.cw >= W - 4 && bounds.ch >= H - 4)) {
          c.width = 0; c.height = 0;
          const keepOrig = { src, ratio: W / H, isBlob: false };
          _orgTrimCache = { key: cacheKey, res: keepOrig };
          return keepOrig;
        }
        const out = document.createElement('canvas');
        out.width = bounds.cw; out.height = bounds.ch;
        const _octx = out.getContext('2d', { alpha: false });
        _octx.fillStyle = '#ffffff';
        _octx.fillRect(0, 0, bounds.cw, bounds.ch);
        _octx.drawImage(c, bounds.left, bounds.top, bounds.cw, bounds.ch, 0, 0, bounds.cw, bounds.ch);
        const encoded = await canvasToLosslessPrintUrl(out);
        c.width = 0; c.height = 0;
        out.width = 0; out.height = 0;
        if (_orgTrimCache.res && _orgTrimCache.res.isBlob && _orgTrimCache.res.src) {
          try { URL.revokeObjectURL(_orgTrimCache.res.src); } catch (e) {}
        }
        const _resObj = { src: encoded.src, ratio: bounds.cw / bounds.ch, isBlob: encoded.isBlob };
        _orgTrimCache = { key: cacheKey, res: _resObj };
        return _resObj;
      } catch (e) {
        return { src, ratio: 0, isBlob: false };
      }
    }

    // Đo chiều cao header lặp lại để bìa & trang sơ đồ cao vừa khít tới line footer
    function measurePrintHeaderHeight(printEl) {
      const PX_PER_MM = 96 / 25.4;
      let hdrMm = 24;
      const prev = printEl.getAttribute('style') || '';
      try {
        printEl.classList.remove('hidden');
        printEl.style.cssText = 'display:block; position:fixed; left:-100000px; top:0; width:396mm; visibility:hidden;';
        const th = printEl.querySelector('table.print-master-layout > thead');
        if (th) {
          const h = th.getBoundingClientRect().height;
          if (h > 20) hdrMm = h / PX_PER_MM + 0.5;
        }
      } catch (e) {}
      printEl.setAttribute('style', prev);
      printEl.classList.add('hidden');
      document.documentElement.style.setProperty('--print-hdr-h', hdrMm.toFixed(2) + 'mm');
      return hdrMm;
    }

    // Header lặp lại & footer dùng chung cho bản in và trang bìa hiển thị trong ứng dụng (đồng bộ 100% theo Phân hệ 1)
    function buildPrintHeaderFooter() {
      const hf = appState.hf || {};
      const mobP = (typeof state !== 'undefined' && state && state.project) ? state.project : {};
      const clientLogo = (appState.logos && appState.logos.client) || mobP.clientLogo || '';
      const tvgsLogo = (appState.logos && appState.logos.tvgs) || '';
      const contractorLogo = (appState.logos && appState.logos.contractor) || mobP.contractorLogo || '';
      const projName = (appState.project && appState.project.name) || mobP.name || '';
      const projPkg = (appState.project && appState.project.code) || mobP.packageName || '';
      const projLoc = (appState.project && appState.project.location) || mobP.location || '';

      const footerLeftText = hf.footerLeft || mobP.footerLeftText || 'Hồ sơ Tổ chức, Trách nhiệm Quyền hạn & RACI Công trường — Hồ sơ Đấu thầu';
      const footerRightClean = (hf.footerRight || '').replace(/•?\s*Trang\s*\{page\}|Page\s*\{page\}|\{page\}/gi, '').trim() || mobP.footerRightText || '';
      const nowStr = new Date().toLocaleDateString('vi-VN');
      const { leftImg, rightImg, leftH, rightH } = resolveOrgFooterImages();
      const leftImgHtml = leftImg ? `<img src="${leftImg}" style="height:${Math.min(44, leftH)}px; max-width:${Math.round(Math.min(44, leftH) * 5)}px; width:auto; object-fit:contain; flex-shrink:0; display:block;" />` : '';
      const rightImgHtml = rightImg ? `<img src="${rightImg}" style="height:${Math.min(44, rightH)}px; max-width:${Math.round(Math.min(44, rightH) * 5)}px; width:auto; object-fit:contain; flex-shrink:0; display:block;" />` : '';

      const fixedFooterHtml = `
        <div class="print-fixed-footer" style="display:flex; flex-direction:row; align-items:center; justify-content:space-between; gap:12px; font-size:11px; line-height:1.3; color:#475569; background:#ffffff; border-top:1px solid #cbd5e1; padding:6px 12px;">
          <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
            ${leftImgHtml}
            <div style="display:flex; flex-direction:column; min-width:0;">
              <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                <span style="color:#475569; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(footerLeftText)}</span>
                ${hf.footerCenter ? `<span style="color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">• ${escapeHtml(hf.footerCenter)}</span>` : ''}
              </div>
              <div style="font-size:10px; color:#94a3b8; margin-top:2px; white-space:nowrap;">Cập nhật: ${nowStr}</div>
            </div>
          </div>
          <div style="display:flex; align-items:center; justify-content:flex-end; gap:10px; flex-shrink:0;">
            ${footerRightClean ? `<div style="text-align:right; font-weight:500; color:#475569; white-space:nowrap;">${escapeHtml(footerRightClean)}</div>` : ''}
            ${rightImgHtml}
          </div>
        </div>
      `;
      const repeatingHeaderHtml = `
        <div class="print-repeating-header" style="display:flex; justify-content:space-between; align-items:center; gap:20px; border-radius:12px; padding:12px 22px;">
          <div style="width:310px; flex:0 0 310px; display:flex; align-items:center; justify-content:flex-start; gap:10px;">
            ${clientLogo ? `<div style="background:#ffffff; border-radius:12px; padding:6px 10px; min-width:146px; max-width:190px; height:82px; display:flex; align-items:center; justify-content:center; flex-shrink:0;"><img src="${clientLogo}" style="max-height:70px; max-width:170px; width:auto; height:auto; object-fit:contain; display:block;" /></div>` : ''}
            ${tvgsLogo ? `<div style="background:#ffffff; border-radius:12px; padding:6px 10px; min-width:136px; max-width:175px; height:82px; display:flex; align-items:center; justify-content:center; flex-shrink:0;"><img src="${tvgsLogo}" style="max-height:70px; max-width:155px; width:auto; height:auto; object-fit:contain; display:block;" /></div>` : ''}
          </div>
          <div style="text-align:center; flex:1; min-width:0; padding:0 8px;">
            <div style="font-size:15pt; font-weight:800; color:#0b1f3a; line-height:1.25; text-transform:uppercase; letter-spacing:0.025em;">${escapeHtml(projName)}</div>
            ${projPkg ? `<div style="font-size:10.5pt; font-weight:600; color:#334155; margin-top:3px; line-height:1.3;">Gói thầu / Package: <strong style="color:#0f172a;">${escapeHtml(projPkg)}</strong></div>` : ''}
            ${projLoc ? `<div style="font-size:9pt; font-weight:600; color:#1d4ed8; margin-top:2px; line-height:1.3;">Địa điểm / Location: ${escapeHtml(projLoc)}</div>` : ''}
          </div>
          <div style="width:310px; flex:0 0 310px; display:flex; align-items:center; justify-content:flex-end;">
            ${contractorLogo ? `<div style="background:#ffffff; border-radius:12px; padding:6px 12px; min-width:195px; max-width:245px; height:82px; display:flex; align-items:center; justify-content:center; flex-shrink:0;"><img src="${contractorLogo}" style="max-height:70px; max-width:220px; width:auto; height:auto; object-fit:contain; display:block;" /></div>` : ''}
          </div>
        </div>
      `;

      return { fixedFooterHtml, repeatingHeaderHtml };
    }

    // Hiển thị trang bìa A3 ngang trong ứng dụng (thu nhỏ vừa khung)
    function renderCoverFolder() {
      const cov = appState.cover || {};
      document.querySelectorAll('#folder-cover .cover-input').forEach(inp => {
        const key = inp.dataset.coverKey;
        if (document.activeElement !== inp) inp.value = cov[key] || '';
        if (!inp.dataset.bound) {
          inp.dataset.bound = '1';
          inp.addEventListener('input', () => { updateCoverMeta(key, inp.value); renderCoverPreview(); });
        }
      });
      renderCoverPreview();
    }

    function renderCoverPreview() {
      const stage = document.getElementById('cover-preview-stage');
      const wrap = document.getElementById('cover-preview-wrap');
      if (!stage || !wrap) return;
      const { fixedFooterHtml, repeatingHeaderHtml } = buildPrintHeaderFooter();
      stage.innerHTML = `<div class="cover-sheet">${repeatingHeaderHtml}${buildPrintCoverHtml(true)}${fixedFooterHtml}</div>`;
      fitCoverPreview();
    }

    function fitCoverPreview() {
      const stage = document.getElementById('cover-preview-stage');
      const wrap = document.getElementById('cover-preview-wrap');
      const sheet = stage && stage.querySelector('.cover-sheet');
      if (!sheet || !wrap.clientWidth) return;
      const PX_PER_MM = 96 / 25.4;
      const sheetW = 420 * PX_PER_MM, sheetH = 297 * PX_PER_MM;
      const avail = wrap.clientWidth - 24;
      const scale = Math.min(1, avail / sheetW);
      sheet.style.transform = `scale(${scale})`;
      stage.style.width = (sheetW * scale) + 'px';
      stage.style.height = (sheetH * scale) + 'px';
    }
    window.addEventListener('resize', () => {
      const sec = document.getElementById('folder-cover');
      if (sec && !sec.classList.contains('hidden')) fitCoverPreview();
    });

    async function prepareAndPrint(opts) {
      const _isoSt = document.getElementById('cbcDynamicIsoPageStyle'); if (_isoSt) _isoSt.remove();
      document.body.dataset.printMode = 'org';
      const coverOnly = !!(opts && opts.coverOnly);
      const printEl = document.getElementById('print-document');
      let orgPages = [];
      if (!coverOnly) {
        if (appState.orgFile && typeof showToast === 'function') {
          showToast('Đang kết xuất Sơ đồ tổ chức độ phân giải cao (400+ DPI lossless)...');
        }
        orgPages = await resolveOrgChartPrintPages();
      }
      const orgPagesHtml = orgPages.length
        ? orgPages.map((pg, idx) => `
            <!-- TRANG SƠ ĐỒ TỔ CHỨC BẢN GỐC FIT ĐỀU TRONG 1 TRANG${orgPages.length > 1 ? ` (${idx + 1}/${orgPages.length})` : ''} -->
            <div class="print-page-one">
              <div style="font-size:10pt; font-weight:800; color:#1e3a8a; margin-bottom:1.5mm; line-height:1.2; flex:0 0 auto;">${tOrg('printPart1')}${orgPages.length > 1 ? ` (${idx + 1}/${orgPages.length})` : ''}</div>
              <div class="print-org-frame">
                <img src="${pg.src}" data-ratio="${pg.ratio || 0}" alt="Sơ đồ tổ chức${orgPages.length > 1 ? ` - Trang ${idx + 1}` : ''}" />
              </div>
            </div>
          `).join('')
        : `
            <div class="print-page-one">
              <div style="font-size:10pt; font-weight:800; color:#1e3a8a; margin-bottom:1.5mm; line-height:1.2; flex:0 0 auto;">${tOrg('printPart1')}</div>
              <div class="print-org-frame">
                <div style="color:#64748b; font-size:11pt;">(Chưa tải lên bản gốc sơ đồ tổ chức)</div>
              </div>
            </div>
          `;

      const cols = getRaciColumns();
      const { fixedFooterHtml, repeatingHeaderHtml } = buildPrintHeaderFooter();

      const coverPageHtml = buildPrintCoverHtml(coverOnly);

      const formatPrintJdText = (raw) => {
        const s = String(raw || '').trim();
        if (!s) return '';
        const enIdx = s.search(/(?:^|\n)\s*\[EN\]/i);
        if (enIdx >= 0) {
          const viPart = s.slice(0, enIdx).trim();
          const enPart = s.slice(enIdx).trim();
          return (viPart ? `<div style="white-space:pre-line;">${escapeHtml(viPart)}</div>` : '')
            + `<div class="jd-en-block" style="white-space:pre-line;">${escapeHtml(enPart)}</div>`;
        }
        return `<div style="white-space:pre-line;">${escapeHtml(s)}</div>`;
      };

      const raciDeptColW = cols.length > 0 ? (68 / cols.length).toFixed(2) : '10';
      const raciCellStyle = (val) => {
        const v = String(val || '').trim().toUpperCase();
        if (v === 'A') return 'background:#ffe4e6 !important; color:#be123c; font-weight:800; text-align:center; vertical-align:middle;';
        if (v === 'R') return 'background:#dbeafe !important; color:#1d4ed8; font-weight:800; text-align:center; vertical-align:middle;';
        if (v === 'C') return 'background:#fef3c7 !important; color:#b45309; font-weight:800; text-align:center; vertical-align:middle;';
        if (v === 'I') return 'background:#f1f5f9 !important; color:#475569; font-weight:700; text-align:center; vertical-align:middle;';
        return 'text-align:center; vertical-align:middle;';
      };

      const buildJdTableHtml = (rowsSlice, pageLabel) => `
        <div class="print-section-break print-jd-page">
          <table class="print-data-table print-jd-table" style="table-layout:fixed; width:100%;">
            <colgroup>
              <col style="width:2.8%;" />
              <col style="width:7.2%;" />
              <col style="width:10%;" />
              <col style="width:23%;" />
              <col style="width:34%;" />
              <col style="width:23%;" />
            </colgroup>
            <thead>
              <tr class="print-spacer-row"><th colspan="6" style="text-align:left; font-size:11pt !important; font-weight:800 !important; color:#1e3a8a !important;">${tOrg('printPart2')}${pageLabel ? ` <span style="font-weight:600; font-size:9pt; color:#64748b;">(${pageLabel})</span>` : ''}</th></tr>
              <tr style="background:#e2e8f0;">
                <th style="text-align:center; padding-left:2px !important; padding-right:2px !important;">STT</th>
                <th>Bộ phận</th>
                <th>Chức danh &amp; Họ tên</th>
                <th>1. Chức năng</th>
                <th>2. Nhiệm vụ &amp; Trách nhiệm</th>
                <th>3. Quyền hạn</th>
              </tr>
            </thead>
            <tbody>
              ${rowsSlice.map(item => `
                <tr data-jd-idx="${item.idx}" class="${item.compact ? 'jd-row-compact' : ''}">
                  <td style="text-align:center; font-weight:700; color:#334155; padding-left:2px !important; padding-right:2px !important;">${item.idx + 1}</td>
                  <td style="font-weight:700; color:#0f172a;">${escapeHtml(item.p.department)}</td>
                  <td>
                    <div style="font-weight:800; color:#1e3a8a;">${escapeHtml(item.p.title)}</div>
                    <div style="font-weight:600; color:#0f172a; margin-top:1px;">${escapeHtml(item.p.name)}</div>
                    ${item.p.phone ? `<div style="font-size:7.6pt; color:#475569; margin-top:1px;">${escapeHtml(item.p.phone)}</div>` : ''}
                  </td>
                  <td>${formatPrintJdText(item.p.jdFunc)}</td>
                  <td>${formatPrintJdText(item.p.jdDuties)}</td>
                  <td>${formatPrintJdText(item.p.jdAuth)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      const jdItems = appState.personnel.map((p, idx) => ({ p, idx, compact: false }));

      printEl.innerHTML = `
        ${fixedFooterHtml}
        <table class="print-master-layout">
          <thead>
            <tr><td>${repeatingHeaderHtml}</td></tr>
          </thead>
          <tfoot>
            <tr><td style="height:15mm;"></td></tr>
          </tfoot>
          <tbody>
            <tr>
              <td>
                ${coverOnly ? coverPageHtml.replace('class="print-cover-page"', 'class="print-cover-page" style="break-after:auto !important; page-break-after:auto !important;"') : coverPageHtml}
                ${coverOnly ? '' : `
                ${orgPagesHtml}

                <!-- PHẦN 2: BẢNG TRÁCH NHIỆM & QUYỀN HẠN (TỰ CHIA TRANG CÂN ĐỐI) -->
                <div id="print-jd-pages-host">
                  ${buildJdTableHtml(jdItems, '')}
                </div>

                <!-- PHẦN 3: QUY TRÌNH PHỐI HỢP GIỮA CÁC BỘ PHẬN TẠI CÔNG TRƯỜNG -->
                <div class="print-section-break">
                  <table class="print-data-table" style="table-layout:fixed; width:100%;">
                    <colgroup>
                      <col style="width:5%;" />
                      <col style="width:19%;" />
                      <col style="width:13%;" />
                      <col style="width:63%;" />
                    </colgroup>
                    <thead>
                      <tr class="print-spacer-row"><th colspan="4" style="text-align:left; font-size:11pt !important; font-weight:800 !important; color:#1e3a8a !important;">${tOrg('printPart3')}</th></tr>
                      <tr style="background:#e2e8f0;">
                        <th style="text-align:center;">Mã QT</th>
                        <th>Tên quy trình phối hợp</th>
                        <th>Bộ phận chủ trì</th>
                        <th>Các bước phối hợp thực hiện</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${appState.processes.map(pr => `
                        <tr>
                          <td style="text-align:center; font-weight:700; color:#581c87;">${escapeHtml(pr.code || '')}</td>
                          <td style="font-weight:700; white-space:pre-line;">${escapeHtml(pr.name || '')}</td>
                          <td style="font-weight:600; color:#1e3a8a; white-space:pre-line;">${escapeHtml(pr.owner || '')}</td>
                          <td style="white-space:pre-line;">${escapeHtml(pr.steps || '')}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>

                <!-- PHẦN 4: MA TRẬN PHỐI HỢP RACI -->
                <div class="print-section-break">
                  <table class="print-data-table" style="table-layout:fixed; width:100%;">
                    <colgroup>
                      <col style="width:5%;" />
                      <col style="width:27%;" />
                      ${cols.map(() => `<col style="width:${raciDeptColW}%;" />`).join('')}
                    </colgroup>
                    <thead>
                      <tr class="print-spacer-row"><th colspan="${cols.length + 2}" style="text-align:left; font-size:11pt !important; font-weight:800 !important; color:#1e3a8a !important;">${tOrg('printPart4')}</th></tr>
                      <tr style="background:#e2e8f0;">
                        <th style="text-align:center;">Mã</th>
                        <th>Đầu việc / Quy trình phối hợp</th>
                        ${cols.map(c => `<th style="text-align:center;">${escapeHtml(c)}</th>`).join('')}
                      </tr>
                    </thead>
                    <tbody>
                      ${appState.raciTasks.map(t => `
                        <tr>
                          <td style="text-align:center; font-weight:700;">${escapeHtml(t.group || '')}</td>
                          <td style="font-weight:600;">${escapeHtml(t.name)}</td>
                          ${cols.map(c => `<td style="${raciCellStyle(t.assignments?.[c])}">${escapeHtml(t.assignments?.[c] || '')}</td>`).join('')}
                        </tr>
                      `).join('')}
                      <tr style="page-break-inside:avoid;">
                        <td colspan="${cols.length + 2}" style="background:#f8fafc !important; padding:7px 10px !important; font-size:8.5pt !important; line-height:1.4;">
                          <div style="font-weight:800; color:#0f172a; margin-bottom:3px;">GHI CHÚ Ý NGHĨA VIẾT TẮT RACI:</div>
                          <div><strong>• R (Responsible – Người thực hiện):</strong> Bộ phận/cá nhân trực tiếp triển khai thực hiện công việc (có thể có nhiều R).</div>
                          <div><strong>• A (Accountable – Người phê duyệt / Chịu trách nhiệm cuối):</strong> Người ra quyết định cuối cùng và chịu trách nhiệm toàn diện (mỗi đầu việc chỉ có duy nhất 1 A).</div>
                          <div><strong>• C (Consulted – Người tham vấn):</strong> Bộ phận chuyên môn được tham khảo ý kiến kỹ thuật trước khi thực hiện/phê duyệt.</div>
                          <div><strong>• I (Informed – Người được thông báo):</strong> Bộ phận được cập nhật tiến độ, kết quả thực hiện để phối hợp công việc liên quan.</div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                `}
              </td>
            </tr>
          </tbody>
        </table>
      `;

      const hdrMm = measurePrintHeaderHeight(printEl);

      // Phân trang cân đối Phần 2 (Trách nhiệm & Quyền hạn) theo chiều cao thực tế trên khổ A3 ngang
      if (!coverOnly && jdItems.length > 1) {
        try {
          const jdHost = printEl.querySelector('#print-jd-pages-host');
          if (jdHost) {
            const probeWrap = document.createElement('div');
            probeWrap.style.cssText = 'position:fixed; left:-99999px; top:0; width:396mm; visibility:hidden; pointer-events:none; font-family:Inter,Arial,sans-serif;';
            probeWrap.innerHTML = buildJdTableHtml(jdItems, '');
            // Áp style bảng in tương đương để đo chính xác chiều cao từng dòng
            const probeStyle = document.createElement('style');
            probeStyle.textContent = `
              .probe-jd table { border-collapse:collapse; width:100%; table-layout:fixed; }
              .probe-jd th, .probe-jd td { border:1px solid #94a3b8; padding:4.5px 6.5px; font-size:8.5pt; line-height:1.35; vertical-align:top; word-wrap:break-word; overflow-wrap:break-word; }
              .probe-jd .jd-en-block { margin-top:4px; padding-top:3px; border-top:1px dashed #cbd5e1; font-size:8pt; line-height:1.3; font-style:italic; }
            `;
            probeWrap.className = 'probe-jd';
            probeWrap.appendChild(probeStyle);
            document.body.appendChild(probeWrap);

            const probeTbl = probeWrap.querySelector('table.print-jd-table');
            const mmToPx = probeWrap.getBoundingClientRect().width / 396;
            const theadPx = probeTbl?.querySelector(':scope > thead')?.getBoundingClientRect().height || (16 * mmToPx);
            // Khổ A3 ngang: 297mm - 20mm lề (@page) - hdrMm - 15mm footer - 8mm dư an toàn chống tràn trang
            const availBodyPx = Math.max(220, (297 - 20 - hdrMm - 15 - 8) * mmToPx - theadPx);

            const rowHeights = Array.from(probeTbl ? probeTbl.querySelectorAll(':scope > tbody > tr') : []).map(tr => tr.getBoundingClientRect().height);
            document.body.removeChild(probeWrap);

            // Đánh dấu thu gọn nhẹ cho các dòng quá cao (> 88% chiều cao trang) để không bị cắt đáy
            rowHeights.forEach((h, i) => {
              if (h > availBodyPx * 0.88) {
                jdItems[i].compact = true;
                rowHeights[i] = h * 0.86;
              }
            });

            // Tính số trang tối thiểu cần thiết (greedy pack)
            let minPages = 1, accH = 0;
            for (const h of rowHeights) {
              if (accH > 0 && accH + h > availBodyPx) {
                minPages++;
                accH = h;
              } else {
                accH += h;
              }
            }

            let pages = [jdItems];
            if (minPages > 1) {
              // Chia đều n dòng thành minPages trang bằng quy hoạch động (minimize chiều cao trang cao nhất)
              const n = rowHeights.length;
              const pref = new Array(n + 1).fill(0);
              for (let i = 0; i < n; i++) pref[i + 1] = pref[i] + rowHeights[i];

              const INF = 1e12;
              const dp = Array.from({ length: minPages + 1 }, () => new Array(n + 1).fill(INF));
              const split = Array.from({ length: minPages + 1 }, () => new Array(n + 1).fill(0));
              dp[0][0] = 0;
              for (let p = 1; p <= minPages; p++) {
                for (let i = p; i <= n; i++) {
                  for (let j = p - 1; j < i; j++) {
                    const segH = pref[i] - pref[j];
                    if (segH > availBodyPx && i - j > 1) continue;
                    const cost = Math.max(dp[p - 1][j], segH);
                    if (cost < dp[p][i]) {
                      dp[p][i] = cost;
                      split[p][i] = j;
                    }
                  }
                }
              }

              const builtPages = [];
              if (dp[minPages][n] < INF) {
                let cur = n;
                for (let p = minPages; p >= 1; p--) {
                  const prev = split[p][cur];
                  builtPages.unshift(jdItems.slice(prev, cur));
                  cur = prev;
                }
              } else {
                let curPage = [], curH = 0;
                jdItems.forEach((it, idx) => {
                  const h = rowHeights[idx];
                  if (curPage.length && curH + h > availBodyPx) {
                    builtPages.push(curPage);
                    curPage = [it];
                    curH = h;
                  } else {
                    curPage.push(it);
                    curH += h;
                  }
                });
                if (curPage.length) builtPages.push(curPage);
              }
              if (builtPages.length > 0) pages = builtPages;
            }

            // Render lại các trang Phần 2 và phân bố chiều cao đều khít hết trang A3 (không còn khoảng trắng dưới đáy & không tràn trang)
            jdHost.innerHTML = pages.map((slice, pIdx) =>
              buildJdTableHtml(slice, pages.length > 1 ? `Trang ${pIdx + 1}/${pages.length}` : '')
            ).join('');

            const targetBodyMm = Math.max(120, availBodyPx / mmToPx);
            const renderedPages = Array.from(jdHost.querySelectorAll('.print-jd-page'));
            renderedPages.forEach((pgEl, pIdx) => {
              const slice = pages[pIdx] || [];
              const tbl = pgEl.querySelector('table.print-jd-table');
              if (!slice.length || !tbl) return;
              const sumNaturalPx = slice.reduce((acc, it) => acc + (rowHeights[it.idx] || 0), 0);
              const sumNaturalMm = sumNaturalPx / mmToPx;
              if (sumNaturalMm > 0 && sumNaturalMm < targetBodyMm) {
                const extraMm = targetBodyMm - sumNaturalMm;
                const extraPerRowMm = extraMm / slice.length;
                const trs = Array.from(tbl.querySelectorAll(':scope > tbody > tr'));
                trs.forEach((tr, rIdx) => {
                  const it = slice[rIdx];
                  if (!it) return;
                  const baseMm = (rowHeights[it.idx] || 0) / mmToPx;
                  const finalRowMm = (baseMm + extraPerRowMm).toFixed(2) + 'mm';
                  tr.style.height = finalRowMm;
                  if (tr.firstElementChild) tr.firstElementChild.style.height = finalRowMm;
                });
              }
            });

            // Phân bố đều chiều cao trang cho Phần 3 (Quy trình) & Phần 4 (RACI) nếu nằm gọn trong 1 trang A3
            const allOrgTables = Array.from(printEl.querySelectorAll('table.print-data-table:not(.print-jd-table)'));
            allOrgTables.forEach((tbl) => {
              const bodyRows = Array.from(tbl.querySelectorAll(':scope > tbody > tr'));
              if (bodyRows.length < 2) return;
              const pWrap = document.createElement('div');
              pWrap.style.cssText = 'position:fixed; left:-99999px; top:0; width:396mm; visibility:hidden; pointer-events:none; font-family:Inter,Arial,sans-serif;';
              pWrap.className = 'probe-jd';
              const cloned = tbl.cloneNode(true);
              pWrap.appendChild(cloned);
              const st = document.createElement('style');
              st.textContent = '.probe-jd table{border-collapse:collapse;width:100%;table-layout:fixed;}.probe-jd th,.probe-jd td{border:1px solid #94a3b8;padding:4.5px 6.5px;font-size:8.5pt;line-height:1.35;vertical-align:top;}';
              pWrap.appendChild(st);
              document.body.appendChild(pWrap);
              const thH = cloned.querySelector(':scope > thead')?.getBoundingClientRect().height || (16 * mmToPx);
              const rHs = Array.from(cloned.querySelectorAll(':scope > tbody > tr')).map(r => r.getBoundingClientRect().height);
              document.body.removeChild(pWrap);
              const availPx = Math.max(200, (297 - 20 - hdrMm - 15 - 8) * mmToPx - thH);
              const sumPx = rHs.reduce((a, b) => a + b, 0);
              if (sumPx > 0 && sumPx < availPx) {
                const extraMm = (availPx - sumPx) / mmToPx;
                if (extraMm > 4) {
                  const stretchIndices = bodyRows.map((tr, i) => (tr.children.length === 1 && tr.children[0].colSpan > 1) ? -1 : i).filter(i => i >= 0);
                  if (stretchIndices.length > 0) {
                    const addPerRowMm = extraMm / stretchIndices.length;
                    stretchIndices.forEach(i => {
                      const tr = bodyRows[i];
                      const finalH = ((rHs[i] / mmToPx) + addPerRowMm).toFixed(2) + 'mm';
                      tr.style.height = finalH;
                      if (tr.firstElementChild) tr.firstElementChild.style.height = finalH;
                    });
                  }
                }
              }
            });
          }
        } catch (e) {
          console.warn('Balanced JD print pagination fallback:', e);
        }
      }
      const pImgs = Array.from(printEl.querySelectorAll('.print-org-frame img'));
      if (pImgs.length) {
        // Giữ nguyên tỷ lệ chuẩn (contain) nếu ảnh lệch tỷ lệ khung > 6% để tránh kéo giãn làm nhòe/méo chữ
        const frameW = 420 - 24;
        const frameH = 297 - 20 - hdrMm - 9 - 2 - 6;
        const frameRatio = frameW / Math.max(1, frameH);
        await Promise.all(pImgs.map(async (pImg) => {
          const imgRatio = parseFloat(pImg.dataset.ratio || '0') || 0;
          if (imgRatio > 0) {
            const diff = Math.max(imgRatio / frameRatio, frameRatio / imgRatio) - 1;
            if (diff > 0.06) pImg.classList.add('fit-contain');
          }
        }));
      }
      await preloadAndDecodePrintImages(printEl);
      const cleanupOrgPrint = () => {
        if (printEl) printEl.innerHTML = '';
        window.removeEventListener('afterprint', cleanupOrgPrint);
      };
      window.addEventListener('afterprint', cleanupOrgPrint);
      requestAnimationFrame(() => setTimeout(() => window.print(), 120));
    }
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        if (typeof activeModule !== 'undefined' && activeModule === 'org') {
          e.preventDefault();
          prepareAndPrint();
        } else if (typeof activeModule !== 'undefined' && activeModule === 'mob' && typeof triggerMobPrint === 'function') {
          e.preventDefault();
          triggerMobPrint();
        } else if (typeof activeModule !== 'undefined' && activeModule === 'schedule' && typeof activeScheduleSubTab !== 'undefined' && activeScheduleSubTab === 'timeline' && typeof printScheduleTl3 === 'function') {
          e.preventDefault();
          printScheduleTl3();
        } else if (typeof activeModule !== 'undefined' && (activeModule === 'narrative' || activeModule === 'qaqc' || activeModule === 'me' || activeModule === 'ms') && typeof printEmbeddedDossier === 'function') {
          e.preventDefault();
          printEmbeddedDossier(activeModule);
        }
      }
    });




    // =========================================================================
    // UNIFIED ASTRYX SUITE CONTROLLER (MODULE SWITCHER + 7 THEMES + CLOUD BRIDGE)
    // =========================================================================
    let activeModule = 'org'; // 'mob' | 'org'

    function arrayBufferToBase64(buffer) {
      const bytes = new Uint8Array(buffer);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    }

    function base64ToArrayBuffer(b64) {
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes.buffer;
    }

    function serializeUnifiedPayload(options = {}) {
      const forCloud = !!(options && options.forCloud);
      const targetSlug = (options && options.slug) || (typeof currentSlug !== 'undefined' ? currentSlug : '');
      let orgClone = null;
      if (typeof appState !== 'undefined' && appState) {
        orgClone = { ...appState };
        delete orgClone._orgSlug;
        delete orgClone.adminPassword;
        if (orgClone.orgFile) {
          if (forCloud && targetSlug) {
            if (orgClone.orgFile.isStaticVercel || orgClone.orgFile.type === 'static-vercel') {
              orgClone.orgFile = {
                type: 'static-vercel',
                name: orgClone.orgFile.name || (targetSlug + '.pdf'),
                staticUrl: orgClone.orgFile.staticUrl || (`assets/org/${targetSlug}.pdf`)
              };
            } else {
              orgClone.orgFile = {
                type: 'cloud-ref',
                name: orgClone.orgFile.name || 'org-chart',
                refSlug: '_org_' + targetSlug
              };
            }
          } else if (orgClone.orgFile.type === 'pdf' && orgClone.orgFile.pdfBytes) {
            try {
              const byteLen = orgClone.orgFile.pdfBytes.byteLength || 0;
              if (byteLen > 0 && byteLen <= 8 * 1024 * 1024) {
                orgClone.orgFile = {
                  type: 'pdf',
                  name: orgClone.orgFile.name,
                  pdfBase64: arrayBufferToBase64(orgClone.orgFile.pdfBytes)
                };
              } else {
                orgClone.orgFile = { type: 'pdf', name: orgClone.orgFile.name, tooLargeForJson: true };
              }
            } catch (e) {
              orgClone.orgFile = null;
            }
          }
        }
      }
      let cttSnap = (typeof state !== 'undefined' && state && state.cttDossierData) ? state.cttDossierData : null;
      try {
        const nf = document.getElementById('narrativeDossierFrame');
        if (nf && nf.contentWindow && nf.contentWindow.cbcHostBridge && typeof nf.contentWindow.cbcHostBridge.getCttState === 'function') {
          const live = nf.contentWindow.cbcHostBridge.getCttState();
          if (live && (
            Object.keys(live.customImgs || {}).length > 0 ||
            (live.deletedFigs || []).length > 0 ||
            (live.insertedFigs || []).length > 0 ||
            Object.keys(live.customContent || {}).length > 0 ||
            live.autoLayout === false ||
            cttSnap
          )) {
            cttSnap = live;
            if (typeof state !== 'undefined' && state) state.cttDossierData = live;
          }
        }
      } catch (e) {}
      const { cttDossierData: _omitCttFromMain, ...stateCopy } = state || {};
      if (forCloud && targetSlug && typeof SPLIT_MODULE_FILE_SPECS !== 'undefined') {
        const splitMap = { ...(stateCopy._splitFiles || {}) };
        for (const spec of SPLIT_MODULE_FILE_SPECS) {
          const arr = Array.isArray(stateCopy[spec.stateKey]) ? stateCopy[spec.stateKey] : [];
          const hasCloudItems = arr.some(x => x && !x.isStaticVercel);
          if (hasCloudItems || splitMap[spec.key]) {
            splitMap[spec.key] = spec.prefix + targetSlug;
          }
          delete stateCopy[spec.stateKey];
        }
        if (Object.keys(splitMap).length > 0) {
          stateCopy._splitFiles = splitMap;
        }
      }
      return { ...stateCopy, orgDossier: orgClone };
    }

    // Dự án chưa có hồ sơ Tổ chức & RACI: dùng hồ sơ trống, không giữ lại nhân sự / sơ đồ của dự án trước
    function resetOrgForProject(proj) {
      const p = proj || {};
      appState = {
        ...JSON.parse(ORG_BLANK_JSON),
        lang: appState.lang,
        adminPassword: appState.adminPassword
      };
      appState.project = { name: p.name || '', code: p.package || p.packageName || '', location: p.location || '', client: p.client || '', tvgs: '', contractor: p.contractor || '', date: '' };
      appState.hf.headerCenter = p.name || '';
      appState.hf.headerRight = '';
      initDefaultRaciTasks();
    }

    function clearOrgChartViewer() {
      if (pdfDoc && typeof pdfDoc.destroy === 'function') {
        try { pdfDoc.destroy(); } catch (e) {}
      }
      pdfDoc = null;
      if (typeof invalidateOrgPrintCache === 'function') invalidateOrgPrintCache();
      const cv = document.getElementById('viewer-pdf-canvas');
      if (cv) { cv.width = 0; cv.height = 0; }
      const im = document.getElementById('viewer-image');
      if (im) { im.onload = null; im.removeAttribute('src'); }
      const hide = (id, off) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', off); };
      hide('viewer-empty-state', false);
      hide('viewer-transform-layer', true);
      const ctl = document.getElementById('pdf-page-controls');
      if (ctl) { ctl.classList.add('hidden'); ctl.classList.remove('flex'); }
    }

    async function hydrateUnifiedPayload(cloudData, slug, switching = false) {
      if (!cloudData || typeof cloudData !== 'object') return;
      const { orgDossier, ...mobData } = cloudData;
      window._splitFilesLoaded = {};
      window._staticSchedCheckedSlug = null;
      if (typeof activeScheduleFileId !== 'undefined') activeScheduleFileId = null;
      if (mobData && mobData.project) {
        state = mobData;
        if (typeof activeModule !== 'undefined') {
          if (activeModule === 'schedule' && typeof activeScheduleSubTab !== 'undefined' && activeScheduleSubTab === 'files' && typeof loadScheduleFilesIfNeeded === 'function') {
            loadScheduleFilesIfNeeded(slug);
          } else if (state._splitFiles && typeof loadModuleFilesFromCloud === 'function') {
            const modMap = { temp: 'temp', qaqc: 'qaqc', narrative: 'narr', me: 'me' };
            if (modMap[activeModule]) loadModuleFilesFromCloud(modMap[activeModule], slug);
          }
          if (activeModule === 'narrative' && typeof cbcEmbeddedState !== 'undefined' && cbcEmbeddedState?.narrative?.dossierId === 'ctt' && typeof loadCttFromCloud === 'function' && slug) {
            window._cttCloudLoadedSlug = slug;
            loadCttFromCloud(slug);
          }
        }
      }
      if (orgDossier && typeof orgDossier === 'object') {
        const cloned = { ...orgDossier };
        if (cloned.orgFile && cloned.orgFile.type === 'pdf' && cloned.orgFile.pdfBase64) {
          try {
            cloned.orgFile = {
              type: 'pdf',
              name: cloned.orgFile.name,
              pdfBytes: base64ToArrayBuffer(cloned.orgFile.pdfBase64)
            };
          } catch (e) {
            console.warn('PDF decode warning:', e);
          }
        }
        if (switching) resetOrgForProject(mobData.project);
        window._orgCloudLoadedSlug = null;
        window._staticOrgCheckedSlug = null;
        appState = { ...appState, ...cloned, _orgSlug: slug || '' };
        if (typeof saveToIndexedDB === 'function') await saveToIndexedDB();
        clearOrgChartViewer();
        if (typeof activeModule !== 'undefined' && activeModule === 'org') {
          const loadedStatic = typeof tryLoadStaticOrgFile === 'function' ? await tryLoadStaticOrgFile(slug) : false;
          if (!loadedStatic) {
            if (appState.orgFile && appState.orgFile.type === 'cloud-ref' && typeof loadOrgFileFromCloud === 'function') {
              loadOrgFileFromCloud(slug);
            } else if (appState.orgFile && (appState.orgFile.pdfBytes || appState.orgFile.dataUrl) && typeof restoreOrgViewerFromState === 'function') {
              try { await restoreOrgViewerFromState(); } catch (e) {}
            }
          }
        } else if (appState.orgFile && appState.orgFile.type !== 'cloud-ref' && appState.orgFile.type !== 'static-vercel' && (appState.orgFile.pdfBytes || appState.orgFile.dataUrl) && typeof restoreOrgViewerFromState === 'function') {
          try { await restoreOrgViewerFromState(); } catch (e) {}
        }
      } else if (slug && (switching || (appState._orgSlug && appState._orgSlug !== slug))) {
        resetOrgForProject(mobData.project);
        appState._orgSlug = slug;
        if (typeof saveToIndexedDB === 'function') await saveToIndexedDB();
        clearOrgChartViewer();
      }
      if (typeof syncDossierFramesMeta === 'function') {
        try { syncDossierFramesMeta(); } catch (e) {}
      }
    }

    function syncModuleHeaders() {
      const p = (typeof state !== 'undefined' && state && state.project) ? state.project : {};
      const orgLogos = (typeof appState !== 'undefined' && appState && appState.logos) ? appState.logos : {};
      const contractor = p.contractor || 'CBC - Civil & Building Construction';
      const client = p.client || 'TH Group';
      const projName = p.name || 'DỰ ÁN XÂY DỰNG';
      const contractorLogo = p.contractorLogo || orgLogos.contractor || '';
      const clientLogo = p.clientLogo || orgLogos.client || '';
      const tvgsLogo = orgLogos.tvgs || '';

      // Sync TVGS logo into Module 1 web header & print header
      const setLogoWrap = (wrapId, imgId, src) => {
        const w = document.getElementById(wrapId);
        const im = document.getElementById(imgId);
        if (!w || !im) return;
        if (src) { im.src = src; w.classList.remove('hidden'); }
        else { w.classList.add('hidden'); }
      };
      setLogoWrap('hdrMobTvgsLogoWrap', 'hdrMobTvgsLogoImg', tvgsLogo);
      setLogoWrap('printTvgsLogoBox', 'printTvgsLogoImg', tvgsLogo);
      if (typeof syncScheduleTl3Logos === 'function') syncScheduleTl3Logos();

      [
        ['orgHdrContractor', 'orgHdrClient', 'orgHdrProjectName', 'orgHdrContractorLogoImg', 'orgHdrContractorLogoPlaceholder', 'orgHdrClientLogoWrap', 'orgHdrClientLogoImg', null, null],
        ['tempHdrContractor', 'tempHdrClient', 'tempHdrProjectName', 'tempHdrContractorLogoImg', 'tempHdrContractorLogoPlaceholder', 'tempHdrClientLogoWrap', 'tempHdrClientLogoImg', 'tempHdrTvgsLogoWrap', 'tempHdrTvgsLogoImg'],
        ['scheduleHdrContractor', 'scheduleHdrClient', 'scheduleHdrProjectName', 'scheduleHdrContractorLogoImg', 'scheduleHdrContractorLogoPlaceholder', 'scheduleHdrClientLogoWrap', 'scheduleHdrClientLogoImg', 'scheduleHdrTvgsLogoWrap', 'scheduleHdrTvgsLogoImg'],
        ['qaqcHdrContractor', 'qaqcHdrClient', 'qaqcHdrProjectName', 'qaqcHdrContractorLogoImg', 'qaqcHdrContractorLogoPlaceholder', 'qaqcHdrClientLogoWrap', 'qaqcHdrClientLogoImg', 'qaqcHdrTvgsLogoWrap', 'qaqcHdrTvgsLogoImg'],
        ['narrativeHdrContractor', 'narrativeHdrClient', 'narrativeHdrProjectName', 'narrativeHdrContractorLogoImg', 'narrativeHdrContractorLogoPlaceholder', 'narrativeHdrClientLogoWrap', 'narrativeHdrClientLogoImg', 'narrativeHdrTvgsLogoWrap', 'narrativeHdrTvgsLogoImg'],
        ['meHdrContractor', 'meHdrClient', 'meHdrProjectName', 'meHdrContractorLogoImg', 'meHdrContractorLogoPlaceholder', 'meHdrClientLogoWrap', 'meHdrClientLogoImg', 'meHdrTvgsLogoWrap', 'meHdrTvgsLogoImg'],
        ['notesHdrContractor', 'notesHdrClient', 'notesHdrProjectName', 'notesHdrContractorLogoImg', 'notesHdrContractorLogoPlaceholder', 'notesHdrClientLogoWrap', 'notesHdrClientLogoImg', 'notesHdrTvgsLogoWrap', 'notesHdrTvgsLogoImg'],
        ['msHdrContractor', 'msHdrClient', 'msHdrProjectName', 'msHdrContractorLogoImg', 'msHdrContractorLogoPlaceholder', 'msHdrClientLogoWrap', 'msHdrClientLogoImg', 'msHdrTvgsLogoWrap', 'msHdrTvgsLogoImg']
      ].forEach(([cId, clId, pId, imgId, phId, clWrapId, clImgId, tvWrapId, tvImgId]) => {
        const cEl = document.getElementById(cId);
        const clEl = document.getElementById(clId);
        const pEl = document.getElementById(pId);
        const imgEl = document.getElementById(imgId);
        const phEl = document.getElementById(phId);
        if (cEl) cEl.textContent = contractor;
        if (clEl) clEl.textContent = client;
        if (pEl) pEl.textContent = projName;
        if (imgEl && phEl) {
          const mod2OwnContractor = (imgId === 'orgHdrContractorLogoImg' && orgLogos.contractor);
          if (contractorLogo && !mod2OwnContractor) {
            imgEl.src = contractorLogo;
            imgEl.classList.remove('hidden');
            phEl.classList.add('hidden');
          } else if (mod2OwnContractor) {
            imgEl.classList.add('hidden');
            phEl.classList.add('hidden');
          } else {
            imgEl.classList.add('hidden');
            phEl.classList.remove('hidden');
          }
        }
        if (clWrapId && clImgId) {
          const skipForMod2 = (clWrapId === 'orgHdrClientLogoWrap' && orgLogos.client);
          setLogoWrap(clWrapId, clImgId, skipForMod2 ? '' : clientLogo);
        }
        if (tvWrapId && tvImgId) setLogoWrap(tvWrapId, tvImgId, tvgsLogo);
      });
      if (typeof applyWebHeaderFooter === 'function') applyWebHeaderFooter();
      if (typeof syncDossierFramesMeta === 'function') syncDossierFramesMeta();
    }

    // =========================================================================
    // AUTO-SYNC: PHÂN HỆ 1 (DANH SÁCH NHÂN SỰ) → PHÂN HỆ 3 (KỸ SƯ & BCH)
    // =========================================================================
    function normalizeOrgRoleKey(title) {
      return String(title || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd').replace(/Đ/g, 'D')
        .replace(/[–—−]/g, '-')
        .replace(/[.,()\/&]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
    }

    function mapOrgDeptToStaffGroup(dept, title) {
      const tNorm = normalizeOrgRoleKey(title);
      const dNorm = normalizeOrgRoleKey(dept);
      const combined = `${tNorm} ${dNorm}`;
      if (/temporary mep|storekeeper|thu kho|dien nuoc tam|dien may|kho bai|survey|trac dac|shop\s*drw|shopdrawing|bien phap|bptc|technical/.test(combined)) {
        return 'Trắc đạc & Kỹ thuật';
      }
      if (/hsse|hse|an toan|safety|moi truong/.test(combined)) {
        return 'HSSE & An toàn';
      }
      if (/qa\s*qc|qaqc|\bqa\b|\bqc\b|\bqs\b|chat luong|khoi luong|dinh gia|thanh toan/.test(combined)) {
        return 'QA/QC/QS';
      }
      if (/ban chi huy|project manager|project director|site manager|deputy site|deputy pm|chi huy truong|chi huy pho|giam doc du an|construction manager|\bmanagement\b/.test(combined)) {
        return 'Ban chỉ huy';
      }
      if (/mepf|\bmep\b|co dien|hvac|pccc|cap thoat|kho lanh|bms|dien nhe/.test(combined)) {
        return 'MEPF';
      }
      return 'Giám sát xây dựng';
    }

    const ORG_TO_MOB_ROLE_MAP = [
      { re: /^(project director)$/, vi: 'Giám đốc Dự án', en: 'Project Director', zh: '项目总监' },
      { re: /^(project manager|pm|giam doc du an)$/, vi: 'Giám đốc Dự án', en: 'Project Manager', zh: '项目经理' },
      { re: /^(construction manager)$/, vi: 'Chỉ huy trưởng', en: 'Construction Manager', zh: '施工经理' },
      { re: /^(site manager|chi huy truong)$/, vi: 'Chỉ huy trưởng', en: 'Site Manager', zh: '现场经理 / 项目总指挥' },
      { re: /^(deputy site manager (civil|csa|civil works)|deputy pm (civil|csa)|chi huy pho (xay dung|csa))$/, vi: 'Chỉ huy phó (Xây dựng - CSA)', en: 'Deputy Site Manager (CSA)', zh: '副现场经理（土建 / CSA）' },
      { re: /^(deputy site manager (mepf|mep|mepf works)|deputy pm (mepf|mep)|chi huy pho (mepf|mep|co dien))$/, vi: 'Chỉ huy phó (MEPF)', en: 'Deputy Site Manager (MEPF)', zh: '副现场经理（机电 / MEPF）' },
      { re: /^(deputy site manager (steel|steel str|steel structure)|chi huy pho (kct|ket cau thep|steel))$/, vi: 'Chỉ huy phó (Kết cấu thép - Steel)', en: 'Deputy Site Manager (Steel)', zh: '副现场经理（钢结构 / Steel）' },
      { re: /^(deputy site manager|deputy project manager|deputy pm|chi huy pho)$/, vi: 'Chỉ huy phó', en: 'Deputy Site Manager', zh: '副现场经理' },
      { re: /^(safety manager)$/, vi: 'Quản lý HSSE', en: 'Safety Manager', zh: '安全经理' },
      { re: /^(hsse manager|hse manager|quan ly hsse|quan ly an toan)$/, vi: 'Quản lý HSSE', en: 'HSSE Manager', zh: 'HSSE经理' },
      { re: /^(hsse supervisor|hse supervisor|hsse officer|hse officer|safety supervisor|safety officer|giam sat an toan|gs an toan)$/, vi: 'GS An toàn (HSSE)', en: 'HSSE Supervisor', zh: 'HSSE安全主管' },
      { re: /^(qa\s*qc manager|qaqc manager|truong phong qa\s*qc)$/, vi: 'Quản lý QA/QC', en: 'QA/QC Manager', zh: 'QA/QC经理' },
      { re: /^(qa\s*qc engineer|qaqc engineer|ky su qa\s*qc|qa\s*qc|qaqc)$/, vi: 'Kỹ sư QA/QC', en: 'QA/QC Engineer', zh: 'QA/QC工程师' },
      { re: /^(qs manager|truong phong qs)$/, vi: 'Quản lý QS', en: 'QS Manager', zh: '造价/合约经理 (QS)' },
      { re: /^(qs engineer|ky su qs|quantity surveyor|qs)$/, vi: 'Kỹ sư QS', en: 'QS Engineer', zh: '造价/工程量工程师 (QS)' },
      { re: /^(supervisor\s*-?\s*csa|csa supervisor|civil\s+structural supervisor|civil supervisor|civil site engineer|ky su xay dung|giam sat xay dung)$/, vi: 'Kỹ sư Giám sát Xây dựng (CSA)', en: 'Civil & Structural Supervisor (CSA)', zh: '土建施工主管 (CSA)' },
      { re: /^(supervisor\s*-?\s*(steel|steel str|steel structure)|steel str|steel structure supervisor|steel structure engineer|steel supervisor|ky su kct|giam sat ket cau thep)$/, vi: 'Kỹ sư Giám sát Kết cấu thép (Steel)', en: 'Steel Structure Supervisor', zh: '钢结构施工主管 (Steel)' },
      { re: /^(site engineer|site supervisor|supervisor|ky su hien truong)$/, vi: 'Kỹ sư Giám sát Hiện trường', en: 'Site Supervisor', zh: '现场施工主管' },
      { re: /^(infrastructure engineer|infrastructure supervisor|ky su ha tang|ky su ha tang ky thuat|ha tang)$/, vi: 'Kỹ sư Hạ tầng kỹ thuật', en: 'Infrastructure Engineer', zh: '基础设施工程师' },
      { re: /^(mepf coordinator|mep coordinator|dieu phoi mepf|dieu phoi mep|dieu phoi thi cong mepf)$/, vi: 'Điều phối thi công MEPF', en: 'MEPF Coordinator', zh: '机电协调工程师 (MEPF)' },
      { re: /^(mepf supervisor|mep supervisor|giam sat mepf|giam sat co dien)$/, vi: 'Giám sát Cơ điện (MEPF)', en: 'MEPF Supervisor', zh: '机电施工主管 (MEPF)' },
      { re: /^(mepf engineer|mep engineer|ky su co dien|ky su mepf|ky su mep)$/, vi: 'Kỹ sư Cơ điện (MEPF)', en: 'MEPF Engineer', zh: '机电工程师 (MEPF)' },
      { re: /^(surveyor\s*-?\s*(steel|steel str|steel structure)|trac dac kct|trac dac ket cau thep)$/, vi: 'Kỹ sư Trắc đạc (Kết cấu thép - Steel)', en: 'Surveyor (Steel Structure)', zh: '钢结构测量工程师 (Steel)' },
      { re: /^(surveyor|site surveyor|land surveyor|trac dac|ky su trac dac)$/, vi: 'Kỹ sư Trắc đạc', en: 'Surveyor', zh: '测量工程师' },
      { re: /^(shop\s*drw|shopdrawing|shop drawing|shop\s*drw\s*engineer|shop drawing engineer|shop drawing\s+method statement|bien phap|method statement|ky su bien phap)$/, vi: 'Kỹ sư Biện pháp & Shopdrawing', en: 'Shop Drawing & Method Statement Engineer', zh: '施工方案与深化图工程师' },
      { re: /^(temporary mep\s+storekeeper|temporary mep|storekeeper|thu kho|dien nuoc tam|thu kho\s+dien nuoc tam)$/, vi: 'Thủ kho & Điện nước tạm', en: 'Temporary MEP & Storekeeper', zh: '仓管与临水临电技术员' },
      { re: /^(admin|site admin|admin nurse|site admin\s+nurse|hanh chinh|hanh chinh cong truong|thu ky cong truong)$/, vi: 'Hành chính công trường', en: 'Site Admin', zh: '现场行政专员' },
      { re: /^(planning engineer|planner|ky su ke hoach|ke hoach tien do)$/, vi: 'Kỹ sư Kế hoạch Tiến độ', en: 'Planning Engineer', zh: '计划进度工程师' },
      { re: /^(document controller|doc controller|kiem soat ho so|ho so chat luong)$/, vi: 'Kiểm soát Hồ sơ', en: 'Document Controller', zh: '文档控制专员' }
    ];

    function formatOrgRoleQualifier(rawQual) {
      const qClean = String(rawQual || '').replace(/\s+/g, ' ').trim();
      if (!qClean) return null;
      const qNorm = normalizeOrgRoleKey(qClean);
      if (/^(steel|steel str|steel structure|steel works|kct|ket cau thep)$/.test(qNorm)) {
        const isStruct = /str|structure|kct|ket cau/.test(qNorm);
        return {
          vi: isStruct ? 'Kết cấu thép - Steel' : 'Steel',
          en: isStruct ? 'Steel Structure' : 'Steel',
          zh: '钢结构 / Steel'
        };
      }
      if (/^(csa|civil|civil works|xay dung)$/.test(qNorm)) {
        return {
          vi: 'Xây dựng - CSA',
          en: /civil works/.test(qNorm) ? 'Civil Works' : 'CSA',
          zh: '土建 / CSA'
        };
      }
      if (/^(mepf|mep|co dien)$/.test(qNorm)) {
        return { vi: 'MEPF', en: 'MEPF', zh: '机电 / MEPF' };
      }
      if (/^(mepf works|mep works)$/.test(qNorm)) {
        return { vi: 'MEPF Works', en: 'MEPF Works', zh: '机电 / MEPF Works' };
      }
      if (/^(electrical|dien)$/.test(qNorm)) {
        return { vi: 'Điện - Electrical', en: 'Electrical', zh: '电气' };
      }
      if (/^(hvac|dieu hoa|thong gio)$/.test(qNorm)) {
        return { vi: 'HVAC', en: 'HVAC', zh: '暖通 / HVAC' };
      }
      if (/^(fire fighting|firefighting|pccc)$/.test(qNorm)) {
        return { vi: 'PCCC', en: 'Fire Fighting', zh: '消防' };
      }
      if (/^(plumbing|cap thoat nuoc)$/.test(qNorm)) {
        return { vi: 'Cấp thoát nước', en: 'Plumbing', zh: '给排水' };
      }
      if (/^(infrastructure|infra|ha tang)$/.test(qNorm)) {
        return { vi: 'Hạ tầng', en: 'Infrastructure', zh: '基础设施' };
      }
      if (/^(finishing|hoan thien)$/.test(qNorm)) {
        return { vi: 'Hoàn thiện', en: 'Finishing', zh: '装修' };
      }
      // Giữ nguyên hậu tố chuyên ngành đặc thù từ Phân hệ 1 (không cắt bỏ)
      return { vi: qClean, en: qClean, zh: qClean };
    }

    function appendRoleQualifier(baseText, qualText) {
      if (!baseText || !qualText) return baseText || '';
      const bNorm = normalizeOrgRoleKey(baseText);
      const qNorm = normalizeOrgRoleKey(qualText);
      if (qNorm && bNorm.includes(qNorm)) return baseText;
      // Nếu tên gốc đã có ngoặc đơn (vd: "GS An toàn (HSSE)"), nối bằng " – " cho gọn và rõ
      return baseText.includes('(') ? `${baseText} – ${qualText}` : `${baseText} (${qualText})`;
    }

    function resolveOrgTitleBilingual(rawTitle) {
      const clean = String(rawTitle || '').replace(/\s+/g, ' ').trim();
      if (!clean) return { name: 'Kỹ sư hiện trường', nameEn: 'Site Engineer', nameZh: '现场工程师' };
      // 1) Khớp trực tiếp từ điển ROLE_DICT hiện có
      if (typeof ROLE_DICT !== 'undefined' && ROLE_DICT[clean]) {
        return { name: clean, nameEn: ROLE_DICT[clean][0] || '', nameZh: ROLE_DICT[clean][1] || '' };
      }
      const hasVnAccents = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(clean);
      const norm = normalizeOrgRoleKey(clean);
      // 2) Khớp toàn chuỗi trước (các chức danh ghép chuẩn như "DEPUTY SITE MANAGER (CSA)", "Supervisor – Steel Str")
      for (const entry of ORG_TO_MOB_ROLE_MAP) {
        if (entry.re.test(norm)) {
          return {
            name: hasVnAccents ? clean : entry.vi,
            nameEn: entry.en,
            nameZh: entry.zh
          };
        }
      }
      // 3) Tách hậu tố chuyên ngành trong ngoặc đơn "(Steel)", "(MEPF Works)", "( CSA )" hoặc sau dấu gạch " – Steel"
      let basePart = '';
      let qualPart = '';
      const parenMatch = clean.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
      if (parenMatch) {
        basePart = parenMatch[1].trim();
        qualPart = parenMatch[2].trim();
      } else {
        const dashMatch = clean.match(/^(.+?)\s*[–—-]\s*([^-–—]+)$/);
        if (dashMatch) {
          basePart = dashMatch[1].trim();
          qualPart = dashMatch[2].trim();
        }
      }
      if (basePart && qualPart) {
        const baseNorm = normalizeOrgRoleKey(basePart);
        const qualFmt = formatOrgRoleQualifier(qualPart);
        for (const entry of ORG_TO_MOB_ROLE_MAP) {
          if (entry.re.test(baseNorm)) {
            return {
              name: hasVnAccents ? clean : appendRoleQualifier(entry.vi, qualFmt ? qualFmt.vi : qualPart),
              nameEn: appendRoleQualifier(entry.en, qualFmt ? qualFmt.en : qualPart),
              nameZh: appendRoleQualifier(entry.zh, qualFmt ? qualFmt.zh : qualPart)
            };
          }
        }
      }
      return { name: clean, nameEn: '', nameZh: '' };
    }

    function updateMatrixOrgSyncBadge() {
      const badge = document.getElementById('matrixOrgSyncBadge');
      const txt = document.getElementById('matrixOrgSyncBadgeText');
      if (!badge || !txt) return;
      const personnel = (typeof appState !== 'undefined' && appState && Array.isArray(appState.personnel))
        ? appState.personnel.filter(p => p && ((p.title || '').trim() || (p.name || '').trim()))
        : [];
      const syncedCount = (typeof state !== 'undefined' && state && Array.isArray(state.staffRoles))
        ? state.staffRoles.filter(r => r && r.orgSynced).length
        : 0;
      if (personnel.length > 0 && syncedCount > 0) {
        txt.textContent = `Đồng bộ Phân hệ 1: ${personnel.length} NS / ${syncedCount} chức danh`;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    function syncStaffRolesFromOrgPersonnel(opts = {}) {
      if (typeof appState === 'undefined' || !appState || !Array.isArray(appState.personnel)) return false;
      if (typeof state === 'undefined' || !state || !state.project) return false;

      const validPeople = appState.personnel.filter(p => p && ((p.title || '').trim() || (p.name || '').trim()));
      if (!validPeople.length) {
        updateMatrixOrgSyncBadge();
        return false;
      }

      const sig = 'v2::' + validPeople.map(p => `${normalizeOrgRoleKey(p.title)}|${normalizeOrgRoleKey(p.department)}`).join('||');
      const alreadySynced = Array.isArray(state.staffRoles) && state.staffRoles.some(r => r && r.orgSynced);
      if (!opts.force && state._orgStaffSyncSig === sig && alreadySynced) {
        updateMatrixOrgSyncBadge();
        return false;
      }

      const periods = generatePeriods();
      const numP = Math.max(1, periods.length);
      const oldRoles = Array.isArray(state.staffRoles) ? state.staffRoles : [];

      // Gom nhóm nhân sự Phân hệ 1 theo chức danh chuẩn hóa (giữ nguyên thứ tự xuất hiện)
      const groupedMap = new Map();
      validPeople.forEach(p => {
        const rawTitle = String(p.title || '').replace(/\s+/g, ' ').trim() || 'Kỹ sư hiện trường';
        const key = normalizeOrgRoleKey(rawTitle);
        const dept = String(p.department || '').trim();
        const personName = String(p.name || '').trim();
        if (!groupedMap.has(key)) {
          const bi = resolveOrgTitleBilingual(rawTitle);
          groupedMap.set(key, {
            orgKey: key,
            rawTitle,
            name: bi.name,
            nameEn: bi.nameEn,
            nameZh: bi.nameZh,
            group: mapOrgDeptToStaffGroup(dept, rawTitle),
            count: 0,
            members: []
          });
        }
        const entry = groupedMap.get(key);
        entry.count += 1;
        if (personName && !/^chưa bổ nhiệm$/i.test(personName)) {
          entry.members.push(personName);
        }
      });

      const usedOldIndices = new Set();
      const findMatchingOldRole = (entry) => {
        // 1) Khớp trực tiếp theo orgKey đã lưu
        let idx = oldRoles.findIndex((r, i) => !usedOldIndices.has(i) && r && r.orgKey && r.orgKey === entry.orgKey);
        if (idx >= 0) return idx;
        // 2) Khớp theo tên VI hoặc EN chuẩn hóa
        const candKeys = new Set([
          entry.orgKey,
          normalizeOrgRoleKey(entry.name),
          normalizeOrgRoleKey(entry.nameEn)
        ].filter(Boolean));
        idx = oldRoles.findIndex((r, i) => {
          if (usedOldIndices.has(i) || !r) return false;
          if (r.orgKey && r.orgKey !== entry.orgKey && groupedMap.has(r.orgKey)) return false;
          const rKeys = [
            normalizeOrgRoleKey(r.name),
            normalizeOrgRoleKey(roleNameEn(r)),
            normalizeOrgRoleKey(r.orgKey)
          ].filter(Boolean);
          return rKeys.some(k => candKeys.has(k));
        });
        if (idx >= 0) return idx;
        // 3) Khớp ngữ nghĩa mềm theo từ khóa vai trò (giúp giữ lại biểu đồ huy động mẫu khi đồng bộ lần đầu)
        const roleTag = (txt) => {
          const s = normalizeOrgRoleKey(txt);
          if (/project manager|project director|giam doc du an/.test(s)) return 'pm';
          if (/deputy site manager|chi huy pho/.test(s)) {
            if (/mep/.test(s)) return 'dsm_mepf';
            if (/steel|kct|ket cau/.test(s)) return 'dsm_steel';
            if (/csa|civil|xay dung/.test(s)) return 'dsm_csa';
            return 'dsm';
          }
          if (/site manager|construction manager|chi huy truong/.test(s)) return 'sm';
          if (/hsse manager|hse manager|safety manager|quan ly hsse/.test(s)) return 'hsemgr';
          if (/hsse supervisor|hse supervisor|safety supervisor|gs an toan|giam sat an toan/.test(s)) {
            if (/steel|kct|ket cau/.test(s)) return 'hsesup_steel';
            if (/mep|dien|bms/.test(s)) return 'hsesup_mepf';
            return 'hsesup';
          }
          if (/qa\s*qc|qaqc/.test(s)) {
            if (/steel|kct|ket cau/.test(s)) return 'qaqc_steel';
            if (/mep/.test(s)) return 'qaqc_mepf';
            return 'qaqc';
          }
          if (/\bqs\b|quantity surveyor/.test(s)) return 'qs';
          if (/steel|kct|ket cau thep/.test(s) && !/survey|trac dac/.test(s)) return 'steel';
          if (/supervisor.*csa|ky su xay dung|civil site/.test(s)) return 'csa';
          if (/mepf coordinator|dieu phoi.*mep/.test(s)) return 'mepcoord';
          if (/survey|trac dac/.test(s) && /steel|kct/.test(s)) return 'surveysteel';
          if (/survey|trac dac/.test(s)) return 'survey';
          if (/shop\s*drw|shopdrawing|bien phap/.test(s)) return 'shop';
          if (/storekeeper|thu kho|temporary mep|dien may/.test(s)) return 'store';
          return '';
        };
        const targetTag = roleTag(entry.rawTitle) || roleTag(entry.name);
        if (targetTag) {
          idx = oldRoles.findIndex((r, i) => {
            if (usedOldIndices.has(i) || !r) return false;
            if (r.orgKey && r.orgKey !== entry.orgKey && groupedMap.has(r.orgKey)) return false;
            return roleTag(r.name) === targetTag || roleTag(roleNameEn(r)) === targetTag;
          });
        }
        return idx;
      };

      const buildDefaultValues = (headcount) => periods.map(p => (p.isHoliday ? 0 : headcount));

      const syncedRoles = [];
      let seq = 1;
      groupedMap.forEach(entry => {
        const matchIdx = findMatchingOldRole(entry);
        let values;
        let id = `org_s_${seq++}_${entry.orgKey.replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`;
        if (matchIdx >= 0 && !opts.resetCurves) {
          usedOldIndices.add(matchIdx);
          const prev = oldRoles[matchIdx];
          id = prev.id || id;
          const prevVals = ensureArrayLength(prev.values || [], numP);
          const hasNonZero = prevVals.some(v => Number(v) > 0);
          if (!hasNonZero) {
            values = buildDefaultValues(entry.count);
          } else if (prev.orgSynced) {
            const prevCnt = Number(prev.orgCount || 0);
            if (prevCnt > 0 && prevCnt !== entry.count) {
              // Người dùng vừa tăng/giảm số lượng người cùng chức danh ở Phân hệ 1 → cập nhật theo tỷ lệ/trần mới
              values = prevVals.map((v, i) => {
                const n = Number(v || 0);
                if (periods[i] && periods[i].isHoliday && n === 0) return 0;
                if (n === 0) return 0;
                if (entry.count > prevCnt && n >= prevCnt) return entry.count;
                if (entry.count < prevCnt && n > entry.count) return entry.count;
                return n;
              });
            } else {
              values = prevVals;
            }
          } else {
            // Lần đầu đồng bộ từ dữ liệu Phân hệ 3 sẵn có: GIỮ NGUYÊN 100% số lượng từng tuần của các vị trí đã khớp
            // (chỉ đặt lại theo số NS Phân hệ 1 khi người dùng chủ động bấm nút "Đồng bộ Phân hệ 1")
            values = prevVals;
          }
        } else {
          values = buildDefaultValues(entry.count);
        }

        syncedRoles.push({
          id,
          group: entry.group,
          name: entry.name,
          nameEn: entry.nameEn,
          nameZh: entry.nameZh,
          values,
          orgSynced: true,
          orgKey: entry.orgKey,
          orgCount: entry.count,
          orgMembers: entry.members
        });
      });

      // Giữ lại các dòng Kỹ sư người dùng tự bấm "+ Thêm vị trí" thủ công trong Phân hệ 3 (nếu không phải reset cứng)
      if (!opts.resetCurves) {
        oldRoles.forEach((r, i) => {
          if (r && r.manualOnly && !usedOldIndices.has(i)) {
            syncedRoles.push({ ...r, values: ensureArrayLength(r.values || [], numP) });
          }
        });
      }

      // Sắp xếp gọn: theo thứ tự nhóm chuẩn (BCH → HSSE → QA/QC/QS → Giám sát XD → MEPF → Trắc đạc & KT),
      // trong từng nhóm cấp quản lý (Manager/Chỉ huy) lên trước; các dòng cùng cấp giữ nguyên thứ tự Phân hệ 1.
      const GROUP_ORDER = ['Ban chỉ huy', 'HSSE & An toàn', 'QA/QC/QS', 'Giám sát xây dựng', 'MEPF', 'Trắc đạc & Kỹ thuật'];
      const rankOf = (r) => {
        const s = normalizeOrgRoleKey(`${r.name} ${r.nameEn || ''}`);
        if (/project manager|giam doc du an/.test(s)) return 0;
        if (/site manager|chi huy truong/.test(s) && !/deputy|pho/.test(s)) return 1;
        if (/deputy|chi huy pho/.test(s)) return 2;
        if (/manager|quan ly/.test(s)) return 3;
        return 4;
      };
      const orderIdx = new Map(syncedRoles.map((r, i) => [r, i]));
      const grpIdx = (r) => { const i = GROUP_ORDER.indexOf(r.group); return i < 0 ? GROUP_ORDER.length : i; };
      const synced = syncedRoles.filter(r => r.orgSynced).sort((a, b) =>
        (grpIdx(a) - grpIdx(b)) || (rankOf(a) - rankOf(b)) || (orderIdx.get(a) - orderIdx.get(b)));
      const manual = syncedRoles.filter(r => !r.orgSynced);
      state.staffRoles = [...synced, ...manual];
      state._orgStaffSyncSig = sig;
      updateMatrixOrgSyncBadge();
      if (typeof saveStateLocal === 'function') {
        try { saveStateLocal(); } catch (e) {}
      }
      return true;
    }

    function forceSyncStaffFromOrg() {
      if (typeof requireAdminAccess === 'function' && !requireAdminAccess()) return;
      const validPeople = (typeof appState !== 'undefined' && appState && Array.isArray(appState.personnel))
        ? appState.personnel.filter(p => p && ((p.title || '').trim() || (p.name || '').trim()))
        : [];
      if (!validPeople.length) {
        showToast('Phân hệ 1 (Sơ đồ tổ chức) chưa có danh sách nhân sự để đồng bộ!', true);
        return;
      }
      syncStaffRolesFromOrgPersonnel({ force: true, resetCurves: true });
      if (typeof renderMobAll === 'function') renderMobAll();
      const roleCount = (state.staffRoles || []).filter(r => r.orgSynced).length;
      showToast(`Đã đồng bộ ${validPeople.length} nhân sự (${roleCount} chức danh) từ Phân hệ 1 sang Bảng chi tiết nhân lực!`);
    }

    function renderAll() {
      if (typeof syncStaffRolesFromOrgPersonnel === 'function') syncStaffRolesFromOrgPersonnel();
      if (typeof renderMobAll === 'function') renderMobAll();
      if (typeof renderOrgAll === 'function') renderOrgAll();
      const _dynIsoSt = document.getElementById('cbcDynamicIsoPageStyle'); if (_dynIsoSt) _dynIsoSt.remove();
      syncModuleHeaders();
      if (typeof renderTempDrawings === 'function') renderTempDrawings();
      if (typeof renderBptcLinks === 'function') renderBptcLinks();
      if (typeof renderScheduleFiles === 'function') renderScheduleFiles();
      if (typeof renderScheduleTl3 === 'function') renderScheduleTl3();
      if (typeof renderScheduleTl3Config === 'function') renderScheduleTl3Config();
      if (typeof renderDocModule === 'function') { renderDocModule('qaqc'); renderDocModule('narrative'); renderDocModule('me'); }
      if (typeof renderProjectNotes === 'function') renderProjectNotes();
      if (typeof renderSettingsModule === 'function') renderSettingsModule();
      syncAstryxTopBar();
    }


    let activeSettingsSubTab = 'all';

    function switchSettingsSubTab(subTab) {
      activeSettingsSubTab = ['all', 'project', 'org'].includes(subTab) ? subTab : 'all';
      const paneProj = document.getElementById('settingsPaneProject');
      const paneOrg = document.getElementById('settingsPaneOrg');
      if (paneProj) paneProj.classList.toggle('hidden', activeSettingsSubTab === 'org');
      if (paneOrg) paneOrg.classList.toggle('hidden', activeSettingsSubTab === 'project');

      const mapBtns = {
        all: document.getElementById('btnSettingsSubAll'),
        project: document.getElementById('btnSettingsSubProject'),
        org: document.getElementById('btnSettingsSubOrg')
      };
      const activeCls = 'settings-subtab-btn w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 transition text-left';
      const idleCls   = 'settings-subtab-btn w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition text-left';
      Object.keys(mapBtns).forEach(k => {
        if (mapBtns[k]) mapBtns[k].className = k === activeSettingsSubTab ? activeCls : idleCls;
      });
      if (activeSettingsSubTab !== 'project' && typeof renderSetupFolder === 'function') {
        try { renderSetupFolder(); } catch (e) {}
      }
      if (window.lucide) window.lucide.createIcons();
    }

    function renderSettingsModule() {
      const loggedIn = (typeof isAdmin !== 'undefined' && !!isAdmin);
      const lockEl = document.getElementById('settingsAdminLockNotice');
      const bodyEl = document.getElementById('settingsUnifiedContent');
      if (lockEl) lockEl.classList.toggle('hidden', loggedIn);
      if (bodyEl) bodyEl.classList.toggle('hidden', !loggedIn);
      if (loggedIn) {
        if (typeof renderSetupFolder === 'function') {
          try { renderSetupFolder(); } catch (e) {}
        }
        switchSettingsSubTab(activeSettingsSubTab);
      }
      if (window.lucide) window.lucide.createIcons();
    }

    function switchActiveModule(modId) {
      activeModule = ['mob', 'org', 'temp', 'schedule', 'qaqc', 'narrative', 'me', 'notes', 'ms', 'settings'].includes(modId) ? modId : 'mob';
      const shells = {
        mob: document.getElementById('module-mob-shell'),
        org: document.getElementById('module-org-shell'),
        temp: document.getElementById('module-temp-shell'),
        schedule: document.getElementById('module-schedule-shell'),
        qaqc: document.getElementById('module-qaqc-shell'),
        narrative: document.getElementById('module-narrative-shell'),
        me: document.getElementById('module-me-shell'),
        notes: document.getElementById('module-notes-shell'),
        ms: document.getElementById('module-ms-shell'),
        settings: document.getElementById('module-settings-shell')
      };
      const btns = {
        mob: document.getElementById('btnSwitchModMob'),
        org: document.getElementById('btnSwitchModOrg'),
        temp: document.getElementById('btnSwitchModTemp'),
        schedule: document.getElementById('btnSwitchModSchedule'),
        qaqc: document.getElementById('btnSwitchModQaqc'),
        narrative: document.getElementById('btnSwitchModNarrative'),
        me: document.getElementById('btnSwitchModMe'),
        notes: document.getElementById('btnSwitchModNotes'),
        ms: document.getElementById('btnSwitchModMs'),
        settings: document.getElementById('btnSwitchModSettings')
      };

      Object.keys(shells).forEach(k => {
        const el = shells[k];
        if (!el) return;
        const on = k === activeModule;
        el.classList.toggle('hidden', !on);
        if (k !== 'mob') el.classList.toggle('flex', on);
      });
      Object.keys(btns).forEach(k => {
        if (btns[k]) btns[k].classList.toggle('ax-active', k === activeModule);
      });

      const _swDynIso = document.getElementById('cbcDynamicIsoPageStyle'); if (_swDynIso) _swDynIso.remove();
      syncModuleHeaders();
      if (activeModule === 'mob') {
        document.body.dataset.printMode = 'mob';
        if (typeof syncStaffRolesFromOrgPersonnel === 'function' && syncStaffRolesFromOrgPersonnel()) {
          if (typeof renderMobAll === 'function') renderMobAll();
        } else if (typeof updateMatrixOrgSyncBadge === 'function') {
          updateMatrixOrgSyncBadge();
        }
        setTimeout(() => {
          if (typeof manpowerChartInstance !== 'undefined' && manpowerChartInstance) manpowerChartInstance.resize();
          if (typeof equipHistChartInstance !== 'undefined' && equipHistChartInstance) equipHistChartInstance.resize();
        }, 60);
      } else if (activeModule === 'org') {
        document.body.dataset.printMode = 'org';
        (async () => {
          const sl = typeof currentSlug !== 'undefined' ? currentSlug : '';
          const loadedStatic = typeof tryLoadStaticOrgFile === 'function' ? await tryLoadStaticOrgFile(sl) : false;
          if (!loadedStatic && appState?.orgFile?.type === 'cloud-ref' && typeof loadOrgFileFromCloud === 'function') {
            await loadOrgFileFromCloud(sl);
          }
        })();
        setTimeout(() => {
          if (typeof fitViewerToScreen === 'function' && appState?.orgFile) fitViewerToScreen();
          if (typeof fitCoverPreview === 'function') fitCoverPreview();
        }, 80);
      } else if (activeModule === 'temp') {
        document.body.dataset.printMode = 'none';
        if (typeof loadModuleFilesFromCloud === 'function') loadModuleFilesFromCloud('temp', currentSlug);
        if (typeof renderTempDrawings === 'function') renderTempDrawings();
        if (typeof renderBptcLinks === 'function') renderBptcLinks();
      } else if (activeModule === 'schedule') {
        document.body.dataset.printMode = (typeof activeScheduleSubTab !== 'undefined' && activeScheduleSubTab === 'timeline') ? 'timeline' : 'none';
        if ((typeof activeScheduleSubTab === 'undefined' || activeScheduleSubTab === 'files') && typeof loadScheduleFilesIfNeeded === 'function') {
          loadScheduleFilesIfNeeded(currentSlug);
        }
        if (typeof renderScheduleFiles === 'function') renderScheduleFiles();
        if (typeof renderScheduleTl3 === 'function') renderScheduleTl3();
        if (typeof renderScheduleTl3Config === 'function') renderScheduleTl3Config();
      } else if (activeModule === 'qaqc') {
        document.body.dataset.printMode = 'none';
        if (typeof loadModuleFilesFromCloud === 'function') loadModuleFilesFromCloud('qaqc', currentSlug);
        if (typeof renderDocModule === 'function') renderDocModule('qaqc');
        if (typeof ensureEmbeddedDossierMounted === 'function') ensureEmbeddedDossierMounted('qaqc');
      } else if (activeModule === 'narrative') {
        document.body.dataset.printMode = 'none';
        if (typeof loadModuleFilesFromCloud === 'function') loadModuleFilesFromCloud('narr', currentSlug);
        if (typeof renderDocModule === 'function') renderDocModule('narrative');
        if (typeof ensureEmbeddedDossierMounted === 'function') ensureEmbeddedDossierMounted('narrative');
      } else if (activeModule === 'me') {
        document.body.dataset.printMode = 'none';
        if (typeof loadModuleFilesFromCloud === 'function') loadModuleFilesFromCloud('me', currentSlug);
        if (typeof renderDocModule === 'function') renderDocModule('me');
        if (typeof ensureEmbeddedDossierMounted === 'function') ensureEmbeddedDossierMounted('me');
      } else if (activeModule === 'notes') {
        document.body.dataset.printMode = 'none';
        if (typeof renderProjectNotes === 'function') renderProjectNotes();
      } else if (activeModule === 'ms') {
        document.body.dataset.printMode = 'none';
        if (typeof ensureEmbeddedDossierMounted === 'function') ensureEmbeddedDossierMounted('ms');
      } else if (activeModule === 'settings') {
        document.body.dataset.printMode = 'none';
        if (typeof renderSettingsModule === 'function') renderSettingsModule();
      }
      if (window.lucide) window.lucide.createIcons();
    }

    const ASTRYX_THEME_LABELS = {
      y2k: 'Y2K',
      neutral: 'NEUTRAL',
      stone: 'STONE',
      matcha: 'MATCHA',
      butter: 'BUTTER',
      chocolate: 'CHOCOLATE',
      gothic: 'GOTHIC'
    };

    function setAstryxTheme(themeName, silent = false) {
      const valid = ASTRYX_THEME_LABELS[themeName] ? themeName : 'y2k';
      document.documentElement.setAttribute('data-astryx-theme', valid);
      try { localStorage.setItem('astryx_ui_theme', valid); } catch (e) {}

      const badge = document.getElementById('axThemeBadge');
      if (badge) badge.textContent = ASTRYX_THEME_LABELS[valid];

      document.querySelectorAll('[data-ax-set]').forEach(btn => {
        btn.classList.toggle('ax-theme-active', btn.dataset.axSet === valid);
      });

      const grad = getComputedStyle(document.documentElement).getPropertyValue('--ax-header-grad').trim();
      ['appHeader', 'orgAppHeader', 'tempAppHeader', 'scheduleAppHeader', 'qaqcAppHeader', 'narrativeAppHeader', 'meAppHeader', 'notesAppHeader', 'msAppHeader'].forEach(hdrId => {
        const hdr = document.getElementById(hdrId);
        if (hdr && (hdrId !== 'appHeader' || !state?.project?.headerBgImage) && grad) {
          hdr.style.backgroundImage = grad;
        }
      });

      const isDark = valid === 'chocolate' || valid === 'gothic';
      if (typeof Chart !== 'undefined') {
        Chart.defaults.color = isDark ? '#e2e8f0' : '#334155';
        Chart.defaults.borderColor = isDark ? 'rgba(255,255,255,0.12)' : '#f1f5f9';
      }
      if (typeof renderManpowerCharts === 'function' && typeof generatePeriods === 'function') {
        try {
          const p = generatePeriods();
          const m = computeMetrics(p);
          renderManpowerCharts(p, m);
          renderEquipmentHistogram(p, m);
        } catch (e) {}
      }
      if (!silent) showToast(`Đã áp dụng giao diện Astryx — ${ASTRYX_THEME_LABELS[valid]}`);
    }

    function initAstryxTheme() {
      let saved = 'y2k';
      try { saved = localStorage.getItem('astryx_ui_theme') || 'y2k'; } catch (e) {}
      setAstryxTheme(saved, true);
    }

    function syncAstryxTopBar() {
      renderTopProjectPicker();

      const saveBtn = document.getElementById('axQuickSaveBtn');
      const staticBtn = document.getElementById('axExportStaticVercelBtn');
      if (staticBtn) {
        staticBtn.classList.toggle('hidden', !isAdmin);
        staticBtn.classList.toggle('inline-flex', !!isAdmin);
      }
      const admText = document.getElementById('axQuickAdminText');
      const admIcon = document.getElementById('axQuickAdminIcon');
      if (saveBtn) {
        saveBtn.classList.toggle('hidden', !isAdmin);
        saveBtn.classList.toggle('inline-flex', !!isAdmin);
      }
      const admBtn = document.getElementById('axQuickAdminBtn');
      if (admText) admText.textContent = isAdmin ? 'Thoát Admin' : 'Admin';
      if (admIcon) {
        admIcon.setAttribute('data-lucide', isAdmin ? 'unlock' : 'lock');
        admIcon.className = isAdmin ? 'w-3.5 h-3.5 text-emerald-500' : 'w-3.5 h-3.5 text-amber-500';
      }
      if (admBtn) {
        admBtn.style.borderColor = isAdmin ? '#10b981' : 'var(--ax-border-strong)';
        admBtn.title = isAdmin
          ? 'Đang ở chế độ Admin (mở khóa cả 2 phân hệ) — Nhấp để thoát về chế độ Xem'
          : 'Đăng nhập Admin chung cho cả 2 phân hệ: Nhân lực & Thiết bị và Tổ chức & RACI';
      }
    }


    // =========================================================================
    // UI/UX PRO MAX ENHANCEMENTS: IN-PAGE DIALOGS, DYNAMIC TOPBAR HEIGHT & ESC CLOSE
    // =========================================================================
    function _openAxDialog({ title, message, isPrompt = false, defaultValue = '' }) {
      return new Promise((resolve) => {
        const backdrop = document.getElementById('axDialogBackdrop');
        const titleEl = document.getElementById('axDialogTitle');
        const msgEl = document.getElementById('axDialogMessage');
        const inputEl = document.getElementById('axDialogInput');
        const okBtn = document.getElementById('axDialogOkBtn');
        const cancelBtn = document.getElementById('axDialogCancelBtn');
        const closeBtn = document.getElementById('axDialogCloseBtn');
        if (!backdrop) { resolve(isPrompt ? null : false); return; }

        if (titleEl) titleEl.querySelector('span').textContent = title || 'Xác nhận thao tác';
        if (msgEl) msgEl.textContent = message || '';
        if (inputEl) {
          inputEl.classList.toggle('hidden', !isPrompt);
          inputEl.value = defaultValue || '';
        }

        backdrop.classList.remove('hidden');
        backdrop.classList.add('flex');
        if (window.lucide) window.lucide.createIcons();

        const cleanup = (val) => {
          backdrop.classList.add('hidden');
          backdrop.classList.remove('flex');
          okBtn.removeEventListener('click', onOk);
          cancelBtn.removeEventListener('click', onCancel);
          closeBtn.removeEventListener('click', onCancel);
          backdrop.removeEventListener('click', onBackdrop);
          document.removeEventListener('keydown', onKey);
          resolve(val);
        };
        const onOk = () => cleanup(isPrompt ? inputEl.value : true);
        const onCancel = () => cleanup(isPrompt ? null : false);
        const onBackdrop = (e) => { if (e.target === backdrop) onCancel(); };
        const onKey = (e) => {
          if (e.key === 'Escape') onCancel();
          else if (e.key === 'Enter' && isPrompt) { e.preventDefault(); onOk(); }
        };

        okBtn.addEventListener('click', onOk);
        cancelBtn.addEventListener('click', onCancel);
        closeBtn.addEventListener('click', onCancel);
        backdrop.addEventListener('click', onBackdrop);
        document.addEventListener('keydown', onKey);

        setTimeout(() => {
          if (isPrompt && inputEl) { inputEl.focus(); inputEl.select(); }
          else if (okBtn) okBtn.focus();
        }, 30);
      });
    }

    function axConfirm(message, title = 'Xác nhận thao tác') {
      return _openAxDialog({ title, message, isPrompt: false });
    }
    function axPrompt(message, defaultValue = '', title = 'Nhập thông tin') {
      return _openAxDialog({ title, message, isPrompt: true, defaultValue });
    }


    // Unified Language Switcher for both Module 1 (5 modes) & Module 2 (vi/en/zh)
    function setUnifiedLanguage(langCode) {
      const valid = ['vi', 'bi', 'bz', 'en', 'zh'].includes(langCode) ? langCode : 'bi';
      currentLang = valid;
      const orgLang = valid === 'en' ? 'en' : (valid === 'zh' ? 'zh' : 'vi');
      if (typeof appState !== 'undefined') {
        appState.lang = orgLang;
      }
      const sel = document.getElementById('axGlobalLangSelect');
      if (sel) sel.value = valid;
      if (typeof renderAll === 'function') renderAll();
      if (typeof applyAppLanguage === 'function') applyAppLanguage();
      const labels = {
        vi: 'Đã chuyển ngôn ngữ: Tiếng Việt',
        bi: 'Đã chuyển ngôn ngữ: Song ngữ Việt - Anh',
        bz: 'Đã chuyển ngôn ngữ: Song ngữ Việt - Trung',
        en: 'Switched language: English',
        zh: '已切换语言：简体中文'
      };
      if (typeof showToast === 'function') showToast(labels[valid]);
    }

    // Keep --ax-topbar-h synced so Module 2 never clips when top bar wraps
    (function syncTopBarHeight() {
      const bar = document.getElementById('astryxTopBar');
      if (!bar) return;
      const update = () => {
        const h = Math.ceil(bar.getBoundingClientRect().height || 58);
        document.documentElement.style.setProperty('--ax-topbar-h', h + 'px');
      };
      update();
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(update).observe(bar);
      } else {
        window.addEventListener('resize', update);
      }
    })();

    // Global Escape key to close any open modal cleanly
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const axDialog = document.getElementById('axDialogBackdrop');
      if (axDialog && !axDialog.classList.contains('hidden')) return;
      const modalIds = [
        'newProjectModal', 'equipModal', 'equipGalleryModal', 'roleModal', 'adminLoginModal',
        'admin-login-modal', 'upload-directory-modal', 'scan-preview-modal', 'role-jd-modal',
        'raci-task-modal', 'bulk-import-modal', 'import-external-jd-modal', 'api-key-modal', 'noteEditorModal', 'bptcLinkModal', 'orgAiChatbotDrawer'
      ];
      for (const id of modalIds) {
        const el = document.getElementById(id);
        if (el && !el.classList.contains('hidden')) {
          el.classList.add('hidden');
          el.classList.remove('flex');
          break;
        }
      }
    });


    // =========================================================================
    // PHÂN HỆ 3: BẢN VẼ CÔNG TÁC TẠM (UPLOAD, LIVE PREVIEW & DOWNLOAD)
    // =========================================================================
    let activeTempFileId = null;
    let tempZoomScale = 1;
    let tempPdfInstance = null;
    let tempPdfCurrentPage = 1;
    let tempXlsxWorkbook = null;

    function ensureTempDrawingsArray() {
      if (typeof state === 'undefined' || !state) return [];
      if (!Array.isArray(state.tempDrawings)) state.tempDrawings = [];
      return state.tempDrawings;
    }

    function toggleTempSidebar(forceClose = false) {
      const sb = document.getElementById('temp-left-sidebar');
      const bd = document.getElementById('temp-sidebar-backdrop');
      if (!sb || !bd) return;
      const open = forceClose ? false : sb.classList.contains('-translate-x-full');
      sb.classList.toggle('-translate-x-full', !open);
      bd.classList.toggle('hidden', !open);
    }

    function formatFileSizeShort(bytes) {
      const b = Number(bytes) || 0;
      if (b < 1024) return b + ' B';
      if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
      return (b / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function detectTempFileKind(file) {
      if (file && (file.kind === 'link' || file.url || file.mime === 'text/uri-list')) return 'link';
      const name = (file.name || '').toLowerCase();
      const mime = (file.mime || '').toLowerCase();
      if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp)$/.test(name)) return 'image';
      if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
      if (name.endsWith('.docx')) return 'docx';
      if (/\.(xlsx|xls|csv)$/.test(name)) return 'xlsx';
      if (mime.startsWith('text/') || /\.(txt|md|json|log)$/.test(name)) return 'text';
      return 'other';
    }

    function dataUrlToUint8Array(dataUrl) {
      const base64 = (dataUrl || '').split(',')[1] || '';
      const bin = atob(base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    }

    async function fetchDataUrlAsUint8Array(urlOrDataUrl) {
      if (!urlOrDataUrl) return new Uint8Array(0);
      if (typeof urlOrDataUrl === 'string' && !urlOrDataUrl.startsWith('data:')) {
        const resp = await fetch(urlOrDataUrl);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return new Uint8Array(await resp.arrayBuffer());
      }
      return dataUrlToUint8Array(urlOrDataUrl);
    }

    async function processUploadedTempFiles(fileList) {
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền tải file lên', true); return; }
      const arr = ensureTempDrawingsArray();
      const files = Array.from(fileList || []);
      if (!files.length) return;
      let added = 0;
      for (const f of files) {
        if (f.size > 12 * 1024 * 1024) {
          showToast(`File "${f.name}" vượt quá 12MB — vui lòng nén nhỏ hơn trước khi tải lên`, true);
          continue;
        }
        const dataUrl = await new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result);
          reader.onerror = rej;
          reader.readAsDataURL(f);
        });
        const item = {
          id: 'tf_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          name: f.name,
          mime: f.type || 'application/octet-stream',
          size: f.size,
          uploadedAt: new Date().toLocaleString('vi-VN'),
          dataUrl
        };
        arr.unshift(item);
        activeTempFileId = item.id;
        added++;
      }
      if (added > 0) {
        if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (e) {}
        renderTempDrawings();
        showToast(`Đã tải lên ${added} bản vẽ / tài liệu công tác tạm`);
      }
    }

    function handleTempFilesUpload(e) {
      processUploadedTempFiles(e.target.files);
      e.target.value = '';
    }

    function handleTempFilesDrop(e) {
      e.preventDefault();
      e.currentTarget.classList.remove('ring-2', 'ring-sky-400');
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền tải file lên', true); return; }
      if (e.dataTransfer && e.dataTransfer.files) {
        processUploadedTempFiles(e.dataTransfer.files);
      }
    }

    function selectTempFile(id) {
      activeTempFileId = id;
      tempZoomScale = 1;
      tempPdfCurrentPage = 1;
      renderTempDrawings();
      if (window.innerWidth < 1024) toggleTempSidebar(true);
    }

    function downloadTempFileById(id) {
      const arr = ensureTempDrawingsArray();
      const f = arr.find(x => x.id === id);
      if (!f) return;
      if (f.url && !f.dataUrl) {
        window.open(f.url, '_blank', 'noopener,noreferrer');
        return;
      }
      if (!f.dataUrl) return;
      const a = document.createElement('a');
      a.href = f.dataUrl;
      a.download = f.name || 'ban-ve-cong-tac-tam';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('Đang tải về: ' + f.name);
    }

    function downloadActiveTempFile() {
      if (activeTempFileId) downloadTempFileById(activeTempFileId);
    }

    async function deleteActiveTempFile() {
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền xóa bản vẽ', true); return; }
      const arr = ensureTempDrawingsArray();
      const f = arr.find(x => x.id === activeTempFileId);
      if (!f) return;
      if (!(await axConfirm(`Xóa bản vẽ "${f.name}" khỏi danh mục công tác tạm?`, 'Xác nhận xóa file'))) return;
      state.tempDrawings = arr.filter(x => x.id !== f.id);
      activeTempFileId = state.tempDrawings[0]?.id || null;
      if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (e) {}
      renderTempDrawings();
      showToast('Đã xóa file: ' + f.name);
    }

    function adjustTempZoom(delta) {
      tempZoomScale = Math.min(2.5, Math.max(0.4, +(tempZoomScale + delta).toFixed(2)));
      applyTempZoom();
    }
    function resetTempZoom() {
      tempZoomScale = 1;
      applyTempZoom();
    }
    function applyTempZoom() {
      const lbl = document.getElementById('tempZoomLabel');
      if (lbl) lbl.textContent = Math.round(tempZoomScale * 100) + '%';
      const img = document.getElementById('tempPreviewImg');
      if (img) {
        img.style.transform = `scale(${tempZoomScale})`;
        img.style.transformOrigin = 'top center';
      }
      if (tempPdfInstance) renderTempPdfPage(tempPdfCurrentPage);
    }

    async function renderTempPdfPage(pageNum) {
      if (!tempPdfInstance) return;
      const pNum = Math.max(1, Math.min(tempPdfInstance.numPages, pageNum));
      tempPdfCurrentPage = pNum;
      const info = document.getElementById('tempPdfPageInfo');
      if (info) info.textContent = `${pNum} / ${tempPdfInstance.numPages}`;
      const canvas = document.getElementById('tempPreviewPdfCanvas');
      if (!canvas) return;
      const page = await tempPdfInstance.getPage(pNum);
      const viewport = page.getViewport({ scale: 1.45 * tempZoomScale });
      const ctx = canvas.getContext('2d');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport }).promise;
    }

    function changeTempPdfPage(delta) {
      if (!tempPdfInstance) return;
      renderTempPdfPage(tempPdfCurrentPage + delta);
    }

    function renderTempXlsxSheet(sheetIdx) {
      if (!tempXlsxWorkbook) return;
      const name = tempXlsxWorkbook.SheetNames[sheetIdx] || tempXlsxWorkbook.SheetNames[0];
      const ws = tempXlsxWorkbook.Sheets[name];
      const htmlTable = XLSX.utils.sheet_to_html(ws, { editable: false });
      const box = document.getElementById('tempXlsxTableWrap');
      if (box) box.innerHTML = htmlTable;
      document.querySelectorAll('.temp-xlsx-tab').forEach((b, i) => {
        b.className = i === sheetIdx
          ? 'temp-xlsx-tab px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white'
          : 'temp-xlsx-tab px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200';
      });
    }

    async function renderTempFilePreview(file) {
      const container = document.getElementById('tempPreviewContainer');
      const pdfCtrl = document.getElementById('tempPdfControls');
      const zoomCtrl = document.getElementById('tempZoomControls');
      if (!container) return;

      tempPdfInstance = null;
      tempXlsxWorkbook = null;
      if (pdfCtrl) { pdfCtrl.classList.add('hidden'); pdfCtrl.classList.remove('flex'); }
      if (zoomCtrl) { zoomCtrl.classList.add('hidden'); zoomCtrl.classList.remove('flex'); }

      const kind = detectTempFileKind(file);
      const badgeEl = document.getElementById('tempActiveBadge');
      if (badgeEl) badgeEl.textContent = kind.toUpperCase();

      if (kind === 'link') {
        const rawUrl = String(file.url || '').trim();
        const embedInfo = getTempLinkEmbedInfo(rawUrl);
        const noteHtml = file.note ? `<p class="text-xs text-slate-600 mt-1">${escapeHtml(file.note)}</p>` : '';
        let bodyHtml = '';
        if (embedInfo.type === 'image') {
          bodyHtml = `<div class="p-4 flex justify-center bg-slate-50/70"><img src="${escapeHtml(embedInfo.src)}" alt="${escapeHtml(file.name)}" class="max-w-full max-h-[72vh] object-contain rounded-xl shadow-sm" /></div>`;
        } else if (embedInfo.type === 'pdf-link' && embedInfo.src) {
          bodyHtml = `<div class="px-4 py-1.5 bg-amber-50/80 border-b border-amber-100 text-[11px] text-amber-800 flex items-center gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5 shrink-0"></i><span>Nếu trình duyệt hoặc máy chủ nguồn chặn hiển thị PDF trực tiếp, hãy bấm <strong>Mở tab mới</strong> ở góc phải để xem đầy đủ.</span></div><div class="w-full h-[72vh] min-h-[440px] bg-slate-100"><iframe src="${escapeHtml(embedInfo.src)}" title="${escapeHtml(file.name)}" class="w-full h-full border-0 bg-white" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>`;
        } else if (embedInfo.src) {
          bodyHtml = `<div class="px-4 py-1.5 bg-amber-50/80 border-b border-amber-100 text-[11px] text-amber-800 flex items-center gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5 shrink-0"></i><span>Nếu trang ngoài chặn nhúng trực tiếp (OneDrive / SharePoint / nội bộ), hãy bấm <strong>Mở tab mới</strong> ở góc phải để xem đầy đủ.</span></div><div class="w-full h-[72vh] min-h-[440px] bg-slate-100"><iframe src="${escapeHtml(embedInfo.src)}" title="${escapeHtml(file.name)}" class="w-full h-full border-0 bg-white" referrerpolicy="no-referrer-when-downgrade" sandbox="${getTempLinkSandboxAttr(embedInfo.src)}" allowfullscreen></iframe></div>`;
        } else {
          bodyHtml = `<div class="p-8 text-center text-sm text-slate-500">Nhấn nút <strong>Mở trong tab mới</strong> ở trên để xem nội dung đường link.</div>`;
        }
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-sky-100 text-sky-700 shrink-0">${escapeHtml(embedInfo.badge)}</span>
                <a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold text-blue-600 hover:underline truncate">${escapeHtml(rawUrl)}</a>
              </div>
              ${noteHtml}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-copy-url="${escapeHtml(rawUrl)}" onclick="copyTempLinkUrl(this.dataset.copyUrl)" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                <span>Sao chép</span>
              </button>
              <a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm">
                <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                <span>Mở tab mới</span>
              </a>
            </div>
          </div>
          ${bodyHtml}
        </div>`;
        if (window.lucide && typeof lucide.createIcons === 'function') lucide.createIcons();
        return;
      }

      if (kind === 'image') {
        if (zoomCtrl) { zoomCtrl.classList.remove('hidden'); zoomCtrl.classList.add('flex'); }
        const lbl = document.getElementById('tempZoomLabel');
        if (lbl) lbl.textContent = Math.round(tempZoomScale * 100) + '%';
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 overflow-auto flex justify-center">
          <img id="tempPreviewImg" src="${file.dataUrl}" alt="${escapeHtml(file.name)}" class="max-w-full h-auto rounded-lg transition-transform duration-150" />
        </div>`;
        return;
      }

      if (kind === 'pdf' && typeof pdfjsLib !== 'undefined') {
        if (pdfCtrl) { pdfCtrl.classList.remove('hidden'); pdfCtrl.classList.add('flex'); }
        if (zoomCtrl) { zoomCtrl.classList.remove('hidden'); zoomCtrl.classList.add('flex'); }
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 overflow-auto flex justify-center">
          <canvas id="tempPreviewPdfCanvas" class="max-w-full h-auto shadow-md rounded"></canvas>
        </div>`;
        try {
          if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          }
          const bytes = await fetchDataUrlAsUint8Array(file.dataUrl);
          tempPdfInstance = await pdfjsLib.getDocument({ data: bytes }).promise;
          await renderTempPdfPage(1);
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
            <p class="text-sm font-semibold text-slate-700">Không thể hiển thị trước file PDF này trong trình duyệt.</p>
            <button type="button" onclick="downloadActiveTempFile()" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Tải file PDF về máy</button>
          </div>`;
        }
        return;
      }

      if (kind === 'docx') {
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 ax-docx-preview">Đang đọc nội dung Word...</div>`;
        try {
          await ensureMammothLoaded();
          const bytes = await fetchDataUrlAsUint8Array(file.dataUrl);
          const result = await mammoth.convertToHtml({ arrayBuffer: bytes.buffer });
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 ax-docx-preview">${result.value || '<p class="text-slate-500">File trống.</p>'}</div>`;
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center"><p class="text-sm text-rose-600">Không đọc được file .docx — vui lòng bấm Tải về để mở bằng Word.</p></div>`;
        }
        return;
      }

      if (kind === 'xlsx') {
        try {
          await ensureXlsxLoaded();
          const bytes = await fetchDataUrlAsUint8Array(file.dataUrl);
          tempXlsxWorkbook = XLSX.read(bytes, { type: 'array' });
          const tabsHtml = tempXlsxWorkbook.SheetNames.map((n, i) =>
            `<button type="button" onclick="renderTempXlsxSheet(${i})" class="temp-xlsx-tab px-3 py-1.5 rounded-lg text-xs font-medium">${escapeHtml(n)}</button>`
          ).join('');
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div class="flex items-center gap-1.5 overflow-x-auto pb-1">${tabsHtml}</div>
            <div id="tempXlsxTableWrap" class="ax-xlsx-preview overflow-auto max-h-[65vh] custom-scrollbar"></div>
          </div>`;
          renderTempXlsxSheet(0);
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center"><p class="text-sm text-rose-600">Không đọc được bảng tính — vui lòng bấm Tải về để mở bằng Excel.</p></div>`;
        }
        return;
      }

      if (kind === 'text') {
        try {
          const text = new TextDecoder('utf-8').decode(await fetchDataUrlAsUint8Array(file.dataUrl));
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 overflow-auto max-h-[70vh]">
            <pre class="text-xs sm:text-sm font-mono whitespace-pre-wrap text-slate-800 leading-relaxed">${escapeHtml(text)}</pre>
          </div>`;
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center"><p class="text-sm text-slate-600">Vui lòng bấm Tải về để xem file.</p></div>`;
        }
        return;
      }

      container.innerHTML = `<div class="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto"><i data-lucide="file-archive" class="w-6 h-6"></i></div>
        <h3 class="text-sm font-bold text-slate-900 break-all">${escapeHtml(file.name)}</h3>
        <p class="text-xs text-slate-500">Định dạng chuyên dụng (${formatFileSizeShort(file.size)}) — không hỗ trợ xem trước trực tiếp trên trình duyệt. Người xem có thể tải file gốc về máy.</p>
        <button type="button" onclick="downloadActiveTempFile()" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">
          <i data-lucide="download" class="w-4 h-4"></i>
          <span>Tải file gốc về máy</span>
        </button>
      </div>`;
      if (window.lucide) window.lucide.createIcons();
    }

    function renderTempDrawings() {
      const arr = ensureTempDrawingsArray();
      const listEl = document.getElementById('tempFileList');
      const countEl = document.getElementById('temp-badge-count');
      const searchQ = (document.getElementById('tempSearchInput')?.value || '').trim().toLowerCase();
      const emptyEl = document.getElementById('tempEmptyState');
      const previewEl = document.getElementById('tempPreviewContainer');
      const toolbarEl = document.getElementById('tempActiveToolbar');
      const dlHeaderBtn = document.getElementById('btnTempDownloadActive');

      if (countEl) countEl.textContent = String(arr.length);
      const filtered = arr.filter(f => !searchQ || (f.name || '').toLowerCase().includes(searchQ));

      if (!activeTempFileId && arr.length > 0) activeTempFileId = arr[0].id;
      if (activeTempFileId && !arr.some(f => f.id === activeTempFileId)) activeTempFileId = arr[0]?.id || null;

      if (listEl) {
        if (!filtered.length) {
          listEl.innerHTML = `<div class="text-center py-6 px-3 text-xs text-slate-400">${arr.length ? 'Không tìm thấy bản vẽ phù hợp' : 'Chưa có file nào được tải lên'}</div>`;
        } else {
          const iconMap = {
            pdf: ['file-text', 'text-rose-500'],
            image: ['image', 'text-blue-600'],
            docx: ['file-type-2', 'text-indigo-600'],
            xlsx: ['file-spreadsheet', 'text-emerald-600'],
            text: ['file-code', 'text-slate-500'],
            link: ['link-2', 'text-sky-600'],
            other: ['file-archive', 'text-amber-600']
          };
          listEl.innerHTML = filtered.map(f => {
            const active = f.id === activeTempFileId;
            const kind = detectTempFileKind(f);
            const [ic, col] = iconMap[kind] || iconMap.other;
            return `<div onclick="selectTempFile('${f.id}')" class="group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition ${active ? 'bg-blue-50 text-blue-800 border border-blue-200/80' : 'hover:bg-slate-50 text-slate-700 border border-transparent'}">
              <div class="flex items-center gap-2 min-w-0">
                <i data-lucide="${ic}" class="w-4 h-4 shrink-0 ${col}"></i>
                <div class="min-w-0">
                  <div class="text-xs font-semibold truncate">${escapeHtml(f.name)}</div>
                  <div class="text-[10px] text-slate-400 tabular-nums">${kind === 'link' ? 'Đường link' : formatFileSizeShort(f.size)} • ${escapeHtml(f.uploadedAt || '')}</div>
                </div>
              </div>
              <button type="button" onclick="event.stopPropagation(); downloadTempFileById('${f.id}')" title="${kind === 'link' ? 'Mở đường link' : 'Tải về'}" class="p-1.5 rounded-lg ${kind === 'link' ? 'text-sky-600 hover:bg-sky-50' : 'text-emerald-600 hover:bg-emerald-50'} shrink-0">
                <i data-lucide="${kind === 'link' ? 'external-link' : 'download'}" class="w-3.5 h-3.5"></i>
              </button>
            </div>`;
          }).join('');
        }
      }

      const activeFile = arr.find(f => f.id === activeTempFileId);
      if (dlHeaderBtn) dlHeaderBtn.disabled = !activeFile;

      if (!activeFile) {
        if (emptyEl) emptyEl.classList.remove('hidden');
        if (previewEl) previewEl.classList.add('hidden');
        if (toolbarEl) toolbarEl.classList.add('hidden');
      } else {
        if (emptyEl) emptyEl.classList.add('hidden');
        if (previewEl) previewEl.classList.remove('hidden');
        if (toolbarEl) toolbarEl.classList.remove('hidden');
        const nameEl = document.getElementById('tempActiveName');
        const metaEl = document.getElementById('tempActiveMeta');
        if (nameEl) nameEl.textContent = activeFile.name;
        if (metaEl) metaEl.textContent = `${formatFileSizeShort(activeFile.size)} • Tải lên: ${activeFile.uploadedAt || ''}`;
        renderTempFilePreview(activeFile);
      }
      if (window.lucide) window.lucide.createIcons();
    }

    // =========================================================================
    // PHÂN HỆ 3 (MỤC 2): BIỆN PHÁP THI CÔNG (LINK TRUY CẬP & DOWNLOAD + ICON/ẢNH)
    // =========================================================================
    let activeTempSubTab = 'temp';
    let activeBptcCategory = 'all';
    let pendingBptcThumbData = '';

    const BPTC_CAT_META = {
      structure: { label: 'Kết cấu & Cọc', cls: 'bg-sky-50 text-sky-700 border-sky-200/80', grad: 'from-sky-500 to-blue-600' },
      finishing: { label: 'Hoàn thiện', cls: 'bg-amber-50 text-amber-700 border-amber-200/80', grad: 'from-amber-500 to-orange-600' },
      mepf:      { label: 'Hệ thống MEPF', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200/80', grad: 'from-indigo-500 to-violet-600' },
      infra:     { label: 'Hạ tầng & Ngoài nhà', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80', grad: 'from-emerald-500 to-teal-600' },
      safety:    { label: 'An toàn & HSE', cls: 'bg-rose-50 text-rose-700 border-rose-200/80', grad: 'from-rose-500 to-red-600' },
      general:   { label: 'BPTC Tổng hợp', cls: 'bg-slate-100 text-slate-700 border-slate-200', grad: 'from-slate-600 to-slate-800' }
    };

    function ensureBptcLinksArray() {
      if (typeof state === 'undefined' || !state) return [];
      if (!Array.isArray(state.bptcLinks)) state.bptcLinks = [];
      return state.bptcLinks;
    }

    function switchTempSubTab(subTab) {
      activeTempSubTab = subTab === 'bptc' ? 'bptc' : 'temp';
      const isBptc = activeTempSubTab === 'bptc';

      const btnTemp = document.getElementById('btnTempSubTabTemp');
      const btnBptc = document.getElementById('btnTempSubTabBptc');
      const activeCls = 'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 transition text-left';
      const idleCls   = 'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition text-left';
      if (btnTemp) btnTemp.className = isBptc ? idleCls : activeCls;
      if (btnBptc) btnBptc.className = isBptc ? activeCls : idleCls;

      const tempListPane = document.getElementById('tempSidebarListPane');
      const bptcListPane = document.getElementById('bptcSidebarListPane');
      if (tempListPane) { tempListPane.classList.toggle('hidden', isBptc); tempListPane.classList.toggle('flex', !isBptc); }
      if (bptcListPane) { bptcListPane.classList.toggle('hidden', !isBptc); bptcListPane.classList.toggle('flex', isBptc); }

      const tempMain = document.getElementById('tempViewerMain');
      const bptcMain = document.getElementById('bptcWorkspaceMain');
      if (tempMain) { tempMain.classList.toggle('hidden', isBptc); tempMain.classList.toggle('flex', !isBptc); }
      if (bptcMain) { bptcMain.classList.toggle('hidden', !isBptc); bptcMain.classList.toggle('flex', isBptc); }

      const hdrTemp = document.getElementById('tempHeaderActionsTemp');
      const hdrBptc = document.getElementById('tempHeaderActionsBptc');
      if (hdrTemp) { hdrTemp.classList.toggle('hidden', isBptc); hdrTemp.classList.toggle('flex', !isBptc); }
      if (hdrBptc) { hdrBptc.classList.toggle('hidden', !isBptc); hdrBptc.classList.toggle('flex', isBptc); }

      const footNote = document.getElementById('tempSidebarFooterNote');
      if (footNote) {
        footNote.innerHTML = isBptc
          ? '<div class="font-semibold text-slate-700">Thư viện link BPTC:</div><div class="text-[10px] leading-snug opacity-85">Hỗ trợ Google Drive, OneDrive, Dropbox &amp; link PDF trực tiếp. Tự động tạo nút tải về nhanh.</div>'
          : '<div class="font-semibold text-slate-700">Định dạng xem trực tiếp:</div><div class="text-[10px] leading-snug opacity-85">PDF, Ảnh (PNG/JPG/WebP), Word (.docx), Excel (.xlsx/.csv), Văn bản &amp; Tải về mọi file gốc.</div>';
      }

      if (isBptc) renderBptcLinks();
      else renderTempDrawings();
      if (window.innerWidth < 1024) toggleTempSidebar(true);
    }

    function setBptcCategory(cat) {
      activeBptcCategory = cat || 'all';
      document.querySelectorAll('.bptc-cat-btn').forEach(b => {
        const on = b.dataset.bptcCat === activeBptcCategory;
        b.className = on
          ? 'bptc-cat-btn w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 transition'
          : 'bptc-cat-btn w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition';
      });
      renderBptcLinks();
    }

    function resolveBptcDownloadUrl(url, customDownloadUrl) {
      if (customDownloadUrl && customDownloadUrl.trim()) return customDownloadUrl.trim();
      const u = (url || '').trim();
      const mDrive = u.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (mDrive) return `https://drive.google.com/uc?export=download&id=${mDrive[1]}`;
      const mDriveId = u.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
      if (mDriveId) return `https://drive.google.com/uc?export=download&id=${mDriveId[1]}`;
      return u;
    }

    function extractBptcDomain(url) {
      try { return new URL(url).hostname.replace(/^www\./, ''); }
      catch (e) { return 'Link đính kèm'; }
    }

    const BPTC_CUSTOM_ICONS = {"ep_coc":"assets/icons/bptc_ep_coc.webp","ket_cau":"assets/icons/bptc_ket_cau.webp","ket_cau_thep":"assets/icons/bptc_ket_cau_thep.webp","ha_tang":"assets/icons/bptc_ha_tang.webp","hoan_thien":"assets/icons/bptc_hoan_thien.webp","mepf":"assets/icons/bptc_mepf.webp"};
    const BPTC_LEGACY_ICON_MAP = {
      'hard-hat': 'ep_coc',
      'file-text': 'ket_cau',
      'building-2': 'ket_cau_thep',
      'layers': 'hoan_thien',
      'zap': 'mepf',
      'shield-check': 'ha_tang',
      'folder': 'ket_cau',
      'video': 'ep_coc'
    };
    function resolveBptcIconKey(iconName) {
      if (iconName && BPTC_CUSTOM_ICONS[iconName]) return iconName;
      if (iconName && BPTC_LEGACY_ICON_MAP[iconName]) return BPTC_LEGACY_ICON_MAP[iconName];
      return 'ep_coc';
    }
    function selectBptcIcon(iconName) {
      const resolved = resolveBptcIconKey(iconName);
      const inp = document.getElementById('bptcInputIcon');
      if (inp) inp.value = resolved;
      document.querySelectorAll('.bptc-icon-opt').forEach(btn => {
        const on = btn.dataset.icon === resolved;
        btn.className = on
          ? 'bptc-icon-opt p-1.5 rounded-xl border-2 border-blue-500 bg-blue-50/90 text-blue-800 flex flex-col items-center justify-center gap-1 transition shadow-sm'
          : 'bptc-icon-opt p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex flex-col items-center justify-center gap-1 transition';
      });
    }

    function setBptcThumbPreview(src) {
      const wrap = document.getElementById('bptcThumbPreviewWrap');
      const img = document.getElementById('bptcThumbPreviewImg');
      const clr = document.getElementById('btnClearBptcThumb');
      if (!wrap || !img) return;
      if (src) {
        img.src = src;
        wrap.classList.remove('hidden');
        if (clr) clr.classList.remove('hidden');
      } else {
        img.src = '';
        wrap.classList.add('hidden');
        if (clr) clr.classList.add('hidden');
      }
    }

    function clearBptcThumb() {
      pendingBptcThumbData = '';
      const urlInp = document.getElementById('bptcInputThumbUrl');
      const fileInp = document.getElementById('bptcThumbFileInput');
      if (urlInp) urlInp.value = '';
      if (fileInp) fileInp.value = '';
      setBptcThumbPreview('');
    }

    function previewBptcThumbUrl(val) {
      const v = (val || '').trim();
      pendingBptcThumbData = v;
      setBptcThumbPreview(v);
    }

    function handleBptcThumbUpload(e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 640;
          const scale = img.width > maxW ? (maxW / img.width) : 1;
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          pendingBptcThumbData = c.toDataURL('image/jpeg', 0.82);
          const urlInp = document.getElementById('bptcInputThumbUrl');
          if (urlInp) urlInp.value = '';
          setBptcThumbPreview(pendingBptcThumbData);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
      e.target.value = '';
    }

    function openBptcLinkModal(editId) {
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền thêm hoặc sửa link BPTC', true); return; }
      const modal = document.getElementById('bptcLinkModal');
      if (!modal) return;
      const arr = ensureBptcLinksArray();
      const item = editId ? arr.find(x => x.id === editId) : null;

      document.getElementById('bptcModalTitle').textContent = item ? 'Chỉnh sửa đường link BPTC' : 'Thêm đường link Biện pháp thi công';
      document.getElementById('bptcEditId').value = item ? item.id : '';
      document.getElementById('bptcInputTitle').value = item ? (item.title || '') : '';
      document.getElementById('bptcInputUrl').value = item ? (item.url || '') : '';
      document.getElementById('bptcInputDownloadUrl').value = item ? (item.downloadUrl || '') : '';
      document.getElementById('bptcInputCategory').value = item ? (item.category || 'structure') : 'structure';
      document.getElementById('bptcInputDesc').value = item ? (item.desc || '') : '';
      selectBptcIcon(item ? (item.icon || 'hard-hat') : 'hard-hat');

      pendingBptcThumbData = item ? (item.thumbnail || '') : '';
      const urlInp = document.getElementById('bptcInputThumbUrl');
      if (urlInp) urlInp.value = (pendingBptcThumbData && !pendingBptcThumbData.startsWith('data:')) ? pendingBptcThumbData : '';
      setBptcThumbPreview(pendingBptcThumbData);

      modal.classList.remove('hidden');
      if (window.lucide) window.lucide.createIcons();
      setTimeout(() => document.getElementById('bptcInputTitle')?.focus(), 40);
    }

    function closeBptcLinkModal() {
      const modal = document.getElementById('bptcLinkModal');
      if (modal) modal.classList.add('hidden');
    }

    function saveBptcLinkForm(e) {
      e.preventDefault();
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền lưu link BPTC', true); return; }
      const arr = ensureBptcLinksArray();
      const editId = document.getElementById('bptcEditId').value.trim();
      const title = document.getElementById('bptcInputTitle').value.trim();
      const url = document.getElementById('bptcInputUrl').value.trim();
      const downloadUrl = document.getElementById('bptcInputDownloadUrl').value.trim();
      const category = document.getElementById('bptcInputCategory').value || 'general';
      const desc = document.getElementById('bptcInputDesc').value.trim();
      const icon = document.getElementById('bptcInputIcon').value || 'hard-hat';
      const thumbUrlInput = (document.getElementById('bptcInputThumbUrl')?.value || '').trim();
      const thumbnail = pendingBptcThumbData || thumbUrlInput || '';

      const safeUrl = (typeof sanitizeHttpUrl === 'function') ? sanitizeHttpUrl(url) : url;
      if (!title || !safeUrl) { if (typeof showToast === 'function') showToast('Vui lòng nhập tiêu đề và đường link http:// hoặc https:// hợp lệ', true); return; }
      const safeDlUrl = downloadUrl ? ((typeof sanitizeHttpUrl === 'function') ? sanitizeHttpUrl(downloadUrl) : downloadUrl) : '';

      if (editId) {
        const idx = arr.findIndex(x => x.id === editId);
        if (idx >= 0) {
          arr[idx] = { ...arr[idx], title, url: safeUrl, downloadUrl: safeDlUrl, category, desc, icon, thumbnail, updatedAt: new Date().toLocaleDateString('vi-VN') };
        }
        showToast('Đã cập nhật đường link BPTC');
      } else {
        arr.unshift({
          id: 'bptc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          title, url: safeUrl, downloadUrl: safeDlUrl, category, desc, icon, thumbnail,
          updatedAt: new Date().toLocaleDateString('vi-VN')
        });
        showToast('Đã thêm đường link BPTC mới');
      }
      if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (err) {}
      closeBptcLinkModal();
      renderBptcLinks();
    }

    async function deleteBptcLink(id) {
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền xóa link BPTC', true); return; }
      const arr = ensureBptcLinksArray();
      const item = arr.find(x => x.id === id);
      if (!item) return;
      if (!(await axConfirm(`Xóa đường link BPTC "${item.title}"?`, 'Xác nhận xóa'))) return;
      state.bptcLinks = arr.filter(x => x.id !== id);
      if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (err) {}
      renderBptcLinks();
      showToast('Đã xóa đường link BPTC');
    }

    function renderBptcLinks() {
      const arr = ensureBptcLinksArray();
      const badgeEl = document.getElementById('bptc-badge-count');
      if (badgeEl) badgeEl.textContent = String(arr.length);

      const counts = { all: arr.length, structure: 0, finishing: 0, mepf: 0, infra: 0, safety: 0, general: 0 };
      arr.forEach(item => {
        const k = counts.hasOwnProperty(item.category) ? item.category : 'general';
        counts[k]++;
      });
      Object.keys(counts).forEach(k => {
        const el = document.getElementById('bptc-cat-' + k);
        if (el) el.textContent = String(counts[k]);
      });

      const q = (document.getElementById('bptcSearchInput')?.value || '').trim().toLowerCase();
      const filtered = arr.filter(item => {
        const catOk = activeBptcCategory === 'all' || (item.category || 'general') === activeBptcCategory;
        const qOk = !q || (item.title || '').toLowerCase().includes(q) || (item.desc || '').toLowerCase().includes(q) || (item.url || '').toLowerCase().includes(q);
        return catOk && qOk;
      });

      const sumEl = document.getElementById('bptcResultSummary');
      if (sumEl) sumEl.textContent = `${filtered.length} đường link`;

      const emptyEl = document.getElementById('bptcEmptyState');
      const gridEl = document.getElementById('bptcCardsGrid');
      if (!emptyEl || !gridEl) return;

      if (!filtered.length) {
        emptyEl.classList.remove('hidden');
        gridEl.classList.add('hidden');
      } else {
        emptyEl.classList.add('hidden');
        gridEl.classList.remove('hidden');
        gridEl.innerHTML = filtered.map(item => {
          const cat = BPTC_CAT_META[item.category] || BPTC_CAT_META.general;
          const dlUrl = resolveBptcDownloadUrl(item.url, item.downloadUrl);
          const domain = extractBptcDomain(item.url);
          const iconName = item.icon || 'hard-hat';
          const mediaHtml = item.thumbnail
            ? `<div class="relative h-36 w-full bg-slate-100 overflow-hidden border-b border-slate-100">
                 <img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover group-hover:scale-[1.03] transition duration-300" />
                 <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold border shadow-sm backdrop-blur-sm bg-white/90 text-slate-800 border-white/80">${escapeHtml(cat.label)}</span>
               </div>`
            : `<div class="relative h-36 w-full bg-gradient-to-br from-slate-50 via-white to-sky-50/80 border-b border-slate-100 p-3 flex items-center justify-center overflow-hidden">
                 <img src="${BPTC_CUSTOM_ICONS[resolveBptcIconKey(iconName)]}" alt="${escapeHtml(item.title)}" class="max-h-[118px] max-w-[82%] w-auto h-auto object-contain drop-shadow-sm group-hover:scale-[1.05] transition duration-300" />
                 <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold border shadow-sm backdrop-blur-sm bg-white/90 text-slate-800 border-slate-200/80">${escapeHtml(cat.label)}</span>
               </div>`;
          return `<article class="group bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md hover:border-sky-300 transition overflow-hidden flex flex-col">
            ${mediaHtml}
            <div class="p-4 flex-1 flex flex-col justify-between gap-3">
              <div class="space-y-1.5">
                <div class="flex items-start justify-between gap-2">
                  <h3 class="text-sm font-bold text-slate-900 leading-snug line-clamp-2">${escapeHtml(item.title)}</h3>
                  <div class="admin-only flex items-center gap-1 shrink-0">
                    <button type="button" onclick="openBptcLinkModal('${item.id}')" title="Chỉnh sửa" class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition">
                      <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" onclick="deleteBptcLink('${item.id}')" title="Xóa" class="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition">
                      <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>
                  </div>
                </div>
                ${item.desc ? `<p class="text-xs text-slate-500 leading-relaxed line-clamp-2">${escapeHtml(item.desc)}</p>` : ''}
                <div class="flex items-center gap-1.5 text-[11px] text-slate-400 pt-0.5">
                  <i data-lucide="globe" class="w-3 h-3 shrink-0"></i>
                  <span class="truncate">${escapeHtml(domain)}</span>
                  ${item.updatedAt ? `<span>•</span><span class="shrink-0">${escapeHtml(item.updatedAt)}</span>` : ''}
                </div>
              </div>
              <div class="flex items-center gap-2 pt-2 border-t border-slate-100">
                <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer"
                  class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm">
                  <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                  <span>Truy cập</span>
                </a>
                <a href="${escapeHtml(dlUrl)}" target="_blank" rel="noopener noreferrer" download
                  class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-xs font-bold transition">
                  <i data-lucide="download" class="w-3.5 h-3.5"></i>
                  <span>Tải về</span>
                </a>
              </div>
            </div>
          </article>`;
        }).join('');
      }
      if (window.lucide) window.lucide.createIcons();
    }

    // =========================================================================
    // PHÂN HỆ 5: GHI CHÚ DỰ ÁN (ADMIN QUẢN LÝ, NGƯỜI XEM CHỈ ĐỌC)
    // =========================================================================
    let activeNotesCategory = 'all';

    function ensureProjectNotesArray() {
      if (typeof state === 'undefined' || !state) return [];
      if (!Array.isArray(state.projectNotes)) {
        state.projectNotes = [
          {
            id: 'note_default_1',
            title: 'Lưu ý bố trí nhân lực & thiết bị giai đoạn cao điểm',
            category: 'tech',
            pinned: true,
            content: '• Kiểm soát chặt đường găng lắp dựng KCT & MEPF (W19-20 → W27-28).\n• Bố trí ca kíp dự phòng trước và sau kỳ nghỉ Tết Nguyên Đán để không trễ mốc bàn giao.',
            updatedAt: 'Mặc định hệ thống',
            author: 'Admin'
          },
          {
            id: 'note_default_2',
            title: 'Yêu cầu an toàn & hồ sơ nghiệm thu công tác tạm',
            category: 'safety',
            pinned: false,
            content: '• Toàn bộ bản vẽ hàng rào tôn, cổng công trường, hệ thống điện nước tạm phải được Ban QLDA phê duyệt trước khi triển khai.\n• Kiểm định định kỳ cẩu tháp và thiết bị nâng hạ trước khi vào công trường.',
            updatedAt: 'Mặc định hệ thống',
            author: 'Admin'
          }
        ];
      }
      return state.projectNotes;
    }

    function toggleNotesSidebar(forceClose = false) {
      const sb = document.getElementById('notes-left-sidebar');
      const bd = document.getElementById('notes-sidebar-backdrop');
      if (!sb || !bd) return;
      const open = forceClose ? false : sb.classList.contains('-translate-x-full');
      sb.classList.toggle('-translate-x-full', !open);
      bd.classList.toggle('hidden', !open);
    }

    function setNotesCategory(cat) {
      activeNotesCategory = cat || 'all';
      document.querySelectorAll('.note-cat-btn').forEach(btn => {
        const on = btn.dataset.noteCat === activeNotesCategory;
        btn.className = on
          ? 'note-cat-btn w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 transition'
          : 'note-cat-btn w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition';
      });
      renderProjectNotes();
      if (window.innerWidth < 1024) toggleNotesSidebar(true);
    }

    function openNoteEditorModal(noteId) {
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền thêm hoặc sửa ghi chú', true); return; }
      const modal = document.getElementById('noteEditorModal');
      if (!modal) return;
      const arr = ensureProjectNotesArray();
      const existing = noteId ? arr.find(n => n.id === noteId) : null;
      document.getElementById('noteEditId').value = existing ? existing.id : '';
      document.getElementById('noteInputTitle').value = existing ? existing.title : '';
      document.getElementById('noteInputCategory').value = existing ? (existing.category || 'tech') : 'tech';
      document.getElementById('noteInputPinned').checked = existing ? !!existing.pinned : false;
      document.getElementById('noteInputContent').value = existing ? existing.content : '';
      const heading = document.getElementById('noteModalHeading');
      if (heading) heading.querySelector('span').textContent = existing ? 'Chỉnh Sửa Ghi Chú Dự Án' : 'Thêm Ghi Chú Dự Án';
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      setTimeout(() => document.getElementById('noteInputTitle')?.focus(), 40);
    }

    function closeNoteEditorModal() {
      const modal = document.getElementById('noteEditorModal');
      if (!modal) return;
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function saveNoteFromModal() {
      if (!isAdmin) return;
      const id = document.getElementById('noteEditId').value.trim();
      const title = document.getElementById('noteInputTitle').value.trim();
      const category = document.getElementById('noteInputCategory').value || 'general';
      const pinned = document.getElementById('noteInputPinned').checked;
      const content = document.getElementById('noteInputContent').value.trim();
      if (!title || !content) {
        showToast('Vui lòng nhập đầy đủ Tiêu đề và Nội dung ghi chú', true);
        return;
      }
      const arr = ensureProjectNotesArray();
      const now = new Date().toLocaleString('vi-VN');
      if (id) {
        const idx = arr.findIndex(n => n.id === id);
        if (idx >= 0) {
          arr[idx] = { ...arr[idx], title, category, pinned, content, updatedAt: now };
        }
      } else {
        arr.unshift({
          id: 'note_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          title, category, pinned, content, updatedAt: now, author: 'Admin'
        });
      }
      if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (e) {}
      closeNoteEditorModal();
      renderProjectNotes();
      showToast(id ? 'Đã cập nhật ghi chú dự án' : 'Đã thêm ghi chú mới cho dự án');
    }

    function togglePinNote(noteId) {
      if (!isAdmin) return;
      const arr = ensureProjectNotesArray();
      const item = arr.find(n => n.id === noteId);
      if (!item) return;
      item.pinned = !item.pinned;
      if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (e) {}
      renderProjectNotes();
    }

    async function deleteProjectNote(noteId) {
      if (!isAdmin) return;
      const arr = ensureProjectNotesArray();
      const item = arr.find(n => n.id === noteId);
      if (!item) return;
      if (!(await axConfirm(`Xóa ghi chú "${item.title}"?`, 'Xác nhận xóa ghi chú'))) return;
      state.projectNotes = arr.filter(n => n.id !== noteId);
      if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (e) {}
      renderProjectNotes();
      showToast('Đã xóa ghi chú');
    }

    function renderProjectNotes() {
      const arr = ensureProjectNotesArray();
      const grid = document.getElementById('notesGrid');
      const q = (document.getElementById('notesSearchInput')?.value || '').trim().toLowerCase();
      const accessStatus = document.getElementById('notesAccessStatus');

      if (accessStatus) {
        accessStatus.innerHTML = isAdmin
          ? '<i data-lucide="shield-check" class="w-3.5 h-3.5 text-emerald-600 shrink-0"></i><span class="text-emerald-700">Chế độ Quản trị (Admin)</span>'
          : '<i data-lucide="eye" class="w-3.5 h-3.5 text-sky-600 shrink-0"></i><span>Chế độ Chỉ đọc (Viewer)</span>';
      }

      // Update sidebar category counts
      const setC = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
      setC('note-count-all', arr.length);
      setC('note-count-pinned', arr.filter(n => n.pinned).length);
      setC('note-count-tech', arr.filter(n => n.category === 'tech').length);
      setC('note-count-schedule', arr.filter(n => n.category === 'schedule').length);
      setC('note-count-safety', arr.filter(n => n.category === 'safety').length);
      setC('note-count-general', arr.filter(n => n.category === 'general').length);

      const catMeta = {
        tech: { label: 'Kỹ thuật & BPTC', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
        schedule: { label: 'Tiến độ & Pháp lý', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
        safety: { label: 'An toàn & Vật tư', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
        general: { label: 'Lưu ý chung', cls: 'bg-slate-100 text-slate-700 border-slate-200' }
      };

      const filtered = arr
        .filter(n => {
          if (activeNotesCategory === 'pinned' && !n.pinned) return false;
          if (activeNotesCategory !== 'all' && activeNotesCategory !== 'pinned' && n.category !== activeNotesCategory) return false;
          if (q && !(n.title || '').toLowerCase().includes(q) && !(n.content || '').toLowerCase().includes(q)) return false;
          return true;
        })
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

      if (!grid) return;
      if (!filtered.length) {
        grid.innerHTML = `<div class="col-span-full bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
          <div class="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto"><i data-lucide="sticky-note" class="w-5 h-5"></i></div>
          <p class="text-sm font-semibold text-slate-700">Chưa có ghi chú nào trong mục này</p>
          <p class="text-xs text-slate-500">${isAdmin ? 'Bấm "Thêm ghi chú mới" để tạo lưu ý cho dự án.' : 'Admin chưa bổ sung lưu ý nào cho mục này.'}</p>
        </div>`;
      } else {
        grid.innerHTML = filtered.map(n => {
          const cm = catMeta[n.category] || catMeta.general;
          const adminBtns = isAdmin ? `<div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick="togglePinNote('${n.id}')" title="${n.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}" class="p-1.5 rounded-lg hover:bg-amber-50 ${n.pinned ? 'text-amber-500' : 'text-slate-400'} transition"><i data-lucide="pin" class="w-3.5 h-3.5"></i></button>
            <button type="button" onclick="openNoteEditorModal('${n.id}')" title="Chỉnh sửa" class="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 transition"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
            <button type="button" onclick="deleteProjectNote('${n.id}')" title="Xóa" class="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 transition"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
          </div>` : '';
          return `<article class="bg-white rounded-2xl border ${n.pinned ? 'border-amber-300 ring-1 ring-amber-200/70' : 'border-slate-200'} p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3">
            <div class="space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${cm.cls}">${cm.label}</span>
                  ${n.pinned ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800"><i data-lucide="pin" class="w-2.5 h-2.5"></i> Quan trọng</span>' : ''}
                </div>
                ${adminBtns}
              </div>
              <h3 class="text-sm sm:text-base font-bold text-slate-900 leading-snug">${escapeHtml(n.title)}</h3>
              <p class="text-xs sm:text-[13px] text-slate-600 leading-relaxed whitespace-pre-line">${escapeHtml(n.content)}</p>
            </div>
            <div class="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
              <span>Cập nhật: ${escapeHtml(n.updatedAt || '')}</span>
              <span class="font-medium">${escapeHtml(n.author || 'Admin')}</span>
            </div>
          </article>`;
        }).join('');
      }
      if (window.lucide) window.lucide.createIcons();
    }


    // =========================================================================
    // PHÂN HỆ 4: TIẾN ĐỘ THI CÔNG (UPLOAD, LIVE PREVIEW & DOWNLOAD)
    // =========================================================================
    let activeScheduleFileId = null;
    let scheduleZoomScale = 1;
    let schedulePdfInstance = null;
    let schedulePdfCurrentPage = 1;
    let scheduleXlsxWorkbook = null;

    function ensureScheduleFilesArray() {
      if (typeof state === 'undefined' || !state) return [];
      if (!Array.isArray(state.scheduleFiles)) state.scheduleFiles = [];
      return state.scheduleFiles;
    }

    function toggleScheduleSidebar(forceClose = false) {
      const sb = document.getElementById('schedule-left-sidebar');
      const bd = document.getElementById('schedule-sidebar-backdrop');
      if (!sb || !bd) return;
      const open = forceClose ? false : sb.classList.contains('-translate-x-full');
      sb.classList.toggle('-translate-x-full', !open);
      bd.classList.toggle('hidden', !open);
    }

    async function processUploadedScheduleFiles(fileList) {
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền tải file lên', true); return; }
      const arr = ensureScheduleFilesArray();
      const files = Array.from(fileList || []);
      if (!files.length) return;
      let added = 0;
      for (const f of files) {
        if (f.size > 12 * 1024 * 1024) {
          showToast(`File "${f.name}" vượt quá 12MB — vui lòng nén nhỏ hơn trước khi tải lên`, true);
          continue;
        }
        const dataUrl = await new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result);
          reader.onerror = rej;
          reader.readAsDataURL(f);
        });
        const item = {
          id: 'sf_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          name: f.name,
          mime: f.type || 'application/octet-stream',
          size: f.size,
          uploadedAt: new Date().toLocaleString('vi-VN'),
          dataUrl
        };
        arr.unshift(item);
        activeScheduleFileId = item.id;
        added++;
      }
      if (added > 0) {
        if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (e) {}
        renderScheduleFiles();
        const totalCloudBytes = arr.filter(x => x && !x.isStaticVercel).reduce((s, x) => s + (Number(x.size) || 0), 0);
        const totalMb = (totalCloudBytes / (1024 * 1024)).toFixed(2);
        if (totalCloudBytes > 3.2 * 1024 * 1024) {
          showToast(`Đã tải ${added} file (Tổng ${totalMb} MB > 3,2 MB — nên xóa bản cũ hoặc đặt file vào assets/schedule/${currentSlug || 'slug'}.pdf để không tốn Egress Supabase)`, true);
        } else {
          showToast(`Đã tải lên ${added} file tiến độ thi công (Tổng ${totalMb} MB — đạt chuẩn Vercel CDN)`);
        }
      }
    }

    function handleScheduleFilesUpload(e) {
      processUploadedScheduleFiles(e.target.files);
      e.target.value = '';
    }

    function handleScheduleFilesDrop(e) {
      e.preventDefault();
      e.currentTarget.classList.remove('ring-2', 'ring-sky-400');
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền tải file lên', true); return; }
      if (e.dataTransfer && e.dataTransfer.files) {
        processUploadedScheduleFiles(e.dataTransfer.files);
      }
    }

    function selectScheduleFile(id) {
      activeScheduleFileId = id;
      scheduleZoomScale = 1;
      schedulePdfCurrentPage = 1;
      renderScheduleFiles();
      if (window.innerWidth < 1024) toggleScheduleSidebar(true);
    }

    function downloadScheduleFileById(id) {
      const arr = ensureScheduleFilesArray();
      const f = arr.find(x => x.id === id);
      if (!f) return;
      if (f.url && !f.dataUrl) {
        window.open(f.url, '_blank', 'noopener,noreferrer');
        return;
      }
      if (!f.dataUrl) return;
      const a = document.createElement('a');
      a.href = f.dataUrl;
      a.download = f.name || 'tien-do-thi-cong';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('Đang tải về: ' + f.name);
    }

    function downloadActiveScheduleFile() {
      if (activeScheduleFileId) downloadScheduleFileById(activeScheduleFileId);
    }

    function dataUrlToBlob(dataUrl, fallbackMime) {
      const parts = String(dataUrl || '').split(',');
      const mimeMatch = parts[0].match(/:(.*?);/);
      const mime = (mimeMatch && mimeMatch[1]) || fallbackMime || 'application/octet-stream';
      const bin = atob(parts[1] || '');
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    }

    function openActiveScheduleFileNewTab() {
      const arr = ensureScheduleFilesArray();
      const f = arr.find(x => x.id === activeScheduleFileId);
      if (!f) {
        showToast('Chưa có file tiến độ gốc để mở', true);
        return;
      }
      if (f.url && !f.dataUrl) {
        window.open(f.url, '_blank', 'noopener,noreferrer');
        return;
      }
      if (!f.dataUrl) {
        showToast('Chưa có file tiến độ gốc để mở', true);
        return;
      }
      try {
        if (!f.dataUrl.startsWith('data:')) {
          window.open(f.dataUrl, '_blank', 'noopener');
          return;
        }
        const blob = dataUrlToBlob(f.dataUrl, f.mime || 'application/pdf');
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (e) {
        showToast('Không thể mở tab mới: ' + e.message, true);
      }
    }

    async function printActiveScheduleFile() {
      const arr = ensureScheduleFilesArray();
      const f = arr.find(x => x.id === activeScheduleFileId);
      if (!f) {
        showToast('Chưa có file tiến độ gốc để in', true);
        return;
      }
      if (f.url && !f.dataUrl) {
        window.open(f.url, '_blank', 'noopener,noreferrer');
        showToast('Đang mở link tiến độ ở tab mới — bạn bấm In (Ctrl+P) trực tiếp tại trang đó');
        return;
      }
      if (!f.dataUrl) {
        showToast('Chưa có file tiến độ gốc để in', true);
        return;
      }

      const container = document.getElementById('scheduleOriginalPrintContainer');
      if (!container) return;

      const isPdf = (f.mime && f.mime.includes('pdf')) || /\.pdf$/i.test(f.name || '');
      const isImg = (f.mime && f.mime.startsWith('image/')) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || '');

      const printBlobUrls = [];
      try {
        container.innerHTML = '';

        if (isPdf) {
          if (typeof pdfjsLib === 'undefined') {
            openActiveScheduleFileNewTab();
            return;
          }
          let pdfDoc = schedulePdfInstance;
          if (!pdfDoc) {
            const bytes = await fetchDataUrlAsUint8Array(f.dataUrl);
            pdfDoc = await pdfjsLib.getDocument({ data: bytes }).promise;
          }
          const totalPages = pdfDoc.numPages || 1;
          // Độ phân giải cao lossless PNG (300+ DPI A3); tự điều chỉnh nhẹ nếu tài liệu rất nhiều trang
          const targetLongSide = totalPages > 8 ? 3400 : 4800;
          const maxArea = totalPages > 8 ? 14000000 : 24000000;
          showToast(`Đang kết xuất bản in PDF Tiến độ độ nét cao (${totalPages} trang)...`);

          const offCanvas = document.createElement('canvas');
          const offCtx = offCanvas.getContext('2d', { alpha: false });
          for (let p = 1; p <= totalPages; p++) {
            const page = await pdfDoc.getPage(p);
            const baseVp = page.getViewport({ scale: 1 });
            const bw = Math.max(1, baseVp.width);
            const bh = Math.max(1, baseVp.height);
            let smartScale = Math.min(5.0, Math.max(1.2, targetLongSide / Math.max(bw, bh)));
            const estArea = (bw * smartScale) * (bh * smartScale);
            if (estArea > maxArea) smartScale *= Math.sqrt(maxArea / estArea);
            const vp = page.getViewport({ scale: smartScale });
            offCanvas.width = Math.max(1, Math.round(vp.width));
            offCanvas.height = Math.max(1, Math.round(vp.height));
            offCtx.fillStyle = '#ffffff';
            offCtx.fillRect(0, 0, offCanvas.width, offCanvas.height);
            await page.render({ canvasContext: offCtx, viewport: vp, intent: 'print' }).promise;

            const bounds = typeof detectCanvasInkBounds === 'function' ? detectCanvasInkBounds(offCanvas) : null;
            let finalCanvas = offCanvas;
            let cropped = null;
            if (bounds && (bounds.cw < bounds.W - 4 || bounds.ch < bounds.H - 4)) {
              cropped = document.createElement('canvas');
              cropped.width = bounds.cw;
              cropped.height = bounds.ch;
              const cropCtx = cropped.getContext('2d', { alpha: false });
              cropCtx.fillStyle = '#ffffff';
              cropCtx.fillRect(0, 0, bounds.cw, bounds.ch);
              cropCtx.drawImage(offCanvas, bounds.left, bounds.top, bounds.cw, bounds.ch, 0, 0, bounds.cw, bounds.ch);
              finalCanvas = cropped;
            }
            const ratio = finalCanvas.width / Math.max(1, finalCanvas.height);
            const enc = await canvasToLosslessPrintUrl(finalCanvas);
            if (enc.isBlob && enc.src) printBlobUrls.push(enc.src);
            if (cropped) { cropped.width = 0; cropped.height = 0; }

            const pageDiv = document.createElement('div');
            pageDiv.className = 'sched-pdf-print-page';
            const img = document.createElement('img');
            img.src = enc.src;
            img.alt = `${f.name} - Trang ${p}`;
            if (ratio > 1.85) img.classList.add('fit-top');
            else if (ratio < 1.05) img.classList.add('fit-contain');
            pageDiv.appendChild(img);
            container.appendChild(pageDiv);
          }
          offCanvas.width = 0; offCanvas.height = 0;
        } else if (isImg) {
          const pageDiv = document.createElement('div');
          pageDiv.className = 'sched-pdf-print-page';
          const img = document.createElement('img');
          img.src = f.dataUrl;
          img.alt = f.name || 'Tiến độ gốc';
          pageDiv.appendChild(img);
          container.appendChild(pageDiv);
        } else {
          const previewEl = document.getElementById('schedulePreviewContainer');
          if (previewEl && !previewEl.classList.contains('hidden')) {
            container.innerHTML = `<div style="padding:10mm;background:#fff;">${previewEl.innerHTML}</div>`;
          } else {
            showToast('Định dạng file này không hỗ trợ in trực tiếp — vui lòng tải về file gốc', true);
            return;
          }
        }

        const _isoSt = document.getElementById('cbcDynamicIsoPageStyle'); if (_isoSt) _isoSt.remove();
        await preloadAndDecodePrintImages(container);
        const prevMode = document.body.dataset.printMode || 'mob';
        document.body.dataset.printMode = 'schedule-pdf';
        const cleanup = () => {
          document.body.dataset.printMode = prevMode;
          container.innerHTML = '';
          setTimeout(() => printBlobUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} }), 1500);
          window.removeEventListener('afterprint', cleanup);
        };
        window.addEventListener('afterprint', cleanup);
        requestAnimationFrame(() => setTimeout(() => window.print(), 120));
      } catch (err) {
        printBlobUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} });
        console.error('Print original schedule PDF error:', err);
        showToast('Không thể chuẩn bị bản in PDF gốc: ' + err.message, true);
      }
    }

    async function deleteActiveScheduleFile() {
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền xóa file tiến độ', true); return; }
      const arr = ensureScheduleFilesArray();
      const f = arr.find(x => x.id === activeScheduleFileId);
      if (!f) return;
      if (f.isStaticVercel) {
        showToast(`"${f.name}" là file tĩnh trong thư mục assets/schedule/ trên GitHub — hãy xóa file trực tiếp trong thư mục dự án rồi Push.`, true);
        return;
      }
      if (!(await axConfirm(`Xóa "${f.name}" khỏi danh mục tiến độ?`, 'Xác nhận xóa'))) return;
      state.scheduleFiles = (typeof sortScheduleFilesByPriority === 'function')
        ? sortScheduleFilesByPriority(arr.filter(x => x.id !== f.id))
        : arr.filter(x => x.id !== f.id);
      activeScheduleFileId = state.scheduleFiles[0]?.id || null;
      if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (e) {}
      renderScheduleFiles();
      showToast('Đã xóa: ' + f.name);
    }

    function adjustScheduleZoom(delta) {
      scheduleZoomScale = Math.min(2.5, Math.max(0.4, +(scheduleZoomScale + delta).toFixed(2)));
      applyScheduleZoom();
    }
    function resetScheduleZoom() {
      scheduleZoomScale = 1;
      applyScheduleZoom();
    }
    function applyScheduleZoom() {
      const lbl = document.getElementById('scheduleZoomLabel');
      if (lbl) lbl.textContent = Math.round(scheduleZoomScale * 100) + '%';
      const img = document.getElementById('schedulePreviewImg');
      if (img) {
        img.style.transform = `scale(${scheduleZoomScale})`;
        img.style.transformOrigin = 'top center';
      }
      if (schedulePdfInstance) renderSchedulePdfPage(schedulePdfCurrentPage);
    }

    async function renderSchedulePdfPage(pageNum) {
      if (!schedulePdfInstance) return;
      const pNum = Math.max(1, Math.min(schedulePdfInstance.numPages, pageNum));
      schedulePdfCurrentPage = pNum;
      const info = document.getElementById('schedulePdfPageInfo');
      if (info) info.textContent = `${pNum} / ${schedulePdfInstance.numPages}`;
      const canvas = document.getElementById('schedulePreviewPdfCanvas');
      if (!canvas) return;
      const page = await schedulePdfInstance.getPage(pNum);
      const viewport = page.getViewport({ scale: 1.45 * scheduleZoomScale });
      const ctx = canvas.getContext('2d');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport }).promise;
    }

    function changeSchedulePdfPage(delta) {
      if (!schedulePdfInstance) return;
      renderSchedulePdfPage(schedulePdfCurrentPage + delta);
    }

    function renderScheduleXlsxSheet(sheetIdx) {
      if (!scheduleXlsxWorkbook) return;
      const name = scheduleXlsxWorkbook.SheetNames[sheetIdx] || scheduleXlsxWorkbook.SheetNames[0];
      const ws = scheduleXlsxWorkbook.Sheets[name];
      const htmlTable = XLSX.utils.sheet_to_html(ws, { editable: false });
      const box = document.getElementById('scheduleXlsxTableWrap');
      if (box) box.innerHTML = htmlTable;
      document.querySelectorAll('.schedule-xlsx-tab').forEach((b, i) => {
        b.className = i === sheetIdx
          ? 'schedule-xlsx-tab px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white'
          : 'schedule-xlsx-tab px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200';
      });
    }

    async function renderScheduleFilePreview(file) {
      const container = document.getElementById('schedulePreviewContainer');
      const pdfCtrl = document.getElementById('schedulePdfControls');
      const zoomCtrl = document.getElementById('scheduleZoomControls');
      if (!container) return;

      schedulePdfInstance = null;
      scheduleXlsxWorkbook = null;
      if (pdfCtrl) { pdfCtrl.classList.add('hidden'); pdfCtrl.classList.remove('flex'); }
      if (zoomCtrl) { zoomCtrl.classList.add('hidden'); zoomCtrl.classList.remove('flex'); }

      const kind = detectTempFileKind(file);
      const badgeEl = document.getElementById('scheduleActiveBadge');
      if (badgeEl) badgeEl.textContent = kind.toUpperCase();

      if (kind === 'link') {
        const rawUrl = String(file.url || '').trim();
        const embedInfo = (typeof getTempLinkEmbedInfo === 'function')
          ? getTempLinkEmbedInfo(rawUrl)
          : { type: 'iframe', src: rawUrl, badge: 'WEB LINK' };
        const noteHtml = file.note ? `<p class="text-xs text-slate-600 mt-1">${escapeHtml(file.note)}</p>` : '';
        let bodyHtml = '';
        if (embedInfo.type === 'image') {
          bodyHtml = `<div class="p-4 flex justify-center bg-slate-50/70"><img src="${escapeHtml(embedInfo.src)}" alt="${escapeHtml(file.name)}" class="max-w-full max-h-[75vh] object-contain rounded-xl shadow-sm" /></div>`;
        } else if (embedInfo.type === 'pdf-link' && embedInfo.src) {
          bodyHtml = `<div class="px-4 py-1.5 bg-amber-50/80 border-b border-amber-100 text-[11px] text-amber-800 flex items-center gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5 shrink-0"></i><span>Nếu trình duyệt hoặc máy chủ nguồn chặn hiển thị PDF trực tiếp, hãy bấm <strong>Mở tab mới</strong> ở góc phải để xem &amp; in toàn màn hình.</span></div><div class="w-full h-[75vh] min-h-[480px] bg-slate-100"><iframe src="${escapeHtml(embedInfo.src)}" title="${escapeHtml(file.name)}" class="w-full h-full border-0 bg-white" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>`;
        } else if (embedInfo.src) {
          bodyHtml = `<div class="px-4 py-1.5 bg-amber-50/80 border-b border-amber-100 text-[11px] text-amber-800 flex items-center gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5 shrink-0"></i><span>Nếu trang ngoài chặn nhúng trực tiếp (OneDrive / SharePoint / nội bộ), hãy bấm <strong>Mở tab mới</strong> ở góc phải để xem đầy đủ.</span></div><div class="w-full h-[75vh] min-h-[480px] bg-slate-100"><iframe src="${escapeHtml(embedInfo.src)}" title="${escapeHtml(file.name)}" class="w-full h-full border-0 bg-white" referrerpolicy="no-referrer-when-downgrade" sandbox="${getTempLinkSandboxAttr(embedInfo.src)}" allowfullscreen></iframe></div>`;
        } else {
          bodyHtml = `<div class="p-8 text-center text-sm text-slate-500">Nhấn nút <strong>Mở tab mới</strong> ở trên để xem nội dung tiến độ.</div>`;
        }
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-sky-100 text-sky-700 shrink-0">${escapeHtml(embedInfo.badge)}</span>
                <a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold text-blue-600 hover:underline truncate">${escapeHtml(rawUrl)}</a>
              </div>
              ${noteHtml}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-copy-url="${escapeHtml(rawUrl)}" onclick="copyTempLinkUrl(this.dataset.copyUrl)" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                <span>Sao chép</span>
              </button>
              <a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm">
                <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                <span>Mở tab mới</span>
              </a>
            </div>
          </div>
          ${bodyHtml}
        </div>`;
        if (window.lucide && typeof lucide.createIcons === 'function') lucide.createIcons();
        return;
      }

      if (kind === 'image') {
        if (zoomCtrl) { zoomCtrl.classList.remove('hidden'); zoomCtrl.classList.add('flex'); }
        const lbl = document.getElementById('scheduleZoomLabel');
        if (lbl) lbl.textContent = Math.round(scheduleZoomScale * 100) + '%';
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 overflow-auto flex justify-center">
          <img id="schedulePreviewImg" src="${file.dataUrl}" alt="${escapeHtml(file.name)}" class="max-w-full h-auto rounded-lg transition-transform duration-150" />
        </div>`;
        return;
      }

      if (kind === 'pdf' && typeof pdfjsLib !== 'undefined') {
        if (pdfCtrl) { pdfCtrl.classList.remove('hidden'); pdfCtrl.classList.add('flex'); }
        if (zoomCtrl) { zoomCtrl.classList.remove('hidden'); zoomCtrl.classList.add('flex'); }
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 overflow-auto flex justify-center">
          <canvas id="schedulePreviewPdfCanvas" class="max-w-full h-auto shadow-md rounded"></canvas>
        </div>`;
        try {
          if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          }
          const bytes = await fetchDataUrlAsUint8Array(file.dataUrl);
          schedulePdfInstance = await pdfjsLib.getDocument({ data: bytes }).promise;
          await renderSchedulePdfPage(1);
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
            <p class="text-sm font-semibold text-slate-700">Không thể hiển thị trước file PDF này trong trình duyệt.</p>
            <button type="button" onclick="downloadActiveScheduleFile()" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Tải file PDF về máy</button>
          </div>`;
        }
        return;
      }

      if (kind === 'docx') {
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 ax-docx-preview">Đang đọc nội dung Word...</div>`;
        try {
          await ensureMammothLoaded();
          const bytes = await fetchDataUrlAsUint8Array(file.dataUrl);
          const result = await mammoth.convertToHtml({ arrayBuffer: bytes.buffer });
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 ax-docx-preview">${result.value || '<p class="text-slate-500">File trống.</p>'}</div>`;
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center"><p class="text-sm text-rose-600">Không đọc được file .docx — vui lòng bấm Tải về để mở bằng Word.</p></div>`;
        }
        return;
      }

      if (kind === 'xlsx') {
        try {
          await ensureXlsxLoaded();
          const bytes = await fetchDataUrlAsUint8Array(file.dataUrl);
          scheduleXlsxWorkbook = XLSX.read(bytes, { type: 'array' });
          const tabsHtml = scheduleXlsxWorkbook.SheetNames.map((n, i) =>
            `<button type="button" onclick="renderScheduleXlsxSheet(${i})" class="schedule-xlsx-tab px-3 py-1.5 rounded-lg text-xs font-medium">${escapeHtml(n)}</button>`
          ).join('');
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div class="flex items-center gap-1.5 overflow-x-auto pb-1">${tabsHtml}</div>
            <div id="scheduleXlsxTableWrap" class="ax-xlsx-preview overflow-auto max-h-[65vh] custom-scrollbar"></div>
          </div>`;
          renderScheduleXlsxSheet(0);
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center"><p class="text-sm text-rose-600">Không đọc được bảng tính — vui lòng bấm Tải về để mở bằng Excel.</p></div>`;
        }
        return;
      }

      if (kind === 'text') {
        try {
          const text = new TextDecoder('utf-8').decode(await fetchDataUrlAsUint8Array(file.dataUrl));
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 overflow-auto max-h-[70vh]">
            <pre class="text-xs sm:text-sm font-mono whitespace-pre-wrap text-slate-800 leading-relaxed">${escapeHtml(text)}</pre>
          </div>`;
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center"><p class="text-sm text-slate-600">Vui lòng bấm Tải về để xem file.</p></div>`;
        }
        return;
      }

      container.innerHTML = `<div class="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto"><i data-lucide="calendar-range" class="w-6 h-6"></i></div>
        <h3 class="text-sm font-bold text-slate-900 break-all">${escapeHtml(file.name)}</h3>
        <p class="text-xs text-slate-500">Định dạng tiến độ chuyên dụng (${formatFileSizeShort(file.size)}) — bấm tải về để mở bằng MS Project / Primavera trên máy tính.</p>
        <button type="button" onclick="downloadActiveScheduleFile()" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">
          <i data-lucide="download" class="w-4 h-4"></i>
          <span>Tải file tiến độ về máy</span>
        </button>
      </div>`;
      if (window.lucide) window.lucide.createIcons();
    }

    function renderScheduleFiles() {
      const arr = ensureScheduleFilesArray();
      const listEl = document.getElementById('scheduleFileList');
      const countEl = document.getElementById('schedule-badge-count');
      const searchQ = (document.getElementById('scheduleSearchInput')?.value || '').trim().toLowerCase();
      const emptyEl = document.getElementById('scheduleEmptyState');
      const previewEl = document.getElementById('schedulePreviewContainer');
      const toolbarEl = document.getElementById('scheduleActiveToolbar');
      const dlHeaderBtn = document.getElementById('btnScheduleDownloadActive');

      if (countEl) countEl.textContent = String(arr.length);
      const filtered = arr.filter(f => !searchQ || (f.name || '').toLowerCase().includes(searchQ));

      if (!activeScheduleFileId && arr.length > 0) activeScheduleFileId = arr[0].id;
      if (activeScheduleFileId && !arr.some(f => f.id === activeScheduleFileId)) activeScheduleFileId = arr[0]?.id || null;

      if (listEl) {
        if (!filtered.length) {
          listEl.innerHTML = `<div class="text-center py-6 px-3 text-xs text-slate-400">${arr.length ? 'Không tìm thấy file phù hợp' : 'Chưa có file tiến độ nào'}</div>`;
        } else {
          const iconMap = {
            pdf: ['file-text', 'text-rose-500'],
            image: ['image', 'text-blue-600'],
            docx: ['file-type-2', 'text-indigo-600'],
            xlsx: ['file-spreadsheet', 'text-emerald-600'],
            text: ['file-code', 'text-slate-500'],
            link: ['link-2', 'text-sky-600'],
            other: ['calendar-range', 'text-amber-600']
          };
          listEl.innerHTML = filtered.map(f => {
            const active = f.id === activeScheduleFileId;
            const kind = detectTempFileKind(f);
            const [ic, col] = iconMap[kind] || iconMap.other;
            return `<div onclick="selectScheduleFile('${f.id}')" class="group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition ${active ? 'bg-blue-50 text-blue-800 border border-blue-200/80' : 'hover:bg-slate-50 text-slate-700 border border-transparent'}">
              <div class="flex items-center gap-2 min-w-0">
                <i data-lucide="${ic}" class="w-4 h-4 shrink-0 ${col}"></i>
                <div class="min-w-0">
                  <div class="text-xs font-semibold truncate">${escapeHtml(f.name)}</div>
                  <div class="text-[10px] text-slate-400 tabular-nums">${kind === 'link' ? 'Đường link' : formatFileSizeShort(f.size)} • ${escapeHtml(f.uploadedAt || '')}</div>
                </div>
              </div>
              <button type="button" onclick="event.stopPropagation(); downloadScheduleFileById('${f.id}')" title="${kind === 'link' ? 'Mở đường link' : 'Tải về'}" class="p-1.5 rounded-lg ${kind === 'link' ? 'text-sky-600 hover:bg-sky-50' : 'text-emerald-600 hover:bg-emerald-50'} shrink-0">
                <i data-lucide="${kind === 'link' ? 'external-link' : 'download'}" class="w-3.5 h-3.5"></i>
              </button>
            </div>`;
          }).join('');
        }
      }

      const activeFile = arr.find(f => f.id === activeScheduleFileId);
      if (dlHeaderBtn) dlHeaderBtn.disabled = !activeFile;
      const printHeaderBtn = document.getElementById('btnSchedulePrintActive');
      if (printHeaderBtn) printHeaderBtn.disabled = !activeFile;

      if (!activeFile) {
        if (emptyEl) emptyEl.classList.remove('hidden');
        if (previewEl) previewEl.classList.add('hidden');
        if (toolbarEl) toolbarEl.classList.add('hidden');
      } else {
        if (emptyEl) emptyEl.classList.add('hidden');
        if (previewEl) previewEl.classList.remove('hidden');
        if (toolbarEl) toolbarEl.classList.remove('hidden');
        const nameEl = document.getElementById('scheduleActiveName');
        const metaEl = document.getElementById('scheduleActiveMeta');
        const activeKind = detectTempFileKind(activeFile);
        if (nameEl) nameEl.textContent = activeFile.name;
        if (metaEl) metaEl.textContent = activeKind === 'link'
          ? `Đường link • Thêm lúc: ${activeFile.uploadedAt || ''}`
          : `${formatFileSizeShort(activeFile.size)} • Tải lên: ${activeFile.uploadedAt || ''}`;
        renderScheduleFilePreview(activeFile);
      }
      if (window.lucide) window.lucide.createIcons();
    }



    // =========================================================================
    // PHÂN HỆ 4: INFOGRAPHIC TIMELINE MẪU 3 & MỤC KHAI BÁO TIMELINE (ĐA NGÔN NGỮ)
    // =========================================================================
    let activeScheduleSubTab = 'files';
    let scheduleTl3LangOverride = null; // null = follow global currentLang; or 'vi'|'bi'|'en'|'zh'

    const SCHEDULE_TL3_PRESETS = {
      mau3: {
        meta: {
          accentText: 'TIẾN ĐỘ',
          mainText: 'THI CÔNG',
          accentTextEn: 'CONSTRUCTION',
          mainTextEn: 'SCHEDULE',
          accentTextZh: '施工',
          mainTextZh: '总进度',
          accentColor: '#1d4ed8',
          subtitle: '',
          subtitleEn: '',
          subtitleZh: ''
        },
        stages: [
          {
            period: 'T1–T3', periodEn: 'M1–M3', periodZh: '1–3月', year: '2027',
            title: 'Chuẩn bị và san lấp', titleEn: 'Site Prep & Grading', titleZh: '场地准备与平整',
            desc: 'Giải phóng mặt bằng, làm đường tạm, dựng lán trại và nhập vật tư đầu tiên.',
            descEn: 'Site clearance, temporary roads, site camp setup and initial material mobilization.',
            descZh: '场地清理、修建临时道路、搭设临建并组织首批材料进场。',
            color: '#1d4ed8'
          },
          {
            period: 'T3–T7', periodEn: 'M3–M7', periodZh: '3–7月', year: '2027',
            title: 'Móng và đà kiềng', titleEn: 'Foundation & Tie Beams', titleZh: '基础与地梁施工',
            desc: 'Đào đất, đổ bê tông móng và đà kiềng. Thi công qua mùa mưa nên cần phương án thoát nước.',
            descEn: 'Excavation, foundation & tie-beam concreting with rainy-season drainage measures.',
            descZh: '土方开挖、基础及地梁混凝土浇筑，落实雨季排水防护方案。',
            color: '#d97706'
          },
          {
            period: 'T6–T12', periodEn: 'M6–M12', periodZh: '6–12月', year: '2027',
            title: 'Kết cấu chính', titleEn: 'Main Structure', titleZh: '主体结构施工',
            desc: 'Cột, dầm, sàn bê tông và khung thép nhà xưởng. Mốc cất nóc vào cuối giai đoạn.',
            descEn: 'RC columns, beams, slabs and factory steel structure; topping-out milestone at stage end.',
            descZh: '混凝土柱梁板及厂房钢结构安装，本阶段末完成封顶节点。',
            color: '#dc2626'
          },
          {
            period: 'T10–T19', periodEn: 'M10–M19', periodZh: '10–19月', year: '2027–28',
            title: 'Mái, bao che và MEP', titleEn: 'Roofing, Cladding & MEP', titleZh: '屋面围护与机电',
            desc: 'Lợp mái, xây tường bao, đồng thời lắp điện, nước, thông gió và phòng cháy.',
            descEn: 'Roof sheeting, perimeter walls, parallel installation of electrical, plumbing, HVAC and FPF.',
            descZh: '屋面铺设、外墙砌筑，同步推进强弱电、给排水、暖通及消防安装。',
            color: '#0284c7'
          },
          {
            period: 'T15–T23', periodEn: 'M15–M23', periodZh: '15–23月', year: '2028',
            title: 'Hoàn thiện và thiết bị', titleEn: 'Finishing & Equipment', titleZh: '装饰装修与设备',
            desc: 'Sơn, sàn, cửa, lắp dây chuyền thiết bị và chạy thử không tải, có tải.',
            descEn: 'Painting, flooring, doors, production line installation, no-load & load commissioning.',
            descZh: '涂装、地坪、门窗施工，生产线设备安装及空载、负载试运行。',
            color: '#0d9488'
          },
          {
            period: 'T23–T24', periodEn: 'M23–M24', periodZh: '23–24月', year: '2028',
            title: 'Nghiệm thu, bàn giao', titleEn: 'Acceptance & Handover', titleZh: '竣工验收与移交',
            desc: 'Hoàn thiện hồ sơ, nghiệm thu với chủ đầu tư và bàn giao đưa vào vận hành.',
            descEn: 'As-built dossiers, client & authority acceptance, and handover for operation.',
            descZh: '完善竣工资料，组织业主及主管部门验收并移交投入运营。',
            color: '#15803d'
          }
        ]
      },
      thaibinh: {
        meta: {
          accentText: 'TIẾN ĐỘ',
          mainText: 'THI CÔNG',
          accentTextEn: 'CONSTRUCTION',
          mainTextEn: 'SCHEDULE',
          accentTextZh: '施工',
          mainTextZh: '总进度',
          accentColor: '#1d4ed8',
          subtitle: 'DỰ ÁN KHO VÀ NHÀ MÁY THỰC PHẨM CÔNG NGHỆ CAO THÁI BÌNH (505 NGÀY: 01/10/2026 – 25/03/2028)',
          subtitleEn: 'THAI BINH HIGH-TECH FOOD WAREHOUSE & FACTORY PROJECT (505 DAYS: 01/10/2026 – 25/03/2028)',
          subtitleZh: '太平省高科技食品仓库与工厂项目（总工期505天：2026/10/01 – 2028/03/25）'
        },
        stages: [
          {
            period: 'T10–T12', periodEn: 'Oct–Dec', periodZh: '10–12月', year: '2026',
            title: 'Trúng thầu & Nhận MB', titleEn: 'Award & Site Handover', titleZh: '中标与场地接收',
            desc: 'Thông báo trúng thầu (01/10), Kick-off, ký hợp đồng, tạm ứng và nhận mặt bằng từ CĐT (08/12/2026).',
            descEn: 'LOA (01/10), project kick-off, contract signing, advance payment and site handover (08/12/2026).',
            descZh: '中标通知书、项目启动会、合同签署及业主移交场地（2026/12/08）。',
            color: '#1d4ed8'
          },
          {
            period: 'T10–T01', periodEn: 'Oct–Jan', periodZh: '10–1月', year: '2026–27',
            title: 'Pháp lý & Khởi công', titleEn: 'Permits & Groundbreaking', titleZh: '报建手续与开工',
            desc: 'Thực hiện hồ sơ pháp lý dự án (117 ngày), công tác tạm và khởi công chính thức ngày 27/01/2027.',
            descEn: 'Project legal permits (117 days), temporary works and official groundbreaking on 27/01/2027.',
            descZh: '完成项目法定审批手续（117天）、临建施工并于2027/01/27正式开工。',
            color: '#d97706'
          },
          {
            period: 'T12–T07', periodEn: 'Dec–Jul', periodZh: '12–7月', year: '2027',
            title: 'Kết cấu & Xây dựng chính', titleEn: 'Structure & Main Civil', titleZh: '土建与主体结构',
            desc: 'Thi công ép cọc, móng, kết cấu bê tông, lắp dựng khung thép và đệ trình Shop Drawing, BPTC.',
            descEn: 'Piling, foundations, RC & steel erection alongside Shop Drawing & method statement submissions.',
            descZh: '压桩、基础、混凝土及钢结构吊装，同步报批深化图纸与施工方案。',
            color: '#dc2626'
          },
          {
            period: 'T07–T09', periodEn: 'Jul–Sep', periodZh: '7–9月', year: '2027',
            title: 'Bàn giao lắp máy', titleEn: 'Equipment Area Handover', titleZh: '移交设备安装面',
            desc: 'Bàn giao mặt bằng lắp máy khu vực Nhà xưởng + Văn phòng + Nhà ăn (29/07 – 19/09/2027).',
            descEn: 'Handover of Factory, Office & Canteen areas for machinery installation (29/07 – 19/09/2027).',
            descZh: '移交厂房、办公楼及食堂区域供工艺设备安装（2027/07/29 – 09/19）。',
            color: '#0284c7'
          },
          {
            period: 'T09–T12', periodEn: 'Sep–Dec', periodZh: '9–12月', year: '2027',
            title: 'MEPF & PCCC nội bộ', titleEn: 'MEPF & Internal FPF Test', titleZh: '机电与内部消防验收',
            desc: 'Hoàn thiện công tác xây dựng (27/12/2027) và nghiệm thu hoàn thành nội bộ hệ thống PCCC (07/11/2027).',
            descEn: 'Civil completion (27/12/2027) and internal Fire Protection acceptance for operation (07/11/2027).',
            descZh: '土建完工（2027/12/27）及消防系统内部验收并投入使用（2027/11/07）。',
            color: '#0d9488'
          },
          {
            period: 'T12–T03', periodEn: 'Dec–Mar', periodZh: '12–3月', year: '2028',
            title: 'Nghiệm thu & Hậu kiểm', titleEn: 'Authority & FPF Approval', titleZh: '政府验收与消防批复',
            desc: 'Nghiệm thu hoàn công với cơ quan nhà nước (13/01/2028) và cấp giấy đủ điều kiện PCCC (25/03/2028).',
            descEn: 'Authority completion acceptance (13/01/2028) and final FPF compliance certificate (25/03/2028).',
            descZh: '国家主管部门竣工验收（2028/01/13）及取得消防验收合格证（2028/03/25）。',
            color: '#15803d'
          }
        ]
      }
    };

    function getActiveTl3Lang() {
      if (scheduleTl3LangOverride) return scheduleTl3LangOverride;
      const g = typeof currentLang !== 'undefined' ? currentLang : 'bi';
      if (g === 'en' || g === 'zh' || g === 'vi') return g;
      return 'bi';
    }

    function setScheduleTl3Lang(langCode) {
      scheduleTl3LangOverride = ['vi', 'bi', 'en', 'zh'].includes(langCode) ? langCode : 'vi';
      renderScheduleTl3();
      replayScheduleTl3Animation();
    }

    function getScheduleTl3StorageKey() {
      const slug = (typeof currentSlug !== 'undefined' && currentSlug) ? currentSlug : 'default';
      return 'ax_schedule_tl3_' + slug;
    }

    function persistScheduleTl3Local() {
      try {
        if (typeof state !== 'undefined' && state && state.scheduleTimeline3) {
          localStorage.setItem(getScheduleTl3StorageKey(), JSON.stringify(state.scheduleTimeline3));
        }
      } catch (e) {}
    }

    function ensureScheduleTl3Data() {
      if (typeof state === 'undefined' || !state) return JSON.parse(JSON.stringify(SCHEDULE_TL3_PRESETS.mau3));
      if (!state.scheduleTimeline3 || !Array.isArray(state.scheduleTimeline3.stages) || !state.scheduleTimeline3.stages.length) {
        try {
          const saved = localStorage.getItem(getScheduleTl3StorageKey());
          if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed && Array.isArray(parsed.stages) && parsed.stages.length) {
              state.scheduleTimeline3 = parsed;
            }
          }
        } catch (e) {}
      }
      if (!state.scheduleTimeline3 || !Array.isArray(state.scheduleTimeline3.stages) || !state.scheduleTimeline3.stages.length) {
        state.scheduleTimeline3 = JSON.parse(JSON.stringify(SCHEDULE_TL3_PRESETS.mau3));
      }
      if (!state.scheduleTimeline3.meta) {
        state.scheduleTimeline3.meta = JSON.parse(JSON.stringify(SCHEDULE_TL3_PRESETS.mau3.meta));
      }
      // Tự động nâng cấp bảng màu cũ quá sáng/vàng nhạt sang bảng màu đậm sắc nét khi in
      const oldColorMap = { '#fbc531': '#1d4ed8', '#fd9a00': '#d97706', '#f4511e': '#dc2626', '#0aa5f5': '#0284c7', '#14d29a': '#0d9488', '#7cb342': '#15803d' };
      if (state.scheduleTimeline3.meta && oldColorMap[(state.scheduleTimeline3.meta.accentColor || '').toLowerCase()]) {
        state.scheduleTimeline3.meta.accentColor = oldColorMap[state.scheduleTimeline3.meta.accentColor.toLowerCase()];
      }
      if (Array.isArray(state.scheduleTimeline3.stages)) {
        state.scheduleTimeline3.stages.forEach(st => {
          const c = (st.color || '').toLowerCase();
          if (oldColorMap[c]) st.color = oldColorMap[c];
        });
      }
      return state.scheduleTimeline3;
    }

    async function printScheduleTl3() {
      const _st = document.getElementById('cbcDynamicIsoPageStyle'); if (_st) _st.remove();
      const prevMode = document.body.dataset.printMode || 'mob';
      document.body.dataset.printMode = 'timeline';
      const restore = () => {
        document.body.dataset.printMode = prevMode;
        window.removeEventListener('afterprint', restore);
      };
      await preloadAndDecodePrintImages(document.getElementById('scheduleTl3Pane') || document.body);
      window.addEventListener('afterprint', restore);
      requestAnimationFrame(() => setTimeout(() => window.print(), 80));
    }

    function switchScheduleSubTab(subTab) {
      if (subTab === 'config' && (typeof isAdmin === 'undefined' || !isAdmin)) {
        if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền khai báo hoặc chỉnh sửa Timeline', true);
        subTab = 'timeline';
      }
      activeScheduleSubTab = ['files', 'timeline', 'config'].includes(subTab) ? subTab : 'files';

      const mapBtns = {
        files: document.getElementById('btnSchedSubTabFiles'),
        timeline: document.getElementById('btnSchedSubTabTimeline'),
        config: document.getElementById('btnSchedSubTabConfig')
      };
      const activeCls = 'sched-subtab-btn w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 transition text-left';
      const idleCls   = 'sched-subtab-btn w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition text-left';
      Object.keys(mapBtns).forEach(k => {
        if (mapBtns[k]) mapBtns[k].className = (k === 'config' ? 'admin-only ' : '') + (k === activeScheduleSubTab ? activeCls : idleCls);
      });

      const panes = {
        files: document.getElementById('scheduleSidebarFilesPane'),
        timeline: document.getElementById('scheduleSidebarTimelinePane'),
        config: document.getElementById('scheduleSidebarConfigPane')
      };
      Object.keys(panes).forEach(k => {
        if (!panes[k]) return;
        const on = k === activeScheduleSubTab;
        panes[k].classList.toggle('hidden', !on);
        panes[k].classList.toggle('flex', on);
      });

      const mains = {
        files: document.getElementById('scheduleViewerMain'),
        timeline: document.getElementById('scheduleTimelineMain'),
        config: document.getElementById('scheduleConfigMain')
      };
      Object.keys(mains).forEach(k => {
        if (!mains[k]) return;
        const on = k === activeScheduleSubTab;
        mains[k].classList.toggle('hidden', !on);
        mains[k].classList.toggle('flex', on);
      });

      const foot = document.getElementById('scheduleSidebarFooterNote');
      if (foot) {
        if (activeScheduleSubTab === 'timeline') {
          foot.innerHTML = '<div class="font-semibold text-slate-700">Infographic Timeline:</div><div class="text-[10px] leading-snug opacity-85">Hỗ trợ chuyển đổi ngôn ngữ (VI / Việt-Anh / EN / 中文), đồng bộ Logo CĐT–TVGS–Nhà thầu và in PDF A3.</div>';
        } else if (activeScheduleSubTab === 'config') {
          foot.innerHTML = '<div class="font-semibold text-slate-700">Lưu tự động:</div><div class="text-[10px] leading-snug opacity-85">Mọi giai đoạn khai báo được lưu vào dự án và đồng bộ ngay sang biểu đồ Timeline.</div>';
        } else {
          foot.innerHTML = '<div class="font-semibold text-slate-700">Định dạng xem trực tiếp:</div><div class="text-[10px] leading-snug opacity-85">PDF (Gantt A3), Ảnh tiến độ, Excel (.xlsx/.csv), Word (.docx), Văn bản &amp; Tải về file gốc (.mpp, .xer...).</div>';
        }
      }

      if (activeScheduleSubTab === 'files') {
        document.body.dataset.printMode = 'none';
        if (typeof loadScheduleFilesIfNeeded === 'function') loadScheduleFilesIfNeeded(typeof currentSlug !== 'undefined' ? currentSlug : '');
        if (typeof renderScheduleFiles === 'function') renderScheduleFiles();
      } else if (activeScheduleSubTab === 'timeline') {
        document.body.dataset.printMode = 'timeline';
        renderScheduleTl3();
      } else if (activeScheduleSubTab === 'config') {
        document.body.dataset.printMode = 'none';
        renderScheduleTl3Config();
      }

      if (window.innerWidth < 1024 && typeof toggleScheduleSidebar === 'function') toggleScheduleSidebar(true);
      if (window.lucide) window.lucide.createIcons();
    }

    function syncScheduleTl3Logos() {
      const p = (typeof state !== 'undefined' && state && state.project) ? state.project : {};
      const orgLogos = (typeof appState !== 'undefined' && appState && appState.logos) ? appState.logos : {};
      const clientLogo = p.clientLogo || orgLogos.client || '';
      const tvgsLogo = orgLogos.tvgs || '';
      const contractorLogo = p.contractorLogo || orgLogos.contractor || '';

      const cImg = document.getElementById('tl3ClientLogoImg');
      const cPh = document.getElementById('tl3ClientLogoPh');
      if (cImg && cPh) {
        if (clientLogo) { cImg.src = clientLogo; cImg.classList.remove('hidden'); cPh.classList.add('hidden'); }
        else { cImg.classList.add('hidden'); cPh.classList.remove('hidden'); }
      }

      const tvBox = document.getElementById('tl3TvgsLogoBox');
      const tvImg = document.getElementById('tl3TvgsLogoImg');
      if (tvBox && tvImg) {
        if (tvgsLogo) { tvImg.src = tvgsLogo; tvBox.classList.remove('hidden'); }
        else { tvBox.classList.add('hidden'); }
      }

      const ntImg = document.getElementById('tl3ContractorLogoImg');
      const ntPh = document.getElementById('tl3ContractorLogoPh');
      if (ntImg && ntPh) {
        if (contractorLogo) { ntImg.src = contractorLogo; ntImg.classList.remove('hidden'); ntPh.classList.add('hidden'); }
        else { ntImg.classList.add('hidden'); ntPh.classList.remove('hidden'); }
      }
    }

    function hexToSoftBg(hex, alpha = 0.09) {
      const m = String(hex || '#2563eb').replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
      if (!m) return '#eff6ff';
      const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    function fmtShortDMY(isoStr) {
      if (!isoStr || typeof isoStr !== 'string') return '';
      const p = isoStr.split('-');
      if (p.length !== 3) return isoStr;
      return `${p[2]}/${p[1]}/${p[0].slice(2)}`;
    }

    function parseFlexibleStageDates(st) {
      if (!st) return null;
      const txt = `${st.period || ''} ${st.year || ''}`;
      // Match DD-MM-YY or DD/MM/YY or DD-MM-YYYY
      const matches = [...txt.matchAll(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})/g)];
      const toIso = (d, m, y) => {
        const yr = y.length === 2 ? ('20' + y) : y;
        return `${yr}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      };
      if (matches.length >= 2) {
        return {
          startDate: toIso(matches[0][1], matches[0][2], matches[0][3]),
          endDate: toIso(matches[1][1], matches[1][2], matches[1][3])
        };
      }
      if (matches.length === 1) {
        const d = toIso(matches[0][1], matches[0][2], matches[0][3]);
        return { startDate: d, endDate: d };
      }
      return null;
    }

    function getSyncedTimelineModel(lang) {
      const palette = ['#2563EB', '#0284C7', '#D97706', '#DC2626', '#0D9488', '#15803D', '#7C3AED'];
      const periods = (typeof generatePeriods === 'function') ? generatePeriods() : [];
      const hasMobMilestones = (typeof state !== 'undefined' && state && Array.isArray(state.milestones) && state.milestones.length > 0 && periods.length > 0);
      const tl3Data = ensureScheduleTl3Data();
      const tl3Stages = Array.isArray(tl3Data.stages) ? tl3Data.stages : [];

      let items = [];
      let syncedFromMob = false;
      let holidayBand = null;

      if (hasMobMilestones) {
        syncedFromMob = true;
        // Detect holiday band from Module 3 project holidayPeriodIndex
        const holPeriod = periods.find(p => p.isHoliday);
        if (holPeriod) {
          holidayBand = {
            startMs: holPeriod.start.getTime(),
            endMs: holPeriod.end.getTime(),
            label: (state.project && state.project.holidayLabel) ? state.project.holidayLabel : 'NGHỈ TẾT / TET HOLIDAY'
          };
        }

        items = state.milestones.map((ms, i) => {
          const r = (typeof resolveMilestoneRange === 'function')
            ? resolveMilestoneRange(ms, periods)
            : { startDate: ms.startDate, endDate: ms.endDate || ms.startDate };
          const sDate = r.startDate;
          const eDate = r.endDate || r.startDate;
          const sMs = (typeof parseISODate === 'function' ? parseISODate(sDate) : new Date(sDate)).getTime();
          const eMs = (typeof parseISODate === 'function' ? parseISODate(eDate) : new Date(eDate)).getTime();
          const durDays = Math.max(1, Math.round((eMs - sMs) / 86400000) + 1);
          const isHolidayMs = /nghỉ\s*tết|tết\s*nguyên\s*đán|tet\s*holiday/i.test(ms.label || '');
          if (isHolidayMs && !holidayBand) {
            holidayBand = { startMs: sMs, endMs: eMs, label: ms.label };
          }
          // Compute week range label from periods
          let wFirst = -1, wLast = -1;
          periods.forEach((p, idx) => {
            if (p.end.getTime() >= sMs && p.start.getTime() <= eMs) {
              if (wFirst === -1) wFirst = idx;
              wLast = idx;
            }
          });
          const weekSpan = wFirst === -1 ? '' : (wFirst === wLast ? periods[wFirst].weekLabel : `${periods[wFirst].weekLabel} → ${periods[wLast].weekLabel}`);

          // Bilingual label using existing Module 3 translator (msLabel) if available
          const rawVi = ms.label || `Giai đoạn ${i + 1}`;
          let dispTitle = rawVi;
          if (typeof msLabel === 'function') {
            const prevLang = typeof currentLang !== 'undefined' ? currentLang : 'bi';
            try {
              if (typeof currentLang !== 'undefined') currentLang = (lang === 'zh' ? 'bi' : lang);
              dispTitle = msLabel(ms);
            } finally {
              if (typeof currentLang !== 'undefined') currentLang = prevLang;
            }
          }

          return {
            id: ms.id || ('ms_' + i),
            origIndex: i,
            fromMob: true,
            isHoliday: isHolidayMs,
            title: dispTitle,
            desc: weekSpan ? `${weekSpan}` : '',
            startDate: sDate,
            endDate: eDate,
            startMs: sMs,
            endMs: eMs,
            durDays,
            color: ms.color || palette[i % palette.length]
          };
        }).sort((a, b) => a.startMs - b.startMs);

        // Project axis span covers full Module 3 periods + all milestones
        let minMs = periods[0].start.getTime();
        let maxMs = periods[periods.length - 1].end.getTime();
        items.forEach(it => {
          if (it.startMs < minMs) minMs = it.startMs;
          if (it.endMs > maxMs) maxMs = it.endMs;
        });

        return { items, minMs, maxMs, periods, syncedFromMob, holidayBand };
      }

      // Fallback to manual scheduleTimeline3 stages when Module 3 has no milestones
      const parsedDates = tl3Stages.map(parseFlexibleStageDates);
      const hasAnyDates = parsedDates.some(Boolean);
      const baseStart = new Date(2026, 9, 1).getTime();
      items = tl3Stages.map((st, i) => {
        const pd = parsedDates[i];
        const sMs = pd ? new Date(pd.startDate).getTime() : (baseStart + i * 30 * 86400000);
        const eMs = pd ? new Date(pd.endDate).getTime() : (sMs + 29 * 86400000);
        const sIso = pd ? pd.startDate : new Date(sMs).toISOString().slice(0, 10);
        const eIso = pd ? pd.endDate : new Date(eMs).toISOString().slice(0, 10);
        const titleVi = st.title || `Giai đoạn ${i + 1}`;
        const titleEn = st.titleEn || '';
        const titleZh = st.titleZh || '';
        const dispTitle = lang === 'en' ? (titleEn || titleVi)
          : (lang === 'zh' ? (titleZh || titleVi)
          : (lang === 'bi' && titleEn ? `${titleVi} / ${titleEn}` : titleVi));
        const descVi = st.desc || '';
        const descEn = st.descEn || '';
        const dispDesc = lang === 'en' ? (descEn || descVi)
          : (lang === 'bi' && descEn ? `${descVi} · ${descEn}` : descVi);
        return {
          id: 'st_' + i,
          origIndex: i,
          fromMob: false,
          isHoliday: /nghỉ\s*tết|tet\s*holiday/i.test(titleVi),
          title: dispTitle,
          desc: dispDesc,
          startDate: sIso,
          endDate: eIso,
          startMs: sMs,
          endMs: eMs,
          durDays: Math.max(1, Math.round((eMs - sMs) / 86400000) + 1),
          color: st.color || palette[i % palette.length]
        };
      }).sort((a, b) => a.startMs - b.startMs);

      let minMs = items.length ? Math.min(...items.map(x => x.startMs)) : baseStart;
      let maxMs = items.length ? Math.max(...items.map(x => x.endMs)) : (baseStart + 180 * 86400000);
      if (maxMs <= minMs) maxMs = minMs + 30 * 86400000;
      return { items, minMs, maxMs, periods, syncedFromMob: false, holidayBand };
    }

    function renderScheduleTl3() {
      const data = ensureScheduleTl3Data();
      const meta = data.meta || SCHEDULE_TL3_PRESETS.mau3.meta;
      const lang = getActiveTl3Lang();
      const model = getSyncedTimelineModel(lang);
      const items = model.items || [];

      // Sync toolbar language buttons
      document.querySelectorAll('.tl3-lang-btn').forEach(btn => {
        const on = btn.dataset.tl3Lang === lang;
        btn.className = on
          ? 'tl3-lang-btn px-2 py-1 rounded-md font-semibold bg-blue-600 text-white transition'
          : 'tl3-lang-btn px-2 py-1 rounded-md font-semibold text-slate-600 hover:bg-slate-50 transition';
      });

      syncScheduleTl3Logos();

      const badge = document.getElementById('schedule-timeline-badge-count');
      if (badge) badge.textContent = String(items.length);

      // Localized Heading
      const heading = document.getElementById('schedTl3Heading');
      if (heading) {
        const accentColor = meta.accentColor || '#1d4ed8';
        const accVi = meta.accentText || 'TIẾN ĐỘ';
        const mainVi = meta.mainText || 'THI CÔNG';
        const accEn = meta.accentTextEn || 'CONSTRUCTION';
        const mainEn = meta.mainTextEn || 'SCHEDULE';
        const accZh = meta.accentTextZh || '施工';
        const mainZh = meta.mainTextZh || '总进度';

        if (lang === 'en') {
          heading.innerHTML = `<span style="color:${escapeHtml(accentColor)}">${escapeHtml(accEn)}</span> ${escapeHtml(mainEn)}`;
        } else if (lang === 'zh') {
          heading.innerHTML = `<span style="color:${escapeHtml(accentColor)}">${escapeHtml(accZh)}</span>${escapeHtml(mainZh)}`;
        } else if (lang === 'bi') {
          heading.innerHTML = `<span style="color:${escapeHtml(accentColor)}">${escapeHtml(accVi)}</span> ${escapeHtml(mainVi)} <span style="opacity:0.45;font-weight:400">/</span> ${escapeHtml(accEn)} ${escapeHtml(mainEn)}`;
        } else {
          heading.innerHTML = `<span style="color:${escapeHtml(accentColor)}">${escapeHtml(accVi)}</span> ${escapeHtml(mainVi)}`;
        }
      }

      // Localized Project Name Subtitle
      const sub = document.getElementById('schedTl3Subtitle');
      if (sub) {
        const defaultProjName = (typeof state !== 'undefined' && state && state.project && state.project.name)
          ? state.project.name
          : 'DỰ ÁN NHÀ MÁY CHẾ BIẾN THỰC PHẨM TẠI TỈNH HƯNG YÊN';
        const subVi = (meta.subtitle && meta.subtitle.trim()) ? meta.subtitle.trim() : defaultProjName;
        const subEn = (meta.subtitleEn && meta.subtitleEn.trim()) ? meta.subtitleEn.trim() : subVi;
        const subZh = (meta.subtitleZh && meta.subtitleZh.trim()) ? meta.subtitleZh.trim() : subVi;

        if (lang === 'en') sub.textContent = subEn;
        else if (lang === 'zh') sub.textContent = subZh;
        else if (lang === 'bi') sub.textContent = (subEn && subEn !== subVi) ? `${subVi} — ${subEn}` : subVi;
        else sub.textContent = subVi;
      }

      const stageCnt = document.getElementById('schedTl3StageCount');
      if (stageCnt) stageCnt.textContent = String(items.length);

      const grid = document.getElementById('schedTl3Grid');
      if (grid) {
        grid.classList.add('ax-gt-mode');
        grid.classList.toggle('is-bilingual', lang === 'bi');

        const totalSpanMs = Math.max(86400000, model.maxMs - model.minMs);
        const totalProjDays = Math.max(1, Math.round(totalSpanMs / 86400000) + 1);
        const toPct = (ms) => Math.max(0, Math.min(100, ((ms - model.minMs) / totalSpanMs) * 100));

        // Build monthly column bands for background + bottom axis
        const startD = new Date(model.minMs);
        const endD = new Date(model.maxMs);
        const monthBounds = [model.minMs];
        let cur = new Date(startD.getFullYear(), startD.getMonth() + 1, 1);
        while (cur.getTime() < model.maxMs) {
          monthBounds.push(cur.getTime());
          cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
        }
        monthBounds.push(model.maxMs);

        const bgBandsHtml = [];
        const axisTicksHtml = [];
        const axisLabelsHtml = [];
        for (let i = 0; i < monthBounds.length - 1; i++) {
          const b0 = monthBounds[i];
          const b1 = monthBounds[i + 1];
          const p0 = toPct(b0);
          const p1 = toPct(b1);
          const wPct = p1 - p0;
          bgBandsHtml.push(`<div class="ax-gt-month-band ${i % 2 === 1 ? 'is-alt' : ''}" style="left:${p0.toFixed(3)}%;width:${wPct.toFixed(3)}%;"></div>`);
          if (i > 0) {
            axisTicksHtml.push(`<div class="ax-gt-tick" style="left:${p0.toFixed(3)}%;"></div>`);
          }
          // Only show centered month label when column is wide enough (> 6.5%) and doesn't collide with start/end anchor badges
          const midPct = (p0 + p1) / 2;
          if (wPct >= 6.5 && midPct >= 8.5 && midPct <= 91.5) {
            const md = new Date((b0 + b1) / 2);
            const mm = String(md.getMonth() + 1).padStart(2, '0');
            const yyyy = md.getFullYear();
            // Find week range falling in this month
            let wMin = '', wMax = '';
            if (model.periods && model.periods.length) {
              const inMonth = model.periods.filter(p => p.end.getTime() >= b0 && p.start.getTime() <= b1);
              if (inMonth.length) {
                wMin = inMonth[0].weekLabel;
                wMax = inMonth[inMonth.length - 1].weekLabel;
              }
            }
            const wkTxt = wMin ? (wMin === wMax ? wMin : `${wMin.split('-')[0]}–${wMax.split('-').pop()}`) : '';
            axisLabelsHtml.push(`
              <div class="ax-gt-month-lbl" style="left:${midPct.toFixed(3)}%;">
                T${mm}/${yyyy}
                ${wkTxt ? `<small>${escapeHtml(wkTxt)}</small>` : ''}
              </div>
            `);
          }
        }

        // Holiday shaded band (if project crosses Tet / holiday period)
        let holidayHtml = '';
        if (model.holidayBand && model.holidayBand.endMs >= model.minMs && model.holidayBand.startMs <= model.maxMs) {
          const hp0 = toPct(model.holidayBand.startMs);
          const hp1 = toPct(model.holidayBand.endMs);
          const hw = Math.max(2.2, hp1 - hp0);
          holidayHtml = `
            <div class="ax-gt-holiday-band" style="left:${hp0.toFixed(3)}%;width:${hw.toFixed(3)}%;">
              <span class="ax-gt-holiday-label">${escapeHtml(model.holidayBand.label || 'NGHỈ TẾT')}</span>
            </div>
          `;
        }

        const dayUnit = lang === 'en' ? 'days' : (lang === 'zh' ? '天' : 'ngày');
        const startIso = new Date(model.minMs).toISOString().slice(0, 10);
        const endIso = new Date(model.maxMs).toISOString().slice(0, 10);

        // Adaptive print sizing vars so ALL milestones + summary cards fit cleanly on 1 A3 Landscape page
        const tlBody = document.getElementById('scheduleTimelineBody');
        if (tlBody) {
          const n = items.length;
          let pRowH = 31, pRowGap = 3, pBarTop = 20, pBarH = 8, pPillFs = 9.2, pCols = 5, pMetaDisp = 'none';
          if (n <= 6) {
            pRowH = 54; pRowGap = 5; pBarTop = 24; pBarH = 11; pPillFs = 10.5; pCols = 3; pMetaDisp = 'block';
          } else if (n <= 10) {
            pRowH = 38; pRowGap = 4; pBarTop = 22; pBarH = 9; pPillFs = 9.8; pCols = 5; pMetaDisp = 'none';
          } else if (n <= 15) {
            pRowH = 31; pRowGap = 3; pBarTop = 20; pBarH = 8; pPillFs = 9.2; pCols = 5; pMetaDisp = 'none';
          } else if (n <= 20) {
            pRowH = 25; pRowGap = 2; pBarTop = 16; pBarH = 7; pPillFs = 8.4; pCols = 5; pMetaDisp = 'none';
          } else {
            pRowH = 21; pRowGap = 2; pBarTop = 14; pBarH = 6; pPillFs = 7.8; pCols = 6; pMetaDisp = 'none';
          }
          tlBody.style.setProperty('--gt-p-top-pad', '6px');
          tlBody.style.setProperty('--gt-p-row-h', pRowH + 'px');
          tlBody.style.setProperty('--gt-p-row-gap', pRowGap + 'px');
          tlBody.style.setProperty('--gt-p-row-step', (pRowH + pRowGap) + 'px');
          tlBody.style.setProperty('--gt-p-bar-top', pBarTop + 'px');
          tlBody.style.setProperty('--gt-p-bar-h', pBarH + 'px');
          tlBody.style.setProperty('--gt-p-bar-mid', (pBarTop + pBarH / 2) + 'px');
          tlBody.style.setProperty('--gt-p-pill-fs', pPillFs + 'px');
          tlBody.style.setProperty('--gt-p-meta-disp', pMetaDisp);
          tlBody.style.setProperty('--tl3-p-cols', String(pCols));
        }

        // Compute rows + full-height vertical dashed drop lines
        const rowStep = 74; // 68px row height + 6px gap
        const topPad = 14;
        const dropLinesHtml = [];
        const rowsHtml = items.map((it, idx) => {
          const pStart = toPct(it.startMs);
          const pEnd = toPct(it.endMs);
          const barW = Math.max(2.2, pEnd - pStart);
          const nearRight = pStart > 54;
          const anchorPct = nearRight ? Math.min(100, Math.max(pStart + barW, 42)) : pStart;
          const softBg = hexToSoftBg(it.color, 0.09);
          const dateRangeTxt = it.startDate === it.endDate
            ? fmtShortDMY(it.startDate)
            : `${fmtShortDMY(it.startDate)} → ${fmtShortDMY(it.endDate)}`;
          const topDropPx = topPad + idx * rowStep + 35;

          dropLinesHtml.push(`<div class="ax-gt-drop-start" style="left:${pStart.toFixed(3)}%;top:${topDropPx}px;--row-idx:${idx};--c:${escapeHtml(it.color)};"></div>`);
          dropLinesHtml.push(`<div class="ax-gt-drop-end" style="left:${Math.min(100, pStart + barW).toFixed(3)}%;top:${topDropPx}px;--row-idx:${idx};--c:${escapeHtml(it.color)};"></div>`);

          const clickHandler = it.fromMob
            ? `openMilestoneEditorFromTimeline()`
            : `jumpEditScheduleTl3(${it.origIndex})`;

          return `
            <div class="ax-gt-row" style="--c:${escapeHtml(it.color)};--bg:${softBg};" onclick="${clickHandler}" title="${escapeHtml(it.title)} (${dateRangeTxt})">
              <div class="ax-gt-pill ${nearRight ? 'align-right' : ''}" style="left:${anchorPct.toFixed(3)}%;">
                <span>${idx + 1}. ${escapeHtml(it.title)}<span class="ax-gt-pill-date">(${escapeHtml(dateRangeTxt)} · ${it.durDays} ${dayUnit})</span></span>
              </div>
              <div class="ax-gt-bar" style="left:${pStart.toFixed(3)}%;width:${barW.toFixed(3)}%;"></div>
              <div class="ax-gt-diamond" style="left:${pStart.toFixed(3)}%;"></div>
              <div class="ax-gt-end-dot" style="left:${Math.min(100, pStart + barW).toFixed(3)}%;"></div>
              <div class="ax-gt-meta ${nearRight ? 'align-right' : ''}" style="left:${anchorPct.toFixed(3)}%;">
                <strong>${escapeHtml(dateRangeTxt)}</strong> (${it.durDays} ${dayUnit})${it.desc ? ` &nbsp;•&nbsp; ${escapeHtml(it.desc)}` : ''}
              </div>
            </div>
          `;
        }).join('');

        const startLbl = lang === 'en' ? 'Start' : (lang === 'zh' ? '开工' : 'Khởi công');
        const endLbl = lang === 'en' ? 'Handover' : (lang === 'zh' ? '移交' : 'Bàn giao');
        const syncLbl = model.syncedFromMob
          ? (lang === 'en' ? 'Auto-synced from Mob & Equipment' : 'Đồng bộ tự động từ Mục 3: Huy động NL & TB')
          : (lang === 'en' ? 'Manual Timeline Setup' : 'Khai báo Timeline thủ công');

        grid.innerHTML = `
          <div class="ax-gt-wrap">
            <div class="ax-gt-meta-strip">
              <span>${fmtShortDMY(startIso)} – ${fmtShortDMY(endIso)} (${totalProjDays} ${dayUnit} · ${items.length} ${lang === 'en' ? 'milestones' : 'mốc tiến độ'})</span>
              <span class="ax-gt-sync-badge">● ${escapeHtml(syncLbl)}</span>
            </div>
            <div class="ax-gt-canvas">
              <div class="ax-gt-bg-layer">${bgBandsHtml.join('')}</div>
              ${holidayHtml}
              <div class="ax-gt-drops-layer">${dropLinesHtml.join('')}</div>
              <div class="ax-gt-rows">${rowsHtml}</div>
            </div>
            <div class="ax-gt-axis">
              ${axisTicksHtml.join('')}
              ${axisLabelsHtml.join('')}
              <div class="ax-gt-anchor is-start">${fmtShortDMY(startIso)}<br/>${startLbl}</div>
              <div class="ax-gt-anchor is-end">${fmtShortDMY(endIso)}<br/>${endLbl}</div>
            </div>
            <div class="ax-gt-legend">
              <span>◆ ${lang === 'en' ? 'Phase Start' : 'Mốc khởi công giai đoạn'} &nbsp;•&nbsp; ● ${lang === 'en' ? 'Phase End' : 'Mốc hoàn thành giai đoạn'} &nbsp;•&nbsp; ${lang === 'en' ? 'Dashed lines drop to exact project timeline' : 'Đường nét đứt gióng thẳng xuống trục thời gian thực tế'}</span>
              <span class="italic">${lang === 'en' ? 'A3 Landscape Print Ready' : 'Chuẩn in PDF A3 ngang'}</span>
            </div>
          </div>
        `;
      }

      // Sidebar mini list (synced with same milestones!)
      const sbList = document.getElementById('schedTl3SidebarList');
      if (sbList) {
        const dayUnit = lang === 'en' ? 'days' : (lang === 'zh' ? '天' : 'ngày');
        sbList.innerHTML = items.map((it, i) => {
          const clickHandler = it.fromMob
            ? `openMilestoneEditorFromTimeline()`
            : `jumpEditScheduleTl3(${it.origIndex})`;
          return `
            <button type="button" onclick="${clickHandler}" class="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-left transition">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${escapeHtml(it.color)}"></span>
              <div class="min-w-0 flex-1">
                <div class="text-[11px] font-bold text-slate-800 truncate">${i + 1}. ${escapeHtml(it.title)}</div>
                <div class="text-[10px] text-slate-400 tabular-nums">${fmtShortDMY(it.startDate)} → ${fmtShortDMY(it.endDate)} • ${it.durDays} ${dayUnit}</div>
              </div>
            </button>
          `;
        }).join('');
      }

      // Detail summary cards below infographic (synced with same milestones!)
      const cardsGrid = document.getElementById('schedTl3CardsGrid');
      if (cardsGrid) {
        const dayUnit = lang === 'en' ? 'days' : (lang === 'zh' ? '天' : 'ngày');
        cardsGrid.innerHTML = items.map((it, i) => {
          const clickHandler = it.fromMob
            ? `openMilestoneEditorFromTimeline()`
            : `jumpEditScheduleTl3(${it.origIndex})`;
          return `
            <div class="sched-tl3-detail-card p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:shadow-sm transition flex flex-col gap-1.5" style="border-top: 3px solid ${escapeHtml(it.color)}">
              <div class="flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1.5 text-[11px] font-extrabold tabular-nums" style="color:${escapeHtml(it.color)}">
                  <span class="w-2 h-2 rounded-full" style="background:${escapeHtml(it.color)}"></span>
                  ${lang === 'en' ? 'Milestone' : (lang === 'zh' ? '里程碑' : 'Mốc')} ${i + 1}: ${fmtShortDMY(it.startDate)} → ${fmtShortDMY(it.endDate)} (${it.durDays} ${dayUnit})
                </span>
                <button type="button" onclick="${clickHandler}" class="admin-only tl3-no-print text-[10px] font-semibold text-slate-500 hover:text-blue-600">${lang === 'en' ? 'Edit' : (lang === 'zh' ? '编辑' : 'Sửa')}</button>
              </div>
              <div class="text-xs font-bold text-slate-900 uppercase">${escapeHtml(it.title)}</div>
              ${it.desc ? `<p class="text-[11px] text-slate-600 leading-relaxed m-0">${escapeHtml(it.desc)}</p>` : ''}
            </div>
          `;
        }).join('');
      }

      if (window.lucide) window.lucide.createIcons();
    }

    function openMilestoneEditorFromTimeline() {
      if (typeof isAdmin === 'undefined' || !isAdmin) return;
      if (typeof openMilestoneModal === 'function') {
        openMilestoneModal();
      } else if (typeof switchActiveModule === 'function') {
        switchActiveModule('mob');
      }
    }

    function jumpEditScheduleTl3(idx) {
      if (typeof isAdmin === 'undefined' || !isAdmin) return;
      switchScheduleSubTab('config');
      setTimeout(() => editScheduleTl3Stage(idx), 40);
    }

    function replayScheduleTl3Animation() {
      if (window.AxGsapMotion && typeof window.AxGsapMotion.animateScheduleSubView === 'function') {
        window.AxGsapMotion.animateScheduleSubView('timeline');
      }
    }

    function renderScheduleTl3Config() {
      const data = ensureScheduleTl3Data();
      const meta = data.meta || SCHEDULE_TL3_PRESETS.mau3.meta;
      const stages = data.stages || [];

      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
      setVal('tl3MetaAccentText', meta.accentText);
      setVal('tl3MetaMainText', meta.mainText);
      setVal('tl3MetaAccentColor', meta.accentColor || '#1d4ed8');
      setVal('tl3MetaAccentHex', meta.accentColor || '#1d4ed8');
      setVal('tl3MetaSubtitle', meta.subtitle);
      setVal('tl3MetaSubtitleEn', meta.subtitleEn);
      setVal('tl3MetaSubtitleZh', meta.subtitleZh);

      const accentColorPicker = document.getElementById('tl3MetaAccentColor');
      if (accentColorPicker && !accentColorPicker._boundHexSync) {
        accentColorPicker._boundHexSync = true;
        accentColorPicker.addEventListener('input', e => {
          const hexEl = document.getElementById('tl3MetaAccentHex');
          if (hexEl) hexEl.value = e.target.value;
        });
      }

      const cnt = document.getElementById('tl3ConfigCount');
      if (cnt) cnt.textContent = String(stages.length);
      const badge = document.getElementById('schedule-timeline-badge-count');
      if (badge) badge.textContent = String(stages.length);

      const tbody = document.getElementById('schedTl3ConfigTableBody');
      if (tbody) {
        tbody.innerHTML = stages.map((st, idx) => `
          <tr class="hover:bg-slate-50">
            <td class="px-2.5 py-2 text-center font-bold text-slate-600 tabular-nums">${idx + 1}</td>
            <td class="px-2.5 py-2 text-center">
              <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-white border shadow-sm" style="border-color:${escapeHtml(st.color || '#1d4ed8')};color:${escapeHtml(st.color || '#1d4ed8')}">
                <span>${escapeHtml(st.period || '')}</span>
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(st.year || '')}</div>
            </td>
            <td class="px-2.5 py-2">
              <div class="font-bold text-slate-900">${escapeHtml(st.title || '')}</div>
              ${st.titleEn ? `<div class="text-[10px] text-slate-400">${escapeHtml(st.titleEn)}</div>` : ''}
            </td>
            <td class="px-2.5 py-2 text-slate-600 leading-snug">${escapeHtml(st.desc || '')}</td>
            <td class="px-2.5 py-2 text-center">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold ${idx % 2 === 0 ? 'bg-sky-50 text-sky-700' : 'bg-indigo-50 text-indigo-700'}">
                ${idx % 2 === 0 ? 'Vòng trên' : 'Vòng dưới'}
              </span>
            </td>
            <td class="px-2.5 py-2 text-center">
              <div class="inline-flex items-center gap-1">
                <button type="button" onclick="moveScheduleTl3Stage(${idx}, -1)" title="Sang trái" class="p-1 rounded hover:bg-slate-200 text-slate-600"><i data-lucide="arrow-up" class="w-3.5 h-3.5"></i></button>
                <button type="button" onclick="moveScheduleTl3Stage(${idx}, 1)" title="Sang phải" class="p-1 rounded hover:bg-slate-200 text-slate-600"><i data-lucide="arrow-down" class="w-3.5 h-3.5"></i></button>
                <button type="button" onclick="editScheduleTl3Stage(${idx})" title="Sửa" class="p-1 rounded hover:bg-blue-100 text-blue-600"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                <button type="button" onclick="deleteScheduleTl3Stage(${idx})" title="Xóa" class="p-1 rounded hover:bg-rose-100 text-rose-600"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
              </div>
            </td>
          </tr>
        `).join('');
      }
      if (window.lucide) window.lucide.createIcons();
    }

    function pickTl3Color(hex) {
      const el = document.getElementById('tl3InputColor');
      if (el) el.value = hex;
    }

    function saveScheduleTl3Meta() {
      if (typeof isAdmin === 'undefined' || !isAdmin) { if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền chỉnh sửa Timeline', true); return; }
      const data = ensureScheduleTl3Data();
      const prev = data.meta || SCHEDULE_TL3_PRESETS.mau3.meta;
      data.meta = {
        ...prev,
        accentText: (document.getElementById('tl3MetaAccentText')?.value || '').trim() || 'TIẾN ĐỘ',
        mainText: (document.getElementById('tl3MetaMainText')?.value || '').trim() || 'THI CÔNG',
        accentColor: document.getElementById('tl3MetaAccentColor')?.value || '#1d4ed8',
        subtitle: (document.getElementById('tl3MetaSubtitle')?.value || '').trim(),
        subtitleEn: (document.getElementById('tl3MetaSubtitleEn')?.value || '').trim(),
        subtitleZh: (document.getElementById('tl3MetaSubtitleZh')?.value || '').trim()
      };
      persistScheduleTl3Local();
      if (typeof showToast === 'function') showToast('Đã lưu thông tin tiêu đề Timeline');
    }

    function submitScheduleTl3Form() {
      if (typeof isAdmin === 'undefined' || !isAdmin) { if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền chỉnh sửa Timeline', true); return; }
      const data = ensureScheduleTl3Data();
      const idx = parseInt(document.getElementById('tl3EditIndex')?.value || '-1', 10);
      const period = (document.getElementById('tl3InputPeriod')?.value || '').trim();
      const year = (document.getElementById('tl3InputYear')?.value || '').trim();
      const title = (document.getElementById('tl3InputTitle')?.value || '').trim();
      const desc = (document.getElementById('tl3InputDesc')?.value || '').trim();
      const color = document.getElementById('tl3InputColor')?.value || '#1d4ed8';
      const periodEn = (document.getElementById('tl3InputPeriodEn')?.value || '').trim();
      const titleEn = (document.getElementById('tl3InputTitleEn')?.value || '').trim();
      const descEn = (document.getElementById('tl3InputDescEn')?.value || '').trim();
      const periodZh = (document.getElementById('tl3InputPeriodZh')?.value || '').trim();
      const titleZh = (document.getElementById('tl3InputTitleZh')?.value || '').trim();
      const descZh = (document.getElementById('tl3InputDescZh')?.value || '').trim();

      if (!period || !title) {
        if (typeof showToast === 'function') showToast('Vui lòng nhập Mốc thời gian và Tiêu đề giai đoạn', true);
        return;
      }

      const item = { period, periodEn, periodZh, year, title, titleEn, titleZh, desc, descEn, descZh, color };
      if (idx >= 0 && idx < data.stages.length) {
        data.stages[idx] = item;
        if (typeof showToast === 'function') showToast('Đã cập nhật giai đoạn Timeline');
      } else {
        data.stages.push(item);
        if (typeof showToast === 'function') showToast('Đã thêm giai đoạn mới vào Timeline');
      }

      persistScheduleTl3Local();
      resetScheduleTl3Form();
      renderScheduleTl3Config();
    }

    function editScheduleTl3Stage(idx) {
      const data = ensureScheduleTl3Data();
      const st = data.stages[idx];
      if (!st) return;
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
      setVal('tl3EditIndex', String(idx));
      setVal('tl3InputPeriod', st.period);
      setVal('tl3InputYear', st.year);
      setVal('tl3InputTitle', st.title);
      setVal('tl3InputDesc', st.desc);
      setVal('tl3InputColor', st.color || '#1d4ed8');
      setVal('tl3InputPeriodEn', st.periodEn);
      setVal('tl3InputTitleEn', st.titleEn);
      setVal('tl3InputDescEn', st.descEn);
      setVal('tl3InputPeriodZh', st.periodZh);
      setVal('tl3InputTitleZh', st.titleZh);
      setVal('tl3InputDescZh', st.descZh);
      const lbl = document.getElementById('btnTl3SubmitLabel');
      if (lbl) lbl.textContent = 'Lưu cập nhật';
      document.getElementById('btnTl3CancelEdit')?.classList.remove('hidden');
      document.getElementById('scheduleConfigBody')?.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function resetScheduleTl3Form() {
      ['tl3InputPeriod','tl3InputYear','tl3InputTitle','tl3InputDesc','tl3InputPeriodEn','tl3InputTitleEn','tl3InputDescEn','tl3InputPeriodZh','tl3InputTitleZh','tl3InputDescZh'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      const idxEl = document.getElementById('tl3EditIndex'); if (idxEl) idxEl.value = '-1';
      const colEl = document.getElementById('tl3InputColor'); if (colEl) colEl.value = '#fbc531';
      const lbl = document.getElementById('btnTl3SubmitLabel');
      if (lbl) lbl.textContent = 'Thêm giai đoạn';
      document.getElementById('btnTl3CancelEdit')?.classList.add('hidden');
    }

    function deleteScheduleTl3Stage(idx) {
      if (typeof isAdmin === 'undefined' || !isAdmin) { if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền chỉnh sửa Timeline', true); return; }
      const data = ensureScheduleTl3Data();
      if (idx < 0 || idx >= data.stages.length) return;
      data.stages.splice(idx, 1);
      persistScheduleTl3Local();
      renderScheduleTl3Config();
      if (typeof showToast === 'function') showToast('Đã xóa giai đoạn khỏi Timeline');
    }

    function moveScheduleTl3Stage(idx, dir) {
      if (typeof isAdmin === 'undefined' || !isAdmin) { if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền chỉnh sửa Timeline', true); return; }
      const data = ensureScheduleTl3Data();
      const target = idx + dir;
      if (target < 0 || target >= data.stages.length) return;
      const tmp = data.stages[idx];
      data.stages[idx] = data.stages[target];
      data.stages[target] = tmp;
      persistScheduleTl3Local();
      renderScheduleTl3Config();
    }

    function loadScheduleTl3Preset(presetKey) {
      if (typeof isAdmin === 'undefined' || !isAdmin) { if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền chỉnh sửa Timeline', true); return; }
      const preset = SCHEDULE_TL3_PRESETS[presetKey] || SCHEDULE_TL3_PRESETS.mau3;
      if (typeof state !== 'undefined' && state) {
        state.scheduleTimeline3 = JSON.parse(JSON.stringify(preset));
        persistScheduleTl3Local();
      }
      renderScheduleTl3Config();
      renderScheduleTl3();
      if (typeof showToast === 'function') {
        showToast(presetKey === 'thaibinh' ? 'Đã nạp dữ liệu mẫu TH Thái Bình (2026–2028)' : 'Đã nạp dữ liệu Mẫu chuẩn (6 giai đoạn)');
      }
    }

    function exportScheduleTl3Csv() {
      const data = ensureScheduleTl3Data();
      const headers = ['STT', 'Moc (VI)', 'Moc (EN)', 'Nam', 'Tieu de (VI)', 'Tieu de (EN)', 'Mo ta (VI)', 'Mo ta (EN)', 'Mau sac'];
      const rows = (data.stages || []).map((st, i) => [
        i + 1, st.period, st.periodEn || '', st.year, st.title, st.titleEn || '', st.desc, st.descEn || '', st.color
      ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Tong_Hop_Timeline_Tien_Do.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }



    // =========================================================================
    // PHÂN HỆ 5 (QA-QC) & PHÂN HỆ 6 (THUYẾT MINH HỒ SƠ) — ENGINE QUẢN LÝ TÀI LIỆU
    // =========================================================================
    const docModRuntime = {
      qaqc:      { stateKey: 'qaqcFiles',      label: 'QA-QC',            activeId: null, cat: 'all', zoom: 1, pdf: null, page: 1, wb: null },
      narrative: { stateKey: 'narrativeFiles', label: 'Thuyết minh hồ sơ', activeId: null, cat: 'all', zoom: 1, pdf: null, page: 1, wb: null },
      me:        { stateKey: 'meFiles',        label: 'Hồ sơ ME',          activeId: null, cat: 'all', zoom: 1, pdf: null, page: 1, wb: null }
    };

    function ensureDocModuleArray(mod) {
      const rt = docModRuntime[mod];
      if (!rt || typeof state === 'undefined' || !state) return [];
      if (!Array.isArray(state[rt.stateKey])) state[rt.stateKey] = [];
      return state[rt.stateKey];
    }

    function toggleDocModuleSidebar(mod, forceClose = false) {
      const sb = document.getElementById(mod + '-left-sidebar');
      const bd = document.getElementById(mod + '-sidebar-backdrop');
      if (!sb || !bd) return;
      const open = forceClose ? false : sb.classList.contains('-translate-x-full');
      sb.classList.toggle('-translate-x-full', !open);
      bd.classList.toggle('hidden', !open);
    }

    function setDocModuleCategory(mod, cat) {
      const rt = docModRuntime[mod];
      if (!rt) return;
      rt.cat = cat || 'all';
      document.querySelectorAll('.' + mod + '-cat-btn').forEach(btn => {
        const on = btn.dataset.docCat === rt.cat;
        btn.className = on
          ? `${mod}-cat-btn w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 transition`
          : `${mod}-cat-btn w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition`;
      });
      renderDocModule(mod);
    }

    async function processDocModuleFiles(mod, fileList) {
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền tải file lên', true); return; }
      const rt = docModRuntime[mod];
      if (!rt) return;
      const arr = ensureDocModuleArray(mod);
      const files = Array.from(fileList || []);
      if (!files.length) return;
      let added = 0;
      for (const f of files) {
        if (f.size > 12 * 1024 * 1024) {
          showToast(`File "${f.name}" vượt quá 12MB — vui lòng nén nhỏ hơn trước khi tải lên`, true);
          continue;
        }
        const dataUrl = await new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result);
          reader.onerror = rej;
          reader.readAsDataURL(f);
        });
        const item = {
          id: mod + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          name: f.name,
          mime: f.type || 'application/octet-stream',
          size: f.size,
          category: rt.cat === 'all' ? (mod === 'qaqc' ? 'itp' : 'bptc') : rt.cat,
          uploadedAt: new Date().toLocaleString('vi-VN'),
          dataUrl
        };
        arr.unshift(item);
        rt.activeId = item.id;
        added++;
      }
      if (added > 0) {
        if (typeof saveStateLocal === 'function') saveStateLocal();
        if (mod === 'qaqc' && typeof openQaqcIsoPane === 'function') openQaqcIsoPane();
        else renderDocModule(mod);
        showToast(`Đã tải lên ${added} ${mod === 'qaqc' ? 'Chứng nhận ISO' : 'tài liệu ' + rt.label}`);
      }
    }

    function handleDocModuleUpload(mod, e) {
      processDocModuleFiles(mod, e.target.files);
      e.target.value = '';
    }

    function handleDocModuleDrop(mod, e) {
      e.preventDefault();
      e.currentTarget.classList.remove('ring-2', 'ring-sky-400');
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền tải file lên', true); return; }
      if (e.dataTransfer && e.dataTransfer.files) processDocModuleFiles(mod, e.dataTransfer.files);
    }

    function selectDocModuleFile(mod, id) {
      if (typeof showUploadedDocPane === 'function') showUploadedDocPane(mod);
      const rt = docModRuntime[mod];
      if (!rt) return;
      rt.activeId = id;
      rt.zoom = 1;
      rt.page = 1;
      renderDocModule(mod);
      if (window.innerWidth < 1024) toggleDocModuleSidebar(mod, true);
    }

    function downloadDocModuleFileById(mod, id) {
      const arr = ensureDocModuleArray(mod);
      const f = arr.find(x => x.id === id);
      if (!f) return;
      if (f.url && !f.dataUrl) { window.open(f.url, '_blank', 'noopener,noreferrer'); return; }
      if (!f.dataUrl) return;
      const a = document.createElement('a');
      a.href = f.dataUrl;
      a.download = f.name || (mod + '-file');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('Đang tải về: ' + f.name);
    }

    function downloadActiveDocModuleFile(mod) {
      const rt = docModRuntime[mod];
      if (rt && rt.activeId) downloadDocModuleFileById(mod, rt.activeId);
    }

    async function deleteActiveDocModuleFile(mod) {
      if (!isAdmin) { showToast('Chỉ Admin mới có quyền xóa tài liệu', true); return; }
      const rt = docModRuntime[mod];
      const arr = ensureDocModuleArray(mod);
      const f = arr.find(x => x.id === rt.activeId);
      if (!f) return;
      if (!(await axConfirm(`Xóa tài liệu "${f.name}"?`, 'Xác nhận xóa file'))) return;
      state[rt.stateKey] = arr.filter(x => x.id !== f.id);
      rt.activeId = state[rt.stateKey][0]?.id || null;
      if (typeof saveStateLocal === 'function') saveStateLocal();
      renderDocModule(mod);
      showToast('Đã xóa file: ' + f.name);
    }

    function adjustDocModuleZoom(mod, delta) {
      const rt = docModRuntime[mod];
      if (!rt) return;
      rt.zoom = Math.min(2.5, Math.max(0.4, +(rt.zoom + delta).toFixed(2)));
      const lbl = document.getElementById(mod + 'ZoomLabel');
      if (lbl) lbl.textContent = Math.round(rt.zoom * 100) + '%';
      const img = document.getElementById(mod + 'PreviewImg');
      if (img) { img.style.transform = `scale(${rt.zoom})`; img.style.transformOrigin = 'top center'; }
      if (rt.pdf) renderDocModulePdfPage(mod, rt.page);
    }

    function resetDocModuleZoom(mod) {
      const rt = docModRuntime[mod];
      if (!rt) return;
      rt.zoom = 1;
      adjustDocModuleZoom(mod, 0);
    }

    async function renderDocModulePdfPage(mod, pageNum) {
      const rt = docModRuntime[mod];
      if (!rt || !rt.pdf) return;
      const pNum = Math.max(1, Math.min(rt.pdf.numPages, pageNum));
      rt.page = pNum;
      const info = document.getElementById(mod + 'PdfPageInfo');
      if (info) info.textContent = `${pNum} / ${rt.pdf.numPages}`;
      const canvas = document.getElementById(mod + 'PreviewPdfCanvas');
      if (!canvas) return;
      const page = await rt.pdf.getPage(pNum);
      const vp = page.getViewport({ scale: 1.45 * rt.zoom });
      canvas.width = vp.width;
      canvas.height = vp.height;
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    }

    function changeDocModulePdfPage(mod, delta) {
      const rt = docModRuntime[mod];
      if (rt && rt.pdf) renderDocModulePdfPage(mod, rt.page + delta);
    }

    function renderDocModuleXlsxSheet(mod, sheetIdx) {
      const rt = docModRuntime[mod];
      if (!rt || !rt.wb) return;
      const name = rt.wb.SheetNames[sheetIdx] || rt.wb.SheetNames[0];
      const box = document.getElementById(mod + 'XlsxTableWrap');
      if (box) box.innerHTML = XLSX.utils.sheet_to_html(rt.wb.Sheets[name], { editable: false });
      document.querySelectorAll('.' + mod + '-xlsx-tab').forEach((b, i) => {
        b.className = i === sheetIdx
          ? `${mod}-xlsx-tab px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white`
          : `${mod}-xlsx-tab px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200`;
      });
    }

    async function renderDocModulePreview(mod, file) {
      const rt = docModRuntime[mod];
      const container = document.getElementById(mod + 'PreviewContainer');
      const pdfCtrl = document.getElementById(mod + 'PdfControls');
      const zoomCtrl = document.getElementById(mod + 'ZoomControls');
      if (!rt || !container) return;

      rt.pdf = null;
      rt.wb = null;
      if (pdfCtrl) { pdfCtrl.classList.add('hidden'); pdfCtrl.classList.remove('flex'); }
      if (zoomCtrl) { zoomCtrl.classList.add('hidden'); zoomCtrl.classList.remove('flex'); }

      const kind = detectTempFileKind(file);
      const badgeEl = document.getElementById(mod + 'ActiveBadge');
      if (badgeEl) badgeEl.textContent = kind.toUpperCase();

      if (kind === 'link') {
        const rawUrl = String(file.url || '').trim();
        const embedInfo = (typeof getTempLinkEmbedInfo === 'function') ? getTempLinkEmbedInfo(rawUrl) : { type: 'iframe', src: rawUrl, badge: 'LINK' };
        const noteHtml = file.note ? `<p class="text-xs text-slate-600 mt-1">${escapeHtml(file.note)}</p>` : '';
        const bodyHtml = embedInfo.type === 'image'
          ? `<div class="p-4 flex justify-center bg-slate-50/70"><img src="${escapeHtml(embedInfo.src)}" alt="${escapeHtml(file.name)}" class="max-w-full max-h-[72vh] object-contain rounded-xl shadow-sm" /></div>`
          : `<div class="px-4 py-1.5 bg-amber-50/80 border-b border-amber-100 text-[11px] text-amber-800 flex items-center gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5 shrink-0"></i><span>Nếu trang ngoài chặn nhúng trực tiếp, hãy bấm <strong>Mở tab mới</strong> ở góc phải để xem đầy đủ.</span></div><div class="w-full h-[72vh] min-h-[440px] bg-slate-100"><iframe src="${escapeHtml(embedInfo.src)}" title="${escapeHtml(file.name)}" class="w-full h-full border-0 bg-white" referrerpolicy="no-referrer-when-downgrade" sandbox="${getTempLinkSandboxAttr(embedInfo.src)}" allowfullscreen></iframe></div>`;
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-sky-100 text-sky-700 shrink-0">${escapeHtml(embedInfo.badge)}</span>
                <a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold text-blue-600 hover:underline truncate">${escapeHtml(rawUrl)}</a>
              </div>
              ${noteHtml}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-copy-url="${escapeHtml(rawUrl)}" onclick="copyTempLinkUrl(this.dataset.copyUrl)" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"><i data-lucide="copy" class="w-3.5 h-3.5"></i><span>Sao chép</span></button>
              <a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm"><i data-lucide="external-link" class="w-3.5 h-3.5"></i><span>Mở tab mới</span></a>
            </div>
          </div>
          ${bodyHtml}
        </div>`;
        if (window.lucide && typeof lucide.createIcons === 'function') lucide.createIcons();
        return;
      }

      if (kind === 'image') {
        if (zoomCtrl) { zoomCtrl.classList.remove('hidden'); zoomCtrl.classList.add('flex'); }
        const lbl = document.getElementById(mod + 'ZoomLabel');
        if (lbl) lbl.textContent = Math.round(rt.zoom * 100) + '%';
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 overflow-auto flex justify-center">
          <img id="${mod}PreviewImg" src="${file.dataUrl}" alt="${escapeHtml(file.name)}" class="max-w-full h-auto rounded-lg transition-transform duration-150" />
        </div>`;
        return;
      }

      if (kind === 'pdf' && typeof pdfjsLib !== 'undefined') {
        if (pdfCtrl) { pdfCtrl.classList.remove('hidden'); pdfCtrl.classList.add('flex'); }
        if (zoomCtrl) { zoomCtrl.classList.remove('hidden'); zoomCtrl.classList.add('flex'); }
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 overflow-auto flex justify-center">
          <canvas id="${mod}PreviewPdfCanvas" class="max-w-full h-auto shadow-md rounded"></canvas>
        </div>`;
        try {
          const bytes = await fetchDataUrlAsUint8Array(file.dataUrl);
          rt.pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
          await renderDocModulePdfPage(mod, 1);
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
            <p class="text-sm font-semibold text-slate-700">Không thể hiển thị trước file PDF này.</p>
            <button type="button" onclick="downloadActiveDocModuleFile('${mod}')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Tải file PDF về máy</button>
          </div>`;
        }
        return;
      }

      if (kind === 'docx') {
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 ax-docx-preview">Đang đọc nội dung Word...</div>`;
        try {
          await ensureMammothLoaded();
          const bytes = await fetchDataUrlAsUint8Array(file.dataUrl);
          const result = await mammoth.convertToHtml({ arrayBuffer: bytes.buffer });
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 ax-docx-preview">${result.value || '<p class="text-slate-500">File trống.</p>'}</div>`;
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center"><p class="text-sm text-rose-600">Không đọc được file .docx — vui lòng bấm Tải về để mở bằng Word.</p></div>`;
        }
        return;
      }

      if (kind === 'xlsx') {
        try {
          await ensureXlsxLoaded();
          const bytes = await fetchDataUrlAsUint8Array(file.dataUrl);
          rt.wb = XLSX.read(bytes, { type: 'array' });
          const tabsHtml = rt.wb.SheetNames.map((n, i) =>
            `<button type="button" onclick="renderDocModuleXlsxSheet('${mod}', ${i})" class="${mod}-xlsx-tab px-3 py-1.5 rounded-lg text-xs font-medium">${escapeHtml(n)}</button>`
          ).join('');
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div class="flex items-center gap-1.5 overflow-x-auto pb-1">${tabsHtml}</div>
            <div id="${mod}XlsxTableWrap" class="ax-xlsx-preview overflow-auto max-h-[65vh] custom-scrollbar"></div>
          </div>`;
          renderDocModuleXlsxSheet(mod, 0);
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center"><p class="text-sm text-rose-600">Không đọc được bảng tính — vui lòng bấm Tải về để mở bằng Excel.</p></div>`;
        }
        return;
      }

      if (kind === 'text') {
        try {
          const text = new TextDecoder('utf-8').decode(await fetchDataUrlAsUint8Array(file.dataUrl));
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 overflow-auto max-h-[70vh]">
            <pre class="text-xs sm:text-sm font-mono whitespace-pre-wrap text-slate-800 leading-relaxed">${escapeHtml(text)}</pre>
          </div>`;
        } catch (err) {
          container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center"><p class="text-sm text-slate-600">Vui lòng bấm Tải về để xem file.</p></div>`;
        }
        return;
      }

      container.innerHTML = `<div class="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto"><i data-lucide="file-archive" class="w-6 h-6"></i></div>
        <h3 class="text-sm font-bold text-slate-900 break-all">${escapeHtml(file.name)}</h3>
        <p class="text-xs text-slate-500">Định dạng chuyên dụng (${formatFileSizeShort(file.size)}) — bấm tải về để mở trên máy tính.</p>
        <button type="button" onclick="downloadActiveDocModuleFile('${mod}')" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">
          <i data-lucide="download" class="w-4 h-4"></i>
          <span>Tải file gốc về máy</span>
        </button>
      </div>`;
      if (window.lucide) window.lucide.createIcons();
    }

    function renderDocModule(mod) {
      const rt = docModRuntime[mod];
      if (!rt) return;
      const arr = ensureDocModuleArray(mod);
      const listEl = document.getElementById(mod + 'FileList');
      const countEl = document.getElementById(mod + '-badge-count');
      const searchQ = (document.getElementById(mod + 'SearchInput')?.value || '').trim().toLowerCase();
      const emptyEl = document.getElementById(mod + 'EmptyState');
      const previewEl = document.getElementById(mod + 'PreviewContainer');
      const toolbarEl = document.getElementById(mod + 'ActiveToolbar');
      const dlHeaderBtn = document.getElementById('btn' + mod.charAt(0).toUpperCase() + mod.slice(1) + 'DownloadActive');

      if (countEl) countEl.textContent = String(arr.length);
      const filtered = arr.filter(f => {
        const catOk = rt.cat === 'all' || (f.category || '') === rt.cat;
        const qOk = !searchQ || (f.name || '').toLowerCase().includes(searchQ);
        return catOk && qOk;
      });

      if (!rt.activeId && filtered.length > 0) rt.activeId = filtered[0].id;
      if (rt.activeId && !arr.some(f => f.id === rt.activeId)) rt.activeId = arr[0]?.id || null;

      if (listEl) {
        if (!filtered.length) {
          listEl.innerHTML = `<div class="text-center py-6 px-3 text-xs text-slate-400">${arr.length ? 'Không tìm thấy tài liệu phù hợp' : 'Chưa có tài liệu nào được tải lên'}</div>`;
        } else {
          const iconMap = {
            pdf: ['file-text', 'text-rose-500'],
            image: ['image', 'text-blue-600'],
            docx: ['file-type-2', 'text-indigo-600'],
            xlsx: ['file-spreadsheet', 'text-emerald-600'],
            text: ['file-code', 'text-slate-500'],
            link: ['link-2', 'text-sky-600'],
            other: ['file-archive', 'text-amber-600']
          };
          listEl.innerHTML = filtered.map(f => {
            const active = f.id === rt.activeId;
            const kind = detectTempFileKind(f);
            const [ic, col] = iconMap[kind] || iconMap.other;
            return `<div onclick="selectDocModuleFile('${mod}', '${f.id}')" class="group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition ${active ? 'bg-blue-50 text-blue-800 border border-blue-200/80' : 'hover:bg-slate-50 text-slate-700 border border-transparent'}">
              <div class="flex items-center gap-2 min-w-0">
                <i data-lucide="${ic}" class="w-4 h-4 shrink-0 ${col}"></i>
                <div class="min-w-0">
                  <div class="text-xs font-semibold truncate">${escapeHtml(f.name)}</div>
                  <div class="text-[10px] text-slate-400 tabular-nums">${kind === 'link' ? 'Đường link' : formatFileSizeShort(f.size)} • ${escapeHtml(f.uploadedAt || '')}</div>
                </div>
              </div>
              <button type="button" onclick="event.stopPropagation(); downloadDocModuleFileById('${mod}', '${f.id}')" title="${kind === 'link' ? 'Mở đường link' : 'Tải về'}" class="p-1.5 rounded-lg ${kind === 'link' ? 'text-sky-600 hover:bg-sky-50' : 'text-emerald-600 hover:bg-emerald-50'} shrink-0">
                <i data-lucide="${kind === 'link' ? 'external-link' : 'download'}" class="w-3.5 h-3.5"></i>
              </button>
            </div>`;
          }).join('');
        }
      }

      const activeFile = arr.find(f => f.id === rt.activeId);
      if (dlHeaderBtn) dlHeaderBtn.disabled = !activeFile;

      if (!activeFile) {
        if (emptyEl) emptyEl.classList.remove('hidden');
        if (previewEl) previewEl.classList.add('hidden');
        if (toolbarEl) toolbarEl.classList.add('hidden');
      } else {
        if (emptyEl) emptyEl.classList.add('hidden');
        if (previewEl) previewEl.classList.remove('hidden');
        if (toolbarEl) toolbarEl.classList.remove('hidden');
        const nameEl = document.getElementById(mod + 'ActiveName');
        const metaEl = document.getElementById(mod + 'ActiveMeta');
        if (nameEl) nameEl.textContent = activeFile.name;
        if (metaEl) metaEl.textContent = `${formatFileSizeShort(activeFile.size)} • Tải lên: ${activeFile.uploadedAt || ''}`;
        renderDocModulePreview(mod, activeFile);
      }
      if (window.lucide) window.lucide.createIcons();
    }


    // =========================================================================
    // GSAP 3.12.5 + SCROLLTRIGGER CHOREOGRAPHY ENGINE (5 MODULES)
    // =========================================================================
    (function initAxGsapEngine() {
      if (typeof window.gsap === 'undefined' || typeof window.ScrollTrigger === 'undefined') {
        return;
      }

      gsap.registerPlugin(ScrollTrigger);

      const motionMM = gsap.matchMedia();
      let motionEnabled = false;
      let introCtx = null;
      let moduleCtx = null;
      let subViewCtx = null;
      let progressTrigger = null;
      let currentOrgFolder = 'cover';

      motionMM.add('(prefers-reduced-motion: no-preference)', () => {
        motionEnabled = true;
        return () => {
          motionEnabled = false;
          cleanupAllContexts();
        };
      });

      function cleanupAllContexts() {
        if (progressTrigger) { progressTrigger.kill(); progressTrigger = null; }
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }
        if (moduleCtx) { moduleCtx.revert(); moduleCtx = null; }
        if (introCtx) { introCtx.revert(); introCtx = null; }
        const bar = document.getElementById('axScrollProgressBar');
        if (bar) gsap.set(bar, { scaleX: 0 });
      }

      function visibleEls(selector, root) {
        const scope = root || document;
        return Array.from(scope.querySelectorAll(selector)).filter(el => {
          if (!el || el.classList.contains('hidden')) return false;
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        });
      }

      function bindScrollProgress(scrollerEl) {
        if (progressTrigger) {
          progressTrigger.kill();
          progressTrigger = null;
        }
        const bar = document.getElementById('axScrollProgressBar');
        if (!bar) return;
        gsap.set(bar, { scaleX: 0 });
        if (!motionEnabled) return;

        const isWindow = !scrollerEl || scrollerEl === window;
        const triggerTarget = isWindow ? document.getElementById('module-mob-shell') : scrollerEl;
        if (!triggerTarget) return;

        const hasScroll = isWindow
          ? (document.documentElement.scrollHeight > window.innerHeight + 24)
          : (scrollerEl.scrollHeight > scrollerEl.clientHeight + 24);
        if (!hasScroll) return;

        progressTrigger = ScrollTrigger.create({
          trigger: isWindow ? document.body : scrollerEl.firstElementChild || scrollerEl,
          scroller: isWindow ? window : scrollerEl,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.18,
          onUpdate: self => {
            gsap.set(bar, { scaleX: self.progress });
          }
        });
      }

      function revealOnScroll(targets, options) {
        const els = Array.isArray(targets) ? targets : Array.from(targets || []);
        if (!els.length) return;
        const opts = options || {};
        const scroller = opts.scroller || window;
        const yOffset = opts.y !== undefined ? opts.y : 20;
        const stagger = opts.stagger !== undefined ? opts.stagger : 0.055;
        const duration = opts.duration !== undefined ? opts.duration : 0.48;
        const ease = opts.ease || 'power2.out';

        els.forEach(el => el.classList.add('gsap-motion-item'));

        ScrollTrigger.batch(els, {
          scroller: scroller,
          start: opts.start || 'top 92%',
          once: true,
          onEnter: batch => {
            gsap.fromTo(
              batch,
              { opacity: 0, y: yOffset },
              {
                opacity: 1,
                y: 0,
                duration: duration,
                stagger: stagger,
                ease: ease,
                overwrite: 'auto',
                clearProps: 'transform,opacity'
              }
            );
          }
        });
      }

      // -----------------------------------------------------------------------
      // INITIAL PAGE LOAD MASTER TIMELINE
      // -----------------------------------------------------------------------
      function playInitialTimeline() {
        if (!motionEnabled) return;
        if (introCtx) { introCtx.revert(); introCtx = null; }

        introCtx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
          const topBar = document.getElementById('astryxTopBar');
          const navPills = visibleEls('#astryxTopBar button');

          if (topBar) {
            tl.from(topBar, { y: -14, opacity: 0, duration: 0.36, clearProps: 'transform,opacity' });
          }
          if (navPills.length) {
            tl.from(navPills, {
              y: -8,
              opacity: 0,
              duration: 0.3,
              stagger: 0.035,
              clearProps: 'transform,opacity'
            }, '-=0.22');
          }
        });
      }

      // -----------------------------------------------------------------------
      // MODULE 1: MOBILIZATION (WINDOW SCROLLER)
      // -----------------------------------------------------------------------
      function animateMobModule() {
        if (!motionEnabled) return;
        if (moduleCtx) { moduleCtx.revert(); moduleCtx = null; }
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const shell = document.getElementById('module-mob-shell');
        if (!shell || shell.classList.contains('hidden')) return;

        moduleCtx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
          const header = document.getElementById('appHeader');
          const sidebarBtns = visibleEls('#mob-left-sidebar .tab-btn');
          const kpiCards = visibleEls('.print-kpi-grid > div', shell);
          const ribbonBars = visibleEls('#milestoneRibbon > div', shell);
          const phaseCards = visibleEls('.print-ms-grid > div', shell);

          if (header) {
            tl.from(header, { y: -10, opacity: 0, duration: 0.32, clearProps: 'transform,opacity' });
          }
          if (sidebarBtns.length) {
            tl.from(sidebarBtns, {
              x: -14,
              opacity: 0,
              duration: 0.32,
              stagger: 0.045,
              clearProps: 'transform,opacity'
            }, '-=0.18');
          }
          if (kpiCards.length) {
            tl.from(kpiCards, {
              y: 18,
              opacity: 0,
              scale: 0.98,
              duration: 0.42,
              stagger: 0.055,
              clearProps: 'transform,opacity'
            }, '-=0.2');
          }

          if (ribbonBars.length) {
            gsap.from(ribbonBars, {
              scaleX: 0,
              transformOrigin: 'left center',
              opacity: 0,
              duration: 0.55,
              stagger: 0.07,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: '#milestoneRibbon',
                start: 'top 92%',
                once: true
              }
            });
          }

          if (phaseCards.length) {
            revealOnScroll(phaseCards, { y: 18, stagger: 0.06, duration: 0.44 });
          }
        }, shell);

        animateMobTab(typeof currentTab !== 'undefined' ? currentTab : 'overview');
        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          bindScrollProgress(window);
        });
      }

      function animateMobTab(tabId) {
        if (!motionEnabled) return;
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }
        const panel = document.getElementById('tab-' + tabId);
        if (!panel || panel.classList.contains('hidden')) return;

        subViewCtx = gsap.context(() => {
          const cards = visibleEls(':scope > div, :scope > section', panel);
          const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });

          if (cards.length) {
            tl.from(cards, {
              y: 16,
              opacity: 0,
              duration: 0.4,
              stagger: 0.07,
              clearProps: 'transform,opacity'
            });
          }

          if (tabId === 'equipment') {
            const ganttBars = visibleEls('#ganttContainer .gantt-bar', panel);
            if (ganttBars.length) {
              gsap.from(ganttBars, {
                scaleX: 0,
                transformOrigin: 'left center',
                duration: 0.55,
                stagger: 0.03,
                ease: 'power2.out',
                clearProps: 'transform',
                scrollTrigger: {
                  trigger: '#ganttContainer',
                  start: 'top 90%',
                  once: true
                }
              });
            }
          }
        }, panel);

        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          bindScrollProgress(window);
        });
      }

      // -----------------------------------------------------------------------
      // MODULE 2: ORGANIZATION & HR (INTERNAL SCROLLER PER FOLDER)
      // -----------------------------------------------------------------------
      function animateOrgModule() {
        if (!motionEnabled) return;
        if (moduleCtx) { moduleCtx.revert(); moduleCtx = null; }
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const shell = document.getElementById('module-org-shell');
        if (!shell || shell.classList.contains('hidden')) return;

        moduleCtx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
          const header = document.getElementById('orgAppHeader');
          const navBtns = visibleEls('#left-sidebar .nav-btn', shell);

          if (header) {
            tl.from(header, { y: -10, opacity: 0, duration: 0.3, clearProps: 'transform,opacity' });
          }
          if (navBtns.length) {
            tl.from(navBtns, {
              x: -14,
              opacity: 0,
              duration: 0.3,
              stagger: 0.035,
              clearProps: 'transform,opacity'
            }, '-=0.16');
          }
        }, shell);

        animateOrgFolder(currentOrgFolder);
      }

      function animateOrgFolder(folderId) {
        currentOrgFolder = folderId || 'cover';
        if (!motionEnabled) return;
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const sec = document.getElementById('folder-' + currentOrgFolder);
        if (!sec || sec.classList.contains('hidden')) return;

        subViewCtx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });

          if (currentOrgFolder === 'org') {
            // Keep #viewer-transform-layer untouched for pan/zoom; animate personnel list items only
            const listItems = visibleEls('#extracted-personnel-list > div', sec);
            if (listItems.length) {
              tl.from(listItems.slice(0, 14), {
                x: 12,
                opacity: 0,
                duration: 0.32,
                stagger: 0.03,
                clearProps: 'transform,opacity'
              });
            }
          } else if (currentOrgFolder === 'cover') {
            // Keep .cover-sheet transform untouched; softly reveal control panels
            const panels = visibleEls(':scope > div', sec);
            if (panels.length) {
              tl.from(panels, {
                opacity: 0,
                duration: 0.35,
                stagger: 0.06,
                clearProps: 'opacity'
              });
            }
          } else {
            const topBlocks = visibleEls(':scope > div', sec);
            if (topBlocks.length) {
              tl.from(topBlocks.slice(0, 3), {
                y: 14,
                opacity: 0,
                duration: 0.36,
                stagger: 0.06,
                clearProps: 'transform,opacity'
              });
            }

            let scrollCards = [];
            if (currentOrgFolder === 'jd') scrollCards = visibleEls('#jd-cards-container > div', sec);
            else if (currentOrgFolder === 'process') scrollCards = visibleEls('#process-list-container > div', sec);
            else if (currentOrgFolder === 'raci') scrollCards = visibleEls('#raci-obs-wrapper > div', sec);
            else if (currentOrgFolder === 'roles') scrollCards = visibleEls('#roles-library-grid > div', sec);
            else if (currentOrgFolder === 'analytics' || currentOrgFolder === 'directory' || currentOrgFolder === 'setup') {
              scrollCards = visibleEls('.grid > div', sec).slice(0, 24);
            }

            if (scrollCards.length) {
              revealOnScroll(scrollCards, { scroller: sec, y: 18, stagger: 0.045, duration: 0.42 });
            }
          }
        }, sec);

        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          const scrollerEl = currentOrgFolder === 'org'
            ? document.getElementById('extracted-personnel-list')
            : sec;
          bindScrollProgress(scrollerEl);
        });
      }

      // -----------------------------------------------------------------------
      // MODULE 3: TEMP FACILITIES & BPTC LIBRARY
      // -----------------------------------------------------------------------
      function animateTempModule() {
        if (!motionEnabled) return;
        if (moduleCtx) { moduleCtx.revert(); moduleCtx = null; }
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const shell = document.getElementById('module-temp-shell');
        if (!shell || shell.classList.contains('hidden')) return;

        moduleCtx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
          const header = document.getElementById('tempAppHeader');
          const sidebarItems = visibleEls('#temp-left-sidebar button', shell).slice(0, 12);

          if (header) {
            tl.from(header, { y: -10, opacity: 0, duration: 0.3, clearProps: 'transform,opacity' });
          }
          if (sidebarItems.length) {
            tl.from(sidebarItems, {
              x: -12,
              opacity: 0,
              duration: 0.28,
              stagger: 0.03,
              clearProps: 'transform,opacity'
            }, '-=0.16');
          }
        }, shell);

        animateTempSubView(typeof activeTempSubTab !== 'undefined' ? activeTempSubTab : 'temp');
      }

      function animateTempSubView(subTab) {
        if (!motionEnabled) return;
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const isBptc = subTab === 'bptc';
        const container = document.getElementById(isBptc ? 'bptcWorkspaceMain' : 'tempViewerMain');
        if (!container || container.classList.contains('hidden')) return;

        const scrollerEl = isBptc
          ? (container.querySelector('.overflow-y-auto') || container)
          : document.getElementById('tempViewerBody');

        subViewCtx = gsap.context(() => {
          if (isBptc) {
            const cards = visibleEls('#bptcCardsGrid > article, #bptcCardsGrid > div', container);
            if (cards.length) {
              revealOnScroll(cards, { scroller: scrollerEl, y: 18, stagger: 0.05, duration: 0.42 });
            }
          } else {
            const previewTarget = visibleEls('#tempPreviewContainer, #tempEmptyState', container);
            if (previewTarget.length) {
              gsap.from(previewTarget, {
                y: 12,
                opacity: 0,
                duration: 0.36,
                ease: 'power2.out',
                clearProps: 'transform,opacity'
              });
            }
          }
        }, container);

        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          bindScrollProgress(scrollerEl);
        });
      }

      // -----------------------------------------------------------------------
      // MODULE 4: CONSTRUCTION SCHEDULE
      // -----------------------------------------------------------------------
      function animateScheduleModule() {
        if (!motionEnabled) return;
        if (moduleCtx) { moduleCtx.revert(); moduleCtx = null; }
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const shell = document.getElementById('module-schedule-shell');
        if (!shell || shell.classList.contains('hidden')) return;

        moduleCtx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
          const header = document.getElementById('scheduleAppHeader');
          const subTabBtns = visibleEls('#schedule-left-sidebar .sched-subtab-btn', shell);

          if (header) {
            tl.from(header, { y: -10, opacity: 0, duration: 0.3, clearProps: 'transform,opacity' });
          }
          if (subTabBtns.length) {
            tl.from(subTabBtns, {
              x: -12,
              opacity: 0,
              duration: 0.28,
              stagger: 0.045,
              clearProps: 'transform,opacity'
            }, '-=0.16');
          }
        }, shell);

        animateScheduleSubView(typeof activeScheduleSubTab !== 'undefined' ? activeScheduleSubTab : 'files');
      }

      function animateScheduleSubView(subTab) {
        if (!motionEnabled) return;
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const tab = subTab || 'files';
        const mainId = tab === 'timeline' ? 'scheduleTimelineMain' : (tab === 'config' ? 'scheduleConfigMain' : 'scheduleViewerMain');
        const container = document.getElementById(mainId);
        if (!container || container.classList.contains('hidden')) return;

        const scrollerId = tab === 'timeline' ? 'scheduleTimelineBody' : (tab === 'config' ? 'scheduleConfigBody' : 'scheduleViewerBody');
        const scrollerEl = document.getElementById(scrollerId);

        subViewCtx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
          if (tab === 'timeline') {
            const head = container.querySelector('.ax-tl3-head');
            const gtBars = visibleEls('.ax-gt-bar', container);
            const gtDrops = visibleEls('.ax-gt-drop-start', container);
            const gtPills = visibleEls('.ax-gt-pill', container);
            const gtDiamonds = visibleEls('.ax-gt-diamond', container);
            const segs = visibleEls('.ax-tl3-seg', container);
            const notches = visibleEls('.ax-tl3-notch', container);
            const stems = visibleEls('.ax-tl3-stem', container);
            const circs = visibleEls('.ax-tl3-circ', container);
            const txts = visibleEls('.ax-tl3-txt', container);
            const detailCards = visibleEls('.sched-tl3-detail-card', container);

            if (head) {
              tl.from(head, { y: -12, opacity: 0, duration: 0.32, clearProps: 'transform,opacity' });
            }
            if (gtDrops.length) {
              tl.from(gtDrops, { scaleY: 0, opacity: 0, duration: 0.36, stagger: 0.05, ease: 'power2.out', clearProps: 'transform,opacity' }, '-=0.12');
            }
            if (gtBars.length) {
              tl.from(gtBars, { scaleX: 0, opacity: 0, duration: 0.45, stagger: 0.07, ease: 'power2.out', clearProps: 'transform,opacity' }, '-=0.25');
            }
            if (gtDiamonds.length) {
              tl.from(gtDiamonds, { scale: 0, opacity: 0, duration: 0.28, stagger: 0.06, ease: 'back.out(1.7)', clearProps: 'opacity' }, '-=0.35');
            }
            if (gtPills.length) {
              tl.from(gtPills, { y: -8, opacity: 0, duration: 0.3, stagger: 0.06, ease: 'power2.out', clearProps: 'opacity' }, '-=0.35');
            }
            if (segs.length) {
              tl.from(segs, {
                scaleX: 0,
                opacity: 0,
                duration: 0.42,
                stagger: 0.07,
                ease: 'power2.out',
                clearProps: 'transform,opacity'
              }, '-=0.15');
            }
            if (stems.length) {
              tl.from(stems, {
                scaleY: 0,
                duration: 0.34,
                stagger: 0.06,
                ease: 'power2.out',
                clearProps: 'transform'
              }, '-=0.35');
            }
            if (notches.length) {
              tl.from(notches, {
                scale: 0,
                opacity: 0,
                duration: 0.24,
                stagger: 0.05,
                clearProps: 'transform,opacity'
              }, '-=0.32');
            }
            if (circs.length) {
              tl.from(circs, {
                scale: 0.55,
                opacity: 0,
                duration: 0.44,
                stagger: 0.065,
                ease: 'back.out(1.6)',
                clearProps: 'transform,opacity'
              }, '-=0.28');
            }
            if (txts.length) {
              tl.from(txts, {
                y: 12,
                opacity: 0,
                duration: 0.36,
                stagger: 0.06,
                clearProps: 'transform,opacity'
              }, '-=0.3');
            }
            if (detailCards.length) {
              revealOnScroll(detailCards, { scroller: scrollerEl, y: 16, stagger: 0.05, duration: 0.4 });
            }
          } else if (tab === 'config') {
            const cards = visibleEls('#scheduleConfigBody > div', container);
            if (cards.length) {
              tl.from(cards, { y: 14, opacity: 0, duration: 0.36, stagger: 0.06, clearProps: 'transform,opacity' });
            }
          } else {
            const viewer = visibleEls('#schedulePreviewContainer, #scheduleEmptyState', container);
            if (viewer.length) {
              tl.from(viewer, { y: 12, opacity: 0, duration: 0.36, clearProps: 'transform,opacity' });
            }
          }
        }, container);

        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          bindScrollProgress(scrollerEl);
        });
      }

      // -----------------------------------------------------------------------
      // MODULE 5: PROJECT NOTES
      // -----------------------------------------------------------------------
      function animateNotesModule() {
        if (!motionEnabled) return;
        if (moduleCtx) { moduleCtx.revert(); moduleCtx = null; }
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const shell = document.getElementById('module-notes-shell');
        if (!shell || shell.classList.contains('hidden')) return;

        moduleCtx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
          const header = document.getElementById('notesAppHeader');
          const catBtns = visibleEls('#notes-left-sidebar .note-cat-btn', shell);

          if (header) {
            tl.from(header, { y: -10, opacity: 0, duration: 0.3, clearProps: 'transform,opacity' });
          }
          if (catBtns.length) {
            tl.from(catBtns, {
              x: -12,
              opacity: 0,
              duration: 0.28,
              stagger: 0.04,
              clearProps: 'transform,opacity'
            }, '-=0.16');
          }
        }, shell);

        animateNotesCards();
      }

      function animateNotesCards() {
        if (!motionEnabled) return;
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const mainArea = document.getElementById('notesMainArea');
        if (!mainArea) return;

        subViewCtx = gsap.context(() => {
          const cards = visibleEls('#notesGrid > article, #notesGrid > div', mainArea);
          if (cards.length) {
            revealOnScroll(cards, { scroller: mainArea, y: 18, stagger: 0.05, duration: 0.42 });
          }
        }, mainArea);

        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          bindScrollProgress(mainArea);
        });
      }

      function animateDocShellModule(mod) {
        if (!motionEnabled) return;
        if (moduleCtx) { moduleCtx.revert(); moduleCtx = null; }
        if (subViewCtx) { subViewCtx.revert(); subViewCtx = null; }

        const shell = document.getElementById('module-' + mod + '-shell');
        if (!shell || shell.classList.contains('hidden')) return;

        moduleCtx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
          const header = document.getElementById(mod + 'AppHeader');
          const catBtns = visibleEls('#' + mod + '-left-sidebar .' + mod + '-cat-btn', shell);
          const viewer = visibleEls('#' + mod + 'PreviewContainer, #' + mod + 'EmptyState', shell);

          if (header) tl.from(header, { y: -10, opacity: 0, duration: 0.3, clearProps: 'transform,opacity' });
          if (catBtns.length) tl.from(catBtns, { x: -12, opacity: 0, duration: 0.28, stagger: 0.035, clearProps: 'transform,opacity' }, '-=0.16');
          if (viewer.length) tl.from(viewer, { y: 12, opacity: 0, duration: 0.36, clearProps: 'transform,opacity' }, '-=0.16');
        }, shell);

        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          bindScrollProgress(document.getElementById(mod + 'ViewerBody'));
        });
      }

      function animateActiveModule(modId) {
        const id = modId || (typeof activeModule !== 'undefined' ? activeModule : 'mob');
        if (id === 'mob') animateMobModule();
        else if (id === 'org') animateOrgModule();
        else if (id === 'temp') animateTempModule();
        else if (id === 'schedule') animateScheduleModule();
        else if (id === 'qaqc') animateDocShellModule('qaqc');
        else if (id === 'narrative') animateDocShellModule('narrative');
        else if (id === 'notes') animateNotesModule();
      }

      // Expose clean public controller
      window.AxGsapMotion = {
        animateActiveModule,
        animateMobTab,
        animateOrgFolder,
        animateTempSubView,
        animateScheduleSubView,
        animateNotesCards,
        refresh: () => { if (motionEnabled) ScrollTrigger.refresh(); }
      };

      // -----------------------------------------------------------------------
      // NON-INVASIVE HOOKS INTO EXISTING NAVIGATION FUNCTIONS
      // -----------------------------------------------------------------------
      if (typeof switchActiveModule === 'function') {
        const _origSwitchActiveModule = switchActiveModule;
        switchActiveModule = function(modId) {
          const res = _origSwitchActiveModule.apply(this, arguments);
          requestAnimationFrame(() => animateActiveModule(activeModule));
          return res;
        };
      }

      if (typeof switchTab === 'function') {
        const _origSwitchTab = switchTab;
        switchTab = function(tabId) {
          const res = _origSwitchTab.apply(this, arguments);
          requestAnimationFrame(() => animateMobTab(currentTab));
          return res;
        };
      }

      if (typeof switchFolder === 'function') {
        const _origSwitchFolder = switchFolder;
        switchFolder = function(folderId) {
          const res = _origSwitchFolder.apply(this, arguments);
          requestAnimationFrame(() => animateOrgFolder(folderId));
          return res;
        };
      }

      if (typeof switchTempSubTab === 'function') {
        const _origSwitchTempSubTab = switchTempSubTab;
        switchTempSubTab = function(subTab) {
          const res = _origSwitchTempSubTab.apply(this, arguments);
          requestAnimationFrame(() => animateTempSubView(activeTempSubTab));
          return res;
        };
      }

      if (typeof setBptcCategory === 'function') {
        const _origSetBptcCategory = setBptcCategory;
        setBptcCategory = function(cat) {
          const res = _origSetBptcCategory.apply(this, arguments);
          requestAnimationFrame(() => animateTempSubView('bptc'));
          return res;
        };
      }

      if (typeof switchScheduleSubTab === 'function') {
        const _origSwitchScheduleSubTab = switchScheduleSubTab;
        switchScheduleSubTab = function(subTab) {
          const res = _origSwitchScheduleSubTab.apply(this, arguments);
          requestAnimationFrame(() => animateScheduleSubView(activeScheduleSubTab));
          return res;
        };
      }

      if (typeof setNotesCategory === 'function') {
        const _origSetNotesCategory = setNotesCategory;
        setNotesCategory = function(cat) {
          const res = _origSetNotesCategory.apply(this, arguments);
          requestAnimationFrame(() => animateNotesCards());
          return res;
        };
      }

      // Kick off initial choreography once DOM & initial renders settle
      function bootMotion() {
        setTimeout(() => {
          playInitialTimeline();
          animateActiveModule(typeof activeModule !== 'undefined' ? activeModule : 'mob');
        }, 80);
      }

      if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', bootMotion);
      } else {
        bootMotion();
      }
    })();

// =========================================================================
// PART 2: EMBEDDED CBC HỒ SƠ SỐ CONTROLLER (PHÂN HỆ 5, 6, 7)
// =========================================================================
// =========================================================================
    // EMBEDDED CBC HỒ SƠ SỐ CONTROLLER (PHÂN HỆ 5: QA-QC • PHÂN HỆ 6: THUYẾT MINH)
    // =========================================================================
    const CBC_EMBEDDED_GROUPS = {
      'qaqc-civil': {
        mod: 'qaqc',
        label: '2. Xây dựng',
        badgeClass: 'bg-sky-100 text-sky-800',
        dossiers: [
          { id: 'hs08', code: 'HS-08', title: 'HS-08: Đảm bảo Chất lượng (C.S.A)' },
          { id: 'hs09', code: 'HS-09', title: 'HS-09: Quản lý Chất lượng (C.S.A)' }
        ]
      },
      'qaqc-mepf': {
        mod: 'qaqc',
        label: '3. MEPF',
        badgeClass: 'bg-emerald-100 text-emerald-800',
        dossiers: [
          { id: 'hs10', code: 'HS-10', title: 'HS-10: Kế hoạch QA/QC Cơ điện (MEPF)' }
        ]
      },
      'nar-material': {
        mod: 'narrative',
        label: 'Nội dung 1: Thuyết minh Công tác vật tư',
        badgeClass: 'bg-sky-100 text-sky-800',
        dossiers: [
          { id: 'hs06', code: 'HS-06', title: 'HS-06: Bảo quản Vật tư & Thiết bị' },
          { id: 'hs07', code: 'HS-07', title: 'HS-07: Đặt mua & Kiểm soát Vật tư' },
          { id: 'eq01', code: 'EQ-01', title: 'EQ-01: Danh sách Máy móc & Thiết bị' }
        ]
      },
      'nar-schedule-sub': {
        mod: 'narrative',
        label: 'Nội dung 2: Đảm bảo tiến độ & Quản lý thầu phụ',
        badgeClass: 'bg-indigo-100 text-indigo-800',
        dossiers: [
          { id: 'hs04', code: 'HS-04', title: 'HS-04: Quản lý Nhà thầu phụ' },
          { id: 'hs05', code: 'HS-05', title: 'HS-05: Kế hoạch Đảm bảo Tiến độ' },
          { id: 'sub01', code: 'SUB-01', title: 'SUB-01: Danh sách NCC & Nhà thầu phụ' }
        ]
      },
      'nar-risk': {
        mod: 'narrative',
        label: 'Nội dung 3: Quản lý rủi ro trong xây dựng',
        badgeClass: 'bg-rose-100 text-rose-800',
        dossiers: [
          { id: 'hs03', code: 'HS-03', title: 'HS-03: Quản lý Rủi ro trong Xây dựng' }
        ]
      },
      'nar-warranty': {
        mod: 'narrative',
        label: 'Nội dung 4: Bảo hành – Bảo trì',
        badgeClass: 'bg-emerald-100 text-emerald-800',
        dossiers: [
          { id: 'hs01', code: 'HS-01', title: 'HS-01: Bảo hành & Bảo trì Xây dựng' },
          { id: 'hs02', code: 'HS-02', title: 'HS-02: Vận hành & Bảo trì Cơ điện (M&E)' }
        ]
      },
      'nar-temp-works': {
        mod: 'narrative',
        label: 'Nội dung 5: Thuyết minh công tác tạm',
        badgeClass: 'bg-amber-100 text-amber-800',
        dossiers: [
          { id: 'ctt', code: 'CTT', title: 'CTT: Kế hoạch Công tác tạm (Site Facilities Plan)' }
        ]
      },
      'nar-cmp': {
        mod: 'narrative',
        label: 'Nội dung 6: Kế hoạch thi công',
        badgeClass: 'bg-cyan-100 text-cyan-800',
        dossiers: [
          { id: 'cmp', code: 'CMP', title: 'CMP: Kế hoạch Quản lý Thi công (Construction Management Plan)' }
        ]
      },
      'ms-structure': {
        mod: 'ms',
        label: 'Thuyết minh Biện pháp thi công',
        badgeClass: 'bg-indigo-100 text-indigo-800',
        dossiers: [
          { id: 'ms_str', code: 'MS-01', title: 'MS-01: Biện Pháp Thi Công Phần Kết Cấu (Structure Method Statement)' },
          { id: 'ms_steel', code: 'MS-02', title: 'MS-02: Biện Pháp Thi Công Phần Kết Cấu Thép (Steel Structure Method Statement)' },
          { id: 'ms_fin', code: 'MS-03', title: 'MS-03: Biện Pháp Thi Công Phần Hoàn Thiện (Finishing Method Statement)' }
        ]
      },
      'me-elec': {"mod": "me", "label": "1. Hồ sơ Điện", "badgeClass": "bg-amber-100 text-amber-800", "dossiers": [{"id": "hs11", "code": "HS-11", "title": "HS-11: BPTC Chống Sét & Nối Đất", "pagesLabel": "31 trang gốc", "file": "items/hs11.html"}, {"id": "hs12", "code": "HS-12", "title": "HS-12: BPTC Mương Cáp & Ống Điện", "pagesLabel": "34 trang gốc", "file": "items/hs12.html"}, {"id": "hs13", "code": "HS-13", "title": "HS-13: BPTC Thang, Máng Cáp Điện", "pagesLabel": "26 trang gốc", "file": "items/hs13.html"}, {"id": "hs14", "code": "HS-14", "title": "HS-14: BPTC Công Tắc & Ổ Cắm", "pagesLabel": "23 trang gốc", "file": "items/hs14.html"}, {"id": "hs15", "code": "HS-15", "title": "HS-15: BPTC Tủ Điện Hạ Thế & UPS", "pagesLabel": "30 trang gốc", "file": "items/hs15.html"}, {"id": "hs16", "code": "HS-16", "title": "HS-16: BPTC Tủ Trung Thế (MV)", "pagesLabel": "23 trang gốc", "file": "items/hs16.html"}, {"id": "hs17", "code": "HS-17", "title": "HS-17: BPTC Máy Biến Áp", "pagesLabel": "26 trang gốc", "file": "items/hs17.html"}, {"id": "hs18", "code": "HS-18", "title": "HS-18: BPTC Máy Phát Điện", "pagesLabel": "27 trang gốc", "file": "items/hs18.html"}, {"id": "hs19", "code": "HS-19", "title": "HS-19: BPTC Thiết Bị Trường", "pagesLabel": "34 trang gốc", "file": "items/hs19.html"}, {"id": "hs20", "code": "HS-20", "title": "HS-20: BPTC Cáp & Busway", "pagesLabel": "40 trang gốc", "file": "items/hs20.html"}, {"id": "hs21", "code": "HS-21", "title": "HS-21: BPTC Hệ Thống Báo Cháy", "pagesLabel": "25 trang gốc", "file": "items/hs21.html"}]},
      'me-mech': {"mod": "me", "label": "2. Hồ sơ Cơ", "badgeClass": "bg-emerald-100 text-emerald-800", "dossiers": [{"id": "hs22", "code": "HS-22", "title": "HS-22: BPTC Lắp Đặt Ống Thép", "pagesLabel": "22 trang gốc", "file": "items/hs22.html"}, {"id": "hs23", "code": "HS-23", "title": "HS-23: BPTC Lắp Đặt Ống uPVC", "pagesLabel": "19 trang gốc", "file": "items/hs23.html"}, {"id": "hs24", "code": "HS-24", "title": "HS-24: BPTC Lắp Đặt Ống PP-R", "pagesLabel": "20 trang gốc", "file": "items/hs24.html"}, {"id": "hs25", "code": "HS-25", "title": "HS-25: BPTC Lắp Đặt Ống Đồng", "pagesLabel": "22 trang gốc", "file": "items/hs25.html"}, {"id": "hs26", "code": "HS-26", "title": "HS-26: BPTC Ống Gió & Cách Nhiệt", "pagesLabel": "49 trang gốc", "file": "items/hs26.html"}, {"id": "hs27", "code": "HS-27", "title": "HS-27: BPTC Cách Nhiệt Đường Ống", "pagesLabel": "29 trang gốc", "file": "items/hs27.html"}, {"id": "hs28", "code": "HS-28", "title": "HS-28: BPTC Lắp Đặt Chiller", "pagesLabel": "30 trang gốc", "file": "items/hs28.html"}, {"id": "hs29", "code": "HS-29", "title": "HS-29: BPTC Vận Chuyển Chiller", "pagesLabel": "31 trang gốc", "file": "items/hs29.html"}, {"id": "hs30", "code": "HS-30", "title": "HS-30: BPTC Lắp Đặt Tháp Giải Nhiệt", "pagesLabel": "27 trang gốc", "file": "items/hs30.html"}, {"id": "hs31", "code": "HS-31", "title": "HS-31: BPTC Lắp Đặt AHU / PAU", "pagesLabel": "29 trang gốc", "file": "items/hs31.html"}, {"id": "hs32", "code": "HS-32", "title": "HS-32: BPTC Lắp Đặt FCU", "pagesLabel": "25 trang gốc", "file": "items/hs32.html"}, {"id": "hs33", "code": "HS-33", "title": "HS-33: BPTC Lắp Đặt Quạt", "pagesLabel": "29 trang gốc", "file": "items/hs33.html"}, {"id": "hs34", "code": "HS-34", "title": "HS-34: BPTC Thiết Bị Phân Phối Gió", "pagesLabel": "30 trang gốc", "file": "items/hs34.html"}, {"id": "hs35", "code": "HS-35", "title": "HS-35: BPTC Lắp Đặt Bơm Nước", "pagesLabel": "26 trang gốc", "file": "items/hs35.html"}, {"id": "hs36", "code": "HS-36", "title": "HS-36: BPTC Chống Cháy Lan", "pagesLabel": "32 trang gốc", "file": "items/hs36.html"}, {"id": "hs37", "code": "HS-37", "title": "HS-37: BPTC Lỗ Mở Sàn / Tường", "pagesLabel": "22 trang gốc", "file": "items/hs37.html"}, {"id": "hs38", "code": "HS-38", "title": "HS-38: BPTC Thiết Bị PCCC", "pagesLabel": "28 trang gốc", "file": "items/hs38.html"}, {"id": "hs39", "code": "HS-39", "title": "HS-39: BPTC Lắp Đặt Ống Ngầm", "pagesLabel": "31 trang gốc", "file": "items/hs39.html"}, {"id": "hs40", "code": "HS-40", "title": "HS-40: BPTC Thử Xì Đường Ống", "pagesLabel": "13 trang gốc", "file": "items/hs40.html"}, {"id": "hs41", "code": "HS-41", "title": "HS-41: BPTC Lắp Đặt Dán Nhãn", "pagesLabel": "22 trang gốc", "file": "items/hs41.html"}]}
    };

    const cbcEmbeddedState = {
      qaqc: { mounted: false, ready: false, groupId: 'qaqc-civil', dossierId: 'hs08' },
      narrative: { mounted: false, ready: false, groupId: 'nar-material', dossierId: 'hs06' },
      me: { mounted: false, ready: false, groupId: 'me-elec', dossierId: 'hs11' },
      ms: { mounted: false, ready: false, groupId: 'ms-structure', dossierId: 'ms_str' }
    };

    let _cmpOrgChartCache = { key: '', src: '' };

    function getCmpOrgCacheKey() {
      const of = (typeof appState !== 'undefined' && appState) ? appState.orgFile : null;
      if (!of) return '';
      return [
        typeof currentSlug !== 'undefined' ? currentSlug : '',
        of.type || '',
        of.name || '',
        of.refSlug || '',
        of.staticUrl || '',
        of.dataUrl ? of.dataUrl.length : 0,
        of.pdfBytes ? of.pdfBytes.byteLength : 0
      ].join('|');
    }

    async function ensureCmpOrgChartResolvedAsync() {
      if (typeof appState === 'undefined' || !appState || !appState.orgFile) return;
      const key = getCmpOrgCacheKey();
      if (!key || (_cmpOrgChartCache.key === key && _cmpOrgChartCache.src)) return;
      if (typeof resolveOrgChartPrintPages !== 'function') return;
      try {
        const pages = await resolveOrgChartPrintPages();
        if (pages && pages.length && pages[0] && pages[0].src) {
          let finalSrc = pages[0].src;
          // Chuyển blob: URL sang data:image/webp gọn nhẹ để iframe luôn hiển thị & in được 100%
          if (finalSrc.startsWith('blob:')) {
            try {
              const resp = await fetch(finalSrc);
              const blob = await resp.blob();
              finalSrc = await new Promise((res, rej) => {
                const fr = new FileReader();
                fr.onload = () => res(fr.result);
                fr.onerror = rej;
                fr.readAsDataURL(blob);
              });
            } catch (e) {}
          }
          _cmpOrgChartCache = { key, src: finalSrc };
          const st = cbcEmbeddedState && cbcEmbeddedState.narrative;
          if (st && st.mounted && st.dossierId === 'cmp') {
            syncDossierFramesMeta();
          }
        }
      } catch (e) {
        console.warn('[CMP Org Sync] Could not resolve org chart image:', e);
      }
    }

    function collectCmpSyncData() {
      const out = {
        orgPersonnel: [],
        orgChartImage: '',
        orgChartName: '',
        timeline: null,
        manpower: null,
        equipment: null
      };
      // 1) Phân hệ 1 — Mục 4: Trách nhiệm & Quyền hạn + Sơ đồ tổ chức gốc
      try {
        if (typeof appState !== 'undefined' && appState) {
          if (Array.isArray(appState.personnel)) {
            out.orgPersonnel = appState.personnel.map(p => ({
              id: p.id || '',
              title: (p.title || '').trim(),
              department: (p.department || '').trim(),
              name: (p.name || '').trim(),
              phone: (p.phone || '').trim(),
              isKey: !!p.isKey,
              jdFunc: (p.jdFunc || '').trim(),
              jdDuties: (p.jdDuties || '').trim(),
              jdAuth: (p.jdAuth || '').trim()
            })).filter(p => p.title || p.name);
          }
          const of = appState.orgFile;
          const cacheKey = getCmpOrgCacheKey();
          if (cacheKey && _cmpOrgChartCache.key === cacheKey && _cmpOrgChartCache.src) {
            out.orgChartImage = _cmpOrgChartCache.src;
            out.orgChartName = of ? (of.name || '') : '';
          } else if (of) {
            out.orgChartName = of.name || '';
            if (of.dataUrl && /^data:image\//i.test(of.dataUrl)) {
              out.orgChartImage = of.dataUrl;
            } else if (of.staticUrl && /\.(png|jpe?g|webp|svg)(\?.*)?$/i.test(of.staticUrl)) {
              out.orgChartImage = /^https?:|^data:|^blob:|^\//i.test(of.staticUrl) ? of.staticUrl : ('../' + of.staticUrl.replace(/^\.?\//, ''));
            }
          }
          if (!out.orgChartImage) {
            const orgImgEl = document.getElementById('org-chart-img') || document.querySelector('#org-preview-stage img');
            if (orgImgEl && orgImgEl.src && !orgImgEl.classList.contains('hidden') && /^data:image\/|^https?:|assets\/org\//i.test(orgImgEl.getAttribute('src') || '')) {
              const rawS = orgImgEl.getAttribute('src') || orgImgEl.src;
              out.orgChartImage = /^https?:|^data:|^blob:|^\//i.test(rawS) ? rawS : ('../' + rawS.replace(/^\.?\//, ''));
            } else {
              const orgCanvas = document.getElementById('org-pdf-canvas') || document.querySelector('#org-preview-stage canvas');
              if (orgCanvas && orgCanvas.width > 50 && orgCanvas.height > 50) {
                try { out.orgChartImage = orgCanvas.toDataURL('image/webp', 0.88); } catch (e) {}
              }
            }
          }
        }
      } catch (e) {}

      // 2) Phân hệ 2 — Mục 2: Tổng hợp Timeline (đồng bộ cho Mục II.1 Các mốc bàn giao & Mục VIII Tiến độ dự án)
      try {
        if (typeof getSyncedTimelineModel === 'function') {
          const mBi = getSyncedTimelineModel('bi');
          const mVi = getSyncedTimelineModel('vi');
          const mEn = getSyncedTimelineModel('en');
          const itemsBi = (mBi && Array.isArray(mBi.items)) ? mBi.items : [];
          if (itemsBi.length) {
            const fmtIso = (ms) => {
              const d = new Date(ms);
              return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            };
            const minMs = mBi.minMs || Math.min(...itemsBi.map(x => x.startMs));
            const maxMs = mBi.maxMs || Math.max(...itemsBi.map(x => x.endMs));
            out.timeline = {
              startDate: fmtIso(minMs),
              endDate: fmtIso(maxMs),
              totalDays: Math.max(1, Math.round((maxMs - minMs) / 86400000) + 1),
              periodCount: (mBi.periods || []).length,
              items: itemsBi.map((it, idx) => ({
                titleVi: (mVi.items && mVi.items[idx] ? mVi.items[idx].title : it.title) || '',
                titleEn: (mEn.items && mEn.items[idx] ? mEn.items[idx].title : '') || '',
                title: it.title || '',
                desc: it.desc || '',
                startDate: it.startDate || '',
                endDate: it.endDate || '',
                durDays: it.durDays || 1,
                color: it.color || '#0284c7',
                isHoliday: !!it.isHoliday,
                leftPct: Math.max(0, Math.min(98, ((it.startMs - minMs) / Math.max(1, maxMs - minMs)) * 100)),
                widthPct: Math.max(2, Math.min(100, ((Math.max(it.endMs, it.startMs + 86400000) - it.startMs) / Math.max(1, maxMs - minMs)) * 100))
              }))
            };
          }
        }
      } catch (e) {}

      // 3) Phân hệ 3 — Mục 1 (Nhân lực) & Mục 3 (Thiết bị)
      try {
        if (typeof state !== 'undefined' && state && typeof generatePeriods === 'function' && typeof computeMetrics === 'function') {
          const periods = generatePeriods();
          const metrics = computeMetrics(periods);
          const peakTotal = Math.max(0, ...(metrics.totalPerPeriod || [0]));
          const peakStaff = Math.max(0, ...(metrics.staffPerPeriod || [0]));
          const peakWorkers = Math.max(0, ...(metrics.workerPerPeriod || [0]));
          const peakIdx = (metrics.totalPerPeriod || []).indexOf(peakTotal);
          const peakPeriodLabel = (peakIdx >= 0 && periods[peakIdx]) ? `${periods[peakIdx].weekLabel} (${periods[peakIdx].dateLabel})` : '';

          let mpChartImg = '';
          try {
            const mpC = document.getElementById('manpowerChart');
            if (mpC && mpC.width > 100 && mpC.height > 60) mpChartImg = mpC.toDataURL('image/png');
          } catch (e) {}

          out.manpower = {
            peakTotal,
            peakStaff,
            peakWorkers,
            peakPeriodLabel,
            totalManDays: Math.round(metrics.totalManDays || 0),
            periodCount: periods.length,
            chartImg: mpChartImg,
            staffRoles: (state.staffRoles || []).map(r => ({
              name: r.name || '',
              nameEn: (typeof roleNameEn === 'function' ? roleNameEn(r) : (r.nameEn || '')) || '',
              group: r.group || '',
              peak: Math.max(0, ...(r.values || [0]).map(v => Number(v) || 0))
            })).filter(r => r.name),
            workerTrades: (state.workerTrades || []).map(r => ({
              name: r.name || '',
              nameEn: (typeof roleNameEn === 'function' ? roleNameEn(r) : (r.nameEn || '')) || '',
              peak: Math.max(0, ...(r.values || [0]).map(v => Number(v) || 0))
            })).filter(r => r.name)
          };

          let eqChartImg = '';
          try {
            const eqC = document.getElementById('equipmentHistogramChart');
            if (eqC && eqC.width > 100 && eqC.height > 60) eqChartImg = eqC.toDataURL('image/png');
          } catch (e) {}

          const eqList = Array.isArray(state.equipment) ? state.equipment : [];
          out.equipment = {
            totalTypes: eqList.length,
            peakUnits: Math.max(0, ...(metrics.equipPerPeriod || [0])),
            totalUnits: eqList.reduce((s, e) => s + (Number(e.qty) || 0), 0),
            chartImg: eqChartImg,
            items: eqList.map(eq => ({
              name: eq.name || '',
              nameEn: (typeof eqNameEn === 'function' ? eqNameEn(eq) : (eq.nameEn || '')) || '',
              category: (typeof catLabel === 'function' ? catLabel(eq.category) : (eq.category || '')) || '',
              qty: eq.qtyLabel || String(eq.qty || 1),
              startDate: eq.startDate || '',
              endDate: eq.endDate || ''
            }))
          };
        }
      } catch (e) {}

      return out;
    }

    function collectHostProjectMetaForDossiers() {
      const p = (typeof state !== 'undefined' && state && state.project) ? state.project : {};
      const orgLogos = (typeof appState !== 'undefined' && appState && appState.logos) ? appState.logos : {};
      const orgMeta = (typeof appState !== 'undefined' && appState && appState.meta) ? appState.meta : {};
      const dStr = p.startDate ? new Date(p.startDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase() : '';
      return {
        project: (p.name || orgMeta.project || 'DỰ ÁN NHÀ MÁY CHẾ BIẾN THỰC PHẨM TẠI TỈNH HƯNG YÊN').trim(),
        package: (p.package || p.packageName || orgMeta.package || '').trim(),
        client: (p.client || orgMeta.client || 'TH Group').trim(),
        location: (p.location || 'TỈNH HƯNG YÊN').trim(),
        date: dStr || orgMeta.date || '',
        clientLogo: p.clientLogo || orgLogos.client || '',
        tvgsLogo: orgLogos.tvgs || '',
        contractorLogo: p.contractorLogo || orgLogos.contractor || '',
        isAdmin: !!(typeof isAdmin !== 'undefined' && isAdmin),
        projectSlug: (typeof currentSlug !== 'undefined' && currentSlug) ? String(currentSlug) : '',
        cttData: (typeof state !== 'undefined' && state && state.cttDossierData) ? state.cttDossierData : null,
        sub01Data: (typeof state !== 'undefined' && state && state.sub01DossierData) ? state.sub01DossierData : null,
        eq01Data: (typeof state !== 'undefined' && state && state.eq01DossierData) ? state.eq01DossierData : null,
        cmpSync: collectCmpSyncData()
      };
    }

    const cbcSub01State = { mounted: false, ready: false };

    function pushStateToSub01Frame() {
      const subFrame = document.getElementById('narrativeSub01Frame');
      if (!subFrame || !subFrame.contentWindow) return;
      const meta = collectHostProjectMetaForDossiers();
      try {
        if (subFrame.contentWindow.cbcHostBridge && typeof subFrame.contentWindow.cbcHostBridge.syncHostMeta === 'function') {
          subFrame.contentWindow.cbcHostBridge.syncHostMeta(meta);
        } else {
          subFrame.contentWindow.postMessage({ type: 'cbc-host-sync', meta }, '*');
        }
      } catch (e) {}
    }

    function ensureSub01Mounted() {
      const subFrame = document.getElementById('narrativeSub01Frame');
      if (!subFrame) return;
      if (cbcSub01State.mounted) {
        pushStateToSub01Frame();
        return;
      }
      cbcSub01State.mounted = true;
      subFrame.addEventListener('load', function() {
        cbcSub01State.ready = true;
        pushStateToSub01Frame();
      }, { once: true });
      subFrame.src = 'dossiers/items/sub01.html';
    }


    const cbcEq01State = { mounted: false, ready: false };

    function pushStateToEq01Frame() {
      const eqFrame = document.getElementById('narrativeEq01Frame');
      if (!eqFrame || !eqFrame.contentWindow) return;
      const meta = collectHostProjectMetaForDossiers();
      try {
        if (eqFrame.contentWindow.cbcHostBridge && typeof eqFrame.contentWindow.cbcHostBridge.syncHostMeta === 'function') {
          eqFrame.contentWindow.cbcHostBridge.syncHostMeta(meta);
        } else {
          eqFrame.contentWindow.postMessage({ type: 'cbc-host-sync', meta }, '*');
        }
      } catch (e) {}
    }

    function ensureEq01Mounted() {
      const eqFrame = document.getElementById('narrativeEq01Frame');
      if (!eqFrame) return;
      if (cbcEq01State.mounted) {
        pushStateToEq01Frame();
        return;
      }
      cbcEq01State.mounted = true;
      eqFrame.addEventListener('load', function() {
        cbcEq01State.ready = true;
        pushStateToEq01Frame();
      }, { once: true });
      eqFrame.src = 'dossiers/items/eq01.html';
    }

    function pushStateToDossierFrame(mod) {
      const st = cbcEmbeddedState[mod];
      if (mod === 'narrative' && st && st.dossierId === 'sub01') {
        ensureSub01Mounted();
        return;
      }
      if (mod === 'narrative' && st && st.dossierId === 'eq01') {
        ensureEq01Mounted();
        return;
      }
      const frame = document.getElementById(mod + 'DossierFrame');
      if (!st || !frame || !frame.contentWindow) return;
      const meta = collectHostProjectMetaForDossiers();
      try {
        if (frame.contentWindow.cbcHostBridge) {
          frame.contentWindow.cbcHostBridge.syncHostMeta(meta);
          frame.contentWindow.cbcHostBridge.switchDossier(st.dossierId);
        } else {
          frame.contentWindow.postMessage({ type: 'cbc-host-sync', meta }, '*');
          frame.contentWindow.postMessage({ type: 'cbc-host-switch', dossierId: st.dossierId }, '*');
        }
        if (mod === 'narrative' && st.dossierId === 'cmp') {
          ensureCmpOrgChartResolvedAsync();
        }
      } catch (e) {}
    }

    function syncDossierFramesMeta() {
      ['qaqc', 'narrative', 'me', 'ms'].forEach(mod => {
        const st = cbcEmbeddedState[mod];
        if (!st || !st.mounted) return;
        const frame = document.getElementById(mod + 'DossierFrame');
        if (!frame || !frame.contentWindow) return;
        const meta = collectHostProjectMetaForDossiers();
        try {
          if (frame.contentWindow.cbcHostBridge) {
            frame.contentWindow.cbcHostBridge.syncHostMeta(meta);
          } else {
            frame.contentWindow.postMessage({ type: 'cbc-host-sync', meta }, '*');
          }
        } catch (e) {}
      });
      if (cbcSub01State.mounted) {
        pushStateToSub01Frame();
      }
      if (cbcEq01State.mounted) {
        pushStateToEq01Frame();
      }
    }

    function updateEmbeddedDossierChrome(mod) {
      const st = cbcEmbeddedState[mod];
      if (!st) return;
      const grp = CBC_EMBEDDED_GROUPS[st.groupId];
      if (!grp) return;

      // Update sidebar active button highlight
      document.querySelectorAll(`.cbc-emb-btn[data-embedded-mod="${mod}"]`).forEach(btn => {
        const active = btn.dataset.embeddedDossier === st.dossierId;
        const codeBadge = btn.querySelector('span:first-child');
        const subText = btn.querySelector('span:nth-child(2) span:nth-child(2)');
        if (active) {
          btn.className = 'cbc-emb-btn w-full text-left px-2.5 py-2 rounded-xl border transition flex items-start gap-2 bg-blue-600 text-white border-blue-600 shadow-sm';
          if (codeBadge) codeBadge.className = 'px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-white/20 text-white shrink-0 mt-0.5';
          if (subText) subText.className = 'block text-[10px] text-blue-100 truncate';
        } else {
          btn.className = 'cbc-emb-btn w-full text-left px-2.5 py-2 rounded-xl border transition flex items-start gap-2 bg-white text-slate-700 border-slate-200 hover:bg-slate-50';
          if (codeBadge) codeBadge.className = 'px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-slate-100 text-slate-700 shrink-0 mt-0.5';
          if (subText) subText.className = 'block text-[10px] text-slate-500 truncate';
        }
      });

      const badgeEl = document.getElementById(mod + 'EmbeddedGroupBadge');
      const titleEl = document.getElementById(mod + 'EmbeddedDossierTitle');
      const pillsEl = document.getElementById(mod + 'EmbeddedQuickPills');
      const activeItem = grp.dossiers.find(d => d.id === st.dossierId) || grp.dossiers[0];

      if (badgeEl) {
        badgeEl.textContent = grp.label;
        badgeEl.className = `px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${grp.badgeClass}`;
      }
      if (titleEl && activeItem) {
        titleEl.textContent = activeItem.title;
      }
      if (pillsEl) {
        pillsEl.innerHTML = grp.dossiers.map(d => {
          const on = d.id === st.dossierId;
          return `<button type="button" onclick="selectEmbeddedDossier('${mod}', '${st.groupId}', '${d.id}')" class="px-2.5 py-1 rounded-lg text-xs font-bold transition ${on ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">${d.code}</button>`;
        }).join('');
      }
      if (mod === 'me') {
        const allMe = [...(CBC_EMBEDDED_GROUPS['me-elec']?.dossiers || []), ...(CBC_EMBEDDED_GROUPS['me-mech']?.dossiers || [])];
        const idx = allMe.findIndex(d => d.id === st.dossierId);
        const cntEl = document.getElementById('meDossierCounter');
        if (cntEl && idx >= 0) cntEl.textContent = `${idx + 1} / ${allMe.length}`;
      }
    }

    function stepEmbeddedDossier(mod, delta) {
      if (mod !== 'me') return;
      const st = cbcEmbeddedState.me;
      const allMe = [
        ...(CBC_EMBEDDED_GROUPS['me-elec']?.dossiers || []).map(d => ({ ...d, groupId: 'me-elec' })),
        ...(CBC_EMBEDDED_GROUPS['me-mech']?.dossiers || []).map(d => ({ ...d, groupId: 'me-mech' }))
      ];
      if (!allMe.length) return;
      const curIdx = Math.max(0, allMe.findIndex(d => d.id === st.dossierId));
      const nextIdx = (curIdx + delta + allMe.length) % allMe.length;
      const next = allMe[nextIdx];
      selectEmbeddedDossier('me', next.groupId, next.id);
    }

    let _meGroupFilter = 'all';
    function setMeDossierGroupFilter(grp) {
      _meGroupFilter = grp || 'all';
      document.querySelectorAll('.me-grp-pill').forEach(btn => {
        const on = btn.dataset.meGrpFilter === _meGroupFilter;
        if (on) {
          btn.className = 'me-grp-pill px-2 py-1 rounded-lg text-[11px] font-bold bg-blue-600 text-white shadow-sm transition';
        } else if (btn.dataset.meGrpFilter === 'me-elec') {
          btn.className = 'me-grp-pill px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 transition';
        } else if (btn.dataset.meGrpFilter === 'me-mech') {
          btn.className = 'me-grp-pill px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition';
        } else {
          btn.className = 'me-grp-pill px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition';
        }
      });
      filterMeDossierSidebar();
    }

    function filterMeDossierSidebar() {
      const q = (document.getElementById('meDossierSearchInput')?.value || '').trim().toLowerCase();
      const elecWrap = document.getElementById('meGroupElecWrap');
      const mechWrap = document.getElementById('meGroupMechWrap');
      if (elecWrap) elecWrap.classList.toggle('hidden', _meGroupFilter === 'me-mech');
      if (mechWrap) mechWrap.classList.toggle('hidden', _meGroupFilter === 'me-elec');
      document.querySelectorAll('#me-left-sidebar .cbc-emb-btn[data-embedded-mod="me"]').forEach(btn => {
        const hay = (btn.dataset.meSearch || btn.textContent || '').toLowerCase();
        btn.classList.toggle('hidden', !!q && !hay.includes(q));
      });
    }

    function showEmbeddedDossierPane(mod) {
      const host = document.getElementById(mod + 'DossierHost');
      const up = document.getElementById(mod + 'UploadedHost');
      const printBtn = document.getElementById('btn' + mod.charAt(0).toUpperCase() + mod.slice(1) + 'PrintDossier');
      const dlBtn = document.getElementById('btn' + mod.charAt(0).toUpperCase() + mod.slice(1) + 'DownloadActive');
      if (host) { host.classList.remove('hidden'); host.classList.add('flex'); }
      if (up) { up.classList.add('hidden'); up.classList.remove('flex'); }
      if (printBtn) printBtn.classList.toggle('hidden', typeof isAdmin === 'undefined' || !isAdmin);
      if (dlBtn) dlBtn.classList.add('hidden');
      if (mod === 'qaqc') {
        const isoBtn = document.getElementById('btnQaqcIsoView');
        if (isoBtn) isoBtn.className = 'flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold transition shadow-sm';
      }
    }

    function showUploadedDocPane(mod) {
      const host = document.getElementById(mod + 'DossierHost');
      const up = document.getElementById(mod + 'UploadedHost');
      const printBtn = document.getElementById('btn' + mod.charAt(0).toUpperCase() + mod.slice(1) + 'PrintDossier');
      const dlBtn = document.getElementById('btn' + mod.charAt(0).toUpperCase() + mod.slice(1) + 'DownloadActive');
      if (host) { host.classList.add('hidden'); host.classList.remove('flex'); }
      if (up) { up.classList.remove('hidden'); up.classList.add('flex'); }
      if (printBtn) printBtn.classList.toggle('hidden', (mod !== 'qaqc' && mod !== 'me') || typeof isAdmin === 'undefined' || !isAdmin);
      if (dlBtn) dlBtn.classList.remove('hidden');
    }

    function ensureEmbeddedDossierMounted(mod) {
      const st = cbcEmbeddedState[mod];
      if (!st) return;
      updateEmbeddedDossierChrome(mod);
      if (st.mounted) {
        pushStateToDossierFrame(mod);
        return;
      }
      const frame = document.getElementById(mod + 'DossierFrame');
      if (!frame) return;
      st.mounted = true;
      frame.addEventListener('load', function() {
        st.ready = true;
        pushStateToDossierFrame(mod);
      }, { once: true });
      frame.src = 'dossiers/viewer.html?id=' + encodeURIComponent(st.dossierId) + '&embedded=1&v=10';
    }

    function selectEmbeddedDossier(mod, groupId, dossierId) {
      const st = cbcEmbeddedState[mod];
      if (!st) return;
      st.groupId = groupId;
      st.dossierId = dossierId;
      showEmbeddedDossierPane(mod);
      updateEmbeddedDossierChrome(mod);
      if (mod === 'narrative') {
        const mainF = document.getElementById('narrativeDossierFrame');
        const subF = document.getElementById('narrativeSub01Frame');
        const eqF = document.getElementById('narrativeEq01Frame');
        if (dossierId === 'sub01') {
          if (mainF) mainF.classList.add('hidden');
          if (eqF) eqF.classList.add('hidden');
          if (subF) subF.classList.remove('hidden');
          ensureSub01Mounted();
        } else if (dossierId === 'eq01') {
          if (mainF) mainF.classList.add('hidden');
          if (subF) subF.classList.add('hidden');
          if (eqF) eqF.classList.remove('hidden');
          ensureEq01Mounted();
        } else {
          if (subF) subF.classList.add('hidden');
          if (eqF) eqF.classList.add('hidden');
          if (mainF) mainF.classList.remove('hidden');
          if (!st.mounted) {
            ensureEmbeddedDossierMounted(mod);
          } else {
            pushStateToDossierFrame(mod);
          }
        }
      } else if (!st.mounted) {
        ensureEmbeddedDossierMounted(mod);
      } else {
        pushStateToDossierFrame(mod);
      }
      if (mod === 'narrative' && dossierId === 'ctt' && typeof loadCttFromCloud === 'function') {
        const targetSlug = (typeof currentSlug !== 'undefined' && currentSlug) ? currentSlug : '';
        if (targetSlug && window._cttCloudLoadedSlug !== targetSlug) {
          window._cttCloudLoadedSlug = targetSlug;
          loadCttFromCloud(targetSlug);
        }
      }
      // Close mobile sidebar if open
      const sb = document.getElementById(mod + '-left-sidebar');
      const bd = document.getElementById(mod + '-sidebar-backdrop');
      if (sb && !sb.classList.contains('-translate-x-full') && window.innerWidth < 1024) {
        sb.classList.add('-translate-x-full');
        if (bd) bd.classList.add('hidden');
      }
    }

    function printEmbeddedDossier(mod) {
      if (typeof isAdmin === 'undefined' || !isAdmin) {
        if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền in / xuất PDF hồ sơ này', true);
        return;
      }
      if (mod === 'qaqc' || mod === 'me' || mod === 'narrative') {
        const up = document.getElementById(mod + 'UploadedHost');
        if (up && !up.classList.contains('hidden')) {
          printDocModuleFile(mod);
          return;
        }
      }
      const st = cbcEmbeddedState[mod];
      if (mod === 'narrative' && st && st.dossierId === 'sub01') {
        const subFrame = document.getElementById('narrativeSub01Frame');
        if (!cbcSub01State.mounted || !subFrame || !subFrame.contentWindow) {
          if (typeof showToast === 'function') showToast('Đang tải hồ sơ SUB-01, vui lòng thử lại sau giây lát...', false);
          ensureSub01Mounted();
          return;
        }
        try {
          if (typeof subFrame.contentWindow.focus === 'function') subFrame.contentWindow.focus();
          if (subFrame.contentWindow.cbcHostBridge && typeof subFrame.contentWindow.cbcHostBridge.printActive === 'function') {
            subFrame.contentWindow.cbcHostBridge.printActive();
          } else {
            subFrame.contentWindow.print();
          }
        } catch (e) {
          if (typeof showToast === 'function') showToast('Hãy dùng nút In / Xuất PDF trực tiếp trên thanh công cụ hồ sơ SUB-01', false);
        }
        return;
      }
      if (mod === 'narrative' && st && st.dossierId === 'eq01') {
        const eqFrame = document.getElementById('narrativeEq01Frame');
        if (!cbcEq01State.mounted || !eqFrame || !eqFrame.contentWindow) {
          if (typeof showToast === 'function') showToast('Đang tải hồ sơ EQ-01, vui lòng thử lại sau giây lát...', false);
          ensureEq01Mounted();
          return;
        }
        try {
          if (typeof eqFrame.contentWindow.focus === 'function') eqFrame.contentWindow.focus();
          if (eqFrame.contentWindow.cbcHostBridge && typeof eqFrame.contentWindow.cbcHostBridge.printActive === 'function') {
            eqFrame.contentWindow.cbcHostBridge.printActive();
          } else {
            eqFrame.contentWindow.print();
          }
        } catch (e) {
          if (typeof showToast === 'function') showToast('Hãy dùng nút In / Xuất PDF trực tiếp trên thanh công cụ hồ sơ EQ-01', false);
        }
        return;
      }
      const frame = document.getElementById(mod + 'DossierFrame');
      if (!st || !st.mounted || !frame || !frame.contentWindow) {
        if (typeof showToast === 'function') showToast('Đang tải hồ sơ, vui lòng thử lại sau giây lát...', false);
        ensureEmbeddedDossierMounted(mod);
        return;
      }
      try {
        if (typeof frame.contentWindow.focus === 'function') frame.contentWindow.focus();
        if (frame.contentWindow.cbcHostBridge) {
          frame.contentWindow.cbcHostBridge.printActive();
        } else {
          frame.contentWindow.print();
        }
      } catch (e) {
        if (typeof showToast === 'function') showToast('Hãy dùng nút In / Xuất PDF trực tiếp trên thanh công cụ hồ sơ', false);
      }
    }


    function openQaqcIsoPane() {
      showUploadedDocPane('qaqc');
      if (typeof renderDocModule === 'function') renderDocModule('qaqc');
      // Highlight ISO button, un-highlight embedded dossier buttons in qaqc
      document.querySelectorAll('.cbc-emb-btn[data-embedded-mod="qaqc"]').forEach(btn => {
        btn.className = 'cbc-emb-btn w-full text-left px-2.5 py-2 rounded-xl border transition flex items-start gap-2 bg-white text-slate-700 border-slate-200 hover:bg-slate-50';
        const codeBadge = btn.querySelector('span:first-child');
        const subText = btn.querySelector('span:nth-child(2) span:nth-child(2)');
        if (codeBadge) codeBadge.className = 'px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-slate-100 text-slate-700 shrink-0 mt-0.5';
        if (subText) subText.className = 'block text-[10px] text-slate-500 truncate';
      });
      const isoBtn = document.getElementById('btnQaqcIsoView');
      if (isoBtn) {
        isoBtn.className = 'flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 border border-amber-500 text-white text-xs font-bold transition shadow-sm';
      }
      const sb = document.getElementById('qaqc-left-sidebar');
      const bd = document.getElementById('qaqc-sidebar-backdrop');
      if (sb && !sb.classList.contains('-translate-x-full') && window.innerWidth < 1024) {
        sb.classList.add('-translate-x-full');
        if (bd) bd.classList.add('hidden');
      }
    }

    function printActiveQaqcIso() { return printDocModuleFile('qaqc'); }
    async function printDocModuleFile(mod) {
      mod = mod || 'qaqc';
      if (typeof isAdmin === 'undefined' || !isAdmin) {
        if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền in / xuất PDF hồ sơ này', true);
        return;
      }
      const rt = (typeof docModRuntime !== 'undefined') ? docModRuntime[mod] : null;
      const arr = (typeof ensureDocModuleArray === 'function') ? ensureDocModuleArray(mod) : [];
      const activeFile = (rt && rt.activeId) ? arr.find(x => x.id === rt.activeId) : arr[0];
      if (!activeFile || !activeFile.dataUrl) {
        if (typeof showToast === 'function') showToast(mod === 'me' ? 'Chưa có file ảnh hoặc PDF Hồ sơ ME nào để in' : 'Chưa có file Chứng nhận ISO nào để in', true);
        return;
      }

      let container = document.getElementById('qaqcIsoPrintContainer');
      if (!container) {
        container = document.createElement('div');
        container.id = 'qaqcIsoPrintContainer';
        container.className = 'hidden';
        document.body.appendChild(container);
      }
      container.innerHTML = '';

      const kind = (typeof detectTempFileKind === 'function') ? detectTempFileKind(activeFile) : (/pdf/i.test(activeFile.mime || activeFile.name) ? 'pdf' : 'image');

      const isoBlobUrls = [];
      if (kind === 'image') {
        const pageDiv = document.createElement('div');
        pageDiv.className = 'iso-print-page';
        const img = document.createElement('img');
        img.src = activeFile.dataUrl;
        img.alt = activeFile.name || 'Chứng nhận ISO';
        pageDiv.appendChild(img);
        container.appendChild(pageDiv);
      } else if (kind === 'pdf' && typeof pdfjsLib !== 'undefined') {
        if (typeof showToast === 'function') showToast('Đang kết xuất PDF độ nét cao (350+ DPI lossless) để in...');
        try {
          const bytes = await fetchDataUrlAsUint8Array(activeFile.dataUrl);
          const pdfDoc = await pdfjsLib.getDocument({ data: bytes }).promise;
          const totalP = pdfDoc.numPages || 1;
          const targetLongSide = totalP > 12 ? 2800 : 4000;
          const maxArea = totalP > 12 ? 10000000 : 20000000;
          for (let p = 1; p <= totalP; p++) {
            const page = await pdfDoc.getPage(p);
            const baseVp = page.getViewport({ scale: 1 });
            const bw = Math.max(1, baseVp.width);
            const bh = Math.max(1, baseVp.height);
            let smartScale = Math.min(5.0, Math.max(1.4, targetLongSide / Math.max(bw, bh)));
            const estArea = (bw * smartScale) * (bh * smartScale);
            if (estArea > maxArea) smartScale *= Math.sqrt(maxArea / estArea);
            const vp = page.getViewport({ scale: smartScale });
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(vp.width));
            canvas.height = Math.max(1, Math.round(vp.height));
            const _ictx = canvas.getContext('2d', { alpha: false });
            _ictx.fillStyle = '#ffffff';
            _ictx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: _ictx, viewport: vp, intent: 'print' }).promise;
            const enc = await canvasToLosslessPrintUrl(canvas);
            if (enc.isBlob && enc.src) isoBlobUrls.push(enc.src);
            canvas.width = 0; canvas.height = 0;
            const pageDiv = document.createElement('div');
            pageDiv.className = 'iso-print-page';
            const img = document.createElement('img');
            img.decoding = 'sync';
            img.src = enc.src;
            img.alt = (activeFile.name || 'ISO') + ' - Trang ' + p;
            pageDiv.appendChild(img);
            container.appendChild(pageDiv);
          }
          try { if (typeof pdfDoc.destroy === 'function') await pdfDoc.destroy(); } catch (e) {}
        } catch (err) {
          isoBlobUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} });
          if (typeof showToast === 'function') showToast('Không thể kết xuất PDF để in: ' + (err.message || err), true);
          return;
        }
      } else {
        if (typeof showToast === 'function') showToast('Chỉ hỗ trợ in trực tiếp hình ảnh hoặc file PDF', true);
        return;
      }

      const prevMode = document.body.dataset.printMode || 'mob';
      document.body.dataset.printMode = 'iso';
      let dynPageStyle = document.getElementById('cbcDynamicIsoPageStyle');
      if (!dynPageStyle) {
        dynPageStyle = document.createElement('style');
        dynPageStyle.id = 'cbcDynamicIsoPageStyle';
        document.head.appendChild(dynPageStyle);
      }
      dynPageStyle.textContent = '@media print { @page { size: A4 portrait !important; margin: 8mm !important; } }';
      const restore = () => {
        document.body.dataset.printMode = prevMode;
        container.innerHTML = '';
        const stEl = document.getElementById('cbcDynamicIsoPageStyle');
        if (stEl) stEl.remove();
        setTimeout(() => isoBlobUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} }), 1500);
        window.removeEventListener('afterprint', restore);
      };
      await preloadAndDecodePrintImages(container);
      window.addEventListener('afterprint', restore);
      requestAnimationFrame(() => setTimeout(() => window.print(), 120));
    }


    function openTempLinkModal() {
      if (typeof isAdmin === 'undefined' || !isAdmin) {
        if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền thêm đường link', true);
        return;
      }
      const m = document.getElementById('tempLinkModal');
      if (!m) return;
      const u = document.getElementById('tempLinkUrlInput');
      const t = document.getElementById('tempLinkTitleInput');
      const n = document.getElementById('tempLinkNoteInput');
      if (u) u.value = '';
      if (t) t.value = '';
      if (n) n.value = '';
      m.classList.remove('hidden');
      if (window.lucide && typeof lucide.createIcons === 'function') lucide.createIcons();
      setTimeout(() => { if (u) u.focus(); }, 40);
    }

    function closeTempLinkModal() {
      const m = document.getElementById('tempLinkModal');
      if (m) m.classList.add('hidden');
    }

    function getTempLinkEmbedInfo(rawUrl) {
      const url = String(rawUrl || '').trim();
      if (!url) return { type: 'none', src: '', badge: 'LINK' };
      if (/\.(png|jpe?g|webp|gif|svg|bmp)(\?.*)?$/i.test(url)) {
        return { type: 'image', src: url, badge: 'IMAGE LINK' };
      }
      const gdriveFile = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i)
        || url.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
      if (gdriveFile) {
        return { type: 'iframe', src: `https://drive.google.com/file/d/${gdriveFile[1]}/preview`, badge: 'GOOGLE DRIVE' };
      }
      const gdocs = url.match(/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/i);
      if (gdocs) {
        return { type: 'iframe', src: `https://docs.google.com/${gdocs[1]}/d/${gdocs[2]}/preview`, badge: gdocs[1] === 'spreadsheets' ? 'GOOGLE SHEETS' : 'GOOGLE DOCS' };
      }
      const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
      if (yt) {
        return { type: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}`, badge: 'YOUTUBE' };
      }
      if (/\.pdf(\?.*|#.*)?$/i.test(url)) {
        return { type: 'pdf-link', src: url, badge: 'PDF LINK' };
      }
      return { type: 'iframe', src: url, badge: 'WEB LINK' };
    }

    function copyTempLinkUrl(url) {
      if (!url) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          if (typeof showToast === 'function') showToast('Đã sao chép đường link');
        }).catch(() => {});
      }
    }

    function saveTempLinkItem(e) {
      if (e) e.preventDefault();
      if (typeof isAdmin === 'undefined' || !isAdmin) {
        if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền lưu đường link', true);
        return;
      }
      let url = (document.getElementById('tempLinkUrlInput')?.value || '').trim();
      let title = (document.getElementById('tempLinkTitleInput')?.value || '').trim();
      const note = (document.getElementById('tempLinkNoteInput')?.value || '').trim();
      url = sanitizeHttpUrl(url);
      if (!url) {
        if (typeof showToast === 'function') showToast('Đường link không hợp lệ — chỉ chấp nhận http:// hoặc https://', true);
        return;
      }
      if (!title) {
        try {
          const u = new URL(url);
          title = (u.hostname.replace(/^www\./, '') + (u.pathname && u.pathname !== '/' ? u.pathname : '')).slice(0, 64);
        } catch (err) {
          title = url.slice(0, 64);
        }
      }
      const arr = ensureTempDrawingsArray();
      const item = {
        id: 'tl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        kind: 'link',
        name: title,
        url: url,
        note: note,
        mime: 'text/uri-list',
        size: 0,
        uploadedAt: new Date().toLocaleString('vi-VN')
      };
      arr.unshift(item);
      activeTempFileId = item.id;
      if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (err) {}
      if (typeof renderTempDrawings === 'function') renderTempDrawings();
      closeTempLinkModal();
      if (typeof showToast === 'function') showToast('Đã thêm đường link vào Công tác tạm');
    }

    function openScheduleLinkModal() {
      if (typeof isAdmin === 'undefined' || !isAdmin) {
        if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền thêm đường link tiến độ', true);
        return;
      }
      const m = document.getElementById('scheduleLinkModal');
      if (!m) return;
      const u = document.getElementById('scheduleLinkUrlInput');
      const t = document.getElementById('scheduleLinkTitleInput');
      const n = document.getElementById('scheduleLinkNoteInput');
      if (u) u.value = '';
      if (t) t.value = '';
      if (n) n.value = '';
      m.classList.remove('hidden');
      if (window.lucide && typeof lucide.createIcons === 'function') lucide.createIcons();
      setTimeout(() => { if (u) u.focus(); }, 40);
    }

    function closeScheduleLinkModal() {
      const m = document.getElementById('scheduleLinkModal');
      if (m) m.classList.add('hidden');
    }

    function saveScheduleLinkItem(e) {
      if (e) e.preventDefault();
      if (typeof isAdmin === 'undefined' || !isAdmin) {
        if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền lưu đường link tiến độ', true);
        return;
      }
      let url = (document.getElementById('scheduleLinkUrlInput')?.value || '').trim();
      let title = (document.getElementById('scheduleLinkTitleInput')?.value || '').trim();
      const note = (document.getElementById('scheduleLinkNoteInput')?.value || '').trim();
      url = sanitizeHttpUrl(url);
      if (!url) {
        if (typeof showToast === 'function') showToast('Đường link không hợp lệ — chỉ chấp nhận http:// hoặc https://', true);
        return;
      }
      if (!title) {
        try {
          const u = new URL(url);
          const lastSeg = decodeURIComponent((u.pathname || '').split('/').filter(Boolean).pop() || '');
          title = (lastSeg && /\.pdf$/i.test(lastSeg))
            ? lastSeg.slice(0, 72)
            : (u.hostname.replace(/^www\./, '') + (u.pathname && u.pathname !== '/' ? u.pathname : '')).slice(0, 64);
        } catch (err) {
          title = url.slice(0, 64);
        }
      }
      const arr = ensureScheduleFilesArray();
      const item = {
        id: 'sl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        kind: 'link',
        name: title,
        url: url,
        note: note,
        mime: 'text/uri-list',
        size: 0,
        uploadedAt: new Date().toLocaleString('vi-VN')
      };
      arr.unshift(item);
      if (typeof sortScheduleFilesByPriority === 'function') {
        state.scheduleFiles = sortScheduleFilesByPriority(arr);
      }
      activeScheduleFileId = item.id;
      if (typeof saveStateLocal === 'function') try { saveStateLocal(); } catch (err) {}
      if (typeof renderScheduleFiles === 'function') renderScheduleFiles();
      closeScheduleLinkModal();
      if (typeof showToast === 'function') showToast('Đã gắn đường link tiến độ (0 byte Egress Supabase)');
    }


    // =========================================================================
    // P1 HARDENING: STRICT URL SANITIZER + INDEXEDDB PERSISTENCE + QUOTA GUARD
    // =========================================================================

    function getTempLinkSandboxAttr(rawUrl) {
      try {
        const host = new URL(String(rawUrl || '')).hostname.toLowerCase();
        const trusted = /(^|\.)(drive\.google\.com|docs\.google\.com|youtube\.com|youtu\.be)$/.test(host);
        return trusted
          ? 'allow-scripts allow-same-origin allow-forms allow-popups allow-presentation'
          : 'allow-scripts allow-forms allow-popups';
      } catch (e) {
        return 'allow-scripts allow-forms allow-popups';
      }
    }

    function sanitizeHttpUrl(raw) {
      let s = String(raw || '').trim();
      if (!s) return '';
      if (/^(javascript|data|vbscript|file):/i.test(s)) return '';
      if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
      try {
        const u = new URL(s);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
        return u.href;
      } catch (e) {
        return '';
      }
    }

    // Wrap localStorage.setItem safely to handle QuotaExceededError without crashing
    (function wrapLocalStorageQuota() {
      try {
        const proto = Storage.prototype;
        if (proto && !proto._cbcQuotaWrapped) {
          const origSet = proto.setItem;
          proto.setItem = function(k, v) {
            try {
              return origSet.call(this, k, v);
            } catch (err) {
              if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
                console.warn('[CBC] localStorage quota exceeded for key:', k);
                if (typeof showToast === 'function') {
                  showToast('Bộ nhớ trình duyệt đã đầy cục bộ — dữ liệu file lớn đã được lưu vào IndexedDB.', false);
                }
                return;
              }
              throw err;
            }
          };
          proto._cbcQuotaWrapped = true;
        }
      } catch (e) {}
    })();

    const CBC_FILES_IDB_NAME = 'cbc_project_files_idb_v1';
    const CBC_FILES_IDB_STORE = 'project_files';

    function openCbcFilesDb() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) { reject(new Error('No IndexedDB')); return; }
        const req = indexedDB.open(CBC_FILES_IDB_NAME, 1);
        req.onupgradeneeded = function(ev) {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(CBC_FILES_IDB_STORE)) {
            db.createObjectStore(CBC_FILES_IDB_STORE);
          }
        };
        req.onsuccess = function() { resolve(req.result); };
        req.onerror = function() { reject(req.error); };
      });
    }

    function getCbcFilesSlugKey() {
      try {
        if (typeof currentSlug !== 'undefined' && currentSlug) return 'files_' + currentSlug;
        if (typeof URL_SLUG !== 'undefined' && URL_SLUG) return 'files_' + URL_SLUG;
      } catch (e) {}
      return 'files_default';
    }

    async function saveStateLocal() {
      try {
        if (typeof state === 'undefined' || !state) return;
        const payload = {
          savedAt: Date.now(),
          tempDrawings: Array.isArray(state.tempDrawings) ? state.tempDrawings : [],
          bptcLinks: Array.isArray(state.bptcLinks) ? state.bptcLinks : [],
          qaqcFiles: Array.isArray(state.qaqcFiles) ? state.qaqcFiles : [],
          narrativeFiles: Array.isArray(state.narrativeFiles) ? state.narrativeFiles : [],
          meFiles: Array.isArray(state.meFiles) ? state.meFiles : [],
          scheduleFiles: Array.isArray(state.scheduleFiles) ? state.scheduleFiles.filter(x => x && !x.isStaticVercel) : [],
          cttDossierData: (state.cttDossierData && typeof state.cttDossierData === 'object') ? state.cttDossierData : null
        };
        const db = await openCbcFilesDb();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(CBC_FILES_IDB_STORE, 'readwrite');
          tx.objectStore(CBC_FILES_IDB_STORE).put(payload, getCbcFilesSlugKey());
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } catch (e) {
        console.warn('[CBC] IndexedDB save skipped:', e && e.message);
      }
    }

    async function hydrateStateFilesFromIDB() {
      try {
        if (typeof state === 'undefined' || !state) return;
        const db = await openCbcFilesDb();
        const saved = await new Promise((resolve, reject) => {
          const tx = db.transaction(CBC_FILES_IDB_STORE, 'readonly');
          const req = tx.objectStore(CBC_FILES_IDB_STORE).get(getCbcFilesSlugKey());
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
        if (!saved) return;
        let restoredAny = false;
        ['tempDrawings', 'bptcLinks', 'qaqcFiles', 'narrativeFiles', 'meFiles', 'scheduleFiles'].forEach(k => {
          if (Array.isArray(saved[k]) && saved[k].length > 0 && (!Array.isArray(state[k]) || state[k].length === 0)) {
            state[k] = saved[k];
            restoredAny = true;
          }
        });
        if (saved.cttDossierData && typeof saved.cttDossierData === 'object' && !state.cttDossierData) {
          state.cttDossierData = saved.cttDossierData;
          if (typeof syncDossierFramesMeta === 'function') syncDossierFramesMeta();
        }
        if (restoredAny) {
          if (typeof renderTempDrawings === 'function') renderTempDrawings();
          if (typeof renderBptcLinks === 'function') renderBptcLinks();
          if (typeof renderDocModule === 'function') {
            renderDocModule('qaqc');
            renderDocModule('narrative');
            renderDocModule('me');
          }
          if (typeof renderScheduleFiles === 'function') renderScheduleFiles();
        }
      } catch (e) {
        console.warn('[CBC] IndexedDB hydrate skipped:', e && e.message);
      }
    }

    window.addEventListener('DOMContentLoaded', () => {
      setTimeout(() => { if (typeof switchActiveModule === 'function' && activeModule === 'org') switchActiveModule('org'); hydrateStateFilesFromIDB(); }, 450);
    });


    function setMeCategory(cat) {
      if (typeof docModRuntime !== 'undefined' && docModRuntime.me) {
        docModRuntime.me.cat = cat || 'all';
      }
      document.querySelectorAll('.me-cat-btn').forEach(btn => {
        const on = btn.dataset.meCat === (cat || 'all');
        btn.className = on
          ? 'me-cat-btn px-2 py-1.5 rounded-xl text-[11px] font-bold bg-blue-600 text-white shadow-sm transition'
          : 'me-cat-btn px-2 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition';
      });
      if (typeof renderDocModule === 'function') renderDocModule('me');
    }

    function openMeLinkModal() {
      if (typeof isAdmin === 'undefined' || !isAdmin) {
        if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền thêm đường link Hồ sơ ME', true);
        return;
      }
      const m = document.getElementById('meLinkModal');
      if (!m) return;
      ['meLinkUrlInput', 'meLinkTitleInput', 'meLinkNoteInput'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      m.classList.remove('hidden');
      if (window.lucide && typeof lucide.createIcons === 'function') lucide.createIcons();
      setTimeout(() => document.getElementById('meLinkUrlInput')?.focus(), 40);
    }

    function closeMeLinkModal() {
      const m = document.getElementById('meLinkModal');
      if (m) m.classList.add('hidden');
    }

    function saveMeLinkItem(e) {
      if (e) e.preventDefault();
      if (typeof isAdmin === 'undefined' || !isAdmin) {
        if (typeof showToast === 'function') showToast('Chỉ Admin mới có quyền lưu đường link Hồ sơ ME', true);
        return;
      }
      const rawUrl = (document.getElementById('meLinkUrlInput')?.value || '').trim();
      const url = sanitizeHttpUrl(rawUrl);
      if (!url) {
        if (typeof showToast === 'function') showToast('Đường link không hợp lệ — chỉ chấp nhận http:// hoặc https://', true);
        return;
      }
      let title = (document.getElementById('meLinkTitleInput')?.value || '').trim();
      if (!title) {
        try {
          const u = new URL(url);
          title = (u.hostname.replace(/^www\./, '') + (u.pathname && u.pathname !== '/' ? u.pathname : '')).slice(0, 64);
        } catch (err) {
          title = url.slice(0, 64);
        }
      }
      const cat = document.getElementById('meLinkCatSelect')?.value || 'electrical';
      const note = (document.getElementById('meLinkNoteInput')?.value || '').trim();
      const arr = ensureDocModuleArray('me');
      const item = {
        id: 'me_link_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        kind: 'link',
        name: title,
        url,
        note,
        category: cat,
        mime: 'text/uri-list',
        size: 0,
        uploadedAt: new Date().toLocaleString('vi-VN')
      };
      arr.unshift(item);
      if (typeof docModRuntime !== 'undefined' && docModRuntime.me) {
        docModRuntime.me.activeId = item.id;
        docModRuntime.me.cat = 'all';
      }
      if (typeof saveStateLocal === 'function') saveStateLocal();
      setMeCategory('all');
      if (typeof showUploadedDocPane === 'function') showUploadedDocPane('me');
      closeMeLinkModal();
      if (typeof showToast === 'function') showToast('Đã thêm đường link vào Hồ sơ ME');
    }


    function toggleAxThemeMenu(e) {
      if (e) e.stopPropagation();
      if (typeof isAdmin === 'undefined' || !isAdmin) return;
      const menu = document.getElementById('axThemeMenu');
      if (menu) menu.classList.toggle('hidden');
    }
    function closeAxThemeMenu() {
      const menu = document.getElementById('axThemeMenu');
      if (menu) menu.classList.add('hidden');
    }
    document.addEventListener('click', function(e) {
      const wrap = document.getElementById('axThemeDropdownWrap');
      if (wrap && !wrap.contains(e.target)) closeAxThemeMenu();
    });

    window.addEventListener('message', function(ev) {
      const d = ev && ev.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'cbc-ctt-state-changed' && d.cttState && typeof d.cttState === 'object') {
        if (typeof state !== 'undefined' && state) {
          state.cttDossierData = d.cttState;
          if (typeof saveStateLocal === 'function') saveStateLocal();
        }
        return;
      }
      if (d.type === 'cbc-ctt-request-cloud-save') {
        if (d.cttState && typeof state !== 'undefined' && state) {
          state.cttDossierData = d.cttState;
          if (typeof saveStateLocal === 'function') saveStateLocal();
        }
        if (typeof saveCttToCloud === 'function') {
          saveCttToCloud(currentSlug, d.cttState || null, true);
        }
        return;
      }
      if (d.type === 'cbc-sub01-state-changed' && d.sub01State && typeof d.sub01State === 'object') {
        if (typeof state !== 'undefined' && state) {
          state.sub01DossierData = d.sub01State;
          if (typeof saveStateLocal === 'function') saveStateLocal();
        }
        return;
      }
      if (d.type === 'cbc-eq01-state-changed' && d.eq01State && typeof d.eq01State === 'object') {
        if (typeof state !== 'undefined' && state) {
          state.eq01DossierData = d.eq01State;
          if (typeof saveStateLocal === 'function') saveStateLocal();
        }
        return;
      }
      if (d.type !== 'cbc-dossier-ready') return;
      if (d.frameName === 'qaqcDossierFrame') {
        cbcEmbeddedState.qaqc.ready = true;
        pushStateToDossierFrame('qaqc');
      } else if (d.frameName === 'narrativeDossierFrame') {
        cbcEmbeddedState.narrative.ready = true;
        pushStateToDossierFrame('narrative');
      } else if (d.frameName === 'narrativeSub01Frame') {
        cbcSub01State.ready = true;
        pushStateToSub01Frame();
      } else if (d.frameName === 'narrativeEq01Frame') {
        cbcEq01State.ready = true;
        pushStateToEq01Frame();
      } else if (d.frameName === 'meDossierFrame') {
        cbcEmbeddedState.me.ready = true;
        pushStateToDossierFrame('me');
      } else if (d.frameName === 'msDossierFrame') {
        cbcEmbeddedState.ms.ready = true;
        pushStateToDossierFrame('ms');
      }
    });
