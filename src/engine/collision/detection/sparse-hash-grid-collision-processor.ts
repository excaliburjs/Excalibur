import type { FrameStats } from '../../debug/debug-config';
import type { Entity } from '../../entity-component-system';
import type { ExcaliburGraphicsContext } from '../../graphics/context/excalibur-graphics-context';
import { createId } from '../../id';
import type { Ray } from '../../math/ray';
import type { Vector } from '../../math/vector';
import { vec } from '../../math/vector';
import { ArenaPool } from '../../util/arena-pool';
import { BodyComponent } from '../body-component';
import type { BoundingBox } from '../bounding-box';
import type { Collider } from '../colliders/collider';
import { CompositeCollider } from '../colliders/composite-collider';
import { CollisionType } from '../collision-type';
import { CollisionGroup } from '../group/collision-group';
import type { CollisionContact } from './collision-contact';
import type { CollisionProcessor } from './collision-processor';
import { Pair } from './pair';
import type { RayCastHit } from './ray-cast-hit';
import type { RayCastOptions } from './ray-cast-options';
import { HashGridCell, HashGridProxy, SparseHashGrid } from './sparse-hash-grid';

/**
 * Proxy type to stash collision info
 */
export class HashColliderProxy extends HashGridProxy<Collider> {
  override id: number = -1;
  /**
   * Last broadphase pass in which this proxy last looked for its own pairs
   * @internal
   */
  broadphaseSweep: number = -1;
  /**
   * The proxy sweep (one per proxy per broadphase pass) that last tested this proxy as a possible pair
   * @internal
   */
  proxySweep: number = -1;

  owner: Entity;
  body?: BodyComponent;
  collisionType: CollisionType;
  override hasZeroBounds = false;
  /**
   * left bounds x hash coordinate
   */
  override leftX: number;
  /**
   * right bounds x hash coordinate
   */
  override rightX: number;
  /**
   * bottom bounds y hash coordinate
   */
  override bottomY: number;
  /**
   * top bounds y hash coordinate
   */
  override topY: number;
  /**
   * References to the hash cell the collider is a current member of
   */
  override cells: HashGridCell<Collider, HashColliderProxy>[] = [];
  /**
   * Grid size in pixels
   */
  override readonly gridSize: number;
  constructor(
    public collider: Collider,
    gridSize: number
  ) {
    super(collider, gridSize);
    this.gridSize = gridSize;
    const bounds = collider.bounds;
    this.hasZeroBounds = bounds.hasZeroDimensions;
    this.leftX = Math.floor(bounds.left / this.gridSize);
    this.rightX = Math.floor(bounds.right / this.gridSize);
    this.bottomY = Math.floor(bounds.bottom / this.gridSize);
    this.topY = Math.floor(bounds.top / this.gridSize);
    this.owner = collider.owner!;
    this.body = this.owner?.get(BodyComponent);
    this.collisionType = this.body?.collisionType ?? CollisionType.PreventCollision;
  }

  private _lastWorldVersion = -1;

  /**
   * Skips the bounds refresh and cell comparison entirely when the collider's world geometry hasn't changed
   */
  override refreshAndCheckChanged(): boolean {
    const version = this.collider.worldVersion;
    if (version === this._lastWorldVersion) {
      return false;
    }
    this._lastWorldVersion = version;
    return super.refreshAndCheckChanged();
  }

  /**
   * Updates the hashed bounds coordinates
   */
  override update(): void {
    super.update();
    this.body = this.owner?.get(BodyComponent);
    this.collisionType = this.body?.collisionType ?? CollisionType.PreventCollision;
    this.hasZeroBounds = this.collider.localBounds.hasZeroDimensions;
  }
}

/**
 * This collision processor uses a sparsely populated grid of uniform cells to bucket potential
 * colliders together for the purpose of detecting collision pairs and collisions.
 */
export class SparseHashGridCollisionProcessor implements CollisionProcessor {
  readonly gridSize: number;
  readonly hashGrid: SparseHashGrid<Collider, HashColliderProxy>;

  private _broadphaseSweep: number = -1;
  private _proxySweep: number = -1;

  public _pairPool = new ArenaPool<Pair>(
    () => new Pair({ id: createId('collider', 0) } as Collider, { id: createId('collider', 0) } as Collider),
    (instance) => {
      instance.colliderA = null as any;
      instance.colliderB = null as any;
      return instance;
    },
    200
  );

  constructor(options: { size: number }) {
    this.gridSize = options.size;
    this.hashGrid = new SparseHashGrid<Collider, HashColliderProxy>({
      size: this.gridSize,
      proxyFactory: (collider, size) => new HashColliderProxy(collider, size)
    });
    this._pairPool.disableWarnings = true;

    // TODO dynamic grid size potentially larger than the largest collider
    // TODO Re-hash the objects if the median proves to be different
  }

