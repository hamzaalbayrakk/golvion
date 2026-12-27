// Tribün'ün beyni.
// Tarayıcı bu dosyayı okur, dış sitelerden maç verisini ister ve ekrana yazar.

const ESPN_LIGLER = {
  super: "tur.1",
  champions: "uefa.champions",
  europa: "uefa.europa",
  konferans: "uefa.europa.conf",
  premier: "eng.1",
  laliga: "esp.1",
  seriea: "ita.1",
  bundesliga: "ger.1",
  ligue1: "fra.1"
};
const SUPER_PUAN = "https://site.api.espn.com/apis/v2/sports/soccer/tur.1/standings";
const SUPER_MAC = "https://site.api.espn.com/apis/site/v2/sports/soccer/tur.1/scoreboard?dates=";
const BIRINCI_TUR = "https://www.thesportsdb.com/api/v1/json/123/eventsround.php?id=4676&s=2026-2027&r=";
const ONBELLEK_ANAHTARI = "tribun-1lig-2026";
const BITEN = new Set(["FT", "AET", "PEN"]);

const TURKCE_AD = {
  Fenerbahce: "Fenerbahçe",
  Besiktas: "Beşiktaş",
  "Istanbul Basaksehir": "Başakşehir",
  Kasimpasa: "Kasımpaşa",
  "Caykur Rizespor": "Çaykur Rizespor",
  Goztepe: "Göztepe",
  Genclerbirligi: "Gençlerbirliği",
  Eyupspor: "Eyüpspor",
  "Erzurum BB": "Erzurumspor",
  "Amed SFK": "Amedspor",
  "Çorum FK": "Çorum FK"
};

const durum = {
  lig: "super",
  filtre: "tumu",
  arama: "",
  favori: localStorage.getItem("tribun-favori") || "",
  kullanici: localStorage.getItem("tribun-kullanici") || "",
  oncekiSkorlar: {},
  puanlar: {},
  maclar: {},
  golKralligi: {},
  asistKralligi: {},
  kadrolar: {},
  pozisyonlar: {},
  birinciMaclar: [],
  birinciPuan: [],
  sezon: "2026-27",
  mesaj: "Veriler yükleniyor…",
  hata: ""
};

const $ = (secici) => document.querySelector(secici);

document.querySelectorAll(".lig").forEach((buton) => {
  buton.addEventListener("click", () => {
    durum.lig = buton.dataset.lig;
    document.querySelectorAll(".lig").forEach((diger) => {
      const secili = diger === buton;
      diger.classList.toggle("aktif", secili);
      diger.setAttribute("aria-selected", secili ? "true" : "false");
    });
    ciz();
    const bos = durum.lig === "birinci"
      ? durum.birinciPuan.length === 0
      : !(durum.puanlar[durum.lig] && durum.puanlar[durum.lig].length);
    if (bos) {
      yukle();
    }
  });
});

document.querySelectorAll(".filtre").forEach((buton) => {
  buton.addEventListener("click", () => {
    durum.filtre = buton.dataset.filtre;
    document.querySelectorAll(".filtre").forEach((diger) => {
      diger.classList.toggle("aktif", diger === buton);
    });
    cizMaclar();
  });
});

$("#yenile").addEventListener("click", () => yukle());

function adYaz(ad) {
  return TURKCE_AD[ad] || ad;
}

const MEVKI_TR = {
  Goalkeeper: "Kaleci",
  Defender: "Defans",
  Midfielder: "Orta Saha",
  Forward: "Forvet",
  "Centre-Back": "Stoper",
  "Center-Back": "Stoper",
  "Left-Back": "Sol Bek",
  "Right-Back": "Sağ Bek",
  LeftBack: "Sol Bek",
  RightBack: "Sağ Bek",
  Sweeper: "Libero",
  "Defensive Midfielder": "Ön Libero",
  "Central Midfielder": "Merkez Orta Saha",
  "Attacking Midfielder": "Ofansif Orta Saha",
  "Left Midfielder": "Sol Orta Saha",
  "Right Midfielder": "Sağ Orta Saha",
  "Left Winger": "Sol Kanat",
  "Right Winger": "Sağ Kanat",
  Striker: "Santrfor",
  "Second Striker": "İkinci Forvet"
};

function mevkiTr(p) {
  if (!p) return "";
  return MEVKI_TR[p] || p;
}

function sezonYili() {
  const m = (durum.sezon || "").match(/20\d\d/);
  if (m) return m[0];
  const simdi = new Date();
  const y = simdi.getUTCFullYear();
  return simdi.getUTCMonth() >= 6 ? String(y) : String(y - 1);
}

function aramaUygun(...metinler) {
  if (!durum.arama) return true;
  const aranan = durum.arama.toLocaleLowerCase("tr-TR");
  return metinler.some((m) => m && m.toLocaleLowerCase("tr-TR").includes(aranan));
}

function istanbulGun(kaydir) {
  const parca = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
  const [yil, ay, gun] = parca.split("-").map(Number);
  const tarih = new Date(Date.UTC(yil, ay - 1, gun + kaydir));
  return tarih.toISOString().slice(0, 10).replaceAll("-", "");
}

function saatYaz(iso) {
  const tarih = new Date(iso);
  if (Number.isNaN(tarih.getTime())) return "";
  return tarih.toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function gunAnahtari(iso) {
  return new Date(iso).toLocaleDateString("tr-TR", {
    timeZone: "Europe/Istanbul",
    weekday: "long",
    day: "numeric",
    month: "long"
  });
}

async function jsonGetir(adres) {
  // 1) Doğrudan dene (ESPN ve TheSportsDB CORS izni veriyor)
  try {
    const cevap = await fetch(adres, { referrerPolicy: "no-referrer" });
    if (cevap.ok) return await cevap.json();
  } catch {}
  // 2) Yerel proxy dene (localhost:8080 sunucusu)
  try {
    const cevap = await fetch("/api?url=" + encodeURIComponent(adres));
    if (cevap.ok) return await cevap.json();
  } catch {}
  // 3) Son çare: herkese açık proxy
  const yedek = await fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent(adres));
  if (!yedek.ok) throw new Error("Veri alınamadı (" + yedek.status + ")");
  return await yedek.json();
}

function bantSinifi(aciklama, sira, takimSayisi) {
  const yazi = (aciklama || "").toLowerCase();
  if (yazi.includes("relegat") || yazi.includes("küme")) return "bant-dusus";
  if (yazi.includes("conference")) return "bant-konferans";
  if (yazi.includes("europa")) return "bant-avrupa";
  if (yazi.includes("champion")) return "bant-sl";
  if (durum.lig === "birinci") {
    if (sira <= 2) return "bant-sl";
    if (sira <= 6) return "bant-avrupa";
    if (sira > takimSayisi - 3) return "bant-dusus";
  }
  return "";
}

function istatistik(satir, ad) {
  const bulunan = (satir.stats || []).find((oge) => oge.name === ad);
  return bulunan ? bulunan.value : 0;
}

async function superLigYukle(lig = "super") {
  const kod = ESPN_LIGLER[lig] || "tur.1";
  const gunler = [-2, -1, 0, 1, 2, 3].map(istanbulGun);
  let puanCevabi = null;
  let macCevaplari = [];

  // 1) Canlı veriyi doğrudan ESPN'den çek (tarayıcıdan CORS izni var)
  try {
    puanCevabi = await jsonGetir(`https://site.api.espn.com/apis/v2/sports/soccer/${kod}/standings`);
    const sonuclar = await Promise.allSettled(
      gunler.map((gun) => jsonGetir(`https://site.api.espn.com/apis/site/v2/sports/soccer/${kod}/scoreboard?dates=${gun}`))
    );
    macCevaplari = sonuclar.filter((s) => s.status === "fulfilled").map((s) => s.value);
  } catch (e) {
    console.warn("Canlı veri alınamadı, depodaki dosyaya geçiliyor:", e);
  }

  // 2) Canlı gelmediyse depodaki güncel dosyaları kullan
  if (!puanCevabi || !macCevaplari.length) {
    try {
      const [puanYedek, macYedek] = await Promise.all([
        fetch(`veri/${lig}_puan.json`).then((r) => r.json()),
        fetch(`veri/${lig}_mac.json`).then((r) => r.json())
      ]);
      if (!puanCevabi) puanCevabi = puanYedek;
      macCevaplari.push(macYedek);
    } catch (e) {
      console.warn("Yedek veri dosyaları da okunamadı:", e);
    }
  }

  if (!puanCevabi) throw new Error("Puan durumu alınamadı");

  const gorulen = new Set();
  const maclar = [];
  macCevaplari.forEach((paket) => {
    (paket.events || []).forEach((mac) => {
      if (gorulen.has(mac.id)) return;
      gorulen.add(mac.id);
      maclar.push(superMacaCevir(mac));
    });
  });

  const tablo = puanCevabi.children?.[0]?.standings?.entries || [];
  durum.puanlar[lig] = tablo.map((satir, index) => ({
    id: satir.team.id,
    sira: istatistik(satir, "rank") || index + 1,
    ad: adYaz(satir.team.displayName),
    logo: satir.team.logos?.[0]?.href || (satir.team.id ? `https://a.espncdn.com/i/teamlogos/soccer/500/${satir.team.id}.png` : ""),
    oynanan: istatistik(satir, "gamesPlayed"),
    galibiyet: istatistik(satir, "wins"),
    beraberlik: istatistik(satir, "ties"),
    maglubiyet: istatistik(satir, "losses"),
    atilan: istatistik(satir, "pointsFor"),
    yenilen: istatistik(satir, "pointsAgainst"),
    averaj: istatistik(satir, "pointDifferential"),
    puan: istatistik(satir, "points"),
    aciklama: satir.note?.description || ""
  }));

  const sezon = puanCevabi.season?.displayName || "";
  const eslesen = sezon.match(/20\d\d-\d\d/);
  if (eslesen) durum.sezon = eslesen[0];
  durum.maclar[lig] = maclar.sort((a, b) => a.zaman - b.zaman);
  canliGolKontrol(durum.maclar[lig]);
}

