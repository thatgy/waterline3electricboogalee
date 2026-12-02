export class Enemy {
  
  // Custom health component
  static health(maxHP = 100) {
    let currHP = maxHP;
    
    return {
      id: "health",
      
      
      hp() { return currHP; },
      maxHP() { return maxHP; },
      
      takeDamage(damageAmt = 1) {
        if(currHP <= 0) { return; }
        
        currHP -= damageAmt;
        
        if(currHP <= 0) { destroy(this); }
      },
    }
  }
  
  
  constructor() {
    this.model = [
      sprite("guard"),
      scale(0.3),
      anchor("center"),
      area(),
      
      Enemy.health(100, 0.5),
      
      "guard",
      "enemy"
    ]
    this.target = null;
    this.gameObj = null;
    this.speed = 50;
    this.health = 100;
  }
  
  add(x = rand(100, width() - 100), y = rand(100, height() - 100), visualOnly = false) {
    
    this.gameObj = add([...this.model, pos(x, y), z(8)]);
    if(visualOnly) return this.gameObj;
    
    
    this.gameObj.onUpdate(() => {
      this.moveToPlayer();
    });
    return this.gameObj;
  }
  moveToPlayer() {
    if(this.target === null || !this.target.exists()) {
      this.target = get("player")[0] || null;
      return;
    }
    
    const dir = this.target.pos.sub(this.gameObj.pos).unit();
    this.gameObj.move(dir.scale(this.speed));
  }
  takeDamage(damageAmt) {
    this.health -= damageAmt;
    
    if(this.health <= 0 && this.gameObj) { destroy(this.gameObj); }
  }
}
// The same guard health and movement speed are used in the persistent raid.
Enemy.profile = { hp: 100, speed: 105, attack: 12 };
