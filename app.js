(() => {
const $ = id => document.getElementById(id), C = CONFIG, B = document.body;
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

/* colours */
const paint = (c, a, v) => document.querySelectorAll("." + c).forEach(e => e.setAttribute(e.dataset.stroke ? "stroke" : a, v));
[["ms","fill",C.him.skin],["msS","stroke",C.him.skin],["ws","fill",C.her.skin],["wsS","stroke",C.her.skin]].forEach(x => paint(...x));
let wearing = "";
function wear(name) {
  if (name === wearing) return; wearing = name;
  const { him, her } = C.clothes[name], on = (id, v) => $(id).style.display = v ? "" : "none";
  [["mp","fill",him.top],["mpS","stroke",him.top],["mpd","fill",him.topShade],["mpdS","stroke",him.topShade],["mt","fill",him.legs],["mtS","stroke",him.legs],["mshoe","fill",him.shoes],
   ["wt","fill",her.top],["wtS","stroke",her.top],["wtdS","stroke",her.topShade],["wk","fill",her.skirt],["wkdS","stroke",her.skirtShade],["wb","fill",her.bag || "none"],["wbS","stroke",her.bag || "none"],["wshoe","fill",her.shoes]].forEach(x => paint(...x));
  on("fitPolo", him.style === "polo"); on("fitHood", him.style === "hoodie"); on("fitShirt", him.style === "shirt"); on("bag", her.bag); on("neckl", name === "dinner");
}

/* time: everything on screen is worked out from "ms left", so it can't drift */
const q = new URLSearchParams(location.search), rehearse = PREVIEW;
const lead = (Number(q.get("rehearse")) || 71) * 1000;
const realTarget = C.utcOffset ? Date.parse(`${C.year}-01-01T00:00:00${C.utcOffset}`) : new Date(C.year, 0, 1).getTime();
let target = rehearse ? Date.now() + lead : realTarget;
if (rehearse) { $("tools").style.display = "flex"; $("again").onclick = () => { target = Date.now() + lead; }; $("skip").onclick = () => { target = Date.now() + 14000; }; }

$("label").textContent = `Until ${C.year}`;
const cells = ["days","hours","minutes","seconds"].map(n => {
  const d = document.createElement("div"), b = document.createElement("span"), s = document.createElement("small");
  s.textContent = n; d.append(b, s); $("units").append(d); return b;
});

/* keep the screen awake while waiting */
const awake = () => { if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").catch(() => {}); };
awake(); document.addEventListener("visibilitychange", awake); document.addEventListener("click", awake);

/* helpers */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, p) => a + (b - a) * p;
const ease = p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
const at = (e, x, y, r = 0, s = "") => e.setAttribute("transform", `translate(${x} ${y}) rotate(${r}) ${s}`);
function limb(el, x1, y1, x2, y2, a, b, side) {          // two-bone arm/leg
  let dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, m = a + b - .5;
  if (d > m) { x2 = x1 + dx * m / d; y2 = y1 + dy * m / d; dx = x2 - x1; dy = y2 - y1; d = m; }
  const k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - k * k)) * side;
  const jx = x1 + dx / d * k + dy / d * h, jy = y1 + dy / d * k - dx / d * h;
  el.setAttribute("d", `M${x1} ${y1}L${jx} ${jy}L${x2} ${y2}`);
  return [x2, y2, x1, y1, jx, jy];
}
/* cloth over a limb: covers a..b of the upper bone (or lower bone if low) */
const seg = (id, L, a, b, low) => { const [x2, y2, x1, y1, jx, jy] = L, [px, py, qx, qy] = low ? [jx, jy, x2, y2] : [x1, y1, jx, jy];
  $(id).setAttribute("d", `M${mix(px, qx, a)} ${mix(py, qy, a)}L${mix(px, qx, b)} ${mix(py, qy, b)}`); };

/* clouds and street lamps */
const cloud = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-70 20 Q-74 0-50-2 Q-46-26-20-22 Q-4-44 20-28 Q44-34 48-8 Q74-8 70 20Z"/>`;
$("cloudFar").innerHTML = [...Array(10)].map((_, i) => cloud(-1000 + i * 260, 150 + (i * 67) % 190, .55 + (i % 3) * .15)).join("");
$("cloudNear").innerHTML = [...Array(10)].map((_, i) => cloud(-1500 + i * 390, 372 + (i * 31) % 40, 1.1 + (i % 3) * .3)).join("");
$("setWalk").innerHTML = [...Array(12)].map((_, i) => `<g transform="translate(${62 + (i - 4) * 420} 0)"><circle cx="0" cy="96" r="70" fill="url(#lampG)"/><path d="M0 392 V112" stroke="#1d1433" stroke-width="7"/><path d="M-12 392 H12 L7 376 H-7Z M-13 84 H13 L9 112 H-9Z M-16 84 L0 70 L16 84Z" fill="#1d1433"/><path d="M-9 87 H9 L6 109 H-6Z" fill="#ffe3a0"/></g>`).join("");

