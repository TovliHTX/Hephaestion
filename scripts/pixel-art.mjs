import { indexedPngDataUrl } from "./indexed-png.mjs";

const width = 36;
const height = 24;
const scale = 6;

function illustration(alt, caption, palette, draw) {
  const pixels = new Uint8Array(width * height);
  const rect = (x, y, w, h, color) => {
    for (let row = y; row < y + h; row++) {
      const left = row * width + x;
      pixels.fill(color, left, left + w);
    }
  };

  // Polygon edges are sampled at the center of each pixel for a crisp staircase.
  const shape = (color, points) => {
    for (let y = 0; y < height; y++) {
      const scan = y + .5;
      const intersections = [];
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 > scan) !== (y2 > scan)) {
          intersections.push(x1 + (scan - y1) * (x2 - x1) / (y2 - y1));
        }
      }
      intersections.sort((a, b) => a - b);
      for (let i = 0; i < intersections.length; i += 2) {
        const left = Math.ceil(intersections[i] - .5);
        const right = Math.ceil(intersections[i + 1] - .5);
        rect(left, y, right - left, 1, color);
      }
    }
  };
  draw(rect, shape);

  const stride = width * scale + 1;
  const scanlines = Buffer.alloc(stride * height * scale);
  for (let y = 0; y < height * scale; y++) {
    for (let x = 0; x < width * scale; x++) {
      scanlines[y * stride + x + 1] = pixels[Math.floor(y / scale) * width + Math.floor(x / scale)];
    }
  }
  const image = indexedPngDataUrl(width * scale, height * scale, Buffer.from(palette.join(""), "hex"), scanlines);
  return { image, alt, caption };
}

export const beaconHarborArt = illustration(
  "Pixel art of a stone lighthouse and rocky quay above a teal inlet at sunset.",
  "Beacon Harbor at dusk (non-canon pixel study).",
  ["8faba5", "d0b19a", "f0c783", "51847e", "37605e", "263c3b", "8d745f", "e5d3aa", "52484b", "fff1b7"],
  (rect, shape) => {
    rect(0, 8, 36, 6, 1);
    rect(26, 3, 5, 5, 2);
    rect(27, 2, 3, 7, 2);
    rect(0, 14, 36, 10, 3);
    rect(26, 16, 8, 1, 1);
    rect(24, 18, 6, 1, 0);
    rect(19, 21, 10, 1, 4);
    rect(29, 22, 7, 1, 0);
    shape(4, [[0, 15], [9, 14], [15, 16], [22, 17], [17, 19], [13, 22], [0, 24]]);
    shape(5, [[0, 18], [14, 17], [19, 18], [13, 21], [9, 24], [0, 24]]);
    rect(1, 18, 8, 1, 6);
    rect(4, 20, 4, 1, 4);
    shape(6, [[7, 18], [8, 8], [13, 8], [15, 17], [13, 19], [7, 19]]);
    shape(7, [[7, 18], [8, 8], [10, 8], [11, 18]]);
    rect(10, 12, 1, 2, 8);
    rect(6, 8, 8, 1, 8);
    rect(7, 5, 6, 3, 8);
    rect(8, 5, 4, 2, 9);
    rect(7, 4, 6, 1, 5);
    rect(9, 3, 2, 1, 5);
    rect(14, 6, 9, 1, 2);
  },
);

export const nightSurveyArt = illustration(
  "Pixel art of a small survey boat carrying an amber lamp under a moonlit sky.",
  "The Night Survey lamp aboard a small boat (non-canon pixel study).",
  ["172b43", "213b53", "334e62", "456f78", "adc8bb", "d58c49", "ffd382", "131f32", "865b52", "fff2bb"],
  (rect, shape) => {
    rect(0, 9, 36, 7, 1);
    rect(0, 15, 36, 9, 2);
    for (const [x, y] of [[4, 4], [10, 2], [15, 6], [31, 3], [33, 9]]) rect(x, y, 1, 1, 4);
    rect(25, 3, 4, 5, 4);
    rect(24, 4, 6, 3, 4);
    shape(7, [[0, 14], [7, 11], [11, 10], [14, 12], [21, 13], [26, 15], [0, 17]]);
    rect(24, 16, 8, 1, 3);
    rect(3, 20, 5, 1, 3);
    rect(25, 22, 9, 1, 3);
    rect(14, 22, 6, 1, 5);
    rect(17, 23, 4, 1, 8);
    shape(7, [[10, 17], [29, 17], [26, 20], [15, 21], [12, 19]]);
    rect(13, 18, 13, 1, 8);
    rect(22, 12, 2, 2, 7);
    rect(21, 14, 5, 4, 7);
    rect(19, 15, 3, 1, 7);
    rect(16, 12, 4, 4, 5);
    rect(17, 12, 2, 3, 6);
    rect(17, 13, 1, 1, 9);
    rect(16, 16, 4, 1, 8);
    rect(18, 21, 4, 1, 6);
  },
);

export const ionaValeArt = illustration(
  "Pixel portrait of a harbor surveyor in a dark teal coat holding an unfolded chart.",
  "Iona Vale with a survey chart (non-canon pixel study).",
  ["8ba79c", "b6b9a0", "456a62", "274945", "242f32", "a56849", "d89767", "f1bc85", "d9cba1", "9c8767"],
  (rect, shape) => {
    rect(0, 3, 36, 1, 1);
    rect(0, 7, 36, 1, 1);
    rect(0, 19, 36, 5, 2);
    shape(4, [[12, 15], [13, 6], [16, 3], [22, 3], [25, 6], [25, 14], [27, 18]]);
    shape(3, [[3, 24], [6, 19], [13, 16], [17, 14], [22, 14], [26, 17], [31, 19], [34, 24]]);
    rect(17, 13, 5, 4, 5);
    shape(6, [[15, 8], [19, 5], [23, 7], [24, 11], [21, 15], [18, 15], [15, 12]]);
    rect(16, 9, 3, 4, 7);
    rect(19, 11, 1, 1, 5);
    rect(17, 9, 1, 1, 4);
    rect(21, 9, 1, 1, 4);
    rect(19, 13, 3, 1, 5);
    shape(4, [[12, 10], [12, 6], [15, 3], [20, 3], [23, 5], [19, 7], [15, 7], [15, 13]]);
    shape(2, [[12, 16], [17, 16], [20, 18], [16, 20], [12, 19]]);
    shape(8, [[20, 17], [25, 18], [30, 17], [32, 23], [25, 24], [19, 23]]);
    rect(25, 19, 1, 4, 9);
    rect(21, 20, 3, 1, 9);
    rect(27, 21, 3, 1, 9);
    rect(18, 20, 2, 2, 6);
    rect(30, 22, 2, 2, 6);
  },
);
