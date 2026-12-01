import * as ex from '@excalibur';
import { TestUtils } from '../__util__/test-utils';

describe('A pointer', () => {
  let engine: ex.Engine = null as any;

  /**
   * Helper to make a mouse event in the test
   * @param type
   * @param target
   * @param button
   * @param x
   * @param y
   */
  function executeMouseEvent(
    type: string,
    target: HTMLElement,
    button: ex.NativePointerButton = null as any,
    x: number = 0,
    y: number = 0
  ) {
    const evt = new PointerEvent(type, {
      clientX: x,
      clientY: y,
      button: button
    });

    target.dispatchEvent(evt);
  }

  beforeEach(async () => {
    engine = TestUtils.engine(
      {
        pointerScope: ex.PointerScope.Document
      },
      ['use-canvas-context']
    );
    await TestUtils.runToReady(engine);

    const clock = engine.clock as ex.TestClock;
    clock.step(1);
  });

  afterEach(() => {
    engine.stop();
    engine.dispose();
    engine = null as any;
  });

  it('should detect pointer event', () => {
    expect((<any>window).PointerEvent).toBeDefined();
  });

  it('should fire pointerdown events', () => {
    let eventLeftFired = false;
    let eventRightFired = false;
    let eventMiddleFired = false;
    engine.input.pointers.primary.on('down', (ev: ex.PointerEvent) => {
      if (ev.button === ex.PointerButton.Left) {
        eventLeftFired = true;
      }
      if (ev.button === ex.PointerButton.Right) {
        eventRightFired = true;
      }
      if (ev.button === ex.PointerButton.Middle) {
        eventMiddleFired = true;
      }
    });

    executeMouseEvent('pointerdown', <any>document, ex.NativePointerButton.Left);
    executeMouseEvent('pointerdown', <any>document, ex.NativePointerButton.Right);
    executeMouseEvent('pointerdown', <any>document, ex.NativePointerButton.Middle);
    // process pointer events
    engine.currentScene.update(engine, 0);

    expect(eventLeftFired, 'left should fire').toBe(true);
    expect(eventRightFired, 'right should fire').toBe(true);
    expect(eventMiddleFired, 'middle should fire').toBe(true);
  });

  it('should fire pointerup events', () => {
    let eventLeftFired = false;
    let eventRightFired = false;
    let eventMiddleFired = false;

    engine.input.pointers.primary.on('up', function (ev: ex.PointerEvent) {
      if (ev.button === ex.PointerButton.Left) {
        eventLeftFired = true;
      }
      if (ev.button === ex.PointerButton.Right) {
        eventRightFired = true;
      }
      if (ev.button === ex.PointerButton.Middle) {
        eventMiddleFired = true;
      }
    });

    executeMouseEvent('pointerup', <any>document, ex.NativePointerButton.Left);
    executeMouseEvent('pointerup', <any>document, ex.NativePointerButton.Right);
    executeMouseEvent('pointerup', <any>document, ex.NativePointerButton.Middle);
    // process pointer events
    engine.currentScene.update(engine, 0);

    expect(eventLeftFired, 'left should fire').toBeTruthy();
    expect(eventRightFired, 'right should fire').toBeTruthy();
    expect(eventMiddleFired, 'middle should fire').toBeTruthy();
  });

  it('should fire pointermove events', () => {
    let eventMoveFired = false;

    engine.input.pointers.primary.on('move', function (ev: ex.PointerEvent) {
      eventMoveFired = true;
    });

    executeMouseEvent('pointermove', <any>document);
    // process pointer events
    engine.currentScene.update(engine, 0);

    expect(eventMoveFired).toBeTruthy();
  });

  it('should update last position on down and move', () => {
    executeMouseEvent('pointerdown', <any>document, null as any, 10, 800);
    // process pointer events
    engine.currentScene.update(engine, 0);
    expect(engine.input.pointers.primary.lastPagePos.x).toBe(10);
    expect(engine.input.pointers.primary.lastPagePos.y).toBe(800);

    executeMouseEvent('pointermove', <any>document, null as any, 100, 200);
    // process pointer events
    engine.currentScene.update(engine, 0);

    expect(engine.input.pointers.primary.lastPagePos.x).toBe(100);
    expect(engine.input.pointers.primary.lastPagePos.y).toBe(200);

    executeMouseEvent('pointermove', <any>document, null as any, 300, 400);
    // process pointer events
    engine.currentScene.update(engine, 0);

    expect(engine.input.pointers.primary.lastPagePos.x).toBe(300);
    expect(engine.input.pointers.primary.lastPagePos.y).toBe(400);
  });

  it('should dispatch events in z order high to low', () => {
    const actualOrder = [] as any;

    const actor1 = new ex.Actor({ x: 50, y: 50, width: 100, height: 100 });
    actor1.z = 0;
    actor1.on('pointerdown', (e) => {
      actualOrder.push('actor1');
    });
    const actor2 = new ex.Actor({ x: 50, y: 50, width: 100, height: 100 });
    actor2.z = 1;
    actor2.on('pointerdown', (e) => {
      actualOrder.push('actor2');
    });
    const actor3 = new ex.Actor({ x: 50, y: 50, width: 100, height: 100 });
    actor3.z = 2;
    actor3.on('pointerdown', (e) => {
      actualOrder.push('actor3');
    });
    const actor4 = new ex.Actor({ x: 50, y: 50, width: 100, height: 100 });
    actor4.z = 3;
    actor4.on('pointerdown', (e) => {
      actualOrder.push('actor4');
    });

    engine.add(actor1);
    engine.add(actor2);
    engine.add(actor3);
    engine.add(actor4);

    executeMouseEvent('pointerdown', <any>document, null as any, 50, 50);

    // process pointer events
    engine.currentScene.update(engine, 0);

    expect(actualOrder).toEqual(['actor4', 'actor3', 'actor2', 'actor1']);
  });

  it('should dispatch events on colliders correctly using geometry containment', () => {
    const pointerSpy = vi.fn();

    const actor1 = new ex.Actor({ x: 50, y: 50, radius: 50 });
    actor1.z = 0;
    actor1.on('pointerdown', (e) => {
      pointerSpy(e.worldPos);
    });

    engine.add(actor1);

    executeMouseEvent('pointerdown', <any>document, null as any, 100, 100);
    engine.currentScene.update(engine, 0);
    expect(pointerSpy).not.toHaveBeenCalled();

    executeMouseEvent('pointerdown', <any>document, null as any, 0, 0);
    engine.currentScene.update(engine, 0);
    expect(pointerSpy).not.toHaveBeenCalled();

    executeMouseEvent('pointerdown', <any>document, null as any, 50, 50);
    engine.currentScene.update(engine, 0);
    expect(pointerSpy).toHaveBeenCalledWith(ex.vec(50, 50));

    executeMouseEvent('pointerdown', <any>document, null as any, Math.cos(0) * 50, 0);
    engine.currentScene.update(engine, 0);
    expect(pointerSpy).toHaveBeenCalledWith(ex.vec(Math.cos(0) * 50, 0));

    executeMouseEvent('pointerdown', <any>document, null as any, Math.cos(0) * 50.1, 0);
    engine.currentScene.update(engine, 0);
    expect(pointerSpy).not.toHaveBeenCalledWith(ex.vec(Math.cos(0) * 50.1, 0));
  });

  it('should not dispatch canceled events to the top level', () => {
    const actor1 = new ex.Actor({ x: 50, y: 50, width: 100, height: 100 });

    const spyActorDown = vi.fn();
    actor1.on('pointerdown', (e) => {
      spyActorDown();
      e.cancel();
    });
    const spyActorUp = vi.fn();
    actor1.on('pointerup', (e) => {
      spyActorUp();
      e.cancel();
    });
    const spyActorMove = vi.fn();
    actor1.on('pointermove', (e) => {
      spyActorMove();
      e.cancel();
    });
    const spyActorWheel = vi.fn();
    actor1.on('pointerwheel', (e) => {
      spyActorWheel();
      e.cancel();
    });
    engine.add(actor1);

    const spyTopLevelPointerDown = vi.fn();
    engine.input.pointers.primary.on('down', spyTopLevelPointerDown);
    engine.input.pointers.on('down', spyTopLevelPointerDown);
    const spyTopLevelPointerUp = vi.fn();
    engine.input.pointers.primary.on('up', spyTopLevelPointerUp);
    engine.input.pointers.on('up', spyTopLevelPointerUp);
    const spyTopLevelPointerMove = vi.fn();
    engine.input.pointers.primary.on('move', spyTopLevelPointerMove);
    engine.input.pointers.on('move', spyTopLevelPointerMove);
    const spyTopLevelPointerWheel = vi.fn();
    engine.input.pointers.primary.on('wheel', spyTopLevelPointerWheel);
    engine.input.pointers.on('wheel', spyTopLevelPointerWheel);

    executeMouseEvent('pointerdown', <any>document, null as any, 50, 50);
    executeMouseEvent('pointerup', <any>document, null as any, 50, 50);
    executeMouseEvent('pointermove', <any>document, null as any, 50, 50);
    executeMouseEvent('wheel', <any>document, null as any, 50, 50);

    // process pointer events
    engine.currentScene.update(engine, 0);

    expect(spyActorDown).toHaveBeenCalledTimes(1);
    expect(spyTopLevelPointerDown).not.toHaveBeenCalled();

    expect(spyActorUp).toHaveBeenCalledTimes(1);
    expect(spyTopLevelPointerUp).not.toHaveBeenCalled();

    expect(spyActorMove).toHaveBeenCalledTimes(1);
    expect(spyTopLevelPointerMove).not.toHaveBeenCalled();

    expect(spyActorWheel).toHaveBeenCalledTimes(1);
    expect(spyTopLevelPointerWheel).not.toHaveBeenCalled();
  });

  it('should update the pointer pos when the camera moves', () => {
    const oldMargin = document.body.style.margin;
    const oldPadding = document.body.style.padding;
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    executeMouseEvent('pointerdown', <any>document, null as any, 10, 10);
    engine.currentScene.update(engine, 0);
    expect(engine.input.pointers.primary.lastWorldPos).toEqual(ex.vec(10, 10));
    expect(engine.input.pointers.primary.lastScreenPos).toEqual(ex.vec(10, 10));
    expect(engine.input.pointers.primary.lastPagePos).toEqual(ex.vec(10, 10));

    expect(engine.currentScene.camera.hasChanged).toBe(false);
    engine.currentScene.camera.pos = ex.vec(1000, 1000);
    expect(engine.currentScene.camera.hasChanged).toBe(true);
    engine.currentScene.update(engine, 0);
    expect(engine.input.pointers.primary.lastWorldPos).toEqual(ex.vec(760, 760));
    expect(engine.input.pointers.primary.lastScreenPos).toEqual(ex.vec(10, 10));
    expect(engine.input.pointers.primary.lastPagePos).toEqual(ex.vec(10, 10));

    document.body.style.margin = oldMargin;
    document.body.style.padding = oldPadding;
  });

  it('should dispatch point events on screen elements', () => {
    const pointerDownSpy = vi.fn();
    const screenElement = new ex.ScreenElement({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      color: ex.Color.Red
    });
    screenElement.on('pointerdown', pointerDownSpy);

    engine.add(screenElement);

    executeMouseEvent('pointerdown', <any>document, null as any, 50, 50);
    executeMouseEvent('pointerdown', <any>document, null as any, 50, 150);
    executeMouseEvent('pointerdown', <any>document, null as any, 150, 50);
    executeMouseEvent('pointerdown', <any>document, null as any, 150, 150);
    executeMouseEvent('pointerdown', <any>document, null as any, 100, 100);

    engine.currentScene.update(engine, 0);

    expect(pointerDownSpy).toHaveBeenCalledTimes(5);

    pointerDownSpy.mockReset();

    executeMouseEvent('pointerdown', <any>document, null as any, 49, 49);
    executeMouseEvent('pointerdown', <any>document, null as any, 49, 151);
    executeMouseEvent('pointerdown', <any>document, null as any, 151, 49);
    executeMouseEvent('pointerdown', <any>document, null as any, 151, 151);

    engine.currentScene.update(engine, 0);

    expect(pointerDownSpy).toHaveBeenCalledTimes(0);
  });

  it('can have pointer event canceled', () => {
    const actualOrder = [] as any;

    const actor1 = new ex.Actor({ x: 50, y: 50, width: 100, height: 100 });
    actor1.z = 0;
    actor1.on('pointerdown', (e) => {
      actualOrder.push('actor1');
    });
    const actor2 = new ex.Actor({ x: 50, y: 50, width: 100, height: 100 });
    actor2.z = 1;
    actor2.on('pointerdown', (e) => {
      actualOrder.push('actor2');
    });
    const actor3 = new ex.Actor({ x: 50, y: 50, width: 100, height: 100 });
    actor3.z = 2;
    actor3.on('pointerdown', (e) => {
      actualOrder.push('actor3');
      e.cancel();
    });
    const actor4 = new ex.Actor({ x: 50, y: 50, width: 100, height: 100 });
    actor4.z = 3;
    actor4.on('pointerdown', (e) => {
      actualOrder.push('actor4');
    });

    engine.add(actor1);
    engine.add(actor2);
    engine.add(actor3);
    engine.add(actor4);

    executeMouseEvent('pointerdown', <any>document, null as any, 50, 50);

    // process pointer events
    engine.currentScene.update(engine, 0);

    expect(actualOrder).toEqual(['actor4', 'actor3']);
  });

  it('moves pointerenter and pointerleave to the actor above when it cancels the pointer moves', () => {
    const received = [] as string[];

    // back covers x 0-200, front covers x 100-300, so they overlap at x 100-200
    const back = new ex.Actor({ x: 100, y: 100, width: 200, height: 100 });
    back.z = 10;
    const front = new ex.Actor({ x: 200, y: 100, width: 200, height: 100 });
    front.z = 20;
    for (const [name, actor] of [
      ['back', back],
      ['front', front]
    ] as const) {
      actor.on('pointerenter', () => received.push(`${name} enter`));
      actor.on('pointerleave', () => received.push(`${name} leave`));
    }
    front.on('pointermove', (e) => e.cancel());

    engine.add(back);
    engine.add(front);

    for (const x of [50, 150, 160, 50, 500]) {
      executeMouseEvent('pointermove', <any>document, null as any, x, 100);
      engine.currentScene.update(engine, 0);
    }

    expect(received).toEqual([
      // over the back actor only
      'back enter',
      // over both: the front actor takes the pointer
      'front enter',
      'back leave',
      // back to the back actor only
      'front leave',
      'back enter',
      // off both
      'back leave'
    ]);
  });

  it('can click on screen locked actors', () => {
    const clickSpy = vi.fn();
    const actor1 = new ex.Actor({
      pos: ex.vec(50, 50),
      width: 100,
      height: 100,
      coordPlane: ex.CoordPlane.Screen
    });
    actor1.on('pointerdown', clickSpy);
    engine.currentScene.camera.pos = ex.vec(1000, 1000);
    engine.currentScene.camera.draw(engine.graphicsContext);

    engine.add(actor1);

    executeMouseEvent('pointerdown', <any>document, null as any, 50, 50);

    engine.currentScene.update(engine, 0);
    // process pointer events
    expect(clickSpy).toHaveBeenCalled();
  });

  describe('at the engine level', () => {
    it('should fire pointer up events', () => {
      const upHandler = vi.fn();
      engine.input.pointers.on('up', upHandler);

      executeMouseEvent('pointerup', <any>document, null as any, 50, 50);

      // process pointer events
      engine.currentScene.update(engine, 0);

      expect(upHandler).toHaveBeenCalledTimes(1);
    });

    it('should fire pointer down events', () => {
      const downHandler = vi.fn();
      engine.input.pointers.on('down', downHandler);

      executeMouseEvent('pointerdown', <any>document, null as any, 50, 50);

      // process pointer events
      engine.currentScene.update(engine, 0);

      expect(downHandler).toHaveBeenCalledTimes(1);
    });

    it('should fire pointer move events', () => {
      const moveHandler = vi.fn();
      engine.input.pointers.on('move', moveHandler);

      executeMouseEvent('pointermove', <any>document, null as any, 50, 50);

      // process pointer events
      engine.currentScene.update(engine, 0);

      expect(moveHandler).toHaveBeenCalledTimes(1);
    });

    it('should fire wheel events', () => {
      const wheelHandler = vi.fn();
      engine.input.pointers.on('wheel', wheelHandler);

      executeMouseEvent('wheel', <any>document, null as any, 50, 50);

      // process pointer events
      engine.currentScene.update(engine, 0);

      expect(wheelHandler).toHaveBeenCalledTimes(1);
    });
  });

  describe('detach', () => {
    it('should properly remove wheel event listeners on detach', () => {
      const receiver = engine.input.pointers as any;
      const target = receiver.target;

      const removeEventListenerSpy = vi.spyOn(target, 'removeEventListener');

      receiver.detach();

      // Should call removeEventListener, not addEventListener, for wheel events
      const wheelCalls = removeEventListenerSpy.mock.calls.filter(
        (call) => call[0] === 'wheel' || call[0] === 'mousewheel' || call[0] === 'MozMousePixelScroll'
      );
      expect(wheelCalls.length).toBeGreaterThan(0);

      removeEventListenerSpy.mockRestore();
    });
  });

  describe('without a PointerSystem', () => {
    it('should still clear per-frame events so the receiver arrays do not leak (#3356)', () => {
      const receiver = engine.input.pointers as any;

      // Remove the PointerSystem from the scene - previously this meant nothing cleared the
      // receiver's currentFrame* arrays, leaking memory on every native pointer event.
      const pointerSystem = engine.currentScene.world.get(ex.PointerSystem)!;
      engine.currentScene.world.remove(pointerSystem);
      expect(engine.currentScene.world.get(ex.PointerSystem)).toBeFalsy();

      const clock = engine.clock as ex.TestClock;

      for (let i = 0; i < 5; i++) {
        executeMouseEvent('pointerdown', <any>document, ex.NativePointerButton.Left, 10, 10);
        executeMouseEvent('pointermove', <any>document, null as any, 15, 15);
        executeMouseEvent('pointerup', <any>document, ex.NativePointerButton.Left, 10, 10);
        // advance a full frame
        clock.step(16);
      }

      // The arrays must be flushed each frame even though no PointerSystem is present
      expect(receiver.currentFrameDown.length).toBe(0);
      expect(receiver.currentFrameMove.length).toBe(0);
      expect(receiver.currentFrameUp.length).toBe(0);
      expect(receiver.currentFrameCancel.length).toBe(0);
      expect(receiver.currentFrameWheel.length).toBe(0);
    });
  });
});
