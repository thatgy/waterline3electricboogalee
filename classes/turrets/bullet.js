export class Bullet {
  // A visual projectile for persistent combat. Damage is already resolved by
  // GameData, so this version intentionally has no collision component.
  static trace(fromX, fromY, toX, toY) {
    const shot = add([circle(7), pos(fromX, fromY), anchor("center"), color(rgb(255, 205, 80)), z(14)]);
    let time = 0;
    shot.onUpdate(() => {
      time = Math.min(1, time + dt() / 0.18);
      shot.pos = vec2(fromX + (toX - fromX) * time, fromY + (toY - fromY) * time);
      if(time === 1) destroy(shot);
    });
    return shot;
  }

  constructor(target, x, y, damageAmt, newColor) {
    if(!target || !target.exists()) { return; }
    const direction = target.pos.sub(vec2(x, y));
    if(direction.len() === 0) {
      target.takeDamage(damageAmt);
      return;
    }
    this.gameObj = add([
      circle(10),
      color(newColor),
      anchor("center"),
      area(),
      offscreen({ destroy: true }),
      
      pos(x, y),
      
      
      "bullet"
    ]);
    
    this.dir = direction.unit();
    this.speed = 500;
    
    this.damageAmt = damageAmt;
    this.gameObj.onCollide("enemy", (enemy) => {
      if(!this.gameObj.exists()) return;
      enemy.takeDamage(this.damageAmt)
      destroy(this.gameObj);
    });
    
    this.gameObj.onUpdate(() => {
      this.gameObj.move(this.dir.scale(this.speed));
    })
    
  }
}