function superMacaCevir(mac) {
  const mucadele = mac.competitions?.[0] || {};
  const takimlar = mucadele.competitors || [];
  const ev = takimlar.find((t) => t.homeAway === "home") || takimlar[0];
  const deplasman = takimlar.find((t) => t.homeAway === "away") || takimlar[1];
  const tip = mac.status?.type || {};
  const canli = tip.state === "in";
  const bitti = tip.state === "post";
  let etiket = "vs";
  if (canli) etiket = tip.shortDetail === "HT" ? "İY" : (mac.status.displayClock || tip.shortDetail || "Canlı");
  if (bitti) etiket = "MS";

  const goller = (mucadele.details || [])
    .filter((olay) => olay.scoringPlay)
    .map((olay) => {
      const isim = olay.athletesInvolved?.[0]?.shortName || "Gol";
      const ek = olay.ownGoal ? " KK" : "";
      return isim + " " + (olay.clock?.displayValue || "") + ek;
    });

  return {
    id: mac.id,
    zaman: new Date(mac.date).getTime(),
    iso: mac.date,
    ev: adYaz(ev?.team?.displayName || ""),
    dep: adYaz(deplasman?.team?.displayName || ""),
    evLogo: ev?.team?.logo || "",
    depLogo: deplasman?.team?.logo || "",
    evSkor: bitti || canli ? ev?.score : null,
    depSkor: bitti || canli ? deplasman?.score : null,
    etiket,
    canli,
    bitti,
    saha: mac.venue?.displayName || mucadele.venue?.fullName || "",
    goller
  };
}

function onbellekOku() {
  try {
    return JSON.parse(localStorage.getItem(ONBELLEK_ANAHTARI) || "{}");
  } catch {
    return {};
  }
}

function onbellekYaz(turlar) {
  const paket = {};
  Object.entries(turlar).forEach(([no, maclar]) => {
    if (maclar.length && maclar.every((mac) => mac.bitti)) paket[no] = maclar;
  });
  localStorage.setItem(ONBELLEK_ANAHTARI, JSON.stringify(paket));
}

function birinciMacaCevir(mac) {
  const damga = mac.strTimestamp
    ? (mac.strTimestamp.endsWith("Z") ? mac.strTimestamp : mac.strTimestamp + "Z")
    : mac.dateEvent + "T" + (mac.strTime || "00:00:00") + "Z";
  const kod = mac.strStatus || "NS";
  const bitti = BITEN.has(kod);
  const canli = !bitti && kod !== "NS" && kod !== "PST" && kod !== "CANC" && mac.strPostponed !== "yes";
  const etiketHaritasi = { FT: "MS", AET: "UZ", PEN: "PEN", HT: "İY", NS: "vs", PST: "Ert.", CANC: "İpt." };
  return {
    id: mac.idEvent,
    zaman: new Date(damga).getTime(),
    iso: damga,
    ev: mac.strHomeTeam,
    dep: mac.strAwayTeam,
    evLogo: mac.strHomeTeamBadge || "",
    depLogo: mac.strAwayTeamBadge || "",
    evSkor: bitti || canli ? mac.intHomeScore : null,
    depSkor: bitti || canli ? mac.intAwayScore : null,
    etiket: etiketHaritasi[kod] || kod,
    canli,
    bitti,
    saha: mac.strVenue || "",
    goller: [],
    tur: Number(mac.intRound)
  };
}

async function turGetir(no) {
  const paket = await jsonGetir(BIRINCI_TUR + no);
  return (paket.events || []).map(birinciMacaCevir);
}

