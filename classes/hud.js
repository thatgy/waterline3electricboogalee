export class HUD {
  constructor(playerData, dayNightCycle) {
    this.playerData = playerData;
    this.dayNightCycle = dayNightCycle;
    this.hudObjects = [];
  }

  add() {
    // HUD Background
    const background = add([
      rect(250, 150, { radius: 8 }),
      pos(width() - 265, 0),
      color(rgb(35, 35, 35)),
      opacity(0.85),
      fixed(),
      z(1000),
    ]);

    this.hudObjects.push(background);

    // Health
    this.healthText = add([
      text("Health: 100/100", { size: 20 }),
      pos(width() - 250, 10),
      color(WHITE),
      fixed(),
      z(1001),
    ]);

    // Money
    this.moneyText = add([
      text("Money: $100", { size: 20 }),
      pos(width() - 250, 45),
      color(WHITE),
      fixed(),
      z(1001),
    ]);

    // Suspicion
    this.suspicionText = add([
      text("Suspicion: 0", { size: 20 }),
      pos(width() - 250, 80),
      color(WHITE),
      fixed(),
      z(1001),
    ]);

    // Day / Night
    this.timeText = add([
      text("Day 4", { size: 20 }),
      pos(width() - 250, 115),
      color(WHITE),
      fixed(),
      z(1001),
    ]);

    this.hudObjects.push(
      this.healthText,
      this.moneyText,
      this.suspicionText,
      this.timeText
    );

    this.update();

    return this;
  }

  update() {
    // Player Health
    // this.healthText.text = 'Health:  + ${this.playerData.health/100}';
    this.healthText.text = "Health: " + this.playerData.health;

    // Player Money
    // this.moneyText.text = "Money: " + $${this.playerData.money};
    this.moneyText.text = "Money: " + this.playerData.money;

    var W = this.dayNightCycle;
    this.suspicionText.text = "Suspicion: " + (W ? W.suspicion : 0) + "/100";
    this.suspicionText.color = W && W.suspicion >= W.raidThreshold ? rgb(255,115,95) : WHITE;
    this.timeText.text = W ? W.getTimeText() : "Day 1";
  }

  destroy() {
    for (const obj of this.hudObjects) {
      destroy(obj);
    }
  }
}