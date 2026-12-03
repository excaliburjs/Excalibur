import type { EventEmitter } from '../event-emitter';
import type { PointerEvent } from './pointer-event';
import type { GlobalCoordinates } from '../math';
import type { PointerEventReceiver } from './pointer-event-receiver';
import { RentalPool } from '../util/rental-pool';
import { PointerType } from './pointer-type';

/**
 * Signals that an object has nested pointer events on nested objects that are not an Entity with
 * a PointerComponent. For example TileMap Tiles
 */
export interface HasNestedPointerEvents {
  _dispatchPointerEvents(receiver: PointerEventReceiver): void;
  _processPointerToObject(receiver: PointerEventReceiver): void;
}

/**
 *
 */
function hasNestedEvents(object: any): object is HasNestedPointerEvents {
  return object && object._dispatchPointerEvents && object._processPointerToObject;
}

export class PointerTargetObjectProxy<TObject extends { events: EventEmitter }> {
  public object!: TObject;
  public contains!: (point: GlobalCoordinates) => boolean;
  public active!: () => boolean;
  public get events(): EventEmitter {
    return this.object.events;
  }
  public init(object: TObject, contains: (point: GlobalCoordinates) => boolean, active: () => boolean): void {
    this.object = object;
    this.contains = contains;
    this.active = active;
  }
}

export class PointerEventsToObjectDispatcher<TObject extends { events: EventEmitter }> {
  private _proxyPool = new RentalPool(
    () => new PointerTargetObjectProxy<TObject>(),
    (p) => p,
    100
  );
  private _objectToProxy = new Map<TObject, PointerTargetObjectProxy<TObject>>();
  private _proxies: PointerTargetObjectProxy<TObject>[] = [];

  /**
   * Tracks an object to associate with pointers and their events
   * @param object
   * @param contains
   * @param active
   */
  public addObject(object: TObject, contains: (point: GlobalCoordinates) => boolean, active: () => boolean): void {
    const proxy = this._proxyPool.rent(false);
    proxy.init(object, contains, active);
    this._proxies.push(proxy);
    this._objectToProxy.set(object, proxy);
  }

  public _getProxy(object: TObject): PointerTargetObjectProxy<TObject> {
    const proxy = this._objectToProxy.get(object);
    if (proxy) {
      return proxy;
    }
    throw new Error('No PointerTargetProxy for object');
  }

  /**
   * Untracks an object associated with pointers and their events
   * @param object
   */
  public removeObject(object: TObject): void {
    const proxy = this._objectToProxy.get(object);
    if (proxy) {
      const index = this._proxies.indexOf(proxy);
      this._objectToProxy.delete(object);
      if (index > -1) {
        this._proxies.splice(index, 1);
      }
      this._hovered.delete(proxy);
      this._covered.delete(proxy);
      this._blocked.delete(proxy);
      this._proxyPool.return(proxy);
    }
  }

  /**
   * Pointers each object has received a pointerenter for, without a pointerleave since
   */
  private _hovered = new Map<PointerTargetObjectProxy<any>, Set<number>>();
  /**
   * Pointers each object is covered from, because an object above it cancelled the pointer's move
   */
  private _covered = new Map<PointerTargetObjectProxy<any>, Set<number>>();
  /**
   * Pointers each object was about to get a pointerenter for when an object above cancelled the event
   */
  private _blocked = new Map<PointerTargetObjectProxy<any>, Set<number>>();

  private _hasPointer(map: Map<PointerTargetObjectProxy<any>, Set<number>>, object: PointerTargetObjectProxy<any>, pointerId: number) {
    return !!map.get(object)?.has(pointerId);
  }

  private _setPointer(
    map: Map<PointerTargetObjectProxy<any>, Set<number>>,
    object: PointerTargetObjectProxy<any>,
    pointerId: number,
    value: boolean
  ) {
    let pointers = map.get(object);
    if (value) {
      if (!pointers) {
        pointers = new Set<number>();
        map.set(object, pointers);
      }
      pointers.add(pointerId);
    } else if (pointers) {
      pointers.delete(pointerId);
      if (pointers.size === 0) {
        map.delete(object);
      }
    }
  }

  private _lastFrameObjectToPointers = new Map<PointerTargetObjectProxy<any>, number[]>();
  private _currentFrameObjectToPointers = new Map<PointerTargetObjectProxy<any>, number[]>();
  private _objectCurrentlyUnderPointer(object: PointerTargetObjectProxy<any>, pointerId: number): boolean {
    return !!(this._currentFrameObjectToPointers.has(object) && this._currentFrameObjectToPointers.get(object)!.includes(pointerId));
  }

