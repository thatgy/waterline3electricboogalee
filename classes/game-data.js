import { DayNightCycle } from "./day-night.js";
import { TileNode } from "./tilenode.js";
import { Enemy } from "./enemy.js";
import { TrapA, TrapB, TrapC } from "./traps/trap.js";
import { TurretA, TurretB, TurretC } from "./turrets/turret.js";

// Arena uses the existing six device classes, not a second crafting system.
export const DEFENSE_TYPES = { trapA: TrapA, trapB: TrapB, trapC: TrapC,
    turretA: TurretA, turretB: TurretB, turretC: TurretC };
export const ARENA_PIPE = { x: 750, y: 850 };
const COMBAT_STEP = 0.1;

// Persistent world state: clock, suspicion, active pipes, and guard raids.
var GameData = function() {
    DayNightCycle.call(this, 10, 90); // Preserve the uploaded repository's test clock.
    this.currentTile = null;
    this.activeLocation = null;
    this.desertReturn = null;
    this.suspicion = 0;
    this.highDawns = 0;
    this.raidThreshold = 60;
    this.raidDelayDays = 2;
    this.guardRadius = 4;
    this.raidLimit = 2;
    this.raidChaseTime = 12;
    this.raidChaseSpeed = 240; // world pixels per second
    this.raidTravelSpeed = 300;
    this.raidAttackTime = 25; // guaranteed preparation time after arrival
    this.playerPosition = null;
    this.pipesDestroyed = 0;
    this.lastRaid = null;
    this.pipes = Object.create(null);
    this.raids = [];
    // All quantities are integer liters; a normal game day is 30 ticks.
    this.waterInterval = 5;
    this.nextWaterTime = this.waterInterval;
    this.waterTick = 0;
    this.townDemand = 10; // Liters per complete day, independent of clock duration.
    this.wells = Object.create(null);
    this.towns = Object.create(null);
    this.raidId = 0;
    this.shortageChance = 0.65;
    this.shortageGraceDays = 5;
    this.shortageCooldown = 2;
    this.nextShortageDay = 6;
    this.maxShortages = 1;
    this.lastDefense = null;
    this.defenseTarget = null;
    this.arenaReturn = "desert";
    this.defenseId = 0;
    this.recoveryDays = 5;
    this.message = "Find scrap, build pipes, and visit a town after dark.";
};
GameData.prototype = Object.create(DayNightCycle.prototype);

GameData.prototype.addSuspicion = function(amount) {
    this.suspicion = Math.max(0, Math.min(100, this.suspicion + amount));
    if (this.suspicion < this.raidThreshold)
        this.highDawns = 0;
};

GameData.prototype.nearestGuard = function(T) {
    var best = null, distance = this.guardRadius + 1;
    for (var dx = -this.guardRadius; dx <= this.guardRadius; dx++) {
        for (var dy = -this.guardRadius; dy <= this.guardRadius; dy++) {
            var d = Math.abs(dx) + Math.abs(dy);
            if (d >= distance)
                continue;
            var G = TileNode.tileArr[(T.x + dx) + "," + (T.y + dy)];
            if (G && G.tileType === "guardpost") {
                best = G;
                distance = d;
            }
        }
    }
    return best ? { tile: best, distance: distance } : null;
};

GameData.prototype.observeDig = function(T) {
    if (this.nearestGuard(T))
        this.addSuspicion(this.isNight ? 1 : 2);
};

GameData.prototype.registerPipe = function(T) {
    if (T.buildList.indexOf("well") !== -1)
        this.registerWell(T);
    T.pipeVersion = (T.pipeVersion || 0) + 1;
    this.pipes[T.x + "," + T.y] = T;
    this.addSuspicion(this.nearestGuard(T) ? (this.isNight ? 4 : 7) : 2);
};

GameData.prototype.unregisterPipe = function(T) {
    delete this.pipes[T.x + "," + T.y];
    // An old patrol must not destroy a newly installed replacement.
    for (var i = this.raids.length - 1; i >= 0; i--)
        if (this.raids[i].target === T)
            this.raids.splice(i, 1);
};

// The desert records world coordinates, never interior scene coordinates.
GameData.prototype.followPlayer = function(position) {
    if (!this.playerPosition)
        this.playerPosition = { x: position.x, y: position.y };
    else {
        this.playerPosition.x = position.x;
        this.playerPosition.y = position.y;
    }
};

