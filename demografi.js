/* Seksyen Demografi PPD Muar (laman utama).
   Kemas kini angka di blok DATA sahaja; carta akan mengikut secara automatik. */
(function () {
  "use strict";

  // ===================== DATA =====================
  const DATA = {
    tarikh: "24 Jun 2025",
    tarikhSwasta: "28 Februari 2025",
    pegawai: { ada: 58, jumlah: 59 },
    akpPpd: { ada: 33, jumlah: 33 },
    akpSekolah: { ada: 641, jumlah: 671 },
    talentPool: 2,
    sipartners: "4/4",
    sisc: "16/16",
    guru: {
      ada: 3487, jumlah: 3762,
      rendah: { ada: 2209, jumlah: 2292 },
      menengah: { ada: 1278, jumlah: 1470 }   // SEMAK: infografik tertera 1,918
    },
    murid: { jumlah: 40330, rendah: 21326, menengah: 19004 },
    sekolah: {
      jumlah: 131,
      rendah: [["SK", 60], ["SJKC", 37], ["SJKT", 4], ["SKPK", 1], ["SR SABK", 1]],
      menengah: [["SMK", 21], ["SMKA", 3], ["SM SABK", 2], ["KV", 2]]
    },
    lokasi: {
      bandar: { peratus: 67.18, sekolah: 88, sr: 69, sm: 19 },
      luar: { peratus: 32.82, sekolah: 43, sr: 34, sm: 9 }
    },
    jarak: { purata: 17.2, min: 0.1, max: 71 },
    label: [
      ["TS25", 128], ["Prasekolah KPM", 69], ["PPKI", 37], ["SKM", 29], ["Asrama", 14],
      ["Tingkatan 6", 10], ["DLP", 10], ["SBT", 5], ["SKK", 3], ["Sesi", 2],
      ["BESTARI", 1], ["Mubaligh", 1], ["Sek Orang Asli", 0]
    ],
    swasta: { sekolah: 6, tadika: 106, pusat: 89 }
  };

  window.DEMOGRAFI = DATA;

  // ===================== RENDER =====================
  const fmt = n => Number(n).toLocaleString("en-US");
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seen = new Set();   // bahagian yang sudah dianimasikan (tidak diulang bila halaman dilukis semula)

  const num = (n, dec, suf) =>
    `<span data-count="${n}" data-dec="${dec || 0}" data-suffix="${suf || ""}">${dec ? Number(n).toFixed(dec) : fmt(n)}${suf || ""}</span>`;
  const delay = i => `--d:${(0.12 + i * 0.12).toFixed(2)}s`;
  const unit = (key, cls) => `class="${cls}${seen.has(key) ? " dm-in" : ""}" data-u="${key}"`;

  const block = (key, title, note, body, cls) =>
    `<article ${unit(key, "dm-unit dm-card dm-reveal " + (cls || ""))}><header><h3>${title}</h3>${note ? `<p>${note}</p>` : ""}</header>${body}</article>`;

  function fillBar(label, ada, jumlah, i) {
    const p = pct(ada, jumlah);
    const tone = p >= 100 ? "full" : p >= 90 ? "high" : "mid";
    return `<div class="dm-row">
      <div class="dm-row-top"><span>${label}</span><strong>${fmt(ada)}<small> / ${fmt(jumlah)}</small></strong></div>
      <div class="dm-track" role="img" aria-label="${label}: ${p}% terisi"><div class="dm-fill ${tone}" style="--w:${Math.min(p, 100)}%;${delay(i)}"></div></div>
      <div class="dm-pct">${p}% terisi</div>
    </div>`;
  }

  function stacked(parts, i) {
    const total = parts.reduce((t, x) => t + x.value, 0);
    return `<div class="dm-stack" role="img" aria-label="${parts.map(x => x.label + " " + fmt(x.value)).join(", ")}">
      ${parts.map((x, j) => {
        const w = (x.value / total) * 100;
        return `<span class="dm-seg ${x.tone}" style="--w:${w}%;${delay(i + j * 0.5)}">${w > 14 ? Math.round(w) + "%" : ""}</span>`;
      }).join("")}
    </div>
    <ul class="dm-legend">${parts.map(x => `<li><i class="${x.tone}"></i>${x.label}<b>${fmt(x.value)}</b></li>`).join("")}</ul>`;
  }

  function hbars(rows, tone, max) {
    return rows.map(([name, n], i) =>
      `<div class="dm-hb"><span>${name}</span><div class="dm-hb-track"><div class="dm-hb-fill ${tone}" style="--w:${(n / max) * 100}%;${delay(i * 0.6)}"></div></div><b>${n}</b></div>`
    ).join("");
  }

  function donut() {
    const { bandar, luar } = DATA.lokasi;
    const C = 2 * Math.PI * 52;
    const a = (C * bandar.peratus) / 100;
    const b = (C * luar.peratus) / 100;
    return `<svg class="dm-donut" viewBox="0 0 140 140" role="img" aria-label="Bandar ${bandar.peratus}%, Luar Bandar ${luar.peratus}%">
      <circle cx="70" cy="70" r="52" fill="none" stroke="#e8eef5" stroke-width="18"/>
      <circle class="dm-arc" cx="70" cy="70" r="52" fill="none" stroke="#00509e" stroke-width="18" style="--da:${a} ${C - a}" transform="rotate(-90 70 70)"/>
      <circle class="dm-arc" cx="70" cy="70" r="52" fill="none" stroke="#17a398" stroke-width="18" stroke-dashoffset="${-a}" style="--da:${b} ${C - b};--d:.5s" transform="rotate(-90 70 70)"/>
      <text x="70" y="68" text-anchor="middle" class="dm-donut-n"><tspan data-count="${DATA.sekolah.jumlah}" data-dec="0" data-suffix="">${DATA.sekolah.jumlah}</tspan></text>
      <text x="70" y="86" text-anchor="middle" class="dm-donut-l">sekolah</text>
    </svg>`;
  }

  function range() {
    const { purata, min, max } = DATA.jarak;
    const left = Math.min(Math.max(((purata - min) / (max - min)) * 100, 4), 96);
    return `<div class="dm-range">
      <div class="dm-range-title">Purata jarak sekolah dari PPD</div>
      <div class="dm-range-track"><span class="dm-range-pin" style="--l:${left}%"><b>${purata} km</b></span></div>
      <div class="dm-range-ends"><span>Terdekat ${min} km</span><span>Terjauh ${max} km</span></div>
    </div>`;
  }

  window.renderDemografi = function () {
    const d = DATA;
    const rendahJ = d.sekolah.rendah.reduce((t, x) => t + x[1], 0);
    const menengahJ = d.sekolah.menengah.reduce((t, x) => t + x[1], 0);
    const maxType = Math.max(...d.sekolah.rendah.concat(d.sekolah.menengah).map(x => x[1]));
    const kpi = [
      [d.sekolah.jumlah, "Sekolah"], [d.guru.ada, "Guru"],
      [d.murid.jumlah, "Murid"], [d.pegawai.ada, "Pegawai PPD"]
    ];

    return `<section class="dm-section" aria-labelledby="dm-title">
      <div ${unit("kpi", "dm-unit")}>
        <div class="dm-head dm-pop" style="--d:0s">
          <span class="dm-eyebrow">Profil daerah</span>
          <h2 id="dm-title">Demografi PPD Muar</h2>
          <p>Data sehingga ${d.tarikh}</p>
        </div>
        <div class="dm-kpis">${kpi.map(([n, l], i) =>
          `<div class="dm-kpi dm-pop" style="--d:${(0.15 + i * 0.12).toFixed(2)}s"><strong>${num(n)}</strong><span>${l}</span></div>`).join("")}</div>
      </div>

      <div class="dm-grid">
        ${block("c1", "Pengisian perjawatan", "Bilangan sedia ada berbanding keperluan",
          fillBar("Pegawai PPD", d.pegawai.ada, d.pegawai.jumlah, 0) +
          fillBar("AKP PPD", d.akpPpd.ada, d.akpPpd.jumlah, 1) +
          fillBar("Guru", d.guru.ada, d.guru.jumlah, 2) +
          fillBar("AKP sekolah", d.akpSekolah.ada, d.akpSekolah.jumlah, 3) +
          `<ul class="dm-notes"><li>SIPartners+ <b>${d.sipartners}</b></li><li>SISC+ <b>${d.sisc}</b></li><li>Talent Pool <b>${d.talentPool}</b></li></ul>`)}

        ${block("c2", "Murid dan guru mengikut peringkat", "Rendah berbanding menengah",
          `<h4>Murid (${fmt(d.murid.jumlah)})</h4>` +
          stacked([{ label: "Rendah", value: d.murid.rendah, tone: "t-blue" }, { label: "Menengah", value: d.murid.menengah, tone: "t-gold" }], 0) +
          `<h4>Guru (${fmt(d.guru.ada)})</h4>` +
          stacked([{ label: "Rendah", value: d.guru.rendah.ada, tone: "t-blue" }, { label: "Menengah", value: d.guru.menengah.ada, tone: "t-gold" }], 1.5) +
          fillBar("Pengisian guru rendah", d.guru.rendah.ada, d.guru.rendah.jumlah, 3) +
          fillBar("Pengisian guru menengah", d.guru.menengah.ada, d.guru.menengah.jumlah, 4))}

        ${block("c3", "Sekolah mengikut jenis", `${rendahJ} sekolah rendah, ${menengahJ} sekolah menengah`,
          `<h4>Rendah</h4>${hbars(d.sekolah.rendah, "t-blue", maxType)}<h4>Menengah</h4>${hbars(d.sekolah.menengah, "t-gold", maxType)}`)}

        ${block("c4", "Lokasi sekolah", "Bandar dan luar bandar",
          `<div class="dm-loc">${donut()}<ul class="dm-legend big">
            <li><i class="t-blue"></i>Bandar <b>${num(d.lokasi.bandar.peratus, 2, "%")}</b><small>${d.lokasi.bandar.sekolah} sekolah (${d.lokasi.bandar.sr} SR, ${d.lokasi.bandar.sm} SM)</small></li>
            <li><i class="t-teal"></i>Luar Bandar <b>${num(d.lokasi.luar.peratus, 2, "%")}</b><small>${d.lokasi.luar.sekolah} sekolah (${d.lokasi.luar.sr} SR, ${d.lokasi.luar.sm} SM)</small></li>
          </ul></div>` + range())}

        ${block("c5", "Ciri dan program sekolah", "Bilangan sekolah",
          `<ul class="dm-chips">${d.label.map(([n, c], i) =>
            `<li class="dm-pop ${c === 0 ? "zero" : ""}" style="--d:${(i * 0.05).toFixed(2)}s"><b>${c}</b><span>${n}</span></li>`).join("")}</ul>`, "dm-wide")}

        ${block("c6", "Institusi pendidikan swasta", `Data sehingga ${d.tarikhSwasta}`,
          `<div class="dm-trio">
            <div><strong>${num(d.swasta.sekolah)}</strong><span>Sekolah</span></div>
            <div><strong>${num(d.swasta.tadika)}</strong><span>Tadika</span></div>
            <div><strong>${num(d.swasta.pusat)}</strong><span>Pusat Pendidikan</span></div>
          </div>`)}
      </div>
    </section>`;
  };

  // ===================== ANIMASI =====================
  function countUp(el) {
    const end = Number(el.dataset.count), dec = Number(el.dataset.dec), suf = el.dataset.suffix || "";
    const show = v => (dec ? v.toFixed(dec) : fmt(Math.round(v))) + suf;
    const t0 = performance.now(), dur = 1400;
    el.textContent = show(0);
    const step = now => {
      const k = Math.min((now - t0) / dur, 1);
      el.textContent = show(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function play(el) {
    seen.add(el.dataset.u);
    if (!reduce) el.querySelectorAll("[data-count]").forEach(countUp);
    el.classList.add("dm-in");
  }

  const io = "IntersectionObserver" in window
    ? new IntersectionObserver(entries => entries.forEach(e => {
        if (e.isIntersecting) { io.unobserve(e.target); play(e.target); }
      }), { threshold: 0.2, rootMargin: "0px 0px -8% 0px" })
    : null;

  function scan() {
    document.querySelectorAll(".dm-unit:not([data-dm]):not(.dm-in)").forEach(el => {
      el.dataset.dm = "1";
      if (io) io.observe(el); else play(el);
    });
  }

  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  scan();
})();