async function birinciLigYukle() {
  try {
    const proxyVar = !location.hostname.endsWith("github.io");
    const tffUrl = "https://www.tff.org/default.aspx?pageID=142";
    const hedef = proxyVar
      ? "/api?url=" + encodeURIComponent(tffUrl)
      : "https://api.allorigins.win/raw?url=" + encodeURIComponent(tffUrl);
    const html = await fetch(hedef).then((r) => {
      if (!r.ok) throw new Error("TFF " + r.status);
      return r.text();
    });
    const doc = new DOMParser().parseFromString(html, "text/html");
    const satirlar = Array.from(doc.querySelectorAll("table.s-table tr, #ctl00_MPane_m_142_11243_ctnr_m_142_11243_grvPuanCetveli tr"));
    const puan = [];
    satirlar.forEach((tr) => {
      const td = Array.from(tr.querySelectorAll("td"));
      if (td.length < 9) return;
      const ad = td[0].textContent.replace(/^\d+\.\s*/, "").trim();
      const oynanan = Number(td[1].textContent.trim()) || 0;
      const galibiyet = Number(td[2].textContent.trim()) || 0;
      const beraberlik = Number(td[3].textContent.trim()) || 0;
      const maglubiyet = Number(td[4].textContent.trim()) || 0;
      const atilan = Number(td[5].textContent.trim()) || 0;
      const yenilen = Number(td[6].textContent.trim()) || 0;
      const averaj = Number(td[7].textContent.trim()) || 0;
      const puanDeger = Number(td[8].textContent.trim()) || 0;
      if (!ad) return;
      puan.push({
        sira: puan.length + 1,
        ad,
        logo: "",
        oynanan,
        galibiyet,
        beraberlik,
        maglubiyet,
        atilan,
        yenilen,
        averaj,
        puan: puanDeger,
        aciklama: ""
      });
    });
    if (puan.length > 0) {
      durum.birinciPuan = puan;
      durum.birinciMaclar = [];
      return;
    }
  } catch (e) {
    console.warn("TFF resmi sayfa okunamadı, yedek API deneniyor:", e);
  }
  const kayit = onbellekOku();
  const turlar = {};

  let sol = 1;
  let sag = 38;
  let sonBiten = 0;
  while (sol <= sag) {
    const orta = Math.floor((sol + sag) / 2);
    const maclar = kayit[orta] || await turGetir(orta);
    turlar[orta] = maclar;
    const hepsiBitti = maclar.length > 0 && maclar.every((mac) => mac.bitti);
    if (hepsiBitti) {
      sonBiten = orta;
      sol = orta + 1;
    } else {
      sag = orta - 1;
    }
  }

  const istenen = [];
  for (let no = 1; no <= sonBiten + 1 && no <= 38; no += 1) {
    if (!turlar[no]) istenen.push(no);
  }

  for (let i = 0; i < istenen.length; i += 2) {
    const dilim = istenen.slice(i, i + 2);
    const cevaplar = await Promise.all(dilim.map(async (no) => {
      if (kayit[no]) return [no, kayit[no]];
      return [no, await turGetir(no)];
    }));
    cevaplar.forEach(([no, maclar]) => {
      turlar[no] = maclar;
    });
    if (i + 2 < istenen.length) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  onbellekYaz(turlar);

  const bugun = Date.now();
  const ucGun = 3 * 24 * 60 * 60 * 1000;
  const maclar = Object.values(turlar).flat();
  const acikTur = sonBiten + 1;
  durum.birinciMaclar = maclar
    .filter((mac) => mac.tur === acikTur || (mac.zaman >= bugun - ucGun && mac.zaman <= bugun + ucGun))
    .sort((a, b) => a.zaman - b.zaman);

  const tablo = {};
  maclar.filter((mac) => mac.bitti).forEach((mac) => {
    [mac.ev, mac.dep].forEach((ad) => {
      if (!tablo[ad]) {
        tablo[ad] = {
          ad, logo: "", oynanan: 0, galibiyet: 0, beraberlik: 0, maglubiyet: 0,
          atilan: 0, yenilen: 0, averaj: 0, puan: 0, aciklama: ""
        };
      }
    });
    const evSkor = Number(mac.evSkor);
    const depSkor = Number(mac.depSkor);
    const ev = tablo[mac.ev];
    const dep = tablo[mac.dep];
    ev.logo = ev.logo || mac.evLogo;
    dep.logo = dep.logo || mac.depLogo;
    ev.oynanan += 1;
    dep.oynanan += 1;
    ev.atilan += evSkor;
    ev.yenilen += depSkor;
    dep.atilan += depSkor;
    dep.yenilen += evSkor;
    if (evSkor > depSkor) {
      ev.galibiyet += 1;
      ev.puan += 3;
      dep.maglubiyet += 1;
    } else if (evSkor < depSkor) {
      dep.galibiyet += 1;
      dep.puan += 3;
      ev.maglubiyet += 1;
    } else {
      ev.beraberlik += 1;
      dep.beraberlik += 1;
      ev.puan += 1;
      dep.puan += 1;
    }
  });

  durum.birinciPuan = Object.values(tablo)
    .map((takim) => {
      takim.averaj = takim.atilan - takim.yenilen;
      return takim;
    })
    .sort((a, b) => b.puan - a.puan || b.averaj - a.averaj || b.atilan - a.atilan)
    .map((takim, index) => ({ ...takim, sira: index + 1 }));
}

async function yukle() {
  durum.hata = "";
  durum.mesaj = durum.lig === "super"
    ? "Süper Lig verisi alınıyor…"
    : "1. Lig fikstürü taranıyor, ilk sefer biraz sürebilir…";
  cizDurum();
  try {
    if (durum.lig === "birinci") {
      await birinciLigYukle();
    } else {
      await superLigYukle(durum.lig);
      krallikYukle(durum.lig);
    }
    const simdi = new Date().toLocaleTimeString("tr-TR", {
      timeZone: "Europe/Istanbul",
      hour: "2-digit",
      minute: "2-digit"
    });
    durum.mesaj = "Son güncelleme " + simdi + " · İstanbul saati";
  } catch (hata) {
    durum.hata = "Veri şu an gelmedi (" + (hata && hata.message ? hata.message : "Bilinmeyen hata") + "). İnternetini kontrol edip Yenile'ye bas.";
    durum.mesaj = "Bağlantı kurulamadı";
    console.error(hata);
  }
  ciz();
}

function aktifPuan() {
  return durum.lig === "birinci" ? durum.birinciPuan : (durum.puanlar[durum.lig] || []);
}

function aktifMaclar() {
  return durum.lig === "birinci" ? durum.birinciMaclar : (durum.maclar[durum.lig] || []);
}

function cizDurum() {
  const canliVar = aktifMaclar().some((mac) => mac.canli);
  const nabiz = canliVar ? " · canlı maç var" : "";
  $("#durumYazi").textContent = durum.mesaj + nabiz;
  $("#sezonYazi").textContent = durum.sezon + " sezonu";
}

function cizOzet() {
  const puan = aktifPuan();
  const kutu = $("#ozet");
  if (!puan.length) {
    kutu.innerHTML = "";
    return;
  }
  const lider = puan[0];
  const enCokAtan = [...puan].sort((a, b) => b.atilan - a.atilan)[0];
  const enAzYiyen = [...puan].sort((a, b) => a.yenilen - b.yenilen || b.puan - a.puan)[0];
  kutu.innerHTML = `
    <article><span>Lider</span><strong>${lider.ad}</strong><em>${lider.puan} puan</em></article>
    <article><span>En çok gol atan</span><strong>${enCokAtan.ad}</strong><em>${enCokAtan.atilan} gol</em></article>
    <article><span>En az gol yiyen</span><strong>${enAzYiyen.ad}</strong><em>${enAzYiyen.yenilen} gol</em></article>
  `;
}

function macKarti(mac) {
  const skor = mac.evSkor === null ? "–" : mac.evSkor + " - " + mac.depSkor;
  const goller = mac.goller.length ? `<p class="goller">${mac.goller.join(" · ")}</p>` : "";
  const canli = mac.canli ? `<span class="rozet-canli">CANLI</span>` : "<span></span>";
  return `
    <article class="mac${mac.canli ? " canli" : ""}" data-mac="${mac.id}">
      <div class="mac-ust">${canli}<span>${saatYaz(mac.iso)}</span></div>
      <div class="karsilasma">
        <div class="takim"><img alt="" src="${mac.evLogo}"><span>${mac.ev}</span></div>
        <div class="skor"><strong>${skor}</strong><em>${mac.etiket}</em></div>
        <div class="takim"><img alt="" src="${mac.depLogo}"><span>${mac.dep}</span></div>
      </div>
      ${mac.saha ? `<p class="saha">${mac.saha}</p>` : ""}
      ${goller}
    </article>
  `;
}

function gorunenMaclar() {
  return aktifMaclar().filter((mac) => {
    if (durum.filtre === "canli") return mac.canli;
    if (durum.filtre === "biten") return mac.bitti;
    if (durum.filtre === "bekleyen") return !mac.bitti && !mac.canli;
    return true;
  }).filter((mac) => aramaUygun(mac.ev, mac.dep));
}

function cizMaclar() {
  const kutu = $("#maclar");
  if (durum.hata && aktifMaclar().length === 0) {
    kutu.innerHTML = `<p class="hata">${durum.hata}</p>`;
    return;
  }
  const filtreli = gorunenMaclar();
  if (!filtreli.length) {
    kutu.innerHTML = durum.arama
      ? `<p class="bos">"${durum.arama}" ile eşleşen maç yok. Aramayı temizleyip dene.</p>`
      : `<p class="bos">Bu filtrede maç yok. Başka bir filtreyi ya da diğer ligi dene.</p>`;
    return;
  }
  const gruplar = new Map();
  filtreli.forEach((mac) => {
    const gun = gunAnahtari(mac.iso);
    if (!gruplar.has(gun)) gruplar.set(gun, []);
    gruplar.get(gun).push(mac);
  });
  kutu.innerHTML = [...gruplar.entries()].map(([gun, maclar]) => `
    <h3 class="gun-baslik">${gun}</h3>
    <div class="mac-grid">${maclar.map(macKarti).join("")}</div>
  `).join("");
}

function cizPuan() {
  const tumPuan = aktifPuan();
  const puan = tumPuan.filter((t) => aramaUygun(t.ad));
  const kutu = $("#puan");
  if (!puan.length) {
    if (!tumPuan.length) {
      kutu.innerHTML = durum.hata ? `<p class="bos">${durum.hata}</p>` : `<p class="bos">Puan durumu hazırlanıyor…</p>`;
    } else {
      kutu.innerHTML = `<p class="bos">Aramayla eşleşen takım yok. Aramayı temizleyip dene.</p>`;
    }
    return;
  }
  const tavan = Math.max(...puan.map((t) => Math.max(t.atilan, t.yenilen)), 1);
  const satirlar = puan.map((takim) => {
    const sinif = bantSinifi(takim.aciklama, takim.sira, tumPuan.length);
    const averaj = (takim.averaj > 0 ? "+" : "") + takim.averaj;
    const att = Math.round((takim.atilan / tavan) * 100);
    const yedi = Math.round((takim.yenilen / tavan) * 100);
    return `
      <tr class="${sinif}" data-sira="${takim.sira}">
        <td class="sira">${takim.sira}</td>
        <td class="takim-hucre">${takim.logo ? `<img alt="" src="${takim.logo}" onerror="this.style.display='none'">` : `<span class="takim-rozet">${takim.ad.slice(0, 2).toUpperCase()}</span>`}<span>${takim.ad}</span></td>
        <td>${takim.oynanan}</td>
        <td>${takim.galibiyet}</td>
        <td>${takim.beraberlik}</td>
        <td>${takim.maglubiyet}</td>
        <td>${takim.atilan}</td>
        <td>${takim.yenilen}</td>
        <td>${averaj}</td>
        <td class="puan-hucre">${takim.puan}</td>
        <td>
          <div class="barlar" title="Attığı ${takim.atilan}, yediği ${takim.yenilen}">
            <i class="att" style="--dolu:${att}%"></i>
            <i class="yedi" style="--dolu:${yedi}%"></i>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  kutu.innerHTML = `
    <table>
      <thead>
        <tr>
          <th class="sol">#</th>
          <th class="sol">Takım</th>
          <th title="Oynadığı maç">O</th>
          <th title="Galibiyet">G</th>
          <th title="Beraberlik">B</th>
          <th title="Mağlubiyet">M</th>
          <th title="Attığı gol">A</th>
          <th title="Yediği gol">Y</th>
          <th title="Averaj">AV</th>
          <th>P</th>
          <th>Gol</th>
        </tr>
      </thead>
      <tbody>${satirlar}</tbody>
    </table>
  `;

  $("#lejant").innerHTML = durum.lig === "super"
    ? `<li class="sl">Şampiyonlar Ligi</li><li class="av">Avrupa Ligi</li><li class="ko">Konferans Ligi</li><li class="du">Küme düşme hattı</li>`
    : `<li class="sl">Doğrudan Süper Lig</li><li class="av">Play-off</li><li class="du">Küme düşme hattı</li>`;
}

function ciz() {
  cizDurum();
  if (typeof cizDerbiVitrin === "function") cizDerbiVitrin();
  cizOzet();
  cizMaclar();
  cizPuan();
}

const modal = $("#detayModal");
const modalIcerik = $("#detayIcerik");

function modalKapat() {
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = "";
}

if ($("#modalKapat")) {
  $("#modalKapat").addEventListener("click", modalKapat);
}
if (modal) {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modalKapat();
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modal && !modal.hidden) modalKapat();
});

function modalAc(html) {
  if (!modal || !modalIcerik) return;
  modalIcerik.innerHTML = html;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}

async function macDetayAc(mac) {
  const evSkor = Number(mac.evSkor);
  const depSkor = Number(mac.depSkor);
  const evKazandi = mac.bitti && evSkor > depSkor;
  const depKazandi = mac.bitti && depSkor > evSkor;
  const skorYazi = mac.bitti || mac.canli ? `${mac.evSkor} - ${mac.depSkor}` : "vs";

  modalAc(`
    <div class="detay-mac-baslik">
      <div class="detay-takim ${evKazandi ? "kazanan-kutlama" : ""}">
        ${evKazandi ? '<span class="kutlama-rozet" aria-hidden="true">🏆</span>' : ""}
        ${mac.evLogo ? `<img src="${mac.evLogo}" alt="">` : ""}
        <strong>${mac.ev}</strong>
      </div>
      <div class="detay-skor">
        <span class="skor-buyuk">${skorYazi}</span>
        <span class="detay-durum">${mac.durum || saatYaz(mac.zaman)}</span>
      </div>
      <div class="detay-takim ${depKazandi ? "kazanan-kutlama" : ""}">
        ${depKazandi ? '<span class="kutlama-rozet" aria-hidden="true">🏆</span>' : ""}
        ${mac.depLogo ? `<img src="${mac.depLogo}" alt="">` : ""}
        <strong>${mac.dep}</strong>
      </div>
    </div>
    <div class="detay-bolum">
      <h3>Goller</h3>
      <div id="detayGoller" class="detay-yukleniyor">Gol bilgileri yükleniyor…</div>
    </div>
    <div class="detay-bolum" id="detayIstatistikBolum" hidden>
      <h3>Maç İstatistikleri</h3>
      <div id="detayMacIstatistik"></div>
    </div>
    ${!mac.bitti ? `
    <div class="detay-bolum">
      <h3>Skor Tahminin</h3>
      <div class="tahmin-form">
        <input type="number" id="tahminEv" min="0" max="20" placeholder="Ev">
        <span>-</span>
        <input type="number" id="tahminDep" min="0" max="20" placeholder="Dep">
        <button type="button" id="btnTahminKaydet" class="arac-btn">Tahmini Kaydet</button>
        ${!mac.canli ? `<button type="button" id="btnHatirlat" class="arac-btn">🔔 Hatırlat</button>` : ""}
      </div>
      <p id="tahminDurum" class="detay-alt"></p>
    </div>` : ""}
    <div class="detay-bolum">
      <h3>Maç Yorumları</h3>
      <div class="yorum-form" style="margin-bottom:10px;">
        <input type="text" id="macYorumInput" placeholder="Maç hakkında yorumunu yaz...">
        <button type="button" id="btnMacYorumGonder" class="arac-btn">Gönder</button>
      </div>
      <ul class="yorum-listesi" id="macYorumListesi"></ul>
    </div>
  `);

  const macYorumAnahtar = `${durum.lig}-${mac.id}`;
  const macYorumCiz = () => {
    const tum = JSON.parse(localStorage.getItem("tribun-mac-yorumlar") || "{}");
    const liste = tum[macYorumAnahtar] || [];
    $("#macYorumListesi").innerHTML = liste.length
      ? liste.map((y) => `<li><strong>${y.yazar}</strong> <small>${y.tarih}</small><p>${y.metin}</p></li>`).join("")
      : `<li class="detay-bos">Henüz yorum yok. İlk yorumu sen yaz!</li>`;
  };
  macYorumCiz();
  $("#btnMacYorumGonder").addEventListener("click", () => {
    const metin = $("#macYorumInput").value.trim();
    if (!metin) return;
    const tum = JSON.parse(localStorage.getItem("tribun-mac-yorumlar") || "{}");
    tum[macYorumAnahtar] = tum[macYorumAnahtar] || [];
    tum[macYorumAnahtar].unshift({
      yazar: durum.kullanici || "Misafir",
      metin,
      tarih: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })
    });
    localStorage.setItem("tribun-mac-yorumlar", JSON.stringify(tum));
    $("#macYorumInput").value = "";
    macYorumCiz();
  });

  if (!mac.bitti && $("#btnTahminKaydet")) {
    const kayitlar = JSON.parse(localStorage.getItem("tribun-tahminler") || "{}");
    const anahtar = `${durum.lig}-${mac.id}`;
    if (kayitlar[anahtar]) {
      $("#tahminEv").value = kayitlar[anahtar].ev;
      $("#tahminDep").value = kayitlar[anahtar].dep;
      $("#tahminDurum").textContent = `Kayıtlı tahminin: ${kayitlar[anahtar].ev} - ${kayitlar[anahtar].dep}`;
    }
    $("#btnTahminKaydet").addEventListener("click", () => {
      const ev = Number($("#tahminEv").value || 0);
      const dep = Number($("#tahminDep").value || 0);
      kayitlar[anahtar] = { ev, dep };
      localStorage.setItem("tribun-tahminler", JSON.stringify(kayitlar));
      $("#tahminDurum").textContent = `Tahmin kaydedildi: ${mac.ev} ${ev} - ${dep} ${mac.dep}`;
    });
    if ($("#btnHatirlat")) {
      $("#btnHatirlat").addEventListener("click", async () => {
        if ("Notification" in window && Notification.permission !== "granted") {
          await Notification.requestPermission();
        }
        const kalan = Math.max(1000, mac.zaman - Date.now() - 5 * 60 * 1000);
        setTimeout(() => {
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("Golvion Maç Hatırlatıcı", { body: `${mac.ev} - ${mac.dep} maçı 5 dakika içinde başlıyor!` });
          }
        }, Math.min(kalan, 2147483647));
        $("#tahminDurum").textContent = "🔔 Maç başlamadan 5 dk önce bildirim ayarlandı!";
      });
    }
  }

  const golKutu = $("#detayGoller");
  try {
    const goller = [];
    if (durum.lig !== "birinci" && mac.id) {
      const kod = ESPN_LIGLER[durum.lig] || "tur.1";
      const veri = await jsonGetir(`https://site.api.espn.com/apis/site/v2/sports/soccer/${kod}/summary?event=${mac.id}`);
      const olaylar = veri.keyEvents || [];
      olaylar.forEach((olay) => {
        const tip = (olay.type?.text || "").toLowerCase();
        const dakika = olay.clock?.displayValue || "";
        const oyuncu = olay.participants?.[0]?.athlete?.displayName || olay.text || "";
        const takim = olay.team?.displayName ? adYaz(olay.team.displayName) : "";
        if (olay.scoringPlay || tip.includes("goal")) {
          goller.push(`<li><span class="gol-dk">${dakika}</span> ⚽ <strong>${oyuncu || "Gol"}</strong> ${takim ? `<span class="gol-takim">(${takim})</span>` : ""}</li>`);
        } else if (tip.includes("yellow")) {
          goller.push(`<li><span class="gol-dk">${dakika}</span> 🟨 <strong>${oyuncu}</strong> ${takim ? `<span class="gol-takim">(${takim})</span>` : ""}</li>`);
        } else if (tip.includes("red")) {
          goller.push(`<li><span class="gol-dk">${dakika}</span> 🟥 <strong>${oyuncu}</strong> ${takim ? `<span class="gol-takim">(${takim})</span>` : ""}</li>`);
        } else if (tip.includes("substitut")) {
          goller.push(`<li><span class="gol-dk">${dakika}</span> 🔄 <span>${oyuncu}</span> ${takim ? `<span class="gol-takim">(${takim})</span>` : ""}</li>`);
        }
      });
      const istTakimlar = veri.boxscore?.teams || [];
      if (istTakimlar.length === 2 && $("#detayIstatistikBolum")) {
        const evIst = istTakimlar[0].statistics || [];
        const depIst = istTakimlar[1].statistics || [];
        const bul = (liste, ad) => Number(liste.find((s) => s.name === ad)?.displayValue?.replace("%", "") || 0);
        const kalemler = [
          { ad: "Topla Oynama (%)", ev: bul(evIst, "possessionPct"), dep: bul(depIst, "possessionPct") },
          { ad: "Toplam Şut", ev: bul(evIst, "totalShots"), dep: bul(depIst, "totalShots") },
          { ad: "İsabetli Şut", ev: bul(evIst, "shotsOnTarget"), dep: bul(depIst, "shotsOnTarget") },
          { ad: "Korner", ev: bul(evIst, "wonCorners"), dep: bul(depIst, "wonCorners") }
        ].filter((k) => k.ev > 0 || k.dep > 0);
        if (kalemler.length) {
          $("#detayIstatistikBolum").hidden = false;
          $("#detayMacIstatistik").innerHTML = kalemler.map((k) => {
            const top = k.ev + k.dep || 1;
            const yuzde = Math.round((k.ev / top) * 100);
            return `
              <div class="ist-cubuk-satir">
                <div class="ist-sayilar"><span>${k.ev}</span><small>${k.ad}</small><span>${k.dep}</span></div>
                <div class="ist-bar"><i style="width:${yuzde}%"></i></div>
              </div>
            `;
          }).join("");
        }
      }
    } else if (durum.lig === "birinci" && mac.id) {
      const veri = await jsonGetir(`https://www.thesportsdb.com/api/v1/json/123/lookupevent.php?id=${mac.id}`);
      const ev = veri.events?.[0];
      if (ev?.strHomeGoalDetails) {
        ev.strHomeGoalDetails.split(";").filter(Boolean).forEach((g) => {
          goller.push(`<li><strong>${g.trim()}</strong> <span class="gol-takim">(${mac.ev})</span></li>`);
        });
      }
      if (ev?.strAwayGoalDetails) {
        ev.strAwayGoalDetails.split(";").filter(Boolean).forEach((g) => {
          goller.push(`<li><strong>${g.trim()}</strong> <span class="gol-takim">(${mac.dep})</span></li>`);
        });
      }
    }
    golKutu.className = "";
    golKutu.innerHTML = goller.length
      ? `<ul class="gol-listesi">${goller.join("")}</ul>`
      : `<p class="detay-bos">${mac.bitti ? "Bu maçta gol kaydı bulunamadı." : "Maç henüz tamamlanmadı."}</p>`;
  } catch {
    golKutu.className = "";
    golKutu.innerHTML = `<p class="detay-bos">Gol detayları şu an alınamadı.</p>`;
  }
}

async function espnKadroCeh(kod, takimId) {
  const yil = sezonYili();
  const anahtar = `${kod}-${takimId}`;
  if (durum.kadrolar[anahtar]) return durum.kadrolar[anahtar];
  const listeUrl = `https://sports.core.api.espn.com/v2/sports/soccer/leagues/${kod}/seasons/${yil}/teams/${takimId}/athletes`;
  const liste = await jsonGetir(listeUrl);
  const referanslar = (liste.items || [])
    .map((o) => (o.$ref || "").replace("http://", "https://"))
    .filter(Boolean)
    .slice(0, 40);
  const cevaplar = await Promise.allSettled(referanslar.map((ref) => jsonGetir(ref)));
  const oyuncular = cevaplar
    .filter((c) => c.status === "fulfilled" && c.value && c.value.id)
    .map((c) => ({
      id: c.value.id,
      no: c.value.jersey || "-",
      ad: c.value.displayName || c.value.fullName || "",
      mevki: mevkiTr(c.value.position?.displayName),
      mevkiHam: c.value.position?.displayName || ""
    }))
    .filter((o) => o.ad);
  durum.kadrolar[anahtar] = oyuncular;
  return oyuncular;
}

async function oyuncuPozisyonGetir(id) {
  if (!id) return "";
  const anahtar = String(id);
  if (durum.pozisyonlar[anahtar] !== undefined) return durum.pozisyonlar[anahtar];
  try {
    const a = await jsonGetir(`https://sports.core.api.espn.com/v2/sports/soccer/athletes/${anahtar}`);
    durum.pozisyonlar[anahtar] = a?.position?.displayName || "";
  } catch {
    durum.pozisyonlar[anahtar] = "";
  }
  return durum.pozisyonlar[anahtar];
}

function takimReytingi(t) {
  if (!t || !t.oynanan) return 70.0;
  const macBasiPuan = t.puan / t.oynanan;
  const macBasiAv = t.averaj / t.oynanan;
  const ham = 65 + macBasiPuan * 7.5 + macBasiAv * 2.2;
  return Number(Math.max(58, Math.min(96, ham)).toFixed(1));
}

function oyuncuReytingi(o, takimReyt, idx) {
  const taban = 6.2 + ((takimReyt - 65) / 30) * 1.6;
  const fark = ((idx % 5) - 2) * 0.18;
  return Number(Math.max(5.8, Math.min(9.4, taban + fark)).toFixed(1));
}

async function takimDetayAc(takim) {
  const averaj = takim.averaj > 0 ? `+${takim.averaj}` : takim.averaj;
  const reyt = takimReytingi(takim);
  const favoriMi = durum.favori === takim.ad;
  modalAc(`
    <div class="detay-takim-ust">
      ${takim.logo ? `<img src="${takim.logo}" alt="">` : ""}
      <div>
        <h2>${takim.ad}</h2>
        <p class="detay-alt">${takim.sira}. sıra · ${takim.puan} puan · Reyting: <strong>${reyt}</strong></p>
      </div>
      <button type="button" id="btnFavori" class="favori-btn ${favoriMi ? "aktif" : ""}">${favoriMi ? "★ Favori" : "☆ Favori Yap"}</button>
    </div>
    <div class="detay-istatistikler">
      <div><span>Oynanan</span><strong>${takim.oynanan}</strong></div>
      <div><span>Galibiyet</span><strong>${takim.galibiyet}</strong></div>
      <div><span>Beraberlik</span><strong>${takim.beraberlik}</strong></div>
      <div><span>Mağlubiyet</span><strong>${takim.maglubiyet}</strong></div>
      <div class="yesil"><span>Attığı Gol</span><strong>${takim.atilan}</strong></div>
      <div class="kirmizi"><span>Yediği Gol</span><strong>${takim.yenilen}</strong></div>
      <div><span>Averaj</span><strong>${averaj}</strong></div>
    </div>
    <div class="detay-bolum">
      <h3>Takım Kadrosu</h3>
      <div id="detayKadro" class="detay-yukleniyor">Kadro yükleniyor…</div>
    </div>
  `);

  const kadroKutu = $("#detayKadro");
  if ($("#btnFavori")) {
    $("#btnFavori").addEventListener("click", () => {
      durum.favori = durum.favori === takim.ad ? "" : takim.ad;
      localStorage.setItem("tribun-favori", durum.favori);
      const aktif = durum.favori === takim.ad;
      $("#btnFavori").classList.toggle("aktif", aktif);
      $("#btnFavori").textContent = aktif ? "★ Favori" : "☆ Favori Yap";
      ciz();
    });
  }
  try {
    let oyuncular = [];
    const kod = ESPN_LIGLER[durum.lig] || "tur.1";
    if (durum.lig !== "birinci" && takim.id) {
      oyuncular = await espnKadroCek(kod, takim.id);
    }
    if (!oyuncular.length) {
      const aramaAdi = durum.lig === "birinci" ? takim.ad : (takim.ad || "");
      const arama = await jsonGetir(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(aramaAdi)}`);
      const idTeam = arama.teams?.[0]?.idTeam;
      if (idTeam) {
        const veri = await jsonGetir(`https://www.thesportsdb.com/api/v1/json/123/lookup_all_players.php?id=${idTeam}`);
        oyuncular = (veri.player || []).map((o) => ({
          no: o.strNumber || "-",
          ad: o.strPlayer || "",
          mevki: mevkiTr(o.strPosition)
        })).filter((o) => o.ad);
      }
    }
    kadroKutu.className = "";
    if (oyuncular.length) {
      const mevkiSira = { "Kaleci": 0, "Defans": 1, "Stoper": 1, "Sol Bek": 1, "Sağ Bek": 1, "Libero": 1, "Ön Libero": 2, "Orta Saha": 2, "Merkez Orta Saha": 2, "Ofansif Orta Saha": 2, "Sol Orta Saha": 2, "Sağ Orta Saha": 2, "Forvet": 4, "Santrfor": 4, "İkinci Forvet": 4, "Sol Kanat": 3, "Sağ Kanat": 3 };
      oyuncular.sort((a, b) => (mevkiSira[a.mevki] ?? 5) - (mevkiSira[b.mevki] ?? 5) || String(a.no).localeCompare(String(b.no), "tr"));
      const puanli = oyuncular.map((o, idx) => ({ ...o, reyt: oyuncuReytingi(o, reyt, idx) }));
      const kadroOrt = (puanli.reduce((s, x) => s + x.reyt, 0) / puanli.length).toFixed(2);
      kadroKutu.innerHTML = `
        <p class="detay-alt" style="margin-bottom:10px;">Kadro Ortalama Maç Reytingi: <strong>${kadroOrt} / 10</strong></p>
        <ul class="kadro-listesi">${puanli.map((o) => `<li><span class="forma-no">${o.no}</span><strong>${o.ad}</strong><span class="mevki">${o.mevki} · <strong style="color:#0e3b24;">${o.reyt}</strong></span></li>`).join("")}</ul>
      `;
    } else {
      kadroKutu.innerHTML = `<p class="detay-bos">Kadro bilgisi bulunamadı.</p>`;
    }
  } catch {
    kadroKutu.className = "";
    kadroKutu.innerHTML = `<p class="detay-bos">Kadro bilgisi şu an alınamadı.</p>`;
  }
}