GameData.prototype.raidStatus = function(R) {
    var seconds = Math.max(0, Math.ceil(R.phaseUntil - this.elapsed));
    switch (R.phase) {
        case "chase":
            return "Guards pursuing! " + seconds + "s until they head for the pipe";
        case "travel":
            return "Guards approaching pipe: " + seconds + "s";
        case "warning":
            return "DEFEND NOW! Strike in " + seconds + "s";
        case "combat":
            return "PIPE UNDER ATTACK! Integrity " + Math.ceil(R.pipeHP) + "%";
    }
    return "Patrol dispatched";
};

GameData.prototype.getRaidText = function() {
    if (this.raids.length) {
        var next = this.raids[0];
        for (var i = 1; i < this.raids.length; i++) {
            var R = this.raids[i];
            if ((R.phase === "combat" && next.phase !== "combat") ||
                (R.phase === "warning" && next.phase !== "warning" && next.phase !== "combat") ||
                (R.phase === next.phase && R.phaseUntil < next.phaseUntil))
                next = R;
        }
        return this.raidStatus(next) + " | Pipe (" + next.target.x + ", " + next.target.y + ") | " + next.strength + " guards";
    }
    if (this.suspicion >= this.raidThreshold)
        return "Guard alert: " + this.highDawns + "/" + this.raidDelayDays + " high-suspicion dawns";
    return "Pipes destroyed by guards: " + this.pipesDestroyed;
};

// These actions are only valid inside a guard tower.
GameData.prototype.bribe = function(P) {
    var G = this.activeLocation;
    if (!G || G.tileType !== "guardpost" || G.lastBribeDay === this.day || this.suspicion === 0 || P.money < 25)
        return false;
    P.money -= 25;
    G.lastBribeDay = this.day;
    this.addSuspicion(-30);
    this.message = "Informant paid. Suspicion reduced by 30.";
    return true;
};

GameData.prototype.stealSupplies = function(P) {
    var G = this.activeLocation;
    if (!G || G.tileType !== "guardpost" || G.lastTheftDay === this.day)
        return false;
    G.lastTheftDay = this.day;
    P.inv.scrap += 2;
    P.inv.rope++;
    P.inv.battery++;
    this.addSuspicion(this.isNight ? 12 : 20);
    this.message = "Stole 2 scrap, 1 rope and 1 battery. Suspicion increased.";
    return true;
};

// Defenses are plain data attached to an installed pipe, never scene objects.
// A repair installs a new pipe version and discards the old defenses.
GameData.prototype.prepareDefense = function(T, P, kind, x, y) {
    var Type = DEFENSE_TYPES[kind];
    if (!T || !T.pipeNetwork || this.defenseTarget !== T || !Type || !Object.prototype.hasOwnProperty.call(DEFENSE_TYPES, kind))
        return "No valid pipe or defense selected.";
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 80 || x > 1420 || y < 170 || y > 1030)
        return "Move inside the defense area.";
    if (Math.hypot(x - ARENA_PIPE.x, y - ARENA_PIPE.y) < 100)
        return "Leave room around the pipe.";
    var D = T.defense || (T.defense = { devices: [], hazards: [], events: [], eventId: 0 });
    if (D.devices.length >= 24)
        return "This pipe already has 24 defenses.";
    if (D.devices.some(d => Math.hypot(x - d.x, y - d.y) < 65))
        return "Too close to another defense.";
    if (!(P.inv[kind] > 0))
        return "Craft " + kind + " at a camp first.";
    P.inv[kind]--;
    D.devices.push({ id: ++this.defenseId, kind: kind, x: x, y: y,
        durability: Type.profile.durability || 1, readyAt: this.elapsed });
    return kind + " placed.";
};

// Start the real wave only AFTER the full warning countdown. Fixed-step combat
// runs in this persistent world, whether or not the arena scene is displayed.
GameData.prototype.startDefense = function(R) {
    R.phase = "combat";
    R.pipeHP = 100;
    R.enemies = [];
    for (var i = 0; i < R.strength; i++) {
        R.enemies.push({ id: i, x: 300 + i * 900 / Math.max(1, R.strength - 1),
            y: 170, hp: Enemy.profile.hp, slowUntil: 0 });
    }
    R.lastUpdate = this.elapsed;
    R.phaseUntil = this.elapsed + COMBAT_STEP;
    R.end = Infinity;
    this.message = "Guards are attacking pipe (" + R.target.x + ", " + R.target.y + ")!";
};

