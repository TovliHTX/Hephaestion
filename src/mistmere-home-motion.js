const WikiMistmereHomeMotion = (() => {
  // One motion pixel covers 4 × 4 pixels of the approved panorama.
  const width = 543;
  const height = 181;
  const loopSeconds = 48;
  const cityVeil = [
    { x: 156, y: 125, width: 79, depth: 7, phase: .15, cycles: 4 },
    { x: 216, y: 120, width: 59, depth: 6, phase: .56, cycles: 3 },
    { x: 349, y: 125, width: 81, depth: 6, phase: .91, cycles: 4 },
    { x: 404, y: 122, width: 73, depth: 7, phase: .71, cycles: 3 },
    { x: 472, y: 113, width: 73, depth: 7, phase: .33, cycles: 4 },
  ];
  const riverBanks = [
    { x: 122, y: 150, width: 122, depth: 14, phase: .42, cycles: 2 },
    { x: 320, y: 152, width: 149, depth: 15, phase: .58, cycles: 3 },
    { x: 205, y: 167, width: 261, depth: 11, phase: .13, cycles: 2 },
  ];
  const ripples = [
    { x: 96, y: 155, width: 15, phase: .48 },
    { x: 146, y: 163, width: 14, phase: .15 },
    { x: 176, y: 155, width: 17, phase: .73 },
    { x: 213, y: 157, width: 13, phase: .05, warm: true },
    { x: 229, y: 173, width: 22, phase: .46 },
    { x: 257, y: 159, width: 14, phase: .91, warm: true },
    { x: 293, y: 171, width: 18, phase: .31 },
    { x: 328, y: 172, width: 13, phase: .76, warm: true },
    { x: 350, y: 166, width: 21, phase: .58 },
    { x: 391, y: 157, width: 13, phase: .9 },
    { x: 417, y: 169, width: 11, phase: .18, warm: true },
    { x: 445, y: 173, width: 18, phase: .32 },
    { x: 471, y: 155, width: 13, phase: .63, warm: true },
    { x: 491, y: 174, width: 14, phase: .85 },
  ];
  const lamps = [
    { x: 448, y: 31, radius: 15, phase: .15, strength: .37, cycles: 4 }, // Beacon Tower
    { x: 392, y: 68, radius: 7, phase: .49, strength: .21, cycles: 3 }, // College court
    { x: 329, y: 91, radius: 7, phase: .64, strength: .24, cycles: 6 }, // Treasury Arcades
    { x: 363, y: 104, radius: 8, phase: .02, strength: .31, cycles: 4 }, // Causeway signal
    { x: 459, y: 91, radius: 7, phase: .78, strength: .27, cycles: 6 }, // Eastern signal
    { x: 207, y: 148, radius: 5, phase: .71, strength: .27, cycles: 8 },
    { x: 296, y: 148, radius: 5, phase: .42, strength: .27, cycles: 6 },
    { x: 391, y: 149, radius: 5, phase: .87, strength: .27, cycles: 4 },
    { x: 468, y: 149, radius: 5, phase: .26, strength: .27, cycles: 8 },
  ];

  function wave(turns) {
    return Math.sin(2 * Math.PI * turns);
  }

  function drawFog(context, bank, cycle, color, density, travel) {
    const phase = (cycle * bank.cycles + bank.phase) % 1;
    // The bank fades through zero as it crosses the end of its path.
    const drift = Math.round((phase - .5) * travel);
    const opacity = density * wave(phase / 2) ** 2;
    for (let row = 0; row < bank.depth; ++row) {
      const profile = wave((row + 1) / (2 * (bank.depth + 1)));
      const span = Math.round(bank.width * (.31 + .69 * profile));
      const curl = 6 * wave(row / bank.depth * .5 + phase);
      const left = bank.x + drift + Math.round((bank.width - span) * .55 + curl);
      const right = left + span;
      const ink = `rgba(${color}, ${opacity * profile ** 2})`;
      const gradient = context.createLinearGradient(left, 0, right, 0);
      gradient.addColorStop(0, `rgba(${color}, 0)`);
      gradient.addColorStop(.38, ink);
      gradient.addColorStop(.54, ink);
      gradient.addColorStop(1, `rgba(${color}, 0)`);
      context.fillStyle = gradient;
      context.fillRect(left, bank.y + row, span, 1);
    }
  }

  function drawRipple(context, ripple, cycle) {
    const phase = cycle * (ripple.warm ? 8 : 12) + ripple.phase;
    const strength = (.5 + .5 * wave(phase)) ** 2;
    const left = ripple.x + Math.round(wave(phase - .25) * 5);
    const span = Math.round(ripple.width * (.55 + .45 * strength));
    const gradient = context.createLinearGradient(left, 0, left + span, 0);
    const color = ripple.warm ? "236, 193, 115" : "126, 188, 188";
    gradient.addColorStop(0, `rgba(${color}, 0)`);
    gradient.addColorStop(.43, `rgba(${color}, ${.28 * strength})`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    context.fillStyle = gradient;
    context.fillRect(left, ripple.y, span, 1);
  }

  function drawLamp(context, lamp, cycle) {
    const { x, y, radius, phase, strength, cycles } = lamp;
    const brightness = .045 + strength * (.5 + .5 * wave(cycle * cycles + phase)) ** 2;
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, `rgba(255, 222, 160, ${brightness})`);
    glow.addColorStop(.46, `rgba(255, 212, 132, ${brightness * .58})`);
    glow.addColorStop(1, "rgba(255, 212, 132, 0)");
    context.fillStyle = glow;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function drawBirds(context, seconds) {
    const age = seconds - 6;
    const life = age / 3.5;
    if (life <= 0 || life >= 1) return;
    const opacity = .82 * wave(life / 2);
    context.fillStyle = `rgba(11, 29, 37, ${opacity})`;
    for (const [offsetX, offsetY, phase] of [[0, 0, 0], [-12, 4, .38]]) {
      const x = 280 + offsetX + Math.round(life * 64);
      const y = 37 + offsetY - Math.round(3 * wave(life / 2));
      const wing = Math.round(wave(age * 1.22 + phase));
      context.fillRect(x, y, 2, 1);
      context.fillRect(x - 2, y - wing, 2, 1);
      context.fillRect(x + 2, y - wing, 2, 1);
    }
  }

  function drawWake(context, seconds) {
    const life = (seconds - 27) / 4.5;
    if (life <= 0 || life >= 1) return;
    const x = 403 + Math.round(4 * life);
    for (const [delay, y] of [[0, 157], [.2, 158], [.39, 159]]) {
      const spread = (life - delay) / (1 - delay);
      if (spread <= 0) continue;
      const radius = 1 + Math.round(7 * spread);
      const opacity = .29 * wave(spread / 2) * (1 - life);
      context.fillStyle = `rgba(181, 217, 209, ${opacity})`;
      context.fillRect(x - radius, y, 2, 1);
      context.fillRect(x + radius - 1, y, 2, 1);
      context.fillRect(x - 1, y + 1, 3, 1);
    }
  }

  function create(source) {
    const artwork = document.createElement("div");
    artwork.classList.add("mistmere-home-art");
    const image = document.createElement("img");
    image.alt = "";
    image.src = source;
    const overlay = document.createElement("canvas");
    overlay.width = width;
    overlay.height = height;
    const context = overlay.getContext("2d");
    artwork.append(image, overlay);

    function paint(seconds, reducedMotion) {
      if (!context) return;
      context.clearRect(0, 0, width, height);
      if (reducedMotion) return;
      const cycle = seconds / loopSeconds;
      drawBirds(context, seconds);
      for (const ripple of ripples) drawRipple(context, ripple, cycle);
      drawWake(context, seconds);
      for (const bank of cityVeil) drawFog(context, bank, cycle, "178, 215, 208", .16, 42);
      for (const bank of riverBanks) drawFog(context, bank, cycle, "169, 206, 203", .38, 60);
      for (const lamp of lamps) drawLamp(context, lamp, cycle);
    }

    return { artwork, paint, loopSeconds };
  }

  return { create };
})();