$("#maclar").addEventListener("click", (e) => {
  const kart = e.target.closest(".mac");
  if (!kart) return;
  const mac = aktifMaclar().find((m) => String(m.id) === String(kart.dataset.mac));
  if (mac) macDetayAc(mac);
});

$("#puan").addEventListener("click", (e) => {
  const satir = e.target.closest("tbody tr");
  if (!satir) return;
  const takim = aktifPuan().find((t) => String(t.sira) === String(satir.dataset.sira));
  if (takim) takimDetayAc(takim);
});

async function krallikYukle(lig) {
  const kod = ESPN_LIGLER[lig];
  if (!kod) {
    $("#golKraliOzet").textContent = "Bu lig için veri yok";
    $("#asistKraliOzet").textContent = "Bu lig için veri yok";
    return;
  }
  try {
    let veri = null;
    try {
      veri = await jsonGetir(`https://site.api.espn.com/apis/site/v2/sports/soccer/${kod}/statistics`);
    } catch {
      veri = await fetch(`veri/${lig}_istatistik.json`).then((r) => r.json());
    }
    const stats = veri.stats || [];
    const cevir = (katAdi) => {
      const kat = stats.find((s) => s.name === katAdi);
      return (kat?.leaders || []).slice(0, 30).map((l) => ({
        id: l.athlete?.id || "",
        ad: l.athlete?.displayName || "",
        takim: adYaz(l.athlete?.team?.displayName || l.athlete?.team?.shortDisplayName || ""),
        deger: Number(l.value) || 0
      })).filter((x) => x.deger > 0);
    };

    durum.golKralligi[lig] = cevir("goalsLeaders");
    durum.asistKralligi[lig] = cevir("assistsLeaders");

    const g1 = durum.golKralligi[lig][0];
    const a1 = durum.asistKralligi[lig][0];
    $("#golKraliOzet").textContent = g1 ? `${g1.ad} (${g1.deger} gol)` : "Veri bulunamadı";
    $("#asistKraliOzet").textContent = a1 ? `${a1.ad} (${a1.deger} asist)` : "Veri bulunamadı";
  } catch {
    $("#golKraliOzet").textContent = "Liste alınamadı";
    $("#asistKraliOzet").textContent = "Liste alınamadı";
  }
}