// Keep only recent visual events; effects never influence combat a second time.
GameData.prototype.defenseEvent = function(D, event) {
    event.id = ++D.eventId;
    event.time = this.elapsed;
    D.events.push(event);
    if (D.events.length > 32) D.events.shift();
};

GameData.prototype.stepDefense = function(R, seconds) {
    var D = R.target.defense;
    var enemies = R.enemies;
    // Guards advance toward the pipe rather than spawning endless test waves.
    for (var E of enemies) {
        if (E.hp <= 0) continue;
        var dx = ARENA_PIPE.x - E.x, dy = ARENA_PIPE.y - E.y;
        var distance = Math.hypot(dx, dy);
        if (distance > 48) {
            var speed = Enemy.profile.speed * (E.slowUntil > this.elapsed ? 0.35 : 1);
            var fraction = Math.min(1, speed * seconds / distance);
            E.x += dx * fraction;
            E.y += dy * fraction;
        }
    }
    if (D) {
        for (var device of D.devices) {
            var profile = DEFENSE_TYPES[device.kind].profile;
            var nearby = enemies.filter(E => E.hp > 0).map(E => ({ enemy: E,
                distance: Math.hypot(E.x - device.x, E.y - device.y) }));
            if (device.kind.indexOf("trap") === 0) {
                if (!nearby.some(N => N.distance <= profile.trigger)) continue;
                if (profile.duration) {
                    // Trap B's lingering effect follows the original five-second lifetime.
                    D.hazards.push({ id: device.id, x: device.x, y: device.y, radius: profile.radius,
                        damage: profile.damage, tick: profile.tick, nextTick: this.elapsed,
                        until: this.elapsed + profile.duration });
                } else {
                    for (var N of nearby) {
                        if (N.distance > profile.radius) continue;
                        N.enemy.hp = Math.max(0, N.enemy.hp - profile.damage);
                        if (profile.slow) N.enemy.slowUntil = this.elapsed + profile.slow;
                    }
                    this.defenseEvent(D, { kind: "trap", x: device.x, y: device.y, radius: profile.radius });
                }
                device.durability = 0;
            } else if (this.elapsed >= device.readyAt) {
                nearby.sort((a, b) => a.distance - b.distance);
                var targets = nearby.filter(N => N.distance <= profile.range).slice(0, Math.min(profile.shots, device.durability));
                for (var N of targets) {
                    N.enemy.hp = Math.max(0, N.enemy.hp - profile.damage);
                    device.durability--;
                    this.defenseEvent(D, { kind: "shot", x: N.enemy.x, y: N.enemy.y, fromX: device.x, fromY: device.y });
                }
                if (targets.length) device.readyAt = this.elapsed + profile.cooldown;
            }
        }
        D.devices = D.devices.filter(d => d.durability > 0);
        D.hazards = D.hazards.filter(H => this.elapsed < H.until);
        for (var H of D.hazards) {
            if (this.elapsed + 1e-9 < H.nextTick) continue;
            H.nextTick += H.tick;
            for (var E of enemies) {
                if (E.hp > 0 && Math.hypot(E.x - H.x, E.y - H.y) <= H.radius)
                    E.hp = Math.max(0, E.hp - H.damage);
            }
        }
    }
    // Surviving guards can now damage the actual pipe. Nearby traps/turrets
    // resolve first, so an effective defense prevents disconnection.
    for (var E of enemies) {
        if (E.hp > 0 && Math.hypot(E.x - ARENA_PIPE.x, E.y - ARENA_PIPE.y) <= 65)
            R.pipeHP = Math.max(0, R.pipeHP - Enemy.profile.attack * seconds);
    }
};

GameData.prototype.attackDefense = function(T, x, y) {
    var R = this.raids.find(R => R.target === T && R.phase === "combat");
    if (!R || this.defenseTarget !== T || this.elapsed + 1e-9 < (R.playerAttackAt || 0)) return 0;
    R.playerAttackAt = this.elapsed + 0.8;
    var hits = 0;
    for (var E of R.enemies) {
        if (E.hp <= 0 || Math.hypot(E.x - x, E.y - y) > 115) continue;
        E.hp = Math.max(0, E.hp - 35);
        hits++;
    }
    return hits;
};

