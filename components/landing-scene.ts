const TAU = 2 * Math.PI;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const mix = (start: number, end: number, progress: number) => start + (end - start) * progress;
const ease = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };
type Context = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Color = readonly [number, number, number];

function tint(from: Color, to: Color, amount: number) {
  return "rgb(" + from.map((channel, i) => Math.round(mix(channel, to[i], amount))).join(",") + ")";
}

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function line(ctx: Context, points: Point[], color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  points.slice(1).forEach(point => ctx.lineTo(...point));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function oval(ctx: Context, x: number, y: number, width: number, height: number, fill: string | CanvasGradient) {
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function cloudTexture(seed: number) {
  const texture = document.createElement("canvas");
  texture.width = 470;
  texture.height = 250;
  const ctx = texture.getContext("2d");
  if (!ctx) return texture;
  const random = seeded(seed);
  // Build one soft-edged silhouette, then colour it as a whole so the puffs share the same light.
  for (let i = 0; i < 34; i++) {
    const x = 45 + i / 33 * 380;
    const y = 160 - Math.sin(i / 33 * Math.PI) * (42 + random() * 32) + random() * 20;
    const radius = 22 + Math.sin(i / 33 * Math.PI) * 34 + random() * 21;
    const fade = ctx.createRadialGradient(x, y, radius * .48, x, y, radius);
    fade.addColorStop(0, "#fff");
    fade.addColorStop(.65, "#fff");
    fade.addColorStop(1, "#fff0");
    oval(ctx, x, y, radius, radius, fade);
  }
  ctx.globalCompositeOperation = "source-in";
  const light = ctx.createLinearGradient(135, 28, 245, 209);
  light.addColorStop(0, "#fff8df");
  light.addColorStop(.46, "#e8e9f3");
  light.addColorStop(1, "#909ec3");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 470, 250);
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 130; i++) {
    const x = random() * 470, y = 28 + random() * 182, radius = 5 + random() * 42;
    const tint = ctx.createRadialGradient(x, y, 0, x, y, radius);
    tint.addColorStop(0, y < 120 ? "#fff5d36a" : "#54689642");
    tint.addColorStop(1, "#fff0");
    oval(ctx, x, y, radius, radius, tint);
  }
  return texture;
}

function paintSky(ctx: Context, w: number, h: number, progress: number, time: number, clouds: HTMLCanvasElement[]) {
  const descent = ease(progress / 1.37);
  const rain = ease(progress - 1);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, tint([18, 37, 88], [17, 49, 55], descent));
  sky.addColorStop(.61, tint([53, 88, 151], [46, 99, 104], descent));
  sky.addColorStop(1, tint([150, 171, 193], [100, 143, 127], descent));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sunX = w * mix(.57, .75, descent), sunY = h * mix(.46, .23, descent) - progress * h * .11;
  const radius = Math.min(w * .26, h * .39) * (1 + progress * .38);
  const light = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, radius * 2.2);
  light.addColorStop(0, "#febf7455");
  light.addColorStop(.47, "#f9ba7335");
  light.addColorStop(1, "#f9ba7300");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = (1 - descent * .92) * .82;
  const disk = ctx.createRadialGradient(sunX - radius * .35, sunY - radius * .47, 0, sunX, sunY, radius);
  disk.addColorStop(0, "#ffeab3");
  disk.addColorStop(.72, "#e4ad65");
  disk.addColorStop(1, "#b77654");
  // Keep the edge of the sun legible around the title.
  oval(ctx, sunX + radius * .26, sunY - radius * .05, radius * .79, radius * .79, disk);
  ctx.globalAlpha = 1;
  const orbitWidth = Math.min(w * .46, h * .94);
  const orbitHeight = h * .22;
  const slope = -.16;
  const orbitFade = 1 - ease(progress / 1.02);
  ctx.save();
  ctx.translate(w * .5, h * .49 - progress * h * .58);
  ctx.rotate(slope);
  ctx.globalAlpha = orbitFade;
  for (const size of [1, .94]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, orbitWidth * size, orbitHeight * size, 0, 0, TAU);
    ctx.strokeStyle = size === 1 ? "#ffe5b9aa" : "#ffe5b94c";
    ctx.lineWidth = 1;
    ctx.setLineDash(size === 1 ? [] : [2, 8]);
    ctx.stroke();
  }
  ctx.restore();

  const specs = [
    { x: .02, y: .35, size: .46, depth: .7 },
    { x: .85, y: .43, size: .47, depth: .87 },
    { x: .2, y: .75, size: .65, depth: 1.22 },
    { x: .83, y: .86, size: .75, depth: 1.5 },
    { x: .26, y: .22, size: .23, depth: .42 },
  ];
  specs.forEach(({x, y, size, depth}, i) => {
    const drift = Math.sin(time * (.32 + i * .02) + i * 1.7) * 16;
    const width = Math.max(w * size, 175) * (1 + progress * .48);
    ctx.globalAlpha = (1 - ease((progress - .5) / 1.06)) * (.74 + i % 3 * .095);
    ctx.drawImage(clouds[i % clouds.length], x * w - width / 2 + drift, y * h - progress * h * depth, width, width * .53);
  });

  ctx.globalAlpha = orbitFade;
  const angle = time * .29 + progress * 2.1 + .2;
  const ox = orbitWidth * Math.cos(angle), oy = orbitHeight * Math.sin(angle);
  const x = w * .5 + ox * Math.cos(slope) - oy * Math.sin(slope);
  const y = h * .49 - progress * h * .58 + ox * Math.sin(slope) + oy * Math.cos(slope);
  const width = Math.max(106, w * .15);
  ctx.drawImage(clouds[1], x - width / 2, y - width * .27, width, width * .53);
  ctx.globalAlpha = 1;

  // A quiet atmospheric horizon keeps the residence grounded without a miniature island.
  const ground = ctx.createLinearGradient(0, h * .61, 0, h);
  ground.addColorStop(0, "#243b3a00");
  ground.addColorStop(1, "#182c2c");
  ctx.globalAlpha = descent;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
}