/* the rehearsal squeezes the hour into about a minute */
const QUICK = { plane: 70, hug: 62, eat: 51, walk: 39, stand: 25 }, table = f => Object.fromEntries(Object.keys(C.story).map(k => [k, { text: C.story[k].text, from: f(k) }]));
const quick = table(k => QUICK[k]), real = rehearse ? quick : table(k => C.story[k].from * 60);
let ST = real, playing = null, ended = -1e9;                  // playing = when the button was pressed
$("play").lastElementChild.textContent = C.story.night.button || "Play story";
$("play").onclick = () => { playing = performance.now(); };
const  walkEnd = () => ST.stand.from * 1000, SPEED = .058;
const sceneAt = rem => rem > ST.plane.from * 1000 ? "night" : rem > ST.hug.from * 1000 ? "plane" : rem > ST.eat.from * 1000 ? "hug" : rem > ST.walk.from * 1000 ? "eat" : rem > walkEnd() ? "walk" : "stand";
/* how far they still have to walk; eases to a stop */
const toGo = rem => { const x = rem - walkEnd() + 900; return x <= 0 ? 0 : x < 1800 ? SPEED * x * x / 3600 : SPEED * (x - 900); };
const STEP = 104, stepping = (phase, amp) => [Math.cos(phase) * 25 * amp, Math.max(0, -Math.sin(phase)) * 13 * amp];