  private _objectWasUnderPointer(object: PointerTargetObjectProxy<any>, pointerId: number): boolean {
    return !!(this._lastFrameObjectToPointers.has(object) && this._lastFrameObjectToPointers.get(object)!.includes(pointerId));
  }

  private _entered(object: PointerTargetObjectProxy<any>, pointerId: number): boolean {
    return this._objectCurrentlyUnderPointer(object, pointerId) && !this._lastFrameObjectToPointers.has(object);
  }

  private _left(object: PointerTargetObjectProxy<any>, pointerId: number): boolean {
    return !this._currentFrameObjectToPointers.has(object) && this._objectWasUnderPointer(object, pointerId);
  }

  /**
   * Manually associate a pointer id with an object.
   *
   * This assumes you've checked that the pointer is indeed over the object.
   */
  public addPointerToObject(object: TObject, pointerId: number): void {
    const maybeProxy = this._objectToProxy.get(object);
    if (maybeProxy) {
      this._addPointerToProxy(maybeProxy, pointerId);
    }
  }

  private _addPointerToProxy(object: PointerTargetObjectProxy<any>, pointerId: number): void {
    if (!this._currentFrameObjectToPointers.has(object)) {
      this._currentFrameObjectToPointers.set(object, [pointerId]);
      return;
    }
    const pointers = this._currentFrameObjectToPointers.get(object)!;
    this._currentFrameObjectToPointers.set(object, pointers.concat(pointerId));
  }

  /**
   * Dispatches the appropriate pointer events in sortedObject order on tracked objects
   * @param receiver
   * @param sortedObjects
   */
  public dispatchEvents(receiver: PointerEventReceiver, sortedObjects?: TObject[]) {
    const lastFrameEntities = new Set(this._lastFrameObjectToPointers.keys());
    const currentFrameEntities = new Set(this._currentFrameObjectToPointers.keys());
    // Filter preserves z order
    let lastMovePerPointer: Map<number, PointerEvent>;
    let lastUpPerPointer: Map<number, PointerEvent>;
    let lastDownPerPointer: Map<number, PointerEvent>;

    let sortedObjectsProxies: PointerTargetObjectProxy<TObject>[] = [];
    if (sortedObjects) {
      for (let i = 0; i < sortedObjects.length; i++) {
        const object = sortedObjects[i];
        const proxy = this._getProxy(object);
        sortedObjectsProxies.push(proxy);
        // TODO it might be faster to "just" maintain a sorted list from last/current frame
        // this will require some more engineering to accurately track z index changes over time
      }
    } else {
      // eschew sorted order just use last/current frame entities in any order
      // TODO use Set.union when it's more supported by the last 5 Safari versions
      const unsortedObjectProxies = new Set(lastFrameEntities);
      for (const other of currentFrameEntities) {
        unsortedObjectProxies.add(other);
      }
      sortedObjectsProxies = Array.from(unsortedObjectProxies);
    }

    // Events that were not cancelled before dispatch, so a cancel seen during dispatch came from an object above
    const activeAtStart = new Set<PointerEvent>();
    for (const events of [receiver.currentFrameDown, receiver.currentFrameUp, receiver.currentFrameMove]) {
      for (const event of events) {
        if (event.isActive) {
          activeAtStart.add(event);
        }
      }
    }
    // Moves cancelled by an object's pointermove handlers: that object takes the pointer, covering the objects below
    const coveringMoves = new Set<PointerEvent>();
    // Pointers that are over an object above the one being dispatched
    const pointersOverObjectsAbove = new Set<number>();

    // Dispatch events in proxy z order
    for (let i = 0; i < sortedObjectsProxies.length; i++) {
      const proxy = sortedObjectsProxies[i];
      const isTracked = lastFrameEntities.has(proxy) || currentFrameEntities.has(proxy);
      // The events still active when this object's turn comes, before it or its nested objects can cancel them
      let activeForObject: Set<PointerEvent> | undefined;
      if (isTracked) {
        activeForObject = new Set<PointerEvent>();
        for (const event of activeAtStart) {
          if (event.isActive) {
            activeForObject.add(event);
          }
        }
      }
      if (hasNestedEvents(proxy.object)) {
        proxy.object._dispatchPointerEvents(receiver);
      }
      if (isTracked && activeForObject) {
        lastDownPerPointer = this._processDownAndEmit(receiver, proxy);

        lastUpPerPointer = this._processUpAndEmit(receiver, proxy);

        lastMovePerPointer = this._processMoveAndEmit(receiver, proxy);

        for (const event of receiver.currentFrameMove) {
          if (activeForObject.has(event) && !event.isActive) {
            coveringMoves.add(event);
          }
        }

        const lastUpDownMoveEvents = [...lastMovePerPointer.values(), ...lastDownPerPointer.values(), ...lastUpPerPointer.values()];
        this._processEnterLeaveAndEmit(
          receiver,
          proxy,
          lastUpDownMoveEvents,
          activeAtStart,
          activeForObject,
          coveringMoves,
          pointersOverObjectsAbove
        );

        this._processCancelAndEmit(receiver, proxy);

        this._processWheelAndEmit(receiver, proxy);

        const pointersOverProxy = this._currentFrameObjectToPointers.get(proxy);
        if (pointersOverProxy && proxy.active()) {
          for (const pointerId of pointersOverProxy) {
            pointersOverObjectsAbove.add(pointerId);
          }
        }
      }
    }
  }

