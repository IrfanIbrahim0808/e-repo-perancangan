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

  // ===================== RENDER =====================
  const fmt = n => Number(n).toLocaleString("en-US");
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);

  const card = (title, note, body, cls) =>
    `<article class="dm-card ${cls || ""}"><header><h3>${title}</h3>${note ? `<p>${note}</p>` : ""}</header>${body}</article>`;

  function fillBar(label, ada, jumlah) {
    const p = pct(ada, jumlah);
    const tone = p >= 100 ? "full" : p >= 90 ? "high" : "mid";
    return `<div class="dm-row">
      <div class="dm-row-top"><span>${label}</span><strong>${fmt(ada)}<small> / ${fmt(jumlah)}</small></strong></div>
      <div class="dm-track" role="img" aria-label="${label}: ${p}% terisi"><div class="dm-fill ${tone}" style="width:${Math.min(p, 100)}%"></div></div>
      <div class="dm-pct">${p}% terisi</div>
    </div>`;
  }

  function stacked(parts) {
    const total = parts.reduce((t, x) => t + x.value, 0);
    return `<div class="dm-stack" role="img" aria-label="${parts.map(x => x.label + " " + fmt(x.value)).join(", ")}">
      ${parts.map(x => {
        const w = (x.value / total) * 100;
        return `<span class="dm-seg ${x.tone}" style="width:${w}%">${w > 14 ? Math.round(w) + "%" : ""}</span>`;
      }).join("")}
    </div>
    <ul class="dm-legend">${parts.map(x => `<li><i class="${x.tone}"></i>${x.label}<b>${fmt(x.value)}</b></li>`).join("")}</ul>`;
  }

  function hbars(rows, tone, max) {
    return rows.map(([name, n]) =>
      `<div class="dm-hb"><span>${name}</span><div class="dm-hb-track"><div class="dm-hb-fill ${tone}" style="width:${(n / max) * 100}%"></div></div><b>${n}</b></div>`
    ).join("");
  }

  function donut() {
    const { bandar, luar } = DATA.lokasi;
    const C = 2 * Math.PI * 52;
    const a = (C * bandar.peratus) / 100;
    const b = (C * luar.peratus) / 100;
    return `<svg class="dm-donut" viewBox="0 0 140 140" role="img" aria-label="Bandar ${bandar.peratus}%, Luar Bandar ${luar.peratus}%">
      <circle cx="70" cy="70" r="52" fill="none" stroke="#00509e" stroke-width="18" stroke-dasharray="${a} ${C - a}" transform="rotate(-90 70 70)"/>
      <circle cx="70" cy="70" r="52" fill="none" stroke="#17a398" stroke-width="18" stroke-dasharray="${b} ${C - b}" stroke-dashoffset="${-a}" transform="rotate(-90 70 70)"/>
      <text x="70" y="68" text-anchor="middle" class="dm-donut-n">${DATA.sekolah.jumlah}</text>
      <text x="70" y="86" text-anchor="middle" class="dm-donut-l">sekolah</text>
    </svg>`;
  }

  function range() {
    const { purata, min, max } = DATA.jarak;
    const left = Math.min(Math.max(((purata - min) / (max - min)) * 100, 4), 96);
    return `<div class="dm-range">
      <div class="dm-range-title">Purata jarak sekolah dari PPD</div>
      <div class="dm-range-track"><span class="dm-range-pin" style="left:${left}%"><b>${purata} km</b></span></div>
      <div class="dm-range-ends"><span>Terdekat ${min} km</span><span>Terjauh ${max} km</span></div>
    </div>`;
  }

  window.renderDemografi = function () {
    const d = DATA;
    const rendahJ = d.sekolah.rendah.reduce((t, x) => t + x[1], 0);
    const menengahJ = d.sekolah.menengah.reduce((t, x) => t + x[1], 0);
    const maxType = Math.max(...d.sekolah.rendah.concat(d.sekolah.menengah).map(x => x[1]));
    const kpi = [
      [fmt(d.sekolah.jumlah), "Sekolah"],
      [fmt(d.guru.ada), "Guru"],
      [fmt(d.murid.jumlah), "Murid"],
      [fmt(d.pegawai.ada), "Pegawai PPD"]
    ];

    return `<section class="dm-section" aria-labelledby="dm-title">
      <div class="dm-head">
        <span class="dm-eyebrow">Profil daerah</span>
        <h2 id="dm-title">Demografi PPD Muar</h2>
        <p>Data sehingga ${d.tarikh}</p>
      </div>

      <div class="dm-kpis">${kpi.map(([n, l]) => `<div class="dm-kpi"><strong>${n}</strong><span>${l}</span></div>`).join("")}</div>

      <div class="dm-grid">
        ${card("Pengisian perjawatan", "Bilangan sedia ada berbanding keperluan",
          fillBar("Pegawai PPD", d.pegawai.ada, d.pegawai.jumlah) +
          fillBar("AKP PPD", d.akpPpd.ada, d.akpPpd.jumlah) +
          fillBar("Guru", d.guru.ada, d.guru.jumlah) +
          fillBar("AKP sekolah", d.akpSekolah.ada, d.akpSekolah.jumlah) +
          `<ul class="dm-notes"><li>SIPartners+ <b>${d.sipartners}</b></li><li>SISC+ <b>${d.sisc}</b></li><li>Talent Pool <b>${d.talentPool}</b></li></ul>`)}

        ${card("Murid dan guru mengikut peringkat", "Rendah berbanding menengah",
          `<h4>Murid (${fmt(d.murid.jumlah)})</h4>` +
          stacked([{ label: "Rendah", value: d.murid.rendah, tone: "t-blue" }, { label: "Menengah", value: d.murid.menengah, tone: "t-gold" }]) +
          `<h4>Guru (${fmt(d.guru.ada)})</h4>` +
          stacked([{ label: "Rendah", value: d.guru.rendah.ada, tone: "t-blue" }, { label: "Menengah", value: d.guru.menengah.ada, tone: "t-gold" }]) +
          fillBar("Pengisian guru rendah", d.guru.rendah.ada, d.guru.rendah.jumlah) +
          fillBar("Pengisian guru menengah", d.guru.menengah.ada, d.guru.menengah.jumlah))}

        ${card("Sekolah mengikut jenis", `${rendahJ} sekolah rendah, ${menengahJ} sekolah menengah`,
          `<h4>Rendah</h4>${hbars(d.sekolah.rendah, "t-blue", maxType)}<h4>Menengah</h4>${hbars(d.sekolah.menengah, "t-gold", maxType)}`)}

        ${card("Lokasi sekolah", "Bandar dan luar bandar",
          `<div class="dm-loc">${donut()}<ul class="dm-legend big">
            <li><i class="t-blue"></i>Bandar <b>${d.lokasi.bandar.peratus}%</b><small>${d.lokasi.bandar.sekolah} sekolah (${d.lokasi.bandar.sr} SR, ${d.lokasi.bandar.sm} SM)</small></li>
            <li><i class="t-teal"></i>Luar Bandar <b>${d.lokasi.luar.peratus}%</b><small>${d.lokasi.luar.sekolah} sekolah (${d.lokasi.luar.sr} SR, ${d.lokasi.luar.sm} SM)</small></li>
          </ul></div>` + range())}

        ${card("Ciri dan program sekolah", "Bilangan sekolah",
          `<ul class="dm-chips">${d.label.map(([n, c]) => `<li class="${c === 0 ? "zero" : ""}"><b>${c}</b><span>${n}</span></li>`).join("")}</ul>`, "dm-wide")}

        ${card("Institusi pendidikan swasta", `Data sehingga ${d.tarikhSwasta}`,
          `<div class="dm-trio">
            <div><strong>${d.swasta.sekolah}</strong><span>Sekolah</span></div>
            <div><strong>${d.swasta.tadika}</strong><span>Tadika</span></div>
            <div><strong>${d.swasta.pusat}</strong><span>Pusat Pendidikan</span></div>
          </div>`)}
      </div>
    </section>`;
  };
})();
