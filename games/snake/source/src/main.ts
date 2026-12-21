import Phaser from 'phaser';
import { SnakeScene } from './GameScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#06100b',
  pixelArt: true,
  roundPixels: true,
  input: {
    activePointers: 4
  },
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 480,
    height: 840
  },
  scene: [SnakeScene]
};

const game = new Phaser.Game(config);

declare global {
  interface Window {
    game?: Phaser.Game;
  }
}
window.game = game;