  getColliders(): readonly Collider[] {
    return Array.from(this.hashGrid.objectToProxy.keys());
  }

  query(point: Vector): Collider[];
  query(bound: BoundingBox): Collider[];
  query(boundsOrPoint: Vector | BoundingBox): Collider[] {
    // FIXME workaround TS: https://github.com/microsoft/TypeScript/issues/14107
    return this.hashGrid.query(boundsOrPoint as any);
  }

  rayCast(ray: Ray, options?: RayCastOptions): RayCastHit[] {
    // DDA raycast algo
    const results: RayCastHit[] = [];
    const maxDistance = options?.maxDistance ?? Infinity;
    const collisionGroup = options?.collisionGroup;
    const collisionMask = !collisionGroup ? (options?.collisionMask ?? CollisionGroup.All.category) : collisionGroup.category;
    const searchAllColliders = options?.searchAllColliders ?? false;

    const unitRay = ray.dir.normalize();

    const dydx = unitRay.y / unitRay.x;
    const dxdy = unitRay.x / unitRay.y;

    const unitStepX = Math.sqrt(1 + dydx * dydx) * this.gridSize;
    const unitStepY = Math.sqrt(1 + dxdy * dxdy) * this.gridSize;

    const startXCoord = ray.pos.x / this.gridSize;
    const startYCoord = ray.pos.y / this.gridSize;

    const stepDir = vec(1, 1);

    let currentXCoord = ~~startXCoord;
    let currentYCoord = ~~startYCoord;
    let currentRayLengthX = 0;
    let currentRayLengthY = 0;

    if (unitRay.x < 0) {
      stepDir.x = -1;
      currentRayLengthX = (startXCoord - currentXCoord) * unitStepX;
    } else {
      stepDir.x = 1;
      currentRayLengthX = (currentXCoord + 1 - startXCoord) * unitStepX;
    }

    if (unitRay.y < 0) {
      stepDir.y = -1;
      currentRayLengthY = (startYCoord - currentYCoord) * unitStepY;
    } else {
      stepDir.y = 1;
      currentRayLengthY = (currentYCoord + 1 - startYCoord) * unitStepY;
    }

    const collidersVisited = new Set<number>();

    let done = false;
    let maxIterations = 9999;
    while (!done && maxIterations > 0) {
      maxIterations--; // safety exit
      // exit if exhausted max hash grid coordinate, bounds of the sparse grid
      if (!this.hashGrid.bounds.contains(vec(currentXCoord * this.gridSize, currentYCoord * this.gridSize))) {
        break;
      }
      // Test colliders at cell
      const key = HashGridCell.calculateHashKey(currentXCoord, currentYCoord);
      const cell = this.hashGrid.sparseHashGrid.get(key);
      if (cell) {
        const cellHits: RayCastHit[] = [];
        for (let colliderIndex = 0; colliderIndex < cell.proxies.length; colliderIndex++) {
          const collider = cell.proxies[colliderIndex];
          if (!collidersVisited.has(collider.collider.id.value)) {
            collidersVisited.add(collider.collider.id.value);
            if (collider.body) {
              if (options?.ignoreCollisionGroupAll && collider.body.group === CollisionGroup.All) {
                continue;
              }

              const canCollide = (collisionMask & collider.body.group.category) !== 0;

              // Early exit if not the right group
              if (collider.body.group && !canCollide) {
                continue;
              }
            }
            const hit = collider.collider.rayCast(ray, maxDistance);

            // Collect up all the colliders that hit inside a cell
            // they can be in any order so we need to sort them next
            if (hit) {
              cellHits.push(hit);
            }
          }
        }
        cellHits.sort((hit1, hit2) => hit1.distance - hit2.distance);
        for (let i = 0; i < cellHits.length; i++) {
          const hit = cellHits[i];
          if (options?.filter) {
            if (options.filter(hit)) {
              results.push(hit);
              if (!searchAllColliders) {
                done = true;
                break;
              }
            }
          } else {
            results.push(hit);
            if (!searchAllColliders) {
              done = true;
              break;
            }
          }
        }
      }

      if (currentRayLengthX < currentRayLengthY) {
        currentXCoord += stepDir.x;
        currentRayLengthX += unitStepX;
      } else {
        currentYCoord += stepDir.y;
        currentRayLengthY += unitStepY;
      }
    }

    // Sort by distance
    results.sort((hit1, hit2) => hit1.distance - hit2.distance);
    if (!searchAllColliders && results.length) {
      return [results[0]];
    }
    return results;
  }

