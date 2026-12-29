import { indexedPngDataUrl } from "./indexed-png.mjs";

const width = 2400;
const height = 1500;
const districtsAcross = 3;
const districtsDown = 2;
const sitesAcross = 5;
const sitesDown = 4;

function area(articleId, layer, vertices) {
  return { articleId, layer, points: vertices.map(([x, y]) => ({ x, y })) };
}

const region = area("sample-region", "regional", [
  [.75, .11], [.90, .08], [.96, .14], [.95, .28], [.86, .36], [.76, .29],
]);
const charter = area("demo-ebbwater-compact", "political", [
  [.38, .74], [.48, .70], [.58, .72], [.65, .81], [.59, .88], [.49, .87], [.40, .84],
]);
const sea = area("demo-chart-lantern-sea", "water", [
  [.01, .17], [.08, .17], [.068, .29], [.055, .42], [.083, .56], [.073, .70], [.013, .70],
]);
const lake = area("demo-chart-glassmere", "water", [
  [.64, .25], [.69, .225], [.745, .24], [.765, .285], [.735, .34], [.68, .32], [.657, .285],
]);
const range = area("demo-chart-cinderback-range", "feature", [
  [.32, .12], [.395, .09], [.46, .13], [.57, .185], [.60, .265], [.525, .285], [.40, .235], [.34, .195],
]);
const pass = area("demo-chart-needle-pass", "feature", [
  [.435, .15], [.461, .16], [.47, .194], [.454, .233], [.425, .227], [.439, .191],
]);
const forest = area("demo-chart-silverwood", "feature", [
  [.65, .46], [.72, .415], [.805, .44], [.855, .485], [.83, .575], [.755, .595], [.665, .55],
]);

// Each crossing starts or ends the painted segment on the current scanline.
function fillTerrain(pixels, { points }, color) {
  const stride = width + 1;
  for (let row = 0; row < height; row++) {
    const y = (row + .5) / height;
    const edges = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      if ((a.y > y) !== (b.y > y)) edges.push(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y));
    }
    edges.sort((a, b) => a - b);
    for (let i = 0; i < edges.length; i += 2) {
      const rowStart = row * stride + 1;
      pixels.fill(color, rowStart + Math.round(edges[i] * width), rowStart + Math.round(edges[i + 1] * width));
    }
  }
}

// The chart variants share the same coastline and grid. Political and regional
// boundaries are separate from both raster images.
function chartImage({ terrain }) {
  const palette = Buffer.from([
    "c6dbdb", "e2e4c9", "b1cacb", "a5b991", "eae7d1",
    "a4c5cd", "c2b398", "e1d3ab", "aec6a5",
  ].join(""), "hex");
  const stride = width + 1;
  const pixels = Buffer.alloc(stride * height);
  const shore = Array.from({ length: width }, (_, x) => 1330 + 64 * Math.sin(x / 230));
  for (let y = 0; y < height; y++) {
    const coast = Math.round(245 + 65 * Math.sin(y / 131) + 34 * Math.sin(y / 61));
    for (let x = 0; x < width; x++) {
      const land = x >= coast && y < shore[x];
      const grid = x % 150 === 0 || y % 150 === 0;
      pixels[y * stride + x + 1] = land
        ? (x - coast < 10 ? 4 : grid ? 3 : 1)
        : (grid ? 2 : 0);
    }
  }
  if (terrain) {
    fillTerrain(pixels, lake, 5);
    fillTerrain(pixels, range, 6);
    fillTerrain(pixels, pass, 7);
    fillTerrain(pixels, forest, 8);
  }
  return indexedPngDataUrl(width, height, palette, pixels);
}