function krallikModalAc(tip) {
  const liste = tip === "gol" ? (durum.golKralligi[durum.lig] || []) : (durum.asistKralligi[durum.lig] || []);
  const baslik = tip === "gol" ? "⚽ Gol Krallığı" : "🎯 Asist Krallığı";
  const birim = tip === "gol" ? "Gol" : "Asist";
  modalAc(`
    <h2 style="margin:0 0 14px;color:#0e3b24;">${baslik}</h2>
    ${liste.length
      ? `<ul class="kadro-listesi">${liste.map((o, i) => `<li><span class="forma-no">${i + 1}</span><strong>${o.ad}</strong> <span class="gol-takim">${o.takim}</span><span class="mevki"><strong>${o.deger}</strong> ${birim}</span></li>`).join("")}</ul>`
      : `<p class="detay-bos">Bu lig için krallık verisi bulunamadı.</p>`}
  `);
}

if ($("#btnGolKralligi")) $("#btnGolKralligi").addEventListener("click", () => krallikModalAc("gol"));
if ($("#btnAsistKralligi")) $("#btnAsistKralligi").addEventListener("click", () => krallikModalAc("asist"));

if ($("#takimAra")) {
  $("#takimAra").addEventListener("input", (e) => {
    durum.arama = e.target.value.trim().toLowerCase();
    cizMaclar();
    cizPuan();
  });
}