  /**
   * Adds the collider to the internal data structure for collision tracking
   * @param target
   */
  track(target: Collider): void {
    let colliders = [target];
    if (target instanceof CompositeCollider) {
      const compColliders = target.getColliders();
      for (const c of compColliders) {
        c.owner = target.owner;
      }
      colliders = compColliders;
    }

    for (const target of colliders) {
      this.hashGrid.track(target);
    }
  }

  /**
   * Removes a collider from the internal data structure for tracking collisions
   * @param target
   */
  untrack(target: Collider): void {
    let colliders = [target];
    if (target instanceof CompositeCollider) {
      colliders = target.getColliders();
    }

    for (const target of colliders) {
      this.hashGrid.untrack(target);
    }
  }

  /**
   * Assumes `proxy` was already filtered by `broadphase()` (active owner, non-zero bounds, awake non-Fixed/PreventCollision body)
   * and `other !== proxy`.
   */
  private _canCollide(proxy: HashColliderProxy, other: HashColliderProxy) {
    // Dead or same owner (composite colliders) do not collide
    if (!other.owner || !other.owner.isActive || proxy.owner.id === other.owner.id) {
      return false;
    }

    // Zero dimension bounds don't collide
    if (other.hasZeroBounds) {
      return false;
    }

    // PreventCollision or missing body cannot collide
    const otherBody = other.body;
    if (!otherBody || otherBody.collisionType === CollisionType.PreventCollision) {
      return false;
    }

    // Collision group filter
    if (!proxy.body!.group.canCollide(otherBody.group)) {
      return false;
    }

    return true;
  }

  /**
   * Runs the broadphase sweep over tracked colliders and returns possible collision pairs
   * @param targets
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  broadphase(targets: Collider[], elapsed: number): Pair[] {
    const pairs: Pair[] = [];

    const broadphaseSweep = ++this._broadphaseSweep;

    for (const proxy of this.hashGrid.objectToProxy.values()) {
      const body = proxy.body;
      if (!proxy.owner || !proxy.owner.isActive || !body || body.collisionType === CollisionType.PreventCollision || proxy.hasZeroBounds) {
        // Mark as scanned so later outer-loop proxies skip this non-collidable proxy in one check
        proxy.broadphaseSweep = broadphaseSweep;
        continue;
      }

      // Sleeping and Fixed bodies only collide with awake Active/Passive bodies, which find them from their side
      if (body.isSleeping || body.collisionType === CollisionType.Fixed) {
        continue;
      }

      proxy.broadphaseSweep = broadphaseSweep;
      const proxySweep = ++this._proxySweep;

      // for every cell proxy collider is member of
      for (let cellIndex = 0; cellIndex < proxy.cells.length; cellIndex++) {
        const cell = proxy.cells[cellIndex];

        for (let otherIndex = 0; otherIndex < cell.proxies.length; otherIndex++) {
          const other = cell.proxies[otherIndex];

          if (other.broadphaseSweep === broadphaseSweep || other.proxySweep === proxySweep) {
            // skip self pairs and already scanned proxy pairs in this broadphase
            continue;
          }
          other.proxySweep = proxySweep;

          // proxy bounds were refreshed by update() this frame, no need to recompute collider bounds
          if (this._canCollide(proxy, other) && proxy.bounds.overlaps(other.bounds)) {
            const pair = this._pairPool.get();
            pair.colliderA = proxy.collider;
            pair.colliderB = other.collider;
            pair.id = Pair.calculatePairHash(proxy.collider.id, other.collider.id);
            pairs.push(pair);
          }
        }
      }
    }
    return pairs;
  }

  /**
   * Runs a fine grain pass on collision pairs and does geometry intersection tests producing any contacts
   * @param pairs
   * @param stats
   */
  narrowphase(pairs: Pair[], stats?: FrameStats): CollisionContact[] {
    const contacts: CollisionContact[] = [];
    for (let i = 0; i < pairs.length; i++) {
      const newContacts = pairs[i].collide();
      for (let j = 0; j < newContacts.length; j++) {
        const c = newContacts[j];
        contacts.push(c);
        if (stats) {
          stats.physics.contacts.set(c.id, c);
        }
      }
    }
    this._pairPool.done();
    if (stats) {
      stats.physics.collisions += contacts.length;
    }
    return contacts; // TODO maybe we can re-use contacts as likely pairs next frame
  }

  /**
   * Perform data structure maintenance, returns number of colliders updated
   */
  update(targets: Collider[], elapsed: number): number {
    return this.hashGrid.update(targets);
  }

  /**
   * Draws the internal data structure
   * @param ex
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  debug(ex: ExcaliburGraphicsContext, elapsed: number): void {
    this.hashGrid.debug(ex, elapsed);
  }
}