const sitesPerDistrict = sitesAcross * sitesDown;
const sites = Array.from({ length: districtsAcross * districtsDown * sitesPerDistrict }, (_, index) => {
  const district = Math.floor(index / sitesPerDistrict);
  const site = index % sitesPerDistrict;
  const row = Math.floor(site / sitesAcross);
  const column = site % sitesAcross;
  const number = String(index + 1).padStart(3, "0");
  const region = index % 6 === 5;
  const id = `scale-site-${number}`;
  return {
    index, site, district,
    article: {
      id, title: `${region ? "Survey Region" : "Survey Site"} ${number}`, typeId: region ? "demo-geography" : "demo-place",
      summary: `Non-canon map placeholder in survey district ${district + 1}.`,
      body: "This survey marker is sample content for the map scale demo.",
      aliases: [`Waypoint ${number}`], links: [], values: {}, media: [],
    },
    pin: {
      articleId: id,
      x: 0.18 + (district % districtsAcross) * 0.31 + column * 0.029,
      y: 0.16 + Math.floor(district / districtsAcross) * 0.49 + row * 0.043,
    },
  };
});

function settlementKind(district, site) {
  if (district % 2 === 0 && site === 7) return "capital";
  if (site === 12) return "city";
  if (site === 6 || site === 7 || site === 13) return "town";
  if (site === 0 || site === 9 || site === 19) return "outpost";
  return "village";
}

const settlements = sites.map(({ article, pin, index, district, site }) => {
  const kind = settlementKind(district, site);
  const number = String(index + 1).padStart(3, "0");
  return {
    article: {
      ...article,
      typeId: "demo-place",
      title: `Survey ${kind[0].toUpperCase()}${kind.slice(1)} ${number}`,
      summary: `Non-canon ${kind} placeholder in survey district ${district + 1}.`,
      body: "This non-canon settlement illustrates how map symbols change with zoom.",
      values: { "location-kind": kind },
    },
    pin: { ...pin, kind },
  };
});

function terrainArticle(outline, title, kind, description, links = []) {
  return {
    id: outline.articleId, typeId: "geographic-feature", title,
    summary: `Non-canon map example. ${description}`,
    body: `## Location and extent\n\n${description}\n\nThis area is a non-canon map fixture.`,
    values: { "geographic-feature-kind": kind },
    links, aliases: [], media: [],
  };
}

const image = chartImage({ terrain: true });
const alt = "A 2400 by 1500 survey chart with a coastline, a lake, a wooded area, and a mountain range";

export const scaleSurveyArticles = sites.map(({ article }) => article);
export const scaleSurveyMap = { image, alt, pins: sites.map(({ pin }) => pin) };

const terrainArticles = [
  terrainArticle(sea, "Lantern Sea", "Sea", "Open water along the western edge of the survey chart.", ["demo-beacon-harbor"]),
  terrainArticle(lake, "Glassmere", "Inland lake", "A shallow enclosed lake north of the central woods."),
  terrainArticle(range, "Cinderback Range", "Mountain range", "A bent ridge across the north of the survey chart.", [pass.articleId]),
  terrainArticle(pass, "Needle Pass", "Mountain pass", "A narrow passage through the Cinderback Range.", [range.articleId]),
  terrainArticle(forest, "Silverwood", "Forest", "A broad wooded area between the lake and the southern channel.", [lake.articleId]),
];

function chartFixture(surveySettlements, raster = { image, alt }) {
  const [first, ...others] = surveySettlements;
  return {
    articles: [...surveySettlements.map(({ article }) => article), ...terrainArticles],
    map: {
      ...raster,
      pins: [
        { articleId: "sample-site-a", x: .35, y: .51, kind: "city" },
        { articleId: "sample-site-b", x: .66, y: .42, kind: "city" },
        first.pin,
        { articleId: "demo-beacon-harbor", x: .54, y: .86, kind: "capital" },
        ...others.map(({ pin }) => pin),
      ],
      areas: [region, charter, sea, lake, range, pass, forest],
    },
  };
}

// Keep examples from all five zoom tiers, plus two close capital/city pairs.
const readerSiteNumbers = new Set([1, 8, 13, 27, 31, 48, 53, 61, 67, 71, 87, 116]);
export const primaryMapFixture = chartFixture(settlements);
export const readerMapFixture = chartFixture(settlements.filter((_, index) => readerSiteNumbers.has(index + 1)), {
  image: chartImage({ terrain: false }),
  alt: "A 2400 by 1500 survey chart with a coastline and grid",
});
