// Bakes every texture the game uses. Everything is drawn with canvas
// primitives at load time — no external assets.
import Phaser from 'phaser';

type Scene = Phaser.Scene;

function tex(scene: Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  const ctx = t.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  t.refresh();
}

function eyes(ctx: CanvasRenderingContext2D, cx: number, cy: number, gap: number, r: number, pupil = '#1b1d2a'): void {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - gap, cy, r, 0, Math.PI * 2);
  ctx.arc(cx + gap, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pupil;
  ctx.beginPath();
  ctx.arc(cx - gap + r * 0.3, cy, r * 0.45, 0, Math.PI * 2);
  ctx.arc(cx + gap + r * 0.3, cy, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function blob(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function createAllTextures(scene: Scene): void {
  // Arena floor tile: dark slate with a subtle grid and speckles.
  tex(scene, 'tile', 64, 64, (ctx) => {
    ctx.fillStyle = '#181c2a';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#20263a';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 62, 62);
    ctx.fillStyle = '#1e2436';
    for (let i = 0; i < 14; i++) {
      ctx.fillRect((i * 37 + 11) % 60, (i * 53 + 7) % 60, 2, 2);
    }
  });

  // Player: a grumpy potato hero.
  tex(scene, 'player', 36, 40, (ctx) => {
    blob(ctx, 18, 21, 15, 17, '#c98d5a');
    blob(ctx, 18, 21, 15, 17, 'rgba(0,0,0,0)');
    // shading + spots
    ctx.fillStyle = '#a86f42';
    ctx.beginPath();
    ctx.ellipse(18, 26, 12, 10, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.ellipse(10, 14, 2.4, 1.6, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(26, 30, 2, 1.4, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24, 12, 1.8, 1.2, 0.2, 0, Math.PI * 2); ctx.fill();
    eyes(ctx, 18, 17, 6, 4.4);
    // determined brows
    ctx.strokeStyle = '#5d3d22';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(9, 10.5); ctx.lineTo(14.5, 12.5);
    ctx.moveTo(27, 10.5); ctx.lineTo(21.5, 12.5);
    ctx.stroke();
    // mouth
    ctx.strokeStyle = '#5d3d22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(13, 28); ctx.lineTo(23, 28);
    ctx.stroke();
  });

  // Enemies
  tex(scene, 'e_swarmer', 26, 26, (ctx) => {
    blob(ctx, 13, 13, 11, 10.5, '#ff5964');
    blob(ctx, 13, 16, 9, 7, '#d43f4d');
    eyes(ctx, 13, 11, 4.4, 3.2);
  });

  tex(scene, 'e_runner', 22, 22, (ctx) => {
    blob(ctx, 11, 11, 9, 8.5, '#ff9f43');
    blob(ctx, 11, 13.5, 7, 5.5, '#e07f22');
    eyes(ctx, 11, 9, 3.6, 2.8);
    // speed lines
    ctx.strokeStyle = 'rgba(255,159,67,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1, 6); ctx.lineTo(5, 6);
    ctx.moveTo(0, 14); ctx.lineTo(4, 14);
    ctx.stroke();
  });

  tex(scene, 'e_brute', 40, 40, (ctx) => {
    ctx.fillStyle = '#b02a37';
    ctx.beginPath();
    ctx.roundRect(3, 5, 34, 32, 9);
    ctx.fill();
    ctx.fillStyle = '#8c1f2b';
    ctx.beginPath();
    ctx.roundRect(6, 22, 28, 13, 6);
    ctx.fill();
    // angry eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(14, 16, 4.6, 0, Math.PI * 2);
    ctx.arc(26, 16, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1d2a';
    ctx.beginPath();
    ctx.arc(15, 17, 2.1, 0, Math.PI * 2);
    ctx.arc(27, 17, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d1119';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, 9); ctx.lineTo(17, 12.5);
    ctx.moveTo(32, 9); ctx.lineTo(23, 12.5);
    ctx.stroke();
  });

  tex(scene, 'e_spitter', 28, 28, (ctx) => {
    blob(ctx, 14, 14, 12, 11.5, '#9b5de5');
    blob(ctx, 14, 17.5, 9.5, 7.5, '#7b3fc7');
    // single big eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(14, 12, 5.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1d2a';
    ctx.beginPath(); ctx.arc(15, 12.5, 2.5, 0, Math.PI * 2); ctx.fill();
    // mouth
    ctx.fillStyle = '#4a1f8c';
    ctx.beginPath(); ctx.ellipse(14, 21, 4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  });

  tex(scene, 'e_boss', 84, 84, (ctx) => {
    blob(ctx, 42, 46, 36, 33, '#7a1e2b');
    blob(ctx, 42, 54, 30, 22, '#5d1119');
    // crown
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(24, 16); ctx.lineTo(28, 4); ctx.lineTo(34, 13);
    ctx.lineTo(42, 2); ctx.lineTo(50, 13); ctx.lineTo(56, 4);
    ctx.lineTo(60, 16);
    ctx.closePath();
    ctx.fill();
    // glowing eyes
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(32, 38, 7, 0, Math.PI * 2);
    ctx.arc(52, 38, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1d2a';
    ctx.beginPath();
    ctx.arc(34, 39, 3.2, 0, Math.PI * 2);
    ctx.arc(54, 39, 3.2, 0, Math.PI * 2);
    ctx.fill();
    // brows
    ctx.strokeStyle = '#3d0a10';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(20, 26); ctx.lineTo(36, 32);
    ctx.moveTo(64, 26); ctx.lineTo(48, 32);
    ctx.stroke();
    // grin
    ctx.strokeStyle = '#2a060a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(28, 60); ctx.quadraticCurveTo(42, 70, 56, 60);
    ctx.stroke();
  });

  // Projectiles
  tex(scene, 'bullet', 8, 8, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(4, 4, 3.4, 0, Math.PI * 2); ctx.fill();
  });

  tex(scene, 'ebullet', 10, 10, (ctx) => {
    ctx.fillStyle = '#ff7ad9';
    ctx.beginPath(); ctx.arc(5, 5, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffc2ec';
    ctx.beginPath(); ctx.arc(5, 5, 2, 0, Math.PI * 2); ctx.fill();
  });

  // Pickups
  tex(scene, 'material', 14, 14, (ctx) => {
    ctx.fillStyle = '#41d97e';
    ctx.beginPath();
    ctx.moveTo(7, 0); ctx.lineTo(14, 7); ctx.lineTo(7, 14); ctx.lineTo(0, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a5f3c8';
    ctx.beginPath();
    ctx.moveTo(7, 3); ctx.lineTo(11, 7); ctx.lineTo(7, 11); ctx.lineTo(3, 7);
    ctx.closePath();
    ctx.fill();
  });

  tex(scene, 'heart', 16, 16, (ctx) => {
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(8, 14.5);
    ctx.bezierCurveTo(1.5, 9.5, 1, 4.5, 4.5, 3);
    ctx.bezierCurveTo(6.8, 2, 8, 4, 8, 5);
    ctx.bezierCurveTo(8, 4, 9.2, 2, 11.5, 3);
    ctx.bezierCurveTo(15, 4.5, 14.5, 9.5, 8, 14.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(5.4, 5.6, 1.5, 2.1, -0.6, 0, Math.PI * 2); ctx.fill();
  });

  // Particle + shadow
  tex(scene, 'px', 4, 4, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 4);
  });

  tex(scene, 'shadow', 32, 12, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(16, 6, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}