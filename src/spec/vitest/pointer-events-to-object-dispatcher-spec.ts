import * as ex from '@excalibur';
import { PointerEventsToObjectDispatcher } from '../../engine/input/pointer-events-to-object-dispatcher';

/**
 * Builds a minimal stand-in for PointerEventReceiver.
 * Only the fields actually read by PointerEventsToObjectDispatcher are populated.
 */
function makeReceiver(
  overrides: {
    currentFrameDown?: ex.PointerEvent[];
    currentFrameUp?: ex.PointerEvent[];
    currentFrameMove?: ex.PointerEvent[];
    currentFrameCancel?: ex.PointerEvent[];
    currentFrameWheel?: any[];
    isDragging?: (id: number) => boolean;
    isDragStart?: (id: number) => boolean;
    isDragEnd?: (id: number) => boolean;
  } = {}
) {
  return {
    currentFrameDown: [],
    currentFrameUp: [],
    currentFrameMove: [],
    currentFrameCancel: [],
    currentFrameWheel: [],
    currentFramePointerCoords: new Map<number, ex.GlobalCoordinates>(),
    isDragging: () => false,
    isDragStart: () => false,
    isDragEnd: () => false,
    ...overrides
  } as unknown as ex.PointerEventReceiver;
}

/** Builds a PointerEvent with controllable type and pointerType. */
function makePointerEvent(type: 'down' | 'up' | 'move' | 'cancel', pointerType: ex.PointerType, pointerId = 0): ex.PointerEvent {
  const coords = new ex.GlobalCoordinates(ex.vec(0, 0), ex.vec(0, 0), ex.vec(0, 0));
  return new ex.PointerEvent(type, pointerId, ex.PointerButton.Unknown, pointerType, coords, new Event('pointerevent'));
}

/** Builds a simple object that satisfies the TObject constraint. */
function makeTrackedObject() {
  return { events: new ex.EventEmitter() };
}

