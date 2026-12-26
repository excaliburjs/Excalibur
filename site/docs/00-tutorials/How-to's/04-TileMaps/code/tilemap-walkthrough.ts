import * as ex from 'excalibur';

const TILE_SIZE = 32;
const COLUMNS = 12;
const ROWS = 8;
const MAP_POSITION = ex.vec(128, 112);

const game = new ex.Engine({
  canvasElementId: 'preview-canvas',
  displayMode: ex.DisplayMode.Fixed,
  width: 640,
  height: 480,
  pixelArt: true,
  backgroundColor: ex.Color.fromHex('#263238')
});

const tilemap = new ex.TileMap({
  pos: MAP_POSITION,
  columns: COLUMNS,
  rows: ROWS,
  tileWidth: TILE_SIZE,
  tileHeight: TILE_SIZE
});

const grassGraphic = new ex.Rectangle({
  width: TILE_SIZE,
  height: TILE_SIZE,
  color: ex.Color.fromHex('#6b9f4a')
});
const pathGraphic = new ex.Rectangle({
  width: TILE_SIZE,
  height: TILE_SIZE,
  color: ex.Color.fromHex('#b68a58')
});
const waterGraphic = new ex.Rectangle({
  width: TILE_SIZE,
  height: TILE_SIZE,
  color: ex.Color.fromHex('#438ca8')
});

for (const tile of tilemap.tiles) {
  tile.addGraphic(grassGraphic);
  tile.data.set('terrain', 'grass');

  if (tile.x === 5 || tile.y === 3) {
    tile.addGraphic(pathGraphic);
    tile.data.set('terrain', 'path');
  }

  if (tile.x >= 8 && tile.x <= 10 && tile.y >= 5 && tile.y <= 6) {
    tile.clearGraphics();
    tile.addGraphic(waterGraphic);
    tile.isSolid = true;
    tile.data.set('terrain', 'water');
  }
}

class Player extends ex.Actor {
  private readonly speed = 120;

  constructor() {
    super({
      pos: MAP_POSITION.add(ex.vec(2.5 * TILE_SIZE, 3.5 * TILE_SIZE)),
      width: 20,
      height: 20,
      color: ex.Color.fromHex('#f2c14e'),
      collisionType: ex.CollisionType.Active,
      z: 1
    });
  }

  override onPreUpdate(engine: ex.Engine): void {
    const velocity = ex.vec(0, 0);

    if (engine.input.keyboard.isHeld(ex.Keys.W)) {
      velocity.y = -this.speed;
    }
    if (engine.input.keyboard.isHeld(ex.Keys.S)) {
      velocity.y = this.speed;
    }
    if (engine.input.keyboard.isHeld(ex.Keys.A)) {
      velocity.x = -this.speed;
    }
    if (engine.input.keyboard.isHeld(ex.Keys.D)) {
      velocity.x = this.speed;
    }

    this.vel = velocity;
  }
}

game.add(tilemap);
game.add(new Player());

game.input.pointers.primary.on('down', (event) => {
  const tile = tilemap.getTileByPoint(event.worldPos);

  if (tile) {
    console.log(`Tile (${tile.x}, ${tile.y}): ${tile.data.get('terrain')}`);
  }
});

game.start();
