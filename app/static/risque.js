// Carte publique des zones à risque et fiche « pourquoi ici » (T28, N5).
// Reprend la démonstration du géomaticien : communes jusqu'au zoom 13, carreaux de 100 m aux zooms 14 et 15,
// chaque bâtiment à partir du zoom 16. Toutes les données viennent de l'API /api/risque.
(function () {
  "use strict";
  const el = document.getElementById("carte");
  if (!el || !window.L) return;

  const API = "/api/risque";
  const css = getComputedStyle(document.documentElement);
  const tok = n => css.getPropertyValue(n).trim();
  const DEGRADE = [tok("--risque-c0"), tok("--risque-c1"), tok("--risque-c2"), tok("--risque-c3"), tok("--risque-c4")];
  const NIV = { tres_eleve: tok("--risque-tres"), eleve: tok("--risque-eleve"), faible: tok("--risque-faible") };
  const NOM_NIV = { tres_eleve: "Très élevé", eleve: "Élevé", faible: "Faible" };
  const SITE = { inondation: tok("--risque-site-inondation"), glissement: tok("--risque-site-glissement") };
  const couleurPart = p => DEGRADE[Math.min(4, Math.floor((p || 0) / 20))];
  const echap = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = n => (n == null ? "–" : Math.round(n).toLocaleString("fr-FR"));
  const n1 = n => (n == null ? "–" : Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 1 }));
  const json = (url, signal) => fetch(url, { signal }).then(r => (r.ok ? r.json() : r.json().then(e => Promise.reject(new Error(e.detail || r.status)))));

  // ---------- Carte ----------
  const DISTRICT = L.latLngBounds([5.2269, -4.3061], [5.5966, -3.7738]);
  const carte = L.map(el, { preferCanvas: true, zoomControl: false, scrollWheelZoom: false, minZoom: 10, maxZoom: 19,
    maxBounds: [[5.12, -4.45], [5.70, -3.62]] });
  carte.fitBounds(DISTRICT, { padding: [12, 12] });
  L.control.zoom({ position: "bottomright" }).addTo(carte);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19,
    attribution: "© contributeurs OpenStreetMap · Google Open Buildings · FABDEM · WorldPop" }).addTo(carte);
  carte.on("focus click", () => carte.scrollWheelZoom.enable());

  const rendu = L.canvas({ padding: 0.3 });
  const groupes = { risque: L.layerGroup().addTo(carte), sites: L.layerGroup().addTo(carte) };
  document.querySelectorAll("#couches input").forEach(c => c.addEventListener("change", () =>
    (c.checked ? groupes[c.value].addTo(carte) : carte.removeLayer(groupes[c.value]))));

  const zoomNote = document.getElementById("risque-zoom");
  const etat = document.getElementById("risque-etat");

  // ---------- Communes (zoom ≤ 13), contours toujours visibles ----------
  let communes = null, contours = null;
  json(API + "/communes?geometrie=true").then(d => {
    const feats = d.communes.map(c => ({ type: "Feature", geometry: c.contour, properties: c }));
    communes = L.geoJSON(feats, { renderer: rendu,
      style: f => ({ color: "#4b3a2a", weight: 1.2, fillColor: couleurPart(f.properties.part_risque_pct), fillOpacity: 0.62 }),
      onEachFeature: (f, couche) => couche.on("click", e => { L.DomEvent.stop(e); ficheCommune(f.properties.id, e.target.getBounds()); }) });
    contours = L.geoJSON(feats, { renderer: rendu, interactive: false, style: { color: "#4b3a2a", weight: 1.4, fill: false, opacity: 0.7 } });
    actualiser();
  }).catch(() => { zoomNote.textContent = "Carte indisponible pour le moment."; });

  // ---------- Sites constatés ----------
  json(API + "/sites").then(d => d.sites.forEach(s => {
    L.circleMarker([s.lat, s.lon], { renderer: rendu, radius: 7, color: "#fff", weight: 2, fillColor: SITE[s.type], fillOpacity: 1 })
      .bindTooltip(`${echap(s.site)} : ${s.type === "glissement" ? "glissement" : "inondation"} constaté(e) (${echap(s.source)})`)
      .addTo(groupes.sites);
  })).catch(() => {});

  // ---------- Carreaux (zooms 14-15) et bâtiments (zoom ≥ 16), chargés pour la partie visible ----------
  let detail = null, controleur = null, minuterie = null;
  const emprise = () => { const b = carte.getBounds(); return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(v => v.toFixed(5)).join(","); };

  function actualiser() {
    if (!communes) return;
    const z = carte.getZoom();
    groupes.risque.clearLayers();
    if (controleur) controleur.abort();
    if (z <= 13) {
      groupes.risque.addLayer(communes);
      zoomNote.textContent = "Couleur : part des bâtiments en risque élevé ou très élevé dans chaque commune. Rapprochez-vous pour voir les carreaux de 100 m, puis chaque bâtiment.";
      return;
    }
    groupes.risque.addLayer(contours);
    clearTimeout(minuterie);
    minuterie = setTimeout(() => chargerDetail(z), 250);
  }

  function chargerDetail(z) {
    controleur = new AbortController();
    const bat = z >= 16;
    zoomNote.textContent = "Chargement…";
    const url = bat ? `${API}/batiments?emprise=${emprise()}` : `${API}/carreaux?emprise=${emprise()}&taille=100`;
    json(url, controleur.signal).then(d => {
      if (detail) groupes.risque.removeLayer(detail);
      detail = L.geoJSON(d, { renderer: rendu, interactive: false,
        style: bat ? f => ({ color: NIV[f.properties.niveau], weight: 0.6, fillColor: NIV[f.properties.niveau], fillOpacity: 0.8 })
                   : f => ({ stroke: false, fillColor: couleurPart(f.properties.part_risque_pct), fillOpacity: 0.62 }) });
      groupes.risque.addLayer(detail);
      contours.bringToFront();
      zoomNote.textContent = (bat ? "Chaque bâtiment, coloré par niveau de risque. " : "Carreaux de 100 m : part des bâtiments à risque. ")
        + (d.tronque ? "Affichage partiel : rapprochez-vous pour tout voir. " : "") + "Touchez la carte pour la fiche « pourquoi ici ».";
    }).catch(e => {
      if (e.name === "AbortError") return;
      zoomNote.textContent = "Rapprochez-vous pour afficher le détail de cette partie de la carte.";
    });
  }
  carte.on("moveend", actualiser);

  // ---------- Fiche « pourquoi ici » ----------
  const fiche = document.getElementById("fiche");
  let repere = null;
  const marquer = ll => { if (repere) repere.setLatLng(ll); else repere = L.marker(ll, { keyboard: false }).addTo(carte); };

  function montrer(html) {
    fiche.innerHTML = html;
    fiche.hidden = false;
    // sur téléphone, la fiche est sous la carte : on la fait défiler à l'écran
    if (window.matchMedia("(max-width: 900px)").matches) fiche.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const pied = d => `<p class="fiche-pied">${echap(d.avertissement)}${d.valide ? "" : " " + echap(d.statut)}
    <a href="/prevention">Que faire avant et pendant les pluies ?</a></p>`;
  const badge = n => `<span class="badge-risque niv-${n}">Risque ${NOM_NIV[n].toLowerCase()}</span>`;
  const mecanisme = t => (t === "glissement" ? "Mécanisme principal : <b>glissement de terrain</b> (pente)"
    : t === "inondation" ? "Mécanisme principal : <b>inondation</b> (zone basse ou accumulation d'eau)" : "");

  function fichePosition(lat, lon) {
    marquer([lat, lon]);
    fiche.hidden = false;
    fiche.innerHTML = '<p class="petit">Recherche du bâtiment le plus proche…</p>';
    json(`${API}/position?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`).then(d => {
      const b = d.batiment, env = d.environs;
      let h = `<h2 id="fiche-titre">Pourquoi ici ?</h2>`;
      h += `<p class="petit">${d.commune ? (/^[AEIOUYÉÈÂ]/i.test(d.commune.nom) ? "Commune d'" : "Commune de ") + echap(d.commune.nom) : "Hors des 13 communes"} · ${lat.toFixed(5)}, ${lon.toFixed(5)}</p>`;
      if (b) {
        h += `${badge(b.niveau)}<p>${mecanisme(b.type_risque)}</p><ul class="raisons">${b.raisons.map(r => `<li>${echap(r)}</li>`).join("")}</ul>
          <dl class="fiche-donnees"><dt>Habitants estimés</dt><dd>${n1(b.habitants)}</dd><dt>Pente</dt><dd>${n1(b.pente_deg)}°</dd>
          <dt>Au-dessus du cours d'eau</dt><dd>${n1(b.hauteur_cours_eau_m)} m</dd><dt>Bassin en amont</dt><dd>${n1(b.bassin_amont_km2)} km²</dd>
          <dt>Altitude</dt><dd>${n1(b.altitude_m)} m</dd><dt>Construit après 2016</dt><dd>${b.construit_apres_2016 == null ? "non mesuré" : b.construit_apres_2016 ? "oui" : "non"}</dd></dl>`;
        if (b.distance_m > 0) h += `<p class="petit">Bâtiment le plus proche du point touché, à ${n1(b.distance_m)} m.</p>`;
      } else {
        h += `<p>Aucun bâtiment à moins de 30 m de ce point.</p>`;
      }
      if (d.zone_debordement) h += `<p>Ce point est dans une <b>zone de débordement</b> : ${echap(d.zone_debordement)}.</p>`;
      if (env && env.batiments) h += `<p>Dans un rayon de ${env.rayon_m} m : <b>${nf(env.batiments_risque)}</b> bâtiments sur ${nf(env.batiments)}
        en risque élevé ou très élevé (${n1(env.part_risque_pct)} %), environ ${nf(env.habitants_risque)} habitants.</p>`;
      const s = d.site_constate_le_plus_proche;
      if (s && s.distance_m <= 2000) h += `<p>Événement constaté le plus proche : ${echap(s.site)} (${echap(s.type)}, ${echap(s.source)}), à ${nf(s.distance_m)} m.</p>`;
      montrer(h + pied(d));
    }).catch(e => montrer(`<h2 id="fiche-titre">Pourquoi ici ?</h2><p>${echap(e.message)}</p>`));
  }

  function ficheCommune(id, bornes) {
    json(`${API}/communes/${encodeURIComponent(id)}`).then(d => {
      const c = d.commune, top = d.causes.slice(0, 3);
      montrer(`<h2 id="fiche-titre">${echap(c.nom)}</h2>
        <p><b>${n1(c.part_risque_pct)} %</b> des bâtiments en risque élevé ou très élevé, soit environ <b>${nf(c.population_risque)}</b>
          habitants sur ${nf(c.population)}.</p>
        ${top.length ? `<p>Principales raisons :</p><ul class="raisons">${top.map(x => `<li>${echap(x.cause)} : ${nf(x.habitants)} habitants</li>`).join("")}</ul>` : ""}
        <p>${d.sites_constates.length} site(s) où une inondation ou un glissement a été constaté.</p>
        <p class="petit">Rapprochez-vous puis touchez la carte à l'endroit de votre maison pour sa fiche.</p>${pied(d)}`);
      if (bornes) carte.fitBounds(bornes, { maxZoom: 13 });
    }).catch(() => {});
  }

  carte.on("click", e => { if (carte.getZoom() >= 14) fichePosition(e.latlng.lat, e.latlng.lng); });

  // ---------- Ma position ----------
  document.getElementById("risque-position").addEventListener("click", () => {
    if (!navigator.geolocation) { etat.textContent = "Votre téléphone ne donne pas sa position : touchez la carte."; return; }
    etat.textContent = "Recherche de votre position…";
    navigator.geolocation.getCurrentPosition(p => {
      const ll = [p.coords.latitude, p.coords.longitude];
      if (!DISTRICT.pad(0.1).contains(ll)) { etat.textContent = "Vous êtes hors du District d'Abidjan : la carte ne couvre que ses 13 communes."; return; }
      etat.textContent = `Position trouvée (à ${Math.round(p.coords.accuracy)} m près).`;
      carte.setView(ll, 17);
      fichePosition(ll[0], ll[1]);
    }, () => { etat.textContent = "Position indisponible (autorisation refusée ou connexion non sécurisée) : touchez la carte."; },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });

  // ---------- Recherche de quartier ----------
  const champ = document.getElementById("risque-q"), liste = document.getElementById("risque-resultats");
  let attente = null;
  document.getElementById("risque-recherche").addEventListener("submit", e => { e.preventDefault(); const b = liste.querySelector("button"); if (b) b.click(); });
  champ.addEventListener("input", () => {
    clearTimeout(attente);
    const q = champ.value.trim();
    if (q.length < 2) { liste.hidden = true; liste.innerHTML = ""; return; }
    attente = setTimeout(() => json(`${API}/quartiers?q=${encodeURIComponent(q)}&limite=8`).then(d => {
      liste.innerHTML = d.quartiers.map(x => `<li><button type="button" data-id="${x.id}" data-lat="${x.lat}" data-lon="${x.lon}">
        ${echap(x.nom)}<span>${echap(x.commune || "")}</span></button></li>`).join("");
      liste.hidden = !d.quartiers.length;
      etat.textContent = d.quartiers.length ? `${d.quartiers.length} quartier(s) trouvé(s).` : "Aucun quartier de ce nom.";
    }).catch(() => {}), 250);
  });
  liste.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    liste.hidden = true;
    champ.value = b.firstChild.textContent.trim();
    const ll = [Number(b.dataset.lat), Number(b.dataset.lon)];
    carte.setView(ll, 16);
    marquer(ll);
    json(`${API}/quartiers/${b.dataset.id}`).then(d => {
      const q = d.quartier, env = d.environs;
      montrer(`<h2 id="fiche-titre">${echap(q.nom)}</h2><p class="petit">${echap(q.commune || "")}</p>
        ${env.batiments ? `<p><b>${n1(env.part_risque_pct)} %</b> des bâtiments des environs en risque élevé ou très élevé
          (${nf(env.batiments_risque)} sur ${nf(env.batiments)}), environ ${nf(env.habitants_risque)} habitants.</p>
          ${env.cause_principale ? `<p>Raison la plus fréquente : <b>${echap(env.cause_principale)}</b>.</p>` : ""}` : "<p>Aucun bâtiment recensé autour de ce point.</p>"}
        <p class="petit">${echap(d.note)} Touchez la carte à l'endroit de votre maison pour sa fiche.</p>${pied(d)}`);
    }).catch(() => {});
  });

  // ---------- Lien direct /risque?lat=…&lon=… (depuis le tableau de bord) ----------
  const prm = new URLSearchParams(location.search), la = Number(prm.get("lat")), lo = Number(prm.get("lon"));
  if (prm.has("lat") && prm.has("lon") && DISTRICT.pad(0.1).contains([la, lo])) {
    carte.setView([la, lo], 17);
    fichePosition(la, lo);
  }
})();
