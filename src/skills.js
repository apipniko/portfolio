// Balok keahlian yang bisa ditarik dan dilempar.
// Bangun ulang: npm i matter-js esbuild && npx esbuild src/skills.js --bundle --minify --format=iife --outfile=assets/skills.js
import Matter from 'matter-js';
const { Engine, Bodies, Body, Composite, Constraint } = Matter;

const STEP = 1000 / 120;

window.BrickPlay = function (wall, onChange) {
  const els = [...wall.querySelectorAll('.brick')];
  let engine, width, height, items = [], grab = null, last = 0, rest = 0, raf = 0, active = false;

  function start() {
    if (active) return;
    active = true; onChange(true);
    const r = wall.getBoundingClientRect(); ({ width, height } = r); rest = 0;
    engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
    engine.gravity.y = 1.3;
    const solid = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: .8 });
    Composite.add(engine.world, [solid(r.width / 2, r.height + 100, r.width + 800, 200), solid(-100, 0, 200, 4000), solid(r.width + 100, 0, 200, 4000), solid(r.width / 2, -Math.max(420, innerHeight * .7), r.width + 800, 200)]);
    items = els.map(el => {
      const b = el.getBoundingClientRect(), x = b.left - r.left + b.width / 2, y = b.top - r.top + b.height / 2;
      const body = Bodies.rectangle(x, y, b.width - 1, b.height - .5, { friction: .6, frictionStatic: .9, restitution: .12, density: .001, chamfer: { radius: 3 } });
      el.classList.add('loose');
      return { el, body, x, y };
    });
    Composite.add(engine.world, items.map(i => i.body));
    wall.classList.add('playing'); wake();
  }
  function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(step); } }
  function step(now) {
    // Langkah tetap: hasil sama di layar 60 Hz maupun 144 Hz
    rest += last ? Math.min(50, now - last) : 16; last = now;
    for (; rest >= STEP; rest -= STEP) Engine.update(engine, STEP);
    for (const { el, body, x, y } of items) {
      const v = Math.hypot(body.velocity.x, body.velocity.y); if (v > 45) Body.setVelocity(body, { x: body.velocity.x * 45 / v, y: body.velocity.y * 45 / v });
      const p = body.position;
      if (!(p.x > -60 && p.x < width + 60 && p.y < height + 60)) { Body.setPosition(body, { x: width / 2, y: -60 }); Body.setVelocity(body, { x: 0, y: 0 }); }
      el.style.transform = `translate(${body.position.x - x}px, ${body.position.y - y}px) rotate(${body.angle}rad)`;
    }
    raf = grab || items.some(i => !i.body.isSleeping) ? requestAnimationFrame(step) : 0;
  }
  const at = (e) => { const r = wall.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  wall.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.brick');
    if (!el || e.button || (!active && e.pointerType !== 'mouse')) return;
    e.preventDefault(); start();
    const p = at(e), body = items.find(i => i.el === el).body;
    const dx = p.x - body.position.x, dy = p.y - body.position.y;
    grab = Constraint.create({ pointA: p, bodyB: body, pointB: { x: dx, y: dy }, length: 0, stiffness: .12, damping: .12 });
    items.forEach(i => Matter.Sleeping.set(i.body, false));
    Composite.add(engine.world, grab); el.setPointerCapture(e.pointerId); el.classList.add('held'); wake();
    const move = (ev) => { grab && (grab.pointA = at(ev)); Matter.Sleeping.set(body, false); wake(); };
    const drop = () => {
      if (grab) Composite.remove(engine.world, grab); grab = null; el.classList.remove('held');
      el.removeEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.removeEventListener(n, drop);
    };
    el.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, drop);
  });

  // Tombol: lempar semua balok ke atas
  function toss() {
    start();
    items.forEach(({ body }, i) => { Matter.Sleeping.set(body, false); Body.setVelocity(body, { x: ((i * 37) % 17 - 8) * 1.1, y: -9 - (i * 53) % 9 }); Body.setAngularVelocity(body, ((i * 29) % 11 - 5) * .02); });
    wake();
  }
  function reset(instant) {
    if (!active) return;
    active = false; cancelAnimationFrame(raf); raf = 0; grab = null; Engine.clear(engine);
    wall.classList.remove('playing');
    items.forEach(({ el }, i) => {
      const from = el.style.transform; el.style.transform = '';
      if (!instant) el.animate([{ transform: from }, { transform: 'none' }], { duration: 520, delay: i * 18, easing: 'cubic-bezier(.3,.9,.3,1)', fill: 'backwards' });
    });
    items = []; onChange(false);
  }
  let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; reset(true); } });
  return { toss, reset, get active() { return active; } };
};