const dogLoop = c => {
  const w = (a, b, d) => ease(clamp((c - a) / d)) * (1 - ease(clamp((c - b) / d))), around = w(6, 9.6, .5), go = w(10, 15, .9);
  const flip = -Math.cos(Math.PI * clamp((c - 10) / .5)) * Math.cos(Math.PI * clamp((c - 15.4) / .5));
  return { up: 1 - Math.max(around, go), turn: around * Math.sin((c - 6) / 4 * 6.283) * 1.15, go, moving: (c > 10 && c < 10.95) || (c > 15 && c < 15.95), lick: c > 11.3 && c < 14.7 ? 1 : 0, giggle: c > 11.5 && c < 15 ? 1 : 0, f: Math.abs(flip) < .12 ? .12 * (Math.sign(flip) || 1) : flip };
};
/* one set of numbers describes a pose; every scene fills it in */
function poseFor(scene, p, t, rem) {
  const br = calm ? 0 : Math.sin(t / 900) * 1.3, sway = calm ? 0 : Math.sin(t / 1300) * 2;
  const P = { hx: 208, hy: 242, lean: 0, headM: 1 + sway * .5, wx: 274, wy: 0, f: 1, headW: 2 + sway * .5, box: 0, sit: 0, br, sway, joyM: 0, joyW: 0, tears: 0, smile: 0, gasp: 0, hearts: -1, heartX: 266 };
  if (scene === "hug") {
    const u = ST.hug.from * 1000 - rem, k = 1 - (1 - clamp(u / 3300)) ** 1.6, g = ease(clamp((u - 2700) / 900)), amp = 1 - clamp((u - 2500) / 700);
    P.hx = mix(-50, 206, k); P.wx = mix(530, 264, k);
    const a = stepping(P.hx / STEP * 6.283, amp), b = stepping(P.hx / STEP * 6.283 + 3.1416, amp), c = stepping(-P.wx / STEP * 6.283, amp), d = stepping(-P.wx / STEP * 6.283 + 3.1416, amp);
    const rock = calm ? 0 : Math.sin(t / 620) * 2.2 * g;
    P.hy = 242 + 3 * amp; P.lean = mix(3, 5, g) + rock * .5;
    P.ff = [P.hx + 11 * (1 - amp) + a[0], 378 - a[1]]; P.bf = [P.hx - 9 * (1 - amp) + b[0], 378 - b[1]];
    P.wa = [8 * (1 - amp) - c[0], -14 - c[1]]; P.wb = [-8 * (1 - amp) - d[0], -14 - d[1]];
    const wave = calm ? 0 : Math.sin(t / 110) * 9;
    P.near = [mix(P.hx - 44, P.wx + 18, g), mix(296, 246, g)]; P.far = [mix(P.hx + 78, P.wx + 14, g), mix(186 + wave * .5, 214, g)];
    P.wn = [mix(24 + c[0] * .7, P.hx - P.wx + 6, g), mix(-116, -200, g)]; P.wf = [mix(-48 + wave, -44, g), mix(-240, -196, g)];
    P.headM = mix(2, 12, g) + rock; P.headW = mix(-2, 9, g) + rock; P.joyM = P.joyW = g > .6 ? 1 : 0; P.smile = 1; P.amp = amp; P.caseX = Math.min(P.hx - 58, 140);
    P.hearts = u - 3500; P.heartX = 236;
  } else if (scene === "night") {                       /* on a blanket on the sand, looking up */
    P.sit = 1; P.hx = 118; P.hy = 364 + br * .4; P.lean = -5; P.wx = 214; P.wy = 88; P.f = -1;
    P.ff = [190, 382]; P.bf = [180, 382]; P.wa = [-96, -102]; P.wb = [-88, -102];
    P.near = [80, 378]; P.far = [176, 338]; P.wn = [38, -140]; P.wf = [-46, -132]; P.armW = -1;
    P.headM = -10 + sway * .7; P.headW = 11 + sway * .7; const c = calm ? 1 : (t / 1000) % 18, d = dogLoop(c);
    P.dog = { x: mix(256, 260, d.go), y: mix(361, 346, d.go) + br * .5, s: .86, f: d.f, up: d.go, look: mix(-14 * d.up, 26, d.go), turn: d.turn, pitch: d.up + d.go * .5, lick: d.lick, lap: 1 };
    if (d.giggle) { P.joyW = 1; P.giggle = 1; P.headW += Math.sin(t / 160) * 1.5 - 4; P.hearts = (c - 11.5) * 1000; P.heartX = 238; P.heartTop = 205; P.heartA = clamp((15 - c) / .6); } P.wf = [-34, -150];
  } else if (scene === "eat") {
    const bite = o => { const c = ((t + o) % 3600) / 3600; return calm ? 0 : ease(clamp(c < .5 ? (c - .12) / .2 : (.8 - c) / .2)); }, m = bite(0), w = bite(1900);
    P.sit = 1; P.hx = 120; P.hy = 324 + br * .4; P.wx = 360; P.wy = 45; P.lean = 3;
    P.ff = [184, 379]; P.bf = [176, 379]; P.wa = [-60, -59]; P.wb = [-52, -59];
    P.near = [mix(178, 150, m), mix(268, 222, m)]; P.far = [176, 282];
    P.wn = [mix(-60, -13, w), mix(-168, -211, w)]; P.wf = [-54, -156];
    P.headM = 2 + sway * .6 - m * 3; P.headW = 2 + sway * .6; P.fork = [m, w]; P.joyM = m > .95 ? 1 : 0; P.joyW = w > .95 ? 1 : 0; P.smile = 1 - m; P.dog = { x: 341, y: 321 + br * .5, s: .72, f: 1, look: 2, lap: 1 };
  } else {
    const d = toGo(rem), amp = clamp(d / 34), ph = -d / STEP * 6.283, near = 1 - clamp(d / 70);
    const a = stepping(ph, amp), b = stepping(ph + 3.1416, amp), c = stepping(ph + .5, amp * .82), e = stepping(ph + 3.64, amp * .82);
    const sx = mix(190, 208, ease(near)), swx = mix(304, 284, ease(near)), kn = p;
    P.hx = mix(sx, 166, kn); P.hy = mix(242 + 3 * amp, 319, kn) + br * .4 * kn; P.wx = mix(swx, 352, ease(clamp(kn * 1.15))); P.lean = mix(amp * 2, 5, kn);
    const lift = Math.sin(kn * Math.PI) * 9;
    P.ff = [mix(sx + 13 * (1 - amp) + a[0], 233, kn), 378 - a[1] - lift]; P.bf = [mix(sx - 9 * (1 - amp) + b[0], 98, kn), mix(378 - b[1], 379, kn)]; P.bfr = 62 * kn;
    P.wa = [mix(8 * (1 - amp) - c[0], 8, kn), -14 - c[1]]; P.wb = [mix(-8 * (1 - amp) - e[0], -8, kn), -14 - e[1]];
    /* she faces the same way as him, then turns round when he steps back */
    const turn = -Math.cos(Math.PI * clamp((kn - .08) / .5)); P.f = Math.abs(turn) < .08 ? .08 : turn;
    const hp = ease(clamp((kn - .1) / .9)), hold = [(P.hx + P.wx) / 2 - 1, 256 + br], boxP = [259, 226 + br];
    P.near = [mix(P.hx - 16 - Math.cos(ph) * 24 * amp, boxP[0], hp), mix(P.hy + 6, boxP[1] + 5, hp)]; P.far = [mix(hold[0], boxP[0] + 1, hp), mix(hold[1], boxP[1] + 8, hp)];
    P.wn = [mix(Math.min(46, P.wx - hold[0]), 23, hp), mix(hold[1] - 392, -217 + br * .6, hp)]; P.wf = [mix(-23 + Math.cos(ph) * 14 * amp, -23, hp) - Math.sin(hp * Math.PI) * 30, mix(-112, -216 + br * .6, hp)];
    P.headM = mix(mix(1, -8, near), -13, kn) + sway * .5; P.headW = mix(mix(2, 11, near), -9, kn) + sway * .5;
    P.box = clamp((kn - .55) / .3); P.boxP = boxP; P.smile = kn > .5 ? 1 : 0; P.gasp = rem > 0 && kn > .5 ? 1 : 0; P.hearts = 3600 - rem;
    if (rem <= 0) { const j = clamp(-rem / 500); P.joyW = 1; P.tears = j * (calm ? 1 : .75 + .25 * Math.sin(t / 220)); P.wy = calm ? 0 : -Math.abs(Math.sin(t / 260)) * 5 * j; }
    P.dog = { x: mix(394, 420, kn), f: kn > .15 ? 1 : -1, up: ease(clamp((kn - .25) / .6)), look: kn > .15 ? 4 : -14 * near, trot: amp, ph };
    if (!calm && scene === "stand" && rem > 12000 && d === 0) {
      const c = 18 - ((rem - 12000) % 18000) / 1000, g = dogLoop(c), go = c < 13 ? ease(clamp((c - 10) / .95)) : 1 - ease(clamp((c - 15) / .95)), rise = ease(clamp((c - 10.95) / .4)) * (1 - ease(clamp((c - 14.6) / .4)));
      P.dog = { x: mix(394, 355, go), f: c > 10 && c < 15 ? 1 : -1, up: rise, look: mix(-14 * g.up, 20, rise), turn: g.turn, pitch: g.up + rise * .5, lick: g.lick, trot: g.moving ? 1 : 0, ph: t / 95 };
      P.wf = [mix(-23, -34, rise), mix(-112, -106, rise)];
      if (g.giggle) { P.joyW = 1; P.giggle = 1; P.headW += Math.sin(t / 160) * 1.5; }
    } else P.dog.pitch = near * (1 - kn);
    P.brow = kn; P.armW = -1; P.amp = amp;
  }
  return P;
}