function golSesiCal() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [523.25, 659.25, 783.99].forEach((frek, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = frek;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.11 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.11);
      osc.stop(ctx.currentTime + i * 0.11 + 0.26);
    });
  } catch {}
}

function golBildirimiGoster(metin) {
  const kutu = $("#golBildirim");
  if (!kutu) return;
  kutu.textContent = "⚽ GOL! " + metin;
  kutu.hidden = false;
  golSesiCal();
  clearTimeout(kutu._zamanlayici);
  kutu._zamanlayici = setTimeout(() => { kutu.hidden = true; }, 5000);
}

function canliGolKontrol(maclar) {
  maclar.forEach((m) => {
    if (!m.id || (!m.canli && !m.bitti)) return;
    const anahtar = `${durum.lig}-${m.id}`;
    const toplam = (Number(m.evSkor) || 0) + (Number(m.depSkor) || 0);
    if (anahtar in durum.oncekiSkorlar && toplam > durum.oncekiSkorlar[anahtar]) {
      golBildirimiGoster(`${m.ev} ${m.evSkor} - ${m.depSkor} ${m.dep}`);
    }
    durum.oncekiSkorlar[anahtar] = toplam;
  });
}

yukle();
setInterval(yukle, 30000);

function karsilastirModalAc() {
  const liste = aktifPuan();
  if (liste.length < 2) return;
  const secenekler = liste.map((t, i) => `<option value="${i}">${t.ad}</option>`).join("");
  modalAc(`
    <h2 style="margin:0 0 12px;color:#0e3b24;">⚔️ İki Takım Karşılaştırma</h2>
    <div class="tahmin-form" style="margin-bottom:16px;">
      <select id="karsilastirA" class="secim-kutu">${secenekler}</select>
      <span>vs</span>
      <select id="karsilastirB" class="secim-kutu">${secenekler}</select>
    </div>
    <div id="karsilastirSonuc"></div>
  `);
  $("#karsilastirB").selectedIndex = 1;
  const cizKiyas = () => {
    const a = liste[$("#karsilastirA").value];
    const b = liste[$("#karsilastirB").value];
    const rA = takimReytingi(a);
    const rB = takimReytingi(b);
    const satirlar = [
      { ad: "Ortalama Reyting", a: rA, b: rB },
      { ad: "Puan", a: a.puan, b: b.puan },
      { ad: "Attığı Gol", a: a.atilan, b: b.atilan },
      { ad: "Yediği Gol", a: a.yenilen, b: b.yenilen },
      { ad: "Galibiyet", a: a.galibiyet, b: b.galibiyet }
    ];
    $("#karsilastirSonuc").innerHTML = satirlar.map((s) => {
      const top = s.a + s.b || 1;
      const yuzde = Math.round((s.a / top) * 100);
      return `
        <div class="ist-cubuk-satir">
          <div class="ist-sayilar"><strong>${s.a}</strong><small>${s.ad}</small><strong>${s.b}</strong></div>
          <div class="ist-bar"><i style="width:${yuzde}%"></i></div>
        </div>
      `;
    }).join("");
  };
  $("#karsilastirA").addEventListener("change", cizKiyas);
  $("#karsilastirB").addEventListener("change", cizKiyas);
  cizKiyas();
}

function simulatorModalAc() {
  const liste = aktifPuan();
  if (!liste.length) return;
  const secenekler = liste.map((t, i) => `<option value="${i}">${t.sira}. ${t.ad} (${t.puan} P)</option>`).join("");
  modalAc(`
    <h2 style="margin:0 0 12px;color:#0e3b24;">🧮 Puan &amp; Sıralama Simülatörü</h2>
    <div class="tahmin-form" style="margin-bottom:14px;">
      <select id="simTakim" class="secim-kutu">${secenekler}</select>
      <select id="simSonuc" class="secim-kutu">
        <option value="3">Galibiyet (+3 Puan)</option>
        <option value="1">Beraberlik (+1 Puan)</option>
        <option value="0">Mağlubiyet (0 Puan)</option>
      </select>
    </div>
    <div id="simSonucKutu" class="detay-istatistikler"></div>
  `);
  const hesapla = () => {
    const idx = Number($("#simTakim").value);
    const ek = Number($("#simSonuc").value);
    const secilen = liste[idx];
    const yeniPuan = secilen.puan + ek;
    const kopya = liste.map((t, i) => ({
      ad: t.ad,
      puan: i === idx ? yeniPuan : t.puan,
      averaj: t.averaj
    })).sort((x, y) => y.puan - x.puan || y.averaj - x.averaj);
    const yeniSira = kopya.findIndex((t) => t.ad === secilen.ad) + 1;
    $("#simSonucKutu").innerHTML = `
      <div><span>Mevcut Sıra</span><strong>${secilen.sira}.</strong></div>
      <div class="yesil"><span>Yeni Sıra</span><strong>${yeniSira}.</strong></div>
      <div><span>Yeni Puan</span><strong>${yeniPuan}</strong></div>
    `;
  };
  $("#simTakim").addEventListener("change", hesapla);
  $("#simSonuc").addEventListener("change", hesapla);
  hesapla();
}

if ($("#btnKarsilastir")) $("#btnKarsilastir").addEventListener("click", karsilastirModalAc);
if ($("#btnSimulator")) $("#btnSimulator").addEventListener("click", simulatorModalAc);

function kullaniciGuncelle() {
  const btn = $("#btnKullanici");
  if (!btn) return;
  const avatar = localStorage.getItem("tribun-avatar") || "⚽";
  const tahminSayisi = Object.keys(JSON.parse(localStorage.getItem("tribun-tahminler") || "{}")).length;
  btn.textContent = durum.kullanici ? `${avatar} ${durum.kullanici} (${tahminSayisi} Tahmin · Çıkış)` : "👤 Giriş Yap";
}

function girisModalAc() {
  if (durum.kullanici) {
    durum.kullanici = "";
    localStorage.removeItem("tribun-kullanici");
    kullaniciGuncelle();
    return;
  }
  const avatarlar = ["⚽", "🏆", "🦁", "🦅", "🔥", "⚡"];
  let seciliAvatar = localStorage.getItem("tribun-avatar") || "⚽";
  modalAc(`
    <h2 style="margin:0 0 10px;color:#0e3b24;">👤 Golvion Hesabına Giriş Yap</h2>
    <p class="detay-alt" style="margin-bottom:12px;">Avatarını seç, kullanıcı adını yaz ve yorumlarda öne çık.</p>
    <div class="avatar-sec" id="avatarSec" style="display:flex;gap:8px;margin-bottom:12px;">
      ${avatarlar.map((a) => `<button type="button" class="arac-btn avatar-btn ${a === seciliAvatar ? "aktif" : ""}" data-avatar="${a}" style="font-size:20px;padding:6px 10px;">${a}</button>`).join("")}
    </div>
    <div class="tahmin-form">
      <input type="text" id="girisAd" placeholder="Kullanıcı adın (ör. GolKralı)" style="flex:1;width:auto;text-align:left;">
      <button type="button" id="btnGirisTamam" class="yenile">Giriş Yap</button>
    </div>
  `);
  document.querySelectorAll(".avatar-btn").forEach((b) => {
    b.addEventListener("click", () => {
      seciliAvatar = b.dataset.avatar;
      document.querySelectorAll(".avatar-btn").forEach((x) => x.classList.toggle("aktif", x === b));
    });
  });
  $("#btnGirisTamam").addEventListener("click", () => {
    const ad = $("#girisAd").value.trim();
    if (!ad) return;
    durum.kullanici = ad;
    localStorage.setItem("tribun-kullanici", ad);
    localStorage.setItem("tribun-avatar", seciliAvatar);
    kullaniciGuncelle();
    modalKapat();
  });
}

