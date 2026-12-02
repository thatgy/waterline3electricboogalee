// One persistent clock for all gameplay scenes. Durations are in seconds.
export function DayNightCycle(dayLength,nightLength){
    this.day = 1;
    this.isNight = false;
    this.dayLength = isFinite(dayLength) && dayLength > 0 ? dayLength : 90;
    this.nightLength = isFinite(nightLength) && nightLength > 0 ? nightLength : 60;
    this.timeLeft = this.dayLength;
    this.elapsed = 0;
    this.twilightLength = 8;
}

// Hooks for the world simulation (e.g. guard patrol deadlines).
DayNightCycle.prototype.nextEventTime = function(){ return Infinity; };
DayNightCycle.prototype.onAdvance = function(){};
DayNightCycle.prototype.atDawn = function(){};
DayNightCycle.prototype.atDusk = function(){};

DayNightCycle.prototype.advance = function(seconds){
    if(!isFinite(seconds) || seconds <= 0) return;
    while(seconds > 1e-9){
        var step = Math.min(seconds,this.timeLeft,Math.max(0,this.nextEventTime()-this.elapsed));
        this.elapsed += step;
        this.timeLeft -= step;
        seconds -= step;
        this.onAdvance();
        if(this.timeLeft <= 1e-9){
            this.isNight = !this.isNight;
            this.timeLeft = this.isNight ? this.nightLength : this.dayLength;
            if(this.isNight) this.atDusk();
            else{
                this.day++;
                this.atDawn();
            }
        }
    }
};

DayNightCycle.prototype.update = function(seconds){
    this.advance(typeof seconds === "number" ? seconds : dt());
};

DayNightCycle.prototype.getTimeText = function(){
    return (this.isNight ? "Night " : "Day ")+this.day+" | "+Math.ceil(this.timeLeft)+"s";
};

// Fade into night before dusk and out of night after dawn.
DayNightCycle.prototype.getDarkness = function(){
    if(this.isNight) return 0.60;
    var fade = Math.min(this.twilightLength,this.dayLength/3);
    if(fade <= 0) return 0;
    var dusk = Math.max(0,1-this.timeLeft/fade);
    var dawn = this.day > 1 ? Math.max(0,1-(this.dayLength-this.timeLeft)/fade) : 0;
    return 0.60*Math.min(1,Math.max(dawn,dusk));
};

// Call exactly once inside each gameplay scene callback. KAPLAY clears the
// callback and shade when switching scenes; the clock itself lives in GameData.
DayNightCycle.prototype.startScene = function(){
    var cycle = this;
    var shade = add([rect(width(),height()),pos(0,0),color(rgb(13,22,54)),
        opacity(cycle.getDarkness()),fixed(),z(900),"nightShade"]);
    onUpdate(function(){
        cycle.update();
        shade.opacity = cycle.getDarkness();
    });
    return shade;
};