function pose(p, t, rem) {
  const scene = sceneAt(rem), people = scene !== "plane", show = (id, on) => $(id).style.display = on ? "" : "none";
  for (const [id, on] of [["setPlane", scene === "plane"], ["setAir", scene === "hug"], ["setEat", scene === "eat"], ["front", scene === "eat"], ["dog", scene === "night" || scene === "eat" || scene === "walk" || scene === "stand"], ["setNight", scene === "night"], ["sky2", scene !== "hug" && scene !== "eat"], ["setWalk", scene === "walk" || scene === "stand"], ["case", scene === "hug"], ["him", people], ["her", people], ["mShadow", people], ["wShadow", people]]) show(id, on);
  let text = ST[scene].text; if (Array.isArray(text)) text = text[Math.min(text.length - 1, Math.floor(clamp((ST[scene].from * 1000 - rem) / (ST[scene].from * 1000 - 10000)) * text.length))]; if ($("cap").textContent !== text) $("cap").textContent = text;
  $("cut").style.opacity = Math.max(...[ST.plane.from, ST.hug.from, ST.eat.from, ST.walk.from].map(c => clamp(1.15 - Math.abs(rem - c * 1000) / 380)), playing === null ? 0 : clamp(1.15 - (rem - 12000) / 380), clamp(1.15 - (t - ended) / 380));
  const d = scene === "night" ? 0 : toGo(rem), unit = $("couple").clientHeight / 420 || innerHeight * .54 / 420;
  $("setWalk").setAttribute("transform", `translate(${d % 1680} 0)`); $("rail").style.backgroundPosition = `top, 0 88%, calc(50% + ${(d * unit).toFixed(1)}px) 0`;
  /* the moon keeps an eye on them; stars go by */
  if (scene !== "hug" && scene !== "eat") {
    const box = $("couple").getBoundingClientRect(), cx = box.left + box.width / 2, L = 240 - cx / unit, half = innerWidth / unit / 2, side = cx < innerWidth * .4, wide = !side && half > 620, glad = rem <= 0;
    const mx = side ? Math.max(L + 56, 12) : 240 + (wide ? Math.min(half - 130, 600) : half - 66), my = side ? 8 : scene === "plane" ? (wide ? -40 : 62) : wide ? -150 : innerHeight > innerWidth && innerHeight < innerWidth * 1.95 ? 16 : -46;
    at($("moon"), mx, my + (calm ? 0 : Math.sin(t / 1500) * 3), calm ? 8 : 8 + Math.sin(t / 2100) * 4, side ? "scale(-1 1)" : wide && scene !== "plane" ? "scale(1.25)" : "");
    $("moonOpen").setAttribute("opacity", glad || (t + 900) % 5200 < 150 ? 0 : 1); $("moonJoy").setAttribute("opacity", glad || (t + 900) % 5200 < 150 ? 1 : 0);
    $("moonPupil").setAttribute("transform", scene === "plane" ? "translate(-1 2)" : "translate(-1.5 2.5)");
    $("moonMouth").setAttribute("d", glad ? "M-13 9 Q-1 14 12 9 Q9 25-1 25 Q-11 25-13 9Z" : "M-12 10 Q-1 22 11 10"); $("moonMouth").setAttribute("fill", glad ? "#a8483f" : "none");
    const S = $("shoot"); if (!S.firstChild) S.innerHTML = '<path d="M-120-.6 L0-2.4 A2.4 2.4 0 0 1 0 2.4 L-120 .6Z" fill="url(#trail)"/>'.repeat(3);
    [...S.children].forEach((e, i) => {
      const T = 5400, c = t + i * 1900, k = Math.floor(c / T), u = (c % T) / 1000, rnd = n => { const v = Math.sin((k * 3 + i) * n) * 43758.5; return v - Math.floor(v); };
      const x = L + rnd(12.99) * half * 1.7, y = -40 - rnd(78.23) * (innerHeight / unit - 480) + (scene === "plane" ? 60 : 0), dir = 24 + rnd(37.7) * 14;
      at(e, x + u * 330 * Math.cos(dir / 57.3), y + u * 330 * Math.sin(dir / 57.3), dir); e.setAttribute("opacity", calm || u > 1 ? 0 : Math.sin(u * Math.PI));
    });
  }
  const P = poseFor(scene === "plane" ? "stand" : scene, scene === "plane" ? 0 : p, t, scene === "plane" ? 14000 : rem);
  if (scene === "plane") {
    P.smile = 1; P.headM = calm ? 0 : Math.sin(t / 1100) * 3;
    at($("plane"), 0, calm ? 0 : Math.sin(t / 1200) * 7, 0, ""); $("plane").setAttribute("transform", `rotate(${calm ? -3 : -3 + Math.sin(t / 1700) * 1.2} 240 240) translate(0 ${calm ? 0 : Math.sin(t / 1200) * 7})`);
    $("cloudFar").setAttribute("transform", `translate(${calm ? 0 : -(t * .03) % 780} 0)`); $("cloudNear").setAttribute("transform", `translate(${calm ? 0 : -(t * .11) % 1170} 0)`);
    $("beacon").setAttribute("opacity", t % 1100 < 260 ? 1 : .25);
  }
  wear(scene === "plane" || scene === "hug" ? "travel" : scene === "eat" ? "dinner" : "beach");
  /* him */
  const { hx, hy, br, sway } = P, r = P.lean * Math.PI / 180, loc = (x, y) => [hx + x * Math.cos(r) - y * Math.sin(r), hy + x * Math.sin(r) + y * Math.cos(r)];
  const [m1, m2] = P.sit ? [60, 52] : [67, 67];
  const f = limb($("frontLeg"), hx + 3, hy + 4, ...P.ff, m1, m2, 1), b = limb($("backLeg"), hx - 4, hy + 4, ...P.bf, m1, m2, 1);
  seg("frontShort", f, 0, .97); seg("backShort", b, 0, .93);
  const mine = C.clothes[wearing].him.style, longLegs = mine !== "polo", longArms = mine === "hoodie";
  const full = (id, L, e, on) => $(id).setAttribute("d", on ? `M${L[2]} ${L[3]}L${L[4]} ${L[5]}L${mix(L[4], L[0], e)} ${mix(L[5], L[1], e)}` : "");
  full("frontLong", f, 1.03, longLegs); full("backLong", b, 1.03, longLegs);
  const kr = (P.bfr || 0) / 62; at($("frontShoe"), f[0], f[1] + 6); at($("backShoe"), b[0] - 2 * kr, b[1] + 6 - 5 * kr, P.bfr || 0);
  at($("mTorso"), hx, hy, P.lean); $("mHead").setAttribute("transform", `rotate(${P.headM} 4 -115)`);
  const n = limb($("nearArmM"), ...loc(-14, -88), ...P.near, 57, 57, -1), fh = limb($("farArmM"), ...loc(12, -88), ...P.far, 52, 52, scene === "hug" && P.far[1] < 150 ? 1 : -1);
  seg("nearCapM", n, 0, .3); seg("nearSlvM", n, .1, C.clothes[wearing].him.style === "hoodie" ? .95 : .86); seg("nearHemM", n, .81, .87); seg("wrist", n, .8, .84, 1); seg("farSlvM", fh, 0, longArms ? 1 : .85);
  full("nearLong", n, .86, longArms); full("farLong", fh, .86, longArms); if (longArms) { $("nearHemM").setAttribute("d", ""); $("wrist").setAttribute("d", ""); seg("nearCuff", n, .78, .87, 1); } else $("nearCuff").setAttribute("d", "");
  at($("nearHand"), n[0], n[1] + 2); at($("farHand"), fh[0], fh[1]);
  /* her */
  at($("her"), P.wx, 392 + P.wy, 0, `scale(${P.f} 1)`);
  const [w1, w2] = P.sit ? [54, 52] : [39.2 + (P.amp || 0) * 1.3, 39.2 + (P.amp || 0) * 1.3], hipY = P.sit ? -112 : -92;
  const la = limb($("wLegA"), P.sit ? 0 : 8, hipY, ...P.wa, w1, w2, -1), lb = limb($("wLegB"), P.sit ? 2 : -8, hipY, ...P.wb, w1, w2, -1);
  at($("wShoeA"), la[0], la[1]); at($("wShoeB"), lb[0], lb[1]);
  $("wHead").setAttribute("transform", `rotate(${P.headW} 2 -215)`);
  $("wHairBack").setAttribute("transform", `rotate(${P.headW * .5 + sway * .6} 2 -215) translate(2 -213) scale(1.24) translate(-2 215)`);
  const gown = C.clothes[wearing].her.style === "dress";
  $("dress").setAttribute("d", gown && !P.sit ? `M-20-154 Q2-148 25-154 C33-134 ${42 + sway}-104 ${47 + sway * 1.6}-72 Q3-60 ${-41 + sway * 1.4}-72 C-38-104-28-134-20-154Z` : P.sit ? "M-20-154 Q2-148 25-154 C32-138 32-108 24-98 L-44-96 C-52-100-50-124-40-128 C-28-131-22-138-20-154Z" : `M-20-154 Q2-148 25-154 C32-138 ${34 + sway * .3}-116 ${35 + sway * .5}-86 Q3-78 ${-30 + sway * .3}-86 C-31-116-27-138-20-154Z`);
  $("fold").setAttribute("d", gown ? (P.sit ? "M-20-152 Q2-146 25-152" : `M-20-152 Q2-146 25-152 M-6-138 Q${-10 + sway}-104 ${-15 + sway * 1.4}-76 M13-138 Q${19 + sway}-104 ${22 + sway * 1.4}-76`) : P.sit ? "M-22-147 Q2-141 27-147" : "M-22-147 Q2-141 27-147 M-4-152 V-144 M12-152 V-144 M-1-143 V-84 M8-128 H25 V-104 H8Z M8-122 H25 M-23-128 Q-18-126-13-130");
  const wn = limb($("nearArmW"), 21, -189, ...P.wn, 37, 50, P.armW ?? 1), wf = limb($("farArmW"), -18, -189, ...P.wf, 36, 49, 1);
  const hand = (id, L) => at($(id), L[0], L[1], Math.atan2(L[1] - L[5], L[0] - L[4]) * 57.3); hand("nearHandW", wn); hand("farHandW", wf);
  seg("nearEdgeW", wn, .16, .78); seg("nearCapW", wn, 0, .3); seg("nearSlvW", wn, .1, .92); seg("nearHemW", wn, .87, .93); seg("farCapW", wf, 0, .3); seg("farSlvW", wf, .1, .92); seg("farHemW", wf, .87, .93);
  /* faces */
  const laugh = P.joyW && (!P.sit || P.giggle);
  $("wMouth").setAttribute("d", laugh ? "M-15-226 Q-5-223 5-227 Q3-213-5-213 Q-13-214-15-226Z" : P.gasp ? "M-10-223 Q-5-229 0-223 Q1-214-5-214 Q-11-214-10-223Z" : "M-13-225 Q-5-216 4-226");
  $("wMouth").setAttribute("fill", laugh ? "#fff" : P.gasp ? "#8e2f3b" : "none");
  $("mMouth").setAttribute("d", P.smile > .5 ? "M5-124 Q16-121.500 27-124.500 Q24-114.500 15.500-114.500 Q8-115 5-124Z" : "M7-123.500 Q16-121.500 25-124 Q21-117.500 15.500-117.500 Q10-118 7-123.500Z");
  $("mBrow").setAttribute("transform", `translate(0 ${-2.5 * (P.brow || 0)})`); $("wBrow").setAttribute("transform", `translate(0 ${P.gasp ? -4 : -1})`);
  $("wJoy").setAttribute("opacity", P.joyW); $("wEyes").setAttribute("opacity", 1 - P.joyW); $("mJoy").setAttribute("opacity", P.joyM); $("mEyes").setAttribute("opacity", 1 - P.joyM); $("wTears").setAttribute("opacity", P.tears);
  const blink = o => ((t + o) % 3900) < 130 ? .12 : 1, kb = blink(1700) * (P.gasp ? 1.12 : 1);
  $("mEyes").setAttribute("transform", `translate(0 ${-147 * (1 - blink(0))}) scale(1 ${blink(0)})`); $("wEyes").setAttribute("transform", `translate(0 ${-243 * (1 - kb)}) scale(1 ${kb})`);
  /* things */
  const o = P.box, tw = calm ? .8 : .65 + .35 * Math.sin(t / 170), bp = P.boxP || [0, 0];
  at($("box"), bp[0] + mix(-18, 6, o), bp[1] - 5, 0, `scale(${mix(.4, 1.12, o)})`); $("box").setAttribute("opacity", o);
  $("spark").setAttribute("opacity", tw * .9); $("ringGlow").setAttribute("opacity", .5 + tw * .4);
  if (P.caseX !== undefined) at($("case"), P.caseX, 392);
  if (P.fork) { const [x, y] = P.near, [X, Y] = [P.wx + P.wn[0], 392 + P.wy + P.wn[1]];
    $("forkM").setAttribute("d", `M${x} ${y} L${mix(x + 14, x - 8, P.fork[0])} ${mix(y - 8, y - 12, P.fork[0])}`); $("forkW").setAttribute("d", `M${X} ${Y} L${mix(X - 14, X + 8, P.fork[1])} ${mix(Y - 8, Y - 10, P.fork[1])}`);
    $("steam").setAttribute("transform", `translate(${sway} ${br * 2})`); }
  $("mShadow").setAttribute("cx", hx + 4); $("wShadow").setAttribute("cx", P.wx + 4);
  /* the dog */
  $("dogFace").setAttribute("transform", P.dog ? `translate(${((P.dog.turn || 0) * 6).toFixed(2)} ${(-3.5 * (P.dog.pitch || 0)).toFixed(2)})` : "");
  { const L = P.dog && P.dog.lick || 0, q = calm ? 1 : .35 + .65 * Math.abs(Math.sin(t / 150)); $("dogLick").setAttribute("opacity", L > .5 ? 1 : 0); $("dogLick").setAttribute("d", `M-3 15 Q${-13 * q - 3} ${19 - 3 * q} ${-26 * q - 3} ${15 - 13 * q}`); }
  if (P.dog) { const D = P.dog, u = D.up || 0, walk = D.trot > .06, wag = calm ? 0 : Math.sin(t / (u > .5 ? 60 : 210)) * (u > .5 ? 16 : 9), beg = calm ? 0 : Math.sin(t / 130) * (D.lick !== undefined ? 1.2 : 5) * u, k = D.s || .92;
    at($("dog"), D.x, D.y || 392, 0, `scale(${D.f * k} ${k})`); show("dogShade", !D.lap);
    show("dogSit", !walk); show("dogWalk", walk); show("dogHind", !walk && u > .05); show("shoeH", u <= .05); show("dogTongue", (u > .3 || walk) && !(D.lick > .5));
    $("dogAll").setAttribute("transform", walk ? `translate(0 ${-Math.abs(Math.sin(D.ph * 2)) * 2.5})` : `translate(${2 * u} ${-21 * u - Math.abs(beg) * .5}) rotate(${5 * u} 12 -6)`);
    at($("dogTail"), 0, 0, 0, `rotate(${wag} 22 -28)`);
    at($("dogHead"), walk ? -25 : -7, (walk ? -56 : -66 - 6 * u) + (calm ? 0 : Math.sin(t / 700) * .6), D.look + (calm ? 0 : Math.sin(t / 1600) * 3));
    const paw = (leg, foot, x0, y0, x, y) => { const h = Math.hypot(x - x0, y - y0), q = (h - 3) / h; $(leg).setAttribute("d", `M${x0} ${y0} L${mix(x0, x, q)} ${mix(y0, y, q)}`); at($(foot), x, y, Math.atan2(y - y0, x - x0) * 57.3 - 90); };
    paw("dogPawN", "shoeN", mix(-10, -14, u), -28, mix(-13, -47, u), mix(-4, -26 + beg, u)); paw("dogPawF", "shoeF", mix(-3, -8, u), mix(-29, -34, u), mix(-1, -50, u), mix(-4, -46 - beg, u));
    if (walk) [[-17, 0], [-6, 3.14], [14, 3.14], [25, 0]].forEach(([x, o], i) => { const c = D.ph * 2 + o, X = x - Math.cos(c) * 7, Y = -4 - Math.max(0, -Math.sin(c)) * 5; $("dogFeet").children[i].setAttribute("d", `M${x}-18 L${X} ${Y - 4}`); at($("dogShoes").children[i], X, Y); });
    const db = (t + 2600) % 4300 < 130 ? .12 : 1; $("dogEyes").setAttribute("transform", `translate(0 ${-2 * (1 - db)}) scale(1 ${db})`); }
  /* waves on the sand */
  $("rail").style.display = scene === "night" ? "none" : "";
  if (scene === "night") { const w = calm ? 0 : Math.sin(t / 1900) * 5, line = (y, k) => { let d = `M-2400 ${y}`; for (let x = -2400; x < 2900; x += 120) d += ` Q${x + 30} ${y - 7 * k} ${x + 60} ${y} T${x + 120} ${y}`; return d; };
    $("sand").setAttribute("d", line(346 + w, 1) + " V500 H-2400Z"); $("foam2").setAttribute("d", line(345 + w, 1)); $("foam1").setAttribute("d", line(334 - w * .5, .8)); }
  /* hearts */
  const since = P.hearts, H = $("hearts"); show("hearts", since > 0);
  if (!H.childNodes.length) for (let i = 0; i < 9; i++) {
    const e = document.createElementNS("http://www.w3.org/2000/svg", "path");
    e.setAttribute("d", "M0 6C-14-4-7-14 0-7C7-14 14-4 0 6Z"); e.setAttribute("fill", ["#ff7d8e","#ffcf6b","#ffb3b8"][i % 3]); H.append(e);
  }
  const top = scene === "hug" ? 80 : P.heartTop || 205, fadeA = P.heartA ?? 1;
  [...H.childNodes].forEach((e, i) => {
    const life = (since - i * 430) / 3900, u = life % 1;
    at(e, P.heartX + Math.sin(i * 2.4) * 22 + Math.sin(u * 7 + i) * 9, top - u * (scene === "hug" ? 90 : P.heartTop ? 110 : 200), Math.sin(u * 6 + i) * 14, `scale(${.7 + (i % 3) * .3})`);
    e.setAttribute("opacity", life < 0 ? 0 : Math.sin(u * Math.PI) * fadeA);
  });
}