if ($("#btnKullanici")) $("#btnKullanici").addEventListener("click", girisModalAc);
kullaniciGuncelle();

let seciliYildiz = 5;
document.querySelectorAll(".yildiz-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    seciliYildiz = Number(btn.dataset.puan);
    document.querySelectorAll(".yildiz-btn").forEach((b) => {
      b.classList.toggle("aktif", Number(b.dataset.puan) <= seciliYildiz);
    });
  });
});
document.querySelectorAll(".yildiz-btn").forEach((b) => b.classList.add("aktif"));

function siteYorumCiz() {
  const liste = JSON.parse(localStorage.getItem("tribun-site-yorumlar") || "[]");
  const ozet = $("#sitePuanOzet");
  const kutu = $("#siteYorumListesi");
  if (!ozet || !kutu) return;
  if (liste.length) {
    const ort = (liste.reduce((s, x) => s + x.puan, 0) / liste.length).toFixed(1);
    ozet.textContent = `Ortalama Puan: ★ ${ort} / 5 (${liste.length} değerlendirme)`;
  } else {
    ozet.textContent = "Henüz değerlendirme yok";
  }
  kutu.innerHTML = liste.length
    ? liste.map((y) => `<li><strong>${y.yazar}</strong> <span class="yildiz-goster">${"★".repeat(y.puan)}</span> <small>${y.tarih}</small><p>${y.metin}</p></li>`).join("")
    : `<li class="detay-bos">İlk değerlendirmeyi sen yap!</li>`;
}

if ($("#btnSiteYorumGonder")) {
  $("#btnSiteYorumGonder").addEventListener("click", () => {
    const metin = $("#siteYorumInput").value.trim();
    if (!metin) return;
    const liste = JSON.parse(localStorage.getItem("tribun-site-yorumlar") || "[]");
    liste.unshift({
      yazar: durum.kullanici || "Misafir",
      puan: seciliYildiz,
      metin,
      tarih: new Date().toLocaleDateString("tr-TR")
    });
    localStorage.setItem("tribun-site-yorumlar", JSON.stringify(liste));
    $("#siteYorumInput").value = "";
    siteYorumCiz();
  });
}
siteYorumCiz();

const temalar = ["gece", "gunduz", "neon", "okyanus", "kizil", "altin"];
const temaAdlari = {
  gece: "🎨 Gece",
  gunduz: "☀️ Gündüz",
  neon: "⚡ Neon",
  okyanus: "🌊 Okyanus",
  kizil: "🔥 Kızıl",
  altin: "🏆 Altın"
};
let aktifTema = localStorage.getItem("golvion-tema") || "gece";
function temaUygula(t) {
  document.body.dataset.tema = t;
  localStorage.setItem("golvion-tema", t);
  if ($("#btnTema")) $("#btnTema").textContent = temaAdlari[t] || "🎨 Gece";
}
temaUygula(aktifTema);
if ($("#btnTema")) {
  $("#btnTema").addEventListener("click", () => {
    const idx = (temalar.indexOf(aktifTema) + 1) % temalar.length;
    aktifTema = temalar[idx];
    temaUygula(aktifTema);
  });
}

async function enIyi11ModalAc() {
  const gol = durum.golKralligi[durum.lig] || [];
  const asist = durum.asistKralligi[durum.lig] || [];
  const puan = aktifPuan();
  if (durum.lig === "birinci" || (!gol.length && !asist.length)) {
    modalAc(`
      <h2 style="margin:0 0 12px;color:#0e3b24;">🏟️ Haftanın En İyi 11'i</h2>
      <p class="detay-bos">Bu lig için oyuncu istatistiği bulunamadı.</p>
    `);
    return;
  }

  modalAc(`
    <h2 style="margin:0 0 12px;color:#0e3b24;">🏟️ Haftanın En İyi 11'i (4-3-3)</h2>
    <div id="onbirKutu" class="detay-yukleniyor">Oyuncu pozisyonları alınıyor, birkaç saniye sürebilir…</div>
  `);

  // 1) Gol + asist liderlerinden aday havuzu kur
  const havuz = new Map();
  gol.forEach((o) => havuz.set(String(o.id), { ...o, gol: o.deger, asist: 0, katki: o.deger * 3 }));
  asist.forEach((o) => {
    const m = havuz.get(String(o.id));
    if (m) {
      m.asist = o.deger;
      m.katki += o.deger * 2;
    } else {
      havuz.set(String(o.id), { ...o, gol: 0, asist: o.deger, katki: o.deger * 2 });
    }
  });
  const adaylar = [...havuz.values()].filter((a) => a.ad).sort((a, b) => b.katki - a.katki).slice(0, 30);

  // 2) Her adayın gerçek mevkiisini çek
  await Promise.all(adaylar.map((a) => oyuncuPozisyonGetir(a.id)));
  adaylar.forEach((a) => { a.mevki = durum.pozisyonlar[String(a.id)] || ""; });

  const kaleci = [];
  const defans = [];
  const orta = [];
  const forvet = [];
  adaylar.forEach((a) => {
    if (a.mevki === "Goalkeeper") kaleci.push(a);
    else if (a.mevki === "Defender") defans.push(a);
    else if (a.mevki === "Midfielder") orta.push(a);
    else forvet.push(a);
  });

  // 3) Eksik mevkileri en iyi savunma / en çok gol atan takımların kadrosundan doldur
  const savunmaTakimi = [...puan].filter((t) => t.oynanan > 0).sort((a, b) => a.yenilen - b.yenilen)[0] || puan[0];
  const atakTakimi = [...puan].filter((t) => t.oynanan > 0).sort((a, b) => b.atilan - a.atilan)[0] || puan[0];
  if (savunmaTakimi && savunmaTakimi.id) {
    const kod = ESPN_LIGLER[durum.lig];
    let kadroS = [];
    let kadroA = [];
    const cekS = espnKadroCeh(kod, savunmaTakimi.id).then((k) => { kadroS = k; }).catch(() => {});
    const cekA = atakTakimi && atakTakimi.id !== savunmaTakimi.id
      ? espnKadroCeh(kod, atakTakimi.id).then((k) => { kadroA = k; }).catch(() => {})
      : Promise.resolve();
    await Promise.all([cekS, cekA]);
    const secili = new Set(adaylar.map((a) => String(a.id)));
    const doldur = (dizi, hedef, kaynak, mevkiHam, etiket) => {
      for (const o of kaynak) {
        if (dizi.length >= hedef) break;
        if (secili.has(String(o.id))) continue;
        if (mevkiHam && o.mevkiHam !== mevkiHam) continue;
        const takimAdi = kaynak === kadroA ? atakTakimi.ad : savunmaTakimi.ad;
        dizi.push({ ad: o.ad, takim: takimAdi, mevki: o.mevki || etiket, gol: 0, asist: 0, yedek: true });
      }
    };
    doldur(kaleci, 1, kadroS, "Goalkeeper", "Kaleci");
    doldur(defans, 4, kadroS, "Defender", "Defans");
    doldur(orta, 3, kadroS, "Midfielder", "Orta Saha");
    doldur(forvet, 3, kadroA.length ? kadroA : kadroS, "Forward", "Forvet");
  }

  const kutu = $("#onbirKutu");
  if (!kutu) return;
  const kart = (o, etiket) => o
    ? `<span class="saha-oyuncu">${etiket}<br><strong>${o.ad}</strong><small>${o.takim || ""}${o.gol ? " · " + o.gol + " gol" : ""}${o.asist ? " · " + o.asist + " asist" : ""}</small></span>`
    : `<span class="saha-oyuncu">${etiket}<br><strong>—</strong></span>`;
  kutu.className = "";
  kutu.innerHTML = `
    <div class="saha-433">
      <div class="saha-satir">${forvet.slice(0, 3).map((o) => kart(o, "Forvet")).join("")}</div>
      <div class="saha-satir">${orta.slice(0, 3).map((o) => kart(o, "Orta Saha")).join("")}</div>
      <div class="saha-satir">${defans.slice(0, 4).map((o) => kart(o, "Defans")).join("")}</div>
      <div class="saha-satir">${kart(kaleci[0], "Kaleci")}</div>
    </div>
    <p class="detay-alt">Forvetler gol/asist katkısına, eksik mevkiler ligın en az gol yiyen takımının (${savunmaTakimi ? savunmaTakimi.ad : "-"}) kadrosundan seçildi.</p>
  `;
}
if ($("#btnEnIyi11")) $("#btnEnIyi11").addEventListener("click", enIyi11ModalAc);

let derbiSayac = null;
function cizDerbiVitrin() {
  const kutu = $("#derbiVitrin");
  if (!kutu) return;
  const bekleyen = aktifMaclar().find((m) => !m.bitti && !m.canli && m.zaman > Date.now());
  if (!bekleyen) {
    kutu.hidden = true;
    return;
  }
  kutu.hidden = false;
  const guncelle = () => {
    const fark = Math.max(0, bekleyen.zaman - Date.now());
    const sa = String(Math.floor(fark / 3600000)).padStart(2, "0");
    const dk = String(Math.floor((fark % 3600000) / 60000)).padStart(2, "0");
    const sn = String(Math.floor((fark % 60000) / 1000)).padStart(2, "0");
    kutu.innerHTML = `
      <span class="derbi-etiket">🔥 HAFTANIN MAÇI · CANLI GERİ SAYIM</span>
      <div class="derbi-ic">
        <strong>${bekleyen.ev}</strong>
        <span class="derbi-saat">${sa}:${dk}:${sn}</span>
        <strong>${bekleyen.dep}</strong>
      </div>
    `;
  };
  guncelle();
  clearInterval(derbiSayac);
  derbiSayac = setInterval(guncelle, 1000);
}