// This is called only after a real wave ends; no abstract slot auto-win.
GameData.prototype.resolveDefense = function(R) {
    return R.enemies.every(E => E.hp <= 0);
};

// Local reserves are resupplied by background deliveries unless a town is
// selected for a shortage. Track that input explicitly for water accounting.
GameData.prototype.updateShortages = function() {
    var eligible = [], active = 0, T, key;
    for (key in this.towns) {
        T = this.towns[key];
        this.checkWaterRecovery(T);
        if (T.waterCrisis) {
            active++;
            continue;
        }
        if (this.day - T.createdDay >= this.shortageGraceDays && this.day >= (T.nextCrisisDay || 0) && !T.wellCount && T.waterStock <= 10)
            eligible.push(T);
    }
    if (active < this.maxShortages && this.day >= this.nextShortageDay && eligible.length && Math.random() < this.shortageChance) {
        T = eligible[Math.floor(Math.random() * eligible.length)];
        T.waterCrisis = true;
        this.nextShortageDay = this.day + this.shortageCooldown;
        this.message = (T.locationName || "Town (" + T.x + ", " + T.y + ")") + " has lost its reserve deliveries!";
    }
    for (key in this.towns) {
        T = this.towns[key];
        if (T.waterCrisis || this.day - T.createdDay < this.shortageGraceDays)
            continue;
        var incoming = Math.max(0, 10 - T.waterStock);
        T.waterStock += incoming;
        T.waterLocalSupply += incoming;
    }
};

GameData.prototype.checkWaterRecovery = function(T) {
    if (!T.waterCrisis || T.waterStock < 10)
        return;
    T.waterCrisis = false;
    T.nextCrisisDay = this.day + this.recoveryDays;
    this.message = (T.locationName || "Town (" + T.x + ", " + T.y + ")") + " water reserve restored.";
};

// One daily pass over active pipes, not the entire explored map.
GameData.prototype.atDawn = function() {
    for (var key in this.towns) this.towns[key].consumeWater(this.townDemand);
    this.updateShortages();
    var targets = Object.create(null), exposed = 0;
    for (var key in this.pipes) {
        var T = this.pipes[key], G = this.nearestGuard(T);
        if (!T.pipeNetwork || !G)
            continue;
        exposed++;
        var gkey = G.tile.x + "," + G.tile.y;
        if (!targets[gkey] || G.distance < targets[gkey].distance)
            targets[gkey] = { guard: G.tile, target: T, distance: G.distance };
    }
    this.addSuspicion(exposed ? Math.min(15, 3 + 2 * exposed) : -5);
    this.highDawns = this.suspicion >= this.raidThreshold ? this.highDawns + 1 : 0;
    if (this.day < 3 || this.highDawns < this.raidDelayDays)
        return;
    var count = 0, busy = Object.create(null), targeted = Object.create(null);
    for (var i = 0; i < this.raids.length; i++) {
        var R = this.raids[i];
        busy[[R.guard.x, R.guard.y]] = true;
        targeted[[R.target.x, R.target.y]] = true;
    }
    for (var key in targets) {
        if (this.raids.length >= this.raidLimit)
            break;
        var R = targets[key];
        var targetKey = R.target.x + "," + R.target.y;
        if (busy[key] || targeted[targetKey])
            continue;
        targeted[targetKey] = true;
        var origin = R.guard.entrancePos || { x: (R.guard.x + 0.5) * 300, y: (R.guard.y + 0.5) * 300 };
        this.raids.push({
            id: ++this.raidId,
            guard: R.guard,
            target: R.target,
            version: R.target.pipeVersion,
            strength: Math.max(2, Math.min(4, 2 + Math.floor((this.suspicion - this.raidThreshold) / 20))),
            x: origin.x,
            y: origin.y,
            direction: 1,
            phase: "chase",
            start: this.elapsed,
            lastUpdate: this.elapsed,
            phaseUntil: this.elapsed + this.raidChaseTime,
            attackAt: null,
            end: Infinity
        });
        count++;
    }
    if (count)
        this.message = "Guard patrols dispatched! " + count + " pipe(s) under threat.";
};

