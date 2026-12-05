'use strict';

const byId = (id) => document.getElementById(id);
const colors = {
  ink: '#141a2b', muted: '#494c58', grid: '#dbe5ed', blue: '#2945a6',
  paleBlue: '#aebce6', red: '#d9422a', box: '#ffad50', green: '#1d725b',
  paleGreen: '#c6eee0', white: '#fffdf7'
};
const radians = Math.PI / 180;
const number = (value, digits = 2) => (Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value)
  .toFixed(digits).replace('-', '−');

function line(ctx, x1, y1, x2, y2, color, width = 2) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function point(ctx, x, y, radius, fill, stroke = colors.ink) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
}

function arrow(ctx, x1, y1, x2, y2, color, width = 3) {
  const turn = Math.atan2(y2 - y1, x2 - x1);
  line(ctx, x1, y1, x2, y2, color, width);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 12 * Math.cos(turn - 0.55), y2 - 12 * Math.sin(turn - 0.55));
  ctx.lineTo(x2 - 12 * Math.cos(turn + 0.55), y2 - 12 * Math.sin(turn + 0.55));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function label(ctx, text, x, y, color = colors.ink, align = 'left') {
  ctx.font = '700 16px "Yu Gothic", Meiryo, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function createStage(id, draw) {
  const canvas = byId(id);
  const ctx = canvas.getContext('2d');
  function render() {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(box.width * ratio));
    const h = Math.max(1, Math.round(box.height * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(w / 448, 0, 0, h / 280, 0, 0);
    ctx.clearRect(0, 0, 448, 280);
    for (let x = 14; x < 448; x += 21) line(ctx, x, 0, x, 280, colors.grid, 1);
    for (let y = 14; y < 280; y += 21) line(ctx, 0, y, 448, y, colors.grid, 1);
    draw(ctx);
  }
  new ResizeObserver(render).observe(canvas);
  return render;
}

function initLever() {
  const distance = byId('lever-distance');
  const force = byId('lever-force');
  const render = createStage('lever-canvas', (ctx) => {
    const meters = Number(distance.value) / 100;
    const newtons = Number(force.value);
    const x = 70 + meters * 290;
    const y = 137;
    ctx.fillStyle = colors.paleBlue;
    ctx.strokeStyle = colors.blue;
    ctx.lineWidth = 3;
    ctx.fillRect(70, y - 12, 290, 24);
    ctx.strokeRect(70, y - 12, 290, 24);
    line(ctx, 70, 88, 70, 206, colors.ink, 6);
    point(ctx, 70, y, 12, colors.white);
    point(ctx, x, y, 6, colors.red, colors.red);
    arrow(ctx, x, y + 22 + newtons * 3, x, y + 8, colors.red);
    line(ctx, 70, 88, x, 88, colors.blue);
    line(ctx, x, 83, x, 94, colors.blue);
    line(ctx, 70, 83, 70, 94, colors.blue);
    label(ctx, `${number(meters)} m`, Math.max(100, (70 + x) / 2), 76, colors.blue, 'center');
    label(ctx, '蝶番', 48, 235);
    label(ctx, `${newtons} N`, Math.min(362, x + 17), y + 30, colors.red);
    label(ctx, '上から見たドア', 426, 32, colors.muted, 'right');
  });
  function update() {
    byId('lever-distance-value').textContent = `${number(distance.value / 100)} m`;
    byId('lever-force-value').textContent = `${force.value} N`;
    byId('lever-torque').textContent = `${number(distance.value / 100 * force.value)} N·m`;
    render();
  }
  distance.addEventListener('input', update);
  force.addEventListener('input', update);
  update();
}

function initRnea() {
  const steps = [
    ['準備', '動かしたい腕の姿勢、速度、加速度が決まったところ。', 0],
    ['行き · 肩', '土台の動きに肩の回転を加えて、上腕の速度と加速度を計算する。', 1],
    ['行き · ひじ', '肩から伝わる動きにひじの回転を加えて、前腕の速度と加速度を計算する。', 2],
    ['行き · 手先', '前腕から手先の動きが分かる。ここで折り返す。', 3],
    ['帰り · 手先', '箱を支えて動かす力や、箱や壁から受ける力を考える。', 3],
    ['帰り · ひじ', '手先から来た負担に前腕の分を足し、ひじに必要なトルクを出す。', 2],
    ['帰り · 肩', 'ひじ側から来た負担に上腕の分を足し、肩に必要なトルクを出す。', 1],
    ['完了', '肩とひじのトルクがそろった。モーターに求める力が分かる。', 0]
  ];
  const joints = [[58, 204], [151, 204], [237, 94], [358, 111]];
  const names = ['土台', '肩', 'ひじ', '手先'];
  let index = 0;
  const render = createStage('rnea-canvas', (ctx) => {
    const active = steps[index][2];
    const returning = index >= 4;
    const activeColor = returning ? colors.red : colors.blue;
    for (let i = 1; i < joints.length; i++) {
      line(ctx, ...joints[i - 1], ...joints[i], colors.ink, 18);
      line(ctx, ...joints[i - 1], ...joints[i], colors.paleBlue, 12);
    }
    joints.forEach(([x, y], i) => {
      if (i === active) point(ctx, x, y, 23, returning ? '#ffd2c7' : '#d7e0ff', activeColor);
      point(ctx, x, y, 12, i === active ? activeColor : colors.white);
      label(ctx, names[i], x, y + 43, colors.ink, 'center');
    });
    if (index > 0 && index < steps.length - 1) {
      const start = returning ? 398 : 48;
      const end = returning ? 48 : 398;
      arrow(ctx, start, 42, end, 42, activeColor);
      label(ctx, returning ? '必要な力を集める' : '動いた結果を伝える', 224, 29, activeColor, 'center');
    }
  });
  function update() {
    const [phase, explanation] = steps[index];
    byId('rnea-phase').textContent = phase;
    byId('rnea-note').textContent = explanation;
    byId('rnea-next').textContent = index === steps.length - 1 ? 'もう一度たどる' : '次の段階';
    render();
  }
  byId('rnea-next').addEventListener('click', () => {
    index = (index + 1) % steps.length;
    update();
  });
  byId('rnea-reset').addEventListener('click', () => {
    index = 0;
    update();
  });
  update();
}

// A point mass at the end of a massless link. Positive angle is counterclockwise.
const length = 0.6;
const gravity = 9.81;
const realMass = 1;
const inertia = realMass * length ** 2;
const holdingTorque = (angle, mass = realMass) => mass * gravity * length * Math.cos(angle);

function drawArm(ctx, angle, { x = 224, y = 137, arm = 101, gravityArrow = false } = {}) {
  const tipX = x + arm * Math.cos(angle);
  const tipY = y - arm * Math.sin(angle);
  ctx.setLineDash([6, 7]);
  line(ctx, x - 108, y, x + 125, y, colors.paleBlue);
  ctx.setLineDash([]);
  line(ctx, x, y, tipX, tipY, colors.ink, 21);
  line(ctx, x, y, tipX, tipY, colors.blue, 14);
  point(ctx, x, y, 17, colors.white);
  point(ctx, x, y, 6, colors.ink);
  ctx.fillStyle = colors.box;
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 2;
  ctx.fillRect(tipX - 17, tipY - 14, 34, 28);
  ctx.strokeRect(tipX - 17, tipY - 14, 34, 28);
  line(ctx, tipX, tipY - 13, tipX, tipY - 4, colors.ink, 2);
  if (gravityArrow) arrow(ctx, tipX + 30, tipY - 14, tipX + 30, tipY + 29, colors.red);
}

function initMotion() {
  const slider = byId('motion-input');
  const choices = document.querySelectorAll('input[name="direction"]');
  const play = byId('motion-play');
  const status = byId('motion-status');
  const readings = { forward: 0, inverse: 0 };
  let mode = 'forward';
  let frame = 0;
  let lastTime = 0;
  let elapsed = 0;
  let angle = 0;
  let speed = 0;
  let currentTorque = 0;
  const duration = 1.2;
  const stepSize = 1 / 360;

  const render = createStage('motion-canvas', (ctx) => {
    drawArm(ctx, angle);
    label(ctx, `角度  ${number(angle / radians, 1)}°`, 22, 33);
    label(ctx, `トルク  ${number(currentTorque)} N·m`, 22, 259, colors.blue);
    label(ctx, `${number(elapsed)} 秒`, 426, 259, colors.muted, 'right');
  });

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = elapsed = angle = speed = 0;
    play.textContent = '再生';
    const entered = Number(slider.value);
    const inverse = mode === 'inverse';
    currentTorque = inverse ? inertia * entered + holdingTorque(0) : entered;
    byId('motion-label').textContent = inverse ? '目標の角加速度' : 'モーターのトルク';
    byId('motion-answer-label').textContent = inverse ? '開始時に必要なトルク' : '最初の角加速度';
    byId('motion-input-value').textContent = `${number(entered, 1)} ${inverse ? 'rad/s²' : 'N·m'}`;
    byId('motion-answer').textContent = inverse
      ? `${number(currentTorque)} N·m`
      : `${number((currentTorque - holdingTorque(0)) / inertia)} rad/s²`;
    status.textContent = inverse
      ? '再生中は目標の加速度を保つよう、姿勢に合わせて必要なトルクを計算し直します。'
      : '再生中はトルクを一定にします。正の角加速度は、水平から腕を上に回す向きです。';
    render();
  }

  function tick(now) {
    const interval = lastTime ? Math.min((now - lastTime) / 1000, 0.035) : 0;
    lastTime = now;
    const cutoff = Math.min(elapsed + interval, duration);
    const entered = Number(slider.value);
    while (elapsed < cutoff) {
      const dt = Math.min(stepSize, cutoff - elapsed);
      currentTorque = mode === 'inverse' ? inertia * entered + holdingTorque(angle) : entered;
      const acceleration = (currentTorque - holdingTorque(angle)) / inertia;
      speed += dt * acceleration;
      angle += dt * speed;
      elapsed += dt;
    }
    render();
    if (elapsed < duration) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
      play.textContent = 'もう一度再生';
      status.textContent = `1.2秒後の角度は ${number(angle / radians, 1)}°。腕の回転範囲を制限しない、摩擦のないモデルです。`;
    }
  }

  choices.forEach((choice) => choice.addEventListener('change', () => {
    readings[mode] = Number(slider.value);
    mode = choice.value;
    slider.min = mode === 'inverse' ? '-6' : '-5';
    slider.max = mode === 'inverse' ? '6' : '12';
    slider.value = readings[mode];
    reset();
  }));
  slider.addEventListener('input', reset);
  byId('motion-stop').addEventListener('click', reset);
  play.addEventListener('click', () => {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      play.textContent = '続ける';
      return;
    }
    if (elapsed >= duration) reset();
    play.textContent = '一時停止';
    frame = requestAnimationFrame(tick);
  });
  reset();
}

