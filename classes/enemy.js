export class Enemy {
  static profile = { hp: 100, speed: 105, attack: 12 };

  // The standalone sprite uses one health component for damage and slowing.
  static health(maxHP = Enemy.profile.hp) {
    let currHP = maxHP;
    return {
      id: "health",
      slowTime: 0,
      hp() { return currHP; },
      maxHP() { return maxHP; },
      slowFor(seconds) {
        this.slowTime = Math.max(this.slowTime, seconds);
      },
      takeDamage(damageAmt = 1) {
        if(currHP <= 0) return;
        currHP = Math.max(0, currHP - damageAmt);
        if(currHP === 0) destroy(this);
      },
    };
  }

  constructor() {
    this.model = [
      sprite("guard"),
      scale(0.3),
      anchor("center"),
      "guard"
    ];
    this.target = null;
    this.gameObj = null;
    this.speed = Enemy.profile.speed;
  }

  add(x = rand(100, width() - 100), y = rand(100, height() - 100), visualOnly = false) {
    this.gameObj = add([...this.model, pos(x, y), z(8)]);
    // Arena guards mirror their positions and hit points from the persistent raid.
    if(visualOnly) return this.gameObj;
    this.gameObj.use(area());
    this.gameObj.use(Enemy.health());
    this.gameObj.tag("enemy");
    this.gameObj.onUpdate(() => this.moveToPlayer());
    return this.gameObj;
  }

  moveToPlayer() {
    if(!this.target || !this.target.exists()) this.target = get("player")[0];
    if(!this.target) return;

    const dir = this.target.pos.sub(this.gameObj.pos);
    const speed = this.speed * (this.gameObj.slowTime > 0 ? 0.35 : 1);
    this.gameObj.slowTime = Math.max(0, this.gameObj.slowTime - dt());
    if(dir.len() > 1) this.gameObj.move(dir.unit().scale(speed));
  }

  takeDamage(damageAmt) {
    if(this.gameObj && this.gameObj.exists()) this.gameObj.takeDamage(damageAmt);
  }
}
