module.exports = async function handler(req, res) {
  const hedef = req.query.url;
  const izinli = [
    "https://site.api.espn.com/",
    "https://site.web.api.espn.com/",
    "https://www.thesportsdb.com/",
    "https://www.tff.org/"
  ];
  if (!hedef || !izinli.some((p) => hedef.startsWith(p))) {
    return res.status(400).json({ error: "Gecersiz adres" });
  }
  try {
    const r = await fetch(hedef, {
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    const text = await r.text();
    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate");
    res.setHeader(
      "Content-Type",
      hedef.startsWith("https://www.tff.org/")
        ? "text/html; charset=utf-8"
        : "application/json; charset=utf-8"
    );
    return res.status(r.status).send(text);
  } catch (e) {
    return res.status(502).json({ error: "Veri alinamadi" });
  }
}
