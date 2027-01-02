import type { BodyConfig } from './index';
import { CollisionType, type BodyComponent, type CollisionContact } from './index';

export class Island {
  bodies: BodyComponent[] = [];
  contacts: CollisionContact[] = [];
  isSleeping = false;
  constructor(public config: BodyConfig) {}
  wake() {
    this.isSleeping = false;
    for (const body of this.bodies) {
      body.wake();
    }
  }

  sleep() {
    this.isSleeping = true;
    for (const body of this.bodies) {
      body.sleep();
    }
  }

  updateSleepState(elapsed: number, updateMotion: boolean = true) {
    let islandHasMotion = false;
    let allBodiesCanSleep = true;
    let anyAwake = false;
    let anySleeping = false;

    for (let i = 0; i < this.bodies.length; i++) {
      const body = this.bodies[i];
      if (updateMotion) {
        body.updateMotion(elapsed);
      }

      if (!body.canFallAsleep) {
        allBodiesCanSleep &&= false;
      }
      if (body.canWakeUp) {
        islandHasMotion ||= true;
      }
      if (body.isSleeping) {
        anySleeping = true;
      } else {
        anyAwake = true;
      }
    }

    // Wake entire island if ANY body has motion, or if the island is only partially asleep.
    // Bodies in an island share a sleep state, mixed islands would let awake bodies push into
    // sleeping (never integrated) bodies
    if (islandHasMotion || (anyAwake && anySleeping)) {
      this.wake();

      // Put entire island to sleep if ALL bodies are below threshold
    } else if (allBodiesCanSleep) {
      let minSleepTime = Infinity;
      for (const body of this.bodies) {
        minSleepTime = Math.min(minSleepTime, body.sleepTime);
      }

      // Only sleep if the ENTIRE island has been still long enough
      if (minSleepTime > this!.config!.sleepTimeThreshold) {
        this.sleep();
      }
    }
  }
}

export function buildContactIslands(config: BodyConfig, bodies: BodyComponent[], contacts: CollisionContact[]): Island[] {
  // Union-find to group connected bodies
  const parent = new Map<BodyComponent, BodyComponent>();

  function find(body: BodyComponent) {
    if (!parent.has(body)) {
      parent.set(body, body);
    }
    if (parent.get(body) !== body) {
      parent.set(body, find(parent.get(body)!)!);
    }
    return parent.get(body);
  }

  function union(bodyA: BodyComponent, bodyB: BodyComponent) {
    const rootA = find(bodyA);
    const rootB = find(bodyB);
    if (rootA !== rootB) {
      parent.set(rootA!, rootB!);
    }
  }

  const bodyToContacts = new Map<BodyComponent, CollisionContact[]>();
  // Connect bodies through contacts
  for (const contact of contacts) {
    if (contact?.bodyA?.collisionType === CollisionType.Active && contact?.bodyB?.collisionType === CollisionType.Active) {
      union(contact.bodyA, contact.bodyB);
    }

    if (!bodyToContacts.has(contact.bodyA!)) {
      bodyToContacts.set(contact.bodyA!, []);
    }

    if (!bodyToContacts.has(contact.bodyB!)) {
      bodyToContacts.set(contact.bodyB!, []);
    }

    if (contact?.bodyA?.collisionType === CollisionType.Active) {
      bodyToContacts.get(contact.bodyA!)!.push(contact);
    }

    if (contact?.bodyB?.collisionType === CollisionType.Active) {
      bodyToContacts.get(contact.bodyB!)!.push(contact);
    }
  }

  // Group bodies by island
  const islandMap = new Map<BodyComponent, BodyComponent[]>();
  for (const body of bodies) {
    if (body.collisionType !== CollisionType.Active) {
      continue;
    }
    const root = find(body);
    if (!islandMap.has(root!)) {
      islandMap.set(root!, []);
    }
    islandMap.get(root!)!.push(body);
  }

  return Array.from(islandMap.values()).map((bodies) => {
    const island = new Island(config);
    island.bodies = bodies;
    bodies.forEach((b) => (b.island = island));
    island.contacts = Array.from(new Set(bodies.flatMap((b) => bodyToContacts.get(b)!)));
    return island;
  });
}

const ISLAND_HAS_MOTION = 1;
const ISLAND_CANNOT_SLEEP = 2;
const ISLAND_ANY_AWAKE = 4;
const ISLAND_ANY_SLEEPING = 8;

const _awakeBodiesScratch: BodyComponent[] = [];
const _activeBodiesScratch: BodyComponent[] = [];
const _bodyToIndexScratch = new Map<BodyComponent, number>();
const _parentScratch: number[] = [];
const _islandFlagsScratch: number[] = [];
const _islandMinSleepTimeScratch: number[] = [];

function findRoot(index: number): number {
  let root = index;
  while (_parentScratch[root] !== root) {
    root = _parentScratch[root];
  }
  while (_parentScratch[index] !== root) {
    const next = _parentScratch[index];
    _parentScratch[index] = root;
    index = next;
  }
  return root;
}

