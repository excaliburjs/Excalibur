import * as ex from '@excalibur';
import { TestUtils } from '../__util__/test-utils';

describe('A particle', () => {
  let engine: ex.Engine;
  let scene: ex.Scene;
  beforeEach(async () => {
    engine = TestUtils.engine(
      {
        width: 800,
        height: 200,
        backgroundColor: ex.Color.Black
      },
      []
    );
    scene = new ex.Scene();
    engine.addScene('root', scene);
    await TestUtils.runToReady(engine);
    const clock = engine.clock as ex.TestClock;
    clock.step(1);
  });
  afterEach(() => {
    engine.stop();
    engine.dispose();
    engine = null as any;
  });

  it('should have props set by the constructor', () => {
    const emitter = new ex.ParticleEmitter({
      pos: new ex.Vector(400, 100),
      width: 20,
      height: 30,
      isEmitting: true,
      particle: {
        minSpeed: 40,
        maxSpeed: 50,
        acc: ex.Vector.Zero.clone(),
        minAngle: 0,
        maxAngle: Math.PI / 2,
        life: 4,
        opacity: 0.5,
        fade: false,
        startSize: 1,
        endSize: 10,
        minSize: 1,
        maxSize: 3,
        beginColor: ex.Color.Red.clone(),
        endColor: ex.Color.Blue.clone(),
        graphic: undefined,
        angularVelocity: 3,
        randomRotation: false
      },
      emitRate: 3,
      emitterType: ex.EmitterType.Circle,
      radius: 20,
      random: new ex.Random(1337)
    });

    expect(emitter.pos.x).toBe(400);
    expect(emitter.pos.y).toBe(100);
    expect(emitter.width).toBe(20);
    expect(emitter.height).toBe(30);
    expect(emitter.isEmitting).toBe(true);
    expect(emitter.particle.minSpeed).toBe(40);
    expect(emitter.particle.maxSpeed).toBe(50);
    expect(emitter.acc.toString()).toBe(ex.Vector.Zero.clone().toString());
    expect(emitter.particle.minAngle).toBe(0);
    expect(emitter.particle.maxAngle).toBe(Math.PI / 2);
    expect(emitter.emitRate).toBe(3);
    expect(emitter.particle.life).toBe(4);
    expect(emitter.particle.opacity).toBe(0.5);
    expect(emitter.particle.fade).toBe(false);
    expect(emitter.particle.focus).toBe(undefined);
    expect(emitter.particle.focusAccel).toBe(undefined);
    expect(emitter.particle.startSize).toBe(1);
    expect(emitter.particle.endSize).toBe(10);
    expect(emitter.particle.minSize).toBe(1);
    expect(emitter.particle.maxSize).toBe(3);
    expect(emitter.particle.beginColor!.toString()).toBe(ex.Color.Red.clone().toString());
    expect(emitter.particle.endColor!.toString()).toBe(ex.Color.Blue.clone().toString());
    expect(emitter.particle.graphic).toBeUndefined();
    expect(emitter.emitterType).toBe(ex.EmitterType.Circle);
    expect(emitter.radius).toBe(20);
    expect(emitter.particle.angularVelocity).toBe(3);
    expect(emitter.particle.randomRotation).toBe(false);
    expect(emitter.random.seed).toBe(1337);
  });

  describe('@visual', () => {
    it('should emit particles', async () => {
      const emitter = new ex.ParticleEmitter({
        pos: new ex.Vector(400, 100),
        width: 20,
        height: 30,
        isEmitting: true,
        emitRate: 5,
        particle: {
          minSpeed: 100,
          maxSpeed: 200,
          acc: ex.Vector.Zero.clone(),
          minAngle: 0,
          maxAngle: Math.PI / 2,
          life: 4000,
          opacity: 0.5,
          fade: false,
          startSize: 30,
          endSize: 40,
          beginColor: ex.Color.Red.clone(),
          endColor: ex.Color.Blue.clone(),
          graphic: undefined,
          angularVelocity: 3,
          randomRotation: false
        },
        focus: undefined,
        focusAccel: undefined,
        emitterType: ex.EmitterType.Circle,
        radius: 20,
        random: new ex.Random(1337)
      });
      engine.backgroundColor = ex.Color.Transparent;
      engine.add(emitter);
      emitter.emitParticles(10);

      engine.currentScene.update(engine, 100);
      engine.currentScene.update(engine, 100);
      engine.currentScene.update(engine, 100);
      engine.currentScene.draw(engine.graphicsContext, 100);
      engine.graphicsContext.flush();
      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/particle-spec/Particles.png');
    });

    it('should clear particles', async () => {
      const emitter = new ex.ParticleEmitter({
        pos: new ex.Vector(400, 100),
        width: 20,
        height: 30,
        isEmitting: true,
        emitRate: 5,
        particle: {
          minSpeed: 100,
          maxSpeed: 200,
          acc: ex.Vector.Zero.clone(),
          minAngle: 0,
          maxAngle: Math.PI / 2,
          life: 4000,
          opacity: 0.5,
          fade: false,
          startSize: 30,
          endSize: 40,
          beginColor: ex.Color.Red.clone(),
          endColor: ex.Color.Blue.clone(),
          graphic: undefined,
          angularVelocity: 3,
          randomRotation: false
        },
        focus: undefined,
        focusAccel: undefined,
        emitterType: ex.EmitterType.Circle,
        radius: 20,
        random: new ex.Random(1337)
      });
      engine.backgroundColor = ex.Color.Transparent;
      engine.add(emitter);
      emitter.emitParticles(10);
      emitter.clearParticles();

      engine.currentScene.update(engine, 100);
      engine.currentScene.update(engine, 100);
      engine.currentScene.update(engine, 100);
      engine.currentScene.draw(engine.graphicsContext, 100);
      engine.graphicsContext.flush();
      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/particle-spec/clear.png');
    });

    it('can be parented', async () => {
      const emitter = new ex.ParticleEmitter({
        pos: new ex.Vector(0, 0),
        width: 20,
        height: 30,
        isEmitting: true,
        emitRate: 5,
        particle: {
          minSpeed: 100,
          maxSpeed: 200,
          acc: ex.Vector.Zero.clone(),
          minAngle: 0,
          maxAngle: Math.PI / 2,
          life: 4000,
          opacity: 0.5,
          fade: false,
          startSize: 30,
          endSize: 40,
          beginColor: ex.Color.Red.clone(),
          endColor: ex.Color.Blue.clone(),
          graphic: undefined,
          angularVelocity: 3,
          randomRotation: false
        },
        focus: undefined,
        focusAccel: undefined,
        emitterType: ex.EmitterType.Circle,
        radius: 20,
        random: new ex.Random(1337)
      });

      const parent = new ex.Actor({
        pos: ex.vec(100, 50),
        width: 10,
        height: 10
      });
      parent.addChild(emitter);

      engine.backgroundColor = ex.Color.Transparent;
      engine.add(emitter);

      emitter.emitParticles(20);
      engine.currentScene.update(engine, 100);
      engine.currentScene.update(engine, 100);
      engine.currentScene.update(engine, 100);
      engine.currentScene.draw(engine.graphicsContext, 100);
      engine.graphicsContext.flush();
      await expect(engine.canvas).toEqualImage('/src/spec/assets/images/particle-spec/parented.png');
    });
  });

  it('can set the particle transform to local making particles children of the emitter', () => {
    const emitter = new ex.ParticleEmitter({
      particle: {
        transform: ex.ParticleTransform.Local,
        minSpeed: 100,
        maxSpeed: 200,
        acc: ex.Vector.Zero.clone(),
        minAngle: 0,
        maxAngle: Math.PI / 2,
        life: 4000,
        fade: false,
        opacity: 0.5,
        startSize: 30,
        endSize: 40,
        beginColor: ex.Color.Red.clone(),
        endColor: ex.Color.Blue.clone(),
        graphic: undefined,
        angularVelocity: 3,
        randomRotation: false
      },
      pos: new ex.Vector(0, 0),
      width: 20,
      height: 30,
      isEmitting: true,
      emitRate: 5,
      focus: undefined,
      focusAccel: undefined,
      emitterType: ex.EmitterType.Circle,
      radius: 20,
      random: new ex.Random(1337)
    });
    engine.add(emitter);
    emitter.emitParticles(20);
    expect(emitter.children.length).toBe(20);
    expect(engine.currentScene.actors.length).toBe(1);
  });

  it('can set the particle transform to global adding particles directly to the scene', () => {
    const emitter = new ex.ParticleEmitter({
      particle: {
        transform: ex.ParticleTransform.Global,
        minSpeed: 100,
        maxSpeed: 200,
        acc: ex.Vector.Zero.clone(),
        minAngle: 0,
        maxAngle: Math.PI / 2,
        life: 4000,
        opacity: 0.5,
        fade: false,
        startSize: 30,
        endSize: 40,
        beginColor: ex.Color.Red.clone(),
        endColor: ex.Color.Blue.clone(),
        graphic: undefined,
        angularVelocity: 3,
        randomRotation: false
      },
      pos: new ex.Vector(0, 0),
      z: 5,
      width: 20,
      height: 30,
      isEmitting: true,
      emitRate: 5,
      focus: undefined,
      focusAccel: undefined,
      emitterType: ex.EmitterType.Circle,
      radius: 20,
      random: new ex.Random(1337)
    });
    engine.add(emitter);
    emitter.emitParticles(20);
    expect(emitter.children.length).toBe(0);
    expect(engine.currentScene.actors.length).toBe(1);
    expect(engine.currentScene.world.entityManager.entities.length).toBe(21);
    expect(
      engine.currentScene.world.entityManager.entities
        .filter((entity) => entity instanceof ex.Particle)
        .every((entity) => entity.transform.z === 5)
    ).toBeTruthy();
  });

  it('unparents local-space particles when processing dead particles', () => {
    const emitter = new ex.ParticleEmitter({
      particle: {
        transform: ex.ParticleTransform.Local,
        life: 100,
        minSpeed: 0,
        maxSpeed: 0
      },
      pos: new ex.Vector(0, 0),
      width: 10,
      height: 10,
      isEmitting: false,
      emitRate: 0,
      random: new ex.Random(1337)
    });
    engine.add(emitter);
    emitter.emitParticles(5);
    expect(emitter.children.length).toBe(5);

    // Manually add particles to deadParticles to simulate death
    const particles = [...emitter.children] as ex.Particle[];
    particles.forEach((p) => emitter.removeParticle(p));
    expect(emitter.deadParticles.length).toBe(5);
    expect(emitter.children.length).toBe(5); // still children until processed

    // Manually call update to process dead particles
    emitter.update(engine, 16);

    // Dead particles should be unparented after processing
    expect(emitter.children.length).toBe(0);
    expect(emitter.deadParticles.length).toBe(0);
  });

  it('does not double-return dead local particles to the pool', () => {
    const emitter = new ex.ParticleEmitter({
      particle: {
        transform: ex.ParticleTransform.Local,
        life: 100,
        minSpeed: 0,
        maxSpeed: 0
      },
      pos: new ex.Vector(0, 0),
      width: 10,
      height: 10,
      isEmitting: false,
      emitRate: 0,
      random: new ex.Random(1337)
    });
    engine.add(emitter);
    emitter.emitParticles(3);
    const initialPoolSize = (emitter as any)._particlePool._pool.length;

    // Manually simulate death
    const particles = [...emitter.children] as ex.Particle[];
    particles.forEach((p) => emitter.removeParticle(p));

    // Process dead particles
    emitter.update(engine, 16);

    // Pool should have exactly 3 more items (no duplicates)
    const finalPoolSize = (emitter as any)._particlePool._pool.length;
    expect(finalPoolSize - initialPoolSize).toBe(3);

    // Calling update again should not add more (deadParticles already cleared)
    emitter.update(engine, 16);
    expect((emitter as any)._particlePool._pool.length).toBe(finalPoolSize);
  });

  it('clearParticles properly unparents local particles', async () => {
    const emitter = new ex.ParticleEmitter({
      particle: {
        transform: ex.ParticleTransform.Local,
        life: 10000,
        minSpeed: 0,
        maxSpeed: 0
      },
      pos: new ex.Vector(0, 0),
      width: 10,
      height: 10,
      isEmitting: false,
      emitRate: 0,
      random: new ex.Random(1337)
    });
    engine.add(emitter);
    emitter.emitParticles(5);
    expect(emitter.children.length).toBe(5);

    emitter.clearParticles();

    // Step to process deferred removal
    const clock = engine.clock as ex.TestClock;
    clock.step(16);
    await Promise.resolve();

    expect(emitter.children.length).toBe(0);
  });

  it('same particle instance is never active in two slots after pool re-rent', () => {
    const emitter = new ex.ParticleEmitter({
      particle: {
        transform: ex.ParticleTransform.Local,
        life: 100,
        minSpeed: 0,
        maxSpeed: 0
      },
      pos: new ex.Vector(0, 0),
      width: 10,
      height: 10,
      isEmitting: false,
      emitRate: 0,
      random: new ex.Random(1337)
    });
    engine.add(emitter);

    // Emit particles that will die quickly
    emitter.emitParticles(3);

    // Manually simulate death and process
    const particles = [...emitter.children] as ex.Particle[];
    particles.forEach((p) => emitter.removeParticle(p));
    emitter.update(engine, 16);

    // Emit again - should get recycled instances
    emitter.emitParticles(3);
    const secondBatch = [...(emitter as any)._activeParticles];

    // No instance should appear twice in the active set
    const allActive = new Set(secondBatch);
    expect(allActive.size).toBe(secondBatch.length);
  });

  it('respects an explicit maxAngle of 0 instead of spraying in every direction', () => {
    const emitter = new ex.ParticleEmitter({
      particle: {
        transform: ex.ParticleTransform.Local,
        minSpeed: 100,
        maxSpeed: 100,
        minAngle: 0,
        maxAngle: 0
      },
      pos: new ex.Vector(0, 0),
      isEmitting: false,
      emitterType: ex.EmitterType.Rectangle,
      random: new ex.Random(1337)
    });
    engine.add(emitter);
    emitter.emitParticles(10);
    const particles = [...emitter.children] as ex.Particle[];
    expect(particles.length).toBe(10);
    for (const p of particles) {
      expect(p.motion.vel.x).toBeCloseTo(100);
      expect(p.motion.vel.y).toBeCloseTo(0);
    }
  });

  it('respects an explicit minSize of 0', () => {
    const emitter = new ex.ParticleEmitter({
      particle: {
        transform: ex.ParticleTransform.Local,
        minSize: 0,
        maxSize: 2
      },
      pos: new ex.Vector(0, 0),
      isEmitting: false,
      random: new ex.Random(1337)
    });
    engine.add(emitter);
    emitter.emitParticles(10);
    const particles = [...emitter.children] as ex.Particle[];
    expect(particles.length).toBe(10);
    for (const p of particles) {
      expect(p.size).toBeGreaterThanOrEqual(0);
      expect(p.size).toBeLessThan(2);
    }
  });
});
