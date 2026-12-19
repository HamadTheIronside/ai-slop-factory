import Phaser from 'phaser';
import { MenuScene } from './MenuScene';
import { LevelSelectScene } from './LevelSelectScene';
import { TrapScene } from './TrapScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#12141c',
  pixelArt: true,
  roundPixels: true,
  // Multi-touch: Phaser tracks only ONE touch pointer by default, so a
  // second simultaneous finger (e.g. JUMP while holding a direction)
  // would never register. Track three so move + jump + a spare all work.
  input: {
    activePointers: 3
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 540
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 1500 },
      debug: false
    }
  },
  scene: [MenuScene, LevelSelectScene, TrapScene]
};

const game = new Phaser.Game(config);

// debug handle (devtools / automated checks)
declare global {
  interface Window {
    game?: Phaser.Game;
  }
}
window.game = game;