/* sky */
const cv = $("cv"), g = cv.getContext("2d"); let W, H, stars, sparks = [], rockets = [], next = 0;
function size() {
  const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  stars = Array.from({ length: Math.round(W * H / 7000) }, () => [R() * W, R() * H * .58, .5 + R() * 1.2, R() * 6]);
}
addEventListener("resize", size); size();
const hues = ["#ffcf6b","#ff7d8e","#9fe3ff","#fff3dc","#c9a2ff"];
function burst(x, y) {
  const c = hues[Math.random() * 5 | 0], c2 = hues[Math.random() * 5 | 0], n = calm ? 24 : 96, v = Math.min(W, H) * .0055 + .8;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283, s = v * [1, .72, .42][i % 3] * (.88 + Math.random() * .24); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, c: i % 2 ? c : c2 }); }
}
function sky(t, dt, rem) {
  g.clearRect(0, 0, W, H); const k = dt / 16.7, hor = H - $("couple").getBoundingClientRect().height * .3;
  g.fillStyle = "#fff"; for (const [x, y, r, o] of stars) { g.globalAlpha = calm ? .7 : .5 + .4 * Math.sin(t / 900 + o); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  /* sea + far shore */
  const sea = g.createLinearGradient(0, hor, 0, H); sea.addColorStop(0, "#5b3a72"); sea.addColorStop(1, "#1a1c4a"); g.fillStyle = sea; g.fillRect(0, hor, W, H - hor);
  g.fillStyle = "#2a1f4d"; g.beginPath(); g.moveTo(0, hor);
  for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, hor - H * .022 * (1.4 + Math.sin(x / 130) + .6 * Math.sin(x / 47)));
  g.lineTo(W, hor); g.fill();
  for (let i = 0; i < W / 26; i++) { const x = i * 26 + (i * 37 % 19); g.fillStyle = "#ffd98a"; g.globalAlpha = .75; g.fillRect(x, hor - 5 - (i * 13 % 7), 2, 2); g.globalAlpha = .22; g.fillRect(x, hor + 3, 2, 10 + i * 7 % 16); }
  g.globalAlpha = 1;
  /* fireworks from midnight */
  if (rem <= 0 && t > next) {
    const first = rem > -600; next = t + (calm ? 1800 : first ? 160 : 380 + Math.random() * 500);
    const side = Math.random() < .5 ? Math.random() * .3 : .7 + Math.random() * .3;
    rockets.push({ x: W * side, y: hor, ty: H * (.1 + Math.random() * .32) });
  }
  rockets = rockets.filter(r => { r.y -= H * .017 * k; g.fillStyle = "#ffe9b8"; g.fillRect(r.x - 1, r.y, 2, 12); if (r.y <= r.ty) { burst(r.x, r.y); return false; } return true; });
  sparks = sparks.filter(s => { const px = s.x, py = s.y; s.vx *= .985 ** k; s.vy = s.vy * .985 ** k + .022 * k; s.x += s.vx * k; s.y += s.vy * k; s.l -= .0115 * k;
    if (s.l <= 0) return false; g.globalAlpha = s.l; g.strokeStyle = s.c; g.lineWidth = 2.8; g.beginPath(); g.moveTo(px - s.vx * 5, py - s.vy * 5); g.lineTo(s.x, s.y); g.stroke(); return true; });
  g.globalAlpha = 1;
}