  /**
   * Given the tracked objects, update pointer containment given the provided contains()
   * @param receiver
   * @param objects
   */
  public processPointerToObject(receiver: PointerEventReceiver, objects: TObject[]) {
    // Pre-process find entities under pointers
    for (let objectIndex = 0; objectIndex < objects.length; objectIndex++) {
      const object = objects[objectIndex];
      const proxy = this._getProxy(object);
      if (hasNestedEvents(object)) {
        object._processPointerToObject(receiver);
      }
      for (const [pointerId, pos] of receiver.currentFramePointerCoords.entries()) {
        if (proxy.contains(pos)) {
          this._addPointerToProxy(proxy, pointerId);
        }
      }
    }
  }

  /**
   * Clear current frames pointer-object associations and track last frame pointer-object associations
   */
  public clear() {
    this._lastFrameObjectToPointers.clear();
    this._lastFrameObjectToPointers = new Map<PointerTargetObjectProxy<any>, number[]>(this._currentFrameObjectToPointers);
    this._currentFrameObjectToPointers.clear();
  }

  private _processDownAndEmit(receiver: PointerEventReceiver, object: PointerTargetObjectProxy<any>): Map<number, PointerEvent> {
    const lastDownPerPointer = new Map<number, PointerEvent>();
    // Loop through down and dispatch to entities
    for (const event of receiver.currentFrameDown) {
      if (event.isActive && this._objectCurrentlyUnderPointer(object, event.pointerId)) {
        object.events.emit('pointerdown', event as any);
        if (receiver.isDragStart(event.pointerId)) {
          object.events.emit('pointerdragstart', event as any);
        }
      }
      lastDownPerPointer.set(event.pointerId, event);
    }
    return lastDownPerPointer;
  }

  private _processUpAndEmit(receiver: PointerEventReceiver, object: PointerTargetObjectProxy<any>): Map<number, PointerEvent> {
    const lastUpPerPointer = new Map<number, PointerEvent>();
    // Loop through up and dispatch to entities
    for (const event of receiver.currentFrameUp) {
      if (event.isActive && this._objectCurrentlyUnderPointer(object, event.pointerId)) {
        object.events.emit('pointerup', event as any);
        if (receiver.isDragEnd(event.pointerId)) {
          object.events.emit('pointerdragend', event as any);
        }
      }
      lastUpPerPointer.set(event.pointerId, event);
    }
    return lastUpPerPointer;
  }

  private _processMoveAndEmit(receiver: PointerEventReceiver, object: PointerTargetObjectProxy<any>): Map<number, PointerEvent> {
    const lastMovePerPointer = new Map<number, PointerEvent>();
    // Loop through move and dispatch to entities
    for (const event of receiver.currentFrameMove) {
      if (event.isActive && object.active() && this._objectCurrentlyUnderPointer(object, event.pointerId)) {
        // move
        object.events.emit('pointermove', event as any);

        if (receiver.isDragging(event.pointerId)) {
          object.events.emit('pointerdragmove', event as any);
        }
      }
      lastMovePerPointer.set(event.pointerId, event);
    }
    return lastMovePerPointer;
  }

  private _emitEnter(receiver: PointerEventReceiver, object: PointerTargetObjectProxy<any>, event: PointerEvent) {
    this._setPointer(this._hovered, object, event.pointerId, true);
    object.events.emit('pointerenter', event as any);
    if (receiver.isDragging(event.pointerId)) {
      object.events.emit('pointerdragenter', event as any);
    }
  }

  private _emitLeave(receiver: PointerEventReceiver, object: PointerTargetObjectProxy<any>, event: PointerEvent) {
    this._setPointer(this._hovered, object, event.pointerId, false);
    object.events.emit('pointerleave', event as any);
    if (receiver.isDragging(event.pointerId)) {
      object.events.emit('pointerdragleave', event as any);
    }
  }