function drawCanopy(ctx: Context, w: number, h: number, progress: number, time: number, textBottom: number, image: HTMLImageElement) {
  if (!image.complete || !image.naturalWidth) return;
  const arrival = ease((progress - .32) / .55);
  if (!arrival) return;
  const wet = ease((progress - 1.12) / .66);
  const stacked = textBottom > 0;
  const inset = Math.min(30, Math.max(10, w * .018));
  const left = stacked ? inset : w * .405;
  const right = w - inset;
  const top = stacked ? textBottom + 12 : h * .16;
  const bottom = h - Math.max(40, h * .085);
  if (bottom <= top) return;
  const ratio = image.naturalWidth / image.naturalHeight;
  const iw = Math.min(right - left, (bottom - top) * ratio);
  const ih = iw / ratio;
  const x = (left + right - iw) / 2;
  const y = (top + bottom - ih) / 2 + (1 - arrival) * 24;
  ctx.save();
  ctx.globalAlpha = arrival;
  ctx.drawImage(image, x, y, iw, ih);

  // Flow follows the actual gutter, downpipe and inverter in the residence image.
  const point = (u: number, v: number): Point => [x + iw * u, y + ih * v];
  const waterPath: Point[] = [[.83,.265],[.81,.29],[.807,.49],[.814,.51],[.814,.56],[.891,.56],[.9,.58]].map(([u,v]) => point(u,v));
  const powerPath: Point[] = [[.53,.23],[.717,.27],[.717,.59],[.717,.66]].map(([u,v]) => point(u,v));
  const flow = (points: Point[], color: string, strength: number) => {
    if (strength <= 0) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.globalAlpha = arrival * strength;
    ctx.shadowBlur = 8;
    ctx.shadowColor = color;
    line(ctx, points, color + "35", 5);
    ctx.setLineDash([3, 11]);
    ctx.lineDashOffset = -time * 24 - progress * 60;
    line(ctx, points, color, 2);
    ctx.restore();
  };
  flow(powerPath, "#f9d48c", ease((progress - .7) / .23) * (1 - wet));
  flow(waterPath, "#a5e7e1", wet);

  // A restrained halo draws attention to the destination rather than repainting the equipment.
  if (wet > 0) {
    const [tx,ty] = point(.91,.71);
    const radius = iw * .085;
    const light = ctx.createRadialGradient(tx,ty,0,tx,ty,radius);
    light.addColorStop(0, "#8ad8d326");
    light.addColorStop(1, "#8ad8d300");
    ctx.globalAlpha = arrival * wet;
    oval(ctx,tx,ty,radius,radius,light);
  }
  ctx.restore();
}

function drawRain(ctx: Context, w: number, h: number, progress: number, time: number) {
  const rain = ease((progress - .52) / 1.34);
  if (!rain) return;
  const random = seeded(418);
  ctx.strokeStyle = "#d4f0e6";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const horizontal = random(), vertical = random(), speed = .31 + random() * .35;
    const y = ((vertical + time * speed + progress * .73) % 1) * (h + 60) - 40;
    const x = horizontal * (w + (h + 60) * .095) - y * .095;
    ctx.moveTo(x,y);
    ctx.lineTo(x-3,y+10 + speed*18);
  }
  ctx.globalAlpha = rain * .4;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function makeLandingScene(ctx: Context, imageUrl: string, onReady?: () => void) {
  const residence = new Image();
  residence.onload = () => onReady?.();
  residence.src = imageUrl;
  const clouds = [cloudTexture(84), cloudTexture(190), cloudTexture(203)];
  return (width: number, height: number, progress: number, time: number, textBottom = 0, showResidence = true) => {
    paintSky(ctx,width,height,progress,time,clouds);
    if (showResidence) drawCanopy(ctx,width,height,progress,time,textBottom,residence);
    drawRain(ctx,width,height,progress,time);
  };
}