// Move toward a world position without overshooting it. Guard coordinates
// live in GameData, so leaving the desert never resets a patrol.
GameData.prototype.movePatrol = function(R, x, y, speed, seconds) {
    var dx = x - R.x, dy = y - R.y;
    var distance = Math.sqrt(dx * dx + dy * dy);
    if (!distance || seconds <= 0)
        return;
    if (Math.abs(dx) > 0.01)
        R.direction = dx < 0 ? -1 : 1;
    var fraction = Math.min(1, speed * seconds / distance);
    R.x += dx * fraction;
    R.y += dy * fraction;
};

GameData.prototype.advancePatrol = function(R) {
    var seconds = Math.max(0, this.elapsed - R.lastUpdate);
    R.lastUpdate = this.elapsed;
    var x = (R.target.x + 0.5) * 300;
    var y = (R.target.y + 0.5) * 300 + 38; // the pipe marker, not the building
    if (R.phase === "chase") {
        var P = this.playerPosition || { x: x, y: y };
        // Stop just short of the player rather than occupying their sprite.
        var dx = P.x - R.x, dy = P.y - R.y;
        var distance = Math.sqrt(dx * dx + dy * dy);
        if (distance > 55)
            this.movePatrol(R, P.x - dx * 55 / distance, P.y - dy * 55 / distance, this.raidChaseSpeed, seconds);
        if (this.elapsed < R.phaseUntil)
            return;
        R.phase = "travel";
        dx = x - R.x;
        dy = y - R.y;
        R.phaseUntil = this.elapsed + Math.sqrt(dx * dx + dy * dy) / this.raidTravelSpeed;
        this.message = "Guards heading to pipe (" + R.target.x + ", " + R.target.y + "). Get there to defend it!";
    } else if (R.phase === "travel") {
        this.movePatrol(R, x, y, this.raidTravelSpeed, seconds);
    }
    if (R.phase === "travel" && this.elapsed >= R.phaseUntil) {
        R.x = x;
        R.y = y;
        R.phase = "warning";
        R.attackAt = this.elapsed;
        R.end = this.elapsed + this.raidAttackTime;
        R.phaseUntil = R.end;
        this.message = "Guards at pipe (" + R.target.x + ", " + R.target.y + ")! Press F / RT on the pipe to defend.";
    }
};

GameData.prototype.finishRaids = function() {
    for (var i = this.raids.length - 1; i >= 0; i--) {
        var R = this.raids[i];
        if (!R.target.pipeNetwork || R.target.pipeVersion !== R.version) {
            this.raids.splice(i, 1);
            continue;
        }
        if (R.phase !== "combat") {
            this.advancePatrol(R);
            if (R.phase === "warning" && this.elapsed >= R.end) this.startDefense(R);
            continue;
        }
        if (this.elapsed + 1e-9 < R.phaseUntil) continue;
        this.stepDefense(R, COMBAT_STEP);
        R.phaseUntil += COMBAT_STEP;
        if (!this.resolveDefense(R) && R.pipeHP > 0) continue;
        this.raids.splice(i, 1);
        if (this.resolveDefense(R)) {
            if (R.target.defense) R.target.defense.hazards = [];
            this.lastDefense = { target: R.target, success: true, raidId: R.id };
            this.message = "Pipe defended! Patrol repelled.";
            continue;
        }
        this.lastDefense = { target: R.target, success: false, raidId: R.id };
        R.target.breakPipe();
        R.target.pipeDamaged = true;
        this.pipesDestroyed++;
        this.lastRaid = { day: this.day, x: R.target.x, y: R.target.y, time: this.elapsed };
        this.message = "Guards destroyed pipe at (" + R.target.x + ", " + R.target.y + ").";
    }
};

// Give the shared clock the next patrol deadline so large time jumps
// cannot skip attacks or process them after a later dawn.
GameData.prototype.nextEventTime = function() {
    var next = this.nextWaterTime;
    for (var i = 0; i < this.raids.length; i++)
        next = Math.min(next, this.raids[i].phaseUntil);
    return next;
};

GameData.prototype.onAdvance = function() {
    // If an attack and a water tick coincide, the attack takes effect first.
    this.finishRaids();
    while (this.elapsed >= this.nextWaterTime) {
        this.nextWaterTime += this.waterInterval;
        this.updateWater();
    }
};

