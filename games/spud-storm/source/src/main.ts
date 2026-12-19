import Phaser from 'phaser';
import { WORLD } from './config';
import { BootScene } from './scenes/BootScene';
import { DraftScene } from './scenes/DraftScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { MenuScene } from './scenes/MenuScene';
import { ShopScene } from './scenes/ShopScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0d0f16',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: WORLD.width,
    height: WORLD.height
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false
    }
  },
  scene: [BootScene, MenuScene, GameScene, HudScene, DraftScene, ShopScene, GameOverScene]
};

const game = new Phaser.Game(config);

// debug handle (devtools / automated checks)
declare global {
  interface Window { game?: Phaser.Game }
}
window.game = game;