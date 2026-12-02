export class TrapA {
  
   static craft(playerData) {
    
    TrapA.recipe = {
      "scrap": 3,
      "gunpowder": 3,
      "wires": 1
    };
    
    // Check if player has mats
    for(const [mat, count] of Object.entries(TrapA.recipe)) {
      if((playerData.inv[mat] || 0) < count) {
        console.log("Not enough materials:", mat)
        return false;
      }
    }
    // Take mats away from playerData.inv
    for(const [mat, count] of Object.entries(TrapA.recipe)) {
      playerData.inv[mat] -= count;
    }
    
    // Add turret to playerData
    playerData.inv["trapA"]++;
    return true;
  }
  
  constructor(damageAmt = 100, explosionRadius = 120) {
    this.gameObj = null;

    this.damageAmt = damageAmt;
    this.explosionRadius = explosionRadius;
    this.lifespan = 0.1;
    this.explosionColor = rgb(255, 140, 0);
    this.trapColor = rgb(100, 100, 100);
  }

  add(x, y, visualOnly = false) {
    this.gameObj = add([
      circle(15),
      pos(x, y),
      anchor("center"),
      color(this.trapColor),
      area(),
      z(5),
      "trap"
    ]);

    // The arena simulates combat in GameData; avoid applying damage twice.
    if(visualOnly) return this.gameObj;

    this.gameObj.onCollide("enemy", () => {
      if(!this.gameObj.exists()) return;
      const explosionPos = vec2(this.gameObj.pos.x, this.gameObj.pos.y);

      destroy(this.gameObj);

      const explosion = new Explosion(
        explosionPos,
        this.damageAmt,
        this.explosionRadius,
        this.lifespan,
        this.explosionColor
      );

      explosion.add();
    });

    return this.gameObj;
  }
}

export class TrapB extends TrapA {
  
  static craft(playerData) {
    
    TrapB.recipe = {
      "scrap": 2,
      "gunpowder": 4,
      "wires": 1,
      "battery": 1
    };
    
    // Check if player has mats
    for(const [mat, count] of Object.entries(TrapB.recipe)) {
      if((playerData.inv[mat] || 0) < count) {
        console.log("Not enough materials:", mat)
        return false;
      }
    }
    // Take mats away from playerData.inv
    for(const [mat, count] of Object.entries(TrapB.recipe)) {
      playerData.inv[mat] -= count;
    }
    
    // Add turret to playerData
    playerData.inv["trapB"]++;
    return true;
  }
  
  constructor() {
    super();
    this.damageAmt = 5;
    this.explosionRadius = 360;
    this.lifespan = 5.0;
    this.explosionColor = rgb(130, 37, 23);
    this.trapColor = rgb(130, 37, 23);
  }
}

export class TrapC extends TrapA {
  static craft(playerData) {
    TrapC.recipe = { "scrap": 2, "rope": 2, "nails": 1 };
    for(const [mat, count] of Object.entries(TrapC.recipe)) {
      if((playerData.inv[mat] || 0) < count) return false;
    }
    for(const [mat, count] of Object.entries(TrapC.recipe)) {
      playerData.inv[mat] -= count;
    }
    playerData.inv.trapC++;
    return true;
  }

  constructor() {
    super(55, 100);
    this.trapColor = rgb(72, 130, 118);
    this.explosionColor = this.trapColor;
  }
}

// Gameplay-only stats in arena pixels and hit points. Shared by the on-screen
// arena and off-screen defense simulation; no KAPLAY objects are stored in a tile.
TrapA.profile = { trigger: 75, radius: 120, damage: 100, color: [100, 100, 100] };
TrapB.profile = { trigger: 85, radius: 360, damage: 5, duration: 5, tick: 0.2, color: [130, 37, 23] };
TrapC.profile = { trigger: 95, radius: 100, damage: 55, slow: 5, color: [72, 130, 118] };

export class Explosion {
  constructor(explosionPos, damageAmt, explosionRadius, lifespan, explosionColor) {
    this.pos = explosionPos;
    this.gameObj = null;

    this.damageAmt = damageAmt;
    this.explosionRadius = explosionRadius;

    this.lifespan = lifespan;
    this.damageTick = 0;
    this.explosionColor = explosionColor;
    
    
  }

  add() {
    this.gameObj = add([
      circle(this.explosionRadius),
      pos(this.pos),
      anchor("center"),
      color(this.explosionColor),
      opacity(0.4),
      area(),
      z(20),
      "explosion"
    ]);
    
    // Explosion lifespan
    this.gameObj.onUpdate(() => {
      this.lifespan -= dt();

      this.damageTick -= dt();
      if(this.damageTick <= 0) {
        this.damageTick = 0.2;
        for(const enemy of get("enemy")) {
          if(enemy.pos.dist(this.pos) <= this.explosionRadius) {
            enemy.takeDamage(this.damageAmt);
          }
        }
      }
      if(this.lifespan <= 0) destroy(this.gameObj);
    });

    return this.gameObj;
  }
}