import * as ex from '@excalibur';
import { TestUtils } from '../__util__/test-utils';
import { getDefaultPhysicsConfig } from '../../engine/collision/physics-config';

describe('A Collision', () => {
  let actor1: ex.Actor = null as any;
  let actor2: ex.Actor = null as any;
  let engine: ex.Engine = null as any;
  let clock: ex.TestClock = null as any;

  beforeEach(async () => {
    engine = TestUtils.engine({
      width: 600,
      height: 400,
      physics: {
        solver: ex.SolverStrategy.Arcade
      }
    });
    clock = engine.clock = engine.clock.toTestClock();

    actor1 = new ex.Actor({ x: 0, y: 0, width: 10, height: 10 });
    actor2 = new ex.Actor({ x: 5, y: 5, width: 10, height: 10 });
    actor1.body.collisionType = ex.CollisionType.Active;
    actor2.body.collisionType = ex.CollisionType.Active;

    await engine.start();
    engine.add(actor1);
    engine.add(actor2);
  });

  afterEach(() => {
    engine.stop();
    engine.dispose();
    engine = null as any;
    actor1 = null as any;
    actor2 = null as any;
  });

  it('should throw one event for each actor participating', () => {
    let actor1Collision = 0;
    let actor2Collision = 0;
    actor1.on('precollision', (e: ex.PreCollisionEvent) => {
      e.other.owner!.kill();
      actor1Collision++;
    });

    actor2.on('precollision', (e: ex.PreCollisionEvent) => {
      actor2Collision++;
    });

    clock.run(1, 100);

    expect(actor1Collision).toBe(1);
    expect(actor2Collision).toBe(1);
  });

  it('order of actors collision should not matter when an Active and Active Collision', () => {
    const collisionTree = new ex.DynamicTreeCollisionProcessor({
      ...getDefaultPhysicsConfig()
    });

    actor1.body.collisionType = ex.CollisionType.Active;
    actor2.body.collisionType = ex.CollisionType.Active;
    collisionTree.track(actor1.collider.get()!);
    collisionTree.track(actor2.collider.get()!);

    let pairs = collisionTree.broadphase([actor1.collider.get()!, actor2.collider.get()!], 16);

    expect(pairs.length).toBe(1);

    pairs = collisionTree.broadphase([actor2.collider.get()!, actor1.collider.get()!], 16);

    expect(pairs.length).toBe(1);
  });

  it('order of actors collision should not matter when an Active and Passive Collision', () => {
    const collisionTree = new ex.DynamicTreeCollisionProcessor({
      ...getDefaultPhysicsConfig()
    });

    actor1.body.collisionType = ex.CollisionType.Active;
    actor2.body.collisionType = ex.CollisionType.Passive;
    collisionTree.track(actor1.collider.get()!);
    collisionTree.track(actor2.collider.get()!);

    let pairs = collisionTree.broadphase([actor1.collider.get()!, actor2.collider.get()!], 200);

    expect(pairs.length).toBe(1);

    pairs = collisionTree.broadphase([actor2.collider.get()!, actor1.collider.get()!], 200);

    expect(pairs.length).toBe(1);
  });

  it('order of actors collision should not matter when an Active and PreventCollision', () => {
    const collisionTree = new ex.SparseHashGridCollisionProcessor({ size: 10 });

    actor1.body.collisionType = ex.CollisionType.Active;
    actor2.body.collisionType = ex.CollisionType.PreventCollision;
    collisionTree.track(actor1.collider.get()!);
    collisionTree.track(actor2.collider.get()!);

    let pairs = collisionTree.broadphase([actor1.collider.get()!, actor2.collider.get()!], 200);

    expect(pairs.length).toBe(0);

    pairs = collisionTree.broadphase([actor2.collider.get()!, actor1.collider.get()!], 200);

    expect(pairs.length).toBe(0);
  });

  it('order of actors collision should not matter when an Active and Fixed', () => {
    const collisionTree = new ex.SparseHashGridCollisionProcessor({ size: 10 });

    actor1.body.collisionType = ex.CollisionType.Active;
    actor2.body.collisionType = ex.CollisionType.Fixed;
    collisionTree.track(actor1.collider.get()!);
    collisionTree.track(actor2.collider.get()!);

    let pairs = collisionTree.broadphase([actor1.collider.get()!, actor2.collider.get()!], 200);

    expect(pairs.length).toBe(1);

    pairs = collisionTree.broadphase([actor2.collider.get()!, actor1.collider.get()!], 200);

    expect(pairs.length).toBe(1);
  });

  it('order of actors collision should not matter when an Fixed and Fixed', () => {
    const collisionTree = new ex.SparseHashGridCollisionProcessor({ size: 10 });

    actor1.body.collisionType = ex.CollisionType.Fixed;
    actor2.body.collisionType = ex.CollisionType.Fixed;
    collisionTree.track(actor1.collider.get()!);
    collisionTree.track(actor2.collider.get()!);

    let pairs = collisionTree.broadphase([actor1.collider.get()!, actor2.collider.get()!], 200);

    expect(pairs.length).toBe(0);

    pairs = collisionTree.broadphase([actor2.collider.get()!, actor1.collider.get()!], 200);

    expect(pairs.length).toBe(0);
  });

  it('should only trigger one collision event per actor when an Active and Passive collide', () => {
    let actor1Collision = 0;
    let actor2Collision = 0;
    actor1.on('precollision', (e: ex.PreCollisionEvent) => {
      e.other.owner!.kill();
      actor1Collision++;
    });

    actor2.on('precollision', (e: ex.PreCollisionEvent) => {
      actor2Collision++;
    });

    actor2.body.collisionType = ex.CollisionType.Passive;

    clock.run(1, 100);

    expect(actor1Collision).toBe(1);
    expect(actor2Collision).toBe(1);
  });

  it('should not trigger when an actor is killed', () => {
    let actor1Collision = 0;
    let actor2Collision = 0;
    actor1.on('precollision', (e: ex.PreCollisionEvent) => {
      actor1Collision++;
    });

    actor2.on('precollision', (e: ex.PreCollisionEvent) => {
      actor2Collision++;
    });

    actor2.kill();

    clock.run(1, 100);

    expect(actor1Collision).toBe(0);
    expect(actor2Collision).toBe(0);
  });

  it('should recognize when actor bodies are touching', () => {
    let touching = false;
    actor1.on('postupdate', function () {
      if (actor1.collider.get()!.touching(actor2.collider.get()!)) {
        touching = true;
      }
    });

    clock.run(5, 100);

    expect(touching).toBe(true);
  });

  it('should not collide when active and passive', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine({
        width: 600,
        height: 400,
        physics: {
          solver: ex.SolverStrategy.Realistic
        }
      });
      clock = engine.clock = engine.clock.toTestClock();

      actor1 = new ex.Actor({ x: 0, y: 0, width: 10, height: 10 });
      actor2 = new ex.Actor({ x: 5, y: 5, width: 10, height: 10 });
      actor1.body.collisionType = ex.CollisionType.Active;
      actor2.body.collisionType = ex.CollisionType.Active;

      engine.start().then(() => {
        engine.add(actor1);
        engine.add(actor2);

        const activeBlock = new ex.Actor({ x: 200, y: 200, width: 50, height: 50, color: ex.Color.Red.clone() });
        activeBlock.body.collisionType = ex.CollisionType.Active;
        activeBlock.vel.x = 100;
        engine.add(activeBlock);

        const passiveBlock = new ex.Actor({ x: 400, y: 200, width: 50, height: 50, color: ex.Color.DarkGray.clone() });
        passiveBlock.body.collisionType = ex.CollisionType.Passive;
        passiveBlock.vel.x = -100;
        engine.add(passiveBlock);

        const collisionHandler = (ev: ex.PreCollisionEvent) => {
          const timer = new ex.Timer({
            interval: 30,
            action: () => {
              expect(activeBlock.vel.x).toBeGreaterThan(0);
              expect(passiveBlock.vel.x).toBeLessThan(0);
              done();
            },
            repeats: false
          });
          timer.start();
          engine.add(timer);
        };

        activeBlock.once('precollision', collisionHandler);

        clock.run(5, 1000);
      });
    }));

  it('should emit a start collision once when objects start colliding', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine({
        width: 600,
        height: 400,
        physics: {
          solver: ex.SolverStrategy.Realistic
        }
      });
      clock = engine.clock = engine.clock.toTestClock();

      actor1 = new ex.Actor({ x: 0, y: 0, width: 10, height: 10 });
      actor2 = new ex.Actor({ x: 5, y: 5, width: 10, height: 10 });
      actor1.body.collisionType = ex.CollisionType.Active;
      actor2.body.collisionType = ex.CollisionType.Active;

      engine.start().then(() => {
        const activeBlock = new ex.Actor({ x: 200, y: 200, width: 50, height: 50, color: ex.Color.Red.clone() });
        activeBlock.body.collisionType = ex.CollisionType.Active;
        activeBlock.vel.x = 100;
        engine.add(activeBlock);

        const passiveBlock = new ex.Actor({ x: 400, y: 200, width: 50, height: 50, color: ex.Color.DarkGray.clone() });
        passiveBlock.body.collisionType = ex.CollisionType.Passive;
        passiveBlock.vel.x = -100;
        engine.add(passiveBlock);

        let count = 0;

        const collisionStart = () => {
          count++;
        };

        activeBlock.on('collisionstart', collisionStart);

        clock.run(5, 1000);

        expect(count).toBe(1);
        done();
      });
    }));

  it('should emit a end collision once when objects stop colliding', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine({
        width: 600,
        height: 400,
        physics: {
          solver: ex.SolverStrategy.Realistic
        }
      });
      clock = engine.clock = engine.clock.toTestClock();

      actor1 = new ex.Actor({ x: 0, y: 0, width: 10, height: 10 });
      actor2 = new ex.Actor({ x: 5, y: 5, width: 10, height: 10 });
      actor1.body.collisionType = ex.CollisionType.Active;
      actor2.body.collisionType = ex.CollisionType.Active;

      engine.start().then(() => {
        const activeBlock = new ex.Actor({ x: 200, y: 200, width: 50, height: 50, color: ex.Color.Red.clone() });
        activeBlock.body.collisionType = ex.CollisionType.Active;
        activeBlock.vel.x = 100;
        engine.add(activeBlock);

        const passiveBlock = new ex.Actor({ x: 400, y: 200, width: 50, height: 50, color: ex.Color.DarkGray.clone() });
        passiveBlock.body.collisionType = ex.CollisionType.Passive;
        passiveBlock.vel.x = -100;
        engine.add(passiveBlock);

        let count = 0;

        const collisionEnd = () => {
          count++;
        };

        activeBlock.on('collisionend', collisionEnd);

        clock.run(5, 1000);

        expect(count).toBe(1);
        done();
      });
    }));

  it('should cancel out velocity when objects collide', () => {
    engine.currentScene.clear();
    const activeBlock = new ex.Actor({ name: 'active-block', x: 200, y: 200, width: 50, height: 50, color: ex.Color.Red.clone() });
    activeBlock.body.collisionType = ex.CollisionType.Active;
    activeBlock.vel.x = 100;
    engine.add(activeBlock);

    const fixedBlock = new ex.Actor({ name: 'fixed-block', x: 400, y: 200, width: 50, height: 50, color: ex.Color.DarkGray.clone() });
    fixedBlock.body.collisionType = ex.CollisionType.Fixed;
    engine.add(fixedBlock);

    clock.run(25, 100);

    expect(activeBlock.vel.x).toBe(0);
  });

  it('should not cancel out velocity when objects move away', () => {
    const activeBlock = new ex.Actor({ x: 350, y: 200, width: 50, height: 50, color: ex.Color.Red.clone() });
    activeBlock.body.collisionType = ex.CollisionType.Active;
    engine.add(activeBlock);

    const fixedBlock = new ex.Actor({ x: 400, y: 200, width: 50, height: 50, color: ex.Color.DarkGray.clone() });
    fixedBlock.body.collisionType = ex.CollisionType.Fixed;
    engine.add(fixedBlock);

    activeBlock.vel = ex.vec(-100, activeBlock.vel.y);

    clock.run(5, 1000);

    expect(activeBlock.vel.x).toBe(-100);
  });

  it('should have the actor as the handler context for collisionstart', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine({
        width: 600,
        height: 400,
        physics: {
          solver: ex.SolverStrategy.Realistic
        }
      });
      clock = engine.clock = engine.clock.toTestClock();

      actor1 = new ex.Actor({ x: 0, y: 0, width: 10, height: 10 });
      actor2 = new ex.Actor({ x: 5, y: 5, width: 10, height: 10 });
      actor1.body.collisionType = ex.CollisionType.Active;
      actor2.body.collisionType = ex.CollisionType.Active;

      engine.start().then(() => {
        const activeBlock = new ex.Actor({ x: 200, y: 200, width: 50, height: 50, color: ex.Color.Red.clone() });
        activeBlock.body.collisionType = ex.CollisionType.Active;
        activeBlock.vel.x = 100;
        engine.add(activeBlock);

        const passiveBlock = new ex.Actor({ x: 400, y: 200, width: 50, height: 50, color: ex.Color.DarkGray.clone() });
        passiveBlock.body.collisionType = ex.CollisionType.Passive;
        passiveBlock.vel.x = -100;
        engine.add(passiveBlock);

        const collisionEnd = function (event: ex.GameEvent<unknown>) {
          expect((event as any).self.owner).toBe(activeBlock);
          done();
        };

        activeBlock.on('collisionstart', collisionEnd);

        clock.run(5, 1000);
      });
    }));

  it('should have the actor as the handler context for collisionend', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine({
        width: 600,
        height: 400,
        physics: {
          solver: ex.SolverStrategy.Realistic
        }
      });
      clock = engine.clock as ex.TestClock;
      clock.start();
      clock.step(1);

      TestUtils.runToReady(engine).then(() => {
        const activeBlock = new ex.Actor({ x: 200, y: 200, width: 50, height: 50, color: ex.Color.Red.clone() });
        activeBlock.body.collisionType = ex.CollisionType.Active;
        activeBlock.vel.x = 100;
        engine.add(activeBlock);

        const passiveBlock = new ex.Actor({ x: 400, y: 200, width: 50, height: 50, color: ex.Color.DarkGray.clone() });
        passiveBlock.body.collisionType = ex.CollisionType.Passive;
        passiveBlock.vel.x = -100;
        engine.add(passiveBlock);

        const collisionEnd = function (event: ex.GameEvent<unknown>) {
          expect((event as any).self.owner).toBe(activeBlock);
          done();
        };

        activeBlock.on('collisionend', collisionEnd);
        clock.run(5, 1000);
      });
    }));

  it('should not fire onCollisionStart if the collision has been canceled', () => {
    const block1 = new ex.Actor({ x: 200, y: 200, width: 50, height: 50, color: ex.Color.Red.clone() });
    block1.body.collisionType = ex.CollisionType.Active;
    block1.vel.x = 100;

    const block2 = new ex.Actor({ x: 400, y: 200, width: 50, height: 50, color: ex.Color.DarkGray.clone() });
    block2.collider.useCompositeCollider([ex.Colliders.Box(50, 50), ex.Colliders.Box(50, 50)]);
    block2.body.collisionType = ex.CollisionType.Fixed;
    block2.vel.x = -100;

    block1.onCollisionStart = vi.fn();
    block2.onPreCollisionResolve = (self, other, side, contact) => {
      contact.cancel();
    };
    vi.spyOn(block2, 'onPreCollisionResolve');

    engine.add(block1);
    engine.add(block2);

    clock.run(1, 1000);

    expect(block2.onPreCollisionResolve).toHaveBeenCalled();
    expect(block1.onCollisionStart).not.toHaveBeenCalled();
  });

  it('should collisionend for a deleted collider', async () => {
    engine.stop();
    engine.dispose();
    engine = TestUtils.engine({ width: 600, height: 400, physics: { enabled: true, solver: ex.SolverStrategy.Arcade } });
    clock = engine.clock = engine.clock.toTestClock();
    await TestUtils.runToReady(engine);
    const activeBlock = new ex.Actor({
      x: 200,
      y: 200,
      width: 50,
      height: 50,
      color: ex.Color.Red.clone(),
      collisionType: ex.CollisionType.Active
    });
    activeBlock.acc.x = 100;
    engine.add(activeBlock);

    const fixedBlock = new ex.Actor({
      x: 400,
      y: 200,
      width: 50,
      height: 50,
      color: ex.Color.DarkGray.clone(),
      collisionType: ex.CollisionType.Fixed
    });
    engine.add(fixedBlock);

    const collisionStart = vi.fn();
    const collisionEnd = vi.fn();

    activeBlock.on('collisionstart', collisionStart);
    activeBlock.on('collisionend', collisionEnd);

    clock.run(20, 100);

    expect(collisionStart).toHaveBeenCalled();
    expect(collisionEnd).not.toHaveBeenCalled();

    activeBlock.collider.use(ex.Colliders.Circle(5));

    clock.run(10, 100);

    expect(collisionEnd).toHaveBeenCalledTimes(1);
  });

  it('emits precollision and postcollision once per frame when substepping', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine({
        width: 600,
        height: 400,
        physics: {
          solver: ex.SolverStrategy.Realistic,
          substep: 3,
          gravity: ex.vec(0, 0)
        }
      });
      clock = engine.clock = engine.clock.toTestClock();

      engine.start().then(() => {
        const a = new ex.Actor({ x: 100, y: 100, width: 50, height: 50, collisionType: ex.CollisionType.Active });
        const b = new ex.Actor({ x: 140, y: 100, width: 50, height: 50, collisionType: ex.CollisionType.Active });
        engine.add(a);
        engine.add(b);

        let pre = 0;
        let post = 0;
        a.on('precollision', () => pre++);
        a.on('postcollision', () => post++);

        clock.step(16);
        expect(pre, 'precollision fires once per frame, not once per substep').toBe(1);
        expect(post, 'postcollision fires once per frame, not once per substep').toBe(1);
        clock.step(16);
        expect(pre).toBe(2);
        expect(post).toBe(2);
        done();
      });
    }));

  it('carries contacts between sleeping bodies over without re-detecting them', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine({
        width: 600,
        height: 400,
        physics: {
          solver: ex.SolverStrategy.Realistic,
          gravity: ex.vec(0, 200),
          bodies: { canSleepByDefault: true, sleepTimeThreshold: 200 }
        }
      });
      clock = engine.clock = engine.clock.toTestClock();

      engine.start().then(() => {
        const floor = new ex.Actor({ x: 300, y: 300, width: 600, height: 20, collisionType: ex.CollisionType.Fixed });
        const box = new ex.Actor({ x: 300, y: 270, width: 40, height: 40, collisionType: ex.CollisionType.Active });
        engine.add(floor);
        engine.add(box);

        let starts = 0;
        let ends = 0;
        box.on('collisionstart', () => starts++);
        box.on('collisionend', () => ends++);

        // let the box land and fall asleep
        for (let i = 0; i < 250; i++) {
          clock.step(16);
        }
        expect(box.body.isSleeping).toBe(true);
        expect(starts).toBe(1);
        expect(ends).toBe(0);

        const processor = engine.currentScene.physics.collisionProcessor;
        const narrowphase = vi.spyOn(processor, 'narrowphase');
        const postcollision = vi.fn();
        box.on('postcollision', postcollision);
        for (let i = 0; i < 20; i++) {
          clock.step(16);
        }

        // the sleeping box vs fixed floor pair is dormant: no detection, no events, contact still alive
        expect(narrowphase).not.toHaveBeenCalled();
        expect(postcollision).not.toHaveBeenCalled();
        expect(ends).toBe(0);
        expect(box.body.isSleeping).toBe(true);

        // waking the box resumes detection on the same contact without a new collisionstart
        box.body.wake();
        clock.step(16);
        expect(narrowphase).toHaveBeenCalled();
        expect(starts).toBe(1);
        expect(ends).toBe(0);
        done();
      });
    }));

  it('wakes a sleeping body and emits collisionend when its collider is cleared', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine(
        {
          width: 600,
          height: 400,
          physics: {
            solver: ex.SolverStrategy.Realistic,
            gravity: ex.vec(0, 200),
            bodies: { canSleepByDefault: true, sleepTimeThreshold: 200 }
          }
        },
        ['use-canvas-context']
      );
      clock = engine.clock = engine.clock.toTestClock();

      engine.start().then(() => {
        const floor = new ex.Actor({ x: 300, y: 300, width: 600, height: 20, collisionType: ex.CollisionType.Fixed });
        const box = new ex.Actor({ x: 300, y: 270, width: 40, height: 40, collisionType: ex.CollisionType.Active });
        engine.add(floor);
        engine.add(box);

        let boxEnds = 0;
        box.on('collisionend', () => boxEnds++);

        for (let i = 0; i < 250; i++) {
          clock.step(16);
        }
        expect(box.body.isSleeping).toBe(true);
        expect(boxEnds).toBe(0);

        const yAtSleep = box.pos.y;
        floor.collider.clear();

        // Next frames should fire collisionend on box, wake it, and let gravity pull it down
        for (let i = 0; i < 10; i++) {
          clock.step(16);
        }
        expect(boxEnds).toBe(1);
        expect(box.body.isSleeping).toBe(false);
        expect(box.pos.y).toBeGreaterThan(yAtSleep + 1);
        done();
      });
    }));

  it('wakes and resolves a brand-new contact formed on the frame a body would fall asleep', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine(
        {
          width: 600,
          height: 400,
          physics: {
            solver: ex.SolverStrategy.Realistic,
            gravity: ex.vec(0, 0),
            bodies: { canSleepByDefault: true, sleepTimeThreshold: 100 }
          }
        },
        ['use-canvas-context']
      );
      clock = engine.clock = engine.clock.toTestClock();

      engine.start().then(() => {
        const wall = new ex.Actor({ x: 300, y: 200, width: 40, height: 200, collisionType: ex.CollisionType.Fixed });
        const box = new ex.Actor({ x: 200, y: 200, width: 40, height: 40, collisionType: ex.CollisionType.Active });
        engine.add(wall);
        engine.add(box);

        // Prime box to be right on the cusp of sleeping without touching the wall
        for (let i = 0; i < 30; i++) {
          clock.step(16);
        }
        box.body.sleepMotion = 0;
        box.body.sleepTime = 500; // exceeds sleepTimeThreshold (100)
        box.body.captureOldTransform();

        // Place box overlapping wall by 10px with zero delta vs oldPos so updateIslandSleepState sleeps it on first contact
        box.pos.setTo(270, 200);
        box.body.captureOldTransform();

        for (let i = 0; i < 30; i++) {
          clock.step(16);
        }

        // The new contact must have woken the box and pushed it out of the wall (touching edge is x = 260)
        expect(box.pos.x).toBeLessThan(262);
        done();
      });
    }));

  it('wakes and emits collisionend when a contact is canceled by a precollision handler', async () => {
    engine.stop();
    engine.dispose();
    engine = TestUtils.engine(
      {
        width: 600,
        height: 400,
        physics: {
          solver: ex.SolverStrategy.Realistic,
          gravity: ex.vec(0, 200),
          bodies: { canSleepByDefault: true, sleepTimeThreshold: 200 },
          realistic: { warmStart: false }
        }
      },
      ['use-canvas-context']
    );
    clock = engine.clock = engine.clock.toTestClock();

    await engine.start();
    const floor = new ex.Actor({ x: 300, y: 300, width: 600, height: 20, collisionType: ex.CollisionType.Fixed });
    const box = new ex.Actor({ x: 300, y: 270, width: 40, height: 40, collisionType: ex.CollisionType.Active });
    engine.add(floor);
    engine.add(box);

    let cancelContact = false;
    let ends = 0;
    box.on('precollision', (evt) => {
      if (cancelContact) {
        evt.contact.cancel();
      }
    });
    box.on('collisionend', () => ends++);

    // Let box land and rest on floor while still awake
    for (let i = 0; i < 10; i++) {
      clock.step(16);
    }
    expect(box.body.isSleeping).toBe(false);
    const yResting = box.pos.y;

    // Cancel the floor contact and ensure the box stays awake, emits collisionend, and falls through
    cancelContact = true;
    for (let i = 0; i < 20; i++) {
      clock.step(16);
    }
    expect(ends).toBeGreaterThanOrEqual(1);
    expect(box.body.isSleeping).toBe(false);
    expect(box.pos.y).toBeGreaterThan(yResting + 5);
  });

  it('keeps SeparationInfo intact when a sleeping contact is woken alongside other active collisions', () =>
    new Promise<void>((done) => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine(
        {
          width: 600,
          height: 400,
          physics: {
            solver: ex.SolverStrategy.Realistic,
            gravity: ex.vec(0, 200),
            bodies: { canSleepByDefault: true, sleepTimeThreshold: 150 }
          }
        },
        ['use-canvas-context']
      );
      clock = engine.clock = engine.clock.toTestClock();

      engine.start().then(() => {
        const floor = new ex.Actor({ x: 300, y: 300, width: 600, height: 20, collisionType: ex.CollisionType.Fixed });
        const sleeper = new ex.Actor({ x: 150, y: 270, width: 40, height: 40, collisionType: ex.CollisionType.Active });
        // Separate active colliding pair that exercises SeparatingAxis.SeparationPool every frame
        const activeBouncer = new ex.Actor({ x: 450, y: 270, width: 40, height: 40, collisionType: ex.CollisionType.Active });
        activeBouncer.body.canSleep = false;

        engine.add(floor);
        engine.add(sleeper);
        engine.add(activeBouncer);

        for (let i = 0; i < 200; i++) {
          clock.step(16);
        }
        expect(sleeper.body.isSleeping).toBe(true);

        // Drop a small actor onto the sleeping box so sleeper wakes with its carried floor contact
        const dropper = new ex.Actor({ x: 150, y: 210, width: 30, height: 30, collisionType: ex.CollisionType.Active });
        engine.add(dropper);

        for (let i = 0; i < 30; i++) {
          clock.step(16);
        }

        // Sleeper should remain stably resting on the floor (no SeparationPool corruption explosion)
        expect(sleeper.pos.y).toBeGreaterThan(260);
        expect(sleeper.pos.y).toBeLessThan(280);
        expect(Math.abs(sleeper.pos.x - 150)).toBeLessThan(5);
        done();
      });
    }));

  it('does not resurrect ended contacts when two bodies separate on the frame they would fall asleep', async () => {
    engine.stop();
    engine.dispose();
    engine = TestUtils.engine(
      {
        width: 600,
        height: 400,
        physics: {
          solver: ex.SolverStrategy.Realistic,
          gravity: ex.vec(0, 0),
          bodies: { canSleepByDefault: true, sleepTimeThreshold: 100 }
        }
      },
      ['use-canvas-context']
    );
    clock = engine.clock = engine.clock.toTestClock();

    await engine.start();
    const boxA = new ex.Actor({ x: 200, y: 200, width: 40, height: 40, collisionType: ex.CollisionType.Active });
    const boxB = new ex.Actor({ x: 238, y: 200, width: 40, height: 40, collisionType: ex.CollisionType.Active });
    // Separate unrelated pair so CollisionSystem runs updateIslandSleepState on the separation frame
    const dummy = new ex.Actor({ x: 500, y: 350, width: 20, height: 20, collisionType: ex.CollisionType.Active });
    dummy.body.canSleep = false;
    const dummyFloor = new ex.Actor({ x: 500, y: 365, width: 40, height: 20, collisionType: ex.CollisionType.Fixed });
    engine.add(boxA);
    engine.add(boxB);
    engine.add(dummy);
    engine.add(dummyFloor);

    let ends = 0;
    boxA.on('collisionend', () => ends++);

    // Step once so (boxA, boxB) is recorded in _lastFrameContacts
    clock.step(16);

    // Separate them cleanly and put both past sleep threshold with zero motion
    boxA.pos.setTo(100, 200);
    boxB.pos.setTo(400, 200);
    boxA.vel.setTo(0, 0);
    boxB.vel.setTo(0, 0);
    boxA.body.captureOldTransform();
    boxB.body.captureOldTransform();
    boxA.body.sleepMotion = 0;
    boxB.body.sleepMotion = 0;
    boxA.body.sleepTime = 500;
    boxB.body.sleepTime = 500;

    clock.step(16);

    // Ceased contact fires collisionend and wakes both bodies so lost support cannot freeze them
    expect(ends).toBe(1);
    expect(boxA.body.isSleeping).toBe(false);
    expect(boxB.body.isSleeping).toBe(false);

    // Once both settle back to sleep, waking boxB must not wake the separated boxA via a phantom contact
    for (let i = 0; i < 80; i++) {
      clock.step(16);
    }
    expect(boxA.body.isSleeping).toBe(true);
    expect(boxB.body.isSleeping).toBe(true);

    boxB.body.wake();
    clock.step(16);
    expect(boxB.body.isSleeping).toBe(false);
    expect(boxA.body.isSleeping).toBe(true);
  });
});