GameData.prototype.atDusk = function() {
    this.message = "Night markets open in towns. Enter a town and press M.";
};

// Only discovered wells and generated towns are registered. No map scan.
GameData.prototype.registerWell = function(T) {
    T.initWell();
    this.wells[T.x + "," + T.y] = T;
};

GameData.prototype.registerTown = function(T) {
    this.towns[T.x + "," + T.y] = T;
};

// Process each connected network once, using the existing notable-tile list.
// Ordinary pipe tiles never need to be traversed during water delivery.
GameData.prototype.supplyNetwork = function(R) {
    var wells = [], towns = [], available = 0, need = 0, S, T, i;
    for (S = R.head; S; S = S.next) {
        T = S.tile;
        if (S.well && typeof T.wellStock === "number") {
            wells.push(T);
            available += T.availableWater();
        }
        if (T.tileType === "town") {
            towns.push(T);
            need += T.waterNeed();
        }
    }
    var transfer = Math.min(available, need);
    if (!transfer)
        return;
    var remaining = transfer, remainingNeed = need;
    // Proportional allocation with rotating order to share rounding fairly.
    for (i = 0; i < towns.length; i++) {
        T = towns[(i + this.waterTick) % towns.length];
        var deficit = T.waterNeed();
        var liters = remainingNeed ? Math.floor(remaining * deficit / remainingNeed) : 0;
        T.receiveWater(liters);
        this.checkWaterRecovery(T);
        remaining -= liters;
        remainingNeed -= deficit;
    }
    remaining = transfer;
    // Withdraw precisely the amount delivered, never exceeding a well's pump rate.
    for (i = 0; i < wells.length && remaining > 0; i++) {
        T = wells[(i + this.waterTick) % wells.length];
        var liters = T.withdrawWater(Math.min(remaining, T.availableWater()));
        remaining -= liters;
    }
};

GameData.prototype.updateWater = function() {
    this.waterTick++;
    var key, T, R;
    // Refill every well first so all sources contribute to this tick.
    for (key in this.wells) {
        T = this.wells[key];
        T.refillWell();
    }
    for (key in this.wells) {
        T = this.wells[key];
        if (!T.pipeNetwork)
            continue;
        R = T.pipeNetwork.root();
        if (R.waterTick === this.waterTick)
            continue;
        R.waterTick = this.waterTick;
        this.supplyNetwork(R);
    }
    // Town consumption happens once at dawn, independent of clock speed.
};

GameData.prototype.collectWater = function(T, P) {
    if (T.buildList.indexOf("well") === -1)
        return 0;
    this.registerWell(T);
    return T.collectWater(P);
};

GameData.prototype.deliverWater = function(T, P) {
    if (!T || T.tileType !== "town")
        return 0;
    var liters = T.receiveWater(Math.min(3, P.inv.water));
    P.inv.water -= liters;
    this.checkWaterRecovery(T);
    return liters;
};

GameData.prototype.getWaterText = function(T) {
    if (!T || T.tileType !== "town")
        return "No town selected";
    return "Water: " + T.waterStock + "/" + T.waterCapacity + " L | Wells: " + T.wellCount +
        " | " +
        (T.wellCount ? "Connected" : T.waterStock ? "Reserve only" : "Dry") +
        " | Unmet demand: " +
        T.waterUnmet + " L" +
        (T.waterCrisis ? " | SHORTAGE" : "");
};

GameData.prototype.tradeWater = function(T, P, buy, price) {
    if (!this.isNight || !T || T.tileType !== "town" || this.activeLocation !== T)
        return "Trade water inside a town at night.";
    if (buy) {
        if (P.money < price)
            return "Not enough money.";
        if (T.waterStock < 1)
            return "Town reservoir is empty.";
        T.waterStock--;
        P.inv.water++;
        P.money -= price;
        return "Purchased 1 L of town water.";
    }
    if (P.inv.water < 1)
        return "No water to sell.";
    if (T.waterStock >= T.waterCapacity)
        return "Town reservoir is full.";
    P.inv.water--;
    T.receiveWater(1);
    this.checkWaterRecovery(T);
    P.money += price;
    return "Sold 1 L to the town reservoir.";
};

export { GameData };
