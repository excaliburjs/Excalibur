import * as ex from '@excalibur';
import { TestUtils } from '../__util__/test-utils';

interface TestFrame {
  /** Each letter is a pixel: r(ed), g(reen), b(lue) or . for transparent */
  pixels: string;
  left: number;
  disposal: number;
}

/**
 * Builds a 1 pixel high gif, its frames can be smaller than the gif itself
 */
function createGif(width: number, frames: TestFrame[]): string {
  const colorTable = [0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255];
  const bytes = [...'GIF89a'].map((c) => c.charCodeAt(0));
  bytes.push(width, 0, 1, 0, 0b10000001, 0, 0, ...colorTable);
  for (const { pixels, left, disposal } of frames) {
    bytes.push(0x21, 0xf9, 4, (disposal << 2) | 1, 10, 0, 0, 0);
    bytes.push(0x2c, left, 0, 0, 0, pixels.length, 0, 1, 0, 0);
    // A clear code (4) before every pixel keeps all the LZW codes 3 bits long, 5 is the end
    const codes = [...pixels].flatMap((p) => [4, '.rgb'.indexOf(p)]).concat(5);
    const bits = codes.reduce((value, code, i) => value + code * 8 ** i, 0);
    const data = Array.from({ length: Math.ceil((codes.length * 3) / 8) }, (_, i) => Math.floor(bits / 256 ** i) % 256);
    bytes.push(2, data.length, ...data, 0);
  }
  bytes.push(0x3b);
  return URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/gif' }));
}

/**
 * Loads a 4 pixel wide gif and returns what each frame shows, in the letters of TestFrame
 */
async function loadFrames(frames: TestFrame[]): Promise<string[]> {
  const url = createGif(4, frames);
  const images = await new ex.Gif(url).load();
  URL.revokeObjectURL(url);
  return images.map(({ image }) => {
    const context = document.createElement('canvas').getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, 4, 1);
    return Array.from({ length: 4 }, (_, x) => (data[x * 4 + 3] ? 'rgb'[data.slice(x * 4, x * 4 + 3).indexOf(255)] : '.')).join('');
  });
}

