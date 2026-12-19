import Phaser from 'phaser';

// Shared procedural textures. Safe to call from any scene — each texture is
// only generated once (guarded by `textures.exists`).
export function makeTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('player')) {
    const g = scene.make.graphics({ add: false });
    // little horned guy
    g.fillStyle(0xd9534f);
    g.fillTriangle(3, 10, 6, 0, 10, 9);
    g.fillTriangle(14, 9, 18, 0, 21, 10);
    g.fillStyle(0x7bd88f);
    g.fillRoundedRect(2, 7, 20, 25, 6);
    g.fillStyle(0xffffff);
    g.fillCircle(9, 17, 4);
    g.fillCircle(17, 17, 4);
    g.fillStyle(0x1c2030);
    g.fillCircle(10, 18, 2);
    g.fillCircle(18, 18, 2);
    g.generateTexture('player', 24, 32);
    g.destroy();
  }
  if (!scene.textures.exists('spike')) {
    const g = scene.make.graphics({ add: false });
    g.fillStyle(0xc9d1e0);
    g.fillTriangle(0, 24, 8, 0, 16, 24);
    g.fillStyle(0x8b93a8);
    g.fillTriangle(4, 24, 8, 8, 12, 24);
    g.generateTexture('spike', 16, 24);
    g.destroy();
  }
}