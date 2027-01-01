import * as ex from 'excalibur';

const engine = new ex.Engine({
  canvasElementId: 'game',
  width: 600,
  height: 400,
  backgroundColor: ex.Color.fromHex('#1b1b2f')
});

// System font typewriter; layout stays stable
const typewriter = new ex.Text({
  text: 'Typewriter text in Excalibur!\nReveal one character at a time.',
  font: new ex.Font({ family: 'Consolas', size: 20, color: ex.Color.White }),
  visibleCharacters: 0
});
engine.add(
  new ex.Actor({
    pos: ex.vec(40, 40),
    anchor: ex.vec(0, 0),
    graphic: typewriter
  })
);

// Centered wrapped text doesn't jump while typing
const wrapped = new ex.Text({
  text: 'Long lines wrap at maxWidth and can be centered, the layout is computed from the full text up front.',
  font: new ex.Font({ size: 16, family: 'Arial', color: ex.Color.fromHex('#cfd2ff'), textAlign: ex.TextAlign.Center }),
  maxWidth: 300,
  visibleCharacters: 0
});
engine.add(
  new ex.Actor({
    pos: ex.vec(300, 140),
    anchor: ex.vec(0.5, 0),
    graphic: wrapped
  })
);

// Works with SpriteFont too
const spriteFontImage = new ex.ImageSource('../spritefont/spritefont.png');
const loader = new ex.Loader([spriteFontImage]);
engine.start(loader).then(() => {
  const spriteFontSheet = ex.SpriteSheet.fromImageSource({
    image: spriteFontImage,
    grid: { rows: 3, columns: 16, spriteWidth: 16, spriteHeight: 16 }
  });
  const spriteFont = new ex.SpriteFont({
    alphabet: '0123456789abcdefghijklmnopqrstuvwxyz,\'&."?- ',
    caseInsensitive: true,
    spriteSheet: spriteFontSheet,
    spacing: -6
  });
  const spriteTypewriter = new ex.Text({
    text: 'sprite fonts too!',
    font: spriteFont,
    visibleCharacters: 0
  });
  engine.add(
    new ex.Actor({
      pos: ex.vec(40, 280),
      anchor: ex.vec(0, 0),
      graphic: spriteTypewriter
    })
  );

  // Extra 20 pauses the reveal before looping
  const targets = [typewriter, wrapped, spriteTypewriter];
  let elapsed = 0;
  engine.on('preupdate', (evt) => {
    elapsed += evt.elapsed;
    const charsPerSecond = 20;
    for (const target of targets) {
      target.visibleCharacters = Math.floor((elapsed / 1000) * charsPerSecond) % (target.text.length + 20);
    }
  });
});
