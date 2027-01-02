import * as ex from '@excalibur';
import { getDefaultPhysicsConfig } from '../../engine/collision/physics-config';
import { buildContactIslands, updateIslandSleepState } from '../../engine/collision/island';

describe('A contact Island', () => {
  const makeStack = () => {
    const bottom = new ex.Actor({ x: 0, y: 0, width: 40, height: 40, collisionType: ex.CollisionType.Active });
    const top = new ex.Actor({ x: 0, y: -38, width: 40, height: 40, collisionType: ex.CollisionType.Active });
    bottom.body.canSleep = true;
    top.body.canSleep = true;
    bottom.collider.update();
    top.collider.update();
    // the motion system normally captures these before integrating, without them a body looks like it moved from the origin
    bottom.body.captureOldTransform();
    top.body.captureOldTransform();
    const contacts = bottom.collider.collide(top.collider);
    expect(contacts.length).toBe(1);
    return { bottom, top, contacts };
  };

  it('groups bodies connected through contacts', () => {
    const { bottom, top, contacts } = makeStack();
    const islands = buildContactIslands(getDefaultPhysicsConfig().bodies, [bottom.body, top.body], contacts);
    expect(islands.length).toBe(1);
    expect(islands[0].bodies).toContain(bottom.body);
    expect(islands[0].bodies).toContain(top.body);
  });

  it('wakes every body when the island is only partially asleep', () => {
    const { bottom, top, contacts } = makeStack();
    bottom.body.sleep();
    expect(bottom.body.isSleeping).toBe(true);
    expect(top.body.isSleeping).toBe(false);

    const [island] = buildContactIslands(getDefaultPhysicsConfig().bodies, [bottom.body, top.body], contacts);
    island.updateSleepState(16);

    expect(bottom.body.isSleeping).toBe(false);
    expect(top.body.isSleeping).toBe(false);
  });

  it('leaves a fully sleeping island asleep', () => {
    const { bottom, top, contacts } = makeStack();
    bottom.body.sleep();
    top.body.sleep();

    const [island] = buildContactIslands(getDefaultPhysicsConfig().bodies, [bottom.body, top.body], contacts);
    island.updateSleepState(16);

    expect(bottom.body.isSleeping).toBe(true);
    expect(top.body.isSleeping).toBe(true);
  });

  describe('updateIslandSleepState', () => {
    it('returns early without building islands when all active bodies are sleeping and unmoved', () => {
      const { bottom, top, contacts } = makeStack();
      bottom.body.sleep();
      top.body.sleep();
      bottom.body.island = null;
      top.body.island = null;

      updateIslandSleepState(getDefaultPhysicsConfig().bodies, [bottom.body, top.body], [], 16, contacts);

      expect(bottom.body.isSleeping).toBe(true);
      expect(top.body.isSleeping).toBe(true);
      expect(bottom.body.island).toBeNull();
      expect(top.body.island).toBeNull();
    });

    it('skips sleeping stacks when awake bodies do not touch them and sleeps isolated awake bodies', () => {
      const { bottom, top, contacts: dormantContacts } = makeStack();
      bottom.body.sleep();
      top.body.sleep();
      bottom.body.island = null;
      top.body.island = null;

      const player = new ex.Actor({ x: 500, y: 0, width: 40, height: 40, collisionType: ex.CollisionType.Active });
      player.body.canSleep = true;
      player.body.captureOldTransform();
      player.body.sleepMotion = 0;
      player.body.sleepTime = 2000;

      updateIslandSleepState(getDefaultPhysicsConfig().bodies, [bottom.body, top.body, player.body], [], 16, dormantContacts);

      // Isolated awake player fell asleep via singleton fast path; untouched sleeping stack stayed asleep
      expect(player.body.isSleeping).toBe(true);
      expect(bottom.body.isSleeping).toBe(true);
      expect(top.body.isSleeping).toBe(true);
    });

    it('puts a connected awake stack to sleep only when every body passes sleepTimeThreshold', () => {
      const { bottom, top, contacts } = makeStack();
      bottom.body.sleepMotion = 0;
      top.body.sleepMotion = 0;
      bottom.body.sleepTime = 2000;
      top.body.sleepTime = 100; // below default 1000ms threshold

      updateIslandSleepState(getDefaultPhysicsConfig().bodies, [bottom.body, top.body], contacts, 16);
      expect(bottom.body.isSleeping).toBe(false);
      expect(top.body.isSleeping).toBe(false);

      top.body.sleepTime = 2000;
      updateIslandSleepState(getDefaultPhysicsConfig().bodies, [bottom.body, top.body], contacts, 16);
      expect(bottom.body.isSleeping).toBe(true);
      expect(top.body.isSleeping).toBe(true);
    });

    it('wakes a full sleeping stack when an awake body touches any member via dormant contacts', () => {
      const { bottom, top, contacts: dormantContacts } = makeStack();
      bottom.body.sleep();
      top.body.sleep();

      const hitter = new ex.Actor({ x: 0, y: -76, width: 40, height: 40, collisionType: ex.CollisionType.Active });
      hitter.body.canSleep = true;
      hitter.collider.update();
      hitter.body.captureOldTransform();

      const activeContacts = hitter.collider.collide(top.collider);
      expect(activeContacts.length).toBe(1);

      const allContacts = activeContacts.concat(dormantContacts);
      updateIslandSleepState(getDefaultPhysicsConfig().bodies, [bottom.body, top.body, hitter.body], activeContacts, 16, allContacts);

      expect(hitter.body.isSleeping).toBe(false);
      expect(top.body.isSleeping).toBe(false);
      expect(bottom.body.isSleeping).toBe(false);
    });

    it('wakes a sleeping island when one of its sleeping bodies is teleported externally', () => {
      const { bottom, top, contacts: dormantContacts } = makeStack();
      bottom.body.sleep();
      top.body.sleep();

      // Teleport top without explicitly calling wake()
      top.pos.x += 20;

      updateIslandSleepState(getDefaultPhysicsConfig().bodies, [bottom.body, top.body], [], 16, dormantContacts);

      expect(top.body.isSleeping).toBe(false);
      expect(bottom.body.isSleeping).toBe(false);
    });
  });
});
