export class TrapA {
  static kind = "trapA";
  static label = "Trap A";
  static recipe = { scrap: 3, gunpowder: 3, wires: 1 };
  static profile = { trigger: 75, radius: 120, damage: 100, color: [100, 100, 100], effectColor: [255, 140, 0] };

  static craft(playerData) {
    return playerData.craft(this.kind, this.recipe);
  }

  constructor(damageAmt, explosionRadius) {
    const profile = this.constructor.profile;
    this.gameObj = null;
    this.damageAmt = damageAmt ?? profile.damage;
    this.explosionRadius = explosionRadius ?? profile.radius;
    this.lifespan = profile.duration ?? 0.2;
    this.trapColor = rgb(...profile.color);
    this.explosionColor = rgb(...(profile.effectColor || profile.color));
  }

  add(x, y, visualOnly = false) {
    this.gameObj = add([
      circle(15),
      pos(x, y),
      anchor("center"),
      color(this.trapColor),
      outline(2, { color: BLACK }),
      z(5),
      "trap"
    ]);

    // Pipe battles are calculated in GameData, even when the arena is closed.
    if(visualOnly) return this.gameObj;

    const profile = this.constructor.profile;
    this.gameObj.onUpdate(() => {
      const center = this.gameObj.pos;
      if(!get("enemy").some(enemy => enemy.pos.dist(center) <= profile.trigger)) return;
      destroy(this.gameObj);
      const explosion = new Explosion(center, this.damageAmt, this.explosionRadius,
        this.lifespan, this.explosionColor, profile.slow);
      explosion.add();
    });
    return this.gameObj;
  }
}

export class TrapB extends TrapA {
  static kind = "trapB";
  static label = "Trap B";
  static recipe = { scrap: 2, gunpowder: 4, wires: 1, battery: 1 };
  // Five damage on each 0.2-second tick for guards still inside the area.
  static profile = { trigger: 85, radius: 360, damage: 5, duration: 5, tick: 0.2, color: [130, 37, 23] };
}

export class TrapC extends TrapA {
  static kind = "trapC";
  static label = "Trap C";
  static recipe = { scrap: 2, rope: 2, nails: 1 };
  static profile = { trigger: 95, radius: 100, damage: 55, slow: 5, color: [72, 130, 118] };
}

export class Explosion {
  constructor(explosionPos, damageAmt, explosionRadius, lifespan, explosionColor, slow = 0) {
    this.pos = explosionPos;
    this.gameObj = null;
    this.damageAmt = damageAmt;
    this.explosionRadius = explosionRadius;
    this.lifespan = lifespan;
    this.damageTick = 0;
    this.explosionColor = explosionColor;
    this.slow = slow;
  }

  add(visualOnly = false) {
    this.gameObj = add([
      circle(this.explosionRadius),
      pos(this.pos),
      anchor("center"),
      color(this.explosionColor),
      opacity(0.4),
      z(20),
      "explosion"
    ]);

    // A direct-use trap applies damage here. Arena events only display the effect.
    this.gameObj.onUpdate(() => {
      if(!visualOnly && this.damageTick <= 0) {
        this.damageTick += 0.2;
        for(const enemy of get("enemy")) {
          if(enemy.pos.dist(this.pos) > this.explosionRadius) continue;
          enemy.takeDamage(this.damageAmt);
          if(this.slow && enemy.exists()) enemy.slowFor(this.slow);
        }
      }
      this.damageTick -= dt();
      this.lifespan -= dt();
      if(this.lifespan <= 0) destroy(this.gameObj);
    });
    return this.gameObj;
  }
}
