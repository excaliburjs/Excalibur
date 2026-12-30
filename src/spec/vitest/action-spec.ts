import * as ex from '@excalibur';
import { TestUtils } from '../__util__/test-utils';

describe('Action', () => {
  let actor: ex.Actor;

  let engine: ex.Engine & any;
  let scene: ex.Scene;

  beforeEach(async () => {
    engine = TestUtils.engine({ width: 100, height: 100 }, ['use-canvas-context']);

    actor = new ex.Actor();
    scene = new ex.Scene();
    scene.add(actor);
    engine.addScene('test', scene);
    await engine.goToScene('test');
    await engine.start();
    const clock = engine.clock as ex.TestClock;
    clock.step(100);

    vi.spyOn(scene, 'draw');
    engine.stop();
  });

  afterEach(() => {
    engine.stop();
    engine.dispose();
    engine = null;
  });

  describe('flash', () => {
    beforeEach(async () => {
      engine.stop();
      engine.dispose();
      engine = TestUtils.engine({ width: 100, height: 100 });

      actor = new ex.Actor();
      scene = new ex.Scene();
      scene.add(actor);
      engine.addScene('test', scene);
      await engine.goToScene('test');
      await engine.start();
      const clock = engine.clock as ex.TestClock;
      clock.step(100);

      vi.spyOn(scene, 'draw');
      engine.stop();
    });
    it('restores the previous material when the flash completes', () => {
      const userMaterial = engine.graphicsContext.createMaterial({
        name: 'user-material',
        fragmentSource: `#version 300 es
        precision mediump float;
        in vec2 v_uv;
        out vec4 color;
        void main() { color = vec4(1.0); }`
      });
      actor.graphics.material = userMaterial;

      actor.actions.flash(ex.Color.White, 500);
      scene.update(engine, 100);
      expect(actor.graphics.material).not.toBe(userMaterial);
      expect(actor.graphics.material).not.toBeNull();

      scene.update(engine, 1000);
      expect(actor.graphics.material).toBe(userMaterial);
    });

    it('restores no material (null) when there was none', () => {
      actor.actions.flash(ex.Color.White, 500);
      scene.update(engine, 100);
      expect(actor.graphics.material).not.toBeNull();
      scene.update(engine, 1000);
      expect(actor.graphics.material).toBeNull();
    });

    it('restores the previous material when stopped early', () => {
      const userMaterial = engine.graphicsContext.createMaterial({
        name: 'user-material',
        fragmentSource: `#version 300 es
        precision mediump float;
        in vec2 v_uv;
        out vec4 color;
        void main() { color = vec4(1.0); }`
      });
      actor.graphics.material = userMaterial;

      actor.actions.flash(ex.Color.White, 500);
      scene.update(engine, 100);
      actor.actions.clearActions();
      expect(actor.graphics.material).toBe(userMaterial);
    });
  });

  describe('parallel actions', () => {
    it('can run actions in parallel', () => {
      const parallel = new ex.ParallelActions([new ex.MoveTo(actor, 100, 0, 100), new ex.RotateTo(actor, Math.PI / 2, Math.PI / 2)]);

      actor.actions.runAction(parallel);

      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.rotation).toBe(Math.PI / 2);
    });

    it('can run sequences in parallel', () => {
      const parallel = new ex.ParallelActions([
        new ex.ActionSequence(actor, (ctx) => ctx.moveTo(ex.vec(100, 0), 100)),
        new ex.ActionSequence(actor, (ctx) => ctx.rotateTo(Math.PI / 2, Math.PI / 2))
      ]);

      actor.actions.runAction(parallel);

      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.rotation).toBe(Math.PI / 2);
    });

    it('can repeat sequences in parallel', () => {
      const parallel = new ex.ParallelActions([
        new ex.ActionSequence(actor, (ctx) => ctx.moveTo(ex.vec(100, 0), 100).moveTo(ex.vec(0, 0), 100)),
        new ex.ActionSequence(actor, (ctx) => ctx.rotateTo(Math.PI / 2, Math.PI / 2).rotateTo(0, Math.PI / 2))
      ]);

      actor.actions.repeatForever((ctx) => {
        ctx.runAction(parallel);
      });

      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.rotation).toBe(Math.PI / 2);

      scene.update(engine, 0);
      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(0, 0));
      expect(actor.rotation).toBe(0);

      scene.update(engine, 0);
      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.rotation).toBe(Math.PI / 2);
    });
  });

  describe('action sequence', () => {
    it('can specify a series of actions', () => {
      const sequence = new ex.ActionSequence(actor, (ctx) => {
        ctx.moveTo(ex.vec(100, 0), 100);
        ctx.moveTo(ex.vec(-200, 0), 100);
        ctx.moveTo(ex.vec(0, 0), 100);
      });

      actor.actions.runAction(sequence);

      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(100, 0));

      scene.update(engine, 0);
      scene.update(engine, 1000);
      scene.update(engine, 1000);
      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(-200, 0));

      scene.update(engine, 0);
      scene.update(engine, 1000);
      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(0, 0));

      scene.update(engine, 0);
      expect(sequence.isComplete()).toBe(true);

      // Can re-run a sequence
      actor.actions.runAction(sequence);
      expect(sequence.isComplete()).toBe(false);
    });

    it('can be stopped', () => {
      const sequence = new ex.ActionSequence(actor, (ctx) => {
        ctx.moveTo(ex.vec(100, 0), 100);
        ctx.moveTo(ex.vec(-200, 0), 100);
        ctx.moveTo(ex.vec(0, 0), 100);
      });

      actor.actions.runAction(sequence);

      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(100, 0));

      sequence.stop();
      scene.update(engine, 0);
      scene.update(engine, 1000);
      scene.update(engine, 1000);
      scene.update(engine, 1000);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
    });

    it('can be cloned', () => {
      const sequence = new ex.ActionSequence(actor, (ctx) => {
        ctx.moveTo(ex.vec(100, 0), 100);
        ctx.moveTo(ex.vec(-200, 0), 100);
        ctx.moveTo(ex.vec(0, 0), 100);
      });

      const actor2 = new ex.Actor();
      scene.add(actor2);

      const clonedSequence = sequence.clone(actor2);

      actor2.actions.runAction(clonedSequence);

      scene.update(engine, 1000);
      expect(actor2.pos).toBeVector(ex.vec(100, 0));

      scene.update(engine, 0);
      scene.update(engine, 1000);
      scene.update(engine, 1000);
      scene.update(engine, 1000);
      expect(actor2.pos).toBeVector(ex.vec(-200, 0));

      scene.update(engine, 0);
      scene.update(engine, 1000);
      scene.update(engine, 1000);
      expect(actor2.pos).toBeVector(ex.vec(0, 0));

      scene.update(engine, 0);
      expect(clonedSequence.isComplete()).toBe(true);
    });
  });

  describe('blink', () => {
    it('can blink on and off', () => {
      expect(actor.graphics.isVisible).toBe(true);
      actor.actions.blink(200, 200);

      scene.update(engine, 200);
      expect(actor.graphics.isVisible).toBe(false);

      scene.update(engine, 250);
      expect(actor.graphics.isVisible).toBe(true);
    });

    it('can be reset', () => {
      const blink = new ex.Blink(actor, 200, 200);
      blink.update(200);
      blink.update(200);
      expect(blink.isComplete()).toBe(true);

      blink.reset();
      expect(blink.isComplete()).toBe(false);
    });

    it('can blink at a frequency forever', () => {
      expect(actor.graphics.isVisible).toBe(true);
      actor.actions.repeatForever((ctx) => ctx.blink(200, 200));
      scene.update(engine, 200);

      for (let i = 0; i < 2; i++) {
        expect(actor.graphics.isVisible).toBe(false);
        scene.update(engine, 200);

        expect(actor.graphics.isVisible).toBe(true);
        scene.update(engine, 200);
      }
    });

    it('can be stopped', () => {
      expect(actor.graphics.isVisible).toBe(true);
      actor.actions.blink(1, 3000);

      scene.update(engine, 500);
      expect(actor.graphics.isVisible).toBe(false);

      actor.actions.clearActions();

      scene.update(engine, 500);
      scene.update(engine, 500);
      expect(actor.graphics.isVisible).toBe(true);
    });
  });

  describe('color', () => {
    it('is cloned from constructor', () => {
      const color = ex.Color.Azure;
      const sut = new ex.Actor({ color });

      expect(sut.color, 'Color is not expected to be same instance').not.toBe(color);
    });

    it('is cloned from property setter', () => {
      const color = ex.Color.Azure;
      const sut = new ex.Actor();

      sut.color = color;

      expect(sut.color, 'Color is not expected to be same instance').not.toBe(color);
    });
  });

  describe('die', () => {
    it('can remove actor from scene', () => {
      scene.add(actor);
      expect(scene.actors.length).toBe(1);
      actor.actions.die();
      scene.update(engine, 100);
      expect(actor.isActive).toBe(false);
      expect(scene.actors.length).toBe(0);
    });

    it('can perform actions and then die', () => {
      scene.add(actor);
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);
      expect(scene.actors.length).toBe(1);

      actor.actions.moveTo(100, 0, 100).delay(1000).die();
      scene.update(engine, 1000);

      expect(actor.pos.x).toBe(100);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 500);
      expect(actor.pos.x).toBe(100);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1000);
      scene.update(engine, 100);
      scene.update(engine, 1); // TODO extra update needed for die
      expect(scene.actors.length).toBe(0);
    });
  });

  describe('delay', () => {
    it('can be delay an action by an amount off time', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.delay(1000).moveTo(20, 0, 20);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(0);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
    });

    it('can be reset', () => {
      const delay = new ex.Delay(1000);

      delay.update(1000);
      expect(delay.isComplete()).toBe(true);

      delay.reset();
      expect(delay.isComplete()).toBe(false);
    });

    it('can be stopped', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.delay(1000).moveTo(20, 0, 20);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(0);

      actor.actions.clearActions();
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(0);
    });

    it('can be a promise', () =>
      new Promise<void>((done) => {
        const spy = vi.fn();
        actor.actions.delay(1000);
        actor.actions.callMethod(spy);
        actor.actions.toPromise().then(() => {
          expect(spy).toHaveBeenCalled();
          done();
        });
        scene.update(engine, 1000);
        scene.update(engine, 0);
        scene.update(engine, 0);
      }));
  });

  describe('moveBy', () => {
    it('can be reset', () => {
      const moveBy = new ex.MoveBy(actor, 100, 0, 100);
      actor.actions.runAction(moveBy);
      scene.update(engine, 1000);
      expect(moveBy.isComplete(actor)).toBe(true);

      moveBy.reset();
      actor.pos = ex.vec(0, 0);
      expect(moveBy.isComplete(actor)).toBe(false);
    });

    it('(with options) can be reset', () => {
      const moveBy = new ex.MoveByWithOptions(actor, { offset: ex.vec(100, 0), duration: 100 });
      actor.actions.runAction(moveBy);
      scene.update(engine, 1000);
      expect(moveBy.isComplete(actor)).toBe(true);

      moveBy.reset();
      actor.pos = ex.vec(0, 0);
      expect(moveBy.isComplete(actor)).toBe(false);
    });

    it('can be moved to a location by a certain time (x,y) overload', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveBy(100, 0, 50);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(50);
      expect(actor.pos.y).toBe(0);
    });

    it('(with options) can be moved to a location by a certain time (x,y) overload', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveBy({ offset: ex.vec(100, 0), duration: 2000 });

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(50);
      expect(actor.pos.y).toBe(0);
    });

    it('can be moved to a location by a certain time vector overload', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveBy(ex.vec(100, 0), 50);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(50);
      expect(actor.pos.y).toBe(0);
    });

    it('can be moved to a location by a certain time vector overload', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveBy(ex.vec(100, 0), 50);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(50);
      expect(actor.pos.y).toBe(0);
    });

    it('can be stopped', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveBy(20, 0, 20);
      scene.update(engine, 500);

      actor.actions.clearActions();
      expect(actor.pos.x).toBe(10);
      expect(actor.pos.y).toBe(0);

      // Actor should not move after stop
      scene.update(engine, 500);
      expect(actor.pos.x).toBe(10);
      expect(actor.pos.y).toBe(0);
    });
    it('(with options) can be stopped', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveBy({ offset: ex.vec(20, 0), duration: 1000 });
      scene.update(engine, 500);

      actor.actions.clearActions();
      expect(actor.pos.x).toBe(10);
      expect(actor.pos.y).toBe(0);

      // Actor should not move after stop
      scene.update(engine, 500);
      expect(actor.pos.x).toBe(10);
      expect(actor.pos.y).toBe(0);
    });
  });

  describe('moveTo', () => {
    it('can be reset', () => {
      const moveTo = new ex.MoveToWithOptions(actor, { pos: ex.vec(100, 0), duration: 500 });
      actor.actions.runAction(moveTo);
      scene.update(engine, 1000);
      expect(moveTo.isComplete(actor)).toBe(true);

      moveTo.reset();
      actor.pos = ex.vec(0, 0);
      expect(moveTo.isComplete(actor)).toBe(false);
    });

    it('can be moved to a location at a speed (x,y) overload', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveTo(100, 0, 100);
      scene.update(engine, 500);

      expect(actor.pos.x).toBe(50);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 500);
      expect(actor.pos.x).toBe(100);
      expect(actor.pos.y).toBe(0);
    });
    it('(with options) can be moved to a location at a speed (x,y) overload', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveTo({ pos: ex.vec(100, 0), duration: 1000 });
      scene.update(engine, 500);

      expect(actor.pos.x).toBe(50);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 500);
      expect(actor.pos.x).toBe(100);
      expect(actor.pos.y).toBe(0);
    });

    it('can be moved to a location at a speed vector overload', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveTo(ex.vec(100, 0), 100);
      scene.update(engine, 500);

      expect(actor.pos.x).toBe(50);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 500);
      expect(actor.pos.x).toBe(100);
      expect(actor.pos.y).toBe(0);
    });

    it('can be moved to a location at a speed vector overload', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveTo(ex.vec(100, 0), 100);
      scene.update(engine, 500);

      expect(actor.pos.x).toBe(50);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 500);
      expect(actor.pos.x).toBe(100);
      expect(actor.pos.y).toBe(0);
    });

    it('can be stopped', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveTo(20, 0, 10);
      scene.update(engine, 500);

      actor.actions.clearActions();
      expect(actor.pos.x).toBe(5);
      expect(actor.pos.y).toBe(0);

      // Actor should not move after stop
      scene.update(engine, 500);
      expect(actor.pos.x).toBe(5);
      expect(actor.pos.y).toBe(0);
    });

    it('(with options) can be stopped', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.moveTo({ pos: ex.vec(20, 0), duration: 2000 });
      scene.update(engine, 500);

      actor.actions.clearActions();
      expect(actor.pos.x).toBe(5);
      expect(actor.pos.y).toBe(0);

      // Actor should not move after stop
      scene.update(engine, 500);
      expect(actor.pos.x).toBe(5);
      expect(actor.pos.y).toBe(0);
    });
  });

  describe('easeBy', () => {
    it('can be reset', () => {
      const easeTo = new ex.MoveByWithOptions(actor, {
        offset: ex.vec(100, 0),
        duration: 100,
        easing: ex.easeInOutCubic
      });
      easeTo.update(1000);
      expect(easeTo.isComplete(actor)).toBe(true);

      easeTo.reset();
      actor.pos = ex.vec(0, 0);
      expect(easeTo.isComplete(actor)).toBe(false);
    });
    it('can be eased to a location given an easing function (x,y) overload', () => {
      actor.pos = ex.vec(100, 100);
      expect(actor.pos).toBeVector(ex.vec(100, 100));

      actor.actions.moveBy({
        offset: ex.vec(100, 0),
        duration: 1000,
        easing: ex.easeInOutCubic
      });

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(150, 100));
      expect(actor.vel).toBeVector(ex.vec(100, 0));

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(200, 100));
      expect(actor.vel).toBeVector(ex.vec(0, 0));

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(200, 100));
      expect(actor.vel).toBeVector(ex.vec(0, 0));
    });

    it('can be eased to a location given an easing function vector overload', () => {
      actor.pos = ex.vec(100, 100);
      expect(actor.pos).toBeVector(ex.vec(100, 100));

      actor.actions.moveBy({
        offset: ex.vec(100, 0),
        duration: 1000,
        easing: ex.easeInOutCubic
      });

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(150, 100));
      expect(actor.vel).toBeVector(ex.vec(100, 0));

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(200, 100));
      expect(actor.vel).toBeVector(ex.vec(0, 0));

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(200, 100));
      expect(actor.vel).toBeVector(ex.vec(0, 0));
    });

    it('can be stopped', () => {
      actor.pos = ex.vec(100, 100);
      expect(actor.pos).toBeVector(ex.vec(100, 100));

      actor.actions.moveBy({
        offset: ex.vec(100, 0),
        duration: 1000,
        easing: ex.easeInOutCubic
      });

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(150, 100));
      expect(actor.vel).toBeVector(ex.vec(100, 0));

      actor.actions.clearActions();

      // actor should not move and should have zero velocity after stopping
      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(150, 100));
      expect(actor.vel).toBeVector(ex.vec(0, 0));
    });
  });

  describe('clearActions', () => {
    it('should allow first action to execute after clearActions (issue #3468)', () => {
      // Replicate exact scenario from bug report
      actor.pos = ex.vec(0, 0);

      // Start a sequence with blink, scale, scale (like in the bug report)
      actor.actions
        .blink(100, 100, 1)
        .scaleTo({ scale: ex.vec(1.4, 1.4), duration: 250 })
        .scaleTo({ scale: ex.vec(1, 1), duration: 250 });

      // Let actions run partially
      scene.update(engine, 50);

      // Clear actions mid-execution (simulating user calling clearActions)
      actor.actions.clearActions();

      // Now restart with a new sequence - FIRST action (blink) should execute
      actor.actions
        .blink(100, 100, 1)
        .scaleTo({ scale: ex.vec(1.4, 1.4), duration: 250 })
        .scaleTo({ scale: ex.vec(1, 1), duration: 250 });

      // The blink action (first in sequence) should work
      expect(actor.graphics.isVisible).toBe(true);
      scene.update(engine, 100); // Should trigger blink
      expect(actor.graphics.isVisible).toBe(false);

      // Subsequent actions should also work
      scene.update(engine, 100);
      scene.update(engine, 250);
      expect(actor.scale).toBeVector(ex.vec(1.4, 1.4));
    });

    it('should properly reset easeBy after clearActions', () => {
      actor.pos = ex.vec(0, 0);

      // Start easeBy and interrupt it
      actor.actions.moveBy({ offset: ex.vec(100, 0), duration: 1000, easing: ex.linear });
      scene.update(engine, 500);
      expect(actor.pos.x).toBeCloseTo(50, 1);

      actor.actions.clearActions();

      // Start new easeBy - should initialize correctly
      actor.pos = ex.vec(0, 0);
      actor.actions.moveBy({ offset: ex.vec(100, 0), duration: 1000, easing: ex.linear });

      scene.update(engine, 500);
      expect(actor.pos.x).toBeCloseTo(50, 1);

      scene.update(engine, 500);
      expect(actor.pos.x).toBeCloseTo(100, 1);
    });

    it('should execute first action after clearActions with recursive actions (original bug #3468)', () => {
      // This test replicates the EXACT scenario from the bug report:
      // 1. Actor has recursive actions running (rotateBy → moveTo → callMethod that recursively calls again)
      // 2. clearActions() is called mid-execution
      // 3. New sequence is started: blink → scaleTo → scaleTo → callMethod
      // 4. The FIRST action (blink) should execute (was being skipped in the bug)

      actor.pos = ex.vec(0, 0);
      actor.rotation = 0;
      actor.scale = ex.vec(1, 1);
      let recursiveCalls = 0;

      // Setup recursive actions pattern from bug report
      const setupRecursiveActions = () => {
        if (recursiveCalls < 2) {
          recursiveCalls++;
          actor.actions
            .rotateBy(Math.PI / 4, Math.PI / 2)
            .moveTo(ex.vec(50, 50), 100)
            .callMethod(() => {
              setupRecursiveActions(); // Recursive call (like in bug report)
            });
        }
      };

      // Start recursive actions (simulating normal game behavior)
      setupRecursiveActions();

      // Let actions run partially (mid-execution of recursive pattern)
      scene.update(engine, 100);
      expect(recursiveCalls).toBe(1); // First iteration started

      // NOW: Mid-execution, call clearActions (like killWithEffect() in bug report)
      actor.actions.clearActions();

      // Start the death effect sequence from bug report:
      // blink → scaleTo → scaleTo → callMethod (to kill actor)
      let blinkExecuted = false;
      actor.actions.blink(100, 100, 1).callMethod(() => {
        blinkExecuted = true; // Track if blink completed
      });

      // THE BUG: The first action (blink) was being skipped after clearActions()
      // THE FIX: It should now execute properly

      expect(actor.graphics.isVisible).toBe(true);
      scene.update(engine, 100); // Blink on (100ms)
      expect(actor.graphics.isVisible).toBe(false); // ✓ BLINK EXECUTED! Bug is fixed!

      scene.update(engine, 100); // Blink off (100ms)
      expect(actor.graphics.isVisible).toBe(true);

      scene.update(engine, 1); // CallMethod executes
      expect(blinkExecuted).toBe(true); // Confirms the action sequence worked
    });
  });

  describe('easeTo', () => {
    it('can be reset', () => {
      const easeTo = new ex.MoveToWithOptions(actor, {
        pos: ex.vec(100, 0),
        duration: 100,
        easing: ex.easeInOutCubic
      });
      easeTo.update(1000);
      expect(easeTo.isComplete(actor)).toBe(true);

      easeTo.reset();
      actor.pos = ex.vec(0, 0);
      expect(easeTo.isComplete(actor)).toBe(false);
    });
    it('can be eased to a location given an easing function (x,y) overload', () => {
      expect(actor.pos).toBeVector(ex.vec(0, 0));

      actor.actions.moveTo({
        pos: ex.vec(100, 0),
        duration: 1000,
        easing: ex.easeInOutCubic
      });

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(50, 0));
      expect(actor.vel).toBeVector(ex.vec(100, 0));

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.vel).toBeVector(ex.vec(0, 0));

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.vel).toBeVector(ex.vec(0, 0));
    });

    it('can be eased to a location given an easing function vector overload', () => {
      expect(actor.pos).toBeVector(ex.vec(0, 0));

      actor.actions.moveTo({
        pos: ex.vec(100, 0),
        duration: 1000,
        easing: ex.easeInOutCubic
      });

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(50, 0));
      expect(actor.vel).toBeVector(ex.vec(100, 0));

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.vel).toBeVector(ex.vec(0, 0));

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.vel).toBeVector(ex.vec(0, 0));
    });

    it('can be eased to a location given an easing function vector overload', () => {
      expect(actor.pos).toBeVector(ex.vec(0, 0));

      actor.actions.moveTo({
        pos: ex.vec(100, 0),
        duration: 1000,
        easing: ex.easeInOutCubic
      });

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(50, 0));
      expect(actor.vel).toBeVector(ex.vec(100, 0));

      scene.update(engine, 500);
      scene.update(engine, 1);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.vel).toBeVector(ex.vec(0, 0));

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(100, 0));
      expect(actor.vel).toBeVector(ex.vec(0, 0));
    });

    it('can be stopped', () => {
      expect(actor.pos).toBeVector(ex.vec(0, 0));

      actor.actions.moveTo({
        pos: ex.vec(100, 0),
        duration: 1000,
        easing: ex.easeInOutCubic
      });

      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(50, 0));
      expect(actor.vel).toBeVector(ex.vec(100, 0));

      actor.actions.clearActions();

      // actor should not move and should have zero velocity after stopping
      scene.update(engine, 500);
      expect(actor.pos).toBeVector(ex.vec(50, 0));
      expect(actor.vel).toBeVector(ex.vec(0, 0));
    });
  });

  describe('repeat', () => {
    it('can repeat X times', () => {
      const repeatCallback = vi.fn();
      actor.actions.repeat((ctx) => {
        ctx.callMethod(repeatCallback);
      }, 11);
      for (let i = 0; i < 12; i++) {
        scene.update(engine, 200);
      }
      // should run an action per update
      expect(repeatCallback).toHaveBeenCalledTimes(11);
    });

    it('recalls the builder every repeat', () => {
      const repeatCallback = vi.fn();
      actor.actions.repeat((ctx) => {
        ctx.delay(200);
        repeatCallback();
      }, 33);
      // Overshoot
      for (let i = 0; i < 50; i++) {
        scene.update(engine, 200);
      }
      // should run an action per update
      expect(repeatCallback).toHaveBeenCalledTimes(33);
    });

    it('can repeat moveBy X times', () => {
      const repeatCallback = vi.fn();
      actor.actions.repeat((ctx) => {
        ctx.moveBy(10, 0, 10); // move 10 pixels right at 10 px/sec
        ctx.callMethod(repeatCallback);
      }, 11);

      // Over shoot
      for (let i = 0; i < 50; i++) {
        scene.update(engine, 1000);
      }
      // should run an action per update
      expect(actor.pos.x).toBe(110);
      expect(actor.vel).toBeVector(ex.Vector.Zero);
      expect(repeatCallback).toHaveBeenCalledTimes(11);
    });

    it('can repeat 1 time', () => {
      const repeatCallback = vi.fn();
      actor.actions.repeat((ctx) => {
        ctx.callMethod(repeatCallback);
      }, 1);
      for (let i = 0; i < 20; i++) {
        actor.actions.update(200);
      }
      expect(repeatCallback).toHaveBeenCalledTimes(1);
    });

    it('can repeat previous actions', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.repeat((ctx) => ctx.moveTo(20, 0, 10).moveTo(0, 0, 10));

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(10);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(10);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(10);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      expect(actor.pos.y).toBe(0);
    });

    it('can be stopped', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.repeat((ctx) => ctx.moveTo(20, 0, 10).moveTo(0, 0, 10));

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(10);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      expect(actor.pos.y).toBe(0);

      actor.actions.clearActions();
      scene.update(engine, 1);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      expect(actor.pos.y).toBe(0);

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      expect(actor.pos.y).toBe(0);
    });
  });

  describe('repeatForever', () => {
    it.each([false, true])('can reset from a child callback (stop first: %s)', (stopFirst) => {
      const calls: string[] = [];
      let hasReset = false;
      const repeat = new ex.RepeatForever(actor, (ctx) => {
        ctx
          .callMethod(() => calls.push('first'))
          .callMethod(() => {
            calls.push('reset');
            if (!hasReset) {
              hasReset = true;
              if (stopFirst) {
                repeat.stop();
              }
              repeat.reset();
            }
          })
          .callMethod(() => calls.push('last'));
      });
      actor.actions.runAction(repeat);

      for (let i = 0; i < 3; i++) {
        scene.update(engine, 1);
      }
      expect(calls).toEqual(['first', 'reset', 'first']);
      scene.update(engine, 1);
      scene.update(engine, 1);
      expect(calls).toEqual(['first', 'reset', 'first', 'reset', 'last']);
    });

    it('honors stop after a reset request in a child callback', () => {
      const skipped = vi.fn();
      const next = vi.fn();
      const repeat = new ex.RepeatForever(actor, (ctx) => {
        ctx
          .callMethod(() => {
            repeat.reset();
            repeat.stop();
          })
          .callMethod(skipped);
      });
      actor.actions.runAction(repeat).callMethod(next);

      scene.update(engine, 1);
      scene.update(engine, 1);
      expect(repeat.isComplete()).toBe(true);
      expect(skipped).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalledTimes(1);
    });

    it('can resume a stopped repeat after reset', () => {
      const callback = vi.fn();
      const repeat = new ex.RepeatForever(actor, (ctx) => ctx.delay(100).callMethod(callback));
      actor.actions.runAction(repeat);

      scene.update(engine, 50);
      repeat.stop();
      expect(repeat.isComplete()).toBe(true);
      repeat.reset();
      expect(repeat.isComplete()).toBe(false);

      scene.update(engine, 100);
      scene.update(engine, 1);
      expect(callback).toHaveBeenCalledTimes(1);
      scene.update(engine, 100);
      scene.update(engine, 1);
      expect(callback).toHaveBeenCalledTimes(2);
    });

    it('can run a stopped repeat again through runAction', () => {
      const repeat = new ex.RepeatForever(actor, (ctx) => ctx.moveBy(10, 0, 10));
      actor.actions.runAction(repeat);
      scene.update(engine, 500);
      expect(actor.pos.x).toBe(5);

      actor.actions.clearActions();
      scene.update(engine, 500);
      expect(actor.pos.x).toBe(5);

      actor.actions.runAction(repeat);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(15);
      expect(repeat.isComplete()).toBe(false);
    });

    it('stops current movement and restarts at the first action from the current position', () => {
      actor.actions.repeatForever((ctx) => ctx.moveTo(20, 0, 10).moveTo(0, 0, 10));
      const repeat = actor.actions.getQueue().getActions()[0] as ex.RepeatForever;
      scene.update(engine, 1000);
      scene.update(engine, 1000);
      scene.update(engine, 1);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(10);
      expect(actor.vel.x).toBe(-10);

      repeat.reset();
      expect(actor.pos.x).toBe(10);
      expect(actor.vel).toBeVector(ex.Vector.Zero);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(20);
      scene.update(engine, 1);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(10);
    });

    it('restarts an in-progress delay with its full duration', () => {
      const callback = vi.fn();
      actor.actions.repeatForever((ctx) => ctx.delay(200).callMethod(callback));
      const repeat = actor.actions.getQueue().getActions()[0] as ex.RepeatForever;
      scene.update(engine, 100);

      repeat.reset();
      scene.update(engine, 100);
      scene.update(engine, 1);
      expect(callback).not.toHaveBeenCalled();
      scene.update(engine, 99);
      scene.update(engine, 1);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('rebuilds completed and pending actions in builder order without accumulating actions', () => {
      const calls: string[] = [];
      const builder = vi.fn((ctx: ex.ActionContext) => {
        ctx
          .callMethod(() => calls.push('first'))
          .delay(100)
          .callMethod(() => calls.push('last'));
      });
      actor.actions.repeatForever(builder);
      const repeat = actor.actions.getQueue().getActions()[0] as ex.RepeatForever;
      expect(builder).toHaveBeenCalledTimes(1);
      scene.update(engine, 1);
      scene.update(engine, 50);
      expect(calls).toEqual(['first']);

      for (let i = 0; i < 3; i++) {
        repeat.reset();
        expect(builder).toHaveBeenCalledTimes(i + 2);
        scene.update(engine, 1);
        scene.update(engine, 100);
        scene.update(engine, 1);
        expect(calls).toEqual(['first', ...Array.from({ length: i + 1 }, () => ['first', 'last']).flat()]);
      }

      scene.update(engine, 1);
      expect(calls).toEqual(['first', 'first', 'last', 'first', 'last', 'first', 'last', 'first']);
      expect(builder).toHaveBeenCalledTimes(5);
    });

    it('can reset an empty repeat without completing it', () => {
      const repeat = new ex.RepeatForever(actor, vi.fn());
      repeat.stop();
      expect(repeat.isComplete()).toBe(true);
      repeat.reset();
      repeat.update(16);
      expect(repeat.isComplete()).toBe(false);
      repeat.stop();
      repeat.update(16);
      expect(repeat.isComplete()).toBe(true);
    });

    it('can restart a completed outer queue containing a stopped repeat', () => {
      const callback = vi.fn();
      actor.actions.repeatForever((ctx) => ctx.callMethod(callback));
      const queue = actor.actions.getQueue();
      const repeat = queue.getActions()[0] as ex.RepeatForever;
      scene.update(engine, 1);
      expect(callback).toHaveBeenCalledTimes(1);

      repeat.stop();
      scene.update(engine, 1);
      expect(queue.isComplete).toBe(true);
      queue.reset();
      scene.update(engine, 1);
      expect(callback).toHaveBeenCalledTimes(2);
      expect(queue.isComplete).toBe(false);
    });

    it.each(['parallel', 'sequence'])('can reuse a stopped repeat inside %s actions', (composition) => {
      const repeat = new ex.RepeatForever(actor, (ctx) => ctx.moveBy(10, 0, 10));
      const action =
        composition === 'parallel' ? new ex.ParallelActions([repeat]) : new ex.ActionSequence(actor, (ctx) => ctx.runAction(repeat));
      actor.actions.runAction(action);
      scene.update(engine, 500);
      expect(actor.pos.x).toBe(5);

      actor.actions.clearActions();
      scene.update(engine, 500);
      expect(actor.pos.x).toBe(5);

      actor.actions.runAction(action);
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(15);
      expect(repeat.isComplete()).toBe(false);
    });

    it('can repeat previous actions forever', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.repeatForever((ctx) => ctx.moveTo(20, 0, 10).moveTo(0, 0, 10));

      for (let i = 0; i < 20; i++) {
        scene.update(engine, 1000);
        expect(actor.pos.x).toBe(10);
        expect(actor.pos.y).toBe(0);

        scene.update(engine, 1000);
        expect(actor.pos.x).toBe(20);
        expect(actor.pos.y).toBe(0);

        scene.update(engine, 1);
        scene.update(engine, 1000);
        expect(actor.pos.x).toBe(10);
        expect(actor.pos.y).toBe(0);

        scene.update(engine, 1000);
        expect(actor.pos.x).toBe(0);
        expect(actor.pos.y).toBe(0);

        scene.update(engine, 1);
      }
    });

    it('recalls the builder every repeat', () => {
      const repeatCallback = vi.fn();
      actor.actions.repeatForever((ctx) => {
        ctx.delay(200);
        repeatCallback();
      });
      // Overshoot
      for (let i = 0; i < 33; i++) {
        scene.update(engine, 200);
      }
      // should run an action per update
      expect(repeatCallback).toHaveBeenCalledTimes(33);
    });

    it('can be stopped', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      actor.actions.repeatForever((ctx) => ctx.moveTo(20, 0, 10).moveTo(0, 0, 10));

      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(10);
      expect(actor.pos.y).toBe(0);

      actor.actions.clearActions();

      for (let i = 0; i < 20; i++) {
        scene.update(engine, 1000);
        expect(actor.pos.x).toBe(10);
        expect(actor.pos.y).toBe(0);
      }
    });
  });

  describe('rotateTo', () => {
    it('can be rotated to an angle at a speed via ShortestPath (default)', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo(Math.PI / 2, Math.PI / 2);

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 4);

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);

      scene.update(engine, 500);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can be rotated to an angle at a speed via ShortestPath (default)', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo({ angle: Math.PI / 2, duration: 1000 });

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 4);

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);

      scene.update(engine, 500);
      expect(actor.angularVelocity).toBe(0);
    });

    it('can be rotated to an angle at a speed via LongestPath', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo(Math.PI / 2, Math.PI / 2, ex.RotationType.LongestPath);

      scene.update(engine, 1000);
      //rotation is currently incremented by rx delta ,so will be negative while moving counterclockwise
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-1 * Math.PI) / 2));

      scene.update(engine, 2000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-3 * Math.PI) / 2));

      scene.update(engine, 500);
      expect(actor.rotation).toBe(ex.canonicalizeAngle(Math.PI / 2));
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can be rotated to an angle at a speed via LongestPath', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo({ angle: Math.PI / 2, duration: 3000, rotationType: ex.RotationType.LongestPath });

      scene.update(engine, 1000);
      //rotation is currently incremented by rx delta ,so will be negative while moving counterclockwise
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-1 * Math.PI) / 2));

      scene.update(engine, 2000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-3 * Math.PI) / 2));

      scene.update(engine, 500);
      expect(actor.rotation).toBe(ex.canonicalizeAngle(Math.PI / 2));
      expect(actor.angularVelocity).toBe(0);
    });

    it('can be rotated to an angle at a speed via Clockwise', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo((3 * Math.PI) / 2, Math.PI / 2, ex.RotationType.Clockwise);

      scene.update(engine, 2000);
      expect(actor.rotation).toBe(Math.PI);

      scene.update(engine, 1000);
      expect(actor.rotation).toBe((3 * Math.PI) / 2);

      scene.update(engine, 500);
      expect(actor.rotation).toBe((3 * Math.PI) / 2);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can be rotated to an angle at a speed via Clockwise', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo({ angle: (3 * Math.PI) / 2, duration: 3000, rotationType: ex.RotationType.Clockwise });

      scene.update(engine, 2000);
      expect(actor.rotation).toBe(Math.PI);

      scene.update(engine, 1000);
      expect(actor.rotation).toBe((3 * Math.PI) / 2);

      scene.update(engine, 500);
      expect(actor.rotation).toBe((3 * Math.PI) / 2);
      expect(actor.angularVelocity).toBe(0);
    });

    it('can be rotated to an angle at a speed via CounterClockwise', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo(Math.PI / 2, Math.PI / 2, ex.RotationType.CounterClockwise);
      scene.update(engine, 2000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle(-Math.PI));

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-3 * Math.PI) / 2));

      scene.update(engine, 500);
      expect(actor.rotation).toBe(ex.canonicalizeAngle(Math.PI / 2));
      expect(actor.angularVelocity).toBe(0);

      // rotating back to 0, starting at PI / 2
      actor.actions.rotateTo(0, Math.PI / 2, ex.RotationType.CounterClockwise);
      scene.update(engine, 1000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle(0));

      scene.update(engine, 1);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can be rotated to an angle at a speed via CounterClockwise', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo({ angle: Math.PI / 2, duration: 3000, rotationType: ex.RotationType.CounterClockwise });
      scene.update(engine, 2000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle(-Math.PI));

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-3 * Math.PI) / 2));

      scene.update(engine, 500);
      expect(actor.rotation).toBe(ex.canonicalizeAngle(Math.PI / 2));
      expect(actor.angularVelocity).toBe(0);

      // rotating back to 0, starting at PI / 2
      actor.actions.rotateTo(0, Math.PI / 2, ex.RotationType.CounterClockwise);
      scene.update(engine, 1000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle(0));

      scene.update(engine, 1);
      expect(actor.angularVelocity).toBe(0);
    });

    it('can be rotated to a negative angle at a speed via Clockwise', () => {
      // 270 degrees to -135 degrees (same as 225 degrees) clockwise is a 315 degree turn
      actor.rotation = (3 * Math.PI) / 2;

      actor.actions.rotateTo((-3 * Math.PI) / 4, Math.PI / 2, ex.RotationType.Clockwise);

      scene.update(engine, 3000);
      expect(actor.rotation).toBeCloseTo(Math.PI);

      scene.update(engine, 1000);
      expect(actor.rotation).toBeCloseTo((5 * Math.PI) / 4);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can be rotated to a negative angle via ShortestPath', () => {
      // 270 degrees to -135 degrees (same as 225 degrees) is a 45 degree counterclockwise turn
      actor.rotation = (3 * Math.PI) / 2;

      actor.actions.rotateTo({ angle: (-3 * Math.PI) / 4, duration: 1000 });

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo((11 * Math.PI) / 8);

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo((5 * Math.PI) / 4);

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo((5 * Math.PI) / 4);
      expect(actor.angularVelocity).toBe(0);
    });

    it('can be stopped', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo(Math.PI / 2, Math.PI / 2);

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 4);

      actor.actions.clearActions();

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 4);
    });

    it('(with options) can be stopped', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateTo({ angle: Math.PI / 2, duration: 1000 });

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 4);

      actor.actions.clearActions();

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 4);
    });
  });

  describe('rotateBy', () => {
    it('can be reset', () => {
      const rotateBy = new ex.RotateBy(actor, Math.PI / 2, Math.PI / 2);
      actor.actions.runAction(rotateBy);
      scene.update(engine, 1000);
      expect(rotateBy.isComplete()).toBe(true);

      rotateBy.reset();
      actor.rotation = 0;
      expect(rotateBy.isComplete()).toBe(false);
    });
    it('(with options) can be reset', () => {
      const rotateBy = new ex.RotateByWithOptions(actor, { angleRadiansOffset: Math.PI / 2, duration: 500 });
      actor.actions.runAction(rotateBy);
      scene.update(engine, 1000);
      expect(rotateBy.isComplete()).toBe(true);

      rotateBy.reset();
      actor.rotation = 0;
      expect(rotateBy.isComplete()).toBe(false);
    });
    it('can be rotated to an angle by a certain time via ShortestPath (default)', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy(Math.PI / 2, Math.PI / 4);

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(Math.PI / 4);

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(Math.PI / 2);

      scene.update(engine, 500);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can be rotated to an angle by a certain time via ShortestPath (default)', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: Math.PI / 2, duration: 2000 });

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(Math.PI / 4);

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(Math.PI / 2);

      scene.update(engine, 500);
      expect(actor.angularVelocity).toBe(0);
    });

    it('can be rotated to an angle by a certain time via LongestPath', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy(Math.PI / 2, Math.PI / 2, ex.RotationType.LongestPath);

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-1 * Math.PI) / 2));

      scene.update(engine, 2000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-3 * Math.PI) / 2));

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);
      expect(actor.angularVelocity).toBe(0);
    });
    it('(with options) can be rotated to an angle by a certain time via LongestPath', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: Math.PI / 2, duration: 3000, rotationType: ex.RotationType.LongestPath });

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-1 * Math.PI) / 2));

      scene.update(engine, 2000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-3 * Math.PI) / 2));

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);
      expect(actor.angularVelocity).toBe(0);
    });

    it('can be rotated to an angle by a certain time via Clockwise', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy(Math.PI / 2, Math.PI / 2, ex.RotationType.Clockwise);

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 4);

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can be rotated to an angle by a certain time via Clockwise', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: Math.PI / 2, duration: 1000, rotationType: ex.RotationType.Clockwise });

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 4);

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);
      expect(actor.angularVelocity).toBe(0);
    });

    it('can be rotated to an angle by a certain time via CounterClockwise', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy(Math.PI / 2, Math.PI / 2, ex.RotationType.LongestPath);

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-1 * Math.PI) / 2));

      scene.update(engine, 2000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-3 * Math.PI) / 2));

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can be rotated to an angle by a certain time via CounterClockwise', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: Math.PI / 2, duration: 3000, rotationType: ex.RotationType.LongestPath });

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-1 * Math.PI) / 2));

      scene.update(engine, 2000);
      expect(actor.rotation).toBe(ex.canonicalizeAngle((-3 * Math.PI) / 2));

      scene.update(engine, 500);
      expect(actor.rotation).toBe(Math.PI / 2);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can rotate a full revolution when no rotation type is provided', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: Math.PI * 2, duration: 2000 });

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(Math.PI / 2, 5);

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(Math.PI, 5);

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo((3 * Math.PI) / 2, 5);

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(0, 5);

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(0, 5);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) rotates by the exact signed offset when larger than PI and no rotation type is provided', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: (3 * Math.PI) / 2, duration: 2000 });

      // Rotates positively through PI, not backwards -PI/2
      scene.update(engine, 1000);
      expect(actor.rotation).toBeCloseTo((3 * Math.PI) / 4, 5);

      scene.update(engine, 1000);
      expect(actor.rotation).toBeCloseTo((3 * Math.PI) / 2, 5);

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo((3 * Math.PI) / 2, 5);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) full-turn offsets with explicit directional rotation types travel a full revolution', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: Math.PI * 2, duration: 1000, rotationType: ex.RotationType.Clockwise });
      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(Math.PI, 5);
      expect(actor.angularVelocity).toBeGreaterThan(0);
      scene.update(engine, 500);
      scene.update(engine, 100);
      expect(actor.rotation).toBeCloseTo(0, 5);
      expect(actor.angularVelocity).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: Math.PI * 2, duration: 1000, rotationType: ex.RotationType.CounterClockwise });
      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(Math.PI, 5);
      expect(actor.angularVelocity).toBeLessThan(0);
      scene.update(engine, 500);
      scene.update(engine, 100);
      expect(actor.rotation).toBeCloseTo(0, 5);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) full-turn offsets with explicit ShortestPath do not move', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: Math.PI * 2, duration: 1000, rotationType: ex.RotationType.ShortestPath });
      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(0, 5);
      scene.update(engine, 500);
      scene.update(engine, 100);
      expect(actor.rotation).toBeCloseTo(0, 5);
      expect(actor.angularVelocity).toBe(0);
    });

    it('(with options) can rotate multiple revolutions with a negative offset', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: -Math.PI * 4, duration: 2000 });

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(Math.PI, 5);

      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(0, 5);

      scene.update(engine, 1000);
      scene.update(engine, 500);
      expect(actor.rotation).toBeCloseTo(0, 5);
      expect(actor.angularVelocity).toBe(0);
    });

    it('can be stopped', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy(Math.PI / 2, Math.PI / 4);

      scene.update(engine, 1000);
      actor.actions.clearActions();
      expect(actor.rotation).toBe(Math.PI / 4);

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(Math.PI / 4);
    });

    it('(with options) can be stopped', () => {
      expect(actor.rotation).toBe(0);

      actor.actions.rotateBy({ angleRadiansOffset: Math.PI / 2, duration: 2000 });

      scene.update(engine, 1000);
      actor.actions.clearActions();
      expect(actor.rotation).toBe(Math.PI / 4);

      scene.update(engine, 1000);
      expect(actor.rotation).toBe(Math.PI / 4);
    });
  });

  describe('scaleTo', () => {
    it('can be reset', () => {
      const scaleTo = new ex.ScaleTo(actor, 2, 2, 1, 1);
      actor.actions.runAction(scaleTo);
      scene.update(engine, 1000);
      expect(scaleTo.isComplete()).toBe(true);

      scaleTo.reset();
      actor.scale = ex.vec(1, 1);
      expect(scaleTo.isComplete()).toBe(false);
    });
    it('(with options) can be reset', () => {
      const scaleTo = new ex.ScaleToWithOptions(actor, { scale: ex.vec(2, 2), duration: 500 });
      actor.actions.runAction(scaleTo);
      scene.update(engine, 1000);
      expect(scaleTo.isComplete()).toBe(true);

      scaleTo.reset();
      actor.scale = ex.vec(1, 1);
      expect(scaleTo.isComplete()).toBe(false);
    });
    it('can be scaled at a speed (x,y) overload', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleTo(2, 4, 0.5, 0.5);
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(1.5);
      expect(actor.scale.y).toBe(1.5);
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(2);
      expect(actor.scale.y).toBe(2);
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(2);
      expect(actor.scale.y).toBe(2.5);
    });

    it('(with options) can be scaled at a speed (x,y) overload', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleTo({ scale: ex.vec(2, 4), duration: 2000 });
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(1.5);
      expect(actor.scale.y).toBe(2.5);
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(2);
      expect(actor.scale.y).toBe(4);
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(2);
      expect(actor.scale.y).toBe(4);
    });

    it('can be scaled at a speed vector overload', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleTo(ex.vec(2, 4), ex.vec(0.5, 0.5));
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(1.5);
      expect(actor.scale.y).toBe(1.5);
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(2);
      expect(actor.scale.y).toBe(2);
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(2);
      expect(actor.scale.y).toBe(2.5);
    });

    it('can be scaled at a speed vector overload', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleTo(ex.vec(2, 4), ex.vec(0.5, 0.5));
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(1.5);
      expect(actor.scale.y).toBe(1.5);
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(2);
      expect(actor.scale.y).toBe(2);
      scene.update(engine, 1000);

      expect(actor.scale.x).toBe(2);
      expect(actor.scale.y).toBe(2.5);
    });

    it('scales x and y in opposite directions at a speed', () => {
      actor.actions.scaleTo(ex.vec(1.5, 0.75), ex.vec(0.5, 0.25));
      scene.update(engine, 500);

      expect(actor.scale.x).toBe(1.25);
      expect(actor.scale.y).toBe(0.875);

      scene.update(engine, 500);
      expect(actor.scale.x).toBe(1.5);
      expect(actor.scale.y).toBe(0.75);
    });

    it('can be stopped', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleTo(2, 2, 0.5, 0.5);
      scene.update(engine, 1000);

      actor.actions.clearActions();
      expect(actor.scale.x).toBe(1.5);
      expect(actor.scale.y).toBe(1.5);

      scene.update(engine, 1000);
      expect(actor.scale.x).toBe(1.5);
      expect(actor.scale.y).toBe(1.5);
    });

    it('completes when scaling on the x-axis', () => {
      expect(actor.scale.x).toBe(1);

      const scaleTo = new ex.ScaleTo(actor, 2, 1, 1, 1);
      actor.actions.runAction(scaleTo);
      expect(scaleTo.isComplete()).toBe(false);

      scene.update(engine, 1000);
      expect(actor.scale.x).toBe(2);
      expect(actor.scale.y).toBe(1);
      expect(scaleTo.isComplete()).toBe(true);
    });
  });

  describe('scaleBy', () => {
    it('can be reset', () => {
      const scaleBy = new ex.ScaleBy(actor, 1, 1, 1);
      actor.actions.runAction(scaleBy);
      scene.update(engine, 1000);
      expect(scaleBy.isComplete()).toBe(true);

      scaleBy.reset();
      actor.scale = ex.vec(1, 1);
      expect(scaleBy.isComplete()).toBe(false);
    });
    it('(with options) can be reset', () => {
      const scaleBy = new ex.ScaleByWithOptions(actor, { scaleOffset: ex.vec(1, 1), duration: 500 });
      actor.actions.runAction(scaleBy);
      scene.update(engine, 1000);
      expect(scaleBy.isComplete()).toBe(true);

      scaleBy.reset();
      actor.scale = ex.vec(1, 1);
      expect(scaleBy.isComplete()).toBe(false);
    });

    it('can be scaled by a certain time (x,y) overload', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleBy(4, 4, 4);

      scene.update(engine, 500);
      expect(actor.scale.x).toBe(3);
      expect(actor.scale.y).toBe(3);

      scene.update(engine, 500);
      scene.update(engine, 1);
      expect(actor.scale.x).toBe(5);
      expect(actor.scale.y).toBe(5);
    });
    it('(with options) can be scaled by a certain time (x,y) overload', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleBy({ scaleOffset: ex.vec(4, 4), duration: 1000 });

      scene.update(engine, 500);
      expect(actor.scale.x).toBe(3);
      expect(actor.scale.y).toBe(3);

      scene.update(engine, 500);
      scene.update(engine, 1);
      expect(actor.scale.x).toBe(5);
      expect(actor.scale.y).toBe(5);
    });

    it('can be scaled by a certain time vector overload', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleBy(ex.vec(4, 4), 4);

      scene.update(engine, 500);
      expect(actor.scale.x).toBe(3);
      expect(actor.scale.y).toBe(3);

      scene.update(engine, 500);
      scene.update(engine, 1);
      expect(actor.scale.x).toBe(5);
      expect(actor.scale.y).toBe(5);
    });

    it('can be scaled by a certain time vector overload', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleBy(ex.vec(4, 4), 4);

      scene.update(engine, 500);
      expect(actor.scale.x).toBe(3);
      expect(actor.scale.y).toBe(3);

      scene.update(engine, 500);
      scene.update(engine, 1);
      expect(actor.scale.x).toBe(5);
      expect(actor.scale.y).toBe(5);
    });

    it('can be stopped', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleBy(4, 4, 3);

      scene.update(engine, 500);

      actor.actions.clearActions();
      expect(actor.scale.x).toBe(2.5);
      expect(actor.scale.y).toBe(2.5);

      scene.update(engine, 500);
      expect(actor.scale.x).toBe(2.5);
      expect(actor.scale.y).toBe(2.5);
    });

    it('(with options) can be stopped', () => {
      expect(actor.scale.x).toBe(1);
      expect(actor.scale.y).toBe(1);

      actor.actions.scaleBy({ scaleOffset: ex.vec(4, 4), duration: 1250 });

      scene.update(engine, 500);

      actor.actions.clearActions();
      expect(actor.scale.x).toBe(2.6);
      expect(actor.scale.y).toBe(2.6);

      scene.update(engine, 500);
      expect(actor.scale.x).toBe(2.6);
      expect(actor.scale.y).toBe(2.6);
    });

    it('(with options) stops scaling after completion', () => {
      actor.actions.scaleTo({ scale: ex.vec(2, 2), duration: 1000 });

      scene.update(engine, 1000);
      expect(actor.scale.x).toBeCloseTo(2, 5);
      expect(actor.scale.y).toBeCloseTo(2, 5);

      // After completion, scale should NOT change on subsequent updates
      scene.update(engine, 1000);
      expect(actor.scale.x).toBeCloseTo(2, 5);
      expect(actor.scale.y).toBeCloseTo(2, 5);

      scene.update(engine, 5000);
      expect(actor.scale.x).toBeCloseTo(2, 5);
      expect(actor.scale.y).toBeCloseTo(2, 5);
    });

    it('(with options) scaleBy stops scaling after completion', () => {
      actor.actions.scaleBy({ scaleOffset: ex.vec(1, 1), duration: 1000 });

      scene.update(engine, 1000);
      expect(actor.scale.x).toBeCloseTo(2, 5);
      expect(actor.scale.y).toBeCloseTo(2, 5);

      scene.update(engine, 1000);
      expect(actor.scale.x).toBeCloseTo(2, 5);
      expect(actor.scale.y).toBeCloseTo(2, 5);

      scene.update(engine, 5000);
      expect(actor.scale.x).toBeCloseTo(2, 5);
      expect(actor.scale.y).toBeCloseTo(2, 5);
    });

    it('(with options) uses cloned start scale, not live reference', () => {
      actor.scale = ex.vec(1, 1);
      actor.actions.scaleTo({ scale: ex.vec(3, 3), duration: 1000 });

      // Halfway through, manually mutate the entity's scale (simulating external influence)
      scene.update(engine, 500);
      // Should be halfway: lerp(1, 3, 0.5) = 2
      expect(actor.scale.x).toBeCloseTo(2, 5);
      expect(actor.scale.y).toBeCloseTo(2, 5);

      // If _startScale aliased the live vector, mutating scale would corrupt the interpolation.
      // Force the scale to something wrong — the action should still interpolate correctly.
      actor.scale = ex.vec(100, 100);
      scene.update(engine, 250);
      // At t=0.75, should be lerp(1, 3, 0.75) = 2.5, NOT corrupted by the 100 mutation
      expect(actor.scale.x).toBeCloseTo(2.5, 5);
      expect(actor.scale.y).toBeCloseTo(2.5, 5);

      scene.update(engine, 250);
      expect(actor.scale.x).toBeCloseTo(3, 5);
      expect(actor.scale.y).toBeCloseTo(3, 5);
    });

    it('(with options) scaleBy uses cloned start scale, not live reference', () => {
      actor.scale = ex.vec(2, 2);
      actor.actions.scaleBy({ scaleOffset: ex.vec(2, 2), duration: 1000 });

      scene.update(engine, 500);
      // lerp(2, 4, 0.5) = 3
      expect(actor.scale.x).toBeCloseTo(3, 5);
      expect(actor.scale.y).toBeCloseTo(3, 5);

      actor.scale = ex.vec(100, 100);
      scene.update(engine, 250);
      // At t=0.75, should be lerp(2, 4, 0.75) = 3.5
      expect(actor.scale.x).toBeCloseTo(3.5, 5);
      expect(actor.scale.y).toBeCloseTo(3.5, 5);

      scene.update(engine, 250);
      expect(actor.scale.x).toBeCloseTo(4, 5);
      expect(actor.scale.y).toBeCloseTo(4, 5);
    });
  });

  describe('follow', () => {
    it('can work with another actor', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      const actorToFollow = new ex.Actor({ x: 10, y: 0 });
      scene.add(actorToFollow);
      actorToFollow.actions.moveTo(100, 0, 10);
      actor.actions.follow(actorToFollow);

      scene.update(engine, 0); // TODO extra update
      for (let i = 1; i < 10; i++) {
        scene.update(engine, 1000);
        expect(actor.pos.x).toBe(actorToFollow.pos.x - 10);
      }
    });
  });

  describe('meet', () => {
    it('can be reset', () => {
      const target = new ex.Actor({ x: 100, y: 0 });
      const meet = new ex.Meet(actor, target, 100);
      actor.actions.runAction(meet);

      scene.update(engine, 1000);
      scene.update(engine, 1000);
      expect(meet.isComplete()).toBe(true);

      meet.reset();
      actor.pos = ex.vec(0, 0);
      expect(meet.isComplete()).toBe(false);
    });

    it('can meet another actor', () => {
      expect(actor.pos.x).toBe(0);
      expect(actor.pos.y).toBe(0);

      // testing basic meet
      const actorToMeet = new ex.Actor({ x: 10, y: 0 });
      scene.add(actorToMeet);
      actorToMeet.actions.moveTo(100, 0, 10);
      actor.actions.meet(actorToMeet);

      scene.update(engine, 0); // TODO extra updated
      for (let i = 0; i < 9; i++) {
        scene.update(engine, 1000);
        expect(actor.pos.x).toBe(actorToMeet.pos.x - 10);
      }

      // actor should have caught up to actorToFollow since it stopped moving
      scene.update(engine, 1000);
      expect(actor.pos.x).toBe(actorToMeet.pos.x);
    });
  });

  describe('fade', () => {
    it('can be reset', () => {
      const fade = new ex.Fade(actor, 0, 1000);
      fade.update(1000);
      expect(fade.isComplete()).toBe(true);

      fade.reset();
      actor.graphics.opacity = 1;
      expect(fade.isComplete()).toBe(false);
    });

    it('can go from 1 from 0', () => {
      actor.graphics.opacity = 0;

      actor.actions.fade(1, 200);
      for (let i = 0; i < 10; i++) {
        scene.update(engine, 20);
      }

      expect(actor.graphics.opacity).toBe(1);
    });

    it('can go from 1 from 0 with large time steps', () => {
      actor.graphics.opacity = 0;

      actor.actions.fade(1, 200);
      for (let i = 0; i < 10; i++) {
        scene.update(engine, 115);
      }

      expect(actor.graphics.opacity).toBe(1);
    });

    it('can go back and forth from 0 to 1 (#512)', () => {
      actor.graphics.opacity = 0;

      actor.actions.fade(1, 200).fade(0, 200);
      for (let i = 0; i < 20; i++) {
        scene.update(engine, 20);
      }

      expect(actor.graphics.opacity).toBe(0);
    });

    it('can go back and forth from 0 to 1 more than once (#512)', () => {
      actor.graphics.opacity = 0;

      actor.actions.repeat((ctx) => ctx.fade(1, 200).fade(0, 200), 1);
      for (let i = 0; i < 40; i++) {
        scene.update(engine, 20);
      }

      expect(actor.graphics.opacity).toBe(0);
    });
  });

  describe('ActionQueue', () => {
    it('does not remove last action when removing non-existent action', () => {
      const queue = new ex.ActionQueue(actor);
      const action1 = new ex.Delay(100);
      const action2 = new ex.Delay(200);
      const nonExistentAction = new ex.Delay(300);

      queue.add(action1);
      queue.add(action2);
      expect(queue.getActions().length).toBe(2);

      // Try to remove action that was never added
      queue.remove(nonExistentAction);

      // Should still have both original actions
      expect(queue.getActions().length).toBe(2);
      expect(queue.getActions()).toContain(action1);
      expect(queue.getActions()).toContain(action2);
    });
  });

  describe('events', () => {
    it('emits actionstart event', () => {
      const spy = vi.fn();
      actor.actions.moveTo(20, 0, 20);
      actor.on('actionstart', spy);
      scene.update(engine, 500);
      scene.update(engine, 500);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ target: actor, action: expect.any(ex.MoveTo) }));
    });

    it('emits actioncomplete event', () => {
      const spy = vi.fn();
      actor.actions.moveTo(20, 0, 20);
      actor.on('actioncomplete', spy);
      for (let i = 0; i < 10; i++) {
        scene.update(engine, 200);
      }
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ target: actor, action: expect.any(ex.MoveTo) }));
    });

    it('emits actioncomplete with an action with ids', () => {
      const spy = vi.fn();
      // actor.actions.moveTo(20, 0, 20);
      const moveTo = new ex.MoveTo(actor, 20, 0, 20);
      const moveTo2 = new ex.MoveTo(actor, 20, 0, 20);
      actor.actions.runAction(moveTo);
      actor.on('actioncomplete', spy);
      for (let i = 0; i < 10; i++) {
        scene.update(engine, 200);
      }
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ target: actor, action: moveTo }));
      expect(moveTo.id).not.toEqual(moveTo2.id);
      expect(moveTo2.id).toEqual(moveTo.id + 1);
    });

    it('emits actionstart and actioncomplete events for each action in a repeat', () => {
      const startSpy = vi.fn();
      const completeSpy = vi.fn();
      actor.actions.repeat((ctx) => ctx.moveTo(20, 0, 20).moveTo(0, 0, 20), 1);
      actor.on('actionstart', startSpy);
      actor.on('actioncomplete', completeSpy);

      for (let i = 0; i < 10; i++) {
        scene.update(engine, 500);
      }

      const startCalls = startSpy.mock.calls;
      expect(startSpy).toHaveBeenCalledTimes(3);
      expect(startCalls[0][0]).toEqual(expect.objectContaining({ target: actor, action: expect.any(ex.Repeat) }));
      expect(startCalls[1][0]).toEqual(expect.objectContaining({ target: actor, action: expect.any(ex.MoveTo) }));
      expect(startCalls[2][0]).toEqual(expect.objectContaining({ target: actor, action: expect.any(ex.MoveTo) }));

      const completeCalls = completeSpy.mock.calls;
      expect(completeSpy).toHaveBeenCalledTimes(3);
      expect(completeCalls[0][0]).toEqual(expect.objectContaining({ target: actor, action: expect.any(ex.MoveTo) }));
      expect(completeCalls[1][0]).toEqual(expect.objectContaining({ target: actor, action: expect.any(ex.MoveTo) }));
      expect(completeCalls[2][0]).toEqual(expect.objectContaining({ target: actor, action: expect.any(ex.Repeat) }));
    });

    it('keeps the new first action when a callMethod clears and re-fills the queue', () => {
      const ran: string[] = [];
      actor.actions
        .callMethod(() => {
          actor.actions.clearActions();
          actor.actions.callMethod(() => ran.push('first-new')).callMethod(() => ran.push('second-new'));
        })
        .callMethod(() => ran.push('old'));

      actor.actions.update(100);
      actor.actions.update(100);
      actor.actions.update(100);
      actor.actions.update(100);

      expect(ran).toEqual(['first-new', 'second-new']);
    });

    it('keeps the new first action when an actioncomplete listener clears and re-fills the queue', () => {
      const ran: string[] = [];
      let once = true;
      actor.on('actioncomplete', () => {
        if (once) {
          once = false;
          actor.actions.clearActions();
          actor.actions.callMethod(() => ran.push('new'));
        }
      });
      actor.actions.callMethod(() => ran.push('old'));

      actor.actions.update(100);
      actor.actions.update(100);

      expect(ran).toEqual(['old', 'new']);
    });
  });
});
