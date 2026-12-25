(function() {

  const SHARED_ASSETS = { cbcLogo: "assets/cbcLogo.webp", coverArch: "assets/coverArch.webp", jakobLogo: "assets/jakobLogo.webp", isoBadge: "assets/isoBadge.webp" };
  document.querySelectorAll('[data-asset]').forEach(el => {
    const uri = SHARED_ASSETS[el.dataset.asset];
    if (!uri) return;
    if (el.tagName.toLowerCase() === 'image') el.setAttribute('href', uri);
    else el.src = uri;
  });

  const DOSSIERS = {
    hs01: {
      code: "HS-01",
      shortTitle: "HS-01: Bảo Hành & Bảo Trì Xây Dựng",
      pagesLabel: "18 trang gốc",
      tocHeading: "Mục lục · HS-01",
      storageKey: "cbc_jakob_phase2_inspection_v1",
      items: [{"id": "m1", "ref": "sec-4-1-a-1", "group_vi": "Kết cấu", "group_en": "Structure", "item_vi": "Kiểm tra thường xuyên & định kỳ kết cấu công trình", "item_en": "Routine & periodic structural inspection", "cycle_key": "3m", "cycle_vi": "Định kỳ 3 tháng", "cycle_en": "Every 3 months", "note_vi": "Phân loại cấu kiện thấy được / che khuất / khó tiếp cận", "note_en": "Classify visible / concealed / hard-to-access components"}, {"id": "m2", "ref": "sec-4-1-b", "group_vi": "Kết cấu", "group_en": "Structure", "item_vi": "Khảo sát sơ bộ nền móng & kết cấu", "item_en": "Preliminary foundation & structure survey", "cycle_key": "3m", "cycle_vi": "Định kỳ 3 tháng", "cycle_en": "Every 3 months", "note_vi": "Thu thập hồ sơ, ghi nhận hư hỏng đặc trưng, sơ đồ làm việc", "note_en": "Collect docs, record typical damages, working diagram"}, {"id": "m3", "ref": "sec-4-1-b", "group_vi": "Kết cấu", "group_en": "Structure", "item_vi": "Khảo sát chi tiết nền móng & kết cấu", "item_en": "Detailed foundation & structure survey", "cycle_key": "12m", "cycle_vi": "Định kỳ 12 tháng", "cycle_en": "Every 12 months", "note_vi": "Đánh giá biến dạng, vết nứt, thông số kỹ thuật kết cấu", "note_en": "Evaluate deformation, cracks, structural parameters"}, {"id": "m4", "ref": "sec-4-2-a-paint", "group_vi": "Kiến trúc bao che", "group_en": "Enclosure", "item_vi": "Sơn nước ngoại thất", "item_en": "Exterior painting work", "cycle_key": "6m", "cycle_vi": "Định kỳ 6 tháng", "cycle_en": "Every 6 months", "note_vi": "Kiểm tra co ngót, rạn nứt, nấm mốc; dùng sơn chống kiềm/nhiệt", "note_en": "Check shrinkage, cracking, mold; anti-alkaline/heat paint"}, {"id": "m5", "ref": "sec-4-2-a-steel", "group_vi": "Kiến trúc bao che", "group_en": "Enclosure", "item_vi": "Kết cấu thép (lan can, mái đón, bảng hiệu)", "item_en": "Steel structures (railings, canopies, signs)", "cycle_key": "6m", "cycle_vi": "Định kỳ 6 tháng", "cycle_en": "Every 6 months", "note_vi": "Kiểm tra trầy sơn chống gỉ, gỉ sét, bong rộp, vết nứt", "note_en": "Check anti-rust coat, oxidation/rust, blistering, cracks"}, {"id": "m6", "ref": "sec-4-2-a-doors", "group_vi": "Kiến trúc bao che", "group_en": "Enclosure", "item_vi": "Cửa sắt kính, nhôm kính, tay vịn sắt/inox", "item_en": "Glass/aluminum doors & steel/inox handrails", "cycle_key": "6m", "cycle_vi": "Định kỳ 6 tháng & Hằng năm", "cycle_en": "Every 6 months & Annually", "note_vi": "6 tháng đánh giá chung; hằng năm kiểm tra vít, joint & bơm keo", "note_en": "6-mo review; annual check of screws, joints & re-sealant"}, {"id": "m7", "ref": "sec-4-2-b-plaster", "group_vi": "Hoàn thiện nội thất", "group_en": "Interior Finishes", "item_vi": "Tô trát tường, dầm & láng nền, sàn", "item_en": "Wall/beam plastering & floor screeding", "cycle_key": "3m", "cycle_vi": "Định kỳ 3 tháng & Trước mùa mưa", "cycle_en": "Every 3 months & Pre-rainy", "note_vi": "Kiểm tra nứt chân chim/nứt lớn; kiểm tra láng mái/sê nô trước mùa mưa", "note_en": "Check hairline/large cracks; inspect rooftop screed pre-rainy"}, {"id": "m8", "ref": "sec-4-2-b-tiling", "group_vi": "Hoàn thiện nội thất", "group_en": "Interior Finishes", "item_vi": "Ốp lát gạch, đá (nền & tường trên cao)", "item_en": "Floor tiling & high-elevation wall cladding", "cycle_key": "3m", "cycle_vi": "Định kỳ 3 tháng (Bám dính 6 tháng)", "cycle_en": "Every 3 months (Adhesion 6m)", "note_vi": "Gõ búa gỗ kiểm tra bong rộp, kiểm tra pát liên kết & joint", "note_en": "Tap test for hollowness, check clips/mortar & grout lines"}, {"id": "m9", "ref": "sec-4-2-b-gypsum", "group_vi": "Hoàn thiện nội thất", "group_en": "Interior Finishes", "item_vi": "Trần thạch cao", "item_en": "Gypsum ceiling work", "cycle_key": "3m", "cycle_vi": "Định kỳ 3 tháng & Đầu mùa mưa", "cycle_en": "Every 3 months & Early rainy", "note_vi": "Kỵ nước, kiểm tra thấm dột đầu mùa mưa; tuổi thọ tấm trần >7 năm", "note_en": "Prevent water contact, check seepage; lifespan >7 years"}, {"id": "m10", "ref": "sec-4-2-b-paint", "group_vi": "Hoàn thiện nội thất", "group_en": "Interior Finishes", "item_vi": "Sơn nước nội thất", "item_en": "Interior painting work", "cycle_key": "3m", "cycle_vi": "Định kỳ 3 tháng", "cycle_en": "Every 3 months", "note_vi": "Giữ khô thoáng, tránh ẩm & nhiệt >50°C; lưu giữ mã sơn hoàn công", "note_en": "Keep dry/ventilated, avoid >50°C; keep as-built paint codes"}, {"id": "m11", "ref": "sec-4-2-b-alu-wood", "group_vi": "Hoàn thiện nội thất", "group_en": "Interior Finishes", "item_vi": "Khung nhôm vách kính, cửa gỗ & tay vịn gỗ", "item_en": "Aluminum glass walls, wooden doors/handrails", "cycle_key": "3m", "cycle_vi": "Định kỳ 3 tháng & Trước mưa/Sau bão", "cycle_en": "Every 3 months & Pre-rain/Post-storm", "note_vi": "Kiểm tra ron/silicon sau bão; tra dầu bản lề cửa gỗ mỗi 3 tháng", "note_en": "Check gaskets/silicone post-storm; oil wooden hinges every 3m"}, {"id": "m12", "ref": "sec-4-3-a", "group_vi": "Hạ tầng kỹ thuật", "group_en": "Infrastructure", "item_vi": "Hệ thống giao thông nội bộ xung quanh công trình", "item_en": "Internal traffic system around building", "cycle_key": "6m", "cycle_vi": "Định kỳ 6 tháng", "cycle_en": "Every 6 months", "note_vi": "Đảm bảo thoát nước, xử lý nứt bề mặt, khảo sát nếu sụp lún", "note_en": "Ensure drainage, seal cracks, survey any settlement"}, {"id": "m13", "ref": "sec-4-3-b", "group_vi": "Hạ tầng kỹ thuật", "group_en": "Infrastructure", "item_vi": "Hệ thống cống thoát nước & Hố ga", "item_en": "Drainage system & manholes", "cycle_key": "6m", "cycle_vi": "Định kỳ 6 tháng & Trước mùa mưa", "cycle_en": "Every 6 months & Pre-rainy", "note_vi": "Không che chắn hố ga; mở nắp nạo vét rác/bùn trước mỗi mùa mưa", "note_en": "Keep manholes clear; open & clean mud/trash pre-rainy season"}]
    },
    hs02: {
      code: "HS-02",
      shortTitle: "HS-02: Vận Hành & Bảo Trì Cơ Điện (M&E)",
      pagesLabel: "48 trang gốc",
      tocHeading: "Mục lục · HS-02",
      hasMatrix: true,
      storageKey: "cbc_jakob_phase2_me_inspection_v1",
      items: [{"id": "me-01", "group_vi": "Hệ thống Điện", "group_en": "Electrical", "item_vi": "Trạm biến áp (Kiểm tra định kỳ / Kỹ thuật / Tiểu tu – Đại tu)", "item_en": "Substation (Monthly / 12-Month Technical / Minor & Major Overhaul)", "desc_vi": "Kiểm tra máy biến áp 1 tháng/lần; thí nghiệm kỹ thuật 12 tháng/lần; tiểu tu 1 năm/lần, đại tu 10 năm/lần.", "desc_en": "Monthly visual & load check; 12-month technical testing; annual minor overhaul, 10-year major overhaul.", "cycle_vi": "1 tháng · 12 tháng · 10 năm", "cycle_en": "Monthly · Yearly · 10 Yrs", "cycle_key": "1m"}, {"id": "me-02", "group_vi": "Hệ thống Điện", "group_en": "Electrical", "item_vi": "Bảng điện hạ thế & Thiết bị đóng cắt (ACB, MCCB, tủ điện)", "item_en": "Low-Voltage Switchboards & Switchgear (ACB, MCCB, Panels)", "desc_vi": "Kiểm tra vỏ tủ, tiếng ồn, nhiệt độ, đo tải hàng tháng; siết đầu nối 6 tháng; vệ sinh tổng thể hàng năm.", "desc_en": "Monthly cabinet, noise, temperature & load check; 6-month terminal tightening; annual full cleaning.", "cycle_vi": "Hàng tháng · 6 tháng · Hàng năm", "cycle_en": "Monthly · 6M · Yearly", "cycle_key": "1m"}, {"id": "me-03", "group_vi": "Hệ thống Điện", "group_en": "Electrical", "item_vi": "Thanh dẫn điện (Busbar) & Hệ thống cáp điện", "item_en": "Busbar Trunking & Electrical Cable System", "desc_vi": "Kiểm tra vỏ ngoài, khớp nối, máng cáp hàng tháng; siết chặt tiếp điểm, đo cách điện 6 tháng & hàng năm.", "desc_en": "Monthly visual & tray check; 6-month & annual joint tightening and insulation testing.", "cycle_vi": "Hàng tháng · 6 tháng · Hàng năm", "cycle_en": "Monthly · 6M · Yearly", "cycle_key": "1m"}, {"id": "me-04", "group_vi": "Hệ thống Điện", "group_en": "Electrical", "item_vi": "Máy phát điện dự phòng & Hệ thống cấp dầu", "item_en": "Backup Power Generator & Fuel Supply System", "desc_vi": "Chạy thử & kiểm tra dầu, nước làm mát hàng tháng; bảo trì 6 tháng/250h, 1 năm/500h, trung tu 2.000h, đại tu 6.000h.", "desc_en": "Monthly test run, oil & coolant check; 6M/250h, 1Y/500h, 2,000h & 6,000h scheduled overhauls.", "cycle_vi": "Hàng tháng · 6 tháng/250h · 1 năm/500h", "cycle_en": "Monthly · 250h · 500h", "cycle_key": "1m"}, {"id": "me-05", "group_vi": "Hệ thống Điện", "group_en": "Electrical", "item_vi": "Hệ thống chiếu sáng & Đèn sự cố / Exit", "item_en": "Lighting & Emergency / Exit Lighting System", "desc_vi": "Kiểm tra hàng tháng; 6 tháng kiểm tra xả pin đèn khẩn cấp (≥2 giờ) & thay bóng >4.000h; tổng kiểm tra hàng năm.", "desc_en": "Monthly check; 6-month emergency battery test (≥2h) & lamp replacement >4,000h; annual check.", "cycle_vi": "Hàng tháng · 6 tháng · Hàng năm", "cycle_en": "Monthly · 6M · Yearly", "cycle_key": "6m"}, {"id": "me-06", "group_vi": "Hệ thống Điện", "group_en": "Electrical", "item_vi": "Hệ thống chống sét & Nối đất an toàn", "item_en": "Lightning Protection & Grounding System", "desc_vi": "Kiểm tra định kỳ 3–4 năm/lần & đột xuất sau sét đánh (trước mùa mưa bão); thay thế khi ăn mòn còn 70% tiết diện.", "desc_en": "3–4 year periodic & post-strike inspection before storm season; replace if corroded to 70% section.", "cycle_vi": "Định kỳ 3–4 năm & Đột xuất", "cycle_en": "Every 3–4 Yrs & Unscheduled", "cycle_key": "12m"}, {"id": "me-07", "group_vi": "Điện nhẹ (ELV)", "group_en": "ELV Systems", "item_vi": "Hệ thống điện thoại & Mạng máy tính (IT / LAN)", "item_en": "Telephone & Computer Network System (IT / LAN)", "desc_vi": "Theo dõi vận hành hàng ngày; kiểm tra tủ rack, cáp, switch 6 tháng; tổng kiểm tra toàn hệ thống hàng năm.", "desc_en": "Daily operational monitoring; 6-month rack/cable/switch check; annual comprehensive audit.", "cycle_vi": "Hàng ngày · 6 tháng · Hàng năm", "cycle_en": "Daily · 6M · Yearly", "cycle_key": "6m"}, {"id": "me-08", "group_vi": "Điện nhẹ (ELV)", "group_en": "ELV Systems", "item_vi": "Hệ thống truyền hình cáp (CATV)", "item_en": "Cable Television System (CATV)", "desc_vi": "Kiểm tra bộ khuếch đại, bộ chia tín hiệu, đầu nối cáp đồng trục định kỳ 6 tháng và hàng năm.", "desc_en": "6-month & annual inspection of amplifiers, signal splitters, and coaxial cable connections.", "cycle_vi": "Định kỳ 6 tháng & Hàng năm", "cycle_en": "Every 6 Months & Yearly", "cycle_key": "6m"}, {"id": "me-09", "group_vi": "Điện nhẹ (ELV)", "group_en": "ELV Systems", "item_vi": "Hệ thống camera quan sát (CCTV) & Kiểm soát an ninh", "item_en": "CCTV Security Camera & Access Surveillance System", "desc_vi": "Kiểm tra góc quay, vệ sinh ống kính, đầu ghi DVR, nguồn cấp định kỳ 3 tháng và 6 tháng.", "desc_en": "3-month & 6-month check of camera alignment, lens cleaning, DVR storage, and power supply.", "cycle_vi": "Định kỳ 3 tháng & 6 tháng", "cycle_en": "Every 3 & 6 Months", "cycle_key": "3m"}, {"id": "me-10", "group_vi": "Cấp thoát nước", "group_en": "Plumbing", "item_vi": "Hệ thống cấp nước sinh hoạt (Bơm, bể nước, van, thiết bị WC)", "item_en": "Domestic Water Supply (Pumps, Tanks, Valves, Sanitary Fixtures)", "desc_vi": "Kiểm tra rò rỉ, áp lực, bơm cấp hàng tháng; vệ sinh bể, van phao, vòi nước định kỳ 3 tháng & 6 tháng.", "desc_en": "Monthly leak, pressure & pump check; 3-month & 6-month tank cleaning, float valve & fixture servicing.", "cycle_vi": "Hàng tháng · 3 tháng · 6 tháng", "cycle_en": "Monthly · 3M · 6M", "cycle_key": "3m"}, {"id": "me-11", "group_vi": "Cấp thoát nước", "group_en": "Plumbing", "item_vi": "Hệ thống thoát nước thải sinh hoạt (Bơm chìm, phễu thu, đường ống)", "item_en": "Domestic Wastewater Drainage (Submersible Pumps, Floor Drains, Pipes)", "desc_vi": "Kiểm tra hàng ngày, hàng tháng; nạo vét hố ga, kiểm tra bơm chìm, thông tắc ống 3 tháng & 6 tháng.", "desc_en": "Daily & monthly checks; 3-month & 6-month manhole desilting, submersible pump & pipe servicing.", "cycle_vi": "Hàng ngày · 1 tháng · 3–6 tháng", "cycle_en": "Daily · 1M · 3–6M", "cycle_key": "3m"}, {"id": "me-12", "group_vi": "HVAC", "group_en": "HVAC", "item_vi": "Hệ thống điều hòa không khí (Split & VRV/VRF — Dàn lạnh/nóng)", "item_en": "Air Conditioning System (Split & VRV/VRF — Indoor/Outdoor Units)", "desc_vi": "Rửa lưới lọc 2–3 tuần/lần (nước <40°C); kiểm tra áp suất gas & bảo trì 3 tháng; bảo dưỡng toàn bộ ít nhất 2 năm/lần.", "desc_en": "Filter wash every 2–3 weeks (<40°C water); 3-month pressure & unit check; full overhaul every 2 years.", "cycle_vi": "2–3 tuần · 3 tháng · 2 năm", "cycle_en": "2–3 Wks · 3M · 2 Yrs", "cycle_key": "3m"}, {"id": "me-13", "group_vi": "HVAC", "group_en": "HVAC", "item_vi": "Hệ thống quạt thông gió & Quạt hút khói / Điều áp cầu thang", "item_en": "Ventilation Fans & Smoke Extraction / Stairwell Pressurization Fans", "desc_vi": "Vệ sinh, kiểm tra tiếng ồn, lưới bảo vệ hàng tháng; bôi trơn ổ bi & kiểm tra quạt hút khói 6 tháng (TCVN 3890:2009).", "desc_en": "Monthly cleaning, noise & guard check; 6-month bearing lubrication & smoke fan test (TCVN 3890:2009).", "cycle_vi": "Hàng tháng · 6 tháng (TCVN 3890)", "cycle_en": "Monthly · 6M (TCVN 3890)", "cycle_key": "6m"}, {"id": "me-14", "group_vi": "PCCC", "group_en": "Fire Protection", "item_vi": "Hệ thống bơm chữa cháy & Tủ điều khiển (Bảng D.1)", "item_en": "Fire Pump System & Control Cabinet (Table D.1)", "desc_vi": "Hàng quý kiểm tra tiếng ồn, tủ CB/MCCB, nối đất, công tắc mực nước, dòng/áp; hàng năm kiểm tra cánh bơm, cách điện, sơn chống ăn mòn.", "desc_en": "Quarterly noise, CB/MCCB, grounding, level switch & V/I logs; annual impeller, insulation & repainting.", "cycle_vi": "Hàng quý (3 tháng) · Hàng năm", "cycle_en": "Quarterly · Yearly", "cycle_key": "3m"}, {"id": "me-15", "group_vi": "PCCC", "group_en": "Fire Protection", "item_vi": "Cuộn vòi chữa cháy & Hệ thống Sprinkler (Bảng D.2 & D.3)", "item_en": "Fire Hose Reels & Sprinkler System (Tables D.2 & D.3)", "desc_vi": "Hàng tháng kiểm tra van, rò rỉ, công tắc, đồng hồ áp suất; hàng quý van báo động/công tắc dòng chảy/bể nước; hàng năm cần quay & van phao.", "desc_en": "Monthly valves, leaks, switches & pressure gauges; quarterly alarm/flow switch/tank; annual rotary arm & float valve.", "cycle_vi": "Hàng tháng · Hàng quý · Hàng năm", "cycle_en": "Monthly · Quarterly · Yearly", "cycle_key": "1m"}, {"id": "me-16", "group_vi": "PCCC", "group_en": "Fire Protection", "item_vi": "Hệ thống bình chữa cháy xách tay & tự động (Bảng D.4)", "item_en": "Portable & Automatic Fire Extinguisher System (Table D.4)", "desc_vi": "Định kỳ 6 tháng kiểm tra toàn bộ bình xách tay/tự động, van đóng mở, đồng hồ áp suất và lập báo cáo.", "desc_en": "Every 6 months inspect all portable/automatic extinguishers, valves, pressure gauges, and submit report.", "cycle_vi": "Định kỳ 6 tháng", "cycle_en": "Every 6 Months", "cycle_key": "6m"}]
    },
    hs03: {
      code: "HS-03",
      shortTitle: "HS-03: Quản Lý Rủi Ro Trong Xây Dựng",
      pagesLabel: "15 trang gốc",
      tocHeading: "Mục lục · HS-03",
      hasMatrix: false,
      items: []
    },
    hs04: {
      code: "HS-04",
      shortTitle: "HS-04: Quản Lý Nhà Thầu Phụ",
      pagesLabel: "6 trang gốc",
      tocHeading: "Mục lục · HS-04",
      hasMatrix: false,
      items: []
    },
    hs05: {
      code: "HS-05",
      shortTitle: "HS-05: Kế Hoạch Đảm Bảo Tiến Độ",
      pagesLabel: "10 trang gốc",
      tocHeading: "Mục lục · HS-05",
      hasMatrix: false,
      items: []
    },
    hs06: {
      code: "HS-06",
      shortTitle: "HS-06: Bảo Quản Vật Tư & Thiết Bị",
      pagesLabel: "12 trang gốc",
      tocHeading: "Mục lục · HS-06",
      hasMatrix: false,
      items: []
    },
    hs07: {
      code: "HS-07",
      shortTitle: "HS-07: Đặt Mua & Kiểm Soát Vật Tư",
      pagesLabel: "10 trang gốc",
      tocHeading: "Mục lục · HS-07",
      hasMatrix: false,
      items: []
    },
    hs08: {
      code: "HS-08",
      shortTitle: "HS-08: Đảm Bảo Chất Lượng (C.S.A)",
      pagesLabel: "45 trang gốc",
      tocHeading: "Mục lục · HS-08",
      hasMatrix: false,
      items: []
    },
    hs09: {
      code: "HS-09",
      shortTitle: "HS-09: Quản Lý Chất Lượng (C.S.A)",
      pagesLabel: "36 trang gốc",
      tocHeading: "Mục lục · HS-09",
      hasMatrix: false,
      items: []
    },
    hs10: {
      code: "HS-10",
      shortTitle: "HS-10: Kế Hoạch QA/QC Cơ Điện (MEPF)",
      pagesLabel: "49 trang gốc",
      tocHeading: "Mục lục · HS-10",
      hasMatrix: false,
      items: []
    },
    ctt: {
      code: "CTT",
      shortTitle: "CTT: Kế Hoạch Công Tác Tạm (Site Facilities Plan)",
      pagesLabel: "23 trang gốc",
      tocHeading: "Mục lục · CTT",
      hasMatrix: false,
      items: []
    },
    cmp: {
      code: "CMP",
      shortTitle: "CMP: Kế Hoạch Quản Lý Thi Công (Construction Management Plan)",
      pagesLabel: "41 trang gốc",
      tocHeading: "Mục lục · CMP",
      hasMatrix: false,
      items: []
    },
    ms_str: {
      code: "MS-01",
      shortTitle: "MS-01: Biện Pháp Thi Công Phần Kết Cấu (Structure Method Statement)",
      pagesLabel: "48 trang",
      tocHeading: "Mục lục · MS-01",
      hasMatrix: false,
      items: []
    },
    ms_steel: {
      code: "MS-02",
      shortTitle: "MS-02: Biện Pháp Thi Công Phần Kết Cấu Thép (Steel Structure Method Statement)",
      pagesLabel: "73 hình",
      tocHeading: "Mục lục · MS-02",
      hasMatrix: false,
      items: []
    },
    ms_fin: {
      code: "MS-03",
      shortTitle: "MS-03: Biện Pháp Thi Công Phần Hoàn Thiện (Finishing Method Statement)",
      pagesLabel: "61 hình",
      tocHeading: "Mục lục · MS-03",
      hasMatrix: false,
      items: []
    },
hs11: {
      code: "HS-11",
      shortTitle: "HS-11: BPTC Chống Sét & Nối Đất",
      pagesLabel: "31 trang gốc",
      tocHeading: "Mục lục · HS-11",
      hasMatrix: false,
      items: []
    },
    hs12: {
      code: "HS-12",
      shortTitle: "HS-12: BPTC Mương Cáp & Ống Điện",
      pagesLabel: "34 trang gốc",
      tocHeading: "Mục lục · HS-12",
      hasMatrix: false,
      items: []
    },
    hs13: {
      code: "HS-13",
      shortTitle: "HS-13: BPTC Thang, Máng Cáp Điện",
      pagesLabel: "26 trang gốc",
      tocHeading: "Mục lục · HS-13",
      hasMatrix: false,
      items: []
    },
    hs14: {
      code: "HS-14",
      shortTitle: "HS-14: BPTC Công Tắc & Ổ Cắm",
      pagesLabel: "23 trang gốc",
      tocHeading: "Mục lục · HS-14",
      hasMatrix: false,
      items: []
    },
    hs15: {
      code: "HS-15",
      shortTitle: "HS-15: BPTC Tủ Điện Hạ Thế & UPS",
      pagesLabel: "30 trang gốc",
      tocHeading: "Mục lục · HS-15",
      hasMatrix: false,
      items: []
    },
    hs16: {
      code: "HS-16",
      shortTitle: "HS-16: BPTC Tủ Trung Thế (MV)",
      pagesLabel: "23 trang gốc",
      tocHeading: "Mục lục · HS-16",
      hasMatrix: false,
      items: []
    },
    hs17: {
      code: "HS-17",
      shortTitle: "HS-17: BPTC Máy Biến Áp",
      pagesLabel: "26 trang gốc",
      tocHeading: "Mục lục · HS-17",
      hasMatrix: false,
      items: []
    },
    hs18: {
      code: "HS-18",
      shortTitle: "HS-18: BPTC Máy Phát Điện",
      pagesLabel: "27 trang gốc",
      tocHeading: "Mục lục · HS-18",
      hasMatrix: false,
      items: []
    },
    hs19: {
      code: "HS-19",
      shortTitle: "HS-19: BPTC Thiết Bị Trường",
      pagesLabel: "34 trang gốc",
      tocHeading: "Mục lục · HS-19",
      hasMatrix: false,
      items: []
    },
    hs20: {
      code: "HS-20",
      shortTitle: "HS-20: BPTC Cáp & Busway",
      pagesLabel: "40 trang gốc",
      tocHeading: "Mục lục · HS-20",
      hasMatrix: false,
      items: []
    },
    hs21: {
      code: "HS-21",
      shortTitle: "HS-21: BPTC Hệ Thống Báo Cháy",
      pagesLabel: "25 trang gốc",
      tocHeading: "Mục lục · HS-21",
      hasMatrix: false,
      items: []
    },
    hs22: {
      code: "HS-22",
      shortTitle: "HS-22: BPTC Lắp Đặt Ống Thép",
      pagesLabel: "22 trang gốc",
      tocHeading: "Mục lục · HS-22",
      hasMatrix: false,
      items: []
    },
    hs23: {
      code: "HS-23",
      shortTitle: "HS-23: BPTC Lắp Đặt Ống uPVC",
      pagesLabel: "19 trang gốc",
      tocHeading: "Mục lục · HS-23",
      hasMatrix: false,
      items: []
    },
    hs24: {
      code: "HS-24",
      shortTitle: "HS-24: BPTC Lắp Đặt Ống PP-R",
      pagesLabel: "20 trang gốc",
      tocHeading: "Mục lục · HS-24",
      hasMatrix: false,
      items: []
    },
    hs25: {
      code: "HS-25",
      shortTitle: "HS-25: BPTC Lắp Đặt Ống Đồng",
      pagesLabel: "22 trang gốc",
      tocHeading: "Mục lục · HS-25",
      hasMatrix: false,
      items: []
    },
    hs26: {
      code: "HS-26",
      shortTitle: "HS-26: BPTC Ống Gió & Cách Nhiệt",
      pagesLabel: "49 trang gốc",
      tocHeading: "Mục lục · HS-26",
      hasMatrix: false,
      items: []
    },
    hs27: {
      code: "HS-27",
      shortTitle: "HS-27: BPTC Cách Nhiệt Đường Ống",
      pagesLabel: "29 trang gốc",
      tocHeading: "Mục lục · HS-27",
      hasMatrix: false,
      items: []
    },
    hs28: {
      code: "HS-28",
      shortTitle: "HS-28: BPTC Lắp Đặt Chiller",
      pagesLabel: "30 trang gốc",
      tocHeading: "Mục lục · HS-28",
      hasMatrix: false,
      items: []
    },
    hs29: {
      code: "HS-29",
      shortTitle: "HS-29: BPTC Vận Chuyển Chiller",
      pagesLabel: "31 trang gốc",
      tocHeading: "Mục lục · HS-29",
      hasMatrix: false,
      items: []
    },
    hs30: {
      code: "HS-30",
      shortTitle: "HS-30: BPTC Lắp Đặt Tháp Giải Nhiệt",
      pagesLabel: "27 trang gốc",
      tocHeading: "Mục lục · HS-30",
      hasMatrix: false,
      items: []
    },
    hs31: {
      code: "HS-31",
      shortTitle: "HS-31: BPTC Lắp Đặt AHU / PAU",
      pagesLabel: "29 trang gốc",
      tocHeading: "Mục lục · HS-31",
      hasMatrix: false,
      items: []
    },
    hs32: {
      code: "HS-32",
      shortTitle: "HS-32: BPTC Lắp Đặt FCU",
      pagesLabel: "25 trang gốc",
      tocHeading: "Mục lục · HS-32",
      hasMatrix: false,
      items: []
    },
    hs33: {
      code: "HS-33",
      shortTitle: "HS-33: BPTC Lắp Đặt Quạt",
      pagesLabel: "29 trang gốc",
      tocHeading: "Mục lục · HS-33",
      hasMatrix: false,
      items: []
    },
    hs34: {
      code: "HS-34",
      shortTitle: "HS-34: BPTC Thiết Bị Phân Phối Gió",
      pagesLabel: "30 trang gốc",
      tocHeading: "Mục lục · HS-34",
      hasMatrix: false,
      items: []
    },
    hs35: {
      code: "HS-35",
      shortTitle: "HS-35: BPTC Lắp Đặt Bơm Nước",
      pagesLabel: "26 trang gốc",
      tocHeading: "Mục lục · HS-35",
      hasMatrix: false,
      items: []
    },
    hs36: {
      code: "HS-36",
      shortTitle: "HS-36: BPTC Chống Cháy Lan",
      pagesLabel: "32 trang gốc",
      tocHeading: "Mục lục · HS-36",
      hasMatrix: false,
      items: []
    },
    hs37: {
      code: "HS-37",
      shortTitle: "HS-37: BPTC Lỗ Mở Sàn / Tường",
      pagesLabel: "22 trang gốc",
      tocHeading: "Mục lục · HS-37",
      hasMatrix: false,
      items: []
    },
    hs38: {
      code: "HS-38",
      shortTitle: "HS-38: BPTC Thiết Bị PCCC",
      pagesLabel: "28 trang gốc",
      tocHeading: "Mục lục · HS-38",
      hasMatrix: false,
      items: []
    },
    hs39: {
      code: "HS-39",
      shortTitle: "HS-39: BPTC Lắp Đặt Ống Ngầm",
      pagesLabel: "31 trang gốc",
      tocHeading: "Mục lục · HS-39",
      hasMatrix: false,
      items: []
    },
    hs40: {
      code: "HS-40",
      shortTitle: "HS-40: BPTC Thử Xì Đường Ống",
      pagesLabel: "13 trang gốc",
      tocHeading: "Mục lục · HS-40",
      hasMatrix: false,
      items: []
    },
    hs41: {
      code: "HS-41",
      shortTitle: "HS-41: BPTC Lắp Đặt Dán Nhãn",
      pagesLabel: "22 trang gốc",
      tocHeading: "Mục lục · HS-41",
      hasMatrix: false,
      items: []
    }
  };
  DOSSIERS.hs01.hasMatrix = true;

  const ACTIVE_DOSSIER_KEY = "cbc_jakob_active_dossier_v1";
  let activeDossierId = "hs01";
  const filterState = { hs01: "all", hs02: "all" };
  const logStates = {};

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function escHtml(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // ---- Per-Dossier Matrix & Inspection Log State ----
  function initLogState(dId) {
    const def = { date: new Date().toISOString().slice(0, 10), inspector: "", items: {} };
    try {
      const raw = localStorage.getItem(DOSSIERS[dId].storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          Object.assign(def, parsed);
          if (!def.items) def.items = {};
        }
      }
    } catch (e) {}
    logStates[dId] = def;
  }

  function saveLogState(dId) {
    try {
      localStorage.setItem(DOSSIERS[dId].storageKey, JSON.stringify(logStates[dId]));
    } catch (e) {}
  }

  function updateKPIs(dId) {
    const items = DOSSIERS[dId].items;
    const stMap = logStates[dId].items;
    let pass = 0, issue = 0;
    items.forEach(it => {
      const st = (stMap[it.id] && stMap[it.id].status) || "pending";
      if (st === "pass") pass++;
      else if (st === "issue") issue++;
    });
    document.getElementById(dId + "-kpiTotal").textContent = items.length;
    document.getElementById(dId + "-kpiPass").textContent = pass;
    document.getElementById(dId + "-kpiIssue").textContent = issue;
    document.getElementById(dId + "-kpiPending").textContent = items.length - pass - issue;
  }

  function renderMatrix(dId) {
    const tbody = document.getElementById(dId + "-matrixBody");
    const items = DOSSIERS[dId].items;
    const curFilter = filterState[dId];
    const filtered = curFilter === "all" ? items : items.filter(x => x.cycle_key === curFilter);
    const stMap = logStates[dId].items;

    tbody.innerHTML = filtered.map((row, idx) => {
      const st = (stMap[row.id] && stMap[row.id].status) || "pending";
      const note = (stMap[row.id] && stMap[row.id].note) || "";
      const stClass = st === "pass" ? "st-pass" : (st === "issue" ? "st-issue" : "");
      const cycleCls = row.cycle_key === "1m" ? "cycle-1m" : (row.cycle_key === "3m" ? "cycle-3m" : (row.cycle_key === "6m" ? "cycle-6m" : "cycle-12m"));
      return `
        <tr>
          <td style="text-align:center;font-weight:700;color:#64748b;">${idx + 1}</td>
          <td>
            <div style="font-weight:700;color:#0f172a;"><span class="lang-vi">${escHtml(row.group_vi)}</span></div>
            <div style="font-size:11px;color:#2f5fa3;"><span class="lang-en">${escHtml(row.group_en)}</span></div>
          </td>
          <td>
            <div style="font-weight:700;color:#0f172a;"><span class="lang-vi">${escHtml(row.item_vi)}</span></div>
            <div style="font-weight:600;color:#2f5fa3;font-size:12px;"><span class="lang-en">${escHtml(row.item_en)}</span></div>
            <div style="font-size:11.5px;color:#64748b;margin-top:2px;">
              <span class="lang-vi">${escHtml(row.desc_vi)}</span>
              <span class="lang-en"> · ${escHtml(row.desc_en)}</span>
            </div>
          </td>
          <td>
            <span class="cycle-badge ${cycleCls}">
              <span class="lang-vi">${escHtml(row.cycle_vi)}</span>
              <span class="lang-en"> ${escHtml(row.cycle_en)}</span>
            </span>
          </td>
          <td class="no-print">
            <select class="status-select ${stClass}" data-dossier="${dId}" data-id="${row.id}">
              <option value="pending" ${st === "pending" ? "selected" : ""}>Chưa KT</option>
              <option value="pass" ${st === "pass" ? "selected" : ""}>✓ Đạt</option>
              <option value="issue" ${st === "issue" ? "selected" : ""}>⚠ Cần xử lý</option>
            </select>
          </td>
          <td class="no-print">
            <input type="text" class="note-input" data-dossier="${dId}" data-id="${row.id}" value="${escHtml(note)}" placeholder="Ghi chú...">
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll(".status-select").forEach(sel => {
      sel.addEventListener("change", (e) => {
        const id = e.target.dataset.id;
        const d = e.target.dataset.dossier;
        if (!logStates[d].items[id]) logStates[d].items[id] = {};
        logStates[d].items[id].status = e.target.value;
        e.target.className = "status-select " + (e.target.value === "pass" ? "st-pass" : (e.target.value === "issue" ? "st-issue" : ""));
        saveLogState(d);
        updateKPIs(d);
      });
    });

    tbody.querySelectorAll(".note-input").forEach(inp => {
      inp.addEventListener("input", (e) => {
        const id = e.target.dataset.id;
        const d = e.target.dataset.dossier;
        if (!logStates[d].items[id]) logStates[d].items[id] = {};
        logStates[d].items[id].note = e.target.value;
        saveLogState(d);
      });
    });

    updateKPIs(dId);
  }

  // Bind filter pills, date/inspector inputs, export & reset buttons lazily when a matrix dossier is loaded
  function bindMatrixControls(dId) {
    if (!DOSSIERS[dId] || !DOSSIERS[dId].hasMatrix) return;
    if (!logStates[dId]) initLogState(dId);
    const inpDate = document.getElementById(dId + "-inpDate");
    const inpInspector = document.getElementById(dId + "-inpInspector");
    if (inpDate) {
      inpDate.value = logStates[dId].date || "";
      inpDate.onchange = () => { logStates[dId].date = inpDate.value; saveLogState(dId); };
    }
    if (inpInspector) {
      inpInspector.value = logStates[dId].inspector || "";
      inpInspector.oninput = () => { logStates[dId].inspector = inpInspector.value; saveLogState(dId); };
    }

    const fGroup = document.querySelector(`.filter-pills[data-filter-group="${dId}"]`);
    if (fGroup) {
      fGroup.querySelectorAll(".pill-btn").forEach(btn => {
        btn.onclick = () => {
          fGroup.querySelectorAll(".pill-btn").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          filterState[dId] = btn.dataset.filter;
          renderMatrix(dId);
        };
      });
    }

    const btnExp = document.querySelector(`[data-export-json="${dId}"]`);
    if (btnExp) {
      btnExp.onclick = () => {
        const payload = {
          dossier: DOSSIERS[dId].code,
          dossierTitle: DOSSIERS[dId].shortTitle,
          project: projectMeta.project,
          location: projectMeta.location,
          client: projectMeta.client,
          issueDate: projectMeta.date,
          inspectionDate: logStates[dId].date,
          inspector: logStates[dId].inspector,
          exportedAt: new Date().toISOString(),
          records: DOSSIERS[dId].items.map(it => ({
            id: it.id,
            group: it.group_vi,
            item: it.item_vi,
            cycle: it.cycle_vi,
            status: (logStates[dId].items[it.id] && logStates[dId].items[it.id].status) || "pending",
            note: (logStates[dId].items[it.id] && logStates[dId].items[it.id].note) || ""
          }))
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `CBC_${DOSSIERS[dId].code}_Inspection_${logStates[dId].date || "log"}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Đã xuất nhật ký kiểm tra " + DOSSIERS[dId].code + " (JSON)");
      };
    }

    const btnReset = document.querySelector(`[data-reset-log="${dId}"]`);
    if (btnReset) {
      btnReset.onclick = () => {
        logStates[dId] = { date: new Date().toISOString().slice(0, 10), inspector: "", items: {} };
        if (inpDate) inpDate.value = logStates[dId].date;
        if (inpInspector) inpInspector.value = "";
        saveLogState(dId);
        renderMatrix(dId);
        showToast("Đã đặt lại nhật ký " + DOSSIERS[dId].code);
      };
    }
  }
  Object.keys(DOSSIERS).forEach(dId => {
    if (DOSSIERS[dId].hasMatrix) initLogState(dId);
  });

  // ---- Multi-Dossier Switching ----

  let _loadSeq = 0;
  let _lastHostMeta = null;
  let _activeLoadedId = null;

  function ensureCoverTvgsSlots() {
    document.querySelectorAll(".cover-top-left").forEach(leftEl => {
      const slot = leftEl.querySelector(".js-client-logo-dropzone");
      if (!slot || leftEl.querySelector(".tvgs-logo-slot")) return;
      const row = document.createElement("div");
      row.className = "cover-top-left-logos";
      slot.parentNode.insertBefore(row, slot);
      row.appendChild(slot);
      const tvgsSlot = document.createElement("div");
      tvgsSlot.className = "tvgs-logo-slot js-cover-tvgs-slot";
      tvgsSlot.title = "Logo Tư vấn Giám sát (đồng bộ Phân hệ 1 & 3)";
      const tvgsImg = document.createElement("img");
      tvgsImg.className = "js-cover-tvgs-logo";
      tvgsImg.alt = "TVGS Logo";
      tvgsImg.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
      tvgsSlot.appendChild(tvgsImg);
      row.appendChild(tvgsSlot);
    });
  }

  function wireStageInteractions(dId) {
    ensureCoverTvgsSlots();
    // Re-hydrate any data-asset in newly loaded panel
    document.querySelectorAll('#dossierStage [data-asset]').forEach(el => {
      const uri = SHARED_ASSETS[el.dataset.asset];
      if (!uri) return;
      if (el.tagName.toLowerCase() === 'image') el.setAttribute('href', uri);
      else if (!el.getAttribute('src') || el.getAttribute('src').startsWith('data:image/gif')) el.src = uri;
    });
    // Bind inline editable fields & dropzones inside stage
    if (typeof bindInlineMeta === "function") {
      bindInlineMeta("#dossierStage .js-meta-project", "project");
      bindInlineMeta("#dossierStage .js-meta-location", "location");
      bindInlineMeta("#dossierStage .js-meta-client", "client");
      bindInlineMeta("#dossierStage .js-meta-date", "date");
    }
    document.querySelectorAll("#dossierStage .js-client-logo-dropzone").forEach(dz => {
      if (dz._cbcWired) return;
      dz._cbcWired = true;
      dz.addEventListener("click", () => {
        if (document.body.classList.contains("cbc-viewer-only")) return;
        const inp = document.getElementById("clientLogoInput");
        if (inp) inp.click();
      });
    });
    document.querySelectorAll("#dossierStage .js-cover-photo-trigger").forEach(btn => {
      if (btn._cbcWired) return;
      btn._cbcWired = true;
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (document.body.classList.contains("cbc-viewer-only")) return;
        const inp = document.getElementById("coverImgInput");
        if (inp) inp.click();
      });
    });
    // Wire TOC links in #tocHost
    document.querySelectorAll("#tocHost .toc-link").forEach(link => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const targetId = link.getAttribute("href").slice(1);
        const target = document.getElementById(targetId);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          if (window.innerWidth <= 960 && typeof sidebar !== "undefined" && sidebar) {
            sidebar.classList.remove("mobile-open");
          }
        }
      });
    });
    // Wire HS-06 filter bar if present
    document.querySelectorAll("#dossierStage .hs06-filter-bar .filter-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#dossierStage .hs06-filter-bar .filter-pill").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const grp = btn.dataset.hs06Filter || "all";
        document.querySelectorAll("#dossierStage .hs06-table tbody tr").forEach(tr => {
          const rGrp = tr.dataset.grp || "";
          tr.style.display = (grp === "all" || rGrp === grp) ? "" : "none";
        });
      });
    });
    // Initialize matrix for HS-01 / HS-02 if present
    if (DOSSIERS[dId] && DOSSIERS[dId].hasMatrix) {
      bindMatrixControls(dId);
      renderMatrix(dId);
      updateKPIs(dId);
    }
    // Re-apply project meta & host sync
    if (_lastHostMeta) {
      applyHostSync(_lastHostMeta);
    } else {
      applyProjectMeta(null);
    }
  }

  async function switchDossier(dId, silent) {
    if (!DOSSIERS[dId]) return;
    activeDossierId = dId;
    if (typeof syncCttInteractiveTools === "function" && dId !== "ctt") syncCttInteractiveTools(dId);
    clearHighlights();
    const sInp = document.getElementById("searchInput");
    if (sInp) sInp.value = "";

    document.querySelectorAll(".dossier-card-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.switchDossier === dId);
    });
    const tocHead = document.getElementById("sidebarTocHeading");
    const pageChip = document.getElementById("sidebarPageChip");
    if (tocHead) tocHead.textContent = DOSSIERS[dId].tocHeading;
    if (pageChip) pageChip.textContent = DOSSIERS[dId].pagesLabel;
    updateTopbarTitle();
    try { localStorage.setItem(ACTIVE_DOSSIER_KEY, dId); } catch (e) {}

    if (_activeLoadedId === dId && document.querySelector(`#dossierStage #dossier-${dId}`)) {
      if (typeof syncCttInteractiveTools === "function") syncCttInteractiveTools(dId);
      window.scrollTo({ top: 0, behavior: "instant" });
      if (!silent) showToast("Đang xem " + DOSSIERS[dId].shortTitle);
      return;
    }

    const seq = ++_loadSeq;
    const stage = document.getElementById("dossierStage");
    const loader = document.getElementById("dossierLoadingBanner");
    if (stage) stage.classList.add("is-loading");
    if (loader) loader.classList.add("show");

    try {
      const resp = await fetch("items/" + dId + ".html?v=5");
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      const html = await resp.text();
      if (seq !== _loadSeq) return; // superseded by newer click

      // Swap single active dossier in DOM -> releases previous dossier from RAM
      stage.innerHTML = html;
      const tocTpl = stage.querySelector("template.dossier-toc-template");
      const tocHost = document.getElementById("tocHost");
      if (tocHost) {
        tocHost.innerHTML = tocTpl ? tocTpl.innerHTML : "";
      }
      if (tocTpl) tocTpl.remove();

      _activeLoadedId = dId;
      wireStageInteractions(dId);
      if (typeof syncCttInteractiveTools === "function") syncCttInteractiveTools(dId);
      window.scrollTo({ top: 0, behavior: "instant" });
      if (!silent) showToast("Đang xem " + DOSSIERS[dId].shortTitle);
    } catch (err) {
      if (seq !== _loadSeq) return;
      if (stage) {
        const isFileProto = location.protocol === "file:";
        const detailMsg = isFileProto
          ? "Vui lòng mở ứng dụng qua máy chủ web (Vercel / HTTP server) thay vì mở trực tiếp bằng đường dẫn file://."
          : `Lỗi tải tệp items/${escHtml(dId)}.html (${escHtml(String(err && err.message || "Network error"))}). Hãy kiểm tra tệp đã được commit &amp; push đầy đủ lên GitHub/Vercel chưa.`;
        stage.innerHTML = `<div style="max-width:560px;margin:64px auto;background:#fff;border:1px solid #fecaca;border-radius:16px;padding:24px;text-align:center;color:#991b1b;">` +
          `<h3 style="margin:0 0 8px;">Không tải được hồ sơ ${escHtml(DOSSIERS[dId].code)}</h3>` +
          `<p style="margin:0;font-size:13px;color:#64748b;">${detailMsg}</p></div>`;
      }
    } finally {
      if (seq === _loadSeq) {
        if (stage) stage.classList.remove("is-loading");
        if (loader) loader.classList.remove("show");
      }
    }
  }


  document.querySelectorAll(".dossier-card-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      switchDossier(btn.dataset.switchDossier, false);
      if (window.innerWidth <= 960) sidebar.classList.remove("mobile-open");
    });
  });

  // ---- Language & View Mode ----
  document.querySelectorAll("[data-lang]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-lang]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      document.body.classList.remove("mode-bi", "mode-vi", "mode-en");
      document.body.classList.add("mode-" + btn.dataset.lang);
    });
  });

  document.querySelectorAll("[data-view]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-view]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      document.body.classList.remove("view-a4", "view-full");
      document.body.classList.add("view-" + btn.dataset.view);
    });
  });

  // ---- Sidebar Toggle ----
  const sidebar = document.getElementById("sidebar");
  document.getElementById("btnToggleSidebar").addEventListener("click", () => {
    if (window.innerWidth <= 960) {
      sidebar.classList.toggle("mobile-open");
    } else {
      sidebar.classList.toggle("collapsed");
      document.body.classList.toggle("sidebar-collapsed");
    }
  });

  document.querySelectorAll(".toc-link").forEach(link => {
    link.addEventListener("click", () => {
      if (window.innerWidth <= 960) sidebar.classList.remove("mobile-open");
    });
  });

  // ---- Scoped Full-Text Search (Active Dossier Only) ----
  let matches = [];
  let matchIdx = -1;
  const searchInput = document.getElementById("searchInput");
  const searchCount = document.getElementById("searchCount");

  function clearHighlights() {
    document.querySelectorAll("mark.search-hl").forEach(m => {
      const parent = m.parentNode;
      parent.replaceChild(document.createTextNode(m.textContent), m);
      parent.normalize();
    });
    matches = [];
    matchIdx = -1;
    searchCount.textContent = "";
  }

  function runSearch(term) {
    clearHighlights();
    const q = term.trim();
    if (q.length < 2) return;
    const activeBody = document.getElementById(activeDossierId + "-docBody");
    if (!activeBody) return;
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");

    const walker = document.createTreeWalker(activeBody, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue && regex.test(n.nodeValue)) {
        const p = n.parentElement;
        if (p && window.getComputedStyle(p).display !== "none") nodes.push(n);
      }
      regex.lastIndex = 0;
    }

    nodes.forEach(textNode => {
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      const text = textNode.nodeValue;
      let m;
      regex.lastIndex = 0;
      while ((m = regex.exec(text)) !== null) {
        if (m.index > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
        const mark = document.createElement("mark");
        mark.className = "search-hl";
        mark.textContent = m[0];
        frag.appendChild(mark);
        matches.push(mark);
        lastIdx = regex.lastIndex;
      }
      if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      textNode.parentNode.replaceChild(frag, textNode);
    });

    if (matches.length > 0) {
      matchIdx = 0;
      jumpMatch(0);
    } else {
      searchCount.textContent = "0/0";
    }
  }

  function jumpMatch(idx) {
    if (!matches.length) return;
    matches.forEach(m => m.classList.remove("current"));
    matchIdx = (idx + matches.length) % matches.length;
    const cur = matches[matchIdx];
    cur.classList.add("current");
    cur.scrollIntoView({ behavior: "smooth", block: "center" });
    searchCount.textContent = `${matchIdx + 1}/${matches.length}`;
  }

  let searchTimer;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(searchInput.value), 200);
  });
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      jumpMatch(e.shiftKey ? matchIdx - 1 : matchIdx + 1);
    }
  });
  document.getElementById("btnSearchNext").addEventListener("click", () => jumpMatch(matchIdx + 1));
  document.getElementById("btnSearchPrev").addEventListener("click", () => jumpMatch(matchIdx - 1));

  // ---- Print Active Dossier (preload & decode all lazy images before printing) ----
  async function preloadActiveDossierImagesForPrint() {
    const activePanel = document.querySelector(".dossier-panel.active") || document.getElementById("mainStage") || document.body;
    const imgs = Array.from(activePanel.querySelectorAll("img")).filter(im => {
      const attr = (im.getAttribute("src") || "").trim();
      return attr && attr !== "#" && !attr.startsWith("about:");
    });
    if (!imgs.length) return;
    imgs.forEach(im => { try { im.loading = "eager"; im.decoding = "sync"; } catch (e) {} });
    const uniqueSrcs = Array.from(new Set(imgs.map(im => im.src).filter(Boolean)));
    await Promise.all(uniqueSrcs.map(src => new Promise(resolve => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      const tm = setTimeout(finish, 4000);
      const pre = new Image();
      pre.decoding = "sync";
      const onReady = () => {
        if (typeof pre.decode === "function") pre.decode().catch(() => {}).finally(() => { clearTimeout(tm); finish(); });
        else { clearTimeout(tm); finish(); }
      };
      pre.onload = onReady;
      pre.onerror = () => { clearTimeout(tm); finish(); };
      pre.src = src;
      if (pre.complete && pre.naturalWidth > 0) onReady();
    })));
  }

  document.getElementById("btnPrint").addEventListener("click", async () => {
    if (document.body.classList.contains("cbc-viewer-only")) return;
    clearHighlights();
    await preloadActiveDossierImagesForPrint();
    requestAnimationFrame(() => setTimeout(() => window.print(), 80));
  });

  // ---- Editable Project Metadata, Client Logo & Cover Photo (Synced Across ALL Dossiers) ----
  const META_KEY = "cbc_jakob_project_meta_v2";
  const DEFAULT_LOGO = document.getElementById("topbarClientLogo").src;
  const DEFAULT_COVER_IMG = document.getElementById("modalCoverImgPreview").src;
  const DEFAULT_META = {
    project: "JAKOB SAIGON PHASE 2",
    location: "VSIP IIA INDUSTRIAL PARK, 26 STREETS 26, VINH TAN WARD, TAN UYEN CITY, BINH DUONG PROVINCE",
    client: "JAKOB SAIGON CO., LTD",
    date: "MAY 6, 2026",
    logo: "",
    coverImg: ""
  };

  let projectMeta = Object.assign({}, DEFAULT_META);
  const topbarClientLogo = document.getElementById("topbarClientLogo");
  const modalClientLogoPreview = document.getElementById("modalClientLogoPreview");
  const modalCoverImgPreview = document.getElementById("modalCoverImgPreview");
  const topbarProjectTitle = document.getElementById("topbarProjectTitle");
  const clientLogoInput = document.getElementById("clientLogoInput");
  const coverImgInput = document.getElementById("coverImgInput");
  const projectModal = document.getElementById("projectModal");

  function updateTopbarTitle() {
    const pName = (projectMeta.project || "CBC").trim();
    topbarProjectTitle.textContent = pName + " — " + DOSSIERS[activeDossierId].shortTitle;
    document.title = "CBC Hồ Sơ Số — " + pName + " (" + DOSSIERS[activeDossierId].code + ")";
  }

  function loadProjectMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          projectMeta = Object.assign({}, DEFAULT_META, parsed);
        }
      }
    } catch (e) {}
  }

  function saveProjectMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(projectMeta)); } catch (e) {}
  }

  function applyProjectMeta(sourceEl) {
    document.querySelectorAll(".js-meta-project").forEach(el => { if (el !== sourceEl) el.textContent = projectMeta.project; });
    document.querySelectorAll(".js-meta-location").forEach(el => { if (el !== sourceEl) el.textContent = projectMeta.location; });
    document.querySelectorAll(".js-meta-client").forEach(el => { if (el !== sourceEl) el.textContent = projectMeta.client; });
    document.querySelectorAll(".js-meta-date").forEach(el => { if (el !== sourceEl) el.textContent = projectMeta.date; });

    const logoSrc = projectMeta.logo || DEFAULT_LOGO;
    document.querySelectorAll(".js-cover-client-logo").forEach(img => { img.src = logoSrc; });
    topbarClientLogo.src = logoSrc;
    modalClientLogoPreview.src = logoSrc;

    const covSrc = projectMeta.coverImg || DEFAULT_COVER_IMG;
    document.querySelectorAll(".cover-arch-asset").forEach(el => { el.setAttribute("href", covSrc); });
    modalCoverImgPreview.src = covSrc;

    updateTopbarTitle();
  }

  function bindInlineMeta(selector, key) {
    document.querySelectorAll(selector).forEach(el => {
      el.addEventListener("input", () => {
        projectMeta[key] = el.textContent.trim();
        saveProjectMeta();
        applyProjectMeta(el);
      });
      el.addEventListener("blur", () => {
        projectMeta[key] = el.textContent.trim();
        saveProjectMeta();
        applyProjectMeta(null);
        showToast("Đã lưu & đồng bộ thông tin dự án");
      });
    });
  }
  bindInlineMeta(".js-meta-project", "project");
  bindInlineMeta(".js-meta-location", "location");
  bindInlineMeta(".js-meta-client", "client");
  bindInlineMeta(".js-meta-date", "date");

  document.querySelectorAll(".js-client-logo-dropzone").forEach(dz => {
    dz.addEventListener("click", () => clientLogoInput.click());
  });
  document.getElementById("btnModalUploadLogo").addEventListener("click", () => clientLogoInput.click());

  clientLogoInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      projectMeta.logo = ev.target.result;
      saveProjectMeta();
      applyProjectMeta(null);
      showToast("Đã cập nhật & đồng bộ Logo Chủ đầu tư");
    };
    reader.readAsDataURL(file);
    clientLogoInput.value = "";
  });

  document.getElementById("btnModalResetLogo").addEventListener("click", () => {
    projectMeta.logo = "";
    saveProjectMeta();
    applyProjectMeta(null);
    showToast("Đã khôi phục logo mặc định");
  });

  document.getElementById("btnModalUploadCoverImg").addEventListener("click", () => coverImgInput.click());
  coverImgInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      projectMeta.coverImg = ev.target.result;
      saveProjectMeta();
      applyProjectMeta(null);
      showToast("Đã cập nhật ảnh bìa cho toàn bộ hồ sơ");
    };
    reader.readAsDataURL(file);
    coverImgInput.value = "";
  });
  document.getElementById("btnModalResetCoverImg").addEventListener("click", () => {
    projectMeta.coverImg = "";
    saveProjectMeta();
    applyProjectMeta(null);
    showToast("Đã khôi phục ảnh bìa mặc định");
  });

  function openProjectModal() {
    document.getElementById("mProject").value = projectMeta.project;
    document.getElementById("mLocation").value = projectMeta.location;
    document.getElementById("mClient").value = projectMeta.client;
    document.getElementById("mDate").value = projectMeta.date;
    modalClientLogoPreview.src = projectMeta.logo || DEFAULT_LOGO;
    modalCoverImgPreview.src = projectMeta.coverImg || DEFAULT_COVER_IMG;
    projectModal.classList.add("open");
  }
  function closeProjectModal() { projectModal.classList.remove("open"); }

  document.getElementById("btnOpenProjectModal").addEventListener("click", openProjectModal);
  document.getElementById("btnCloseProjectModal").addEventListener("click", closeProjectModal);
  projectModal.addEventListener("click", (e) => { if (e.target === projectModal) closeProjectModal(); });

  document.getElementById("btnSaveProjectModal").addEventListener("click", () => {
    projectMeta.project = document.getElementById("mProject").value.trim() || DEFAULT_META.project;
    projectMeta.location = document.getElementById("mLocation").value.trim() || DEFAULT_META.location;
    projectMeta.client = document.getElementById("mClient").value.trim() || DEFAULT_META.client;
    projectMeta.date = document.getElementById("mDate").value.trim() || DEFAULT_META.date;
    saveProjectMeta();
    applyProjectMeta(null);
    closeProjectModal();
    showToast("Đã lưu & đồng bộ thông tin dự án");
  });

  document.getElementById("btnResetProjectMeta").addEventListener("click", () => {
    projectMeta = Object.assign({}, DEFAULT_META);
    saveProjectMeta();
    applyProjectMeta(null);
    openProjectModal();
    showToast("Đã khôi phục toàn bộ thông tin gốc");
  });

  // ---- Init ----
  loadProjectMeta();
  applyProjectMeta(null);
  if (document.getElementById(DOSSIERS["hs01"].tbodyId)) renderMatrix("hs01");
  if (document.getElementById(DOSSIERS["hs02"].tbodyId)) renderMatrix("hs02");

  // Default to HS-02 if newly integrated? Let's default to HS-02 or last saved so user immediately sees the new M&E dossier integrated alongside HS-01!
  let initialDossier = "hs10";
  try {
    const savedD = localStorage.getItem(ACTIVE_DOSSIER_KEY);
    if (savedD && DOSSIERS[savedD]) initialDossier = savedD;
  } catch (e) {}
  window.filterHs06Storage = function(type, btn) {
    document.querySelectorAll(".hs06-filter-bar .filter-pill").forEach(b => b.classList.remove("active"));
    if (btn) btn.classList.add("active");
    const tbl = document.getElementById("hs06-preservation-table");
    if (!tbl) return;
    tbl.querySelectorAll("tbody tr").forEach(tr => {
      const st = tr.dataset.storage;
      if (type === "all" || st === "group" || st === type) {
        tr.style.display = "";
      } else {
        tr.style.display = "none";
      }
    });
  };

  const _urlId = new URLSearchParams(window.location.search).get("id");
  if (_urlId && DOSSIERS[_urlId]) initialDossier = _urlId;
  switchDossier(initialDossier, true);

  // ---- Host Integration Bridge (Synced with Main App Modules 1-2) ----
  const IS_EMBEDDED = (window.self !== window.top);
  let hostIsAdmin = !IS_EMBEDDED;
  const _nativeWindowPrint = window.print ? window.print.bind(window) : null;
  window.print = function() {
    if (document.body.classList.contains("cbc-viewer-only")) return;
    if (_nativeWindowPrint) _nativeWindowPrint();
  };
  if (IS_EMBEDDED) {
    document.body.classList.add("cbc-embedded");
    // Default to viewer-only until host confirms Admin role
    document.body.classList.add("cbc-viewer-only");
  }

  // Block Ctrl+P / Cmd+P shortcut when in viewer-only mode
  window.addEventListener("keydown", function(e) {
    if (document.body.classList.contains("cbc-viewer-only") && (e.ctrlKey || e.metaKey) && String(e.key || "").toLowerCase() === "p") {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  // Auto-trim excess white/transparent borders on synced raster logos
  const _trimmedLogoCache = new Map();
  function trimLogoWhitespace(dataUrl, cb) {
    if (!dataUrl || typeof dataUrl !== "string") { cb(""); return; }
    if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(dataUrl)) { cb(dataUrl); return; }
    if (_trimmedLogoCache.has(dataUrl)) { cb(_trimmedLogoCache.get(dataUrl)); return; }
    const img = new Image();
    img.onload = function() {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h || w > 3000 || h > 3000) { _trimmedLogoCache.set(dataUrl, dataUrl); cb(dataUrl); return; }
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, w, h).data;
        let minX = w, minY = h, maxX = -1, maxY = -1;
        for (let y = 0; y < h; y++) {
          const rowOff = y * w * 4;
          for (let x = 0; x < w; x++) {
            const idx = rowOff + x * 4;
            const a = data[idx + 3];
            if (a > 15) {
              const r = data[idx], g = data[idx + 1], b = data[idx + 2];
              if (!(r > 242 && g > 242 && b > 242)) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
        }
        if (maxX <= minX || maxY <= minY) {
          _trimmedLogoCache.set(dataUrl, dataUrl);
          cb(dataUrl);
          return;
        }
        const pad = 2;
        const sx = Math.max(0, minX - pad);
        const sy = Math.max(0, minY - pad);
        const sw = Math.min(w - sx, (maxX - minX + 1) + pad * 2);
        const sh = Math.min(h - sy, (maxY - minY + 1) + pad * 2);
        // Only replace if trimming actually removes meaningful border (>6%)
        if (sw >= w * 0.94 && sh >= h * 0.94) {
          _trimmedLogoCache.set(dataUrl, dataUrl);
          cb(dataUrl);
          return;
        }
        const out = document.createElement("canvas");
        out.width = sw;
        out.height = sh;
        const octx = out.getContext("2d");
        octx.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
        const trimmed = out.toDataURL("image/png");
        _trimmedLogoCache.set(dataUrl, trimmed);
        cb(trimmed);
      } catch (e) {
        _trimmedLogoCache.set(dataUrl, dataUrl);
        cb(dataUrl);
      }
    };
    img.onerror = function() { cb(dataUrl); };
    img.src = dataUrl;
  }

  function makeClientTextBadgeSvg(labelText) {
    const clean = String(labelText || "CLIENT").trim().slice(0, 28)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="72" viewBox="0 0 220 72">` +
      `<rect x="1" y="1" width="218" height="70" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>` +
      `<text x="110" y="28" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" font-weight="700" fill="#64748b" letter-spacing="1.2">CHỦ ĐẦU TƯ / CLIENT</text>` +
      `<text x="110" y="50" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="800" fill="#003c73">${clean}</text>` +
      `</svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  // Ensure each cover has a side-by-side TVGS logo slot right next to client-logo-slot
  document.querySelectorAll(".cover-top-left").forEach(leftEl => {
    const slot = leftEl.querySelector(".js-client-logo-dropzone");
    if (!slot || leftEl.querySelector(".tvgs-logo-slot")) return;
    const row = document.createElement("div");
    row.className = "cover-top-left-logos";
    slot.parentNode.insertBefore(row, slot);
    row.appendChild(slot);
    const tvgsSlot = document.createElement("div");
    tvgsSlot.className = "tvgs-logo-slot js-cover-tvgs-slot";
    tvgsSlot.title = "Logo Tư vấn Giám sát (đồng bộ Phân hệ 1 & 3)";
    const tvgsImg = document.createElement("img");
    tvgsImg.className = "js-cover-tvgs-logo";
    tvgsImg.alt = "TVGS Logo";
    tvgsImg.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    tvgsSlot.appendChild(tvgsImg);
    row.appendChild(tvgsSlot);
  });

  function applyHostSync(meta) {
    if (!meta || typeof meta !== "object") return;
    _lastHostMeta = meta;
    if (typeof meta.isAdmin === "boolean") {
      hostIsAdmin = meta.isAdmin;
      document.body.classList.toggle("cbc-viewer-only", !hostIsAdmin);
      if (typeof applyEditModeState === "function" && activeDossierId === "ctt") {
        applyEditModeState();
      }
      if (!hostIsAdmin) {
        if (typeof closeDeletedModal === "function") closeDeletedModal();
        if (typeof closeInsertFigModal === "function") closeInsertFigModal();
      }
    }
    if (typeof applyCttStateFromHost === "function" && ("cttData" in meta)) {
      const prevSlug = _lastSyncedHostSlug;
      const newSlug = meta.projectSlug || "";
      const switchedProject = !!(prevSlug && newSlug && prevSlug !== newSlug);
      if (newSlug) _lastSyncedHostSlug = newSlug;
      if (meta.cttData) {
        applyCttStateFromHost(meta.cttData);
      } else if (switchedProject) {
        applyCttStateFromHost(null);
      }
    }
    if (meta.project) projectMeta.project = String(meta.project).trim();
    if (meta.client) projectMeta.client = String(meta.client).trim();
    if (meta.location) projectMeta.location = String(meta.location).trim();
    if (meta.date) projectMeta.date = String(meta.date).trim();

    if (meta.clientLogo) {
      trimLogoWhitespace(meta.clientLogo, function(cleanClient) {
        projectMeta.logo = cleanClient || meta.clientLogo;
        applyProjectMeta(null);
      });
    } else if (IS_EMBEDDED) {
      projectMeta.logo = makeClientTextBadgeSvg(projectMeta.client || "TH GROUP");
      applyProjectMeta(null);
    } else {
      applyProjectMeta(null);
    }

    // Sync CMP (Mục 6: Kế hoạch quản lý thi công) live data from Modules 1, 2, 3
    if (typeof applyCmpHostSync === "function" && activeDossierId === "cmp") {
      applyCmpHostSync(meta);
    }

    // Sync TVGS Logo on covers & topbar
    const tvgsSrc = meta.tvgsLogo || "";
    const applyTvgs = function(cleanTvgs) {
      document.querySelectorAll(".js-cover-tvgs-slot").forEach(slot => {
        const img = slot.querySelector(".js-cover-tvgs-logo");
        if (cleanTvgs && img) {
          img.src = cleanTvgs;
          slot.classList.add("visible");
        } else {
          slot.classList.remove("visible");
        }
      });
      const topTvgs = document.getElementById("topbarTvgsLogo");
      if (topTvgs) {
        if (cleanTvgs) {
          topTvgs.src = cleanTvgs;
          topTvgs.classList.add("visible");
        } else {
          topTvgs.classList.remove("visible");
        }
      }
    };
    if (tvgsSrc) trimLogoWhitespace(tvgsSrc, applyTvgs);
    else applyTvgs("");

    // Sync Contractor Logo (auto-trim whitespace so print header logo stays crisp & well-proportioned)
    const cbcSrc = meta.contractorLogo || SHARED_ASSETS.cbcLogo;
    if (cbcSrc) {
      trimLogoWhitespace(cbcSrc, function(cleanCbc) {
        const finalSrc = cleanCbc || cbcSrc;
        document.querySelectorAll('img[data-asset="cbcLogo"]').forEach(img => {
          img.src = finalSrc;
        });
      });
    }
  }


  // ==================== CTT INTERACTIVE EDITOR & IMAGE/LAYOUT SUITE ====================
  function compressUploadImage(file, maxW, mime, quality, cb) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxW ? (maxW / img.width) : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        try { cb(c.toDataURL(mime, quality)); } catch (_) { cb(ev.target.result); }
      };
      img.onerror = () => cb(ev.target.result);
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  // ---- Per-Figure Image Upload & Replace (All 32 Visual Plates) ----
  const FIG_IMG_KEY = "cbc_ctt_custom_imgs_v1";
  const figureImgInput = document.getElementById("figureImgInput");
  let customFigImgs = {};
  let activeFigureTarget = null;

  function loadCustomFigImgs() {
    try {
      const raw = localStorage.getItem(FIG_IMG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") customFigImgs = parsed;
      }
    } catch (e) {}
  }

  function saveCustomFigImgs() {
    try {
      localStorage.setItem(FIG_IMG_KEY, JSON.stringify(customFigImgs));
      notifyHostCttChanged();
      return true;
    } catch (e) {
      notifyHostCttChanged();
      return false;
    }
  }

  function isViewerOnly() {
    return document.body.classList.contains("cbc-viewer-only");
  }

  function applyCustomFigureImage(card, img, assetKey, file) {
    if (isViewerOnly()) return;
    if (!file || !file.type || !file.type.startsWith("image/")) {
      showToast("Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP...)");
      return;
    }
    compressUploadImage(file, 960, "image/webp", 0.74, (dataUrl) => {
      img.src = dataUrl;
      card.classList.add("has-custom-img");
      if (assetKey.startsWith("custom_fig_")) {
        const rec = insertedFigsList.find(x => x.id === assetKey);
        if (rec) {
          rec.dataUrl = dataUrl;
          saveInsertedFigs();
        }
      }
      customFigImgs[assetKey] = dataUrl;
      const saved = saveCustomFigImgs();
      showToast(saved ? "Đã thay hình ảnh & lưu tự động" : "Đã thay hình ảnh (lưu trong phiên hiện tại)");
    });
  }

  function getCardFigureMeta(card) {
    if (!card) return null;
    const img = card.querySelector("img[data-asset]") || card.querySelector("img");
    if (!img) return null;
    let assetKey = img.dataset.asset || "";
    if (!assetKey) {
      const srcAttr = img.getAttribute("src") || "";
      const m = srcAttr.match(/([^/?#]+)\.[a-z0-9]+(?:[?#].*)?$/i);
      if (m) {
        assetKey = m[1];
        img.dataset.asset = assetKey;
      }
    }
    if (!assetKey) return null;
    if (!img.dataset.origSrc) {
      img.dataset.origSrc = img.getAttribute("src") || SHARED_ASSETS[assetKey] || ("assets/" + assetKey + ".webp");
    }
    return { img, assetKey };
  }

  function initFigureUploadControls() {
    loadCustomFigImgs();
    document.querySelectorAll("#ctt-docBody .diagram-card").forEach((card) => {
      if (card._cttUploadWired) return;
      card._cttUploadWired = true;
      const meta = getCardFigureMeta(card);
      if (!meta) return;
      const { img, assetKey } = meta;
      if (customFigImgs[assetKey]) {
        img.src = customFigImgs[assetKey];
        card.classList.add("has-custom-img");
      }

      const bar = document.createElement("div");
      bar.className = "img-upload-bar no-print";

      const btnUpload = document.createElement("button");
      btnUpload.type = "button";
      btnUpload.className = "img-upload-btn";
      btnUpload.title = "Tải lên hình ảnh khác để thay thế ảnh này";
      btnUpload.textContent = "📷 Thay ảnh";
      btnUpload.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isViewerOnly()) return;
        activeFigureTarget = { card, img, assetKey };
        if (figureImgInput) figureImgInput.click();
      });

      const btnReset = document.createElement("button");
      btnReset.type = "button";
      btnReset.className = "img-upload-btn img-reset-btn";
      btnReset.title = "Khôi phục hình ảnh gốc";
      btnReset.textContent = "↺ Ảnh gốc";
      btnReset.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isViewerOnly()) return;
        delete customFigImgs[assetKey];
        saveCustomFigImgs();
        img.src = img.dataset.origSrc || SHARED_ASSETS[assetKey] || ("assets/" + assetKey + ".webp");
        card.classList.remove("has-custom-img");
        showToast("Đã khôi phục hình ảnh gốc");
      });

      bar.appendChild(btnUpload);
      bar.appendChild(btnReset);
      const btnDelete = document.createElement("button");
      btnDelete.type = "button";
      btnDelete.className = "img-upload-btn img-delete-btn";
      btnDelete.title = "Xoá hình ảnh không cần thiết & tự cân chỉnh lại bố cục";
      btnDelete.textContent = "🗑 Xoá ảnh";
      btnDelete.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteFigureCard(assetKey);
      });

      bar.appendChild(btnDelete);

      card.appendChild(bar);

      // Drag & drop support onto any figure card
      card.addEventListener("dragover", (e) => {
        if (isViewerOnly()) return;
        e.preventDefault();
        card.classList.add("drag-over");
      });
      card.addEventListener("dragleave", () => card.classList.remove("drag-over"));
      card.addEventListener("drop", (e) => {
        if (isViewerOnly()) return;
        e.preventDefault();
        card.classList.remove("drag-over");
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) applyCustomFigureImage(card, img, assetKey, f);
      });
    });

    if (figureImgInput && !figureImgInput._cttWired) {
      figureImgInput._cttWired = true;
      figureImgInput.addEventListener("change", (e) => {
        const f = e.target.files && e.target.files[0];
        if (f && activeFigureTarget) {
          applyCustomFigureImage(activeFigureTarget.card, activeFigureTarget.img, activeFigureTarget.assetKey, f);
        }
        figureImgInput.value = "";
      });
    }
  }

  // ---- Delete Unnecessary Figures & Auto-Reflow Presentation Layout ----
  const DELETED_FIG_KEY = "cbc_ctt_deleted_imgs_v1";
  const AUTO_LAYOUT_KEY = "cbc_ctt_auto_layout_v1";
  let deletedFigKeys = new Set();
  let autoLayoutEnabled = true;

  function loadLayoutPrefs() {
    try {
      const rawDel = localStorage.getItem(DELETED_FIG_KEY);
      if (rawDel) {
        const arr = JSON.parse(rawDel);
        if (Array.isArray(arr)) deletedFigKeys = new Set(arr);
      }
    } catch (e) {}
    try {
      const rawAuto = localStorage.getItem(AUTO_LAYOUT_KEY);
      if (rawAuto !== null) autoLayoutEnabled = (rawAuto === "1");
    } catch (e) {}
  }

  function saveDeletedFigs() {
    try { localStorage.setItem(DELETED_FIG_KEY, JSON.stringify([...deletedFigKeys])); } catch (e) {}
    notifyHostCttChanged();
  }

  function saveAutoLayoutPref() {
    try { localStorage.setItem(AUTO_LAYOUT_KEY, autoLayoutEnabled ? "1" : "0"); } catch (e) {}
    notifyHostCttChanged();
  }

  function unwrapAutoFigRows(root) {
    if (!root) return;
    root.querySelectorAll(".auto-fig-row").forEach(row => {
      const parent = row.parentNode;
      if (!parent) return;
      while (row.firstChild) {
        parent.insertBefore(row.firstChild, row);
      }
      parent.removeChild(row);
    });
  }

  function updateFigureNumbering(root) {
    if (!root) return;
    let visIndex = 0;
    root.querySelectorAll(".diagram-card").forEach(card => {
      const capVi = card.querySelector("figcaption .lang-vi");
      const capEn = card.querySelector("figcaption .lang-en");
      [capVi, capEn].forEach(el => {
        if (!el) return;
        const old = el.querySelector(".fig-num-badge");
        if (old) old.remove();
      });
      if (card.classList.contains("is-deleted")) return;
      visIndex++;
      if (capVi) {
        const bVi = document.createElement("span");
        bVi.className = "fig-num-badge";
        bVi.textContent = "Hình " + visIndex + ":";
        capVi.insertBefore(bVi, capVi.firstChild);
      }
      if (capEn) {
        const bEn = document.createElement("span");
        bEn.className = "fig-num-badge";
        bEn.textContent = "Fig. " + visIndex + ":";
        capEn.insertBefore(bEn, capEn.firstChild);
      }
    });
  }

  function rebalanceDocumentLayout() {
    const docBody = document.getElementById("ctt-docBody");
    if (!docBody) return;

    // 1. Unwrap previous auto-grid rows to restore clean base tree
    unwrapAutoFigRows(docBody);

    // 2. Sync deleted state on all cards
    docBody.querySelectorAll(".diagram-card").forEach(card => {
      const meta = getCardFigureMeta(card);
      const img = meta ? meta.img : null;
      const key = meta ? meta.assetKey : "";
      const isDel = key && deletedFigKeys.has(key);
      card.classList.toggle("is-deleted", !!isDel);
      card.classList.remove("fig-solo", "fig-span-full");
    });

    // 3. Toggle body auto-layout class & button state
    document.body.classList.toggle("auto-layout-on", autoLayoutEnabled);
    const btnAuto = document.getElementById("btnAutoLayout");
    if (btnAuto) {
      btnAuto.classList.toggle("auto-on", autoLayoutEnabled);
      btnAuto.textContent = autoLayoutEnabled ? "✦ Tự cân chỉnh: BẬT" : "✦ Tự cân chỉnh: TẮT";
    }

    // 4. Re-number visible figures sequentially
    updateFigureNumbering(docBody);

    // 5. Mark sections with 0 visible figures & group consecutive visible figures cleanly
    const containers = [...docBody.querySelectorAll(".doc-section")];
    if (!containers.length) containers.push(docBody);

    containers.forEach(container => {
      const visibleCards = [...container.querySelectorAll(".diagram-card:not(.is-deleted)")];
      container.classList.toggle("no-visible-figures", visibleCards.length === 0);

      if (!autoLayoutEnabled) return;

      // Scan direct children for runs of consecutive visible .diagram-card elements
      // (skipping hidden .is-deleted cards so neighbors re-pair seamlessly)
      const children = [...container.children];
      let run = [];
      const flushRun = () => {
        if (run.length === 1) {
          run[0].classList.add("fig-solo");
        } else if (run.length >= 2) {
          const row = document.createElement("div");
          row.className = "auto-fig-row";
          container.insertBefore(row, run[0]);
          run.forEach(c => row.appendChild(c));
          if (run.length % 2 === 1) {
            run[run.length - 1].classList.add("fig-span-full");
          }
        }
        run = [];
      };

      children.forEach(ch => {
        if (ch.classList && ch.classList.contains("diagram-card")) {
          if (!ch.classList.contains("is-deleted")) {
            run.push(ch);
          }
          // Hidden deleted card is transparent to consecutive grouping
        } else if (ch.classList && ch.classList.contains("ctt-row-deleted")) {
          // Hidden deleted text row is transparent so neighboring figures re-pair seamlessly
        } else {
          flushRun();
        }
      });
      flushRun();
    });

    // 6. Update Restore button badge
    const delCount = deletedFigKeys.size;
    const btnRes = document.getElementById("btnRestoreDeletedImgs");
    const cntEl = document.getElementById("deletedImgsCount");
    if (cntEl) cntEl.textContent = String(delCount);
    if (btnRes) btnRes.classList.toggle("has-deleted", delCount > 0);
  }

  function deleteFigureCard(assetKey) {
    if (isViewerOnly()) return;
    if (!assetKey) return;
    if (assetKey.startsWith("custom_fig_")) {
      removeInsertedFigure(assetKey);
      return;
    }
    deletedFigKeys.add(assetKey);
    saveDeletedFigs();
    rebalanceDocumentLayout();
    showToast(autoLayoutEnabled
      ? "Đã xoá ảnh & tự động cân chỉnh lại bố cục hồ sơ"
      : "Đã xoá hình ảnh khỏi hồ sơ");
  }

  function restoreFigureCard(assetKey) {
    if (isViewerOnly()) return;
    if (!assetKey) return;
    deletedFigKeys.delete(assetKey);
    saveDeletedFigs();
    rebalanceDocumentLayout();
    renderDeletedImgsModal();
    if (deletedFigKeys.size === 0) closeDeletedModal();
    showToast("Đã khôi phục hình ảnh & cập nhật bố cục");
  }

  function restoreAllDeletedFigures() {
    if (isViewerOnly()) return;
    deletedFigKeys.clear();
    saveDeletedFigs();
    rebalanceDocumentLayout();
    closeDeletedModal();
    showToast("Đã khôi phục toàn bộ hình ảnh & cân chỉnh bố cục");
  }

  const deletedImgsModal = document.getElementById("deletedImgsModal");
  function renderDeletedImgsModal() {
    const listEl = document.getElementById("deletedImgsList");
    if (!listEl) return;
    listEl.innerHTML = "";
    const docBody = document.getElementById("ctt-docBody");
    if (!docBody) return;

    let count = 0;
    docBody.querySelectorAll(".diagram-card").forEach(card => {
      const meta = getCardFigureMeta(card);
      if (!meta) return;
      const img = meta.img;
      const key = meta.assetKey;
      if (!deletedFigKeys.has(key)) return;
      count++;
      const capVi = card.querySelector("figcaption .lang-vi");
      const label = (capVi ? capVi.textContent.trim() : (img.alt || key));

      const row = document.createElement("div");
      row.className = "deleted-item-row";

      const thumb = document.createElement("img");
      thumb.className = "deleted-item-thumb";
      thumb.src = img.src || img.dataset.origSrc || SHARED_ASSETS[key] || ("assets/" + key + ".webp");
      thumb.alt = label;

      const info = document.createElement("div");
      info.className = "deleted-item-info";
      info.textContent = label;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mini-btn";
      btn.textContent = "↺ Khôi phục";
      btn.addEventListener("click", () => restoreFigureCard(key));

      row.appendChild(thumb);
      row.appendChild(info);
      row.appendChild(btn);
      listEl.appendChild(row);
    });

    if (count === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "font-size:12.5px;color:#64748b;text-align:center;padding:16px 0;";
      empty.textContent = "Hiện không có hình ảnh nào bị xoá.";
      listEl.appendChild(empty);
    }
  }

  function openDeletedModal() {
    if (isViewerOnly()) return;
    renderDeletedImgsModal();
    if (deletedImgsModal) deletedImgsModal.classList.add("open");
  }
  function closeDeletedModal() {
    if (deletedImgsModal) deletedImgsModal.classList.remove("open");
  }

  const btnAutoLayoutEl = document.getElementById("btnAutoLayout");
  if (btnAutoLayoutEl) {
    btnAutoLayoutEl.addEventListener("click", () => {
      if (isViewerOnly()) return;
      autoLayoutEnabled = !autoLayoutEnabled;
      saveAutoLayoutPref();
      rebalanceDocumentLayout();
      showToast(autoLayoutEnabled
        ? "Đã bật chế độ tự cân chỉnh bố cục hồ sơ"
        : "Đã tắt tự cân chỉnh (hiển thị xếp dọc tiêu chuẩn)");
    });
  }
  const btnRestoreDeletedEl = document.getElementById("btnRestoreDeletedImgs");
  if (btnRestoreDeletedEl) btnRestoreDeletedEl.addEventListener("click", openDeletedModal);
  const btnCloseDel1 = document.getElementById("btnCloseDeletedModal");
  const btnCloseDel2 = document.getElementById("btnCloseDeletedModal2");
  if (btnCloseDel1) btnCloseDel1.addEventListener("click", closeDeletedModal);
  if (btnCloseDel2) btnCloseDel2.addEventListener("click", closeDeletedModal);
  if (deletedImgsModal) {
    deletedImgsModal.addEventListener("click", (e) => { if (e.target === deletedImgsModal) closeDeletedModal(); });
  }
  const btnRestoreAllEl = document.getElementById("btnRestoreAllDeleted");
  if (btnRestoreAllEl) btnRestoreAllEl.addEventListener("click", restoreAllDeletedFigures);

  loadLayoutPrefs();



  // ---- Unified Bilingual Content & Caption Editor + Technical VI->EN Auto-Translator ----
  const CONTENT_STORAGE_KEY = "cbc_jakob_ctt_custom_content_v2";
  const EDIT_MODE_STORAGE_KEY = "cbc_jakob_ctt_edit_mode_v2";
  let customContentMap = {};
  const originalContentMap = {};
  let editModeEnabled = true;

  function loadContentEdits() {
    try {
      const raw = localStorage.getItem(CONTENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") customContentMap = parsed;
      }
      const em = localStorage.getItem(EDIT_MODE_STORAGE_KEY);
      if (em === "0") editModeEnabled = false;
    } catch (e) {}
  }

  function saveContentEdits() {
    try {
      localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(customContentMap));
    } catch (e) {}
    notifyHostCttChanged();
    updateResetAllButton();
  }

  function updateResetAllButton() {
    const count = Object.keys(customContentMap).length;
    const btn = document.getElementById("btnResetAllEdits");
    const cntEl = document.getElementById("editedBlocksCount");
    if (cntEl) cntEl.textContent = String(count);
    if (btn) btn.classList.toggle("has-edits", count > 0);
  }

  // Standard Construction / FIDIC / MEP-CSA Technical English Glossary (sorted longest-first)
  const TECH_VI_EN_GLOSSARY = [
    ["hình ảnh khảo sát hiện trạng khu đất", "Site Survey Photos"],
    ["đường điện và mương thoát nước kcn", "Existing Power Line & Industrial Park Drainage Ditch"],
    ["mặt bằng bố trí văn phòng công trường", "Site Office Layout Plan"],
    ["tổng mặt bằng bố trí công trường", "Construction Master Site Layout"],
    ["tổng mặt bằng thi công", "Construction Master Site Layout"],
    ["tổng mặt bằng bố trí", "Master Site Layout"],
    ["tổng mặt bằng", "Master Site Layout"],
    ["bảng phối cảnh thông tin dự án", "Project Perspective Information Board"],
    ["bảng thông tin dự án", "Project Information Board"],
    ["ban chỉ huy công trường", "Site Management Board (SMB)"],
    ["bộ phận cung ứng vật tư", "Procurement & Material Supply Department"],
    ["bộ phận máy móc thiết bị", "Plant & Equipment Department"],
    ["bộ phận an toàn lao động", "Occupational Health, Safety & Environment (HSE) Department"],
    ["bộ phận nhân sự", "Human Resources Department"],
    ["bộ phận tài chính", "Finance & Accounting Department"],
    ["bộ phận thí nghiệm hiện trường", "Site Quality Testing & Laboratory Division"],
    ["biện pháp thi công", "Method Statement"],
    ["kế hoạch công tác tạm", "Site Facilities Plan"],
    ["công tác chuẩn bị", "Preparation Works"],
    ["tổ chức bố trí thi công tại công trường", "Site Construction Organization & Layout"],
    ["công tác nhận mặt bằng thi công", "Site Handover & Survey Works"],
    ["mạng lưới định vị chuẩn", "Standard Survey Control Network"],
    ["cao độ chuẩn", "Benchmark Elevation"],
    ["mốc chuẩn", "Survey Benchmark"],
    ["máy thủy bình", "Automatic Optical Level"],
    ["máy toàn đạc điện tử", "Electronic Total Station"],
    ["tổ trắc đạc", "Surveying Team"],
    ["cán bộ kỹ thuật", "Site Engineer"],
    ["tư vấn giám sát", "Supervision Consultant"],
    ["nhà thầu chính", "Main Contractor"],
    ["nhà thầu phụ", "Subcontractor"],
    ["chủ đầu tư", "Employer / Owner"],
    ["xưởng gia công cốt thép", "Rebar Fabrication Workshop"],
    ["xưởng gia công thép", "Rebar Fabrication Workshop"],
    ["điểm tập kết khẩn cấp", "Emergency Muster Point"],
    ["khu vực hút thuốc", "Designated Smoking Area"],
    ["nhà vệ sinh công nhân", "Worker Restroom Facilities"],
    ["nhà vệ sinh", "Restroom / Toilet Facilities"],
    ["tập kết rác thải", "Waste Collection Area"],
    ["tập kết rác", "Waste Collection Area"],
    ["biển báo an toàn", "Safety Signage"],
    ["nội quy công trường", "Site Rules & Regulations"],
    ["an toàn lao động", "Occupational Health & Safety (HSE)"],
    ["phòng cháy chữa cháy", "Fire Protection & Fighting (PCCC)"],
    ["bình chữa cháy", "Portable Fire Extinguisher"],
    ["cầu rửa xe", "Wheel Washing Bay"],
    ["nhà bảo vệ", "Security Guard House"],
    ["hàng rào tạm", "Temporary Site Hoarding / Fence"],
    ["cổng ra vào", "Site Access Gate"],
    ["cổng chính", "Main Access Gate"],
    ["cổng phụ", "Secondary Access Gate"],
    ["văn phòng công trường", "Site Office"],
    ["văn phòng công trình", "Site Office"],
    ["văn phòng tạm", "Temporary Site Office"],
    ["bãi đậu xe", "Parking Area"],
    ["bãi để xe", "Parking Area"],
    ["kho vật tư", "Material Storage Warehouse"],
    ["kho bãi", "Material Laydown & Storage Yard"],
    ["lán trại", "Temporary Site Shed"],
    ["cẩu tháp", "Tower Crane"],
    ["vận thăng", "Material Hoist"],
    ["trạm biến áp", "Transformer Substation"],
    ["tủ điện tổng", "Main Switchboard (MSB)"],
    ["tủ điện thi công", "Construction Distribution Board (DB-CONS)"],
    ["tủ điện", "Electrical Distribution Panel"],
    ["sơ đồ nguyên lý", "Single-Line Diagram (SLD)"],
    ["hệ thống cấp điện", "Temporary Power Supply System"],
    ["cấp điện thi công", "Temporary Construction Power Supply"],
    ["chiếu sáng thi công", "Construction Site Lighting"],
    ["hệ thống cấp thoát nước", "Temporary Water Supply & Drainage System"],
    ["cấp thoát nước", "Water Supply & Drainage"],
    ["bơm thoát nước", "Stormwater Drainage Pump"],
    ["mương thoát nước", "Stormwater Drainage Ditch"],
    ["giao thông nội bộ", "Internal Site Traffic Circulation"],
    ["đường tạm", "Temporary Access Road"],
    ["thông tin liên lạc", "Site Communication System"],
    ["camera an ninh", "Security CCTV System"],
    ["mặt đứng chi tiết", "Detailed Elevation"],
    ["mặt cắt chi tiết", "Detailed Cross-Section"],
    ["mặt bằng bố trí", "Layout Plan"],
    ["phối cảnh 3d", "3D Perspective"],
    ["mặt đứng", "Elevation"],
    ["mặt cắt", "Cross-Section"],
    ["mặt bằng", "Plan"],
    ["phối cảnh", "Perspective"],
    ["hình ảnh thực tế", "Site Reference Photo"],
    ["hình ảnh minh họa", "Reference Illustration"],
    ["hình ảnh tham khảo", "Reference Photo"],
    ["hình ảnh khảo sát", "Site Survey Photo"],
    ["hiện trạng khu đất", "Existing Site Conditions"],
    ["đường điện", "Power Line"],
    ["khu công nghiệp", "Industrial Park"],
    ["nghiệm thu", "Inspection & Acceptance"],
    ["chất lượng công trình", "Construction Quality"],
    ["tiến độ thi công", "Construction Schedule"],
    ["yêu cầu kỹ thuật", "Technical Specifications"],
    ["nhà xưởng", "Factory Building"],
    ["công trường", "Construction Site"],
    ["công trình", "Project / Works"],
    ["thi công", "Construction"],
    ["vật tư", "Materials"],
    ["thiết bị", "Equipment"],
    ["phương án 1", "Option 1"],
    ["phương án 2", "Option 2"],
    ["loại 1", "Type 1"],
    ["loại 2", "Type 2"],
    ["bchct", "SMB"],
    ["pccc", "Fire Protection (PCCC)"],
    ["kcn", "Industrial Park"],
    ["dự án", "Project"],
    ["giai đoạn", "Phase"],
    ["chi tiết", "Detail"],
    ["khu vực", "Area"],
    ["vị trí", "Location"],
    ["lắp đặt", "Install"],
    ["bố trí", "Arrange"],
    ["xây dựng", "Construct"],
    ["kiểm tra", "Inspect"],
    ["bảo trì", "Maintain"],
    ["tại", "at"],
    ["và", "&"]
  ];

  // Post-processing rules to upgrade literal machine output into standard construction engineering English
  const TECH_EN_POLISH_RULES = [
    [/\bSite Command (?:Board|Committee)\b/gi, "Site Management Board"],
    [/\bSite Control Board\b/gi, "Site Management Board"],
    [/\bConstruction Command Board\b/gi, "Site Management Board"],
    [/\bconstruction measures?\b/gi, "construction method statement"],
    [/\bcar wash(?:ing)? bridge\b/gi, "wheel washing bay"],
    [/\bvehicle wash(?:ing)? bridge\b/gi, "wheel washing bay"],
    [/\bwater level machine\b/gi, "automatic optical level"],
    [/\bgradienter\b/gi, "optical level"],
    [/\blabor safety\b/gi, "occupational health & safety (HSE)"],
    [/\bwork safety\b/gi, "occupational health & safety (HSE)"],
    [/\bfire prevention and fighting\b/gi, "fire protection & fighting"],
    [/\btemporary fence\b/gi, "temporary site hoarding"],
    [/\brebar processing workshop\b/gi, "rebar fabrication workshop"],
    [/\bsteel processing workshop\b/gi, "rebar fabrication workshop"],
    [/\bsupervisory consultant\b/gi, "Supervision Consultant"],
    [/\btechnical officers?\b/gi, "site engineers"],
    [/\btechnical staff\b/gi, "site engineering staff"],
    [/\bsurveying team\b/gi, "surveying team"],
    [/\bpower cabinet\b/gi, "electrical distribution panel"],
    [/\bmain electrical cabinet\b/gi, "Main Switchboard (MSB)"],
    [/\bconstruction electrical cabinet\b/gi, "Construction Distribution Board (DB-CONS)"],
    [/\bsub-?gate\b/gi, "secondary access gate"],
    [/\bsecurity\s+security\b/gi, "security"],
    [/\bemergency assembly point\b/gi, "Emergency Muster Point"],
    [/\bcollecting garbage\b/gi, "waste collection"],
    [/\btrash collection area\b/gi, "waste collection area"],
    [/\bmaster plan\b/gi, "master site layout"],
    [/\bthe Bidder\b/g, "the Contractor"]
  ];

  function applyTechnicalEnPolish(enText, isAllCapsHeading) {
    let out = String(enText || "").trim();
    if (!out) return "";
    TECH_EN_POLISH_RULES.forEach(([re, rep]) => {
      out = out.replace(re, rep);
    });
    out = out.replace(/\s{2,}/g, " ").trim();
    if (isAllCapsHeading) return out.toUpperCase();
    return out;
  }

  function translateOfflineTechnical(viText, isAllCapsHeading) {
    let out = String(viText || "").trim();
    if (!out) return "";
    TECH_VI_EN_GLOSSARY.forEach(([vi, en]) => {
      const esc = vi.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp("(^|[\\s,.;:()\\-/])" + esc + "(?=$|[\\s,.;:()\\-/])", "gi");
      out = out.replace(re, (m, p1) => p1 + en);
    });
    out = applyTechnicalEnPolish(out, isAllCapsHeading);
    if (!isAllCapsHeading && out.length > 0) {
      out = out.charAt(0).toUpperCase() + out.slice(1);
    }
    return out;
  }

  async function translateTechnicalViToEn(viText, opts) {
    const options = opts || {};
    const raw = String(viText || "").trim();
    if (!raw) return { text: "", mode: "empty" };

    // Preserve leading bullet marker ("- ", "+ ", "• ") or sub-item prefix ("a. ", "b. ")
    let prefix = "";
    let core = raw;
    const mBullet = raw.match(/^([-+•]\s+|[a-z]\.\s+)/i);
    if (mBullet) {
      prefix = mBullet[1];
      core = raw.slice(prefix.length).trim();
    }
    if (!core) return { text: raw, mode: "empty" };

    let translated = "";
    let mode = "offline";

    if (typeof fetch === "function") {
      // 1. Primary: Google Translate public endpoint
      try {
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const tId = ctrl ? setTimeout(() => ctrl.abort(), 4000) : null;
        const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=vi&tl=en&dt=t&q=" + encodeURIComponent(core);
        const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
        if (tId) clearTimeout(tId);
        if (res && res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && Array.isArray(data[0])) {
            const joined = data[0].map(seg => (Array.isArray(seg) && seg[0]) ? seg[0] : "").join("").trim();
            if (joined) {
              translated = joined;
              mode = "online";
            }
          }
        }
      } catch (e) {}

      // 2. Secondary: MyMemory API
      if (!translated) {
        try {
          const ctrl2 = typeof AbortController !== "undefined" ? new AbortController() : null;
          const tId2 = ctrl2 ? setTimeout(() => ctrl2.abort(), 4000) : null;
          const url2 = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(core) + "&langpair=vi|en";
          const res2 = await fetch(url2, ctrl2 ? { signal: ctrl2.signal } : undefined);
          if (tId2) clearTimeout(tId2);
          if (res2 && res2.ok) {
            const d2 = await res2.json();
            const txt2 = d2 && d2.responseData && d2.responseData.translatedText;
            if (txt2 && txt2.trim()) {
              translated = txt2.trim();
              mode = "online";
            }
          }
        } catch (e) {}
      }
    }

    if (translated) {
      translated = applyTechnicalEnPolish(translated, !!options.allCaps);
    } else {
      translated = translateOfflineTechnical(core, !!options.allCaps);
      mode = "offline";
    }

    return { text: prefix + translated, mode };
  }

  function extractCaptionPureText(el) {
    if (!el) return "";
    const existing = el.querySelector(".cap-text");
    if (existing) return existing.textContent.trim();
    const clone = el.cloneNode(true);
    const badge = clone.querySelector(".fig-num-badge");
    if (badge) badge.remove();
    return clone.textContent.trim();
  }

  function wrapCaptionEditableSpan(el, initialText) {
    if (!el) return null;
    let span = el.querySelector(".cap-text");
    if (!span) {
      const badge = el.querySelector(".fig-num-badge");
      el.textContent = "";
      if (badge) {
        badge.setAttribute("contenteditable", "false");
        el.appendChild(badge);
      }
      span = document.createElement("span");
      span.className = "cap-text bi-edit-target";
      span.setAttribute("spellcheck", "false");
      span.textContent = initialText;
      el.appendChild(span);
    } else {
      span.textContent = initialText;
    }
    return span;
  }

  function syncTocLabelIfHeading(container, newViText) {
    const hid = container && container.id;
    if (!hid) return;
    const tocLink = document.querySelector('#toc-ctt a[href="#' + hid + '"]');
    if (!tocLink) return;
    const numEl = container.querySelector(".sec-num, .sub-num");
    const prefix = numEl ? (numEl.textContent.trim() + " ") : "";
    tocLink.textContent = prefix + newViText;
  }

  function applyEditModeState() {
    const canEdit = editModeEnabled && !isViewerOnly();
    document.body.classList.toggle("edit-mode-on", canEdit);
    const btn = document.getElementById("btnToggleEditMode");
    if (btn) {
      btn.classList.toggle("active", canEdit);
      btn.textContent = canEdit ? "✏ Sửa & Dịch: BẬT" : "✏ Sửa & Dịch: TẮT";
    }
    document.querySelectorAll("#ctt-docBody .bi-edit-target").forEach(el => {
      el.setAttribute("contenteditable", canEdit ? "true" : "false");
    });
  }

  function wireBilingualPair(cfg) {
    const { key, hostEl, barParent, viEl, enEl, allCaps, imgEl, headingEl } = cfg;
    if (!viEl || !enEl || !hostEl || !barParent) return;

    const origVi = viEl.textContent.trim();
    const origEn = enEl.textContent.trim();
    originalContentMap[key] = { vi: origVi, en: origEn };

    hostEl.classList.add("bi-editable");
    hostEl.dataset.editKey = key;
    viEl.classList.add("bi-edit-target");
    enEl.classList.add("bi-edit-target");
    viEl.setAttribute("spellcheck", "false");
    enEl.setAttribute("spellcheck", "false");
    viEl.title = "Bấm để sửa tiếng Việt (tự động dịch sang tiếng Anh kỹ thuật; xóa hết chữ để tự xóa dòng)";
    enEl.title = "Bấm để chỉnh sửa trực tiếp bản tiếng Anh";

    if (typeof wireCmpPlainTextPaste === "function") {
      wireCmpPlainTextPaste(viEl);
      wireCmpPlainTextPaste(enEl);
    }

    const rowTarget = imgEl ? barParent : hostEl;
    const setCttRowDeleted = (del) => {
      if (rowTarget) rowTarget.classList.toggle("ctt-row-deleted", !!del);
      if (headingEl && headingEl.id) {
        const tocLink = document.querySelector('#toc-ctt a[href="#' + headingEl.id + '"]');
        if (tocLink) tocLink.classList.toggle("ctt-row-deleted", !!del);
      }
    };

    const saved = customContentMap[key];
    if (saved) {
      viEl.textContent = saved.vi;
      enEl.textContent = saved.en;
      hostEl.classList.add("has-custom-edit");
      if (saved.deleted || !String(saved.vi || "").trim()) {
        setCttRowDeleted(true);
      } else {
        if (imgEl && saved.vi) imgEl.alt = saved.vi;
        if (headingEl && saved.vi) syncTocLabelIfHeading(headingEl, saved.vi);
      }
    }

    const editBar = document.createElement("div");
    editBar.className = "bi-edit-bar no-print";

    const btnTrans = document.createElement("button");
    btnTrans.type = "button";
    btnTrans.className = "bi-action-btn";
    btnTrans.textContent = "🌐 Dịch chuẩn KT";
    btnTrans.title = "Dịch lại tiếng Việt sang tiếng Anh chuyên ngành xây dựng";

    const btnReset = document.createElement("button");
    btnReset.type = "button";
    btnReset.className = "bi-action-btn bi-reset-btn";
    btnReset.textContent = "↺ Khôi phục gốc";
    btnReset.title = "Khôi phục đoạn nội dung song ngữ ban đầu";

    const statusTag = document.createElement("span");
    statusTag.className = "bi-status-tag";

    editBar.appendChild(btnTrans);
    editBar.appendChild(btnReset);
    editBar.appendChild(statusTag);
    barParent.appendChild(editBar);

    let debounceTimer = null;
    let translateSeq = 0;

    async function triggerTranslate(showNotice) {
      if (isViewerOnly()) return;
      const viNow = viEl.textContent.trim();
      if (!viNow) return;
      const seq = ++translateSeq;
      enEl.classList.add("is-translating");
      hostEl.classList.add("is-busy");
      barParent.classList.add("is-busy");
      statusTag.textContent = "Đang dịch chuẩn kỹ thuật...";

      const res = await translateTechnicalViToEn(viNow, { allCaps: !!allCaps });
      if (seq !== translateSeq) return;

      enEl.classList.remove("is-translating");
      hostEl.classList.remove("is-busy");
      barParent.classList.remove("is-busy");

      if (res.text) enEl.textContent = res.text;
      customContentMap[key] = { vi: viNow, en: enEl.textContent.trim() };
      saveContentEdits();
      hostEl.classList.add("has-custom-edit");
      if (imgEl) imgEl.alt = viNow;
      if (headingEl) syncTocLabelIfHeading(headingEl, viNow);

      statusTag.textContent = res.mode === "online" ? "✓ Đã dịch tiếng Anh kỹ thuật" : "✓ Đã dịch (từ điển KT offline)";
      setTimeout(() => {
        if (statusTag.textContent.startsWith("✓")) statusTag.textContent = "";
      }, 2800);
      if (showNotice) {
        showToast(res.mode === "online"
          ? "Đã cập nhật & tự động dịch sang tiếng Anh kỹ thuật"
          : "Đã cập nhật & dịch bằng từ điển kỹ thuật offline");
      }
    }

    viEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        viEl.blur();
      }
    });

    viEl.addEventListener("input", () => {
      const viNow = viEl.textContent.trim();
      customContentMap[key] = { vi: viNow, en: enEl.textContent.trim() };
      saveContentEdits();
      hostEl.classList.add("has-custom-edit");
      if (imgEl) imgEl.alt = viNow;
      if (headingEl) syncTocLabelIfHeading(headingEl, viNow);
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => triggerTranslate(false), 950);
    });

    viEl.addEventListener("blur", () => {
      clearTimeout(debounceTimer);
      const viNow = viEl.textContent.replace(/\u00a0/g, " ").trim();
      if (!viNow) {
        customContentMap[key] = { vi: "", en: "", deleted: true };
        saveContentEdits();
        hostEl.classList.add("has-custom-edit");
        setCttRowDeleted(true);
        rebalanceDocumentLayout();
        updateResetAllButton();
        showToast("Đã tự động xóa dòng trống & cân chỉnh lại bố cục toàn văn bản");
        return;
      }
      if (viNow !== originalContentMap[key].vi) {
        triggerTranslate(true);
      }
    });

    enEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        enEl.blur();
      }
    });

    enEl.addEventListener("input", () => {
      customContentMap[key] = { vi: viEl.textContent.trim(), en: enEl.textContent.trim() };
      saveContentEdits();
      hostEl.classList.add("has-custom-edit");
    });

    enEl.addEventListener("blur", () => {
      const curEn = enEl.textContent.trim();
      if (curEn !== originalContentMap[key].en) {
        customContentMap[key] = { vi: viEl.textContent.trim(), en: curEn };
        saveContentEdits();
        showToast("Đã lưu chỉnh sửa tiếng Anh");
      }
    });

    btnTrans.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerTranslate(true);
    });

    btnReset.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      delete customContentMap[key];
      saveContentEdits();
      viEl.textContent = originalContentMap[key].vi;
      enEl.textContent = originalContentMap[key].en;
      hostEl.classList.remove("has-custom-edit");
      setCttRowDeleted(false);
      if (imgEl) imgEl.alt = originalContentMap[key].vi;
      if (headingEl) syncTocLabelIfHeading(headingEl, originalContentMap[key].vi);
      statusTag.textContent = "";
      rebalanceDocumentLayout();
      showToast("Đã khôi phục nội dung gốc");
    });
  }

  function initUnifiedBilingualEditor() {
    loadContentEdits();
    const docBody = document.getElementById("ctt-docBody");
    if (!docBody) return;

    // 1. Headings: doc-h2, doc-h3, me-diamond-h
    docBody.querySelectorAll(".doc-h2, .doc-h3, .me-diamond-h").forEach((el, idx) => {
      const viEl = el.querySelector(".lang-vi");
      const enEl = el.querySelector(".lang-en");
      if (!viEl || !enEl) return;
      const key = "hd_" + (el.id || idx);
      wireBilingualPair({
        key,
        hostEl: el,
        barParent: el,
        viEl,
        enEl,
        allCaps: el.classList.contains("doc-h2"),
        headingEl: el
      });
    });

    // 2. Body bilingual paragraphs & bullet points
    docBody.querySelectorAll(".bilingual-pair").forEach((pair, idx) => {
      const viEl = pair.querySelector(".lang-vi");
      const enEl = pair.querySelector(".lang-en");
      if (!viEl || !enEl) return;
      wireBilingualPair({
        key: "bp_" + idx,
        hostEl: pair,
        barParent: pair,
        viEl,
        enEl,
        allCaps: false
      });
    });

    // 3. Figure captions inside .diagram-card
    docBody.querySelectorAll(".diagram-card").forEach((card, idx) => {
      const meta = getCardFigureMeta(card);
      const img = meta ? meta.img : null;
      const figcap = card.querySelector("figcaption");
      if (!figcap) return;
      const capViDiv = figcap.querySelector(".lang-vi");
      const capEnDiv = figcap.querySelector(".lang-en");
      if (!capViDiv || !capEnDiv) return;

      const capKey = "cap_" + ((img && img.dataset.asset) ? img.dataset.asset : idx);
      const origVi = extractCaptionPureText(capViDiv);
      const origEn = extractCaptionPureText(capEnDiv);
      const viSpan = wrapCaptionEditableSpan(capViDiv, origVi);
      const enSpan = wrapCaptionEditableSpan(capEnDiv, origEn);

      wireBilingualPair({
        key: capKey,
        hostEl: card,
        barParent: figcap,
        viEl: viSpan,
        enEl: enSpan,
        allCaps: false,
        imgEl: img
      });
    });

    // 4. Bind topbar Edit Mode toggle & Reset All Edits button
    const btnEdit = document.getElementById("btnToggleEditMode");
    if (btnEdit && !btnEdit._cttWired) {
      btnEdit._cttWired = true;
      btnEdit.addEventListener("click", () => {
        if (isViewerOnly()) return;
        editModeEnabled = !editModeEnabled;
        try { localStorage.setItem(EDIT_MODE_STORAGE_KEY, editModeEnabled ? "1" : "0"); } catch (e) {}
        applyEditModeState();
        showToast(editModeEnabled
          ? "Đã bật chế độ chỉnh sửa trực tiếp & tự động dịch song ngữ"
          : "Đã tắt chế độ chỉnh sửa (chế độ chỉ đọc)");
      });
    }

    const btnResetAll = document.getElementById("btnResetAllEdits");
    if (btnResetAll && !btnResetAll._cttWired) {
      btnResetAll._cttWired = true;
      btnResetAll.addEventListener("click", () => {
        if (isViewerOnly()) return;
        customContentMap = {};
        saveContentEdits();
        docBody.querySelectorAll(".has-custom-edit .bi-reset-btn").forEach(b => b.click());
        showToast("Đã khôi phục toàn bộ nội dung & ghi chú về bản gốc");
      });
    }

    applyEditModeState();
    updateResetAllButton();
  }



  // ---- Insert Additional Figures (Admin-only, Auto-Renumbering & Bilingual Caption) ----
  const INSERTED_FIGS_KEY = "cbc_ctt_inserted_imgs_v1";
  let insertedFigsList = [];
  let pendingQuickInsertSectionId = null;

  function loadInsertedFigs() {
    try {
      const raw = localStorage.getItem(INSERTED_FIGS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) insertedFigsList = arr;
      }
    } catch (e) {}
  }

  function saveInsertedFigs() {
    try {
      localStorage.setItem(INSERTED_FIGS_KEY, JSON.stringify(insertedFigsList));
      notifyHostCttChanged();
      return true;
    } catch (e) {
      notifyHostCttChanged();
      return false;
    }
  }

  function getCttSectionTargets(docBody) {
    const targets = [];
    if (!docBody) return targets;
    docBody.querySelectorAll(".doc-section").forEach(sec => {
      const headings = [...sec.children].filter(el =>
        el.id && (el.matches("h3.doc-h3") || el.classList.contains("me-diamond-h"))
      );
      if (!headings.length) return;
      headings.forEach((h, idx) => {
        // Skip parent h3 if immediately followed by sub-headings (.me-diamond-h) before next h3
        const nextH = headings[idx + 1] || null;
        if (h.matches("h3.doc-h3") && nextH && nextH.classList.contains("me-diamond-h")) {
          return;
        }
        const viEl = h.querySelector(".lang-vi");
        const label = (viEl ? viEl.textContent : h.textContent).replace(/\s+/g, " ").trim();
        targets.push({
          id: h.id,
          label: label,
          sectionEl: sec,
          insertBeforeEl: nextH
        });
      });
    });
    return targets;
  }

  function createInsertedFigureElement(rec) {
    const fig = document.createElement("figure");
    fig.className = "diagram-card ctt-inserted-fig";
    fig.dataset.insertedId = rec.id;

    const img = document.createElement("img");
    img.src = rec.dataUrl;
    img.dataset.asset = rec.id;
    img.dataset.origSrc = rec.dataUrl;
    img.alt = rec.capVi || "Hình ảnh bổ sung";
    img.loading = "lazy";
    img.decoding = "async";

    const figcap = document.createElement("figcaption");
    const viDiv = document.createElement("div");
    viDiv.className = "lang-vi";
    viDiv.textContent = rec.capVi || "Hình ảnh minh họa công tác tạm bổ sung";
    const enDiv = document.createElement("div");
    enDiv.className = "lang-en";
    enDiv.textContent = rec.capEn || "Supplementary Temporary Site Facilities Illustration";

    figcap.appendChild(viDiv);
    figcap.appendChild(enDiv);
    fig.appendChild(img);
    fig.appendChild(figcap);
    return fig;
  }

  function wireSingleInsertedFigure(fig, rec) {
    // 1. Wire upload/replace & delete controls
    if (!fig._cttUploadWired) {
      fig._cttUploadWired = true;
      const img = fig.querySelector("img");
      const assetKey = rec.id;

      const bar = document.createElement("div");
      bar.className = "img-upload-bar no-print";

      const btnUpload = document.createElement("button");
      btnUpload.type = "button";
      btnUpload.className = "img-upload-btn";
      btnUpload.title = "Tải lên hình ảnh khác để thay thế ảnh này";
      btnUpload.textContent = "📷 Thay ảnh";
      btnUpload.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isViewerOnly()) return;
        activeFigureTarget = { card: fig, img, assetKey };
        if (figureImgInput) figureImgInput.click();
      });

      const btnDelete = document.createElement("button");
      btnDelete.type = "button";
      btnDelete.className = "img-upload-btn img-delete-btn";
      btnDelete.title = "Xoá hình ảnh này & tự động cập nhật thứ tự hình";
      btnDelete.textContent = "🗑 Xoá ảnh";
      btnDelete.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteFigureCard(assetKey);
      });

      bar.appendChild(btnUpload);
      bar.appendChild(btnDelete);
      fig.appendChild(bar);

      fig.addEventListener("dragover", (e) => {
        if (isViewerOnly()) return;
        e.preventDefault();
        fig.classList.add("drag-over");
      });
      fig.addEventListener("dragleave", () => fig.classList.remove("drag-over"));
      fig.addEventListener("drop", (e) => {
        if (isViewerOnly()) return;
        e.preventDefault();
        fig.classList.remove("drag-over");
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) applyCustomFigureImage(fig, img, assetKey, f);
      });
    }

    // 2. Wire bilingual editable caption & auto-translation
    const figcap = fig.querySelector("figcaption");
    const img = fig.querySelector("img");
    if (figcap && !figcap._cttCapWired) {
      figcap._cttCapWired = true;
      const capViDiv = figcap.querySelector(".lang-vi");
      const capEnDiv = figcap.querySelector(".lang-en");
      if (capViDiv && capEnDiv) {
        const capKey = "cap_" + rec.id;
        const origVi = extractCaptionPureText(capViDiv);
        const origEn = extractCaptionPureText(capEnDiv);
        const viSpan = wrapCaptionEditableSpan(capViDiv, origVi);
        const enSpan = wrapCaptionEditableSpan(capEnDiv, origEn);
        wireBilingualPair({
          key: capKey,
          hostEl: fig,
          barParent: figcap,
          viEl: viSpan,
          enEl: enSpan,
          allCaps: false,
          imgEl: img
        });
      }
    }
  }

  function removeInsertedFigure(assetKey) {
    if (isViewerOnly()) return;
    insertedFigsList = insertedFigsList.filter(x => x.id !== assetKey);
    saveInsertedFigs();
    delete customFigImgs[assetKey];
    saveCustomFigImgs();
    const capKey = "cap_" + assetKey;
    if (customContentMap[capKey]) {
      delete customContentMap[capKey];
      saveContentEdits();
      updateResetAllButton();
    }
    const fig = document.querySelector('#ctt-docBody .diagram-card[data-inserted-id="' + assetKey + '"]');
    if (fig) fig.remove();
    rebalanceDocumentLayout();
    showToast("Đã xoá ảnh & tự động cập nhật lại thứ tự hình");
  }

  function mountInsertedFigureIntoDom(rec) {
    const docBody = document.getElementById("ctt-docBody");
    if (!docBody) return;
    if (docBody.querySelector('.diagram-card[data-inserted-id="' + rec.id + '"]')) return;

    // Unwrap auto-fig-rows first so we insert into clean base tree right before the section's add-img bar
    unwrapAutoFigRows(docBody);
    const bar = docBody.querySelector('.ctt-add-img-bar[data-target-sec="' + rec.sectionId + '"]');
    const fig = createInsertedFigureElement(rec);
    if (bar && bar.parentNode) {
      bar.parentNode.insertBefore(fig, bar);
    } else {
      const fallbackSec = docBody.querySelector("#sec-2-wrap") || docBody;
      fallbackSec.appendChild(fig);
    }
    wireSingleInsertedFigure(fig, rec);
  }

  async function addInsertedImagesToSection(sectionId, fileList, customCapVi) {
    if (isViewerOnly()) return;
    const files = Array.from(fileList || []).filter(f => f && f.type && f.type.startsWith("image/"));
    if (!files.length) {
      showToast("Vui lòng chọn ít nhất 1 tệp hình ảnh (PNG, JPG, WebP...)");
      return;
    }
    const baseVi = (customCapVi || "").trim() || "Hình ảnh minh họa công tác tạm bổ sung";
    let baseEn = "Supplementary Temporary Site Facilities Illustration";
    if ((customCapVi || "").trim()) {
      try {
        baseEn = await translateTechnicalViToEn(baseVi, { allCaps: false });
      } catch (e) {
        baseEn = translateOfflineTechnical(baseVi, false);
      }
    }

    let processed = 0;
    const total = files.length;
    files.forEach((file, idx) => {
      compressUploadImage(file, 960, "image/webp", 0.74, (dataUrl) => {
        const id = "custom_fig_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
        const capVi = total > 1 ? (baseVi + " (" + (idx + 1) + ")") : baseVi;
        const capEn = total > 1 ? (baseEn + " (" + (idx + 1) + ")") : baseEn;
        const rec = { id, sectionId, dataUrl, capVi, capEn };
        insertedFigsList.push(rec);
        mountInsertedFigureIntoDom(rec);
        processed++;
        if (processed === total) {
          const saved = saveInsertedFigs();
          rebalanceDocumentLayout();
          applyEditModeState();
          const lastFig = document.querySelector('#ctt-docBody .diagram-card[data-inserted-id="' + rec.id + '"]');
          if (lastFig) lastFig.scrollIntoView({ behavior: "smooth", block: "center" });
          showToast(
            (saved ? "Đã chèn " + total + " hình ảnh & tự động cập nhật thứ tự hình" : "Đã chèn " + total + " hình ảnh (lưu phiên hiện tại)")
          );
        }
      });
    });
  }

  function openInsertFigModal(preselectSecId) {
    if (isViewerOnly()) return;
    const modal = document.getElementById("insertFigureModal");
    const sel = document.getElementById("insertFigSectionSelect");
    const capInp = document.getElementById("insertFigCaptionVi");
    const fileInp = document.getElementById("insertFigModalFileInput");
    const docBody = document.getElementById("ctt-docBody");
    if (!modal || !sel || !docBody) return;

    const targets = getCttSectionTargets(docBody);
    sel.innerHTML = "";
    targets.forEach(t => {
      const opt = document.createElement("option");
      opt.value = t.id;
      opt.textContent = t.label;
      sel.appendChild(opt);
    });
    if (preselectSecId && targets.some(t => t.id === preselectSecId)) {
      sel.value = preselectSecId;
    }
    if (capInp) capInp.value = "";
    if (fileInp) fileInp.value = "";
    modal.classList.add("open");
  }

  function closeInsertFigModal() {
    const modal = document.getElementById("insertFigureModal");
    if (modal) modal.classList.remove("open");
  }

  function initInsertFigureControls() {
    loadInsertedFigs();
    const docBody = document.getElementById("ctt-docBody");
    if (!docBody) return;

    // 1. Place inline "➕ Chèn thêm hình ảnh" bar at the end of every leaf subsection
    const targets = getCttSectionTargets(docBody);
    targets.forEach(t => {
      if (docBody.querySelector('.ctt-add-img-bar[data-target-sec="' + t.id + '"]')) return;
      const bar = document.createElement("div");
      bar.className = "ctt-add-img-bar no-print";
      bar.dataset.targetSec = t.id;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ctt-add-img-btn";
      btn.title = "Chèn thêm 1 hoặc nhiều hình ảnh vào mục: " + t.label;
      btn.textContent = "➕ Chèn thêm hình ảnh";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        if (isViewerOnly()) return;
        pendingQuickInsertSectionId = t.id;
        const qInp = document.getElementById("quickInsertFigInput");
        if (qInp) qInp.click();
      });

      bar.appendChild(btn);
      if (t.insertBeforeEl && t.insertBeforeEl.parentNode === t.sectionEl) {
        t.sectionEl.insertBefore(bar, t.insertBeforeEl);
      } else {
        t.sectionEl.appendChild(bar);
      }
    });

    // 2. Mount previously saved inserted figures from localStorage
    insertedFigsList.forEach(rec => {
      if (customFigImgs[rec.id]) rec.dataUrl = customFigImgs[rec.id];
      mountInsertedFigureIntoDom(rec);
    });

    // 3. Wire global quick file input & topbar Insert Modal once
    const qInp = document.getElementById("quickInsertFigInput");
    if (qInp && !qInp._cttWired) {
      qInp._cttWired = true;
      qInp.addEventListener("change", (e) => {
        if (e.target.files && e.target.files.length && pendingQuickInsertSectionId) {
          addInsertedImagesToSection(pendingQuickInsertSectionId, e.target.files, "");
        }
        qInp.value = "";
      });
    }

    const btnCloudSave = document.getElementById("btnSaveCttCloud");
    if (btnCloudSave && !btnCloudSave._cttWired) {
      btnCloudSave._cttWired = true;
      btnCloudSave.addEventListener("click", () => {
        if (isViewerOnly()) return;
        const snap = exportCttState();
        notifyHostCttChanged();
        try {
          window.parent.postMessage({ type: "cbc-ctt-request-cloud-save", cttState: snap }, "*");
          showToast("Đang lưu dữ liệu Mục 5 lên Cloud...");
        } catch (e) {}
      });
    }

    const btnTopInsert = document.getElementById("btnInsertFigure");
    if (btnTopInsert && !btnTopInsert._cttWired) {
      btnTopInsert._cttWired = true;
      btnTopInsert.addEventListener("click", () => openInsertFigModal(null));
    }
    const btnClose1 = document.getElementById("btnCloseInsertFigModal");
    const btnClose2 = document.getElementById("btnCancelInsertFig");
    if (btnClose1 && !btnClose1._cttWired) {
      btnClose1._cttWired = true;
      btnClose1.addEventListener("click", closeInsertFigModal);
    }
    if (btnClose2 && !btnClose2._cttWired) {
      btnClose2._cttWired = true;
      btnClose2.addEventListener("click", closeInsertFigModal);
    }
    const insModal = document.getElementById("insertFigureModal");
    if (insModal && !insModal._cttWired) {
      insModal._cttWired = true;
      insModal.addEventListener("click", (e) => { if (e.target === insModal) closeInsertFigModal(); });
    }
    const btnConfirm = document.getElementById("btnConfirmInsertFig");
    if (btnConfirm && !btnConfirm._cttWired) {
      btnConfirm._cttWired = true;
      btnConfirm.addEventListener("click", () => {
        if (isViewerOnly()) return;
        const sel = document.getElementById("insertFigSectionSelect");
        const capInp = document.getElementById("insertFigCaptionVi");
        const fileInp = document.getElementById("insertFigModalFileInput");
        if (!fileInp || !fileInp.files || !fileInp.files.length) {
          showToast("Vui lòng chọn ít nhất 1 tệp hình ảnh");
          return;
        }
        const secId = sel ? sel.value : "sec-2-1";
        const capVi = capInp ? capInp.value : "";
        addInsertedImagesToSection(secId, fileInp.files, capVi);
        closeInsertFigModal();
      });
    }
  }


  // ---- Cloud Sync Bridge for CTT State (Host <-> Iframe) ----
  let _pendingHostCttState = undefined;
  let _isApplyingHostCtt = false;
  let _lastSyncedHostSlug = null;

  function exportCttState() {
    return {
      customImgs: Object.assign({}, customFigImgs),
      deletedFigs: Array.from(deletedFigKeys),
      insertedFigs: Array.isArray(insertedFigsList) ? insertedFigsList.map(x => Object.assign({}, x)) : [],
      customContent: Object.assign({}, customContentMap),
      autoLayout: !!autoLayoutEnabled
    };
  }

  function notifyHostCttChanged() {
    if (_isApplyingHostCtt || !IS_EMBEDDED) return;
    try {
      window.parent.postMessage({
        type: "cbc-ctt-state-changed",
        cttState: exportCttState()
      }, "*");
    } catch (e) {}
  }

  function applyCttStateFromHost(cttData) {
    _pendingHostCttState = cttData || null;
    _isApplyingHostCtt = true;
    try {
      const data = (cttData && typeof cttData === "object") ? cttData : {};
      customFigImgs = (data.customImgs && typeof data.customImgs === "object") ? Object.assign({}, data.customImgs) : {};
      deletedFigKeys = new Set(Array.isArray(data.deletedFigs) ? data.deletedFigs : []);
      insertedFigsList = Array.isArray(data.insertedFigs) ? data.insertedFigs.map(x => Object.assign({}, x)) : [];
      customContentMap = (data.customContent && typeof data.customContent === "object") ? Object.assign({}, data.customContent) : {};
      autoLayoutEnabled = (typeof data.autoLayout === "boolean") ? data.autoLayout : true;

      // Mirror to localStorage safely (best-effort; IndexedDB + Supabase hold authoritative copy)
      try { localStorage.setItem(FIG_IMG_KEY, JSON.stringify(customFigImgs)); } catch (e) {}
      try { localStorage.setItem(DELETED_FIG_KEY, JSON.stringify(Array.from(deletedFigKeys))); } catch (e) {}
      try { localStorage.setItem(INSERTED_FIGS_KEY, JSON.stringify(insertedFigsList)); } catch (e) {}
      try { localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(customContentMap)); } catch (e) {}
      try { localStorage.setItem(AUTO_LAYOUT_KEY, autoLayoutEnabled ? "1" : "0"); } catch (e) {}

      // If CTT is currently mounted in DOM, re-apply live
      const docBody = document.getElementById("ctt-docBody");
      if (docBody && activeDossierId === "ctt") {
        // 1. Remove previously mounted inserted figures and re-mount from Cloud state
        unwrapAutoFigRows(docBody);
        docBody.querySelectorAll(".diagram-card.ctt-inserted-fig").forEach(el => el.remove());

        // 2. Sync original figure images (custom vs default)
        docBody.querySelectorAll(".diagram-card:not(.ctt-inserted-fig)").forEach(card => {
          const meta = getCardFigureMeta(card);
          if (!meta) return;
          const { img, assetKey } = meta;
          if (customFigImgs[assetKey]) {
            img.src = customFigImgs[assetKey];
            card.classList.add("has-custom-img");
          } else {
            img.src = img.dataset.origSrc || SHARED_ASSETS[assetKey] || ("assets/" + assetKey + ".webp");
            card.classList.remove("has-custom-img");
          }
        });

        // 3. Re-mount inserted figures
        insertedFigsList.forEach(rec => {
          if (customFigImgs[rec.id]) rec.dataUrl = customFigImgs[rec.id];
          mountInsertedFigureIntoDom(rec);
        });

        // 4. Sync edited bilingual text & captions
        docBody.querySelectorAll(".bi-editable").forEach(host => {
          const key = host.dataset.editKey;
          if (!key) return;
          const saved = customContentMap[key];
          const orig = originalContentMap[key];
          const viEl = host.querySelector(".bi-edit-target.lang-vi, .lang-vi .bi-edit-target");
          const enEl = host.querySelector(".bi-edit-target.lang-en, .lang-en .bi-edit-target");
          if (saved) {
            if (viEl && typeof saved.vi === "string") viEl.textContent = saved.vi;
            if (enEl && typeof saved.en === "string") enEl.textContent = saved.en;
            host.classList.add("has-custom-edit");
            const isDel = !!(saved.deleted || !String(saved.vi || "").trim());
            const rt = host.classList.contains("diagram-card") ? host.querySelector("figcaption") : host;
            if (rt) rt.classList.toggle("ctt-row-deleted", isDel);
            if (host.id) {
              const tocLink = document.querySelector('#toc-ctt a[href="#' + host.id + '"]');
              if (tocLink) tocLink.classList.toggle("ctt-row-deleted", isDel);
            }
          } else if (orig) {
            if (viEl) viEl.textContent = orig.vi;
            if (enEl) enEl.textContent = orig.en;
            host.classList.remove("has-custom-edit");
            const rt = host.classList.contains("diagram-card") ? host.querySelector("figcaption") : host;
            if (rt) rt.classList.remove("ctt-row-deleted");
            if (host.id) {
              const tocLink = document.querySelector('#toc-ctt a[href="#' + host.id + '"]');
              if (tocLink) tocLink.classList.remove("ctt-row-deleted");
            }
          }
        });

        rebalanceDocumentLayout();
        applyEditModeState();
        updateResetAllButton();
      }
    } finally {
      _isApplyingHostCtt = false;
    }
  }

  function getRichEditableDossiersMap() {
    return {
      cmp: "pmp-docBody",
      ms_str: "ms_str-docBody",
      ms_steel: "ms_steel-docBody",
      ms_fin: "ms_fin-docBody"
    };
  }

  function getActiveRichDossierId() {
    const map = getRichEditableDossiersMap();
    if (typeof activeDossierId === "string" && map[activeDossierId]) return activeDossierId;
    const panel = document.querySelector(".dossier-panel.active");
    const pid = panel ? (panel.dataset.dossier || (panel.id || "").replace(/^dossier-/, "")) : "";
    return map[pid] ? pid : "cmp";
  }

  function getActiveRichDossierBody() {
    const map = getRichEditableDossiersMap();
    const dId = getActiveRichDossierId();
    const bodyId = map[dId];
    return (bodyId && document.getElementById(bodyId))
      || document.querySelector("#dossier-" + dId + " .doc-body")
      || document.querySelector("#dossier-" + dId + " .dossier-body");
  }

  function syncCttInteractiveTools(dId) {
    const isCtt = (dId === "ctt");
    document.body.classList.toggle("is-ctt-active", isCtt);
    if (getRichEditableDossiersMap()[dId]) {
      document.body.classList.remove("auto-layout-on");
      document.body.classList.remove("edit-mode-on");
      const panel = document.getElementById("dossier-" + dId);
      if (panel) panel.classList.add("cbc-rich-dossier");
      initCmpInteractiveTools();
      if (dId === "cmp" && _lastHostMeta) applyCmpHostSync(_lastHostMeta);
      const body = getActiveRichDossierBody();
      if (body) rebalanceCmpTextLayout(body);
      return;
    }
    if (!isCtt) {
      document.body.classList.remove("auto-layout-on");
      document.body.classList.remove("edit-mode-on");
      return;
    }
    const docBody = document.getElementById("ctt-docBody");
    if (!docBody) return;
    if (!docBody._cttInited) {
      docBody._cttInited = true;
      initFigureUploadControls();
      initUnifiedBilingualEditor();
      initInsertFigureControls();
      if (_pendingHostCttState !== undefined) {
        applyCttStateFromHost(_pendingHostCttState);
      }
    }
    rebalanceDocumentLayout();
    applyEditModeState();
    updateResetAllButton();
  }

  // =========================================================================
  // CMP (MỤC 6: KẾ HOẠCH THI CÔNG) — LIVE SYNC (PHÂN HỆ 1, 2, 3) & IMAGE/TEXT TOOLS
  // =========================================================================
  function getCmpStorageKey() {
    const slug = (_lastHostMeta && _lastHostMeta.projectSlug) ? _lastHostMeta.projectSlug : "default";
    const dId = getActiveRichDossierId();
    return dId === "cmp" ? ("cbc_cmp_media_v1_" + slug) : ("cbc_rich_media_v1_" + dId + "_" + slug);
  }

  function loadCmpMediaState() {
    try {
      const raw = localStorage.getItem(getCmpStorageKey());
      const parsed = raw ? JSON.parse(raw) : null;
      return {
        customImgs: (parsed && parsed.customImgs) || {},
        deletedFigs: Array.isArray(parsed && parsed.deletedFigs) ? parsed.deletedFigs : [],
        zooms: (parsed && parsed.zooms) || {},
        insertedFigs: Array.isArray(parsed && parsed.insertedFigs) ? parsed.insertedFigs : [],
        textEdits: (parsed && parsed.textEdits) || {},
        textEditsEn: (parsed && parsed.textEditsEn) || {},
        deletedTextKeys: Array.isArray(parsed && parsed.deletedTextKeys) ? parsed.deletedTextKeys : [],
        excludedErtKeys: Array.isArray(parsed && parsed.excludedErtKeys) ? parsed.excludedErtKeys : []
      };
    } catch (e) {
      return { customImgs: {}, deletedFigs: [], zooms: {}, insertedFigs: [], textEdits: {}, textEditsEn: {}, deletedTextKeys: [], excludedErtKeys: [] };
    }
  }

  function saveCmpMediaState(st) {
    try { localStorage.setItem(getCmpStorageKey(), JSON.stringify(st)); } catch (e) {}
  }

  function cmpCompressImageFile(file, maxDim = 1800, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = reader.result;
        if (file.type === "image/svg+xml") return resolve(rawUrl);
        const im = new Image();
        im.onload = () => {
          let w = im.naturalWidth || im.width;
          let h = im.naturalHeight || im.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const c = document.createElement("canvas");
          c.width = w; c.height = h;
          const ctx = c.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(im, 0, 0, w, h);
          try {
            // Use JPEG so Chromium Print Preview embeds raw /DCTDecode without 10x bitmap expansion lag
            const jpg = c.toDataURL("image/jpeg", quality);
            resolve(jpg && jpg.startsWith("data:image/jpeg") ? jpg : rawUrl);
          } catch (e) {
            resolve(rawUrl);
          }
        };
        im.onerror = () => reject(new Error("Không đọc được tệp ảnh"));
        im.src = rawUrl;
      };
      reader.onerror = () => reject(new Error("Lỗi đọc file"));
      reader.readAsDataURL(file);
    });
  }

  function ensureCmpFigureViewport(card) {
    if (!card) return null;
    let vp = card.querySelector(":scope > .fig-img-viewport");
    const img = vp ? vp.querySelector("img") : card.querySelector(":scope > img");
    if (!img) return null;
    if (!vp) {
      vp = document.createElement("div");
      vp.className = "fig-img-viewport";
      img.parentNode.insertBefore(vp, img);
      vp.appendChild(img);
    }
    return { vp, img };
  }

  function applyCmpFigureZoom(card, zCfg) {
    const res = ensureCmpFigureViewport(card);
    if (!res) return;
    const { vp, img } = res;
    const scale = Math.max(1, Math.min(3, Number(zCfg && zCfg.scale) || 1));
    const x = Math.max(0, Math.min(100, Number(zCfg && zCfg.x !== undefined ? zCfg.x : 50)));
    const y = Math.max(0, Math.min(100, Number(zCfg && zCfg.y !== undefined ? zCfg.y : 50)));
    const hVal = (zCfg && zCfg.h) ? String(zCfg.h) : "auto";

    const isZoomed = (scale > 1.001) || (hVal !== "auto" && Number(hVal) > 0);
    vp.classList.toggle("has-zoom", isZoomed);
    if (scale > 1.001) {
      img.style.transform = `scale(${scale.toFixed(2)})`;
      img.style.transformOrigin = `${x}% ${y}%`;
    } else {
      img.style.transform = "";
      img.style.transformOrigin = "50% 50%";
    }
    if (hVal !== "auto" && Number(hVal) > 0) {
      vp.style.height = hVal + "px";
      img.style.height = "100%";
      img.style.objectFit = "cover";
      img.style.objectPosition = `${x}% ${y}%`;
    } else {
      vp.style.height = "";
      img.style.height = "";
      img.style.objectFit = "contain";
      img.style.objectPosition = "";
    }
  }

  function renderCmpDeletedRestoreBar() {
    const body = getActiveRichDossierBody();
    if (!body) return;
    let bar = body.querySelector("#cmpDeletedRestoreBar");
    const st = loadCmpMediaState();
    const delCount = st.deletedFigs.length;
    if (!delCount) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "cmpDeletedRestoreBar";
      bar.className = "cmp-deleted-restore-bar no-print";
      body.insertBefore(bar, body.firstChild);
    }
    bar.innerHTML = `<span>Đã ẩn/xóa <strong>${delCount}</strong> hình ảnh khỏi hồ sơ (sẽ không xuất hiện khi in PDF).</span>` +
      `<button type="button" class="fig-btn" id="btnCmpRestoreAllDeleted">↺ Khôi phục tất cả ảnh đã xóa</button>`;
    const btn = bar.querySelector("#btnCmpRestoreAllDeleted");
    if (btn) {
      btn.onclick = () => {
        const cur = loadCmpMediaState();
        cur.deletedFigs = [];
        saveCmpMediaState(cur);
        body.querySelectorAll(".diagram-card.is-deleted").forEach(c => c.classList.remove("is-deleted"));
        renderCmpDeletedRestoreBar();
        rebalanceCmpPrintFigures();
        showToast("Đã khôi phục tất cả ảnh đã xóa!");
      };
    }
  }

  function wireCmpFigureCard(card, figId, isInserted = false) {
    if (!card || card._cmpWired) return;
    card._cmpWired = true;
    card.dataset.figId = figId;
    ensureCmpFigureViewport(card);

    if (/org|sched|mp|eq/i.test(figId)) card.classList.add("cmp-fig-wide");

    let toolbar = card.querySelector(":scope > .fig-toolbar");
    if (!toolbar) {
      toolbar = document.createElement("div");
      toolbar.className = "fig-toolbar no-print";
      card.insertBefore(toolbar, card.firstChild);
    }
    toolbar.innerHTML =
      `<button type="button" class="fig-btn" data-cmp-act="replace" title="Thay thế hình ảnh này bằng ảnh khác">↻ Thay ảnh</button>` +
      `<button type="button" class="fig-btn" data-cmp-act="zoom" title="Phóng to &amp; chọn góc lấy nét cho ảnh">🔍 Zoom / Góc ảnh</button>` +
      `${!isInserted ? `<button type="button" class="fig-btn" data-cmp-act="reset" title="Khôi phục ảnh gốc &amp; tỷ lệ 100%">↺ Ảnh gốc</button>` : ""}` +
      `<button type="button" class="fig-btn btn-danger" data-cmp-act="delete" title="Xóa bỏ hình ảnh này khỏi hồ sơ &amp; bản in">🗑 Xóa ảnh</button>`;

    const st = loadCmpMediaState();
    const img = card.querySelector(".fig-img-viewport img");
    if (img && st.customImgs[figId]) img.src = st.customImgs[figId];
    if (st.zooms[figId]) applyCmpFigureZoom(card, st.zooms[figId]);
    if (st.deletedFigs.includes(figId)) card.classList.add("is-deleted");

    toolbar.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-cmp-act]");
      if (!btn || document.body.classList.contains("cbc-viewer-only")) return;
      const act = btn.dataset.cmpAct;
      if (act === "replace") {
        const inp = document.createElement("input");
        inp.type = "file";
        inp.accept = "image/*";
        inp.onchange = async () => {
          const f = inp.files && inp.files[0];
          if (!f) return;
          try {
            const dataUrl = await cmpCompressImageFile(f);
            const targetImg = card.querySelector(".fig-img-viewport img");
            if (targetImg) targetImg.src = dataUrl;
            const cur = loadCmpMediaState();
            if (isInserted) {
              const rec = cur.insertedFigs.find(x => x.id === figId);
              if (rec) rec.src = dataUrl;
            } else {
              cur.customImgs[figId] = dataUrl;
            }
            saveCmpMediaState(cur);
            showToast("Đã thay ảnh mới (nén WebP tối ưu)!");
          } catch (e) {
            showToast("Không thể đọc ảnh: " + e.message);
          }
        };
        inp.click();
      } else if (act === "delete") {
        const cur = loadCmpMediaState();
        if (isInserted) {
          cur.insertedFigs = cur.insertedFigs.filter(x => x.id !== figId);
          delete cur.zooms[figId];
          saveCmpMediaState(cur);
          card.remove();
        } else {
          if (!cur.deletedFigs.includes(figId)) cur.deletedFigs.push(figId);
          saveCmpMediaState(cur);
          card.classList.add("is-deleted");
        }
        renderCmpDeletedRestoreBar();
        rebalanceCmpPrintFigures();
        showToast("Đã xóa hình ảnh khỏi hồ sơ & bản in.");
      } else if (act === "reset") {
        const cur = loadCmpMediaState();
        delete cur.customImgs[figId];
        delete cur.zooms[figId];
        saveCmpMediaState(cur);
        const targetImg = card.querySelector(".fig-img-viewport img");
        if (targetImg && targetImg.dataset.origSrc) targetImg.src = targetImg.dataset.origSrc;
        applyCmpFigureZoom(card, { scale: 1, x: 50, y: 50, h: "auto" });
        const zp = card.querySelector(":scope > .fig-zoom-panel");
        if (zp) zp.remove();
        btn.parentElement.querySelector('[data-cmp-act="zoom"]')?.classList.remove("is-active");
        if (figId === "fig-p08-org" && _lastHostMeta) applyCmpHostSync(_lastHostMeta);
        showToast("Đã khôi phục ảnh gốc & góc nhìn 100%.");
      } else if (act === "zoom") {
        let zp = card.querySelector(":scope > .fig-zoom-panel");
        if (zp) {
          zp.remove();
          btn.classList.remove("is-active");
          return;
        }
        btn.classList.add("is-active");
        const curSt = loadCmpMediaState();
        const z = Object.assign({ scale: 1, x: 50, y: 50, h: "auto" }, curSt.zooms[figId] || {});
        zp = document.createElement("div");
        zp.className = "fig-zoom-panel no-print";
        zp.innerHTML =
          `<div class="fig-zoom-grid">` +
            `<div class="fig-zoom-ctrl"><label><span>Phóng to (Zoom)</span><strong class="zv-s">${Math.round(z.scale * 100)}%</strong></label><input type="range" class="zi-s" min="100" max="300" step="5" value="${Math.round(z.scale * 100)}"></div>` +
            `<div class="fig-zoom-ctrl"><label><span>Góc ngang (Trái ↔ Phải)</span><strong class="zv-x">${z.x}%</strong></label><input type="range" class="zi-x" min="0" max="100" step="2" value="${z.x}"></div>` +
            `<div class="fig-zoom-ctrl"><label><span>Góc dọc (Trên ↔ Dưới)</span><strong class="zv-y">${z.y}%</strong></label><input type="range" class="zi-y" min="0" max="100" step="2" value="${z.y}"></div>` +
            `<div class="fig-zoom-ctrl"><label><span>Chiều cao khung</span></label><select class="zi-h" style="width:100%;padding:3px 6px;border:1px solid #cbd5e1;border-radius:5px;background:#fff;font-size:11px;">` +
              `<option value="auto" ${z.h === "auto" ? "selected" : ""}>Tự động (Fit)</option>` +
              `<option value="260" ${z.h === "260" ? "selected" : ""}>Gọn (260px)</option>` +
              `<option value="380" ${z.h === "380" ? "selected" : ""}>Vừa (380px)</option>` +
              `<option value="520" ${z.h === "520" ? "selected" : ""}>Lớn (520px)</option>` +
            `</select></div>` +
          `</div>` +
          `<div class="fig-zoom-presets">` +
            `<button type="button" class="fig-zoom-preset-btn" data-zp="100,50,50">Toàn cảnh (100%)</button>` +
            `<button type="button" class="fig-zoom-preset-btn" data-zp="165,15,15">↖ Trên-Trái</button>` +
            `<button type="button" class="fig-zoom-preset-btn" data-zp="165,85,15">↗ Trên-Phải</button>` +
            `<button type="button" class="fig-zoom-preset-btn" data-zp="175,50,50">⊕ Trung tâm</button>` +
            `<button type="button" class="fig-zoom-preset-btn" data-zp="165,15,85">↙ Dưới-Trái</button>` +
            `<button type="button" class="fig-zoom-preset-btn" data-zp="165,85,85">↘ Dưới-Phải</button>` +
          `</div>`;
        toolbar.insertAdjacentElement("afterend", zp);

        const commitZoom = () => {
          const next = {
            scale: Number(zp.querySelector(".zi-s").value) / 100,
            x: Number(zp.querySelector(".zi-x").value),
            y: Number(zp.querySelector(".zi-y").value),
            h: zp.querySelector(".zi-h").value
          };
          zp.querySelector(".zv-s").textContent = Math.round(next.scale * 100) + "%";
          zp.querySelector(".zv-x").textContent = next.x + "%";
          zp.querySelector(".zv-y").textContent = next.y + "%";
          applyCmpFigureZoom(card, next);
          const s2 = loadCmpMediaState();
          s2.zooms[figId] = next;
          saveCmpMediaState(s2);
        };
        zp.querySelectorAll("input, select").forEach(el => el.addEventListener("input", commitZoom));
        zp.querySelectorAll("select").forEach(el => el.addEventListener("change", commitZoom));
        zp.querySelectorAll("[data-zp]").forEach(pb => {
          pb.addEventListener("click", () => {
            const [sc, px, py] = pb.dataset.zp.split(",").map(Number);
            zp.querySelector(".zi-s").value = sc;
            zp.querySelector(".zi-x").value = px;
            zp.querySelector(".zi-y").value = py;
            commitZoom();
          });
        });
      }
    });
  }

  function appendCmpInsertedFigure(rec) {
    const body = getActiveRichDossierBody();
    if (!body) return;
    const gallery = body.querySelector(`.inserted-gallery[data-gallery-for="${rec.secId}"]`);
    if (!gallery || gallery.querySelector(`[data-fig-id="${rec.id}"]`)) return;
    const isEditOn = document.body.classList.contains("cmp-edit-vi-on");
    const fig = document.createElement("figure");
    fig.className = "diagram-card cmp-inserted-fig";
    fig.innerHTML =
      `<div class="fig-img-viewport"><img loading="lazy" decoding="async" src="${rec.src}" alt="${escHtml(rec.capVi || "Hình bổ sung")}"></div>` +
      `<figcaption class="fig-caption">` +
        `<span class="cap-vi editable-vi lang-vi" contenteditable="${isEditOn ? "true" : "false"}" data-tr-target="en" data-sync-id="${escHtml(rec.id)}-vi">${escHtml(rec.capVi || "Hình ảnh bổ sung")}</span>` +
        `<span class="lang-sep"> / </span>` +
        `<span class="cap-en editable-en lang-en" contenteditable="false" data-sync-id="${escHtml(rec.id)}-en">${escHtml(rec.capEn || "Supplementary illustration")}</span>` +
      `</figcaption>`;
    gallery.appendChild(fig);
    wireCmpFigureCard(fig, rec.id, true);
    const capViEl = fig.querySelector(".cap-vi");
    if (capViEl) wireCmpSingleEditableEl(body, capViEl, rec.id + "-vi", true);
  }

  function rebalanceCmpPrintFigures() {
    const body = getActiveRichDossierBody();
    if (!body) return;
    body.querySelectorAll(".cmp-fig-pair").forEach(pair => {
      while (pair.firstChild) pair.parentNode.insertBefore(pair.firstChild, pair);
      pair.remove();
    });
    body.querySelectorAll(".doc-section, .inserted-gallery").forEach(container => {
      const children = Array.from(container.children);
      let run = [];
      const flushRun = () => {
        if (run.length >= 2) {
          for (let i = 0; i + 1 < run.length; i += 2) {
            const pair = document.createElement("div");
            pair.className = "cmp-fig-pair";
            run[i].parentNode.insertBefore(pair, run[i]);
            pair.appendChild(run[i]);
            pair.appendChild(run[i + 1]);
          }
        }
        run = [];
      };
      children.forEach(ch => {
        const isPairable = ch.classList && ch.classList.contains("diagram-card")
          && !ch.classList.contains("is-deleted")
          && !ch.classList.contains("cmp-replaced-by-sync")
          && !ch.classList.contains("cmp-fig-wide");
        const isTransparentHidden = ch.classList && (
          ch.classList.contains("is-deleted")
          || ch.classList.contains("cmp-replaced-by-sync")
          || ch.classList.contains("cmp-row-deleted")
          || ch.classList.contains("cmp-list-empty")
        );
        if (isPairable) {
          run.push(ch);
        } else if (!isTransparentHidden) {
          flushRun();
        }
      });
      flushRun();
    });
  }

  function initCmpInteractiveTools() {
    const body = getActiveRichDossierBody();
    if (!body || body._cmpInited) return;
    body._cmpInited = true;

    const panel = body.closest(".dossier-panel");
    if (panel) panel.classList.add("cbc-rich-dossier");

    // Ensure every .doc-section has an inserted-gallery + insert-img-btn (for MS-01, MS-02, MS-03 as well as CMP)
    body.querySelectorAll(":scope > .doc-section").forEach((sec, idx) => {
      const secId = sec.id || ("sec-" + (idx + 1));
      if (!sec.id) sec.id = secId;
      if (!sec.querySelector(":scope > .inserted-gallery")) {
        const gal = document.createElement("div");
        gal.className = "inserted-gallery";
        gal.dataset.galleryFor = secId;
        sec.appendChild(gal);
      }
      if (!sec.querySelector(":scope > .sec-insert-bar")) {
        const ib = document.createElement("div");
        ib.className = "sec-insert-bar no-print";
        ib.innerHTML = `<button type="button" class="insert-img-btn" data-insert-section="${escHtml(secId)}">+ Chèn hình ảnh vào mục này</button>`;
        sec.appendChild(ib);
      }
    });

    body.querySelectorAll(".diagram-card").forEach((card, idx) => {
      const figId = card.dataset.figId || card.id || ("rich-fig-" + (idx + 1));
      wireCmpFigureCard(card, figId, false);
    });

    const st = loadCmpMediaState();
    st.insertedFigs.forEach(rec => appendCmpInsertedFigure(rec));

    body.querySelectorAll(".insert-img-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (document.body.classList.contains("cbc-viewer-only")) return;
        const secId = btn.dataset.insertSection;
        const inp = document.createElement("input");
        inp.type = "file";
        inp.accept = "image/*";
        inp.onchange = async () => {
          const f = inp.files && inp.files[0];
          if (!f) return;
          try {
            const dataUrl = await cmpCompressImageFile(f);
            const defaultCap = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "Hình ảnh minh họa bổ sung";
            const entered = window.prompt("Nhập ghi chú Tiếng Việt cho hình ảnh mới (tự động dịch sang Tiếng Anh):", defaultCap);
            if (entered === null) return;
            const capVi = entered.trim() || defaultCap;
            let capEn = "";
            try {
              const tr = await translateCmpViToEn(capVi, { allCaps: false });
              capEn = (tr && tr.text) ? tr.text : "";
            } catch (e) {}
            const rec = { id: "cmp_ins_" + Date.now(), secId, src: dataUrl, capVi, capEn: capEn || "Supplementary illustration" };
            const cur = loadCmpMediaState();
            cur.insertedFigs.push(rec);
            saveCmpMediaState(cur);
            appendCmpInsertedFigure(rec);
            rebalanceCmpPrintFigures();
            showToast("Đã chèn hình ảnh kèm ghi chú song ngữ!");
          } catch (e) {
            showToast("Lỗi chèn ảnh: " + e.message);
          }
        };
        inp.click();
      });
    });

    renderCmpDeletedRestoreBar();
    initCmpVietnameseTextEditor();
    rebalanceCmpPrintFigures();
  }

  function findCmpPairedEnEl(body, viEl) {
    if (!body || !viEl) return null;
    const syncId = viEl.dataset.syncId || "";
    if (syncId && /-vi$/i.test(syncId)) {
      const enId = syncId.replace(/-vi$/i, "-en");
      const exact = body.querySelector(`[data-sync-id="${CSS.escape(enId)}"]`);
      if (exact) return exact;
    }
    const host = viEl.closest(".bilingual-pair, li.bi-li, h2.doc-h2, h3.doc-h3, h4.doc-h4, figcaption, td, tr");
    if (host) {
      const sib = host.querySelector(".editable-en, .cap-en, .lang-en");
      if (sib && sib !== viEl) return sib;
    }
    return null;
  }

  function findCmpRemovableRow(viEl) {
    if (!viEl) return null;
    if (viEl.classList.contains("cap-vi")) {
      return viEl.closest("figcaption") || viEl;
    }
    const row = viEl.closest("li.bi-li, .bilingual-pair, tr, h2.doc-h2, h3.doc-h3, h4.doc-h4");
    return row || viEl;
  }

  function rebalanceCmpTextLayout(body) {
    if (!body) return;
    // Collapse empty bullet lists so zero stray spacing remains on A4
    body.querySelectorAll("ul.bi-list").forEach(ul => {
      const lis = Array.from(ul.querySelectorAll(":scope > li"));
      const hasVisible = lis.some(li => !li.classList.contains("cmp-row-deleted"));
      ul.classList.toggle("cmp-list-empty", lis.length > 0 && !hasVisible);
    });
    // Collapse empty table wrappers if every tbody row was deleted
    body.querySelectorAll(".table-scroll").forEach(wrap => {
      const rows = Array.from(wrap.querySelectorAll("tbody > tr"));
      if (!rows.length) return;
      const hasVisible = rows.some(tr => !tr.classList.contains("cmp-row-deleted"));
      wrap.classList.toggle("cmp-list-empty", !hasVisible);
    });
    // Unwrap previous keep-groups and clear dynamic print height overrides
    body.querySelectorAll(".cmp-keep-group").forEach(grp => {
      while (grp.firstChild) grp.parentNode.insertBefore(grp.firstChild, grp);
      grp.remove();
    });
    body.querySelectorAll("[style*='--cmp-fit-h']").forEach(el => el.style.removeProperty("--cmp-fit-h"));

    // Re-pair adjacent figures for compact A4 paper fit
    rebalanceCmpPrintFigures();

    // Group atomic (Heading + optional short 1-2 line intro + immediately following Figure/Pair)
    // so Heading + VI + EN + Figure NEVER split across two pages leaving blank whitespace
    const isHiddenNode = (el) => !el || !el.classList || el.classList.contains("cmp-row-deleted")
      || el.classList.contains("is-deleted") || el.classList.contains("cmp-replaced-by-sync")
      || el.classList.contains("cmp-list-empty") || el.classList.contains("no-print")
      || el.style.display === "none";

    body.querySelectorAll(".doc-section").forEach(sec => {
      const visChildren = Array.from(sec.children).filter(ch => !isHiddenNode(ch));
      for (let i = 0; i < visChildren.length; i++) {
        const cur = visChildren[i];
        const isHead = cur.matches("h2.doc-h2, h3.doc-h3, h4.doc-h4");
        if (!isHead) continue;
        const n1 = visChildren[i + 1];
        const n2 = visChildren[i + 2];
        // Case A: Heading + Figure/Pair directly
        if (n1 && (n1.classList.contains("diagram-card") || n1.classList.contains("cmp-fig-pair"))) {
          const grp = document.createElement("div");
          grp.className = "cmp-keep-group";
          cur.parentNode.insertBefore(grp, cur);
          grp.appendChild(cur);
          grp.appendChild(n1);
          i += 1;
        } else if (n1 && n1.classList.contains("bilingual-pair") && n2 && (n2.classList.contains("diagram-card") || n2.classList.contains("cmp-fig-pair"))) {
          // Case B: Heading + short Intro + Figure/Pair (e.g. III. Sơ đồ tổ chức + Intro + Org Chart)
          const grp = document.createElement("div");
          grp.className = "cmp-keep-group";
          cur.parentNode.insertBefore(grp, cur);
          grp.appendChild(cur);
          grp.appendChild(n1);
          grp.appendChild(n2);
          i += 2;
        }
      }
    });

    // Keep any remaining short intro lines attached to immediately following figures
    body.querySelectorAll(".cmp-keep-with-fig").forEach(el => el.classList.remove("cmp-keep-with-fig"));
    body.querySelectorAll(".bilingual-pair").forEach(pair => {
      if (isHiddenNode(pair) || pair.closest(".cmp-keep-group")) return;
      let next = pair.nextElementSibling;
      while (next && isHiddenNode(next)) next = next.nextElementSibling;
      if (next && (next.classList.contains("diagram-card") || next.classList.contains("cmp-fig-pair"))) {
        pair.classList.add("cmp-keep-with-fig");
      }
    });

    // Dynamic A4 Page-Fill Balancer: measures actual content/image heights and adaptively scales figures
    // to eliminate trailing blank gaps whenever user edits text or inserts/deletes images
    autoFitCmpPrintPages(body);
  }

  function autoFitCmpPrintPages(body) {
    if (!body) return;
    const MM_TO_PX = 96 / 25.4; // ~3.7795 px per mm
    const PAGE_H = 242 * MM_TO_PX; // Printable A4 body height (~915px)
    const isHidden = (el) => !el || !el.classList || el.classList.contains("cmp-row-deleted")
      || el.classList.contains("is-deleted") || el.classList.contains("cmp-replaced-by-sync")
      || el.classList.contains("cmp-list-empty") || el.classList.contains("no-print")
      || el.style.display === "none";

    // Estimate print height of a block in px (accounting for print max-height caps on images)
    const estimateBlockPrintH = (el) => {
      const rect = el.getBoundingClientRect();
      if (!rect || rect.height <= 0) return 0;
      const figs = el.classList.contains("diagram-card") ? [el] : Array.from(el.querySelectorAll(".diagram-card:not(.is-deleted):not(.cmp-replaced-by-sync)"));
      if (!figs.length) return rect.height * 0.92; // compact print typography factor
      let h = rect.height;
      // Subtract excess screen height above print max-height
      if (el.classList.contains("cmp-fig-pair")) {
        const capPx = 76 * MM_TO_PX;
        const maxImgH = Math.max(...figs.map(f => {
          const im = f.querySelector("img");
          return im ? im.getBoundingClientRect().height : 0;
        }));
        if (maxImgH > capPx) h -= (maxImgH - capPx);
      } else {
        figs.forEach(f => {
          const im = f.querySelector("img");
          if (!im) return;
          const capPx = (f.classList.contains("cmp-fig-wide") ? 118 : 94) * MM_TO_PX;
          const ih = im.getBoundingClientRect().height;
          if (ih > capPx) h -= (ih - capPx);
        });
      }
      return Math.max(40, h);
    };

    // Collect sequential flow blocks across all sections
    const blocks = [];
    body.querySelectorAll(":scope > .doc-section").forEach(sec => {
      Array.from(sec.children).forEach(ch => {
        if (isHidden(ch)) return;
        if (ch.classList.contains("inserted-gallery")) {
          Array.from(ch.children).forEach(gc => { if (!isHidden(gc)) blocks.push(gc); });
        } else {
          blocks.push(ch);
        }
      });
    });

    let used = 0;
    let pageFigHosts = []; // { el, baseMm, minMm, maxMm }

    const getFigHostMeta = (el) => {
      if (el.classList.contains("cmp-fig-pair")) {
        return { el, baseMm: 76, minMm: 56, maxMm: 104 };
      }
      const card = el.classList.contains("diagram-card")
        ? el
        : el.querySelector(":scope > .diagram-card, :scope > .cmp-fig-pair");
      if (!card) return null;
      if (card.classList.contains("cmp-fig-pair")) return { el: card, baseMm: 76, minMm: 56, maxMm: 104 };
      const isWide = card.classList.contains("cmp-fig-wide");
      return { el: card, baseMm: isWide ? 118 : 94, minMm: isWide ? 82 : 64, maxMm: isWide ? 168 : 148 };
    };

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const h = estimateBlockPrintH(b);
      if (h <= 0) continue;
      const meta = getFigHostMeta(b);
      const rem = PAGE_H - used;

      if (used > 0 && h > rem) {
        // Strategy 1: If block has a figure and is only slightly taller than remaining space, shrink it to fit!
        const overflowMm = (h - rem) / MM_TO_PX;
        if (meta && rem >= 240 && (meta.baseMm - overflowMm - 3) >= meta.minMm) {
          const targetMm = Math.floor(meta.baseMm - overflowMm - 3);
          meta.el.style.setProperty("--cmp-fit-h", targetMm + "mm");
          used = PAGE_H; // Page is now cleanly filled
          pageFigHosts = [];
          used = 0;
          continue;
        }

        // Strategy 2: Block moves to next page -> expand figures on CURRENT page to absorb trailing whitespace!
        const remMm = rem / MM_TO_PX;
        if (remMm >= 18 && remMm <= 115 && pageFigHosts.length > 0) {
          const perHostAdd = (remMm - 4) / pageFigHosts.length;
          pageFigHosts.forEach(fh => {
            const nextMm = Math.min(fh.maxMm, Math.round(fh.baseMm + perHostAdd));
            if (nextMm > fh.baseMm + 2) {
              fh.el.style.setProperty("--cmp-fit-h", nextMm + "mm");
            }
          });
        }

        // Start new page with current block
        used = h % PAGE_H;
        pageFigHosts = meta ? [meta] : [];
      } else {
        used += h;
        if (meta) pageFigHosts.push(meta);
        if (used >= PAGE_H * 0.96) {
          used = 0;
          pageFigHosts = [];
        }
      }
    }
  }

  function prepareActiveDossierForFastPrint() {
    const panel = document.querySelector(".dossier-panel.active");
    if (!panel) return;
    const dId = panel.dataset.dossier || (panel.id || "").replace(/^dossier-/, "");
    if (getRichEditableDossiersMap()[dId]) {
      const body = getActiveRichDossierBody();
      if (body) rebalanceCmpTextLayout(body);
    }
    panel.querySelectorAll("img").forEach(img => {
      if (img.loading === "lazy") img.loading = "eager";
      img.decoding = "sync";
    });
  }
  window.addEventListener("beforeprint", prepareActiveDossierForFastPrint);

  function stripViDiacritics(s) {
    return String(s || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/Đ/g, "D");
  }

  function translateViAddressOffline(text) {
    let s = String(text || "").trim();
    const rules = [
      [/\bKhu\s+công\s+nghiệp\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} Industrial Park`],
      [/\bKCN\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} Industrial Park`],
      [/\bCụm\s+công\s+nghiệp\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} Industrial Cluster`],
      [/\bPhường\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} Ward`],
      [/\bXã\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} Commune`],
      [/\bThị\s+trấn\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} Town`],
      [/\bThị\s+xã\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} Town`],
      [/\bQuận\s+([^,.;–-]+)/gi, (_, n) => `District ${stripViDiacritics(n).trim()}`],
      [/\bHuyện\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} District`],
      [/\bThành\s+phố\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} City`],
      [/\bTP\.\s*([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} City`],
      [/\bTỉnh\s+([^,.;–-]+)/gi, (_, n) => `${stripViDiacritics(n).trim()} Province`],
      [/\bLô\s+/gi, "Lot "],
      [/\bĐường\s+số\s+/gi, "Street No. "],
      [/\bĐường\s+/gi, "Street "],
      [/\bSố\s+/gi, "No. "],
      [/\bKhu\s+phố\s+/gi, "Quarter "],
      [/\bmở\s+rộng\b/gi, "Expansion"],
      [/\bgiai\s+đoạn\b/gi, "Phase"],
      [/\bViệt\s+Nam\b/gi, "Vietnam"]
    ];
    rules.forEach(([re, rep]) => { s = s.replace(re, rep); });
    return stripViDiacritics(s).replace(/\s+/g, " ").trim();
  }

  async function translateCmpViToEn(viText, opts) {
    const raw = String(viText || "").trim();
    if (!raw) return { text: "", mode: "empty" };
    const res = await translateTechnicalViToEn(raw, opts);
    // If offline dictionary returned untranslated Vietnamese (still has diacritics), apply address/name translator
    const outTxt = (res && typeof res === "object") ? (res.text || "") : String(res || "");
    const stillHasVi = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(outTxt);
    if (!outTxt || (res && res.mode === "offline" && stillHasVi)) {
      return { text: translateViAddressOffline(raw), mode: "offline" };
    }
    return { text: outTxt, mode: (res && res.mode) || "online" };
  }

  function wireCmpPlainTextPaste(el) {
    if (!el || el._cmpPasteBound) return;
    el._cmpPasteBound = true;
    el.addEventListener("paste", (e) => {
      e.preventDefault();
      const plain = (e.clipboardData || window.clipboardData)?.getData("text/plain") || "";
      const clean = plain.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ");
      if (document.queryCommandSupported && document.queryCommandSupported("insertText")) {
        document.execCommand("insertText", false, clean);
      } else {
        const sel = window.getSelection();
        if (sel && sel.rangeCount) {
          sel.deleteFromDocument();
          sel.getRangeAt(0).insertNode(document.createTextNode(clean));
          sel.collapseToEnd();
        } else {
          el.textContent += clean;
        }
      }
    });
  }

  function wireCmpSingleEditableEl(body, el, key, isInsertedCap = false) {
    if (!body || !el || el._cmpViBound) return;
    el._cmpViBound = true;
    const isRaw = el.classList.contains("editable-raw");
    const st = loadCmpMediaState();
    const deletedSet = new Set(st.deletedTextKeys || []);

    el.dataset.cmpViKey = key;
    if (el.dataset.cmpOrigText === undefined) el.dataset.cmpOrigText = el.textContent;

    const enEl = isRaw ? null : findCmpPairedEnEl(body, el);
    if (enEl && enEl.dataset.cmpOrigText === undefined) {
      enEl.dataset.cmpOrigText = enEl.textContent;
    }

    if (st.textEdits && st.textEdits[key] !== undefined) {
      el.textContent = st.textEdits[key];
    }
    if (enEl && st.textEditsEn && st.textEditsEn[key] !== undefined) {
      enEl.textContent = st.textEditsEn[key];
    }
    if (!isRaw && deletedSet.has(key)) {
      const rowEl = findCmpRemovableRow(el);
      if (rowEl) rowEl.classList.add("cmp-row-deleted");
    }

    wireCmpPlainTextPaste(el);

    let debounceTimer = null;
    let transSeq = 0;
    let lastTranslatedVi = (st.textEdits && st.textEdits[key] !== undefined && (!st.textEditsEn || st.textEditsEn[key] === undefined))
      ? ""
      : el.textContent.trim();

    const runAutoTranslate = async (showNotice) => {
      if (isRaw || !enEl) return;
      const viNow = el.textContent.replace(/\u00a0/g, " ").trim();
      if (!viNow) return;
      if (viNow === lastTranslatedVi && !showNotice) return;

      const seq = ++transSeq;
      const allCaps = !!el.closest("h2.doc-h2");
      enEl.classList.add("is-translating");
      try {
        const res = await translateCmpViToEn(viNow, { allCaps });
        if (seq !== transSeq) return;
        enEl.classList.remove("is-translating");
        const enTxt = (res && res.text) ? res.text : "";
        if (enTxt) {
          enEl.textContent = enTxt;
          lastTranslatedVi = viNow;
          const cur = loadCmpMediaState();
          if (isInsertedCap) {
            const figId = key.replace(/-vi$/i, "");
            const rec = cur.insertedFigs.find(x => x.id === figId);
            if (rec) { rec.capVi = viNow; rec.capEn = enTxt; }
          } else {
            cur.textEdits[key] = viNow;
            cur.textEditsEn[key] = enTxt;
          }
          saveCmpMediaState(cur);
          updateCmpEditBarCount();
          if (showNotice) {
            showToast(res.mode === "online"
              ? "Đã cập nhật & tự động dịch sang Tiếng Anh!"
              : "Đã cập nhật & dịch Tiếng Anh kỹ thuật!");
          }
        }
      } catch (e) {
        enEl.classList.remove("is-translating");
      }
    };

    // Migrate any pre-existing VI edit that didn't have EN translated yet
    if (!isRaw && enEl && st.textEdits && st.textEdits[key] !== undefined && (!st.textEditsEn || st.textEditsEn[key] === undefined)) {
      setTimeout(() => runAutoTranslate(false), 300);
    }

    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        el.blur();
      }
    });

    el.addEventListener("input", () => {
      const viNow = el.textContent.replace(/\u00a0/g, " ").trim();
      clearTimeout(debounceTimer);
      if (!isRaw && viNow) {
        debounceTimer = setTimeout(() => runAutoTranslate(false), 750);
      }
    });

    el.addEventListener("blur", () => {
      clearTimeout(debounceTimer);
      const cur = loadCmpMediaState();
      const trimmed = el.textContent.replace(/\u00a0/g, " ").trim();
      // Always normalize to plain text (strips any accidental rich HTML)
      if (el.innerHTML !== escHtml(trimmed)) el.textContent = trimmed;

      // Editable-raw cells (e.g. Emergency table Location & Phone) — save plain text directly
      if (isRaw) {
        if (trimmed !== (el.dataset.cmpOrigText || "").trim()) {
          cur.textEdits[key] = trimmed;
        } else {
          delete cur.textEdits[key];
        }
        saveCmpMediaState(cur);
        updateCmpEditBarCount();
        return;
      }

      // If user cleared all Vietnamese content -> delete row & auto-reflow for A4 paper
      if (!trimmed) {
        const rowEl = findCmpRemovableRow(el);
        if (rowEl) rowEl.classList.add("cmp-row-deleted");
        if (!cur.deletedTextKeys.includes(key)) cur.deletedTextKeys.push(key);
        delete cur.textEdits[key];
        delete cur.textEditsEn[key];
        saveCmpMediaState(cur);
        rebalanceCmpTextLayout(body);
        updateCmpEditBarCount();
        showToast("Đã tự động xóa dòng trống & căn chỉnh lại bố cục khổ giấy!");
        return;
      }

      if (isInsertedCap) {
        const figId = key.replace(/-vi$/i, "");
        const rec = cur.insertedFigs.find(x => x.id === figId);
        if (rec) rec.capVi = trimmed;
        saveCmpMediaState(cur);
        if (trimmed !== lastTranslatedVi) runAutoTranslate(true);
        return;
      }

      if (trimmed !== (el.dataset.cmpOrigText || "").trim()) {
        cur.textEdits[key] = trimmed;
        saveCmpMediaState(cur);
        updateCmpEditBarCount();
        const needsEn = (trimmed !== lastTranslatedVi) || (enEl && (!cur.textEditsEn || !cur.textEditsEn[key]));
        if (needsEn) runAutoTranslate(true);
      } else {
        delete cur.textEdits[key];
        delete cur.textEditsEn[key];
        if (enEl && enEl.dataset.cmpOrigText !== undefined) {
          enEl.textContent = enEl.dataset.cmpOrigText;
          lastTranslatedVi = trimmed;
        }
        saveCmpMediaState(cur);
        updateCmpEditBarCount();
      }
    });
  }

  function initCmpVietnameseTextEditor() {
    const body = getActiveRichDossierBody();
    if (!body) return;
    const editEls = Array.from(body.querySelectorAll(".editable-vi, .cap-vi, .editable-raw"));

    editEls.forEach((el, idx) => {
      const key = el.dataset.syncId || ("cmp-vi-" + idx);
      const isIns = !!el.closest(".cmp-inserted-fig");
      wireCmpSingleEditableEl(body, el, key, isIns);
    });

    rebalanceCmpTextLayout(body);

    let bar = body.querySelector("#cmpViEditBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "cmpViEditBar";
      bar.className = "cmp-edit-bar no-print";
      bar.innerHTML =
        `<div><strong>Chỉnh sửa Tiếng Việt (Tự động dịch Tiếng Anh):</strong> <span id="cmpViEditHint">Bật chế độ sửa để chỉnh Tiếng Việt &amp; bảng liên lạc khẩn cấp (dán chữ tự động theo định dạng chuẩn CMP, xóa hết chữ để tự xóa dòng &amp; fit A4).</span></div>` +
        `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">` +
          `<button type="button" class="fig-btn" id="btnToggleCmpViEdit">✏ Bật sửa &amp; dịch</button>` +
          `<button type="button" class="fig-btn btn-danger" id="btnResetCmpViEdits" style="display:none;">↺ Khôi phục văn bản gốc</button>` +
        `</div>`;
      body.insertBefore(bar, body.firstChild);

      const toggleBtn = bar.querySelector("#btnToggleCmpViEdit");
      const resetBtn = bar.querySelector("#btnResetCmpViEdits");
      const setEditOn = (on) => {
        document.body.classList.toggle("cmp-edit-vi-on", !!on);
        body.querySelectorAll(".editable-vi, .cap-vi, .editable-raw").forEach(el => el.setAttribute("contenteditable", on ? "true" : "false"));
        body.querySelectorAll(".editable-en, .cap-en").forEach(el => el.setAttribute("contenteditable", "false"));
        toggleBtn.classList.toggle("is-active", !!on);
        toggleBtn.textContent = on ? "✓ Đang sửa & dịch (Tắt)" : "✏ Bật sửa & dịch";
      };
      toggleBtn.addEventListener("click", () => {
        if (document.body.classList.contains("cbc-viewer-only")) return;
        setEditOn(!document.body.classList.contains("cmp-edit-vi-on"));
      });
      resetBtn.addEventListener("click", () => {
        if (document.body.classList.contains("cbc-viewer-only")) return;
        const cur = loadCmpMediaState();
        cur.textEdits = {};
        cur.textEditsEn = {};
        cur.deletedTextKeys = [];
        saveCmpMediaState(cur);
        body.querySelectorAll(".cmp-row-deleted").forEach(r => r.classList.remove("cmp-row-deleted"));
        body.querySelectorAll(".cmp-list-empty").forEach(u => u.classList.remove("cmp-list-empty"));
        body.querySelectorAll(".editable-vi, .cap-vi, .editable-raw").forEach(el => {
          if (el.dataset.cmpOrigText !== undefined) el.textContent = el.dataset.cmpOrigText;
          if (!el.classList.contains("editable-raw")) {
            const enEl = findCmpPairedEnEl(body, el);
            if (enEl && enEl.dataset.cmpOrigText !== undefined) enEl.textContent = enEl.dataset.cmpOrigText;
          }
        });
        rebalanceCmpTextLayout(body);
        updateCmpEditBarCount();
        showToast("Đã khôi phục toàn bộ văn bản song ngữ, bảng liên lạc & các dòng đã xóa!");
      });
    }
    updateCmpEditBarCount();
  }

  function updateCmpEditBarCount() {
    const resetBtn = document.getElementById("btnResetCmpViEdits");
    if (!resetBtn) return;
    const st = loadCmpMediaState();
    const editCnt = Object.keys(st.textEdits || {}).length;
    const delCnt = (st.deletedTextKeys || []).length;
    const total = editCnt + delCnt;
    resetBtn.style.display = total > 0 ? "inline-flex" : "none";
    if (total > 0) resetBtn.textContent = `↺ Khôi phục ${total} mục đã sửa/xóa`;
  }

  function fmtCmpDate(iso) {
    if (!iso || typeof iso !== "string") return "";
    const parts = iso.split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
  }

  function applyCmpHostSync(meta) {
    const body = document.getElementById("pmp-docBody");
    if (!body || !meta || !meta.cmpSync) return;
    const sync = meta.cmpSync;
    const mediaSt = loadCmpMediaState();
    const canEdit = !!(hostIsAdmin && !document.body.classList.contains("cbc-viewer-only"));

    // 1) Đồng bộ II.1 Các mốc bàn giao & VIII. Tiến độ dự án từ Phân hệ 2 (Mục 2: Tổng hợp Timeline)
    if (sync.timeline && Array.isArray(sync.timeline.items) && sync.timeline.items.length) {
      const tl = sync.timeline;
      const startStr = fmtCmpDate(tl.startDate);
      const endStr = fmtCmpDate(tl.endDate);

      const h21 = body.querySelector("#sec-2-1");
      if (h21) {
        let host21 = body.querySelector("#cmpSyncMilestones21");
        if (!host21) {
          let cur = h21.nextElementSibling;
          while (cur && cur.id !== "sec-2-2") { cur.style.display = "none"; cur = cur.nextElementSibling; }
          host21 = document.createElement("div");
          host21.id = "cmpSyncMilestones21";
          h21.insertAdjacentElement("afterend", host21);
        }
        host21.innerHTML =
          `<div class="cmp-sync-badge no-print">↻ Đồng bộ tự động từ Phân hệ 2 · Mục 2 (Tổng hợp Timeline)</div>` +
          `<div class="bilingual-pair"><div class="lang-vi">Mốc thời gian dự án: <strong>${escHtml(startStr)} → ${escHtml(endStr)}</strong> (${tl.totalDays} ngày / ${tl.items.length} mốc chính)</div>` +
          `<div class="lang-en">Project Milestone Span: <strong>${escHtml(startStr)} → ${escHtml(endStr)}</strong> (${tl.totalDays} days / ${tl.items.length} key milestones)</div></div>` +
          `<table class="cmp-sync-table"><thead><tr><th style="width:6%;text-align:center;">STT</th><th style="width:52%;">Mốc bàn giao / Giai đoạn (Milestone)</th><th style="width:26%;text-align:center;">Thời gian (Duration)</th><th style="width:16%;text-align:center;">Số ngày</th></tr></thead><tbody>` +
          tl.items.map((it, i) =>
            `<tr><td style="text-align:center;font-weight:700;">${i + 1}</td>` +
            `<td><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${escHtml(it.color)};margin-right:6px;"></span><strong>${escHtml(it.titleVi || it.title)}</strong>${it.titleEn ? `<div class="lang-en" style="color:#475569;font-size:10.5px;">${escHtml(it.titleEn)}</div>` : ""}</td>` +
            `<td style="text-align:center;white-space:nowrap;">${escHtml(fmtCmpDate(it.startDate))}${it.endDate && it.endDate !== it.startDate ? ` → ${escHtml(fmtCmpDate(it.endDate))}` : ""}</td>` +
            `<td style="text-align:center;font-weight:700;">${it.durDays} ngày</td></tr>`
          ).join("") + `</tbody></table>`;
      }

      const sec8 = body.querySelector("#sec-8");
      if (sec8) {
        const h8 = sec8.querySelector("#h-sec-8");
        let host8 = sec8.querySelector("#cmpSyncSchedule8");
        if (!host8 && h8) {
          let cur = h8.nextElementSibling;
          while (cur && !cur.classList.contains("diagram-card") && !cur.classList.contains("inserted-gallery") && !cur.classList.contains("sec-insert-bar")) {
            cur.style.display = "none"; cur = cur.nextElementSibling;
          }
          host8 = document.createElement("div");
          host8.id = "cmpSyncSchedule8";
          h8.insertAdjacentElement("afterend", host8);
        }
        if (host8) {
          host8.innerHTML =
            `<div class="cmp-sync-badge no-print">↻ Đồng bộ tự động từ Phân hệ 2 · Mục 2 (Tổng hợp Timeline)</div>` +
            `<div class="bilingual-pair"><div class="lang-vi">Tiến độ tổng thể dự án được tổng hợp từ Timeline chính: <strong>${escHtml(startStr)} – ${escHtml(endStr)}</strong> (Tổng thời gian: <strong>${tl.totalDays} ngày</strong>).</div>` +
            `<div class="lang-en">Project master schedule synced from Main Timeline: <strong>${escHtml(startStr)} – ${escHtml(endStr)}</strong> (Total duration: <strong>${tl.totalDays} days</strong>).</div></div>` +
            `<table class="cmp-sync-table"><thead><tr><th style="width:5%;text-align:center;">#</th><th style="width:37%;">Hạng mục / Giai đoạn</th><th style="width:20%;text-align:center;">Thời gian</th><th style="width:10%;text-align:center;">Ngày</th><th style="width:28%;">Biểu đồ Timeline</th></tr></thead><tbody>` +
            tl.items.map((it, i) =>
              `<tr><td style="text-align:center;font-weight:700;">${i + 1}</td>` +
              `<td><strong>${escHtml(it.titleVi || it.title)}</strong>${it.titleEn ? `<div class="lang-en" style="color:#475569;font-size:10px;">${escHtml(it.titleEn)}</div>` : ""}</td>` +
              `<td style="text-align:center;font-size:10.5px;white-space:nowrap;">${escHtml(fmtCmpDate(it.startDate))}${it.endDate && it.endDate !== it.startDate ? `<br>${escHtml(fmtCmpDate(it.endDate))}` : ""}</td>` +
              `<td style="text-align:center;font-weight:700;">${it.durDays}</td>` +
              `<td style="vertical-align:middle;"><div class="cmp-tl-track"><div class="cmp-tl-bar" style="left:${it.leftPct.toFixed(1)}%;width:${it.widthPct.toFixed(1)}%;background:${escHtml(it.color)};"></div></div></td></tr>`
            ).join("") + `</tbody></table>`;
        }
      }
    }

    // 2) Đồng bộ III. Sơ đồ tổ chức dự án từ Phân hệ 1 (Sơ đồ tổ chức gốc)
    const orgFig = body.querySelector('figure[data-fig-id="fig-p08-org"]');
    if (orgFig && !mediaSt.customImgs["fig-p08-org"]) {
      const orgImg = orgFig.querySelector(".fig-img-viewport img") || orgFig.querySelector("img");
      if (orgImg && sync.orgChartImage) orgImg.src = sync.orgChartImage;
      const pCount = (sync.orgPersonnel || []).length;
      const capVi = orgFig.querySelector(".cap-vi");
      const capEn = orgFig.querySelector(".cap-en");
      if (capVi && meta.project) capVi.textContent = `Hình 3: Sơ đồ tổ chức Ban chỉ huy công trường CBC – ${meta.project}${pCount ? ` (${pCount} nhân sự)` : ""}`;
      if (capEn && meta.project) capEn.textContent = `Figure 3: CBC Site Organization Chart – ${meta.project}${pCount ? ` (${pCount} staff)` : ""}`;
    }

    // 3) Đồng bộ IV.2 Trách nhiệm các thành viên CBC từ Phân hệ 1 · Mục 4
    if (Array.isArray(sync.orgPersonnel) && sync.orgPersonnel.length) {
      const h42 = body.querySelector("#sec-4-2");
      if (h42) {
        let host42 = body.querySelector("#cmpSyncResp42");
        if (!host42) {
          let cur = h42.nextElementSibling;
          while (cur && !cur.classList.contains("inserted-gallery") && !cur.classList.contains("sec-insert-bar")) {
            cur.style.display = "none"; cur = cur.nextElementSibling;
          }
          host42 = document.createElement("div");
          host42.id = "cmpSyncResp42";
          h42.insertAdjacentElement("afterend", host42);
        }
        const roleMap = new Map();
        sync.orgPersonnel.forEach(p => {
          const key = (p.title || "Kỹ sư hiện trường").trim().toLowerCase();
          if (!roleMap.has(key)) {
            roleMap.set(key, { ...p, count: 1, names: p.name && !/chưa bổ nhiệm/i.test(p.name) ? [p.name] : [] });
          } else {
            const ex = roleMap.get(key);
            ex.count += 1;
            if (p.name && !/chưa bổ nhiệm/i.test(p.name) && !ex.names.includes(p.name)) ex.names.push(p.name);
            if (!ex.jdFunc && p.jdFunc) ex.jdFunc = p.jdFunc;
            if (!ex.jdDuties && p.jdDuties) ex.jdDuties = p.jdDuties;
            if (!ex.jdAuth && p.jdAuth) ex.jdAuth = p.jdAuth;
          }
        });
        const roles = Array.from(roleMap.values());
        const fmtJd = (txt) => escHtml(txt || "").replace(/\n/g, "<br>");
        host42.innerHTML =
          `<div class="cmp-sync-badge no-print">↻ Đồng bộ tự động từ Phân hệ 1 · Mục 4 (${roles.length} chức danh / ${sync.orgPersonnel.length} nhân sự)</div>` +
          roles.map((r, i) =>
            `<div class="cmp-role-block">` +
              `<div class="cmp-role-head"><span>${i + 1}. ${escHtml(r.title)}${r.count > 1 ? ` (×${r.count})` : ""}</span>` +
              `${r.department ? `<span class="cmp-role-dept">${escHtml(r.department)}</span>` : ""}` +
              `${r.names.length ? `<span style="font-size:11px;font-weight:600;color:#475569;">— ${escHtml(r.names.slice(0, 3).join(", "))}${r.names.length > 3 ? ` (+${r.names.length - 3})` : ""}</span>` : ""}</div>` +
              `${r.jdFunc ? `<div style="font-size:11.5px;margin-bottom:3px;"><strong>1. Chức năng / Function:</strong> ${fmtJd(r.jdFunc)}</div>` : ""}` +
              `${r.jdDuties ? `<div style="font-size:11.5px;margin-bottom:3px;"><strong>2. Nhiệm vụ &amp; Trách nhiệm / Duties:</strong><br>${fmtJd(r.jdDuties)}</div>` : ""}` +
              `${r.jdAuth ? `<div style="font-size:11.5px;"><strong>3. Quyền hạn / Authorities:</strong><br>${fmtJd(r.jdAuth)}</div>` : ""}` +
            `</div>`
          ).join("");
      }
    }

    // 4) Đồng bộ IX. Kế hoạch nhân lực & thiết bị từ Phân hệ 3 · Mục 1 & Mục 3
    if (sync.manpower || sync.equipment) {
      const sec9 = body.querySelector("#sec-9");
      if (sec9) {
        const p9 = sec9.querySelector('[data-pair-id="s9-p1"]') || sec9.querySelector("#h-sec-9");
        let host9 = sec9.querySelector("#cmpSyncResources9");
        if (!host9 && p9) {
          host9 = document.createElement("div");
          host9.id = "cmpSyncResources9";
          p9.insertAdjacentElement("afterend", host9);
        }
        sec9.querySelectorAll('figure.diagram-card:not(.cmp-inserted-fig)').forEach(f => f.classList.add("cmp-replaced-by-sync"));

        const mp = sync.manpower || {};
        const eq = sync.equipment || {};
        let html9 = `<div class="cmp-sync-badge no-print">↻ Đồng bộ tự động từ Phân hệ 3 · Mục 1 (Nhân lực) &amp; Mục 3 (Thiết bị)</div>`;
        html9 += `<div class="cmp-kpi-strip">` +
          `<div class="cmp-kpi-card"><div class="cmp-kpi-lbl">Đỉnh Nhân lực / Peak</div><div class="cmp-kpi-val">${mp.peakTotal || 0} người</div></div>` +
          `<div class="cmp-kpi-card"><div class="cmp-kpi-lbl">BCH &amp; Kỹ sư / Staff</div><div class="cmp-kpi-val">${mp.peakStaff || 0} người</div></div>` +
          `<div class="cmp-kpi-card"><div class="cmp-kpi-lbl">Công nhân / Workers</div><div class="cmp-kpi-val">${mp.peakWorkers || 0} người</div></div>` +
          `<div class="cmp-kpi-card"><div class="cmp-kpi-lbl">Thiết bị / Equipment</div><div class="cmp-kpi-val">${eq.totalTypes || 0} loại (${eq.totalUnits || 0})</div></div>` +
        `</div>`;

        if (mp.chartImg) {
          html9 += `<figure class="diagram-card cmp-fig-wide" style="margin:6px 0 8px;"><div class="fig-img-viewport"><img src="${mp.chartImg}" alt="Biểu đồ huy động nhân lực"></div><figcaption class="fig-caption"><span class="cap-vi lang-vi">Biểu đồ Huy động Nhân lực công trường (Đỉnh: ${mp.peakTotal} người${mp.peakPeriodLabel ? " – " + escHtml(mp.peakPeriodLabel) : ""})</span><span class="lang-sep"> / </span><span class="cap-en lang-en">Site Manpower Mobilization Histogram</span></figcaption></figure>`;
        }
        const staffRows = (mp.staffRoles || []).filter(r => r.peak > 0);
        const workerRows = (mp.workerTrades || []).filter(r => r.peak > 0);
        if (staffRows.length || workerRows.length) {
          html9 += `<h4 class="doc-h4" style="margin:8px 0 4px;">A. Tổng hợp Nhân lực (Phân hệ 3 · Mục 1) / Manpower Summary</h4>` +
            `<table class="cmp-sync-table"><thead><tr><th style="width:7%;text-align:center;">STT</th><th style="width:23%;">Nhóm / Group</th><th style="width:55%;">Vị trí / Tổ đội (Role / Trade)</th><th style="width:15%;text-align:center;">Đỉnh (Peak)</th></tr></thead><tbody>` +
            staffRows.map((r, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${escHtml(r.group || "BCH & Kỹ sư")}</td><td><strong>${escHtml(r.name)}</strong>${r.nameEn ? ` <span style="color:#64748b;">/ ${escHtml(r.nameEn)}</span>` : ""}</td><td style="text-align:center;font-weight:700;">${r.peak}</td></tr>`).join("") +
            workerRows.map((r, i) => `<tr><td style="text-align:center;">${staffRows.length + i + 1}</td><td>Tổ đội Công nhân</td><td><strong>${escHtml(r.name)}</strong>${r.nameEn ? ` <span style="color:#64748b;">/ ${escHtml(r.nameEn)}</span>` : ""}</td><td style="text-align:center;font-weight:700;">${r.peak}</td></tr>`).join("") +
            `</tbody></table>`;
        }
        if (eq.chartImg) {
          html9 += `<figure class="diagram-card cmp-fig-wide" style="margin:6px 0 8px;"><div class="fig-img-viewport"><img src="${eq.chartImg}" alt="Biểu đồ mật độ thiết bị"></div><figcaption class="fig-caption"><span class="cap-vi lang-vi">Biểu đồ Mật độ Thiết bị thi công (Đỉnh đồng thời: ${eq.peakUnits || 0} thiết bị)</span><span class="lang-sep"> / </span><span class="cap-en lang-en">Site Equipment Density Chart</span></figcaption></figure>`;
        }
        if (Array.isArray(eq.items) && eq.items.length) {
          html9 += `<h4 class="doc-h4" style="margin:8px 0 4px;">B. Danh mục Huy động Thiết bị (Phân hệ 3 · Mục 3) / Equipment Mobilization Plan</h4>` +
            `<table class="cmp-sync-table"><thead><tr><th style="width:6%;text-align:center;">STT</th><th style="width:42%;">Tên thiết bị / Equipment</th><th style="width:20%;">Nhóm / Category</th><th style="width:10%;text-align:center;">SL</th><th style="width:22%;text-align:center;">Thời gian huy động</th></tr></thead><tbody>` +
            eq.items.map((e, i) => `<tr><td style="text-align:center;">${i + 1}</td><td><strong>${escHtml(e.name)}</strong>${e.nameEn ? `<div class="lang-en" style="color:#64748b;font-size:10px;">${escHtml(e.nameEn)}</div>` : ""}</td><td>${escHtml(e.category)}</td><td style="text-align:center;font-weight:700;">${escHtml(e.qty)}</td><td style="text-align:center;font-size:10.5px;white-space:nowrap;">${escHtml(fmtCmpDate(e.startDate))} → ${escHtml(fmtCmpDate(e.endDate))}</td></tr>`).join("") +
            `</tbody></table>`;
        }
        if (host9) host9.innerHTML = html9;
      }
    }

    // 5) Đồng bộ Danh sách liên lạc khẩn cấp bên ngoài (#s145-c) — CỘT XÓA CHỈ RENDER KHI LÀ ADMIN
    if (Array.isArray(sync.orgPersonnel) && sync.orgPersonnel.length) {
      const ertPair = body.querySelector('[data-pair-id="s145-c"]');
      const ertWrap = ertPair ? ertPair.nextElementSibling : null;
      if (ertWrap && ertWrap.classList.contains("table-scroll")) {
        const normRole = (s) => String(s || "")
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .replace(/đ/g, "d").replace(/Đ/g, "D")
          .toLowerCase();
        const getErtRank = (p) => {
          const t = normRole(p.title);
          if (/project director|giam doc du an/.test(t)) return 1;
          if (/project manager|\bpm\b|quan ly du an/.test(t) && !/deputy|pho/.test(t)) return 2;
          if (/construction manager|site manager|chi huy truong/.test(t) && !/deputy|pho/.test(t)) return 3;
          if (/deputy site manager|deputy project manager|deputy pm|chi huy pho/.test(t)) return 4;
          if (/hsse manager|hse manager|safety manager|quan ly hsse|quan ly hse|quan ly an toan/.test(t)) return 5;
          if (/hsse supervisor|hse supervisor|safety supervisor|hsse officer|hse officer|giam sat an toan|gs an toan/.test(t)) return 6;
          return 0;
        };
        const ertAll = sync.orgPersonnel
          .map((p, idx) => ({
            p,
            rank: getErtRank(p),
            idx,
            ertKey: p.id || (`${normRole(p.title)}|${normRole(p.name)}|${idx}`)
          }))
          .filter(x => x.rank > 0)
          .sort((a, b) => (a.rank - b.rank) || (a.idx - b.idx));

        const excludedSet = new Set(mediaSt.excludedErtKeys || []);
        const ertPeople = ertAll.filter(x => !excludedSet.has(x.ertKey));
        const hiddenCnt = ertAll.length - ertPeople.length;

        if (ertAll.length) {
          ertWrap.innerHTML =
            `<div class="no-print" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px;">` +
              `<div class="cmp-sync-badge" style="margin-bottom:0;">↻ Đồng bộ tự động từ Phân hệ 1 (${ertPeople.length} nhân sự chủ chốt &amp; an toàn)</div>` +
              `${(canEdit && hiddenCnt > 0) ? `<button type="button" class="fig-btn" id="btnRestoreCmpErt">↺ Khôi phục ${hiddenCnt} nhân sự đã xóa</button>` : ""}` +
            `</div>` +
            `<table class="cmp-sync-table"><thead><tr>` +
              `<th style="width:${canEdit ? "7%" : "8%"};text-align:center;">STT</th>` +
              `<th style="width:${canEdit ? "28%" : "32%"};">Tên / Name</th>` +
              `<th style="width:${canEdit ? "39%" : "40%"};">Chức danh / Position</th>` +
              `<th style="width:20%;text-align:center;">SĐT / Phone</th>` +
              `${canEdit ? `<th class="cmp-ert-act-col no-print" style="width:6%;text-align:center;">Xóa</th>` : ""}` +
            `</tr></thead><tbody>` +
            ertPeople.map((item, i) => {
              const p = item.p;
              return `<tr>` +
                `<td style="text-align:center;font-weight:700;">${i + 1}</td>` +
                `<td style="font-weight:700;color:#0f172a;">${escHtml(p.name || "Chưa bổ nhiệm")}</td>` +
                `<td><strong>${escHtml(p.title)}</strong></td>` +
                `<td style="text-align:center;white-space:nowrap;font-weight:600;color:#0369a1;">${escHtml(p.phone || "—")}</td>` +
                `${canEdit ? `<td class="cmp-ert-act-col no-print" style="text-align:center;"><button type="button" class="fig-btn btn-danger cmp-ert-del-btn" data-ert-del="${escHtml(item.ertKey)}" title="Xóa khỏi danh sách liên lạc khẩn cấp" style="padding:1px 6px;font-size:10.5px;">✕</button></td>` : ""}` +
              `</tr>`;
            }).join("") +
            `<tr><td style="text-align:center;font-weight:700;">${ertPeople.length + 1}</td><td></td><td><strong>Thành viên khác</strong> <span style="color:#64748b;">/ Others</span></td><td style="text-align:center;">—</td>${canEdit ? `<td class="cmp-ert-act-col no-print"></td>` : ""}</tr>` +
            `</tbody></table>`;

          if (canEdit) {
            ertWrap.querySelectorAll("[data-ert-del]").forEach(btn => {
              btn.addEventListener("click", () => {
                if (document.body.classList.contains("cbc-viewer-only")) return;
                const k = btn.dataset.ertDel;
                const cur = loadCmpMediaState();
                if (!cur.excludedErtKeys.includes(k)) cur.excludedErtKeys.push(k);
                saveCmpMediaState(cur);
                applyCmpHostSync(meta);
                showToast("Đã xóa nhân sự khỏi danh sách liên lạc khẩn cấp.");
              });
            });
            const restoreBtn = ertWrap.querySelector("#btnRestoreCmpErt");
            if (restoreBtn) {
              restoreBtn.addEventListener("click", () => {
                if (document.body.classList.contains("cbc-viewer-only")) return;
                const cur = loadCmpMediaState();
                cur.excludedErtKeys = [];
                saveCmpMediaState(cur);
                applyCmpHostSync(meta);
                showToast("Đã khôi phục đầy đủ danh sách liên lạc khẩn cấp!");
              });
            }
          }
        }
      }
    }

    rebalanceCmpPrintFigures();
  }

  window.cbcHostBridge = {
    switchDossier: function(dId) {
      if (DOSSIERS[dId]) {
        switchDossier(dId, true);
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    },
    syncHostMeta: applyHostSync,
    printActive: async function() {
      if (document.body.classList.contains("cbc-viewer-only")) return;
      clearHighlights();
      prepareActiveDossierForFastPrint();
      await preloadActiveDossierImagesForPrint();
      requestAnimationFrame(() => setTimeout(() => window.print(), 60));
    },
    getActiveDossier: function() {
      return activeDossierId;
    },
    getCttState: function() {
      return (typeof exportCttState === "function") ? exportCttState() : null;
    }
  };

  window.addEventListener("message", function(ev) {
    const d = ev && ev.data;
    if (!d || typeof d !== "object") return;
    if (d.type === "cbc-host-sync") {
      applyHostSync(d.meta);
    } else if (d.type === "cbc-host-switch" && d.dossierId) {
      window.cbcHostBridge.switchDossier(d.dossierId);
    } else if (d.type === "cbc-host-print") {
      window.cbcHostBridge.printActive();
    } else if (d.type === "cbc-ctt-cloud-saved") {
      showToast(d.message || "Đã lưu dữ liệu Mục 5 lên Cloud!");
    }
  });

  if (IS_EMBEDDED) {
    try {
      window.parent.postMessage({ type: "cbc-dossier-ready", frameName: window.name || "" }, "*");
    } catch (e) {}
  }


})();