/* words of the question */
const lines = [];
const words = [C.line1, C.line2].flatMap(line => {
  const l = document.createElement("span"); l.className = "l"; l._w = line.split(" ").map((w, i) => { const s = document.createElement("span"); s.textContent = w; if (i) l.append(" "); l.append(s); return s; });
  lines.push(l); return l._w;
});
let shown = "", last = performance.now();
function frame(now) {
  if (playing === null && target - Date.now() > 30000 && now - last < 30) return requestAnimationFrame(frame);
  const rem = target - Date.now(), secs = Math.ceil(rem / 1000), dt = Math.min(50, now - last); last = now;
  const fin = rem <= 10000, ask = rem <= 5000, done = rem <= 0;
  B.classList.toggle("final", fin); B.classList.toggle("ask", ask); B.classList.toggle("done", done);
  if (!fin) [secs / 86400 | 0, (secs / 3600 | 0) % 24, (secs / 60 | 0) % 60, secs % 60].forEach((v, i) => { const s = i ? String(v).padStart(2, "0") : String(v); if (cells[i].textContent !== s) cells[i].textContent = s; });
  const key = !fin ? "" : done ? `Happy New Year ${C.year}` : String(secs);
  if (key !== shown) { shown = key; const d = $("digit"); d.textContent = key; d.classList.remove("pop"); void d.offsetWidth; d.classList.add("pop"); }
  if (ask && !$("ask").firstChild) $("ask").append(...lines);
  if (!ask && $("ask").firstChild) { words.forEach(w => w.classList.remove("on")); $("ask").replaceChildren(); sparks = []; rockets = []; }
  if (ask) words.forEach((w, i) => w.classList.toggle("on", 5000 - rem > 250 + i * 330));
  /* the button's own little clock: runs the story, stops before the proposal, gives way to the real one at 11 pm */
  let show = rem; const waiting = rem > real.plane.from * 1000;
  if (playing !== null) { show = 70500 - (now - playing); if (show <= 12000 || !waiting) { playing = null; ended = now; show = rem; } }
  ST = playing === null ? real : quick;
  const btn = waiting && playing === null && !rehearse; $("play").classList.toggle("show", btn); $("cap").style.display = btn ? "none" : "";
  sky(now, dt, rem); pose(playing === null ? ease(clamp((5000 - rem) / 1200)) : 0, now, show);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();