describe('PointerEventsToObjectDispatcher', () => {
  describe('_processEnterLeaveAndEmit (enter conditions)', () => {
    it('fires pointerenter on the first frame any pointer appears over an object (mouse move, _entered path)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      // Object is under the pointer in the current frame, but has no last-frame entry → _entered is true
      dispatcher.addPointerToObject(obj, 0);

      const moveEvent = makePointerEvent('move', ex.PointerType.Mouse);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameMove: [moveEvent] }), [obj]);

      expect(emitSpy).toHaveBeenCalledWith('pointerenter', moveEvent);
    });

    it('fires pointerenter on touch down even when object was tracked in the previous frame (_entered is false)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      // Put object in last frame
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      // Object is still under the pointer this frame (touch down at same location)
      dispatcher.addPointerToObject(obj, 0);

      const downEvent = makePointerEvent('down', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameDown: [downEvent] }), [obj]);

      // _entered is false (object was in last frame), but isTouchOrPenEvent + down fires enter
      expect(emitSpy).toHaveBeenCalledWith('pointerenter', downEvent);
    });

    it('fires pointerenter on pen down even when object was tracked in the previous frame (_entered is false)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      dispatcher.addPointerToObject(obj, 0);

      const downEvent = makePointerEvent('down', ex.PointerType.Pen);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameDown: [downEvent] }), [obj]);

      expect(emitSpy).toHaveBeenCalledWith('pointerenter', downEvent);
    });

    it('does NOT fire pointerenter on mouse down when _entered is false (object was already tracked last frame)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      // Put object in last frame so _entered is false
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      dispatcher.addPointerToObject(obj, 0);

      const downEvent = makePointerEvent('down', ex.PointerType.Mouse);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameDown: [downEvent] }), [obj]);

      // Mouse down alone should not fire pointerenter; only move/_entered path applies for mouse
      expect(emitSpy).not.toHaveBeenCalledWith('pointerenter', expect.anything());
    });

    it('does NOT fire pointerenter when the event is cancelled (isActive = false)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);

      const downEvent = makePointerEvent('down', ex.PointerType.Touch);
      downEvent.cancel(); // event.isActive = false
      dispatcher.dispatchEvents(makeReceiver({ currentFrameDown: [downEvent] }), [obj]);

      expect(emitSpy).not.toHaveBeenCalledWith('pointerenter', expect.anything());
    });

    it('does NOT fire pointerenter when the object is inactive', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => false
      ); // isActive = false
      dispatcher.addPointerToObject(obj, 0);

      const downEvent = makePointerEvent('down', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameDown: [downEvent] }), [obj]);

      expect(emitSpy).not.toHaveBeenCalledWith('pointerenter', expect.anything());
    });

    it('does NOT fire pointerenter on touch down when the object is not under the pointer', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      // Object NOT added to current frame → not under pointer
      // Put in last frame only so we get into the dispatch block
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();

      const downEvent = makePointerEvent('down', ex.PointerType.Touch);
      // currentFrameDown has an event for pointer 0, but object is not under that pointer
      dispatcher.dispatchEvents(makeReceiver({ currentFrameDown: [downEvent] }), [obj]);

      expect(emitSpy).not.toHaveBeenCalledWith('pointerenter', expect.anything());
    });
  });

  describe('_processEnterLeaveAndEmit (leave conditions)', () => {
    it('fires pointerleave when a pointer moves off an object (_left path)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      // Object under pointer last frame…
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      // …but NOT under pointer this frame (pointer moved away)

      const moveEvent = makePointerEvent('move', ex.PointerType.Mouse);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameMove: [moveEvent] }), [obj]);

      expect(emitSpy).toHaveBeenCalledWith('pointerleave', moveEvent);
    });

    it('fires pointerleave on touch up while object is still under the pointer (_left is false)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      // Object was under pointer last frame…
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      // …and is still under pointer this frame (finger lifted at same location)
      dispatcher.addPointerToObject(obj, 0);

      const upEvent = makePointerEvent('up', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameUp: [upEvent] }), [obj]);

      // _left is false (object IS in current frame), but isTouchOrPenEvent + up fires leave
      expect(emitSpy).toHaveBeenCalledWith('pointerleave', upEvent);
    });

    it('fires pointerleave on pen up while object is still under the pointer (_left is false)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      dispatcher.addPointerToObject(obj, 0);

      const upEvent = makePointerEvent('up', ex.PointerType.Pen);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameUp: [upEvent] }), [obj]);

      expect(emitSpy).toHaveBeenCalledWith('pointerleave', upEvent);
    });

    it('does NOT fire pointerleave on mouse up when _left is false (object still under pointer)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      // Object in both last and current frames → _left is false
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      dispatcher.addPointerToObject(obj, 0);

      const upEvent = makePointerEvent('up', ex.PointerType.Mouse);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameUp: [upEvent] }), [obj]);

      // Mouse up alone should not fire pointerleave when pointer is still over the object
      expect(emitSpy).not.toHaveBeenCalledWith('pointerleave', expect.anything());
    });

    it('does NOT fire pointerleave when the event is cancelled (isActive = false)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      dispatcher.addPointerToObject(obj, 0);

      const upEvent = makePointerEvent('up', ex.PointerType.Touch);
      upEvent.cancel(); // event.isActive = false
      dispatcher.dispatchEvents(makeReceiver({ currentFrameUp: [upEvent] }), [obj]);

      expect(emitSpy).not.toHaveBeenCalledWith('pointerleave', expect.anything());
    });

    it('does NOT fire pointerleave when the object is inactive', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => false
      ); // isActive = false
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      dispatcher.addPointerToObject(obj, 0);

      const upEvent = makePointerEvent('up', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameUp: [upEvent] }), [obj]);

      expect(emitSpy).not.toHaveBeenCalledWith('pointerleave', expect.anything());
    });

    it('does NOT fire pointerleave on touch up when the object is not under the pointer', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      // Object in last frame but NOT in current frame (pointer moved away before lifting)
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      // Do not add to current frame

      // A move event is needed to get into the dispatch block; use pointer 1 so _left for 0 doesn't trigger
      // Instead just use the up event with a different pointer so neither _left nor the new condition fires
      const upEvent = makePointerEvent('up', ex.PointerType.Touch, 1); // different pointer id
      dispatcher.dispatchEvents(makeReceiver({ currentFrameUp: [upEvent] }), [obj]);

      expect(emitSpy).not.toHaveBeenCalledWith('pointerleave', expect.anything());
    });
  });

  describe('_processEnterLeaveAndEmit (drag variants)', () => {
    it('fires pointerdragenter on touch down when dragging', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      dispatcher.addPointerToObject(obj, 0);

      const downEvent = makePointerEvent('down', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameDown: [downEvent], isDragging: () => true }), [obj]);

      expect(emitSpy).toHaveBeenCalledWith('pointerdragenter', downEvent);
    });

    it('fires pointerdragleave on touch up when dragging', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();
      dispatcher.addPointerToObject(obj, 0);

      const upEvent = makePointerEvent('up', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameUp: [upEvent], isDragging: () => true }), [obj]);

      expect(emitSpy).toHaveBeenCalledWith('pointerdragleave', upEvent);
    });
  });

  describe('_processCancelAndEmit', () => {
    it('fires pointerleave then pointercancel on the object under a cancelled pointer', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);

      const cancelEvent = makePointerEvent('cancel', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameCancel: [cancelEvent] }), [obj]);

      expect(emitSpy).toHaveBeenCalledWith('pointerleave', cancelEvent);
      expect(emitSpy).toHaveBeenCalledWith('pointercancel', cancelEvent);
      const emitted = emitSpy.mock.calls.map((c) => c[0]);
      expect(emitted.indexOf('pointerleave')).toBeLessThan(emitted.indexOf('pointercancel'));
    });

    it('fires pointerdragend on cancel when the cancelled contact was a drag', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);

      const cancelEvent = makePointerEvent('cancel', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameCancel: [cancelEvent], isDragEnd: () => true }), [obj]);

      expect(emitSpy).toHaveBeenCalledWith('pointerdragend', cancelEvent);
    });

    it('fires pointerdragleave on cancel while the pointer still reports dragging', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);

      const cancelEvent = makePointerEvent('cancel', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameCancel: [cancelEvent], isDragging: () => true }), [obj]);

      expect(emitSpy).toHaveBeenCalledWith('pointerdragleave', cancelEvent);
    });

    it('does NOT fire pointerleave or pointercancel when the cancel event is deactivated (isActive = false)', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      dispatcher.addPointerToObject(obj, 0);

      const cancelEvent = makePointerEvent('cancel', ex.PointerType.Touch);
      cancelEvent.cancel(); // event.isActive = false
      dispatcher.dispatchEvents(makeReceiver({ currentFrameCancel: [cancelEvent] }), [obj]);

      expect(emitSpy).not.toHaveBeenCalledWith('pointerleave', expect.anything());
      expect(emitSpy).not.toHaveBeenCalledWith('pointercancel', expect.anything());
    });

    it('does NOT fire pointerleave on cancel when the object is not under the pointer', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => true
      );
      // Object in last frame only, not registered under the pointer this frame
      dispatcher.addPointerToObject(obj, 0);
      dispatcher.clear();

      const cancelEvent = makePointerEvent('cancel', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameCancel: [cancelEvent] }), [obj]);

      expect(emitSpy).not.toHaveBeenCalledWith('pointerleave', expect.anything());
      expect(emitSpy).not.toHaveBeenCalledWith('pointercancel', expect.anything());
    });

    it('does NOT fire pointerleave on cancel when the object is inactive', () => {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const obj = makeTrackedObject();
      const emitSpy = vi.spyOn(obj.events, 'emit');

      dispatcher.addObject(
        obj,
        () => false,
        () => false
      ); // isActive = false
      dispatcher.addPointerToObject(obj, 0);

      const cancelEvent = makePointerEvent('cancel', ex.PointerType.Touch);
      dispatcher.dispatchEvents(makeReceiver({ currentFrameCancel: [cancelEvent] }), [obj]);

      expect(emitSpy).not.toHaveBeenCalledWith('pointerleave', expect.anything());
      expect(emitSpy).not.toHaveBeenCalledWith('pointercancel', expect.anything());
    });
  });

  describe('overlapping objects', () => {
    /**
     * Two overlapping objects, `top` above `bottom`. `top` cancels the events in `cancelIn`.
     * Each frame lists which objects the pointer is over and which pointer events happened;
     * returns the enter and leave events each object received, in order.
     */
    function runFrames(
      cancelIn: string[],
      frames: { over: ('top' | 'bottom')[]; events: ('down' | 'up' | 'move')[] }[],
      pointerType = ex.PointerType.Mouse
    ) {
      const dispatcher = new PointerEventsToObjectDispatcher();
      const top = makeTrackedObject();
      const bottom = makeTrackedObject();
      const received: string[] = [];
      for (const [name, obj] of [
        ['top', top],
        ['bottom', bottom]
      ] as const) {
        dispatcher.addObject(
          obj,
          () => false,
          () => true
        );
        for (const type of ['pointerenter', 'pointerleave', 'pointerdown', 'pointermove']) {
          obj.events.on(type, (evt: ex.PointerEvent) => {
            if (type === 'pointerenter' || type === 'pointerleave') {
              received.push(`${name} ${type}`);
            }
            if (obj === top && cancelIn.includes(type)) {
              evt.cancel();
            }
          });
        }
      }
      for (const frame of frames) {
        for (const name of frame.over) {
          dispatcher.addPointerToObject(name === 'top' ? top : bottom, 0);
        }
        const events = frame.events.map((type) => makePointerEvent(type, pointerType));
        dispatcher.dispatchEvents(
          makeReceiver({
            currentFrameDown: events.filter((e) => e.type === 'down'),
            currentFrameUp: events.filter((e) => e.type === 'up'),
            currentFrameMove: events.filter((e) => e.type === 'move')
          }),
          [top, bottom]
        );
        dispatcher.clear();
      }
      return received;
    }

    const move = (...over: ('top' | 'bottom')[]) => ({ over, events: ['move' as const] });

    it('fires pointerenter on an object that cancels the move in its own pointermove handler', () => {
      expect(runFrames(['pointermove'], [move(), move('top'), move()])).toEqual(['top pointerenter', 'top pointerleave']);
    });

    it('fires pointerleave on the object below when the object above takes the pointer by cancelling its moves', () => {
      const received = runFrames(['pointermove'], [move(), move('bottom'), move('bottom', 'top'), move('bottom'), move()]);

      expect(received).toEqual([
        'bottom pointerenter',
        // pointer moves onto the top object, which cancels the move
        'top pointerenter',
        'bottom pointerleave',
        // pointer moves back to the bottom object only
        'top pointerleave',
        'bottom pointerenter',
        'bottom pointerleave'
      ]);
    });

    it('does not repeat pointerleave on the covered object while the pointer stays over the object above', () => {
      const still = { over: ['bottom', 'top'] as ('top' | 'bottom')[], events: [] };
      const received = runFrames(
        ['pointermove'],
        [move('bottom'), move('bottom', 'top'), still, move('bottom', 'top'), move('bottom', 'top')]
      );

      expect(received).toEqual(['bottom pointerenter', 'top pointerenter', 'bottom pointerleave']);
    });

    it('does not fire pointerleave on an object whose pointerenter the object above cancelled', () => {
      const received = runFrames(['pointerenter'], [move(), move('bottom', 'top'), move('bottom', 'top'), move()]);

      expect(received).toEqual(['top pointerenter', 'top pointerleave']);
    });

    it('fires pointerenter on an object whose pointerenter was cancelled once the object above is no longer under the pointer', () => {
      const received = runFrames(['pointerenter'], [move(), move('bottom', 'top'), move('bottom'), move()]);

      expect(received).toEqual(['top pointerenter', 'top pointerleave', 'bottom pointerenter', 'bottom pointerleave']);
    });

    it('keeps the object below entered when the object above only cancels pointerenter or pointerdown', () => {
      const path = [
        move('bottom'),
        move('bottom', 'top'),
        { over: ['bottom', 'top'] as ('top' | 'bottom')[], events: ['down' as const] },
        move('bottom', 'top'),
        move('bottom')
      ];
      const expected = ['bottom pointerenter', 'top pointerenter', 'top pointerleave'];

      expect(runFrames(['pointerenter'], path)).toEqual(expected);
      expect(runFrames(['pointerdown'], path)).toEqual(expected);
      expect(runFrames([], path)).toEqual(expected);
    });

    it('fires a single pointerleave on a touched object that is covered and then released', () => {
      const received = runFrames(
        ['pointermove'],
        [{ over: ['bottom', 'top'], events: ['down'] }, move('bottom', 'top'), { over: ['bottom', 'top'], events: ['up'] }],
        ex.PointerType.Touch
      );

      expect(received).toEqual(['top pointerenter', 'bottom pointerenter', 'bottom pointerleave', 'top pointerleave']);
    });
  });
});
