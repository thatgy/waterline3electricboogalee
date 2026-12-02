import { Bullet } from "./bullet.js";

export class TurretA {
  static kind = "turretA";
  static label = "Turret A";
  static recipe = { scrap: 3, battery: 1, wires: 1 };
  static profile = { range: 380, cooldown: 1, shots: 1, damage: 50, durability: 10, color: [42, 112, 135] };

  static craft(playerData) {
    return playerData.craft(this.kind, this.recipe);
  }

  constructor() {
    const profile = this.constructor.profile;
    this.gameObj = null;
    this.model = [
      rect(70, 70, { radius: 16 }),
      color(rgb(...profile.color)),
      anchor("center"),
      z(6),
      "turret"
    ];

    this.targets = [];
    this.timeSinceShooting = 0;
    this.attackCount = profile.shots;
    this.attackCD = profile.cooldown;
    this.durability = profile.durability;
    this.damageAmt = profile.damage;
    this.range = profile.range;
    this.bulletColor = rgb(...profile.color);
    this.x = null;
    this.y = null;
  }

  place(x, y, visualOnly = false) {
    this.x = x;
    this.y = y;
    this.gameObj = add([...this.model, pos(x, y)]);
    if(!visualOnly) this.gameObj.onUpdate(() => this.aim());
    return this.gameObj;
  }

  aim() {
    this.timeSinceShooting -= dt();
    if(this.timeSinceShooting > 0) return;
    this.findClosestTarget(Math.min(this.attackCount, this.durability));
    if(this.targets.length) this.shoot();
  }

  shoot() {
    for(const target of this.targets) {
      new Bullet(target, this.x, this.y, this.damageAmt, this.bulletColor);
    }
    // Idle turrets never lose durability. Count the round spent on each target.
    this.timeSinceShooting = this.attackCD;
    this.durability -= this.targets.length;
    if(this.durability <= 0) destroy(this.gameObj);
  }

  findClosestTarget(count) {
    const origin = this.gameObj.pos;
    const rangeSquared = this.range * this.range;
    const inRange = get("enemy").filter(enemy => origin.sdist(enemy.pos) <= rangeSquared);
    inRange.sort((a, b) => origin.sdist(a.pos) - origin.sdist(b.pos));
    this.targets = inRange.slice(0, count);
  }
}

export class TurretB extends TurretA {
  static kind = "turretB";
  static label = "Turret B";
  static recipe = { scrap: 6, battery: 2, wires: 3 };
  static profile = { range: 420, cooldown: 3, shots: 4, damage: 40, durability: 20, color: [42, 135, 42] };
}

export class TurretC extends TurretA {
  static kind = "turretC";
  static label = "Turret C";
  static recipe = { scrap: 3, battery: 1, wires: 1, nails: 5 };
  static profile = { range: 340, cooldown: 0.5, shots: 1, damage: 25, durability: 50, color: [135, 42, 42] };
}
