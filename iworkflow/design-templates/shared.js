/* Shared sample data + renderers for the design templates. All figures are illustrative, not production data. */
(function () {
  const ICONS = {
    home: "M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6",
    chart: "M4 20V10M10 20V4M16 20v-8M22 20H2",
    list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
    file: "M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6",
    check: "M5 12l5 5 9-10",
    clock: "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z",
    alert: "M12 4l9 16H3zM12 10v4M12 17h.01",
    search: "M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5",
    plus: "M12 5v14M5 12h14",
    bell: "M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4",
    chev: "M9 6l6 6-6 6",
    down: "M6 9l6 6 6-6",
    back: "M15 6l-6 6 6 6",
    user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
    box: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8",
    shirt: "M8 3l4 2 4-2 5 4-3 3-2-1v12H8V9l-2 1-3-3z",
    clip: "M9 4h6v3H9zM7 5H5v16h14V5h-2M9 13l2 2 4-4",
    gauge: "M4 18a8 8 0 1116 0M12 18l4-6",
    lock: "M6 11h12v10H6zM8 11V7a4 4 0 018 0v4",
    filter: "M3 5h18l-7 8v6l-4 2v-8z",
    download: "M12 4v11M7 11l5 5 5-5M4 20h16",
    paper: "M20 11l-8 8a5 5 0 01-7-7l8-8a3.5 3.5 0 015 5l-8 8a2 2 0 01-3-3l7-7",
    refresh: "M20 11a8 8 0 10-2.3 6.3M20 4v7h-7",
    grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    ext: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
    inbox: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5",
  };
  const icon = (name) =>
    `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name] || ""}"/></svg>`;
  const n = (x) => x.toLocaleString("vi-VN");

  const STAGES = ["PIC lập yêu cầu", "Duyệt yêu cầu", "3312-PIC tiếp nhận", "Kho Yusen tiếp nhận", "PIC nhập kết quả", "Duyệt kết quả", "3312-PIC xác nhận", "Kho Yusen xác nhận"];
  const STATUS = {
    done: ["Hoàn thành", "ok"],
    ontime: ["Trong hạn", "warn"],
    overdue: ["Quá hạn", "bad"],
    stale: ["Treo > 365 ngày", "muted"],
    rejected: ["Từ chối", "violet"],
    cancelled: ["Đã hủy", "muted"],
  };
  const D = {
    kpis: [
      { label: "Yêu cầu đã tạo", value: 1048, hint: "12 tháng gần nhất", tone: "", ic: "file" },
      { label: "Hoàn thành", value: 612, hint: "58,4% số yêu cầu", tone: "ok", ic: "check" },
      { label: "Đang xử lý · trong hạn", value: 148, hint: "còn trong hạn bước hiện tại", tone: "warn", ic: "clock" },
      { label: "Quá hạn", value: 251, hint: "cần ưu tiên xử lý", tone: "bad", ic: "alert" },
      { label: "Từ chối / Hủy", value: 37, hint: "21 từ chối · 16 hủy", tone: "muted", ic: "list" },
      { label: "Thời gian xử lý TB", value: "6,4 ngày", hint: "từ lúc tạo đến hoàn thành", tone: "", ic: "gauge" },
    ],
    donut: [
      ["Hoàn thành", 612, "--ok"], ["Trong hạn", 148, "--warn"], ["Quá hạn", 251, "--bad"], ["Từ chối", 21, "--violet"], ["Đã hủy", 16, "--mutedc"],
    ],
    months: ["12/25", "01/26", "02/26", "03/26", "04/26", "05/26", "06/26", "07/26", "08/26", "09/26", "10/26", "11/26"],
    started: [78, 92, 85, 96, 88, 74, 91, 102, 84, 89, 95, 74],
    completed: [61, 70, 58, 66, 57, 44, 55, 60, 43, 41, 38, 19],
    stages: [212, 148, 96, 121, 1986, 287, 134, 90],
    aging: [["< 7 ngày", 86, "--ok"], ["7–30 ngày", 173, "--ok"], ["31–90 ngày", 264, "--warn"], ["91–365 ngày", 742, "--bad"], ["> 365 ngày", 1809, "--bad"]],
    departments: [
      ["FI", 352, 214, 44, 82, 12, 1012], ["TB", 241, 139, 36, 58, 8, 688], ["CU", 198, 112, 28, 51, 7, 571],
      ["BU", 131, 78, 20, 28, 5, 402], ["MX", 84, 46, 13, 22, 3, 268], ["QA", 42, 23, 7, 10, 2, 133],
    ],
    approvers: [["Trần Minh Khoa", 412], ["Lê Thị Hồng", 356], ["Phạm Quốc Bảo", 298], ["Đỗ Văn Tùng", 241], ["Nguyễn Thu Hà", 187], ["Vũ Đức Long", 122]],
    requests: [
      ["FI-2026-0412", "Chuyển 240 lốp 205/55R16 sang Yusen để kiểm tra lại ngoại quan", "FI", "Nguyễn Văn Hải", 4, "Nguyễn Văn Hải", "18/11/2026", "20/11/2026", "overdue"],
      ["TB-2026-0388", "Xuất 96 lốp 11R22.5 phục vụ đánh giá mẫu khách hàng", "TB", "Lê Thị Mai", 5, "Trần Minh Khoa", "27/11/2026", "03/12/2026", "ontime"],
      ["FI-2026-0409", "Hoàn kho 120 lốp 195/65R15 sau khi sửa nhãn", "FI", "Phạm Đức Anh", 7, "Kho Yusen", "14/11/2026", "30/11/2026", "done"],
      ["CU-2026-0271", "Chuyển 60 lốp 225/45R17 lô thử nghiệm lưu hóa", "CU", "Đỗ Thị Lan", 1, "Lê Thị Hồng", "30/11/2026", "02/12/2026", "ontime"],
      ["BU-2026-0195", "Giữ 180 lốp 215/60R16 chờ kết quả kiểm tra X-quang", "BU", "Vũ Văn Nam", 4, "Vũ Văn Nam", "02/10/2026", "06/10/2026", "overdue"],
      ["FI-2026-0401", "Xuất 300 lốp 185/65R15 để phân loại lại", "FI", "Nguyễn Văn Hải", 7, "Kho Yusen", "05/11/2026", "21/11/2026", "done"],
      ["MX-2026-0102", "Chuyển 48 lốp 265/65R17 kiểm tra độ đồng đều", "MX", "Trịnh Quang Huy", 2, "3312-PIC", "29/11/2026", "02/12/2026", "ontime"],
      ["TB-2025-0911", "Hoàn kho 84 lốp 295/80R22.5 sau kiểm tra", "TB", "Lê Thị Mai", 4, "Lê Thị Mai", "12/09/2025", "16/09/2025", "stale"],
      ["QA-2026-0044", "Lấy 24 lốp 205/55R16 làm mẫu kiểm tra định kỳ", "QA", "Hoàng Thị Yến", 1, "Phạm Quốc Bảo", "21/11/2026", "23/11/2026", "rejected"],
      ["CU-2026-0266", "Chuyển 150 lốp 175/70R13 xử lý NG ngoại quan", "CU", "Đỗ Thị Lan", 5, "Lê Thị Hồng", "20/11/2026", "24/11/2026", "overdue"],
      ["FI-2026-0397", "Xuất 72 lốp 235/55R18 đổi nhãn theo yêu cầu khách hàng", "FI", "Phạm Đức Anh", 0, "Phạm Đức Anh", "01/11/2026", "03/11/2026", "cancelled"],
      ["BU-2026-0201", "Hoàn kho 200 lốp 205/60R16 sau khi phân loại", "BU", "Vũ Văn Nam", 7, "Kho Yusen", "10/11/2026", "26/11/2026", "done"],
    ],
    info: [
      ["Mã yêu cầu", "FI-2026-0412"], ["Bộ phận", "FI – Final Inspection"], ["Người lập", "Nguyễn Văn Hải"], ["Người duyệt", "Trần Minh Khoa"],
      ["Mã sản phẩm", "PSR 205/55R16 91V"], ["Số lượng", "240 lốp"], ["Ca", "A"], ["Kho nhận", "Yusen – thành phẩm"],
      ["Ngày tạo", "18/11/2026 08:14"], ["Hạn bước hiện tại", "20/11/2026 17:00"],
    ],
    history: [
      ["PIC lập yêu cầu", "Nguyễn Văn Hải", "18/11/2026 08:14", "Gửi yêu cầu", ""],
      ["Duyệt yêu cầu", "Trần Minh Khoa", "18/11/2026 10:02", "Phê duyệt", "Đồng ý, ưu tiên xử lý trong tuần."],
      ["3312-PIC tiếp nhận", "Đỗ Văn Tùng", "18/11/2026 14:37", "Tiếp nhận", ""],
      ["Kho Yusen tiếp nhận", "Kho Yusen", "19/11/2026 09:20", "Xác nhận kho", "Đã nhận đủ 240 lốp, vị trí B-12."],
    ],
    files: [["Danh_sach_barcode_FI-0412.xlsx", "38 KB"], ["Bien_ban_kiem_tra_ngoai_quan.pdf", "412 KB"]],
  };

  const pill = (key) => `<span class="pill ${STATUS[key][1]}">${STATUS[key][0]}</span>`;

  const fill = {
    kpis: (el) => {
      el.innerHTML = D.kpis.map((k) => `<a class="kpi ${k.tone}" href="#list"><span class="kpi-l">${icon(k.ic)}${k.label}</span><b class="kpi-v">${typeof k.value === "number" ? n(k.value) : k.value}</b><span class="kpi-h">${k.hint}</span></a>`).join("");
    },
    donut: (el) => {
      const total = D.donut.reduce((s, x) => s + x[1], 0);
      const r = 42, c = 2 * Math.PI * r;
      let off = 0;
      const arcs = D.donut.map(([, v, col]) => {
        const len = (v / total) * c;
        const s = `<circle r="${r}" cx="60" cy="60" fill="none" stroke="var(${col})" stroke-width="16" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}"/>`;
        off += len;
        return s;
      }).join("");
      el.innerHTML = `<div class="donut"><svg viewBox="0 0 120 120"><g transform="rotate(-90 60 60)">${arcs}</g><text x="60" y="58" text-anchor="middle" class="donut-n">${n(total)}</text><text x="60" y="74" text-anchor="middle" class="donut-t">yêu cầu</text></svg>
        <ul class="legend">${D.donut.map(([l, v, col]) => `<li><i style="background:var(${col})"></i><span>${l}</span><b>${n(v)}</b><em>${((v / total) * 100).toFixed(1).replace(".", ",")}%</em></li>`).join("")}</ul></div>`;
    },
    monthly: (el) => {
      const max = Math.max(...D.started);
      el.innerHTML = `<div class="cols">${D.months.map((m, i) => `<div class="col"><div class="col-b"><i style="height:${(D.started[i] / max) * 100}%" title="Tạo mới: ${D.started[i]}"></i><i class="b2" style="height:${(D.completed[i] / max) * 100}%" title="Hoàn thành: ${D.completed[i]}"></i></div><span>${m}</span></div>`).join("")}</div>
        <p class="cols-l"><i></i>Tạo mới<i class="b2"></i>Hoàn thành</p>`;
    },
    hbars: (el, rows) => {
      const max = Math.max(...rows.map((r) => r[1]));
      el.innerHTML = `<ul class="hbars">${rows.map(([l, v, col]) => `<li><span>${l}</span><div><i style="width:${Math.max(1.5, (v / max) * 100)}%;      background:var(${col || "--chart"})"></i></div><b>${n(v)}</b></li>`).join("")}</ul>`;
    },
          stages: (el) => fill.hbars(el, STAGES.map((s, i) => [`${i + 1}. ${s}`, D.stages[i], i === 4 ? "--bad" : i === 1 || i === 5 ? "--violet" : "--chart"])),
    aging: (el) => fill.hbars(el, D.aging),
    approvers: (el) => fill.hbars(el, D.approvers.map((a) => [a[0], a[1], "--violet"])),
    departments: (el) => {
      el.innerHTML = D.departments.map((d) => `<tr><th>${d[0]}</th><td>${n(d[1])}</td><td class="t-ok">${n(d[2])}</td><td class="t-warn">${n(d[3])}</td><td class="t-bad">${n(d[4])}</td><td>${n(d[5])}</td><td class="t-warn">${n(d[6])}</td></tr>`).join("");
    },
    requests: (el) => {
      el.innerHTML = D.requests.map((r) => `<tr tabindex="0" onclick="location.hash='detail'"><td><span class="code">${r[0]}</span></td><td class="t-title">${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td><span class="stage">${r[4] + 1}/8</span> ${STAGES[r[4]]}</td><td>${r[5]}</td><td>${r[6]}</td><td>${r[7]}</td><td>${pill(r[8])}</td></tr>`).join("");
    },
    reqcards: (el) => {
      el.innerHTML = D.requests.map((r, i) => `<li class="${i === 0 ? "sel" : ""}"><div><span class="code">${r[0]}</span>${pill(r[8])}</div><p>${r[1]}</p><small>${r[4] + 1}/8 · ${STAGES[r[4]]} · ${r[5]}</small></li>`).join("");
    },
    attention: (el) => {
      el.innerHTML = D.requests.filter((r) => r[8] === "overdue" || r[8] === "stale").map((r) => `<li onclick="location.hash='detail'"><div><span class="code">${r[0]}</span><p>${r[1]}</p><small>${r[6]} · ${r[3]}</small></div><div><span class="pill warn">${STAGES[r[4]]}</span><small>${r[5]}</small></div><div class="t-bad">Hạn ${r[7]}</div></li>`).join("");
    },
    stepper: (el) => {
      el.innerHTML = `<ol class="stepper">${STAGES.map((s, i) => `<li class="${i < 4 ? "done" : i === 4 ? "now" : ""}"><i>${i < 4 ? icon("check") : i + 1}</i><span>${s}</span></li>`).join("")}</ol>`;
    },
    info: (el) => {
      el.innerHTML = `<dl class="kv">${D.info.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
    },
    history: (el) => {
      el.innerHTML = `<ol class="timeline">${D.history.map(([s, who, at, act, note]) => `<li class="done"><b>${s}</b><span>${who} · ${at}</span><span class="pill ok">${act}</span>${note ? `<q>${note}</q>` : ""}</li>`).join("")}
        <li class="now"><b>PIC nhập kết quả</b><span>Nguyễn Văn Hải · đang chờ từ 19/11/2026</span><span class="pill bad">Quá hạn 12 ngày</span></li>
        ${STAGES.slice(5).map((s) => `<li><b>${s}</b><span>Chưa đến bước</span></li>`).join("")}</ol>`;
    },
    files: (el) => {
      el.innerHTML = `<ul class="files">${D.files.map(([f, s]) => `<li>${icon("paper")}<span>${f}</span><small>${s}</small>${icon("download")}</li>`).join("")}</ul>`;
    },
  };

  function show() {
    const screens = [...document.querySelectorAll("[data-screen]")];
    const want = location.hash.slice(1) || "dashboard";
    const target = screens.find((s) => s.dataset.screen.split(" ").includes(want)) || screens[0];
    screens.forEach((s) => (s.hidden = s !== target));
    document.querySelectorAll("[data-go]").forEach((a) => a.classList.toggle("active", a.closest(".reviewbar") ? a.dataset.go === want : target.dataset.screen.split(" ").includes(a.dataset.go)));
    document.querySelectorAll(".scroll").forEach((s) => (s.scrollTop = 0));
  }

  document.addEventListener("DOMContentLoaded", () => {
    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.media = "print";
    font.onload = () => (font.media = "all");
    font.href = "https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap";
    document.head.appendChild(font);

    document.body.insertAdjacentHTML("beforeend", `<nav class="reviewbar" aria-label="Thanh duyệt mẫu"><a href="index.html">← Các mẫu</a><span>${document.body.dataset.name || ""}</span><a data-go="dashboard" href="#dashboard">Dashboard</a><a data-go="list" href="#list">Tổng hợp</a><a data-go="detail" href="#detail">Chi tiết</a></nav>`);
    document.querySelectorAll("[data-fill]").forEach((el) => fill[el.dataset.fill] && fill[el.dataset.fill](el));
    document.querySelectorAll("[data-i]").forEach((el) => (el.outerHTML = icon(el.dataset.i)));
    document.querySelectorAll(".soon").forEach((el) => {
      el.setAttribute("aria-disabled", "true");
      el.title = "Sẽ mở ở giai đoạn 2 (tạo & phê duyệt)";
    });
    window.addEventListener("hashchange", show);
    show();
  });
})();