let ambiyansCtx = null;
let ambiyansNode = null;
if ($("#btnAmbiyans")) {
  $("#btnAmbiyans").addEventListener("click", () => {
    if (ambiyansNode) {
      ambiyansNode.stop();
      ambiyansCtx.close();
      ambiyansNode = null;
      ambiyansCtx = null;
      $("#btnAmbiyans").textContent = "🔇 Ambiyans";
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      ambiyansCtx = new Ctx();
      const bufSize = ambiyansCtx.sampleRate * 2;
      const buf = ambiyansCtx.createBuffer(1, bufSize, ambiyansCtx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (last + 0.02 * white) / 1.02;
        last = data[i];
      }
      ambiyansNode = ambiyansCtx.createBufferSource();
      ambiyansNode.buffer = buf;
      ambiyansNode.loop = true;
      const gain = ambiyansCtx.createGain();
      gain.gain.value = 0.08;
      ambiyansNode.connect(gain);
      gain.connect(ambiyansCtx.destination);
      ambiyansNode.start();
      $("#btnAmbiyans").textContent = "🔊 Ambiyans Açık";
    } catch {}
  });
}

function penaltiOyunuAc() {
  const takimlar = aktifPuan().map((t) => t.ad);
  const varsayilan = takimlar.length >= 2 ? takimlar : ["Galatasaray", "Fenerbahçe", "Beşiktaş", "Trabzonspor"];
  let benim = varsayilan[0];
  let rakip = varsayilan[1] || varsayilan[0];
  let tur = 1;
  let sira = "sut"; // "sut" | "kurtar" | "bitti"
  let benimSkor = 0;
  let rakipSkor = 0;
  let guc = 50;
  let gucYon = 3;
  let gucTimer = null;

  const bolgeKonum = {
    "sol-ust": { x: "16%", y: "22%" },
    "orta-ust": { x: "50%", y: "22%" },
    "sag-ust": { x: "84%", y: "22%" },
    "sol-alt": { x: "16%", y: "72%" },
    "orta-alt": { x: "50%", y: "72%" },
    "sag-alt": { x: "84%", y: "72%" }
  };
  const takimGucuBul = (ad) => {
    const t = aktifPuan().find((x) => x.ad === ad);
    return t ? takimReytingi(t) : 75;
  };
  const bolgeler = [
    { id: "sol-ust", ad: "Sol Üst" },
    { id: "orta-ust", ad: "Orta Üst" },
    { id: "sag-ust", ad: "Sağ Üst" },
    { id: "sol-alt", ad: "Sol Alt" },
    { id: "orta-alt", ad: "Orta Alt" },
    { id: "sag-alt", ad: "Sağ Alt" }
  ];

  const cizKurulum = () => {
    clearInterval(gucTimer);
    const sec = varsayilan.map((t) => `<option value="${t}">${t}</option>`).join("");
    modalAc(`
      <h2 style="margin:0 0 10px;color:#0e3b24;">🥅 Golvion Penaltı Turnuvası</h2>
      <p class="detay-alt" style="margin-bottom:12px;">Takımını ve rakibini seç, 5 penaltılık seriye başla!</p>
      <div class="tahmin-form" style="margin-bottom:14px;">
        <select id="penBenim" class="secim-kutu">${sec}</select>
        <span>vs</span>
        <select id="penRakip" class="secim-kutu">${sec}</select>
      </div>
      <button type="button" id="btnPenBasla" class="yenile" style="width:100%;">⚽ Maça Başla</button>
    `);
    $("#penRakip").selectedIndex = 1;
    $("#btnPenBasla").addEventListener("click", () => {
      benim = $("#penBenim").value;
      rakip = $("#penRakip").value;
      tur = 1;
      sira = "sut";
      benimSkor = 0;
      rakipSkor = 0;
      cizSahne("Şut çekmek için köşeye tıkla!");
    });
  };

  const cizSahne = (mesaj) => {
    clearInterval(gucTimer);
    if (sira === "bitti") {
      const kazanan = benimSkor > rakipSkor ? `🏆 ${benim} Kazandı!` : benimSkor < rakipSkor ? `😔 ${rakip} Kazandı!` : "🤝 Berabere!";
      modalAc(`
        <h2 style="margin:0 0 10px;color:#0e3b24;">${kazanan}</h2>
        <p class="skor-buyuk" style="text-align:center;margin:14px 0;">${benim} ${benimSkor} - ${rakipSkor} ${rakip}</p>
        <button type="button" id="btnPenTekrar" class="yenile" style="width:100%;">🔄 Yeniden Oyna</button>
      `);
      $("#btnPenTekrar").addEventListener("click", cizKurulum);
      return;
    }

    modalAc(`
      <h2 style="margin:0 0 6px;color:#0e3b24;">🥅 ${benim} ${benimSkor} - ${rakipSkor} ${rakip}</h2>
      <p class="detay-alt" style="margin-bottom:10px;">Tur ${tur}/5 · <strong>${sira === "sut" ? "⚽ Şut Sırası Sende" : "🧤 Kaleci Sensin — Kurtar!"}</strong></p>
      <div class="kale-ag" style="position:relative;">
        <div id="penKaleci" class="pen-kaleci">🧤</div>
        <div id="penTop" class="pen-top">⚽</div>
        ${bolgeler.map((b) => `<button type="button" class="kale-bolge" data-bolge="${b.id}">${b.ad}</button>`).join("")}
      </div>
      ${sira === "sut" ? `
      <div style="margin:10px 0;">
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><span>Şut Gücü</span><strong id="gucYazi">${guc}%</strong></div>
        <div class="ist-bar"><i id="gucBar" style="width:${guc}%"></i></div>
      </div>` : ""}
      <p style="text-align:center;font-weight:700;margin:8px 0 0;color:#0e3b24;">${mesaj}</p>
    `);

    if (sira === "sut") {
      gucTimer = setInterval(() => {
        guc += gucYon;
        if (guc >= 100 || guc <= 15) gucYon *= -1;
        if ($("#gucBar")) $("#gucBar").style.width = guc + "%";
        if ($("#gucYazi")) $("#gucYazi").textContent = guc + "%";
      }, 30);
    }

    let kilitli = false;
    document.querySelectorAll(".kale-bolge").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (kilitli) return;
        kilitli = true;
        clearInterval(gucTimer);
        const secim = btn.dataset.bolge;
        const rastgele = bolgeler[Math.floor(Math.random() * bolgeler.length)].id;
        const benimGuc = takimGucuBul(benim);
        const rakipGuc = takimGucuBul(rakip);

        const topHedef = sira === "sut" ? (guc > 90 ? { x: "50%", y: "-25%" } : bolgeKonum[secim]) : bolgeKonum[rastgele];
        const kaleciHedef = sira === "sut" ? bolgeKonum[rastgele] : bolgeKonum[secim];
        if ($("#penTop")) {
          $("#penTop").style.left = topHedef.x;
          $("#penTop").style.top = topHedef.y;
          $("#penTop").style.transform = "translate(-50%, -50%) scale(0.75) rotate(360deg)";
        }
        if ($("#penKaleci")) {
          $("#penKaleci").style.left = kaleciHedef.x;
          $("#penKaleci").style.top = kaleciHedef.y;
          $("#penKaleci").style.transform = "translate(-50%, -50%) scale(1.15)";
        }

        setTimeout(() => {
          if (sira === "sut") {
            let sonuc = "";
            const kurtarisSansi = secim === rastgele ? (rakipGuc / 100) : 0;
            if (guc > 90) {
              sonuc = "💨 Çok sert vurdun, top auta gitti!";
            } else if (secim === rastgele && Math.random() < kurtarisSansi) {
              sonuc = `🧤 ${rakip} kalecisi (Reyting ${rakipGuc}) kurtardı!`;
            } else {
              benimSkor += 1;
              golSesiCal();
              sonuc = `⚽ GOOOL! ${benim} (Reyting ${benimGuc}) affetmedi!`;
            }
            sira = "kurtar";
            cizSahne(sonuc);
          } else {
            let sonuc = "";
            const golSansi = secim === rastgele ? 0.15 : (rakipGuc / 105);
            if (secim === rastgele && Math.random() > 0.2) {
              sonuc = `🧤 HARİKA KURTARIŞ! ${benim} kalecisi geçit vermedi!`;
            } else if (Math.random() < golSansi) {
              rakipSkor += 1;
              sonuc = `⚽ ${rakip} golü attı!`;
            } else {
              sonuc = `💨 ${rakip} şutu auta attı!`;
            }
            if (tur >= 5) {
              sira = "bitti";
            } else {
              tur += 1;
              sira = "sut";
            }
            cizSahne(sonuc);
          }
        }, 650);
      });
    });
  };

  cizKurulum();
}
if ($("#btnPenalti")) $("#btnPenalti").addEventListener("click", penaltiOyunuAc);
