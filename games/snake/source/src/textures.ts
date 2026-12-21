import Phaser from 'phaser';
import { INK_HEX, LCD_HEX } from './constants';

// Procedural pixel-art textures, baked once and reused everywhere.
// Named keys also give the repo's asset extractor something meaningful to show.
export function makeTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('food')) {
    const g = scene.make.graphics({ add: false });
    // chunky pixel apple in the LCD ink colour
    g.fillStyle(INK_HEX, 1);
    g.fillRect(8, 1, 2, 4); // stem
    g.fillRect(10, 2, 3, 2); // leaf
    g.fillRect(4, 4, 8, 1);
    g.fillRect(3, 5, 10, 6);
    g.fillRect(4, 11, 8, 1);
    g.fillRect(5, 12, 6, 1);
    g.fillRect(6, 13, 4, 1);
    // a couple of LCD-coloured pixels give it that 1-bit shine
    g.fillStyle(LCD_HEX, 1);
    g.fillRect(5, 6, 2, 2);
    g.fillRect(9, 10, 1, 1);
    g.generateTexture('food', 16, 16);
    g.destroy();
  }

  if (!scene.textures.exists('px')) {
    const g = scene.make.graphics({ add: false });
    g.fillStyle(INK_HEX, 1);
    g.fillRect(0, 0, 3, 3);
    g.generateTexture('px', 3, 3);
    g.destroy();
  }

  const arrows: { key: string; points: [number, number, number, number, number, number] }[] = [
    { key: 'arrow_up', points: [12, 5, 4, 18, 20, 18] },
    { key: 'arrow_down', points: [12, 19, 4, 6, 20, 6] },
    { key: 'arrow_left', points: [5, 12, 18, 4, 18, 20] },
    { key: 'arrow_right', points: [19, 12, 6, 4, 6, 20] }
  ];
  for (const arrow of arrows) {
    if (scene.textures.exists(arrow.key)) continue;
    const g = scene.make.graphics({ add: false });
    g.fillStyle(LCD_HEX, 1);
    g.fillTriangle(...arrow.points);
    g.generateTexture(arrow.key, 24, 24);
    g.destroy();
  }
}