  private _processEnterLeaveAndEmit(
    receiver: PointerEventReceiver,
    object: PointerTargetObjectProxy<any>,
    lastUpDownMoveEvents: PointerEvent[],
    activeAtStart: Set<PointerEvent>,
    activeForObject: Set<PointerEvent>,
    coveringMoves: Set<PointerEvent>,
    pointersOverObjectsAbove: Set<number>
  ) {
    // up, down, and move are considered for enter and leave
    for (const event of lastUpDownMoveEvents) {
      const pointerId = event.pointerId;
      // Use whether the event was active when this object's turn came, so the object cancelling the event in
      // its own handlers (to stop it reaching the objects below) does not also suppress its own enter or leave
      const isActive = activeForObject.has(event) && object.active();
      const cancelledAbove = activeAtStart.has(event) && !activeForObject.has(event) && object.active();
      const isTouchOrPenEvent = event.pointerType === PointerType.Pen || event.pointerType === PointerType.Touch;
      const underPointer = this._objectCurrentlyUnderPointer(object, pointerId);
      const pointerEnded = !underPointer || (isTouchOrPenEvent && event.type === 'up');

      // An object above cancelled this pointer's move in its pointermove handlers, so it has the pointer
      // and this object does not
      if (underPointer && coveringMoves.has(event) && cancelledAbove) {
        this._setPointer(this._blocked, object, pointerId, false);
        if (!this._hasPointer(this._covered, object, pointerId)) {
          this._setPointer(this._covered, object, pointerId, true);
          if (this._hasPointer(this._hovered, object, pointerId)) {
            this._emitLeave(receiver, object, event);
            break;
          }
        }
        continue;
      }

      if (this._hasPointer(this._covered, object, pointerId)) {
        if (pointerEnded) {
          // The pointer left while this object was covered; it already got its leave, or never got an enter
          this._setPointer(this._covered, object, pointerId, false);
        } else if (isActive && event.type === 'move') {
          // Nothing above takes this pointer's moves anymore, so the pointer is over this object again
          this._setPointer(this._covered, object, pointerId, false);
          this._emitEnter(receiver, object, event);
          break;
        }
        continue;
      }

      if (this._hasPointer(this._blocked, object, pointerId)) {
        if (pointerEnded) {
          // This object's enter was cancelled by an object above, so it gets no leave for it either
          this._setPointer(this._blocked, object, pointerId, false);
        } else if (isActive && event.type === 'move' && !pointersOverObjectsAbove.has(pointerId)) {
          // The object that cancelled the enter is no longer under the pointer, so this one is entered now
          this._setPointer(this._blocked, object, pointerId, false);
          this._emitEnter(receiver, object, event);
          break;
        }
        continue;
      }

      const entering =
        // enter can happen on move
        this._entered(object, pointerId) ||
        // or enter can happen on pointer down
        (isTouchOrPenEvent && event.type === 'down' && underPointer);

      // enter
      if (isActive && entering) {
        this._emitEnter(receiver, object, event);
        break;
      }
      if (cancelledAbove && entering) {
        this._setPointer(this._blocked, object, pointerId, true);
        continue;
      }
      if (
        isActive &&
        // leave can happen on move
        (this._left(object, pointerId) ||
          // or leave can happen on pointer up
          (isTouchOrPenEvent && event.type === 'up' && underPointer))
      ) {
        this._emitLeave(receiver, object, event);
        break;
      }
    }
  }

  private _processCancelAndEmit(receiver: PointerEventReceiver, object: PointerTargetObjectProxy<any>) {
    // cancel
    for (const event of receiver.currentFrameCancel) {
      if (event.isActive && object.active() && this._objectCurrentlyUnderPointer(object, event.pointerId)) {
        if (this._hasPointer(this._covered, object, event.pointerId) || this._hasPointer(this._blocked, object, event.pointerId)) {
          // a covered object already got its leave, and a blocked one never got an enter
          this._setPointer(this._covered, object, event.pointerId, false);
          this._setPointer(this._blocked, object, event.pointerId, false);
        } else {
          this._emitLeave(receiver, object, event);
        }
        if (receiver.isDragEnd(event.pointerId)) {
          object.events.emit('pointerdragend', event as any);
        }
        object.events.emit('pointercancel', event as any);
      }
    }
  }

  private _processWheelAndEmit(receiver: PointerEventReceiver, object: PointerTargetObjectProxy<any>) {
    // wheel
    for (const event of receiver.currentFrameWheel) {
      // Currently the wheel only fires under the primary pointer '0'
      if (event.isActive && object.active() && this._objectCurrentlyUnderPointer(object, 0)) {
        object.events.emit('pointerwheel', event as any);
      }
    }
  }
}