export function updateIslandSleepState(
  config: BodyConfig,
  bodies: BodyComponent[],
  contacts: CollisionContact[],
  elapsed: number,
  allContacts: CollisionContact[] = contacts
): void {
  _awakeBodiesScratch.length = 0;
  let anySleepingWaking = false;

  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (body.collisionType !== CollisionType.Active) {
      continue;
    }
    body.updateMotion(elapsed);
    if (!body.isSleeping) {
      _awakeBodiesScratch.push(body);
    } else if (body.canWakeUp) {
      anySleepingWaking = true;
    }
  }

  // Fast path: every active body is asleep and none was moved externally
  if (_awakeBodiesScratch.length === 0 && !anySleepingWaking) {
    return;
  }

  // Check whether any active contact pairs two Active bodies, or bridges awake and sleeping Active bodies
  let hasActivePair = false;
  let touchesSleeping = anySleepingWaking;
  for (let i = 0; i < contacts.length; i++) {
    const contact = contacts[i];
    const bodyA = contact?.bodyA;
    const bodyB = contact?.bodyB;
    if (bodyA?.collisionType === CollisionType.Active && bodyB?.collisionType === CollisionType.Active) {
      hasActivePair = true;
      if (bodyA.isSleeping !== bodyB.isSleeping) {
        touchesSleeping = true;
        break;
      }
    }
  }

  const sleepThreshold = config!.sleepTimeThreshold;

  // Fast path: awake bodies have no Active+Active contacts and no sleeping body can wake (all singleton islands)
  if (!hasActivePair && !touchesSleeping) {
    for (let i = 0; i < _awakeBodiesScratch.length; i++) {
      const body = _awakeBodiesScratch[i];
      if (!body.canWakeUp && body.canFallAsleep && body.sleepTime > sleepThreshold) {
        body.sleep();
      }
    }
    _awakeBodiesScratch.length = 0;
    return;
  }

  let targetBodies: BodyComponent[];
  let targetContacts: CollisionContact[];
  if (touchesSleeping) {
    _activeBodiesScratch.length = 0;
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (body.collisionType === CollisionType.Active) {
        _activeBodiesScratch.push(body);
      }
    }
    targetBodies = _activeBodiesScratch;
    targetContacts = allContacts;
  } else {
    targetBodies = _awakeBodiesScratch;
    targetContacts = contacts;
  }

  // Scratch-based integer union-find + per-root sleep state aggregation (avoids Map/Set/Island/array allocations)
  _bodyToIndexScratch.clear();
  const count = targetBodies.length;
  for (let i = 0; i < count; i++) {
    _bodyToIndexScratch.set(targetBodies[i], i);
    _parentScratch[i] = i;
    _islandFlagsScratch[i] = 0;
    _islandMinSleepTimeScratch[i] = Infinity;
  }

  for (let i = 0; i < targetContacts.length; i++) {
    const contact = targetContacts[i];
    const bodyA = contact?.bodyA;
    const bodyB = contact?.bodyB;
    if (!bodyA || !bodyB) {
      continue;
    }
    const idxA = _bodyToIndexScratch.get(bodyA);
    if (idxA === undefined) {
      continue;
    }
    const idxB = _bodyToIndexScratch.get(bodyB);
    if (idxB === undefined) {
      continue;
    }
    const rootA = findRoot(idxA);
    const rootB = findRoot(idxB);
    if (rootA !== rootB) {
      _parentScratch[rootA] = rootB;
    }
  }

  for (let i = 0; i < count; i++) {
    const body = targetBodies[i];
    const root = findRoot(i);
    let flags = _islandFlagsScratch[root];
    if (!body.canFallAsleep) {
      flags |= ISLAND_CANNOT_SLEEP;
    }
    if (body.canWakeUp) {
      flags |= ISLAND_HAS_MOTION;
    }
    if (body.isSleeping) {
      flags |= ISLAND_ANY_SLEEPING;
    } else {
      flags |= ISLAND_ANY_AWAKE;
    }
    _islandFlagsScratch[root] = flags;
    if (body.sleepTime < _islandMinSleepTimeScratch[root]) {
      _islandMinSleepTimeScratch[root] = body.sleepTime;
    }
  }

  // Copy nothing out: every index i was path-compressed directly to its root above
  for (let i = 0; i < count; i++) {
    const root = _parentScratch[i];
    const flags = _islandFlagsScratch[root];
    if ((flags & ISLAND_HAS_MOTION) !== 0 || ((flags & ISLAND_ANY_AWAKE) !== 0 && (flags & ISLAND_ANY_SLEEPING) !== 0)) {
      targetBodies[i].wake();
    } else if ((flags & ISLAND_CANNOT_SLEEP) === 0 && _islandMinSleepTimeScratch[root] > sleepThreshold) {
      targetBodies[i].sleep();
    }
  }

  _bodyToIndexScratch.clear();
  _awakeBodiesScratch.length = 0;
  _activeBodiesScratch.length = 0;
}