describe('A Gif', () => {
  let engine: ex.Engine;
  let gif: ex.Gif;
  beforeEach(() => {
    engine = TestUtils.engine({
      width: 100,
      height: 100
    });

    gif = new ex.Gif('/src/spec/assets/images/gif-spec/sword.gif');
  });
  afterEach(() => {
    engine.stop();
    engine.dispose();
    engine = null as any;
  });

  it('should not be loaded by default (C6 regression)', () => {
    expect(gif.isLoaded).toBe(false);
  });

  it('should be loaded after load() completes (C6 regression)', async () => {
    expect(gif.isLoaded).toBe(false);
    await gif.load();
    expect(gif.isLoaded).toBe(true);
  });

  it('should parse gif files correctly', () =>
    new Promise<void>((done) => {
      gif.load().then(() => {
        expect(gif).not.toBeNull();
        expect(gif.readCheckBytes).toEqual([11, 3, 4, 11, 4]);
        done();
      });
    }));

  it('should draw on top of the previous frame when it has no disposal method', async () => {
    const frames = await loadFrames([
      { pixels: 'rrrr', left: 0, disposal: 0 },
      { pixels: 'g', left: 1, disposal: 0 },
      { pixels: 'b', left: 2, disposal: 0 }
    ]);

    expect(frames).toEqual(['rrrr', 'rgrr', 'rgbr']);
  });

  it('should use the disposal method of the previous frame, not of the one being drawn', async () => {
    const frames = await loadFrames([
      { pixels: 'rrrr', left: 0, disposal: 2 },
      { pixels: 'gg', left: 1, disposal: 1 },
      { pixels: 'b', left: 2, disposal: 2 }
    ]);

    expect(frames).toEqual(['rrrr', '.gg.', '.gb.']);
  });

  it('should only clear the area of the previous frame', async () => {
    const frames = await loadFrames([
      { pixels: 'rrrr', left: 0, disposal: 1 },
      { pixels: 'gg', left: 1, disposal: 2 },
      { pixels: 'b.', left: 2, disposal: 2 }
    ]);

    expect(frames).toEqual(['rrrr', 'rggr', 'r.br']);
  });

  it('should restore what was there before the previous frame', async () => {
    const frames = await loadFrames([
      { pixels: 'rrrr', left: 0, disposal: 1 },
      { pixels: 'gg', left: 0, disposal: 3 },
      { pixels: 'b', left: 3, disposal: 3 }
    ]);

    expect(frames).toEqual(['rrrr', 'ggrr', 'rrrb']);
  });

  describe('@visual', () => {
    it('should parse gifs that have lct & anim params', async () => {
      const sut = new ex.Gif('/src/spec/assets/images/gif-spec/loading-screen.gif');
      await sut.load();

      const sprite = sut.toSprite(20)!;
      expect(sut.isLoaded).toBe(true);

      sprite.draw(engine.graphicsContext, 0, 0);
      engine.graphicsContext.flush();

      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/gif-spec/loading-frame-20.png');
    });

    it('should parse gifs that have animations with sub frames', async () => {
      const sut = new ex.Gif('/src/spec/assets/images/gif-spec/stoplight.gif');
      await sut.load();
      expect(sut.isLoaded).toBe(true);

      const sprite2 = sut.toSprite(2)!;
      sprite2.draw(engine.graphicsContext, 0, 0);
      engine.graphicsContext.flush();

      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/gif-spec/stoplight-frame-3.png');

      const sprite1 = sut.toSprite(1)!;
      sprite1.draw(engine.graphicsContext, 0, 0);
      engine.graphicsContext.flush();

      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/gif-spec/stoplight-frame-2.png');

      const sprite0 = sut.toSprite(0)!;
      sprite0.draw(engine.graphicsContext, 0, 0);
      engine.graphicsContext.flush();

      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/gif-spec/stoplight-frame-1.png');
    });

    it('should load each frame', async () => {
      await gif.load();
      expect(gif).toBeDefined();

      const spriteFrame: ex.Sprite = gif.toSprite()!;
      expect(spriteFrame).toBeDefined();
      expect(spriteFrame.height).toBe(100);
      expect(spriteFrame.width).toBe(100);

      let sprite: ex.Sprite = gif.toSprite()!;
      expect(gif.isLoaded).toBe(true);
      sprite.draw(engine.graphicsContext, 0, 0);
      engine.graphicsContext.flush();

      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/gif-spec/frame1.png');
      engine.graphicsContext.backgroundColor = ex.Color.Transparent;
      engine.graphicsContext.clear();

      sprite = gif.toSprite(1)!;
      expect(gif.isLoaded).toBe(true);
      sprite.draw(engine.graphicsContext, 0, 0);
      engine.graphicsContext.flush();

      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/gif-spec/frame2.png');
    });

    it('should be read as a SpriteSheet', async () => {
      await gif.load();
      expect(gif).toBeDefined();
      const spriteSheet: ex.SpriteSheet = gif.toSpriteSheet()!;
      const sprite = spriteSheet.getSprite(0, 0);
      sprite.draw(engine.graphicsContext, 0, 0);
      engine.graphicsContext.flush();

      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/gif-spec/frame1.png');
    });

    it('should be read as an Animation', async () => {
      await gif.load();
      expect(gif).toBeDefined();
      const animation: ex.Animation = gif.toAnimation(500)!;

      expect(animation.frames.length).toBe(2);
      const frame2 = animation.frames[1];

      frame2.graphic!.draw(engine.graphicsContext, 0, 0);
      engine.graphicsContext.flush();

      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/gif-spec/frame2.png');
    });
  });
});
