import * as ex from '@excalibur';

describe('Excalibur Math', () => {
  it('can convert radians to degrees', () => {
    const angleInRadians = Math.PI * 3;
    expect(ex.toDegrees(angleInRadians)).toBe(540);
  });

  it('can convert degrees to radians', () => {
    const angleInDegrees = 540;
    expect(ex.toRadians(angleInDegrees)).toBe(Math.PI * 3);
  });

  it('can canonicalize angles larger than 2PI', () => {
    const angleLargerThan2Pi = Math.PI * 3 + Math.PI / 2;
    expect(ex.canonicalizeAngle(angleLargerThan2Pi)).toBe((3 / 2) * Math.PI);
  });

  it('can canonicalize angles less than 2PI', () => {
    const angleLessThanZero = -Math.PI / 4;
    expect(ex.canonicalizeAngle(angleLessThanZero)).toBe((7 / 4) * Math.PI);
  });

  it('can clamp a value larger than a range', () => {
    const value = 20;
    expect(ex.clamp(value, 4, 10)).toBe(10);
  });

  it('can clamp a value smaller than a range', () => {
    const value = 2;
    expect(ex.clamp(value, 4, 10)).toBe(4);
  });

  it('can clamp a value in a range', () => {
    const value = 6;
    expect(ex.clamp(value, 4, 10)).toBe(6);
  });

  it('has a constant for 2 Pi', () => {
    expect(ex.TwoPI).toBe(2 * Math.PI);
  });

  it('can get the fractional portion of a number', () => {
    expect(ex.frac(42.123)).toBeCloseTo(0.123);
    expect(ex.frac(-42.123)).toBeCloseTo(-0.123);
  });

  it('can return the sign of a number', () => {
    expect(ex.sign(-100)).toBe(-1);
    expect(ex.sign(100)).toBe(1);
    expect(ex.sign(0)).toBe(0);
  });

  it('can inverse lerp a vector on a diagonal line', () => {
    expect(ex.inverseLerpVector(ex.vec(1, 1), ex.vec(5, 5), ex.vec(4, 4))).toBeCloseTo(0.75);
  });

  it('can inverse lerp a vector on a horizontal or vertical line', () => {
    expect(ex.inverseLerpVector(ex.vec(0, 0), ex.vec(10, 0), ex.vec(5, 0))).toBeCloseTo(0.5);
    expect(ex.inverseLerpVector(ex.vec(0, 3), ex.vec(0, -5), ex.vec(0, 1))).toBeCloseTo(0.25);
  });

  it('can remap a vector on a horizontal line', () => {
    const result = ex.remapVector(ex.vec(0, 0), ex.vec(10, 0), ex.vec(0, 0), ex.vec(100, 0), ex.vec(5, 0));
    expect(result.x).toBeCloseTo(50);
    expect(result.y).toBeCloseTo(0);
  });

  describe('lerpAngle', () => {
    // 270 degrees to -135 degrees, which is the same as 225 degrees
    const start = (3 * Math.PI) / 2;
    const end = (-3 * Math.PI) / 4;

    it('can lerp to a negative angle via ShortestPath', () => {
      // 45 degrees counterclockwise
      expect(ex.lerpAngle(start, end, ex.RotationType.ShortestPath, 0.5)).toBeCloseTo((11 * Math.PI) / 8);
      expect(ex.lerpAngle(start, end, ex.RotationType.ShortestPath, 1)).toBeCloseTo((5 * Math.PI) / 4);
    });

    it('can lerp to a negative angle via LongestPath', () => {
      // 315 degrees clockwise
      expect(ex.lerpAngle(start, end, ex.RotationType.LongestPath, 0.5)).toBeCloseTo((19 * Math.PI) / 8);
      expect(ex.lerpAngle(start, end, ex.RotationType.LongestPath, 1)).toBeCloseTo((13 * Math.PI) / 4);
    });

    it('can lerp to a negative angle via Clockwise', () => {
      expect(ex.lerpAngle(start, end, ex.RotationType.Clockwise, 0.5)).toBeCloseTo((19 * Math.PI) / 8);
      expect(ex.lerpAngle(start, end, ex.RotationType.Clockwise, 1)).toBeCloseTo((13 * Math.PI) / 4);
    });

    it('can lerp to a negative angle via CounterClockwise', () => {
      expect(ex.lerpAngle(start, end, ex.RotationType.CounterClockwise, 0.5)).toBeCloseTo((11 * Math.PI) / 8);
      expect(ex.lerpAngle(start, end, ex.RotationType.CounterClockwise, 1)).toBeCloseTo((5 * Math.PI) / 4);
    });

    it('can lerp to an angle larger than 2PI via ShortestPath', () => {
      // 45 degrees to 720 degrees, which is the same as 0 degrees, is 45 degrees counterclockwise
      expect(ex.lerpAngle(Math.PI / 4, 4 * Math.PI, ex.RotationType.ShortestPath, 0.5)).toBeCloseTo(Math.PI / 8);
      expect(ex.lerpAngle(Math.PI / 4, 4 * Math.PI, ex.RotationType.ShortestPath, 1)).toBeCloseTo(0);
    });
  });
});