function initGravity() {
  const angle = byId('gravity-angle');
  const estimate = byId('gravity-mass');
  const active = byId('gravity-on');
  let supplied = 0;
  let needed = 0;
  const render = createStage('gravity-canvas', (ctx) => {
    drawArm(ctx, angle.value * radians, { gravityArrow: true, y: 132, arm: 88 });
    label(ctx, '箱の質量  1.0 kg', 19, 28);
    label(ctx, '重力', 425, 28, colors.red, 'right');
    label(ctx, `重力に逆らうのに必要  ${number(needed)} N·m`, 19, 249, colors.red);
    label(ctx, `モーターが出す分  ${number(supplied)} N·m`, 19, 271, colors.blue);
  });
  function update() {
    const direction = Number(angle.value) * radians;
    needed = holdingTorque(direction);
    supplied = active.checked ? holdingTorque(direction, Number(estimate.value)) : 0;
    const balance = supplied - needed;
    byId('gravity-angle-value').textContent = `${angle.value}°`;
    byId('gravity-mass-value').textContent = `${number(Number(estimate.value), 1)} kg`;
    byId('gravity-result').textContent = `${number(balance)} N·m`;
    byId('gravity-status').textContent = Math.abs(balance) < 0.005
      ? (Math.abs(needed) < 0.005 ? '腕が真上・真下のとき、重力は回転軸まわりに腕を回しません。' : '重力のトルクとモーターのトルクがつり合う。')
      : (balance < 0 ? '支える力が足りず、今の姿勢から腕が下がり始めます。' : 'モーターの力が強く、今の姿勢から腕が上がり始めます。');
    render();
  }
  [angle, estimate].forEach((input) => input.addEventListener('input', update));
  active.addEventListener('change', update);
  update();
}

function initReading() {
  const progress = byId('progress-bar');
  function updateProgress() {
    const distance = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = `${distance > 0 ? 100 * window.scrollY / distance : 100}%`;
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  new ResizeObserver(updateProgress).observe(document.body);
  updateProgress();

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.24 });
  document.querySelectorAll('.scene').forEach((scene) => observer.observe(scene));

  document.querySelectorAll('.question').forEach((question) => {
    const choices = question.querySelectorAll('button');
    const feedback = question.querySelector('.feedback');
    choices.forEach((choice) => choice.addEventListener('click', () => {
      const correct = choice.dataset.correct === 'true';
      choices.forEach((button) => button.classList.remove('is-correct', 'is-incorrect'));
      choice.classList.add(correct ? 'is-correct' : 'is-incorrect');
      feedback.textContent = `${correct ? '正解！' : 'もう一度考えてみよう。'} ${feedback.dataset.explanation}`;
    }));
  });
}

initLever();
initRnea();
initMotion();
initGravity();
initReading();
