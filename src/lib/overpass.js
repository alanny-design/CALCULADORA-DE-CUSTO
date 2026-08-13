const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

const TIPOS_LOJA = [
  { tag: "shop=hardware", label: "Ferragem / Material de construção" },
  { tag: "shop=doityourself", label: "Faça você mesmo" },
  { tag: "shop=trade", label: "Comércio de materiais" },
  { tag: "shop=building_materials", label: "Material de construção" },
  { tag: "shop=paint", label: "Tintas" },
];

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

export function distanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function labelParaTags(tags) {
  const encontrado = TIPOS_LOJA.find(
    (t) => tags[t.tag.split("=")[0]] === t.tag.split("=")[1]
  );
  return encontrado?.label || "Loja";
}

function montarEndereco(tags) {
  const partes = [
    [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(", "),
    tags["addr:suburb"] || tags["addr:city"],
  ].filter(Boolean);
  return partes.join(" — ") || null;
}

export async function buscarLojasProximas(lat, lng, raioMetros, signal) {
  const filtros = TIPOS_LOJA.map(
    (t) => `nwr[${t.tag.replace("=", "=\"")}"](around:${raioMetros},${lat},${lng});`
  ).join("\n");

  const query = `[out:json][timeout:25];
(
${filtros}
);
out center tags;`;

  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    body: `data=${encodeURIComponent(query)}`,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    signal,
  });

  if (!res.ok) throw new Error(`Overpass respondeu ${res.status}`);
  const data = await res.json();

  const lojas = (data.elements || [])
    .map((el) => {
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (elLat == null || elLng == null) return null;
      const tags = el.tags || {};
      return {
        id: `${el.type}/${el.id}`,
        nome: tags.name || "Sem nome",
        tipo: labelParaTags(tags),
        endereco: montarEndereco(tags),
        lat: elLat,
        lng: elLng,
        distanciaKm: distanciaKm(lat, lng, elLat, elLng),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanciaKm - b.distanciaKm);

  return lojas;
}
