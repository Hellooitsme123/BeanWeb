console.log("script.js loaded");
if (randNum(1,100) == 100) {
    byId("menu").style.backgroundImage = "url('img/background/background2.png')";
}
// battle
var p1txt = byId("p1");
var p2txt = byId("p2");
var gametitle = byId("gametitle");
var battletitle = byId("battletitle");
var turnbtn = byId("turn");
var modebtn = byId("mode");
var modetext = byId("curmode");
var currentmode = "Normal";
var whichturn = byId("whichturn");
var drawbtn = byId("draw");
var discardbtn = byId("discard");
var focused;
var selectedCards = [];
var turns = 0;
var unselectbtn = byId("endselect");
var eventText = byId("battle-event");
var eventTextDisplayTimeout;
var p1table = byId("cards");
var p2table = byId("oppcards");
var consumabletable = byId("consumables");
// menu
var playbtn = byId("play");
var menuscreen = byId("menu");
var backgroundscreen = byId("background");
var modescreen = byId("modes");
var startmodsscreen = byId("startingmods");
var adventurescreen = byId("adventure");
var curvolume = 0.4;
var gamescreen = byId("game");
var sob = 1; // start or battle? 1 = start | 2 = battle
var skipped = false;
var skippedAlt = false;
var ultrawrap = byId("ultrawrapper");
var ultrawrapimg= byId("ultrawrapperimg");
var invspecial = byId("inventoryspecialtext");
// adventure screen
var curoverview = byId("currentoverview");
var curloctxt = byId("curloc");
var curlocdesctxt = byId("curlocdesc");
//main, specials
var loretxt = byId("loretext");
var proceedtxt = byId("proceed");
var proceeddesc = byId("proceeddesc");
var travelbtn = byId("travel");
var focusedSpecial = null;
var specialdiv = byId("special");
var specialdiv2 = byId("special2");
// offers
var offerwrapper = byId("offer-wrapper");
var cardoffer = byId("cardoffer");
var offeredCard = {};
var relicoffer = byId("relicoffer");
var offeredRelic = "";
var statsdiv = byId("plrstats");
var inventorydiv = byId("plrinventory");
var inventorytable;
var relicdiv = byId("plrrelics"); //
var itemdiv = byId("plritems");
var relictable;
var itemtable;
var speciallock = false;
var speciallock2 = false;
var curspecials = {};
var curspecial1 = null;
var curspecial2 = null;
var alttravelbtn = byId("alttravel");
var textfinished = false;
var currenttext = "";
var currenttextnum = 0;
var rerolls = 0;
var rerolled = false;
var shopmult = 1;
var shopmod = null;
// new run vars
var startmod;
var unlocksLoaded = false;
// CARD MODES
var cardmode = 1; // 1 == use, 2 == select;
var togglecardmode = byId("togglecardmode");
var customselect = byId("customoptions");
var customtype = "";
var deathmode = "";
var deathModeLevel = 0;
const DEATH_MODE_START = 12; // turns (each side's turn counts), so 6 rounds
const DEATH_MODE_EVERY = 4;  // a new level every 2 rounds
const DEATH_MODE_ATK = 0.1;  // +10% enemy atk per level
// -- CARD IDENTITY --
// Every card object gets a uid when it's created (deck add, grid draw, summon, clone).
// A card drawn from the deck onto the grid gets its own uid and remembers the deck card in deckUid.
// Not crypto.randomUUID(): that fails outside HTTPS/localhost. Save nextUid if save/load is added.
var nextUid = 1;
function newUid() {
    return "c" + nextUid++;
}
/** Keys of battle-deck cards that can still be drawn (not exhausted or disabled this battle). */
function drawableKeys(plr) {
    return Object.keys(plr.battledeck).filter((k) => !plr.battledeck[k].exhausted);
}
/** The drawable part of a battle deck, as an object (for randKey). */
function drawableDeck(plr) {
    let obj = {};
    drawableKeys(plr).forEach((k) => obj[k] = plr.battledeck[k]);
    return obj;
}
/** Takes a card out of this battle's draw pool. The entry stays, so references to it keep working. */
function exhaustCard(plr,key) {
    if (plr.battledeck[key]) {
        plr.battledeck[key].exhausted = true;
    }
}
/** Fresh player state. Used for the first run and for RESTART so both stay in sync. */
function newPlayer() {
    return {
        managain: 5,
        maxdiscards: 1,
        maxhealth: 300,
        coins: 20,
        startingmana: 10,
        mods: [],
        effects: {},
        skills: [],
        // -- BATTLE STATS
        health: 300,
        mana: 10,
        discards: 1,
        inventory: {},
        order: [], // grid cards front to back, by uid
        items: {},
        deck: {},
        battledeck: {},
        relics: {},
        drawarr: [],
        drawarrindex: 0,
        // -- EVENT STATS
        agility: 0,
    };
}
var Game = {
    p1: newPlayer(),
    p2: {
        managain: 5,
        maxdiscards: 1,
        // battlestats
        health: 300,
        mana: 10,
        discards: 1,
        inventory: {},
        order: [], // grid cards front to back, by uid
        deck: {},
        battledeck: {},
        mods: [],
        effects: {},
    },
};
var turn = 1; // 1 = player's turn, 2 = opponent's turn


/* COOL LANGUAGE:

randKey(cards)[??WHERE@return.obtainable!=false~~];



*/
var importantoknowledgo = ["The select mode allows you to do more strategic moves.","Spearmen's lives are not worthless. They will get angered once destroyed enough..","Energy capsule gives charger multiplied damage.","Donating 100 or more coins to Greg might cause him to join your side.","The watch is not useless. Maybe buy it more.."];

// GET SOUNDS

function countDebounce() {
    debouncetimer++;
}
var debouncetimer = 0;
var debounceInterval = window.setInterval(countDebounce,10);
var aimode = 1;
var modetick = 0;
// p1/p2 always point at the current Game.p1/Game.p2 (Game.p2 is replaced every battle, Game.p1 on restart),
// so a timer or closure can't end up holding last battle's player object.
Object.defineProperty(globalThis,"p1",{get: () => Game.p1, set: (v) => { Game.p1 = v; }, configurable: true});
Object.defineProperty(globalThis,"p2",{get: () => Game.p2, set: (v) => { Game.p2 = v; }, configurable: true});
var opptries = 0;
var oppturndone = false;
var blockoppturn = false;
var blockturnover = false;
var playerpower = 0;
var powertxt = byId("playerpower");
var embtnWrap = byId("event-modal-btn-wrapper");
var embtn = byId("event-modal-btn");
var emtitle = byId("event-modal-tab1-header");
var magnify_on = false;
var loadedUnlocks = "";
var currentUnlocks = "";
function randItem(arr) {
    return arr[Math.floor(Math.random()*arr.length)];
}
// IMPORTANT!!! //
// LOCATIONS!! //
var locationplacing = {
    1: {
        name: "Owarp",
        stages: {
            adventureStart: {
                name: "adventureStart",
                // change testfight to mysteryfight
                set: ["home","roadtocoda","mysteryfight","owarpcenter","anyshops","mysteryfight2","janjovictory","mysteryloc","tallmart","mysteryloc2","behindtallmart","floatingnewspaper"],
                anyshops: ["cosmeticshop"],
                mysteryloc: ["cloakedhuman","speedingcar","none"],
                mysteryloc2: ["tallmartroof","suddenurge"],
                testfight: [],
                mysteryfight: ["andreasappear,andreasvictory","goldslimeappear,goldslimevictory","phaserwizardappear,phaserwizardvictory"],
                mysteryfight2: ["tavern,taverngroupvictory","potato,potatovictory"],
                nextStage: "1.danceClub",
            },
            holeOfOpportunities: {
                name: "holeOfOpportunities",
                set: ["cavern"],
                nextStage: "1.desolateOpening",
                successor: "1.adventureStart"
            },
            "desolateOpening": {
                name: "desolateOpening",
                set: ["tunnel"],
                nextStage: "1.marcoLabs",
            },
            "marcoLabs": {
                name: "marcoLabs",
                set: ["marcolabs"],
                nextStage: "2.feebole:strangetunnel", // the marco labs route takes you all the way to part 2 (coda) stage 3 (feebole) at the location of strangetunnel
            },
            cityOutskirts: {
                name: "cityOutskirts",
                set: ["hedges","outcastvillage"],
                substage: true,
                successor: "1.adventureStart",
            },
            danceClub: {
                name: "danceClub",
                set: ["roadtocoda3","gregevent","danceclub","mysteryfight","mysteryloc","danceclub2","djneonvictory","danceclubbasement","rottenskeleton","mysteryloc2","power","mysteryloc3","danceclubexit","hotel","beanfactory2"],
                gregevent: ["loanshark"],
                mysteryfight: ["helloitsmeappear,helloitsmevictory","danceclubsign,fakecoinsvictory"],
                mysteryloc: ["beancandispenser","neonrobot","slotmachine","none"],
                mysteryloc2: ["danceclubroof","danceclubspill"],
                power: ["power_discard","power_mana"],
                mysteryloc3: ["collectorshut","none"],
                nextStage: "1.beanFactory",
            },
            beanFactory: {
                name: "beanFactory",
                set: ["mysteryfight","unclerictorappear","mysteryloc"],
                mysteryfight: ["beanfactory,cheesedinovictory"],
                mysteryloc: ["securityguard","shippingsector","tastetestingsector"],
                successor: "1.danceClub",
                nextStage: "1.lordKSearch",
            },
            burntFactory: {
                name: "burntFactory",
                set: ["burningfactory","dyinghuskappear","dyinghuskvictory","flamebean"],
                nextStage: "1.lordKSearch",
                successor: "1.danceClub",
            },
            lordKSearch: {
                name: "lordKSearch",
                set: ["mysteryloc","roadtocoda4","gregevent","cheesedinofan","mysteryfight","lordkarena","lordkvictory","roadtocoda5","roadtocoda6","blessing","forestlake","mysteryloc2","trafficlordappear","trafficlordvictory"],
                gregevent: ["loanshark"],
                mysteryloc: ["strangealtar","unclemanstatue","none"],
                mysteryloc2: ["crowattack","cardtornado","none"],
                blessing: ["blessing_buriedsavings","blessing_purity"],
                mysteryfight: ["forest1,banditsvictory","leafo,leafovictory"/*,"forestclearing,forestcastle,wisespiritsvictory"*/,"forest1,banditsvictory","leafo,leafovictory","forestclearing,forestcastle,wisespiritsvictory","lostcave"],
                nextStage: "2.codaCity",
            },
        },
    },
    2: {
        name: "Coda",
        stages: {
            codaCity: {
                name: "codaCity",
                set: ["coda","hotel2","cheesedinofan","jamodarcards","jamodarcards2","mysteryloc","madmechanicappear","madmechanicvictory","jamodarcards3","jamodarcardsroof","mysteryloc2","ancientlibrary","constructionsite","gregevent","mysteryloc3","stoneguardianappear","stoneguardianvictory","pathnorth"],
                // stoneguardian could possibly be mysteryfight
                gregevent: ["loanshark"],
                mysteryloc: ["jamodarcardsvendingmachine","jamodarcardsdealer"],
                mysteryloc3: ["bridge","maskedpeople"],
                mysteryloc2: ["collectorshut","none"],
                nextStage: "2.filoFields",
            },
            ancientLibrary: {
                name: "ancientLibrary",
                set: ["ancientlibrary1","moneymagic","mysteryfight","knowledge"],
                mysteryfight: ["cursedtome,cursedtomevictory","owllibrarian,owllibrarianvictory"],
                substage: true,
                successor: "2.codaCity",
            },
            filoFields: {
                name: "filoFields",
                set: ["pathnorth2","filofields","mysteryfight","cheesedinofan","mysteryloc","wizardtree","filoriver","filocenter","filomeats","filodesert","redstarburstappear","redstarburstvictory","mysteryloc2","darkwaystone"],
                mysteryfight: ["grasslurker,grasslurkervictory"],
                mysteryloc: ["strongwinds"],
                mysteryloc2: ["crimsonpedestal","lostexplorer"],
                nextStage: "2.feebole",
            },
            lodaFortress: {
                name: "lodaFortress",
                set: [], // alt route
            },
            feebole: {
                name: "feebole",
                set: ["feeboledocks","blessing","fisherappear","fishervictory","strangetunnel","miningstore","cashiervictory"],
                blessing: ["blessing_buriedsavings","blessing_purity"],
                nextStage: "2.feeboleMines" // default option, you get to choose between fm and mf
            },
            feeboleMines: {
                name: "feeboleMines",
                set: ["zeend"],
                successor: "2.feebole",
            },
            mysticForest: {
                name: "mysticForest",
                set: ["zeend"],
                successor: "2.feebole",
            },
        },
    },
    3: {
        name: "Jarj",
    }
};
var keywords = ["anyshops","mysteryloc","mysteryloc2","mysteryloc3","mysteryloc4","mysteryfight","mysteryfight2","testfight","gregevent"];
var locationsarr = [];
var curlocationindex = 0;
// TODO: VERY IMPORTANT! SWAPPING CURLOCATIONSTAGE.
// curlocationstage is now the stage like 1.adventureStart
// curlocationpart is now 1, 2, etc. like Coda
var curlocationstage ="adventureStart";
var curlocationpart = 1;
var curlocation;

/**
 * Rolls the location list for one stage: resolves keywords (mysteryloc, anyshops...)
 * to a random pick, expands "a,b" entries, and drops "none".
 * @returns {String[]} location names in order
 */
function buildLocationSequence(part, stage) {
    let zestage = locationplacing[part].stages[stage];
    let seq = [];
    for (let i = 0; i < zestage.set.length && i < 100; i++) {
        let zeloc = zestage.set[i];
        if (arrHas(keywords,zeloc)) {
            zeloc = randItem(zestage[zeloc]);
        }
        if (zeloc.includes(",")) {
            zeloc = zeloc.split(",");
            for (let j = 0; j < zeloc.length; j++) {
                if (arrHas(keywords,zeloc[j])) {
                    zeloc[j] = randItem(zestage[zeloc[j]]);
                }
            }
        }
        if (zeloc != "none") {
            if (typeof zeloc == "string") {
                seq.push(zeloc);
            } else {
                seq.push(...zeloc);
            }
        }
    }
    return seq;
}
function createLocations() {
    locationsarr.push(...buildLocationSequence(curlocationpart, curlocationstage));
    curlocation = locations[locationsarr[curlocationindex]];
    byId("locationsarr_show").innerHTML = locationsarr.join(" ");
}

/**
 * logPoint(type,success)
 * @param {String} type type of log point
 * @param {Boolean} success success or failure, can be null
 */
function logPoint(type,success=null) {
    if (logPoints[type] == undefined) {
        logPoints[type] = {console:{success:"success",failure:"failure"},active:true}
    }
    if (logPoints[type].active == true) {
        if (success != null) {
            if (success == true) {
                console.log(logPoints[type].console["success"]);
            } else {
                console.log(logPoints[type].console["failure"]);
            }
            
        } else {
            console.log(logPoints[type].console);
        }
        
    }
}
function nextLoc() {
    if (curlocation.name == "zeend") {
        curlocation = locations.home;
        curlocationpart = 1;
        curlocationstage = "adventureStart"; // stage keys have no part prefix
        locationsarr = buildLocationSequence(curlocationpart, curlocationstage);
        curlocationindex = 0;
        curlocation = locations[locationsarr[0]];
    }
    if (curlocationindex+1 < locationsarr.length) {
        curlocationindex++;
        if (locationsarr[curlocationindex] == "power") {
            if (!hasItem("p1","power",1)) {
                curlocationindex++;
            } else {
                locationsarr[curlocationindex] = randItem(locationplacing[curlocationpart].stages[curlocationstage].power)
            }
        }
        if (locationsarr[curlocationindex] == "blessing") {
            if (!hasItem("p1","blessing",1)) {
                curlocationindex++;
            } else {
                locationsarr[curlocationindex] = randItem(locationplacing[curlocationpart].stages[curlocationstage].blessing)
            }
        }
        if (locationsarr[curlocationindex] == "loanshark" && startmod != "greg") {
            curlocationindex++;
        }
        if (locationsarr[curlocationindex] == "cheesedinofan") {
            if (!arrHas(Object.keys(p1.deck),"sentinel_cheesedino")) {
                curlocationindex++;
            } else {
                locationsarr[curlocationindex] = "cheesedinofan";
            }
        }
        curlocation = locations[locationsarr[curlocationindex]];
    } else {
        console.log(locationplacing[curlocationpart].stages[curlocationstage]);
        if (tryAccess(locationplacing[curlocationpart].stages[curlocationstage],"nextStage")) {
            let stageIntent = locationplacing[curlocationpart].stages[curlocationstage].nextStage;
            curlocationpart = stageIntent.split(".")[0];
            curlocationstage = stageIntent.split(".")[1];
            locationsarr = buildLocationSequence(curlocationpart, curlocationstage);
            curlocationindex = 0;
            curlocation = locations[locationsarr[0]];
        } else if (tryAccess(locationplacing[curlocationpart].stages[curlocationstage],"substage")) {
            let stageIntent = locationplacing[curlocationpart].stages[curlocationstage].successor.split(".");
            curlocationpart = stageIntent[0];
            curlocationstage = stageIntent[1];
            let locationData = locationplacing[curlocationpart].stages[curlocationstage];
            curlocationindex = locationData.oldindex+1 ?? 0; // travel so it doesnt lead to the area that led to the substage
            locationsarr = locationData.oldarr; // REQUIRED
            if (curlocationindex >= locationsarr.length) {
                console.log("RETURNING",curlocationpart,curlocationstage);
                nextLoc();
                return; // makes sure the location isnt set after the next loc is conducted
            }
            console.log("why no return?");
            curlocation = locations[locationsarr[curlocationindex]];
        }
    }
    byId("locationsarr_show").innerHTML = locationsarr.join(" ");
    
}
function setLoc(type,data) {
    if (type == "addstage") {
        // For 'addstage', data[0] is the curlocation index, and data[1] is the stage
        // Addstage is adding a part to the current location array. This means a substage or aan extra path.
        let index = data[0];
        data[1] = randItem(data[1]);
        let stageIntent = data[1].split(".");
        oldpart = curlocationpart;
        oldstage = curlocationstage;
        curlocationpart = stageIntent[0];
        curlocationstage = stageIntent[1];
        let temparr = buildLocationSequence(curlocationpart, curlocationstage);
        let oldarr = structuredClone(locationsarr);
        let oldindex = curlocationindex;
        locationplacing[oldpart].stages[oldstage].oldarr = oldarr;
        locationplacing[oldpart].stages[oldstage].oldindex = oldindex;

        /*let part1 = locationsarr.slice(0,index+1);
        let part2 = locationsarr.slice(index+1,locationsarr.length);
        locationsarr = part1.concat(temparr).concat(part2);*/
        // NEW EXPERIMENTAL SCRIPT
        locationsarr = temparr;
        curlocationindex = -1; // (travel will set to 0)
    }
    // For :addloc, data[0] is the index of the curlocation, and data[1] is the location to be added. 
    if (type == "addloc") {
        let index = data[0];
        locationsarr = locationsarr.toSpliced(index+1,0,randItem(data[1]));
    }
    if (type == "setloc") {
        let index = data[0];
        locationsarr = locationsarr.toSpliced(index,(locationsarr.indexOf(data[1],index)-index)-1);
    }
}
// LOCATIONSMAXXING //
// UNIMPORTANCE //
var shopcards = structuredClone(cards);
// add special attributes
for (let i = 0; i < Object.keys(cards).length; i++) {
    let card = cards[Object.keys(cards)[i]];
    let card2 = shopcards[Object.keys(shopcards)[i]];
    card.level = 0;
    card.effects = {};
    card.cardmods = [];
    card2.level = 0;
    card2.effects = {};
    card2.cardmods = [];
}
function changePropertiesByQuery(obj,query) {
    if (query.split("?").length > 1) {
        let attributes = query.split("?")[1];
        let attributeList = attributes.split(";");
        for (let j = 0; j < attributeList.length; j++) {
            let attributeName = attributeList[j].split("=")[0];
            let attributeValue = attributeList[j].split("=")[1];
            if (attributeName == "level") {
                if (Object.hasOwn(obj,"level") == false) {
                    obj.level = 0;
                }
                obj = levelUpDefault(obj,attributeValue); // Phase 5: default path (first available upgrade each step)
                continue;
            }
            if (attributeName == "upgrades") { // Phase 5: ?upgrades=a,b picks a specific path
                obj = takeUpgradeList(obj,attributeValue);
                continue;
            }
            obj[attributeName] = morphType(attributeValue);
        }
    }
    return obj;
}
function changeAttribute(obj,attribute,func) {
    obj = structuredClone(obj);
    obj[attribute] = func(obj[attribute]);
    return obj;
}
// ENEMY DECK CREATION
for (let k =0; k < Object.keys(enemies).length; k++) {
    let zeopp = enemies[Object.keys(enemies)[k]];
    zeopp.maxhealth = zeopp.health;
    for (let i = 0; i<zeopp.simpledeck.length; i++) {
        let query = zeopp.simpledeck[i];
        let cardName = query.split("?")[0];
        let tempCard = structuredClone(cards[cardName]);
        tempCard.level = 0;
        // prevents the card's stats from actually being affected
        tempCard = changePropertiesByQuery(tempCard,query);
        /*if (query.split("?").length > 1) {
            let attributes = query.split("?")[1];
            let attributeList = attributes.split(";");
            for (let j = 0; j < attributeList.length; j++) {
                let attributeName = attributeList[j].split("=")[0];
                let attributeValue = attributeList[j].split("=")[1];
                tempCard[attributeName] = morphType(attributeValue);
            }
        }*/
        
        drawCard(zeopp,true,tempCard,["setcard","oppAddToDeck","specialp"]);
        zeopp.battledeck = structuredClone(zeopp.deck);
    }
    zeopp.relics = {};
    for (let i =0; i <tryAccess(zeopp,"simplerelics",[]).length; i++) {
        let query = zeopp.simplerelics[i];
        let relicName = query.split("?")[0];
        let tempRelic = structuredClone(relics[relicName]);
        tempRelic = changePropertiesByQuery(tempRelic,query);
        zeopp.relics[relicName] = tempRelic;
    }
}

var reloading = false;
var battletext = byId("battletext");
var keynames = ["name","formal","atk","hp","manause","ammo","maxammo","cool","coolleft","type","heal","uses","obtainable","storedmana","sound","level","stat","statdesc","cost","subtypes","shock","poison"];
var keyformal = ["Name","Formal Name","Attack","Health","Mana Use","Ammo","Maximum Default Ammo","Cooldown","Starting Cooldown","Card Type","Heal","Uses","Obtainable By Drawing Cards","Stored Mana","Sound","Level","Stat","Stat Description","Cost","Card Types","Shock","Poison"];
var openBtn = document.querySelectorAll(".open-modal-btn");
var modal = document.querySelectorAll(".modal-overlay");
var closeBtn = document.querySelectorAll(".close-modal-btn");
var modalContent = byId("modal-content");
//modal.classList.add("hide");
function openModal(e) {
    byId(e.target.getAttribute("data-target")).style.background = "rgba(0,0,0,0.7)";
    byId(e.target.getAttribute("data-target")).style.top = "0px";
    byId(e.target.getAttribute("data-target").replace("-overlay","-wrapper")).style.top = "50%";
    /*if (backpackactive) {
        backpackToggle();
    }*/
}
function closeModal(e, clickedOutside) {
    let target;
    if (clickedOutside) {
        target = e.target;
        if (target.classList.contains("modal-overlay"))
            target.classList.add("hide");
    } else {
        target = byId(e.target.getAttribute("data-target"));
        target.classList.add("hide");
    }
    byId(target.getAttribute("id").replace("-overlay","-wrapper")).style.top = "1000px";
}
function openTab(evt, tabName) {
    var i, tabcontent, tablinks;
    tabcontent = document.getElementsByClassName("tabcontent");
    for (i = 0; i < tabcontent.length; i++) {
      tabcontent[i].style.display = "none";
    }
    tablinks = document.getElementsByClassName("tablinks");
    for (i = 0; i < tablinks.length; i++) {
      tablinks[i].className = tablinks[i].className.replace(" active", "");
    }
    document.getElementById(tabName).style.display = "block";
    if (typeof evt == "string") {
        byId(evt).className += " active";
    } else {
        evt.currentTarget.className += " active";
    }
    
}
function openMiniTab(evt, tabName) {
    var i, tabcontent, tablinks;
    tabcontent = document.getElementsByClassName("minitabcontent");
    for (i = 0; i < tabcontent.length; i++) {
      tabcontent[i].style.display = "none";
    }
    tablinks = document.getElementsByClassName("tablinks-mini");
    for (i = 0; i < tablinks.length; i++) {
      tablinks[i].className = tablinks[i].className.replace(" active", "");
    }
    document.getElementById(tabName).style.display = "block";
    evt.currentTarget.className += " active";
}
for (let i =0; i < openBtn.length; i++) {
    let elem = openBtn[i];
    elem.addEventListener("click", function(e) {
        if (elem.id == "magnify" && !magnify_on) {
            magnify_on = true;
            elem.style.border = "2px solid black";
            elem.style.background = "orange";
            elem.style.boxShadow = "0px 0px 5px 2px orange";
            return;
        } else if (elem.id == "magnify" && magnify_on) {
            magnify_on = false;
            elem.style.border = "none";
            elem.style.background = "slateblue";
            elem.style.boxShadow = "0px 0px 5px 2px rgb(112, 106, 162)"
        }
        byId(e.target.getAttribute("data-target")).classList.remove("hide");
        
        window.setTimeout(openModal,1,e);
    });
}
function magnify(card) {
    magnify_on = false;
    byId("magnify").style.border = "none";
    byId("magnify").style.background = "slateblue";
    byId("magnify").style.boxShadow = "0px 0px 5px 2px rgb(112, 106, 162)"
    byId(byId("magnify").getAttribute("data-target")).classList.remove("hide");   
    openTab("overview-tablink","overviewtab") 
    byId("magnify-overlay").style.background = "rgba(0,0,0,0.7)";
    byId("magnify-overlay").style.top = "0px";
    byId("magnify-wrapper").style.top = "50%";
    displayCard(byId("magnify-overview-display"),card);
    byId("magnify-name").innerHTML = card.formal;
    byId("magnify-desc").innerHTML = card.desc;
    byId("magnify-desc").innerHTML += `<br>${tryAccess(card,"advdesc","")}`;
    annotateText(byId("magnify-desc"));
    byId("magnify-stats").innerHTML = "";
    Object.keys(card).forEach(function (key) {
        let val = card[key];
        let keyindex = keynames.indexOf(key);
        if (keyindex != -1) {
            let formalkeyname = keyformal[keyindex];
            if (key != "funnyname" && key != "desc" && key != "img") {
                byId("magnify-stats").innerHTML += formalkeyname+": "+val+"<br>";
            }
            // use val
        }
        
    });
    if (Object.hasOwn(card,"upgrades")) {
        let cardUpgradesList = card.upgrades;
        clearChildren(byId("magnify-upgrades-wrapper"));
        byId('upgrades-tablink').classList.remove("hide");
        // Phase 5: works for numbered upgrades and named (forking) ones; taken = green, locked out by a choice = grey
        let forks = upgradeKeys(card).some((k) => card.upgrades[k].requires != null || card.upgrades[k].excludes != null);
        upgradeKeys(card).forEach((upgradeKey, i) => {
            let cardUpgrade = cardUpgradesList[upgradeKey];
            let upgradeDiv = document.createElement("div");
            let h2 = document.createElement("h2");
            let h4 = document.createElement("h4");
            let h4a = document.createElement("h4");
            let p = document.createElement("p");
            let taken = hasUpgrade(card,upgradeKey);
            if (taken) {
                h2.style.color = "limegreen";
                h2.style.fontWeight = "bolder";
            } else if (forks && isLockedOut(card,upgradeKey)) {
                upgradeDiv.style.opacity = "0.45"; // locked out by a branch you picked
            }
            let label = Number.isInteger(Number(upgradeKey)) ? `Level ${upgradeKey}: ` : "";
            h2.innerHTML = `${label}${tryAccess(cardUpgrade,"name","")}`;
            h4.innerHTML = cardUpgrade.desc ?? "";
            let reqs = cardUpgrade.requires != null ? ` · after ${asList(cardUpgrade.requires).map((r) => cardUpgradesList[r]?.name ?? r).join(" + ")}` : "";
            let excl = cardUpgrade.excludes != null ? ` · instead of ${asList(cardUpgrade.excludes).map((r) => cardUpgradesList[r]?.name ?? r).join(" / ")}` : "";
            h4a.innerHTML = "Cost: "+cardUpgrade.cost+reqs+excl;
            for (let j = 0; j < (cardUpgrade.stats ?? []).length;j++) {
                let stat = cardUpgrade.stats[j];
                let parity;
                if (stat[1] < 0) {
                    parity = "";
                } else {
                    parity = "+";
                }
                let key = stat[0];
                let keyindex = keynames.indexOf(key);
                if (keyindex != -1) {
                    let formalkeyname = keyformal[keyindex];
                    if (key != "funnyname" && key != "img") {
                        p.innerHTML += formalkeyname+`-> ${parity}`+stat[1]+"<br>";
                    }
                    // use val
                }
            }
            upgradeDiv.appendChild(h2);
            upgradeDiv.appendChild(h4);
            upgradeDiv.appendChild(h4a);
            upgradeDiv.appendChild(p);
            byId("magnify-upgrades-wrapper").appendChild(upgradeDiv);
        });
    } else {
        byId('upgrades-tablink').classList.add("hide");
    }
    if (Object.hasOwn(card,"ability")) {
        byId('abilities-tablink').classList.remove("hide");
        let cardAbility = card.ability;
        let abilityDiv = document.createElement("div");
        let h2 = document.createElement("h2");
        let h4 = document.createElement("h4");
        let h4a = document.createElement("h4");
        let p = document.createElement("p");
        h2.innerHTML = `Ability: ${tryAccess(cardAbility,"formal","")}`;
        h4.innerHTML = cardAbility.desc;
        h4a.innerHTML = "Charge Requirement: "+cardAbility.chargeuse;
        abilityDiv.appendChild(h2);
        abilityDiv.appendChild(h4);
        abilityDiv.appendChild(h4a);
        abilityDiv.appendChild(p);
        byId("magnify-abilities-wrapper").appendChild(abilityDiv);
    } else {
        byId('abilities-tablink').classList.add("hide");
    }
   
}
for (let i =0; i < closeBtn.length; i++) {
    let elem = closeBtn[i];
    elem.addEventListener("click", function(e){
        
        byId(e.target.getAttribute("data-target")).style.background = "none";
        byId(e.target.getAttribute("data-target").replace("-overlay","-wrapper")).style.top = "2000px";
        window.setTimeout(closeModal,500,e);
    });
}
for (let i =0; i < modal.length; i++) {
    let elem = modal[i];
    elem.addEventListener("click", function(e){
        if (e.target == modal) {
            e.target.style.background = "none";
            byId(e.target.getAttribute("id").replace("-overlay","-wrapper")).style.top = "2000px";
            window.setTimeout(closeModal,500,e,true);
        }
        
    });
}
//openBtn.addEventListener("click", openModal);
//modal.addEventListener("click", (e) => closeModal(e, true));
//closeBtn.addEventListener("click", closeModal);
// VERY USEFUL FUNCTIONS
function arrHas(arr,substr) {
    return arr.some(str => str.includes(substr));
}
/**
 * Gets the first element in an array with the given substring
 * @param {Array} arr 
 * @param {String} substr 
 * @returns {*} Item from array with given substring
 * @example const arr = ["hello","jello","he","jeopardy"];
 * arrFirst(arr,"je") -> returns "jello"
 */
function arrFirst(arr,substr) {
    return arr.filter(str => str.includes(substr))[0];
}
function morphType(str) {
    /*if (stringIsArray(str)) {
        return str.split(/^["'\d\[\]\{\}],/gm);
    }*/
    if (isNaN(str) == false) {
        return parseFloat(str);
    }
    if (str == "true") {
        return 1;
    }
    if (str == "false") {
        return 0;
    }
    return str;
}
function randKey(obj,con = null) {
    let keys = Object.keys(obj);
    let passedKeys = [];
    if (con) {
        for (let i =0; i < keys.length; i++) {
            let key = keys[i];
            // subobj?val=false
            // prop?val=false
            // prop?=false;
            let conditions = con.split(";");
            let keyPassed = true; // by default, let key pass
            for (let j = 0; j < conditions.length; j++) {
                let tempcon = conditions[j].split("?");
                let secondary = tempcon[1].split("=");
                secondary[1] = morphType(secondary[1]); // secondary is the property to check and value to get
                // if conditions are not met, key will be unpassed
                if (tempcon[0] == "subobj") {
                    if (obj[key][secondary[0]] == secondary[1]) {
                        keyPassed =false;
                    }
                    // check for booleans
                    if ((obj[key][secondary[0]] == true && secondary[1] == "true") || (obj[key][secondary[0]] == false && secondary[1] == "false")) {
                        keyPassed =false;
                    } 
                }
                if (tempcon[0] == "prop") {
                    if (obj[key] == secondary[0]) {
                        keyPassed =false;
                    }
                }
            }
            if (keyPassed) { // if key passed, add it to passed keys array
                passedKeys.push(key);
            }
        }
    } else {
        passedKeys = structuredClone(keys);
    }
    return obj[passedKeys[passedKeys.length * Math.random() << 0]]; // get random key from passed keys
};
/**
    * Easier method of using defaults for null values. 
    * @param vari The original variable. The function will check if this is null.
    * @param subvari The replacement variable. If {@link vari} is null, {@link subvari} will be returned.
    * @returns A value that is either {@link vari} or {@link subvari} depending on {@link vari}'s value.
*/
function ifNo(vari,subvari) {
    if (vari == undefined || vari == null) {
        return subvari;
    } else {
        return vari;
    }
}
/**
    * Gets the logarithm of a number with a custom base.
    * @param {number} x The number used to find the logarithm.
    * @param {number} base The base of the logarithm.
    * @returns {number} The logarithm of {@link x} with a base of {@link base}.
*/
Math.logb = function (x,base) {
    return Math.log(x) / Math.log(base);
}
/**
    * Finds a string inbetween two delimiters. 
    * @param {string} this The original string.
    * @param {string} delimiter1 The first delimiter, or separator. The {@link result} will be the second half of {@link string}.
    * @param {string} delimiter2 The second delimiter. The {@link result} will be the first half of the array formed by the delimiter.
    * @returns {string} A string that is between the two delimiters.
    * @example
    * // returns "first"
    * "bigobject[first][second][third]".splitTwo("[","]")
    * @example
    * // returns "StoredValue"
    * "value{StoredValue}".splitTwo("{","}")
*/
String.prototype.splitTwo = function (delimiter1,delimiter2) {
    return this.split(delimiter1)[1].split(delimiter2)[0];
}
function shuffle([...arr]) {
    let m = arr.length;
    while (m) {
        const i = Math.floor(Math.random() * m--);
        [arr[m], arr[i]] = [arr[i], arr[m]];
    }
    return arr;
};
function sample([...arr],n=1) {
    return shuffle(arr).slice(0,n);
}
function getKeyByValue(object, value) {
    return Object.keys(object).find(key => object[key] === value);
}
function reload() {
    /*Reloads the cards. The draw arr is equivalent to the deck's length */
    if (Object.keys(p1.relics).includes("lightningbean")) {
        for (let i = 0; i < grid("p1").length; i++) {
            let chosen = cardAt("p1",i);
            chosen.coolleft = 0;
        }
    }
    p1.drawarr = sample(drawableKeys(p1),drawableKeys(p1).length);
    // exhaust cards leave the pool at every reshuffle
    drawableKeys(p1).forEach((k) => {
        if (p1.battledeck[k].exhaust == true) {
            exhaustCard(p1,k);
        }
    });
    p1.queuearr = sample(drawableKeys(p1),drawableKeys(p1).length);
    // gets a shuffled version of player deck
    //let extraarr = sample(Object.keys(p1.deck),Math.min(Math.round(Object.keys(p1.deck).length/2),1));
    //p1.drawarr.concat(extraarr);
    p1.drawarrindex = 0;
    reloading = true;
    battletext.innerHTML = "Reloading...";
}
function playAudio(zesound) {
    let sound = new Audio(zesound);
    sound.volume = curvolume;
    sound.play();
}
function setDisplay(element,value) {
    element.style.display = value;
}
// ULTRAWRAPPER INTEGRATION
function fullSD(element,successor,t1,t2) {
    window.clearInterval(debounceInterval);
    debouncetimer = 0;
    debounceInterval = window.setInterval(countDebounce,10);
    let ultrawrapintegration = ["adventure"];
    console.log(successor.getAttribute('id'));
    if (ultrawrapintegration.includes(successor.getAttribute('id'))) {
        ultrawrap.display = "block";
        ultrawrapimg.style.opacity = 0.3;
        ultrawrapimg.src = "img/background/"+curlocation.locimg;
    } else {
        if (successor.getAttribute('id') != "game") {
            ultrawrap.display = "none";
            ultrawrapimg.style.opacity = 0;
        }
        
    }
    element.style.opacity = 0;
    successor.style.opacity = 1;
    setDisplay(successor,t2);
    window.setTimeout(setDisplay,200,element,t1);
};
/**
 * addEffect() -> adds effect to card
 * @param {*} card -> card to affect
 * @param {*} effectname -> effect's name
 * @param {{s:Number,t:Number}} attr -> Object with all the attributes
 * @param {*} u -> upgrade or not
 * @param {Object} uattr -> Object with all the attributes that you WANT to change
 * 
 * Adds given effect effectname{s,t} to card. If effect is already present, boolean u decides whether or not to scale onto the effect -> effectname{cs+1,ct+t}
 * @example addEffect(card,"Poison",{s:1,t:2},false)
 * // Adds Poison{1,2} to the opponent card. If card already has, then do nothing.
 * @example addEffect(card,"Burn",{s:1,t:2},true,{s:1})
 * // Adds Burn{1,2} to card. If card already has, increase the scale by 1.
 */
// G1: after stun/freeze/confuse ends, the card is immune to that effect for 1 turn (no permanent lockdown).
const LOCKDOWN_EFFECTS = ["stunned","frozen","confused"];
function addEffect(card,effectname,attr,u=false,uattr={s:1,t:1}) {
    if (!card || !card.effects) return card;
    if (LOCKDOWN_EFFECTS.includes(effectname) && card.immunity?.[effectname] > 0) {
        return card;
    }
    if (Object.hasOwn(card.effects,effectname) && u == true) {
        let effect = card.effects[effectname];
        for (let key in uattr) {
            let val = uattr[key];
            // stacking adds to effect.attr (it used to add to the effect object itself, so nothing ever stacked)
            if (typeof val == "number") {
                effect.attr[key] = (effect.attr[key] ?? 0) + val;
            } else {
                effect.attr[key] = val;
            }
        }
    }
    if (!tryAccess(card.effects,effectname)) {
        let effect = structuredClone(effects[effectname]);
        effect.attr = attr;
        card.effects[effectname] = effect;
        // by default, the attr goes like this: effect: {attr: {s: number, t: number}}
    }
    return card;
}
function addPlayerEffect(player,effectname,attr) {
    let name = distinctName(Object.keys(Game[player].effects),effectname);
    Game[player].effects[name] = structuredClone(player_effects[effectname]);
    Game[player].effects[name].attr = attr; 
}
// -- HP --
/** A grid card's max hp. Cards placed before max hp existed fall back to their current hp. */
function maxHp(card) {
    return card.maxhp ?? card.hp;
}
/**
 * Heals a card up to its max hp. Whatever doesn't fit becomes block for the card's owner.
 * @param {String} owner "p1"/"p2", whose block the overflow goes to (null = overflow is lost)
 * @returns {Number} hp actually restored
 */
function heal(card,amount,owner = null) {
    amount = Math.round(amount);
    if (!card || amount <= 0) return 0;
    let healed = Math.min(amount, Math.max(0, maxHp(card) - card.hp));
    card.hp += healed;
    let overflow = amount - healed;
    if (overflow > 0 && owner) {
        addBlock(owner,overflow);
    }
    return healed;
}
/** Permanent hp growth (e.g. Soul Keeper kills): raises max hp along with hp. */
function growHp(card,amount) {
    card.hp += amount;
    card.maxhp = maxHp(card) + amount;
}
/** Adds to the player's overheal block, or starts one that lasts until their next turn ends. */
function addBlock(player,amount) {
    let key = Object.keys(Game[player].effects).find((k) => Game[player].effects[k].name == "block" && Game[player].effects[k].attr.overheal);
    if (key) {
        Game[player].effects[key].attr.block += amount;
    } else {
        addPlayerEffect(player,"block",{block: amount, decay: 0, time: 2, overheal: true});
    }
    showEventText(`+${amount} block (overheal)`,"block");
}
// -- STAT MODIFIERS --
// A grid card's atk/heal = (base + all adds) x all mults, recomputed whenever a modifier changes.
// base is captured when the card is placed (after difficulty and mod scaling), so the deck card is never touched.
// Code may READ card.atk / card.heal freely, but must change them only through addStatMod during a battle.
// until: "battle" (default) | "turn" (cleared at the owner's next turnover) | "effect:<name>" (removed when that status effect wears off)
const MODDED_STATS = ["atk","heal"];
function ensureBase(card) {
    if (!card.base) {
        card.base = {};
        MODDED_STATS.forEach((st) => { if (Object.hasOwn(card,st)) card.base[st] = card[st]; });
    }
    if (!card.statMods) card.statMods = [];
}
/** Sets card.atk / card.heal from base + statMods. Never drops a stat below 5 (or its base, if lower). */
function recalcStats(card) {
    ensureBase(card);
    MODDED_STATS.forEach((st) => {
        if (card.base[st] == undefined) return;
        let v = card.base[st];
        card.statMods.forEach((m) => { if (m.stat == st && m.add) v += m.add; });
        card.statMods.forEach((m) => { if (m.stat == st && m.mult != undefined) v *= m.mult; });
        card[st] = Math.max(Math.min(5, card.base[st]), Math.round(v));
    });
}
/**
 * Change a grid card's atk or heal for a while.
 * @example addStatMod(card,"atk",{add:10,until:"turn",source:"turret"})
 * @example addStatMod(card,"atk",{mult:1.2,until:"effect:shock"})
 * @example addStatMod(card,"atk",{add:22,source:"charger",cap:110}) // total adds from "charger" never pass +110
 */
function addStatMod(card,stat,{add = 0, mult, until = "battle", source = null, cap = null} = {}) {
    if (!card || !Object.hasOwn(card,stat)) return;
    ensureBase(card);
    if (cap != null && source != null && add > 0) {
        let soFar = card.statMods.filter((m) => m.stat == stat && m.source == source).reduce((sum,m) => sum + (m.add || 0), 0);
        add = Math.min(add, cap - soFar);
        if (add <= 0 && mult == undefined) return;
    }
    // G6: a second multiplier from the same source adds to the first (×1.5 twice = ×2, not ×2.25)
    if (mult != undefined && source != null) {
        let same = card.statMods.find((m) => m.stat == stat && m.source == source && m.until == until && m.mult != undefined);
        if (same) {
            same.mult += mult - 1;
            if (add) same.add = (same.add || 0) + add;
            recalcStats(card);
            return;
        }
    }
    let mod = {stat, add, until, source};
    if (mult != undefined) mod.mult = mult;
    card.statMods.push(mod);
    recalcStats(card);
}
/** Removes the modifiers that match, e.g. clearStatMods(card, m => m.source == "charger"). */
function clearStatMods(card,match) {
    if (!card || !card.statMods) return;
    let before = card.statMods.length;
    card.statMods = card.statMods.filter((m) => !match(m));
    if (card.statMods.length != before) recalcStats(card);
}
/** Number stored in a player's mod like "Tank{20}", or null if they don't have it. */
function modValue(player,modName) {
    let found = Game[player].mods.filter(str => str.includes(modName))[0];
    if (found == undefined) return null;
    return Number(found.replace(modName+"{","").replace("}",""));
}
/** Percent stat bonus from a mod, e.g. Tank{20} gives +20% hp. Only touches stats the card has (hp always). */
function applyModBonus(player,key,modName,statField) {
    let pct = modValue(player,modName);
    if (pct == null) return;
    if (statField != "hp" && !Object.hasOwn(key,statField)) return;
    key[statField] += key[statField]*(pct/100);
    key[statField] = Math.round(key[statField]);
}
function addMod(player,mod,attr) {
    if (arrHas(Game[player].mods,mod)) {
        let oldMod = arrFirst(Game[player].mods,mod);
        Game[player].mods.splice(Game[player].mods.indexOf(oldMod),1);
        Game[player].mods.push(increaseModifier("Norm",oldMod,attr));
    } else {
        Game[player].mods.push(mod+"{"+attr.toString()+"}")
    }
}
for (let i = 0; i < Object.keys(cards).length;i++) {
    let para = document.createElement("p");
    para.innerHTML = "<h3>"+cards[Object.keys(cards)[i]].formal+":</h3><p>"+cards[Object.keys(cards)[i]].desc+"</p><h4>Attributes</h4>";
    Object.keys(cards[Object.keys(cards)[i]]).forEach(function (key) {
        let val = cards[Object.keys(cards)[i]][key];
        let keyindex = keynames.indexOf(key);
        let formalkeyname = keyformal[keyindex];
        if (key != "funnyname" && key != "desc" && key != "img") {
            para.innerHTML += formalkeyname+": "+val+"<br>";
        }
        // use val
    });
    
    byId("cardstab").appendChild(para);
    let img = document.createElement("img");
    img.src = "img/cards/"+cards[Object.keys(cards)[i]].name+".png";
    img.width = "140";
    img.height = "160";
    byId("cardstab").appendChild(img);
}
for (let i = 0; i < Object.keys(locations).length;i++) {
    let para = document.createElement("p");
    para.innerHTML = "<h3>"+locations[Object.keys(locations)[i]].formal+":</h3><p>"+locations[Object.keys(locations)[i]].desc+"</p><h4>Attributes</h4>";
    Object.keys(locations[Object.keys(locations)[i]]).forEach(function (key) {
        let val = locations[Object.keys(locations)[i]][key];
        para.innerHTML += key+": "+val+"<hr style='opacity:0.1;margin:4px;'>";
        // use val
    });
    
    byId("locationstab").appendChild(para);
    /*let img = document.createElement("img");
    img.src = "img/cards/"+cards[Object.keys(cards)[i]].name+".png";
    img.width = "140";
    img.height = "160";
    byId("cardstab").appendChild(img);*/
}
for (let i = 0; i < Object.keys(relics).length;i++) {
    let para = document.createElement("p");
    para.innerHTML = "<h3>"+relics[Object.keys(relics)[i]].formal+":</h3><p>"+relics[Object.keys(relics)[i]].desc+"</p><h4>Attributes</h4>";
    Object.keys(relics[Object.keys(relics)[i]]).forEach(function (key) {
        let val = relics[Object.keys(relics)[i]][key];
        para.innerHTML += key+": "+val+"<hr style='opacity:0.1;margin:4px;'>";
        // use val
    });
    
    byId("relicstab").appendChild(para);
    /*let img = document.createElement("img");
    img.src = "img/cards/"+cards[Object.keys(cards)[i]].name+".png";
    img.width = "140";
    img.height = "160";
    byId("cardstab").appendChild(img);*/
}
for (let i = 0; i < Object.keys(enemies).length;i++) {
    let para = document.createElement("p");
    para.innerHTML = "<h3>"+enemies[Object.keys(enemies)[i]].formal+":</h3><h4>Attributes</h4>";
    Object.keys(enemies[Object.keys(enemies)[i]]).forEach(function (key) {
        let val = enemies[Object.keys(enemies)[i]][key];
        if (Object.prototype.toString.call(val) == '[object Array]') {
            val = val.toString();
        }
        if (Object.prototype.toString.call(val) == '[object Object]') {
            val = "{object}";
        }
        para.innerHTML += key+": "+val+"<hr style='opacity:0.1;margin:4px;'>";
        // use val
    });
    
    byId("enemiestab").appendChild(para);
    /*let img = document.createElement("img");
    img.src = "img/cards/"+cards[Object.keys(cards)[i]].name+".png";
    img.width = "140";
    img.height = "160";
    byId("cardstab").appendChild(img);*/
}
function showStats(player) {
    let healthBar = byId("health-bar-"+player);
    healthBar.style.width = Game[player].health/Game[player].maxhealth*100 +"px";
    byId("health-text-"+player).innerHTML = Game[player].health + " / " + Game[player].maxhealth;
    let manaText = byId("mana-text-"+player);
    manaText.innerHTML = Game[player].mana;
    let modDisplay = byId("mod-display-"+player);
    modDisplay.innerHTML = "";
    if (Game[player].mods.length > 0) {
        for (let i =0; i < Game[player].mods.length; i++) {
            let mod = Game[player].mods[i];
            let flat = formateffect("FlatEffect",mod);
            let attr = cleanseModifier("Norm",mod);
            if (arrHas(Object.keys(modifiers),flat.toLowerCase())) {
                let zemod = modifiers[arrFirst(Object.keys(modifiers),flat.toLowerCase())];
                modDisplay.innerHTML += ` <span class='tooltipholder'><img class='ico' src='img/modifiers/${zemod.img}'/><span class='tooltip'>${zemod.formal}&emsp;<img class='ico' src='img/modifiers/${zemod.img}'/><br><span class='text-mini'>${zemod.desc}<br>Mod Stats:${attr}</span></span></span>`;
            }
        }
        
    }
    Object.keys(Game[player].effects).forEach((key) => {
        let effect = Game[player].effects[key];
        let attr = effect.attr;
        let attr_str = "";
        Object.keys(attr).forEach((key) => {
            attr_str += key+": "+attr[key]+"; ";
        });
        modDisplay.innerHTML += ` <span class='tooltipholder'><img class='ico' src='img/player_effects/${effect.img}'/><span class='tooltip'>${effect.formal}&emsp;<img class='ico' src='img/player_effects/${effect.img}'/><br><span class='text-mini'>${effect.desc}<br>EFfect Stats:${attr_str}</span></span></span>`;
    });
}
function getPosition(elem) {
    if (elem == null || elem == undefined) {
        return false;
    }
    let rect = elem.getBoundingClientRect();
    return [rect.left,rect.top];
}
/**
 * Displays a small text indicator at given pos. Can be found by using elem.x and elem.y
 * @param {[x,y]} pos The position as an array [x,y]
 * @param {String} text The text displayed
 * @param {String} type The type of design
 */
function indicators(pos,text,type="default") {
    if (!pos) {
        return false;
    }
    pos = [pos[0]+70,pos[1]];
    let elem = document.createElement("div");
    elem.className = "indicator";
    elem.style.fontWeight = "bold";
    if (type == "damage") {
        elem.style.color = "red";
        elem.style.webkitTextStroke = "0.3px maroon";
    }
    if (type == "heal") {
        elem.style.color = "limegreen";
        elem.style.webkitTextStroke = "0.3px green";
    }
    if (type == "mana") {
        elem.style.color = "cyan";
        elem.style.webkitTextStroke = "0.3px blue";
    }
    elem.innerHTML = text;
    elem.style.setProperty("--x",`${pos[0]}px`);
    elem.style.setProperty("--y",`${pos[1]}px`);
    document.body.appendChild(elem);
    elem.addEventListener("animationend", () => elem.remove(), { once: true });
}
function displayCard(elem,card) {
    // ! deprecated - elem.classList.add("tooltipholder");
    elem.style.width = "140px";
    elem.style.height = "160px";
    if (window.matchMedia("(max-width:950px)").matches) {
        elem.style.width = "126px";
        elem.style.height = "144px";
    }
    if (elem.classList.contains("card")) {
        elem.style.width = "126px";
        elem.style.height = "144px";
        if (window.matchMedia("(max-with:950px)").matches) {
            elem.style.width = "119px";
            elem.style.height = "136px";
        }
    }
    let id = elem.getAttribute("id");
    if (card != null && card != undefined) {
        //elem.innerHTML = "<span class='title'>"+card.formal+":</span><br>"+card.hp+" HP | ";
        /*
        if (Object.hasOwn(card,"timer")) {
            elem.innerHTML += card.timer+" TIME LEFT | ";
        }
        // MOVE ALL CARD TEXT TO TOOLTIPS
        if (Object.hasOwn(card,"atk")) {
            elem.innerHTML += card.atk+" ATK | ";
        }
        if (Object.hasOwn(card,"heal")) {
            elem.innerHTML += card.heal+" HEAL | ";
        }
        if (Object.hasOwn(card,"coolleft")) {
            if ((Object.hasOwn(card,"uses") && card.uses != -1) || Object.hasOwn(card,"timer")) {
            } else {
                if (tryAccess(card,"activated") || tryAccess(card,"activating")) {
                    if (tryAccess(card,"activated")) {
                        elem.innerHTML += "ACTIVATED! | ";
                    }
                    if (tryAccess(card,"activating")) {
                        elem.innerHTML += "ACTIVATING.. | ";
                    }
                } else {
                    elem.innerHTML += card.coolleft+" CD | ";
                }
                
            }
            
        }
        if (Object.hasOwn(card,"ammo")) {
            elem.innerHTML += card.ammo+" AMMO | ";
        }
        if (Object.hasOwn(card,"scraps")) {
            elem.innerHTML += card.scraps+" SCR | ";
        }
        if (Object.hasOwn(card,"uses") && Object.hasOwn(card,"ammo") == false) {
            elem.innerHTML += card.uses+" USES | ";
        }
        if (Object.hasOwn(card,"storedmana")) {
            elem.innerHTML += card.storedmana+" STORED MANA | ";
        }
        if (Object.hasOwn(card,"charge")) {
            elem.innerHTML += card.charge+" CHARGE | ";
        }
        if (Object.hasOwn(card,"ability") && Object.hasOwn(card.ability,"chargeuse")) {
            elem.innerHTML += card.ability.chargeuse+" CU | ";
        }
        if (Object.hasOwn(card,"manause")) {
            elem.innerHTML += card.manause+" MU";
        }*/
        if (Object.keys(card.effects).length > 0) {
            elem.innerHTML += "<br>";
            for (let effect in card.effects) {
                elem.innerHTML += card.effects[effect].formal+" "+card.effects[effect].attr.s;
                if (Object.keys(card.effects).length > 1) {
                    elem.innerHTML += " | ";
                }
            }
        }
        //elem.innerHTML += "<br><hr><span class='desc'>"+card.desc+"</span>";
        // -- CARD IMAGES //
        /*#c1 {
            background-image:url("img/cards/solarprism.png");
            background-size: 140px 160px;
        }*/
        elem.style.position = "relative";
        byId(elem.id+"-imgwrapper")?.remove(); // delete if image existed before
        byId(elem.id+"-timer")?.remove();
        let imgwrapper = document.createElement("img");
        imgwrapper.id = elem.id+"-imgwrapper"; // IMPORTANT FOR IMG REMOVAL
        elem.appendChild(imgwrapper);
        imgwrapper.addEventListener("error",() => {
            imgwrapper.style.display = 'none';
        });
        imgwrapper.style.position = "absolute";
        imgwrapper.style.top = "0";
        imgwrapper.style.left = "0";
        imgwrapper.style.width = elem.style.width;
        imgwrapper.style.height = elem.style.height;
        imgwrapper.style.zIndex = "-100";
        imgwrapper.style.opacity = "1";
        imgwrapper.alt = "";
        imgwrapper.src = `img/cards/${tryAccess(card,"img",card.name+".png")}`;
        let tempimg = "url()";
        if (card.img != "") {
            //tempimg = "url(img/cards/"+card.name+".png)";  
            
            elem.style.backgroundSize = "140px 160px";
            if (window.matchMedia("(max-width:950px)").matches) {
                elem.style.backgroundSize = "126px 144px";
            }
            if (card.name == "oblivion" && card.manause == 1 && card.cool == 2) {
                imgwrapper.src="img/cards/enragedoblivion.png";
            }
            
        }
        for (let effect in card.effects) {
            let data = card.effects[effect];
            if (Object.hasOwn(data,"img")) {
                tempimg += `, url(img/foils/${data.img})`;
            }
        }
        if (tempimg.length >= 5) {
            let extraimg = document.createElement("div");
            extraimg.style.position = "absolute";
            extraimg.style.top = "0";
            extraimg.style.left = "0";
            extraimg.style.width = elem.style.width;
            extraimg.style.height = elem.style.height;
            extraimg.style.zIndex = "-30";
            extraimg.style.opacity = "0.6";
            extraimg.style.backgroundImage = tempimg;
            extraimg.style.backgroundSize = "126px 140px";
            elem.appendChild(extraimg);
        }
        /*if (Object.hasOwn(card.effects,"Camouflaged")) {
            tempimg += ", url(img/foils/camofoil.png)";
        }
        if (Object.hasOwn(card.effects,"Frozen")) {
            tempimg += ", url(img/foils/frostfoil.png)";
        }
        if (Object.hasOwn(card.effects,"Confused")) {
            tempimg += ", url(img/foils/confusedfoil.png)";
        }
        if (Object.hasOwn(card.effects,"Burning")) {
            tempimg += ", url(img/foils/burningfoil.png)";
        }
        if (Object.hasOwn(card.effects,"Stunned")) {
            tempimg += ", url(img/foils/stunnedfoil.png)";
        }
        if (Object.hasOwn(card.effects,"Guarded")) {
            tempimg += ", url(img/foils/guardedfoil.png)";
        }
        if (Object.hasOwn(card.effects,"Shock")) {
            tempimg += ", url(img/foils/shockfoil.png)";
        }
        if (Object.hasOwn(card.effects,"Fear")) {
            tempimg += ", url(img/foils/fearfoil.png)";
        }
        if (Object.hasOwn(card.effects,"Death")) {
            tempimg += ", url(img/foils/deathfoil.png)";
        }*/
        elem.style.backgroundSize = "140px 160px";
        if (Object.hasOwn(card,"maskeffect")) {
            elem.style.mask = "url(#"+card.maskeffect+")";
        }
        
        
        /*
        if (curcard.type == "Attack") {
            card.innerHTML = "<span class='title'>"+curcard.formal+":</span><br>"+curcard.hp+" HP | "+curcard.atk+" ATK | "+curcard.coolleft+" CD<br>"+curcard.ammo+" AMMO | "+curcard.manause+" MU<br><hr><span class='desc'>"+curcard.desc+"</span>";
        }
        if (curcard.type == "Healing") {
            if (curcard.uses == -1) {
                card.innerHTML = "<span class='title'>"+curcard.formal+":</span><br>"+curcard.hp+" HP | "+curcard.heal+" HEAL | "+curcard.coolleft+" CD<br>"+curcard.tempuses+" AMMO | "+curcard.manause+" MU<br><hr><span class='desc'>"+curcard.desc+"</span>";
            } else {
                card.innerHTML = "<span class='title'>"+curcard.formal+":</span><br>"+curcard.hp+" HP | "+curcard.heal+" HEAL | "+curcard.uses+" USES | "+curcard.manause+" MU<br><hr><span class='desc'>"+curcard.desc+"</span>";
            }
        }
        if (curcard.type == "Support") {
            card.innerHTML = "<span class='title'>"+curcard.formal+":</span><br>"+curcard.hp+" HP | "+curcard.manause+" MU<br><hr><span class='desc'>"+curcard.desc+"</span>";
        }*/
        
        // -- CARD WRAPPER -- 
        byId(elem.id+"-cardwrapper")?.remove();
        let cardWrapper = document.createElement("div");
        cardWrapper.id = elem.id+"-cardwrapper"; // identify for removal later
        cardWrapper.className = "card-wrap";
        elem.appendChild(cardWrapper);
        cardWrapper.style.position = "absolute";
        cardWrapper.style.top = "-5px";
        cardWrapper.style.left = "-5px";
        cardWrapper.style.width = Number(elem.style.width.replace("px",""))+10+"px"; // (126 -> 136)
        cardWrapper.style.height = Number(elem.style.height.replace("px",""))+20+"px"; // (144 -> 164, 3 top 17 bottom)
        let cardText = document.createElement("span");
        cardText.className = "card-wrap-text";
        cardWrapper.appendChild(cardText);
        cardText.style.position = "absolute";
        cardText.style.bottom = "0";
        cardText.style.left = "6px";
        if (Object.hasOwn(card,"manause")) {
            cardText.innerHTML += `<span class='mana-display' style='display:inline-block;width:10px;height:10px;transform:translateY(4px);'></span> ${card.manause} &ensp;`;
        }
        if (Object.hasOwn(card,"hp")) {
            cardText.innerHTML += `<img src='https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Heart_coraz%C3%B3n.svg/250px-Heart_coraz%C3%B3n.svg.png' style='display:inline-block;width:10px;height:10px;transform:translateY(1px);'> ${card.hp} &ensp;`;
        }
        if (Object.hasOwn(card,"atk")) {
            cardText.innerHTML += `<img src='https://cdn-icons-png.flaticon.com/512/9774/9774388.png' style='display:inline-block;width:10px;height:10px;transform:translateY(1px)'> ${card.atk ?? 0} &ensp;`;
        }
        if (card.advance && card.advanceStacks) {
            cardText.innerHTML += `<span class="card-advance">▲+${card.advance*card.advanceStacks}</span> `;
        }
        if (card.ability?.chargeuse) {
            let ready = (card.charge ?? 0) >= card.ability.chargeuse;
            cardText.innerHTML += `<span class="card-charge${ready ? " ready" : ""}">⚡${card.charge ?? 0}/${card.ability.chargeuse}</span>`;
        }
        if (tryAccess(card,"coolleft") > 0) {
            let cooldownText = document.createElement("span");
            elem.append(cooldownText);
            cooldownText.style.position = "absolute";
            cooldownText.style.top = "-20px";
            cooldownText.style.right = "0";
            cooldownText.style.fontSize = "24px";
            cooldownText.style.fontWeight = "900";
            cooldownText.innerHTML += `<img src='img/other/cooldown.png' style='display:inline-block;width:20px;height:30px;transform:translateY(6px);'> ${card.coolleft}`;
            imgwrapper.style.opacity = "0.5"; // make less visible if card is on cooldown
            imgwrapper.style.filter = "blur(1px)";
        } else {
            if (tryAccess(card,"timer") > 0) {
                let timerText = document.createElement("span");
                timerText.id = elem.id+"-timer";
                elem.append(timerText);
                timerText.style.position = "absolute";
                timerText.style.top = "-20px";
                timerText.style.right = "0";
                timerText.style.fontSize = "24px";
                timerText.style.fontWeight = "900";
                timerText.innerHTML += `<img src='img/other/timer.png' style='display:inline-block;width:25px;height:25px;transform:translateY(8px);'> ${card.timer}`;
            }
        }
        

        // TODO: change heart & sword icon in the bottom text to own art + fix hourglass design
        // -- TOOLTIP HANDLER --
       // ! deprecated to make change data, not replace byId(elem.id+"-tooltip")?.remove();
        let tooltip;
        let existed = false; // track if making new tooltip
        if (byId(elem.id+"-tooltip")) {
            
            existed = true;
            tooltip = byId(elem.id+"-tooltip")
        } else {
            tooltip = document.createElement("span");
        }
        console.log(existed);
        // TODO: remove the two lines below as they are not necessary.
        tooltip.className = "card-tooltip";
        tooltip.id = elem.id+"-tooltip";
        let zehtml = `<h3 style="font-size:22px;margin:0;">${card.formal} [${card.level}]</h3>`;
        // stats handler
        if (card.exposed) {
            zehtml += `<p class="tip-tag tip-exposed"><b>EXPOSED</b>: targeted first until its side's next turn</p>`;
        }
        if (card.armor) {
            zehtml += `<p class="tip-tag tip-armor"><b>ARMOR ${card.armor}</b>: each hit deals ${card.armor} less</p>`;
        }
        if (card.shield) {
            zehtml += `<p class="tip-tag tip-shield"><b>SHIELD ${shieldLeft(card)}/${card.shield}</b>: blocks the first ${card.shield} hit${card.shield > 1 ? "s" : ""} each round</p>`;
        }
        if (card.thorns) {
            zehtml += `<p class="tip-tag tip-thorns"><b>THORNS ${card.thorns}</b>: attackers take ${card.thorns} damage</p>`;
        }
        if (card.unique) {
            zehtml += `<p class="tip-tag tip-unique"><b>UNIQUE</b>: only one copy in your deck</p>`;
        }
        if (card.grow) {
            zehtml += `<p class="tip-tag tip-grow"><b>GROWS</b>: +${card.grow.atk} atk, +${card.grow.hp} max hp at the start of each of its turns (${card.growth ?? 0}/${card.grow.max})</p>`;
        }
        if (card.taunt) {
            zehtml += `<p class="tip-tag tip-taunt"><b>TAUNT</b>: enemy default attacks hit it first</p>`;
        }
        if (card.reach) {
            zehtml += `<p class="tip-tag tip-reach"><b>REACH</b>: ${card.reach == "pierce" ? "pierces its target and the card behind it; can't target the last card" : "only the back half of the enemy line (default: the last card)"}</p>`;
        }
        if (card.centersplash) {
            zehtml += `<p class="tip-tag tip-reach"><b>SPLASH</b>: both neighbours take 25%–60% atk, more the closer the target is to the middle</p>`;
        }
        if (card.advance) {
            zehtml += `<p class="tip-tag tip-advance"><b>ADVANCE ${card.advance}</b>: +${card.advance} atk per slot pushed forward (not swaps), max ${ADVANCE_MAX_STACKS}${card.advanceStacks ? ` — stored +${card.advance*card.advanceStacks} (${card.advanceStacks}/${ADVANCE_MAX_STACKS})` : ""}</p>`;
        }
        if (card.rearguard) {
            let side = grid("p1").includes(card) ? "p1" : "p2";
            let slots = slotsBehindFront(card,side);
            zehtml += `<p class="tip-tag tip-rearguard"><b>REARGUARD ${card.rearguard}</b>: +${card.rearguard}% atk per card in front (max ${REARGUARD_MAX_SLOTS})${grid(side).includes(card) ? ` — now +${card.rearguard*slots}%` : ""}</p>`;
        }
        if (card.overflow) {
            zehtml += `<p class="tip-tag tip-overflow"><b>OVERFLOW</b>: a kill carries extra damage to the next card</p>`;
        }
        if (card.moved) {
            zehtml += `<p class="tip-tag tip-moved"><b>MOVED</b>: can't act until your next turn</p>`;
        }
        zehtml += `<p style="font-size:14px;">HP: ${card.hp}${card.maxhp != undefined ? "/"+card.maxhp : ""}`;
        if (Object.hasOwn(card,"atk")) {
            zehtml += `&ensp; ATK: ${card.atk}`;
        }
        if (Object.hasOwn(card,"heal")) {
            zehtml += `&ensp; HEAL: ${card.heal}`;
        }
        if (Object.hasOwn(card,"ammo")) {
            zehtml += `<br> AMMO: ${card.ammo}`;
            if (Object.hasOwn(card,"maxammo")) {
                zehtml += `/${card.maxammo}`;
            }
        }
        if (Object.hasOwn(card,"uses")) {
            zehtml += `<br> USES LEFT: ${card.uses}`;
        }
        if (Object.hasOwn(card,"timer")) {
            zehtml += `<br> TIMER LEFT: ${card.timer}`;
        }
        if (card.ability?.chargeuse) {
            // the charge lives on the card itself (it used to read card.ability.charge, which never exists, so it never showed)
            let ready = (card.charge ?? 0) >= card.ability.chargeuse;
            zehtml += `<br> CHARGE: ${card.charge ?? 0}/${card.ability.chargeuse}${ready ? " — READY" : ""}`;
            if (card.name == DINO) zehtml += `<br><span class="tip-tag">+1 per Cheese Dino card you use (Cleaver, Deadstep, himself)</span>`;
        }
        if (Object.hasOwn(card,"storedmana")) {
            zehtml += `<br> STORED MANA: ${card.storedmana}`;
        }
        if (Object.hasOwn(card,"scraps")) {
            zehtml += `<br> SCRAPS: ${card.scraps}`;
        }
        // info handler
        zehtml += `<p style="font-size:14px;">${card.desc}<br>`;
        if (Object.hasOwn(card,"advdesc")) {
            zehtml += `${card.advdesc}<br>`;
        }
        zehtml += '</p>';
        let tries = 0;
        do {
            console.log("YE");
            if (zehtml.includes("${")) {
                let zefunc = zehtml.splitTwo("${","}");
                let result = card[zefunc];
                if (result != null && result != undefined) {
                    zehtml = zehtml.replace("${"+zehtml.splitTwo("${","}")+"}",result);
                }
            }
            tries++;
        } while (tries < 50 && zehtml.includes("${"));
        tooltip.innerHTML = zehtml;
        annotateText(tooltip);
        elem.addEventListener("mouseenter", (e) => {
            tooltip.style.visibility = "visible";
            const offset = 14;
            let left = e.clientX + offset;
            let top = e.clientY + offset;

            const rect = tooltip.getBoundingClientRect();

            if (left + rect.width > window.innerWidth) {
                left = e.clientX - rect.width - offset;
            }

            if (top + rect.height > window.innerHeight) {
                top = e.clientY - rect.height - offset;
            }

            tooltip.style.left = left + "px";
            tooltip.style.top = top + "px";
        });
        elem.addEventListener("mousemove", (e) => {
            const offset = 14;
            let left = e.clientX + offset;
            let top = e.clientY + offset;

            const rect = tooltip.getBoundingClientRect();

            if (left + rect.width > window.innerWidth) {
                left = e.clientX - rect.width - offset;
            }

            if (top + rect.height > window.innerHeight) {
                top = e.clientY - rect.height - offset;
            }

            tooltip.style.left = left + "px";
            tooltip.style.top = top + "px";
        });

        elem.addEventListener("mouseleave", () => {
            tooltip.style.visibility = "hidden";
        });
        if (!existed) {
            
            byId("global-tooltips").appendChild(tooltip);
        }
        
        elem.style.border = "none";
    } else {
        elem.innerHTML = "NO CARD";
        elem.style.backgroundImage = null;  
    }
    if (selectedCards.includes(elem.id)) {
        byId(elem.id+"-cardwrapper").style.border = "3px solid blue";
    } else {
        unborder(elem.id);
    }
}
function displayRelic(elem,relic) {
    elem.style.width = "120px";
    elem.style.height = "120px";
    
    elem.innerHTML = "<span class='title'>"+relic.formal+":</span><br>"+relic.rarity+" RARITY | ";
    elem.innerHTML += "<br><hr><span class='desc'>"+relic.desc+"</span>";
    let tempimg;
    if (relic.img != "") {
        tempimg = "url(img/relics/"+relic.name+".png)";  
        elem.style.backgroundSize = "120px 120px";
    } else {
        tempimg = "url()";
        elem.style.backgroundSize = "120px 120px";
    }
    elem.style.backgroundSize = "120px 120px";
    elem.style.backgroundImage = tempimg;
    elem.classList.add("tooltipholder");
    let relictooltip = document.createElement("span");
    relictooltip.className = "tooltip";
    let secretdesc ="";
    if (tryAccess(p1.relics,"knowledgejar",false) != false) {
        secretdesc = `<br><i>${tryAccess(relic,"secretdesc",'')}</i>`;
    }
    let zehtml = `<h3 style="font-size:22px;margin:0;">${relic.formal}</h3><p style="font-size:14px;">${relic.desc}<br><br>${relic.advdesc}<br><br>Current relic stats: ${relic.attr.toString()}${secretdesc}</p>`;
    let tries = 0;
    do {
        console.log("YE");
        if (zehtml.includes(".EXEC")) {
            let zefunc = zehtml.splitTwo(".EXEC{","}");
            let result = eval(zefunc);
            if (result == "undefined" || result == undefined) {
                result = "";
            }
            zehtml = zehtml.replace(".EXEC{"+zehtml.splitTwo(".EXEC{","}")+"}",result);
        }
        tries++;
    } while (tries < 50 && zehtml.includes(".EXEC"));
    relictooltip.innerHTML = zehtml;
    elem.appendChild(relictooltip);
}
function displayItem(elem,item) {
    elem.style.width = "120px";
    elem.style.height = "120px";
    elem.innerHTML = "<span class='title'>"+item.formal+":</span>";
    elem.innerHTML += "<br><hr><span class='desc'>"+item.desc+"</span>";
    let tempimg;
    if (item.img != "") {
        tempimg = "url(img/items/"+item.name+".png)";
        elem.style.backgroundSize = "120px 120px";
    } else {
        tempimg = "url()";
        elem.style.backgroundSize = "120px 120px";
    }
    elem.style.backgroundSize = "120px 120px";
    elem.style.backgroundImage = tempimg;
    elem.classList.add("tooltipholder");
    let itemtooltip = document.createElement("span");
    itemtooltip.className = "tooltip";
    let zehtml = `<h3 style="font-size:22px;margin:0;">${item.formal}</h3><p style="font-size:14px;">${item.desc}<br><br>${item.advdesc}<br><br>${item.attrname}: ${item.attr.toString()}</p>`;
    itemtooltip.innerHTML = zehtml;
    elem.appendChild(itemtooltip);
}
function displayConsumable(elem,item) {
    // ! Consumables are items that are able to be used in battle.
    elem.style.width = "50px";
    elem.style.height = "50px";
    // ! all consumables should have images
    //elem.innerHTML = "<span class='title'>"+item.formal+":</span>";
    //elem.innerHTML += "<br><hr><span class='desc'>"+item.desc+"</span>";
    let tempimg;
    if (item.img != "") {
        tempimg = "url(img/items/"+item.name+".png)";
        elem.style.backgroundSize = "50px 50px";
    } else {
        tempimg = "url()";
        elem.style.backgroundSize = "50px 50px";
    }
    elem.style.backgroundSize = "50px 50px";
    elem.style.backgroundImage = tempimg;
    elem.classList.add("tooltipholder");
    let itemtooltip = document.createElement("span");
    itemtooltip.className = "tooltip";
    let zehtml = `<h3 style="font-size:22px;margin:0;">${item.formal}</h3><p style="font-size:14px;">${item.desc}<br><br>${item.advdesc}<br><br>${item.attrname}: ${item.attr.toString()}</p>`;
    itemtooltip.innerHTML = zehtml;
    elem.appendChild(itemtooltip);
}
// BATTLE TEXT
/**
 * Phases text in/out, requiring text as it decreases/increases font size
 * @param {HTMLElement} elem Which element to fade
 * @param {Boolean} show Whether or not the text shows. True: fade the text in. False: fade out the text 
 */
function phaseText(elem,show) {
    let previousFontSize = elem.style.fontSize;
    let previousTransition = elem.style.transition;
    if (show) {
        
        elem.style.fontSize = 0; // display
        elem.style.opacity = 0;
        if (elem.style.display == "none") {
            elem.style.display = "block" // maybe allow an option to change this?
        }
        elem.style.transition = '0.5s ease-in-out';
        elem.style.opacity = 1;
        elem.style.fontSize = previousFontSize;
        window.setTimeout(function() {
            elem.style.transition = previousTransition;
        },800);
    } else {
        elem.style.opacity = 1;
        if (elem.style.display == "none") {
            elem.style.display = "block" // maybe allow an option to change this?
        }
        elem.style.transition = '0.5s ease-in-out';
        elem.style.opacity = 0;
        elem.style.fontSize = 0; // display
        
        window.setTimeout(function() {
            elem.style.display = "none";
            elem.style.transition = previousTransition;
            elem.style.fontSize = previousFontSize;
        },800);
    }
}
function showEventText(text,style) {
    let elem = document.createElement("p");
    elem.innerHTML = text;
    elem.style = eventTextStyles[style].style;
    byId("battle-events").appendChild(elem);
    phaseText(elem,true);
    window.setTimeout(phaseText,3000,elem,false);
    /*eventText.style = '';
    if (eventText.style.display == 'none') {
        eventText.innerHTML = text;
        eventText.style = eventTextStyles[style].style;
        phaseText(eventText,true);
        eventTextDisplayTimeout = window.setTimeout(phaseText,3000,eventText,false);
    } else {
        clearTimeout(eventTextDisplayTimeout);
        eventText.innerHTML = text;
        eventText.style = eventTextStyles[style].style;
        eventTextDisplayTimeout = window.setTimeout(phaseText,3000,eventText,false);
    }*/
}


// BATTLE FUNCTIONS


function checkDead() {
    if (p1.health < 1) {
        resetBattleUI();
        fullSD(gamescreen,menuscreen,"none","block");
        fullSD(adventurescreen,menuscreen,"none","block");
        fullSD(startmodsscreen,menuscreen,"none","block");
        sob = 2;
        //window.setTimeout(enterAdventureScreen,200);
        gametitle.innerHTML = "You Lose..";
        playbtn.innerHTML = "RESTART";
        openBtn.forEach((btn) => {
            btn.style.display = "none"; // for...in also hit NodeList props like "length" and threw
        });
        
    }
}
/**
 * 
 * @param {Object} player 
 * @param {String} relic 
 * @param {*} changes 
 */
function addRelic(player,relic,changes=null) {
    let plr = Game[player];
    if (!relics[relic]) return false;
    if (Object.hasOwn(plr.relics,relic)) {
        // Phase 5: relics are unique (no more attrincrease stacking). A fixed reward you already own pays half its price instead.
        if (player == "p1") {
            let refund = Math.round(relicPrice(relic,false)/2);
            plr.coins += refund;
            if (typeof invspecial != "undefined" && invspecial) invspecial.innerHTML = `You already have ${relics[relic].formal}: +${refund} Coda Coins instead.`;
        }
        return false;
    }else {
        Game[player].relics[relic] = structuredClone(relics[relic]);
        // Phase 5: Life Capsule / Trash Can / Soul Lantern no longer give flat stats (see their reworks)
    }
    if (relic == "watch" && plr.relics[relic].attr > 1) {
        addToDeck(player,"drawback");
        invspecial.innerHTML = "A strange new card has manifested..";
    }
    
    if (changes) {
        Game[player].relics[relic].attr = changes;
    }
}
/**
 * Adds item to player's inventory
 * @param {Object} player Player that gains item
 * @param {String} item Name of item
 * @param {*} attr Item attributes
 */
function addItem(player,item,attr) {
    if (tryAccess(Game[player].items,item) != false) {
        if (attr) {
            if (Array.isArray(attr) == false) {
                Game[player].items[item].attr += attr;
            } else {
                for (let i = 0; i < attr.length; i++) {
                    Game[player].items[item].attr[i] += attr[i];
                }
            }
            
        }
    } else {
        Game[player].items[item] = structuredClone(items[item]);
        if (attr) {
            if (Array.isArray(attr) == false) {
                Game[player].items[item].attr += attr;
            } else {
                for (let i = 0; i < attr.length; i++) {
                    Game[player].items[item].attr[i] += attr[i];
                }
            }
            
        }
    }
    
}
/**
 * Removes (attr of) item to player's inventory
 * @param {Object} player Player that gains item
 * @param {String} item Name of item
 * @param {*} attr Item attributes (to remove)
 */
function removeItem(player,item,attr) {
    if (tryAccess(Game[player].items,item) != false) {
        if (Array.isArray(attr) == false) {
            Game[player].items[item].attr -= attr;
            if (Game[player].items[item].attr <= 0) {
                delete Game[player].items[item];
            }
        } else {
            let all0 = true;
            for (let i = 0; i < attr.length; i++) {
                Game[player].items[item].attr[i] -= attr[i];
                if (Game[player].items[item].attr[i] > 0) {
                    all0 = false;
                }
            }
            if (all0 == true) {
                delete Game[player].items[item];
            }
        }
    }
}
function hasItem(player,item,attr) {
    if (tryAccess(Game[player].items,item) != false) {
        if (Array.isArray(attr) == false) {
            if (Game[player].items[item].attr >= attr) {
                return true;
            }
            return false;
        } else {
            for (let i = 0; i < attr.length; i++) {
                if (Game[player].items[item].attr[i] <= attr[i]) {return false;}
            }
            return true;
        }
    }
}
function useConsumable(player,consumable) {
    let user = Game[player];
    let inv = user.consumables;
    let data = inv[consumable];
    let defaultUsage = (!tryAccess(data,""))
    if (data.name == "crimsonwheatjuice") {
        for (let key in user.inventory) {
            let card = user.inventory[key];
            card.effects = {}; // remove all effects.
        }
    }
    if (defaultUsage) {data.attr -= 1;};
    // make sure to change this part in the future in case there are consumables with inf. uses
    if (data.attr <= 0) {
        removeConsumable(player,consumable);
    }
    update();
}
function removeConsumable(player,consumable) {
    delete Game[player].consumables[consumable];
    delete Game[player].items[consumable];
}
function distinctName(names,name) {
    if (names.includes(name)) {
        let i2 = 0;
        do {
            i2++;
        } while (i2 <1000 && names.includes(name));
        
        if (names.includes(name+i2) == false) {
            return name+i2;
        }
    } else {
        return name;
    }
}
/**
 * Draws a card for a specific player using a variety of arguments
 * @param {"p1"|"p2"} player Player that draws the card 
 * @param {Boolean} specific If the card is specific or not
 * @param {String|Card} choice The chosen card to draw, use Card only if otherargs has setcard
 * @param {Array|String} otherargs Extra options
 * @returns 
 * @example drawCard("p1",true,"flamethrower",["query?cool=0"]) // Draws a flamethrower to inventory with cooldown 0
 * @example drawCard("p2",true,cards.bubblemancer,["setcard","query?manause=2","addToDeck"]) // Adds a bubblemancer with manause 2 to p2's deck. 
 */
// -- DIFFICULTY --
// Every difficulty number lives here. A mode missing a key uses DIFFICULTY_DEFAULTS.
// card rules: hp always applies; atk only to Attack cards; heal only to Healing cards.
// Each rule is applied in order: set, add, mult, then min.
const DIFFICULTY_DEFAULTS = {
    card: {},
    playerHealth: 1,    // multiplier on starting health/maxhealth (setStartMod)
    playerManaGain: 1,  // multiplier on managain (setStartMod)
    enemyHealth: 1,     // multiplier on enemy health (startBattle)
    deathModeHeal: 0,   // health both sides regain on each DEATH MODE step (turnover)
    cardDecay: 0,       // hp your grid cards lose every turn (turnover)
};
const DIFFICULTY = {
    Easy: {
        card: { hp: {mult: 1.5}, atk: {mult: 1.5}, heal: {mult: 1.5} },
        playerHealth: 2,
        playerManaGain: 2,
        enemyHealth: 0.7,
    },
    Hard: {
        card: { hp: {mult: 0.8, min: 5}, atk: {mult: 0.8, min: 5}, heal: {mult: 0.8, min: 5} },
        playerHealth: 0.7,
        enemyHealth: 1.2,
        deathModeHeal: 20,
    },
    Insane: {
        card: { hp: {add: -35, min: 5}, atk: {mult: 0.6, min: 5}, heal: {add: -20, min: 5} },
        deathModeHeal: 50,
    },
    Cataclysm: {
        card: { hp: {mult: 0.5, min: 5}, atk: {mult: 0.5, min: 5}, heal: {set: 0} },
        playerHealth: 0.2,
        enemyHealth: 2,
        deathModeHeal: 70,
        cardDecay: 20,
    },
};
/** A difficulty value for the current mode, e.g. difficultyScale("enemyHealth"). */
function difficultyScale(kind) {
    let mode = DIFFICULTY[currentmode] ?? {};
    return mode[kind] ?? DIFFICULTY_DEFAULTS[kind];
}
/** Scales a freshly drawn player card's hp/atk/heal for the current mode. */
function applyCardDifficulty(key) {
    let rules = difficultyScale("card");
    let applies = { hp: true, atk: key.type == "Attack", heal: key.type == "Healing" };
    for (let stat in rules) {
        if (!applies[stat]) continue;
        let r = rules[stat];
        if (r.set != undefined) key[stat] = r.set;
        if (r.add != undefined) key[stat] += r.add;
        if (r.mult != undefined) key[stat] *= r.mult;
        if (r.min != undefined && key[stat] < r.min) key[stat] = r.min;
    }
}
/** Put a card on the grid for this battle. No card = normal draw from the draw order. */
function dealCard(player, card = null) {
    if (card == null) {
        drawCard(player);
    } else {
        drawCard(player,true,card);
    }
}
/** Permanently add a card to the player's deck. card is a name, a "name?query" string or a card object (pass "setcard" in extra for objects). */
function addToDeck(player, card, extra = []) {
    drawCard(player,true,card,["addToDeck",...extra]);
}
function drawCard(player,specific = false,choice = null,otherargs = ["None"]) {
    // SPECIAL HANDLING
    let chosenkey = cards[choice];
    let key = {};
    if (otherargs.includes("specialp")) {
        if (!otherargs.includes("setcard")) {
            Object.assign(key,chosenkey);
            key.effects = {};
            key["cardmods"] = [];
        }
    }
    if (otherargs.includes("setcard")) {// set card allows SPECIFIC card to be chosen, with custom attributes. below changes like reloading do not factor in
        key = structuredClone(choice); // copy, so cloning a card on the grid doesn't put the same object in two slots
    }
    
    if (otherargs.includes("oppAddToDeck")) {
        let table = "deck";
        if (!otherargs.includes("specialp")) {
            player = Game[player];
        }
        key.uid = newUid();
        if (Object.hasOwn(player[table],key.name)) {
            let i2 = 0;
            do {
                i2++;
            } while (i2 <1000 && Object.hasOwn(player[table],key.name+i2));
            
            if (Object.hasOwn(player[table],key.name+i2) == false) {
                player[table][key.name+i2] = key;
                player[table][key.name+i2].source = key.name+i2;
            }
        } else {
            player[table][key.name] = key;
            player[table][key.name].source = key.name;
        }
        return false;
    } else if (otherargs.includes("oppAddToDeck")) {
        let table = "inventory";
        if (!otherargs.includes("specialp")) {
            player = Game[player];
        }
        if (Object.hasOwn(player[table],key.name)) {
            let i2 = 0;
            do {
                i2++;
            } while (i2 <1000 && Object.hasOwn(player[table],key.name+i2));
            
            if (Object.hasOwn(player[table],key.name+i2) == false) {
                player[table][key.name+i2] = key;
            }
        } else {
            player[table][key.name] = key;
        }
    }
    // MAIN ARGUMENTS
    if (otherargs[0] == "None" && player == "p1" && reloading == true) {
        return false;
    }
    let table = "inventory"; // by default add to inventory, but add to deck if argument is given
    if (otherargs.includes("addToDeck")) {
        table = "deck";
        let uniqueName = otherargs.includes("setcard") ? choice?.name : (typeof choice == "string" ? choice.split("?")[0] : null);
        if (player == "p1" && uniqueName && ownsUnique(uniqueName)) return false; // Phase 4.14c: Unique = one copy per deck
        
        if (((otherargs.includes("setcard") && choice.type == "Sentinel") || (!otherargs.includes("setcard") && cards[choice].type == "Sentinel")) && getFirstWithValue(objectToArray(p1.deck),"type","Sentinel") != null) {
            return false;
        }
    } 
    if (otherargs.includes("addToBattleDeck")) {
        table = "battledeck";
    } 
    /*if (Object.keys(Game[player][table]).length >= 10) { // prevent overflow of cards (no more than 10)
        return "Too many cards!";
    }*/
    if (otherargs[0] == "None" && specific == false && drawableKeys(Game[player]).length < 1) {
        return;
    }
    chosenkey = randKey(drawableDeck(Game[player])); // gets random key from player's deck andadds it to the deck
    
    if (otherargs[0] == "None" && player == "p1") {
        chosenkey = p1.deck[p1.drawarr[p1.drawarrindex]];
        chosenkey.source = p1.drawarr[p1.drawarrindex]; // original card name
        p1.drawarrindex++;
        console.log(p1.drawarrindex);
        if (p1.drawarrindex == p1.drawarr.length) {
            reload();
        } else {
            reloading = false;
            battletext.innerHTML = "Next Card: "+p1.drawarr[p1.drawarrindex];
        }
    }
    if (otherargs.includes("addToDeck")) { // if addToDeck is true, chooses a random one from the shop
        chosenkey = randKey(Object.fromEntries(Object.entries(shopcards).filter(([k,c]) => c.obtainable != false))); // never unfinished/enemy-only cards
    }
    if (specific == true) { // if specific is true, adds the given card
        chosenkey = cards[choice];
        if (otherargs.includes("addToDeck")) {
            chosenkey = shopcards[choice];
        }
        if (Object.keys(Game[player].deck).includes(choice) && otherargs.includes("addToDeck") == false) {
            chosenkey = Game[player].deck[choice];
        }
    }
    Object.assign(key,chosenkey); // assign the values
    key.effects = {};
    // identity: a grid card remembers which deck card it came from; every new object gets its own uid
    if (table == "inventory") {
        key.deckUid = key.deckUid ?? key.uid ?? null; // a clone of a grid card keeps the original's deck link
    } else {
        // deck cards only hold permanent stats; battle-only fields stay on the grid copy
        delete key.deckUid;
        delete key.base;
        delete key.statMods;
        delete key.maxhp;
    }
    key.uid = newUid();
    if (otherargs.includes("addToDeck")) { 
        // add special masks with 1/100 chance
        let masks = ["mask-1","mask-2"];
        if (randNum(1,100) == 100) {
            key.maskeffect = randItem(masks);
        }
    }

    if (key.obtainable == false && specific == false && otherargs == null) {
        drawCard(player);
        return false;
    }
    
    if (Object.hasOwn(Game[player][table],key.name)) {
        let i2 = 0;
        do {
            i2++;
        } while (i2 <1000 && Object.hasOwn(Game[player][table],key.name+i2));
        
        if (Object.hasOwn(Game[player][table],key.name+i2) == false) {
            if (table == "inventory") {
                insertIntoGrid(player,key);
            } else {
                Game[player][table][key.name+i2] = key;
                Game[player][table][key.name+i2].source = key.name+i2;
            }
        }
    } else {
        if (table == "inventory") {
            insertIntoGrid(player,key);
        } else {
            Game[player][table][key.name] = key;
            Game[player][table][key.name].source = key.name;
        }
    }
    if (otherargs.includes("addToDeck") || otherargs.includes("ignoreReload")) {
        key["cardmods"] = [];
    }
    if (Array.isArray(otherargs) && otherargs.length > 0) {
        if (arrHas(otherargs,"query")) {
            key = changePropertiesByQuery(key,arrFirst(otherargs,"query"));
        }   
    }
    
    playAudio("sounds/draw-card.mp3");
    if (otherargs[0] == "None") {
        if (player == "p1") {
            
            applyCardDifficulty(key);
            key.hp = Math.round(key.hp);
            if (tryAccess(key,"atk")) { key.atk = Math.round(key.atk);}
            if (tryAccess(key,"heal")) {key.heal = Math.round(key.heal);}
            
        }
    }
    if (otherargs.includes("addToDeck") == false) {
        if (player == "p1" && Object.hasOwn(p1.relics,"hammerhammer") && ["factory","dysonsphere"].includes(key.name)) {
            key.manause += 1;
        }
        if (key.name == "etherealguardian") {
            // guards the first unguarded card on the grid; L1 Twin Ward guards the first two
            let guards = key.level >= 1 ? 2 : 1;
            grid(player).filter((c) => c != key && tryAccess(c.effects,"guarded") == false).slice(0,guards).forEach((c) => {
                addEffect(c,"guarded",{s:1,t:5});
            });
        }
        if (grid(player).some((c) => c.name == "memory") && key.name != "memory") { // sets memory storage on all cards but memory
            grid(player).forEach((chosen) => {
                if (chosen.name == "memory") {
                    chosen.storage = structuredClone(key);
                }
            });
        }
        // sandstorms gain stat health
        for (let i = 0; i < Object.keys(Game[player].inventory).length; i++) {
            let chosen = cardAt(player,i); // chosen card 
            if (chosen.name == "sandstorm") {
                heal(chosen,chosen.stat,player); // heals stat whenever you draw (it used to lose hp when drawn)
            }
        }

        
        let quickUse = modValue(player,"QuickUse");
        if (quickUse != null) {
            if (tryAccess(key,"coolleft") && key.coolleft != 0) {
                key.coolleft -= quickUse;
                if (key.coolleft < 0) {
                    key.coolleft = 0;
                    key.hp += 15;
                }
            }
        }
        applyModBonus(player,key,"Tank","hp");
        applyModBonus(player,key,"Strength","atk");
        applyModBonus(player,key,"Healing","heal");
    }
    if (otherargs.includes("doubleStats")) {
        key.hp *= 2;
        if (Object.hasOwn(key,"atk")) {
            key.atk *= 2;
        }
        if (Object.hasOwn(key,"heal")) {
            key.heal *= 2;
        }
    }
    key.hp = Math.round(key.hp);
    if (Object.hasOwn(key,"atk")) {
        key.atk = Math.round(key.atk);
    }
    if (Object.hasOwn(key,"heal")) {
        key.heal = Math.round(key.heal);
    }
    if (table == "inventory" && player == "p2" && deathModeLevel > 0 && !(key.statMods ?? []).some((m) => m.source == "deathmode")) {
        addStatMod(key,"atk",{mult:1+DEATH_MODE_ATK*deathModeLevel,source:"deathmode"}); // cards drawn late get the current bonus
    }
    if (table == "inventory" && key.name == "ash") {
        applyAshWeakness(player,key);
    }
    if (table == "inventory") {
        key.maxhp = Math.max(key.maxhp ?? 0, key.hp); // a clone keeps the original's max
        if (!key.base) { // a clone keeps the original's base and modifiers
            delete key.statMods;
            ensureBase(key);
        }
    }
    update();
    return Object.keys(Game[player][table])[Object.keys(Game[player][table]).length-1];
} 

Array.from(document.getElementsByClassName("card")).forEach(function(element) {
    element.innerHTML = "loading...";
});
/**
 * Returns a formatted version of the effect, like values or names
 * @param {"FlatEffect"|"Attributes"} type FlatEffect - Gets the name. Attributes - returns the attributes as an array 
 * @param {*} effect Given effect to format
 * @returns 
 */
function formateffect(type,effect) {
    if (type == "FlatEffect") {
        let newfx = effect.split("{")[0];
        return newfx;
    }
    if (type == "Attributes") {
        let args = effect.split("{")[1];
        args = args.replace("}","").split(",");
        return args;
    }
}
function cleanseModifier(type,mod) {
    if (type=="Norm") {
        let newmod = mod.split("{")[1];
        if (newmod.includes(",")) {
            newmod = newmod.split(",");
            let nmp2 = newmod[1].replace("}","");
            return [newmod[0],nmp2];
        } else {
            return Number(newmod.replace("}",""));
        }
        
    }
}
function increaseModifier(type,mod,amount) {
    if (type=="Norm") {
        let oldmod = mod.split("{")[0];
        console.log(mod);
        let newmod = mod.split("{")[1];
        console.log(newmod);
        newmod = newmod.split(",")
        newmod = [newmod[0],newmod[1].replace("}","")];
        console.log(newmod);
        for (let i =0; i < newmod.length; i++) {
            newmod[i] += amount[i];
        }
        mod = oldmod+"{"+newmod.toString()+"}";
        return oldmod+"{"+newmod.toString()+"}";
        
    }
}
// While a card is being used, update() only syncs inventoryorder and the board is redrawn once at the end.
var renderBatchDepth = 0;
var renderPending = false;
var renderPendingReset = null;
function batchRender(fn) {
    renderBatchDepth++;
    try {
        return fn();
    } finally {
        renderBatchDepth--;
        if (renderBatchDepth == 0 && renderPending) {
            renderPending = false;
            update(renderPendingReset);
            renderPendingReset = null;
        }
    }
}
function update(reset = null) {
    // handle inventoryorder
    syncOrder("p1");
    syncOrder("p2");
    if (renderBatchDepth > 0) {
        renderPending = true;
        renderPendingReset = renderPendingReset ?? reset;
        return;
    }
    // handle consumable order
    let entries = Object.entries(p1.items);
    let filteredEntries = entries.filter((x) => {
        let data = x[1];
        if (tryAccess(data,"consumable") == true) {
            return true;
        } else {
            return false;
        }
    });

    p1.consumables = Object.fromEntries(filteredEntries);
    showStats("p1");
    showStats("p2");

    // MAIN
    battletitle.innerHTML = "Fight Against "+p2.formal+" "+deathmode;
    p1txt.innerHTML = "You: ";
    p2txt.innerHTML = p2.formal+": "; /*p2.formal+": "+p2.health+" Health | "+p2.mana+" Mana | AI MODE "+aimode+" (for testing) |";*/
    
    discardbtn.innerHTML = "Discard ("+p1.discards+" left)";
    if (turn == 1) {
        whichturn.innerHTML = "YOUR TURN";
    } else {
        whichturn.innerHTML = "OPP TURN";
    }
    if (reset == null && adventurescreen.style.display == "none") {
        if (p1.health <= 0) {
            gametitle.innerHTML = "YOU LOSE!!!!";
            endBattle(2);
        }
        if (p2.health <= 0) {
            gametitle.innerHTML = "YOU WIN!!!!";
            endBattle(1);
        }
    }
    for (let i =0; i < grid("p1").length;i++) {
        let card = cardAt("p1",i);
        if (hasItem("p1","stonefish",1)) {
            if (card.hp <= 40 && !Object.hasOwn(card.effects,"regeneration")) {
                Object.hasOwn(card, "coolleft") && card.coolleft++;
                addEffect(card,"regeneration",{s:20,t:2});
            }
        }
    }
    /*if (p1.health <= 0 || p2.health <= 0) {
        whichturn.innerHTML = "<a href='.'>PLAY AGAIN</a>";
        throw new Error('GAME ENDED');
    }*/
    // -- ADD CARD TABLE ELEMENT
    p1table.innerHTML = "";
    for (let i =0; i < Math.ceil(grid("p1").length); i++) {
        let td = document.createElement("div");
        td.classList.add("card");
        let card = cardAt("p1",i);
        td.id = "c"+(i+1);
        
        p1table.appendChild(td);   
        
        /*let row = document.createElement("tr");
        row.classList.add("cardrow");
        p1table.appendChild(row);
        for (let j =0; j < 4; j++) {
            let curindex = (i*4)+j;
            if (curindex >= p1.inventoryorder.length) {
                break;
            }
            let td = document.createElement("td");
            td.classList.add("card");
            let card = p1.inventory[p1.inventoryorder[curindex]];
            td.id = "c"+(curindex+1);
            row.appendChild(td);   
        }*/
    }
    p2table.innerHTML = "";
    for (let i =0; i < Math.ceil(grid("p2").length); i++) {
        let td = document.createElement("div");
        td.classList.add("card");
        let card = cardAt("p2",i);
        td.id = "o"+(i+1);
        
        p2table.appendChild(td);   
    }
    document.querySelectorAll(".card-tooltip").forEach((tip) => {
        if (!byId(tip.id.replace("-tooltip", ""))) {
            tip.remove(); // removes tooltips that dont have parents
        } else {
            tip.style.visibility = "hidden"; // its card element was just rebuilt, so the old mouseleave listener is gone
        }
    });
    selectedCards = selectedCards.filter((x) => byId(x));
    runRelicHooks("onUpdate"); // R-14: e.g. Life Capsule releases below 25%
    if (pendingHeal != null && (turn != 1 || cardmode != 1 || !Game.p1.inventory[pendingHeal])) pendingHeal = null;
    document.querySelector("#player-div .player-bar")?.classList.toggle("heal-target",pendingHeal != null);
    renderUltimatePanel();
    // -- DISPLAY CARDS
    // Intents: during your turn, the enemy's plan for its next turn (recomputed every update); during its turn, what's left of it
    let intentUids = turn == 1 ? planEnemyTurn().map((p) => p.card.uid) : enemyTurnPlan.slice();
    Array.from(document.getElementsByClassName("card")).forEach(function(element) {
        element.addEventListener('click', function() {
            if (turn == 1) {
                if (cardmode == 1) {
                    useModeClick(element);
                }
                if (cardmode == 2) {
                    selectCard(element);
                }
                
            }
        
        });
        let card = element;
        let id = element.getAttribute("id");
        let index;
        let curcard;
        if (id.includes("c")) {
            index = Number(id.replace("c",""))-1;
            curcard = cardAt("p1",index);
        } else {
            index = Number(id.replace("o",""))-1;
            curcard = cardAt("p2",index);
        }
        if (curcard == undefined) {
            card.innerHTML = "NO CARD";
            card.style.backgroundImage = null;  
            return false;
        }
        //console.log(id,index,curcard);
        if (curcard.hp <= 0) {
            // cards that died outside an attack (burning, bleeding, decay...) go through the same death path
            killCard(curcard,id.includes("c") ? "p1" : "p2");
            update();
            return false;
        }
        displayCard(element,curcard);
        element.classList.toggle("exposed",!!curcard.exposed);
        if (id.includes("o")) {
            showIntent(element,curcard,intentUids.includes(curcard.uid));
        }
        element.classList.toggle("moved",!!curcard.moved);
        element.classList.toggle("heal-pending",pendingHeal != null && curcard.uid == pendingHeal);
        if (id.includes("c") && curcard.reach) {
            element.addEventListener("mouseenter",() => showReach(curcard,true));
            element.addEventListener("mouseleave",() => showReach(curcard,false));
        }
        element.classList.toggle("heal-target",pendingHeal != null && id.includes("c") && curcard.uid != pendingHeal);
        if (selectedCards.includes(id)) {
            byId(id+"-cardwrapper").style.border = "3px solid blue";
        } else {
            unborder(id);
        }
        /*let card = element;
        let id = element.getAttribute("id");
        let index;
        let curcard;
        if (id.includes("c")) {
            index = Number(id.replace("c",""))-1;
            curcard = p1.inventory[Object.keys(Game.p1.inventory)[index]];
        } else {
            index = Number(id.replace("o",""))-1;
            curcard = p2.inventory[Object.keys(Game.p2.inventory)[index]];
            
        }
        if (curcard != null && curcard != undefined) {
            if (curcard.hp <= 0 && id.includes("c")) {
                delete p1.inventory[Object.keys(Game.p1.inventory)[index]];
                update();
                return false;
            }
            if (curcard.hp <= 0 && id.includes("o")) {
                delete p2.inventory[Object.keys(Game.p2.inventory)[index]];
                update();
                return false; 
            }
            card.innerHTML = "<span class='title'>"+curcard.formal+":</span><br>"+curcard.hp+" HP | ";
            if (Object.hasOwn(curcard,"atk")) {
                card.innerHTML += curcard.atk+" ATK | ";
            }
            if (Object.hasOwn(curcard,"heal")) {
                card.innerHTML += curcard.heal+" HEAL | ";
            }
            if (Object.hasOwn(curcard,"coolleft")) {
                if (Object.hasOwn(curcard,"uses") && curcard.uses != -1) {

                } else {
                    card.innerHTML += curcard.coolleft+" CD | ";
                }
                
            }
            if (Object.hasOwn(curcard,"ammo")) {
                card.innerHTML += curcard.ammo+" AMMO | ";
            }
            if (Object.hasOwn(curcard,"uses") && Object.hasOwn(curcard,"ammo") == false) {
                card.innerHTML += curcard.uses+" USES | ";
            }
            if (Object.hasOwn(curcard,"storedmana")) {
                card.innerHTML += curcard.storedmana+" STORED MANA | ";
            }
            if (Object.hasOwn(curcard,"manause")) {
                card.innerHTML += curcard.manause+" MU";
            }
            if (curcard.effects.length > 0) {
                card.innerHTML += "<br>";
                for (let i = 0; i < curcard.effects.length; i++) {
                    let args = formateffect("Attributes",curcard.effects[i]);
                    for (let z = 0; z < args.length; z++) {
                        args[z] = Number(args[z]);
                    }
                    curcard.effects[i] = formateffect("FlatEffect",curcard.effects[i])+"{"+args+"}";
                    card.innerHTML += formateffect("FlatEffect",curcard.effects[i])+" "+args[0];
                    if (curcard.effects.length-i > 1) {
                        card.innerHTML += " | ";
                    }
                }
            }
            card.innerHTML += "<br><hr><span class='desc'>"+curcard.desc+"</span>";
            // CARD IMAGES //
            let tempimg;
            if (curcard.img != "") {
                tempimg = "url(img/cards/"+curcard.name+".png)";  
                card.style.backgroundSize = "140px 160px";
                if (curcard.name == "oblivion" && curcard.manause == 1 && curcard.cool == 2) {
                    tempimg = "url('img/cards/enragedoblivion.png')";
                }
                
            } else {
                tempimg = "url()";
                card.style.backgroundSize = "140px 160px";
            }
            if (curObject.hasOwn(card.effects,"Camouflaged")) {
                tempimg += ", url(img/foils/camofoil.png)";
            }
            if (curObject.hasOwn(card.effects,"Frozen")) {
                tempimg += ", url(img/foils/frostfoil.png)";
            }
            if (curObject.hasOwn(card.effects,"Confused")) {
                tempimg += ", url(img/foils/confusedfoil.png)";
            }
            if (curObject.hasOwn(card.effects,"Burning")) {
                tempimg += ", url(img/foils/burningfoil.png)";
            }
            if (curObject.hasOwn(card.effects,"Stunned")) {
                tempimg += ", url(img/foils/stunnedfoil.png)";
            }
            if (curObject.hasOwn(card.effects,"Guarded")) {
                tempimg += ", url(img/foils/guardedfoil.png)";
            }
            if (curObject.hasOwn(card.effects,"Shock")) {
                tempimg += ", url(img/foils/shockfoil.png)";
            }
            if (curObject.hasOwn(card.effects,"Fear")) {
                tempimg += ", url(img/foils/fearfoil.png)";
            }
            if (curObject.hasOwn(card.effects,"Death")) {
                tempimg += ", url(img/foils/deathfoil.png)";
            }
            card.style.backgroundSize = "140px 160px";
            card.style.backgroundImage = tempimg;
            if (Object.hasOwn(curcard,"maskeffect")) {
                card.style.mask = "url(#"+curcard.maskeffect+")";
            }
            
            
        } else {
            card.innerHTML = "NO CARD";
            card.style.backgroundImage = null;  
        }*/
        
    
    });
    // -- ADD CONSUMABLE ELEMENT TO TABLE
    consumabletable.innerHTML = "";
    for (let i =0; i < Math.ceil(Object.keys(p1.consumables).length); i++) {
        let td = document.createElement("div");
        td.classList.add("consumable");
        let item = p1.consumables[Object.keys(p1.consumables)[i]];
        td.id = "player-consumables-"+i;
        td.setAttribute("data-consumable",Object.keys(p1.consumables)[i]);
        consumabletable.appendChild(td);
        displayConsumable(td,item);
        td.addEventListener('click', function() {
            if (turn == 1) {
                useConsumable("p1",td.getAttribute("data-consumable"));
            }
        });
        /*let row = document.createElement("tr");
        row.classList.add("cardrow");
        p1table.appendChild(row);
        for (let j =0; j < 4; j++) {
            let curindex = (i*4)+j;
            if (curindex >= p1.inventoryorder.length) {
                break;
            }
            let td = document.createElement("td");
            td.classList.add("card");
            let card = p1.inventory[p1.inventoryorder[curindex]];
            td.id = "c"+(curindex+1);
            row.appendChild(td);
        }*/
    }
    // -- HANDLE CARDS
    let player = "p1";
    let soulCount = grid(player).filter((c) => c.name == "soul").length;
    if (soulCount > 0) {
        // add range for every soul on board (counted Soul Keepers too when it matched key names)
        grid(player).forEach((data) => {
            if (data.name == "spiritstaff" && data.level >= 1) {
                data.range = soulCount+2;
            }
        });
    }
}
function resetBattleUI(){
    clearGrid("p1");
    clearGrid("p2");
    update(true);
}
function startBattle(enemy) {
    p1.battleStartMaxHealth = p1.maxhealth; // G7: max health gained during the battle is undone in endBattle
    p1.shovelGold = 0;
    Game.p2 = {};
    deathmode = "";
    deathModeLevel = 0;
    let zeopp = enemies[enemy];
    turns = 0;
    p1.mods = [];
    battletitle.innerHTML = "Fight Against "+zeopp.formal;
    p1.mana = p1.startingmana;
    p1.battledeck = structuredClone(p1.deck);
    ultrawrapimg.src = "img/background/"+zeopp.fightimg;
    Object.assign(Game.p2,zeopp);
    // fresh per battle: these used to be the enemy template's own objects, so cards and exhaust flags leaked between fights
    Game.p2.inventory = {};
    Game.p2.battledeck = structuredClone(zeopp.battledeck ?? zeopp.deck);
    Game.p2.order = [];
    Game.p2.effects = {};
    if (!tryAccess(Game.p2,"skills")) {
        Game.p2.skills = [];
    }
    p2 = Game.p2;
    
    reload();
    reloading = false;
    battletext.innerHTML = "Next Card: "+p1.drawarr[p1.drawarrindex];

    ultimateBattleStart();

    dinoBattleStart();
    for (let i = 0; i < 3; i++) {
        drawCard("p1",false,null,"Start");
    }
    for (let j = 0; j < 3; j++) {
        drawCard("p2",false,null,"Start");
    }
    p2.health *= difficultyScale("enemyHealth");
    p2.health = Math.round(p2.health);
    gamescreen.style.display = "block";
    // RELICS
    if (Object.hasOwn(p1.relics,"emberring")) {
        let relic = p1.relics["emberring"];

        p1.mods.push("FlameTouch{"+relic.attr.toString()+"}");
    }
    runRelicHooks("onBattleStart"); // R-14 registry (Grandfather Oak, ...)
    p1.screams = 0; // 3.5b Deafening Scream scaling is per battle
    if (Object.hasOwn(p1.relics,"redstarmedallion")) {
        let relic = p1.relics["redstarmedallion"];
        p1.mods.push("RedStarMedallion{"+relic.attr+"}");
    }
    if (Object.hasOwn(p1.relics,"sireeshelmet") && Object.hasOwn(p1.relics,"sireshelmet")) {
        addPlayerEffect("p1","block", {block: 15*p1.relics.sireshelmet.attr,decay: 10,time: 3,},)
    }
    // ITEMS
    for (let i = 0; i < Object.keys(p1.items).length; i++) {
        let item = p1.items[Object.keys(p1.items)[i]];
        if (item.attrname == "Battles Left") {
            item.attr -= 1;
            if (item.attr < 0) {
                delete p1.items[Object.keys(p1.items)[i]];
            }
            if (item.name == "flaming") {
                addMod("p1","FlameTouch",[2,2]);
            }
            if (item.name == "fullstomach") {
                addMod("p1","Strength",20);
                addMod("p1","QuickUse",1);
            }
            if (item.name == "moneymagic") {
                p1.mana += Math.round(p1.coins/20);
                p1.coins = Math.round(p1.coins*0.5);
            }
        }
    }
    
    update();
}
function endBattle(outcome) {
    ultimateBattleEnd();
    ultrawrapimg.src = "";
    if (p1.battleStartMaxHealth != undefined && p1.maxhealth > p1.battleStartMaxHealth) {
        p1.maxhealth = p1.battleStartMaxHealth;
        p1.health = Math.min(p1.health, p1.maxhealth);
    }
    p1.drawarr = [];
    p1.queuearr = [];
    p1.drawarrindex = 0;
    // 1 == win | 2== lose
    if (outcome == 1) {
        nextLoc();
        resetBattleUI();
        fullSD(gamescreen,menuscreen,"none","block");
        sob = 2;
        //window.setTimeout(enterAdventureScreen,200);
        gametitle.innerHTML = "Victory!";
        playbtn.innerHTML = "CONTINUE";
        byId("changelog-btn").style.display = "none";
        let enemy = enemies[p2.name];
        // Phase 5: ×BATTLE_COIN_MULT so a typical shop affords about 1.5 wanted items at rarity prices
        p1.coins += Math.round((randNum(7,15)/10)*(enemy.health/10)*BATTLE_COIN_MULT);
        p1.coins += Math.round(enemy.coinsgive*BATTLE_COIN_MULT);
        console.log("hello",p1.coins,enemy.coinsgive)
        relicWinRewards(); // Phase 5: Coin Sack interest, Party Hat fast-win heal
        //enemy.managain *= 1.5;
        //enemy.health *= 1.5;
        //enemy.mana *= 1.5;

        if (enemy.name == "cheesedino") {
            p1.maxhealth += 50;
            p1.health += 50;
        }
        if (enemy.name == "janjo" && arrHas(Object.keys(p1.deck),"flamethrower")) {
            addUnlock("c1");
        } 
    }
    if (outcome == 2) {
        resetBattleUI();
        fullSD(gamescreen,menuscreen,"none","block");
        sob = 2;
        //window.setTimeout(enterAdventureScreen,200);
        gametitle.innerHTML = "You Lose..";
        playbtn.style.display ="none";
        //playbtn.innerHTML = "RESTART";
        byId("changelog-btn").style.display = "none";
    }
    // ITEMS
    for (let i = 0; i < Object.keys(p1.items).length; i++) {
        let item = p1.items[Object.keys(p1.items)[i]];
        if (item.attrname == "Battles Left") {
            if (item.attr <= 0) {
                delete p1.items[Object.keys(p1.items)[i]];
            }
        }
    }
}
/*
for (let i = 0; i < 3; i++) {
        let chosenkey = randKey(cards);
        let key = {};
        Object.assign(key,chosenkey);
        if (Object.hasOwn(Game.p1.inventory,key.name)) {
            let i2 = 0;
            do {
                i2++;
            } while (i2 <1000 && Object.hasOwn(Game.p1.inventory,key.name+i2));
           
            if (Object.hasOwn(Game.p1.inventory,key.name+i2) == false) {
                Game.p1.inventory[key.name+i2] = key;
            }
        } else {
            Game.p1.inventory[key.name] = key;
        }
    }
    for (let j = 0; j < 3; j++) {
        let chosenkey = randKey(cards);
        let key = {};
        Object.assign(key,chosenkey);
        if (Object.hasOwn(Game.p2.inventory,key.name)) {
            let j2 = 0;
            do {
                j2++;
            } while (j2 <1000 && Object.hasOwn(Game.p2.inventory,key.name+j2));
            if (Object.hasOwn(Game.p2.inventory,key.name+j2) == false) {
                Game.p2.inventory[key.name+j2] = key;
            }
        } else {
            Game.p2.inventory[key.name] = key;
        }
    }
*/
/**
 * @param {Object} card
 * @param {String} intention
 * @returns {Boolean} Whether or not the card is targetable based on the intended action.
 */
function targetable(card,intention) {
    let conditional = true;
    if (intention == "Attack" && Object.hasOwn(card.effects,"camouflaged")) {
        conditional = false;
    }
    if (card.name == "ash") {
        conditional = false; // ash only wastes a draw; it isn't a free blocker
    }
    /*if (card.type == "Sentinel") {
        conditional = false;
    }*/
    return conditional;
}
/**
 * Gets the first opponent card
 * @param {"p1"|"p2"} player Opponent to analyze
 * @param {Integer} startingIndex The starting point to analyze
 * @returns The first card in opponent's inventory starting from card startingInddex
 */
function firstOpp(player,startingIndex=0) {
    // Default attacks skip Action cards (Phase 4.7): they can only be hit deliberately
    // (a selected target, or an enemy assassin/sniper). With no non-action cards left, the player is hit.
    let cards = grid(player).filter((c) => c.type != "Action");
    if (cards.length > 0) {
        let chosen;
        // Taunt (Phase 4.14): pulls default attacks before anything else (camouflage still wins)
        let taunter = cards.slice(startingIndex).find((c) => c.taunt && targetable(c,"Attack"));
        if (taunter) return taunter.uid;
        // Exposure: a card that acted since its side's last turn started is targeted first (camouflage still wins)
        let exposed = cards.slice(startingIndex).find((c) => c.exposed && targetable(c,"Attack"));
        if (exposed) {
            return exposed.uid;
        }
        for (let i = startingIndex; i < cards.length; i++) {
            if (targetable(cards[i],"Attack")) {
                chosen = cards[i].uid; // the card's inventory key
                break;
            }
        }
        if (chosen == null) {
            return "Opp";
        }
        return chosen;
    } else {
        return "Opp";
    }
}
/**
 * Calculates all effects and events when a player's turn ends.
 * @param {*} player The player that just ended their turn
 */
function turnover(player) {
    // argument 'player' means the player that just ended their turn
    turns++;
    let curdeath;
    // Anti-stall (Phase 4.6): death mode starts at DEATH_MODE_START and gains a level every DEATH_MODE_EVERY turns.
    // Each level: every enemy card +10% atk for the battle. Every 3rd level also does the old death-mode swing.
    // (`turns` goes up on each side's turn, so 12 turns = 6 rounds.)
    if (turns >= DEATH_MODE_START && (turns - DEATH_MODE_START) % DEATH_MODE_EVERY == 0) {
        deathModeLevel++;
        deathmode = "[DEATH MODE "+deathModeLevel+"]";
        grid("p2").forEach((c) => addStatMod(c,"atk",{mult:1+DEATH_MODE_ATK,source:"deathmode"}));
        if ((deathModeLevel-1) % 3 == 0) {
            p1.health += difficultyScale("deathModeHeal");
            p2.health += difficultyScale("deathModeHeal");
            p1.health -= 25;
            p2.health -= 50;
            p1.mana += 22;
            p2.mana += 15;
        }
        showEventText(`DEATH MODE ${deathModeLevel}! Enemies +${Math.round(deathModeLevel*DEATH_MODE_ATK*100)}% atk`,"deathmode");
    }
    let plr;
    let opp;
    if (player == "p1") {
        plr = p1;
        opp = p2;
        reloading = false;
        battletext.innerHTML = "Next Card: "+p1.drawarr[p1.drawarrindex];
        let addSuccess =false;
        let tries = 0;
        do {
            tries += 1;
            p1.drawarr.push(p1.queuearr[0]);
            p1.queuearr.shift();
            if (p1.queuearr.length < 1) {
                p1.queuearr = sample(drawableKeys(p1),drawableKeys(p1).length);
            }
            addSuccess = true;
        } while (addSuccess == false && tries <= 20);
        
        
    } else {
        plr = p2;
        opp = p1;
    }
    plr.mana = stepRound(plr.mana,0.1);
    // Ash weakens nearby cards each turn and is removed after 2 of its owner's turns
    grid(player).filter((c) => c.name == "ash").forEach((ash) => {
        ash.ashTurns = (ash.ashTurns ?? 0) + 1;
        if (ash.ashTurns >= 2) {
            removeFromGrid(player,ash);
        } else {
            applyAshWeakness(player,ash);
        }
    });
    // "turn" modifiers last until this side's next turnover
    grid(player).forEach((c) => clearStatMods(c,(m) => m.until == "turn"));
    if (Game[player]) Game[player].warDrum = false; // Phase 4.14b: an unused War Drum fades with the turn
    if (plr == p1) {
        if (Object.hasOwn(p1.relics,"redstarstaff") && (turns+1) % 10 == 0 && p1.health > 60 && Object.keys(p1.inventory).length > 0) {
            p1.health -= 20;
            let zestat = p1.relics.redstarstaff.attr;
            console.log(zestat);
            for (let i =0; i < Object.keys(p1.inventory).length; i++) {
                let zecard = cardAt("p1",i);
                growHp(zecard,Math.round(zecard.hp*zestat));
                addStatMod(zecard,"atk",{mult:1+zestat,source:"redstarstaff"});
                addStatMod(zecard,"heal",{mult:1+zestat,source:"redstarstaff"});
                if (Object.hasOwn(zecard,"ammo")) {
                    zecard.ammo++;
                }
                zecard.coolleft = 0;
                
            }
            p1.mana += 3;
        }
        if (Object.hasOwn(p1.relics,"beamturret") && (turns+1) % 8 == 0 && p1.mana > 0) {
            p1.mana -= 1;
            if (Object.keys(p2.inventory).length > 0) {
                let card = cardAt("p2",0); // was p2.inventory(...), calling the object as a function
                card.hp -= p1.relics.beamturret.attr;
            } else {
                p2.health -= p1.relics.beamturret.attr;
            }
        }
    }
    if (plr.name == "goldslime") {
        plr.health -= 20;
    }
    if (plr.name == "magicapprentice") {
        // to get a cycle, do: turns % 6 == 0, turns % 6 == 2, and turns % 6 == 4
        if (turns % 6 == 0) {
            if (Object.keys(p2.inventory).length > 0) {
                let card = cardAt("p2",0);
                card.hp += 50;
            }
        } 
        // ^^ WALL ^^
        if (turns % 6 == 2) {
            for (let i = 0; i < 2; i++) {
                let card = randKey(p1.inventory);
                if (card != null) {
                    Object.hasOwn(card, "coolleft") && (card.coolleft += 2);
                }
            }
        }
        // ^^ LOCK CARD ^^
        if (turns % 6 == 4) {
            for (let i = 0; i < 4; i++) {
                let card = randKey(p1.inventory);
                if (card != null) {
                    if (randNum(1,4) == 4) {
                        plr.health -= 11+(i*2);
                    } else {
                        card.hp -= 11+(i*2);
                        addEffect(card,"shock",{s:2,t:2});
                    }
                }
            }
        } 
        // ^^ LIGHTNING CLOUD ^^
    }
    if (plr.name == "janjo" && turns % 4 == 0) {
        for (let i = 0; i < 3; i++) {
            let card = randKey(p1.inventory);
            if (card != null) {
                addEffect(card,"burning",{s:1,t:1});
            }
        }
        playAudio("sounds/burn.mp3");
    }
    if (plr.name == "djneon" && turns % 4 == 0) {
        for (let i = 0; i < 3; i++) {
            let card = randKey(p1.inventory);
            if (card != null) {
                addEffect(card,"stunned",{s:1,t:2});
            }
        }
        showEventText("Cards Stunned!","stun");
    }
    // boss abilities during turn
    if (plr.name == "wisespirits") {
        // to get a cycle, do: turns % 6 == 0, turns % 6 == 2, and turns % 6 == 4
        if (turns % 6 == 0) {
            for (let i = 0; i < 3; i++) {
                let card = randKey(p2.inventory);
                if (card != null) {
                    card.hp += 20;
                    addStatMod(card,"atk",{add:20,source:"wisespirits"});
                    addStatMod(card,"heal",{add:20,source:"wisespirits"});
                    card.coolleft = 0;
                    card.ammo += 2;
                }
            }
            // AVOD'S ABILITY
        } 
        if (turns % 6 == 2) {
            for (let i = 0; i < 3; i++) {
                let card = randKey(p2.inventory);
                if (card != null) {
                    card.hp += 20;
                }
            }
            // LAPPUR'S ABILITY
        }
        if (turns % 6 == 4) {
            for (let i = 0; i < 4; i++) {
                let card = randKey(p1.inventory);
                if (card != null) {
                    addEffect(card,"death",{s:1,t:2});
                    card.hp -= 10;
                }
            }
            // PRASKIM'S ABILITY
        } 
    }
    if (plr.name == "lordk" && turns % 4 == 0) {
        showEventText("METEOR SLAM!!","danger")
        for (let i = 0; i < 4; i++) {
            let card = randKey(p1.inventory);
            if (card != null) {
                addEffect(card,"stunned",{s:1,t:2});
                card.hp -= randNum(10,30);
            } else {
                p1.health -= 30;
            }
        }
        playAudio("sounds/bash.mp3");
        p1.health -= randNum(10,20);
        p1.mana -= 3;
        if (p1.mana < 0) {
            p1.mana = 0;
        }
    }
    if (plr.name == "trafficlord" && randNum(1,3) == 3) {
        let card = randKey(p1.inventory);
        if (card) {
            Object.hasOwn(card, "coolleft") && (card.coolleft += 2);
            showEventText(`${card.formal} Slowed!`,"danger");
        }
        
    }
    if (plr.name == "trafficlord" && randNum(1,10) == 10 && drawableKeys(p1).length > 1) {
        let card = randKey(drawableDeck(p1));
        if (card) {
            let key = getKeyByValue(p1.battledeck,card);
            showEventText(`${card.formal} Disabled From Battle!`,"danger");
            exhaustCard(p1,key);
        } 
        
        
    }
    if (plr.name == "trafficlord" && randNum(1,6) == 6) {
        p1.mana -= 5;
        if (p1.mana < 0){
            p1.mana = 0;
        }
        p1.discards = 0;
        showEventText("MANA DRAIN!","mana");
    }
    plr.discards = Math.floor(plr.maxdiscards); // maxdiscards can be x.5 from trash cans
    plr.mana += plr.managain;
    if (plr == p1 && arrHas(Object.keys(plr.relics),"gamblersdice")) {
        plr.mana -= plr.managain;
        plr.mana += Math.round((randNum(plr.relics.gamblersdice.attr[0], plr.relics.gamblersdice.attr[1])/100)*plr.managain);
    }
    //-- EFFECT ITERATOR
    for (let i = 0; i < Object.keys(plr.inventory).length; i++) {
        let zecard = cardAt(player,i);
        if (Object.hasOwn(zecard,"coolleft") && zecard.coolleft != 0) {
            zecard.coolleft -= 1;
        }
        if (tryAccess(zecard,"activating")) {
            zecard.activating = false;
            zecard.activated = true;
        }
        if (player == "p1") {
            zecard.hp -= (currentmode == "Custom" && customtype == "decay") ? 20 : difficultyScale("cardDecay");
        }
        if (zecard.immunity) {
            for (let im in zecard.immunity) {
                zecard.immunity[im] -= 1;
                if (zecard.immunity[im] <= 0) delete zecard.immunity[im];
            }
        }
        //-- EFFECTS HANDLER
        for (let effect in zecard.effects) {
            let data = zecard.effects[effect];
            let attr = data.attr;
            // s == scale; t == timeleft
            if (effect == "burning") {
                if (player == "p1" && Object.keys(p1.relics).includes("flamebean")) {
                    let chosenReflect = randItem(grid(player == "p1" ? "p2" : "p1"));
                    addEffect(chosenReflect,"burning",{s:attr.s,t:attr.t*2},true,{s:attr.s,t:attr.t*2});
                    zecard.hp += Number(attr.s)*8; // cancels out damage done
                    attr.t = 0;
                }
                zecard.hp -= Number(attr.s)*8;
                if (zecard.cardmods.includes("infernalfoil")) {
                    zecard.hp += Number(attr.s)*14;
                }
            }
            if (effect == "shock") {
                zecard.hp -= 15*attr.s; // (the old ×1.2 atk buff for the victim is removed: BALANCE G3)
            }
            if (effect == "frozen") {
                zecard.hp -= Number(attr.s)*15;
                addStatMod(zecard,"atk",{add:-attr.s*5,until:"effect:frozen"});
            }
            if (effect == "bleeding") {
                // scale value = % of hp lost
                zecard.hp -= Math.round(zecard.hp*(attr.s/100));
                zecard.hp -= attr.s/2;
                zecard.hp = Math.round(zecard.hp);
                // added with the default 1, loses 5 scale per turn.
                attr.s -= 2; // G2: own decay only (was -4 plus the generic -1)
            }
            if (effect == "fear") {
                if (Object.hasOwn(zecard,"coolleft")) {
                    zecard.coolleft += attr.s;
                }
                addStatMod(zecard,"atk",{add:-10,until:"effect:fear"});
            }
            if (effect == "strength") {
                addStatMod(zecard,"atk",{add:attr.s,until:"effect:strength"});
            }
            if (effect == "regeneration") {
                heal(zecard,attr.s,player);
            }
            if (effect == "poison") {
                if (zecard.name == "rottenglob") {
                    // poison heals rottenglob
                    zecard.hp += attr.s*2;
                    zecard.poison += attr.s;
                }
                zecard.hp -= attr.s;
                // added with the default 1, loses 5 scale per turn.
                attr.s -= 2; // G2: own decay only (was -4 plus the generic -1)
            }
            if (attr.s > 1 && effect != "bleeding" && effect != "poison") {
                attr.s -= 1;
            }
            
            if (attr.t <= 1 || attr.s <= 0) {
                if (effect == "death") {
                    removeFromGrid(player,zecard);
                    continue;
                }
                if (effect == "marked") {
                    // the marked card and the cards directly in front of and behind it are destroyed
                    // (it used to remove the card two places in front instead of the one in front)
                    let pos = indexOfCard(player,zecard);
                    let blast = [cardAt(player,pos-1),zecard,cardAt(player,pos+1)].filter((c) => c != undefined);
                    blast.forEach((c) => removeFromGrid(player,c));
                    plr.health -= balanceRules.huntersMarkPlayerDamage; // 3.5b: 40 (was 100)
                    continue;
                }
                delete zecard.effects[effect];
                clearStatMods(zecard,(m) => m.until == "effect:"+effect);
                if (LOCKDOWN_EFFECTS.includes(effect)) {
                    zecard.immunity = zecard.immunity ?? {};
                    zecard.immunity[effect] = 1; // cleared at this side's next turnover: covers the opponent's next turn
                }
                continue;
                
            }
            if (attr.t > 1) {
                attr.t -= 1;
            }
        }
        if (zecard.type == "Attack") {
            let regen = (zecard.name == "turret" && zecard.level >= 2) ? 2 : 1; // MarcoTurret-500: 2 ammo per turn
            zecard.ammo = Math.min(zecard.ammo + regen, Math.max(zecard.ammo, zecard.maxammo));
        }
        if (zecard.name == "charger") {
            // charges +stat atk per turn (capped +90) and +10 max hp per turn (capped +50); it used to ignore stat and add a flat 22
            if ((zecard.chargeHp ?? 0) < 50) {
                growHp(zecard,10);
                zecard.chargeHp = (zecard.chargeHp ?? 0) + 10;
            }
            addStatMod(zecard,"atk",{add:zecard.stat,source:"charger",cap:90});
        }
        if (zecard.name == "bank") {
            // gain bank's stat (default 2) value every turn
            zecard.storedmana += zecard.stat;
        }
        if (Object.hasOwn(zecard,"timer")) {
            zecard.timer -= 1;
        }
        if (zecard.name == "hotpotato" && zecard.timer == 0) {
            plr.health -= zecard.stat ?? 50; // reads its stat now (was hard-coded 50)
            removeFromGrid(player,zecard);
            
            for (let i =0; i < 1; i++) { // 3.5b: the blast destroys 1 random card (was 3)
                let zecard2 = randKey(plr.inventory);
                if (zecard2 != undefined) {
                    zecard2.hp = 0; // was .health, which cards don't have, so the blast never destroyed anything
                } else {
                    plr.health -= 20;
                }
            }
        }
        if (zecard.name == "comet" && zecard.timer == 0) {
            // 3.5b: atk to the player + 40 to the 2 cards next to it (it used to destroy 3 random cards)
            plr.health -= zecard.atk;
            let at = indexOfCard(player,zecard);
            let neighbours = [cardAt(player,at-1),cardAt(player,at+1)].filter(Boolean);
            removeFromGrid(player,zecard);
            neighbours.forEach((c) => damageCard(zecard,c,balanceRules.cometSplash,player,player == "p1" ? "p2" : "p1"));
        }
        if (zecard.name =="phaser") {
            // checks if phaser's stat qualifies (base chance is 30%)
            let chance = randNum(1,100);
            console.log("Chance is: "+chance,zecard.stat);
            if (chance <= zecard.stat) {
                addEffect(zecard,"phased",{s:1,t:1});
            }
            
        }
    }
    //-- PLAYER EFFECTS ITERATOR
    Object.keys(plr.effects).forEach((key) => {
        let effect = plr.effects[key];
        //-- PLAYER EFFECT HANDLER
        if (effect.name == "glowing") {
            let totalglow = 0;
            Object.keys(opp.inventory).forEach((cardkey) => {
                let chosen = opp.inventory[cardkey];
                let prehp = chosen.hp;
                chosen.hp -= effect.glow;
                let damageDealt = prehp-Math.max(chosen.hp,0);
                totalglow += damageDealt;
            });
            plr.health += Math.round(totalglow*(effect.heal/100));
        }

        //-- TURNOVER HANDLER
        effect.attr.time -= 1;
        if (effect.attr.time <= 0) {
            delete plr.effects[key];
        } else {
            //-- DECAY HANDLER
            if (effect.name == "block") {
                effect.attr.block -= effect.attr.decay;
            }
            if (effect.name == "glowing") {
                effect.attr.glow -= effect.attr.decay;
            }
        }
    });
}
function unborder(id) {
    //let zeelement = document.getElementById(id); 
    if (byId(id+"-cardwrapper") != null) {
        byId(id+"-cardwrapper").style.border = "none";
    }
     // ? not sure if to change back to 1px solid black, dont see a reason to
    //zeelement.style.backgroundColor = null;
    // ! deprecated because idk why its there first place
}
function unblockOpp() {
    blockoppturn = false;
    blockturnover = false;
}
function playerTurn() {
    let prevturn = turn;
    if (prevturn == 2) {
        turn = 1;
        clearExposure("p1"); // your turn starts: your cards are no longer exposed
        growCards("p1");
        dinoTurnTick();
        oppturndone = false;
        blockoppturn = true;
        blockturnover = true;
        window.setTimeout(unblockOpp,2000);
        turnover("p2");
        if (prevturn == 2) {

        }

        update();
    }
    
}
/**
 * Gets first object element in array where a subkey is a subvalue
 * @param {Array} arr 
 * @param {String} subkey
 * @param {String} subvalue 
 * @param {Boolean} object_return decides whether or not object or index is returned
 * @return {Object} first object where subkey is specified value
 */
function getFirstWithValue(arr,subkey,subvalue,object_return=false) {
    arr = objectToArray(arr);
    console.log(arr);
    for (let i = 0; i < arr.length; i++) {
        // iterate through all elems in array, try to find where subkey is value
        console.log(arr[i]);
        if (tryAccess(arr[i],subkey) == subvalue) {
            if (object_return == true) {
                return arr[i];
            } else {
                return i;
            }
            
        }
    }
}
function oppAttack() {
    let tries = 0;
    let chosencard;
    let index;
    let done = false;
    do {
        chosencard = randKey(p2.inventory);
        index;
        for (let z = 0; z < Object.keys(p2.inventory).length; z++) {
            if (chosencard == cardAt("p2",z)) {
                index = z;
                if (chosencard.name == "Drawback") {
                    let chance = randNum(1,4);
                    if (chance == 4) {
                        done = true;
                    }
                    if (Object.keys(p2.inventory).length < 3) {
                        done = false;
                    }
                } else {
                    done = true;
                }
                
            }
        }
       
        tries++;
    } while (p2.mana > 0 && tries < 200 && done == false);
    console.log(chosencard);
    if (chosencard == null) {
        return false;
    }
    useCard(null,true,index);
    return chosencard.manause;
}
function oppDraw() {
    if (Object.keys(p2.inventory).length < 10 && drawableKeys(p2).length > 0) {
        drawCard("p2");
        if (tryAccess(p2,"aitype") == "super-buff" && cardAt("p2",Object.keys(p2.inventory).length - 1).type == "Healing" && randNum(1,3) == 1) {
            update();
            window.setTimeout(useCard(null,true,getFirstWithValue(p2.inventory,"type","Healing")),300)
            
        }
        p2.mana -= 3;
        if (randNum(0,1) == 1) {
            window.setTimeout(oppAttack,350);
        }   
        logPoint("oppDraw",true);
        return true;
    } else {
        let feeling1 = randNum(1,3);
        if (feeling1 >1 && p2.mana > 7)  {
            aimode = 3;
        } else {
            aimode = 2;
        }
        logPoint("oppDraw",false);
        return false;
    }
    
}
// -- ENEMY TURN: PLAN, THEN EXECUTE (Phase 4.4) --
// The enemy decides which cards act with planEnemyTurn(), a pure function of the board. Intents show that
// plan during your turn (recomputed on every update), and the enemy turn runs the same plan, so intents are honest.
// Cards the enemy draws during its turn don't act until its next turn.
/** Can this card be used right now (ignoring mana)? */
function canAct(card) {
    if (!card || card.type == "Object" || card.type == "Sentinel") return false;
    if (tryAccess(card.effects,"stunned") != false || tryAccess(card.effects,"frozen") != false) return false;
    if (card.moved) return false;
    if (Object.hasOwn(card,"coolleft") && card.coolleft > 0) return false;
    if (tryAccess(card,"activated") || tryAccess(card,"activating")) return false;
    if (card.name == "drawback" && grid("p2").length < 3) return false;
    return true;
}
/** Which enemy cards will act this/next enemy turn, in order. Returns [{card}] */
function planEnemyTurn() {
    let aitype = tryAccess(p2,"aitype","normal");
    let mana = p2.mana;
    let cards = grid("p2").filter(canAct);
    if (aitype == "super-buff") {
        const rank = {Healing: 0, Support: 1, Action: 2, Attack: 3, Spawn: 3};
        cards.sort((a,b) => (rank[a.type] ?? 4) - (rank[b.type] ?? 4));
    }
    cards = orderForShields(cards);
    let drums = cards.filter((c) => c.name == "wardrum");
    if (drums.length) cards = [...drums, ...cards.filter((c) => c.name != "wardrum")]; // drum first, so an attack after it is doubled
    // keep 3 mana for a draw when the grid is nearly empty
    let reserve = (grid("p2").length < 3 && drawableKeys(p2).length > 0) ? 3 : 0;
    let plan = [];
    let shields = {}; // simulated shield hits left on your cards this turn
    let mainTarget = (card) => (card.type == "Attack" && Object.hasOwn(card,"atk")) ? p1.inventory[attackTargets(card,"p1","p2")[0]] : null;
    cards.forEach((card, i) => {
        let cost = card.manause ?? 0;
        if (mana - cost < reserve) return;
        if (card.reach && attackTargets(card,"p1","p2").length == 0) return; // nothing in reach
        let target = mainTarget(card);
        if (target) {
            // Phase 4.11: react to defensive keywords
            let left = shields[target.uid] ?? shieldLeft(target);
            let atk = card.atk + shiftBonusAtk(card,"p2");
            let dmg = left > 0 ? 0 : Math.max(0, atk - (target.armor ?? 0));
            let helpsLater = left > 0 && cards.slice(i+1).some((c) => mainTarget(c) == target && c.atk > (target.armor ?? 0));
            if (dmg == 0 && PLAIN_ATTACKERS.includes(card.name) && !helpsLater) return; // the hit would do nothing
            if ((target.thorns ?? 0) >= card.hp && dmg < target.hp) return; // thorns would kill it without killing the target
            if (left > 0) shields[target.uid] = left - 1;
        }
        plan.push({card});
        mana -= cost;
    });
    return plan;
}
// Attack cards whose hit is only damage: the enemy skips them when armor or a shield would waste the hit
const PLAIN_ATTACKERS = ["spearman","wizard","soul","robot","oblivion","phaser","vine","cultist","soulkeeper","etherealguardian","bloodstainedspear","sandstorm"];
/** Weakest attacker first into a shielded card, so the shield eats the small hit. Other cards keep their place. */
function orderForShields(cards) {
    let byTarget = {};
    cards.forEach((c, i) => {
        if (c.type != "Attack" || !Object.hasOwn(c,"atk")) return;
        let t = p1.inventory[attackTargets(c,"p1","p2")[0]];
        if (t && shieldLeft(t) > 0) (byTarget[t.uid] ??= []).push(i);
    });
    let out = cards.slice();
    Object.values(byTarget).forEach((idxs) => {
        let sorted = idxs.map((i) => cards[i]).sort((a,b) => a.atk - b.atk);
        idxs.forEach((i, k) => { out[i] = sorted[k]; });
    });
    return out;
}
/** Draws (or clears) the intent badge on an enemy card element. */
function showIntent(element,card,acting) {
    element.querySelector(".intent")?.remove();
    let badge = document.createElement("div");
    badge.classList.add("intent");
    if (acting) {
        let intent = describeIntent(card);
        badge.classList.add("intent-"+intent.kind);
        badge.textContent = (intent.kind == "attack" ? "⚔ " : intent.kind == "heal" ? "✚ " : "★ ") + intent.text;
    } else if (card.coolleft > 0 || card.type == "Object") {
        return; // cooldown already has the game's hourglass label; objects never act
    } else {
        badge.classList.add("intent-idle");
        badge.textContent = "idle";
    }
    element.appendChild(badge);
}
// -- ENEMY TARGETING VARIETY (Phase 4.5) --
// Only when an enemy uses these cards. Everything else uses the default (front card, or an exposed one first).
// Special targeters follow their own rule and ignore exposure.
const ENEMY_TARGETING = {
    ninja: "assassin", jester: "assassin",       // hit your last card
    juggernaut: "brute", cannoneer: "brute",     // hit your first 2 cards
    sniper: "sniper", froster: "sniper",         // hit your highest-atk card
};
const TARGETING_LABEL = {assassin: "back", brute: "×2", sniper: "max atk"};
// Action cards a deliberate enemy targeter goes for first: anything with a timer, or these high-impact ones
const HIGH_IMPACT_ACTIONS = ["armageddon","ritual","drawback","deafeningscream","fishingrod","hollowcore","memory"];
function isPriorityAction(card) {
    return card.type == "Action" && (Object.hasOwn(card,"timer") || HIGH_IMPACT_ACTIONS.includes(card.name));
}
/**
 * The uids an attacking card will hit on `targetSide` (main target first), or ["Opp"] for the player.
 * Players' own cards always use the default rule.
 */
function attackTargets(card,targetSide,userSide) {
    if (card.reach) { // Phase 4.14: cards that can only hit some cards (Lancer, Skirmisher)
        let t = reachDefault(card,targetSide);
        if (t) return [t.uid];
        return reachPool(targetSide).length == 0 ? [firstOpp(targetSide)] : [];
    }
    let rule = userSide == "p2" ? ENEMY_TARGETING[card.name] : undefined;
    // rules work over non-action cards; only deliberate targeters (assassin, sniper) may go for an action card
    let pool = grid(targetSide).filter((c) => targetable(c,"Attack") && c.type != "Action");
    if (rule == "assassin" || rule == "sniper") {
        let priority = grid(targetSide).find((c) => targetable(c,"Attack") && isPriorityAction(c));
        if (priority) return [priority.uid];
    }
    if (!rule || pool.length == 0) {
        return [firstOpp(targetSide)];
    }
    if (rule == "assassin" || rule == "sniper") {
        // deliberate targeters avoid cards their hit can't get through (shield up, or armor ≥ atk)
        let open = pool.filter((c) => hitAfterKeywords(c,card.atk ?? 0) > 0);
        if (open.length) pool = open;
    }
    if (rule == "assassin") return [pool[pool.length-1].uid];
    if (rule == "brute") return pool.slice(0,2).map((c) => c.uid);
    if (rule == "sniper") {
        let withAtk = pool.filter((c) => Object.hasOwn(c,"atk"));
        let best = (withAtk.length ? withAtk : pool).reduce((a,b) => ((b.atk ?? 0) > (a.atk ?? 0) ? b : a));
        return [best.uid];
    }
    return [firstOpp(targetSide)];
}
/** What a planned card will do, for its intent badge. */
function describeIntent(card) {
    if (card.type == "Attack" || card.type == "Spawn") {
        let targets = attackTargets(card,"p1","p2");
        let names = targets.map((t) => {
            if (t == "Opp") return "you";
            let c = p1.inventory[t];
            return c ? c.formal + (c.type == "Action" ? " [action]" : "") : "?";
        }).join(" + ");
        let rule = ENEMY_TARGETING[card.name];
        let tag = rule ? ` (${TARGETING_LABEL[rule]})` : "";
        return {kind: "attack", text: `${card.atk + shiftBonusAtk(card,"p2")}${tag} → ${names}`};
    }
    if (card.type == "Healing") return {kind: "heal", text: `heal ${card.heal ?? ""}`.trim()};
    return {kind: "ability", text: "ability"};
}
var enemyTurnPlan = [];
var enemyTurnDrawn = new Set();
function oppChoice(start) {
    if (blockoppturn == true) {
        return false;
    }
    if (oppturndone == true) {
        if (turn != 1) window.setTimeout(playerTurn,400);
        return;
    }
    if (start == true) {
        enemyTurnPlan = planEnemyTurn().map((p) => p.card.uid);
        enemyTurnDrawn = new Set();
        opptries = 0;
    }
    opptries++;
    if (opptries > 40) { // safety net
        oppturndone = true;
        window.setTimeout(oppChoice,350,false);
        return;
    }
    // 1. play the planned cards, front to back
    while (enemyTurnPlan.length > 0) {
        let uid = enemyTurnPlan.shift();
        let card = p2.inventory[uid];
        if (!card || !canAct(card) || p2.mana < (card.manause ?? 0)) continue; // died, got stunned, or lost mana since planning
        useCard(null,true,indexOfCard("p2",card));
        window.setTimeout(oppChoice,350,false);
        return;
    }
    // 2. draw with leftover mana (drawn cards wait until next turn)
    let wantDraw = drawableKeys(p2).length > 0 && grid("p2").length < 10 && p2.mana >= 3
        && (grid("p2").length < 4 || p2.mana >= 6);
    if (wantDraw && enemyTurnDrawn.size < 3) {
        let before = new Set(grid("p2"));
        drawCard("p2");
        p2.mana -= 3;
        grid("p2").filter((c) => !before.has(c)).forEach((c) => enemyTurnDrawn.add(c.uid));
        window.setTimeout(oppChoice,350,false);
        return;
    }
    // 3. end of turn: sometimes discard a hurt card on cooldown (or anything non-mechanical for "discard" AIs)
    let aitype = tryAccess(p2,"aitype","normal");
    if (randNum(1,3) == 1) {
        for (let i = 0; i < grid("p2").length; i++) {
            let chosen = cardAt("p2",i);
            let source = p2.deck[chosen.source];
            if (source && chosen.coolleft >= 1 && chosen.hp < source.hp*0.8) { // spawned cards have no deck entry
                discard("p2",i);
                break;
            }
            if (aitype == "discard" && tryAccess(chosen,"subtypes",[]).includes("mechanical") == false) {
                discard("p2",i);
                break;
            }
        }
    }
    oppturndone = true;
    window.setTimeout(oppChoice,350,false);
}

function oppTurn() {
    // states: spend, save, neutral
    turnover("p1");
    if (tryAccess(p1.relics,"watch") != false && p1.relics.watch.attr >= 2 && randNum(1,5) == 5) {
        playerTurn();
        turnover("p2");
        return;
    }
    if (currentmode == "Custom" && customtype == "interest") {
        p1.mana -= 3;
        p1.mana *= 1.2;
        p1.health *= 1.2;
        p1.mana = Math.ceil(p1.mana);
        p1.health = Math.ceil(p1.health);
    }

    turn = 2;
    clearExposure("p2"); // enemy turn starts: their cards are no longer exposed
    growCards("p2");
    update(true);
    oppChoice(true);
    
}
    
    

/*function oppUse(index) {
    let card = p2.inventory[Object.keys(p2.inventory)[index]];
    if (card.coolleft == 0 && p2.mana >= card.manause) {
        p2.mana -= card.manause;
        let attacked = firstOpp("p1");
        if (attacked == "Opp") {
            p1.health -= card.atk;
        } else {
            let zeattacked = p2.inventory[attacked];
            console.log(zeattacked);
            p1.inventory[attacked].hp -= card.atk;
            if (p1.inventory[attacked].hp <= 0) {
                delete p1.inventory[attacked];
            }
        }
        card.ammo -= 1;
        if (card.ammo <= 0) {
            card.coolleft = card.cool;
            card.ammo = card.maxammo;
        }
    }
    
    update();
}*/
/**
 * Handles the process of killing a card.
 * @param {*} card 
 * @param {*} stropp 
 * @param {*} strmain 
 */
// -- GRID ORDER --
// A side's grid is an ordered line of cards, front (index 0, the one that gets attacked) to back.
// Game[player].order = [uid, ...] is the source of truth for that line. Game[player].inventory maps
// uid -> card; its key order is kept in step with `order` for older code that still walks the object.
// Use these helpers for anything that touches the grid.
/** The cards on a side's grid, front to back. */
function grid(player) {
    let plr = Game[player];
    return (plr.order ?? []).map((uid) => plr.inventory[uid]).filter((c) => c != undefined);
}
/** The card at position i (0 = front), or undefined. */
function cardAt(player,i) {
    return grid(player)[i];
}
/** A card's position on its grid (0 = front), or -1. */
function indexOfCard(player,card) {
    return grid(player).indexOf(card);
}
/** Makes `order` match the inventory: drops cards that are gone, appends any added without the helpers. */
function syncOrder(player) {
    let plr = Game[player];
    let before = (plr.order ?? []).slice();
    plr.order = (plr.order ?? []).filter((uid) => Object.hasOwn(plr.inventory,uid));
    Object.keys(plr.inventory).forEach((uid) => {
        if (!plr.order.includes(uid)) plr.order.push(uid);
    });
    rebuildInventory(player);
    applyAdvance(player,before);
}
/** Re-creates the inventory object in `order`, so its key order matches the line. */
function rebuildInventory(player) {
    let plr = Game[player];
    let rebuilt = {};
    plr.order.forEach((uid) => rebuilt[uid] = plr.inventory[uid]);
    plr.inventory = rebuilt;
}
/** Sets the line to these cards, in this order (cards not on the grid are ignored). */
function setGridOrder(player,cards) {
    let plr = Game[player];
    let before = (plr.order ?? []).slice();
    plr.order = cards.map((c) => c.uid).filter((uid) => Object.hasOwn(plr.inventory,uid));
    rebuildInventory(player);
    applyAdvance(player,before); // pulls and moves (Bus, Deadstep, ...); swapCards turns this off
}
/** Takes a card off the grid (later cards shift forward). Not a death: use killCard for that. */
function removeFromGrid(player,card) {
    let plr = Game[player];
    if (!card || !Object.hasOwn(plr.inventory,card.uid) || plr.inventory[card.uid] != card) return false;
    let before = plr.order.slice();
    delete plr.inventory[card.uid];
    plr.order = plr.order.filter((uid) => uid != card.uid);
    applyAdvance(player,before); // the cards behind it step forward
    return true;
}
/** Puts a card on the grid at position index (default: the back). */
function insertIntoGrid(player,card,index = null) {
    let plr = Game[player];
    if (!card.uid) card.uid = newUid();
    if (player == "p1" && card.name == DINO) dinoLeavesPool();
    plr.inventory[card.uid] = card;
    plr.order = (plr.order ?? []).filter((uid) => uid != card.uid);
    if (index == null) {
        plr.order.push(card.uid);
    } else {
        plr.order.splice(Math.max(0,Math.min(index,plr.order.length)),0,card.uid);
    }
    rebuildInventory(player);
}
/** Moves a card to position toIndex, shifting the cards in between. */
function moveCard(player,card,toIndex) {
    let cards = grid(player);
    let from = cards.indexOf(card);
    if (from < 0) return false;
    cards.splice(from,1);
    cards.splice(Math.max(0,Math.min(toIndex,cards.length)),0,card);
    setGridOrder(player,cards);
    return true;
}
/**
 * Ash gives Weakness I (-25% atk) to the cards next to it (left, right, above, below on the 4-wide grid);
 * at L1 to every card on its grid. Doesn't stack: a weakened card just has its Weakness refreshed.
 */
function applyAshWeakness(player,ash) {
    let cards = grid(player);
    let pos = cards.indexOf(ash);
    let targets = ash.level >= 1
        ? cards.filter((c) => c != ash)
        : [-1,1,-4,4].map((d) => cards[pos+d]).filter((c) => c != undefined && c != ash);
    targets.forEach((c) => {
        if (tryAccess(c.effects,"weakness")) {
            c.effects.weakness.attr.t = Math.max(c.effects.weakness.attr.t,2);
        } else {
            addEffect(c,"weakness",{s:1,t:2});
            addStatMod(c,"atk",{mult:0.75,until:"effect:weakness",source:"ash"});
        }
    });
}
/** Exposure ends when a side's turn starts. Cards moved last turn can act again too. */
function clearExposure(player) {
    grid(player).forEach((c) => {
        delete c.exposed;
        delete c.moved;
        if (c.shield) c.shieldLeft = c.shield; // Phase 4.11: shields refill when their side's turn starts
    });
}
// -- SHIFT KEYWORDS (Phase 4.13) --
// advance N: +N atk per slot this card is moved forward by something other than you (a card in front dies/leaves, or an effect
// pulls it), max ADVANCE_MAX_STACKS, spent on its next attack. Swaps don't count. rearguard N: +N% atk per non-action card in
// front of it, max REARGUARD_MAX_SLOTS.
const ADVANCE_MAX_STACKS = 3;
const REARGUARD_MAX_SLOTS = 4;
var advanceOff = false;
/** Gives Advance stacks to every card that ended up further forward than in `before` (a list of uids). */
function applyAdvance(player,before) {
    if (advanceOff) return;
    let order = Game[player].order ?? [];
    before.forEach((uid,i) => {
        let j = order.indexOf(uid);
        let card = Game[player].inventory[uid];
        if (j < 0 || j >= i || !card?.advance) return;
        card.advanceStacks = Math.min(ADVANCE_MAX_STACKS, (card.advanceStacks ?? 0) + (i - j));
    });
}
/** Non-action cards in front of this one (for Rearguard). */
function slotsBehindFront(card,side) {
    let cards = grid(side);
    let i = cards.indexOf(card);
    if (i < 0) return 0;
    return Math.min(REARGUARD_MAX_SLOTS, cards.slice(0,i).filter((c) => c.type != "Action").length);
}
/** Flat atk this card adds on its next attack from Advance and Rearguard. */
function shiftBonusAtk(card,side) {
    let bonus = (card.advance ?? 0) * (card.advanceStacks ?? 0);
    if (card.rearguard) bonus += Math.round((card.atk ?? 0) * card.rearguard/100 * slotsBehindFront(card,side));
    return bonus;
}
// -- DEVIL DEALS (Phase 5) -- pay DEAL_MAX_HEALTH_COST max health; your health is capped to the new max. No guardrails.
function takeDeal(option,deal) {
    if (!deal || option.classList.contains("taken")) return false;
    if (deal.kind == "relic" && Object.hasOwn(p1.relics,deal.name)) return false;
    p1.maxhealth -= DEAL_MAX_HEALTH_COST;
    p1.health = Math.min(p1.health, p1.maxhealth);
    if (deal.kind == "relic") addRelic("p1",deal.name);
    else addToDeck("p1",deal.name);
    option.classList.add("taken");
    option.querySelector(".deal-cost").innerHTML = "Taken";
    updateAdventureScreen(); // checkDead: 0 health or less ends the run
    return true;
}
// -- 3.5b balance helpers (the numbers live in data.js `balanceRules`) --
/** Spawns a card unless that side already has balanceRules.summonCaps[name] of it on the grid. */
function summonCapped(side,name,args = ["ignoreReload"]) {
    let cap = balanceRules.summonCaps[name];
    if (cap != null && grid(side).filter((c) => c.name == name).length >= cap) return false;
    drawCard(side,true,name,args);
    return true;
}
/** Bus "Evacuate": the card leaves the board and goes on top of the draw pile (a fresh, full-health copy is drawn next). */
function evacuate(side,card) {
    let key = card.source;
    removeFromGrid(side,card);
    let plr = Game[side];
    if (key && plr.battledeck?.[key]) {
        plr.battledeck[key].exhausted = false;
        if (side == "p1" && plr.drawarr) {
            let i = plr.drawarr.indexOf(key, plr.drawarrindex);
            if (i >= 0) plr.drawarr.splice(i,1);
            plr.drawarr.splice(plr.drawarrindex,0,key);
            battletext.innerHTML = "Next Card: "+plr.drawarr[plr.drawarrindex];
        }
    }
    if (side == "p1") showEventText(`${card.formal} evacuated: it's your next draw.`,"block");
}
// -- RELIC REGISTRY (R-14) --
// A relic's behavior lives in one place: relicHooks[name].<event>(relic, ...args). Moved here "on touch" (the relics
// reworked in Phase 5); other relics still use scattered checks until they're edited.
// Events: onBattleStart(), onWin(), onDiscard(card, ctx), onCardDeath(card) -> true if it saved the card,
//         onAttack(card, target, ctx), onOverheal(extra), onUpdate().
const PARTY_HAT_TURNS = 5; // win within your first 5 turns
const relicHooks = {
    grandfatheroak: { // once per battle, the first of your cards to die comes back with 1 hp
        onBattleStart() { p1.oakUsed = false; },
        onCardDeath(relic,card) {
            if (p1.oakUsed) return false;
            p1.oakUsed = true;
            card.hp = 1;
            showEventText(`Grandfather Oak: ${card.formal} holds on with 1 hp!`,"block");
            return true;
        },
    },
    lifecapsule: { // healing past max is stored (up to attr), released below 25% health
        onOverheal(relic,extra) { p1.capsule = Math.min(relic.attr, (p1.capsule ?? 0) + Math.round(extra)); },
        onUpdate() {
            if (!(p1.capsule > 0) || !(p1.health > 0) || p1.health >= p1.maxhealth*0.25) return;
            let amount = Math.min(p1.capsule, p1.maxhealth - p1.health);
            p1.health += amount;
            p1.capsule -= amount;
            if (byId("battle-events")) showEventText(`Life Capsule releases ${amount} health!`,"block");
        },
    },
    coinsack: { // interest after a win: +1 per 10 held, up to attr
        onWin(relic) { if (p1.coins > 0) p1.coins += Math.min(relic.attr, Math.floor(p1.coins/10)); },
    },
    partyhat: { // a win within your first PARTY_HAT_TURNS turns heals attr% of max health
        onWin(relic) {
            if (playerRounds() >= PARTY_HAT_TURNS) return;
            p1.health += Math.round((relic.attr/100)*p1.maxhealth);
            capPlayerHealth();
        },
    },
    trashcan: { // a discarded card throws its atk at the first enemy card
        onDiscard(relic,card,ctx) {
            if (!((card.atk ?? 0) > 0)) return;
            let target = ctx.opponent.inventory[firstOpp(ctx.stropp)];
            if (target) damageCard(card,target,Math.round(card.atk*relic.attr),ctx.stropp,ctx.strmain);
        },
    },
    soullantern: { // magic cards deal attr% extra (a second hit on the target)
        onAttack(relic,card,target,ctx) {
            if (!card.subtypes?.includes("magic") || !target) return;
            damageCard(card,target,Math.round(card.atk*(relic.attr/100)),ctx.stropp,ctx.strmain);
        },
    },
};
/** Runs `event` on every relic you own that has it. Returns the hooks' results. */
function runRelicHooks(event,...args) {
    let results = [];
    Object.keys(p1?.relics ?? {}).forEach((name) => {
        let fn = relicHooks[name]?.[event];
        if (fn) results.push(fn(p1.relics[name],...args));
    });
    return results;
}
/** Relic effects when you win a battle (after its coins are paid out). */
function relicWinRewards() {
    runRelicHooks("onWin");
}
/** Caps your health at max; the overflow goes to relics that want it (Life Capsule). */
function capPlayerHealth() {
    if (p1.health <= p1.maxhealth) return;
    let extra = p1.health - p1.maxhealth;
    p1.health = p1.maxhealth;
    runRelicHooks("onOverheal",extra);
}
// -- PRICES (Phase 5) -- by rarity tier (tables in data.js), ±PRICE_VARIANCE in shops, rounded to 5
const PRICE_VARIANCE = 0.10;
const BATTLE_COIN_MULT = 0.75;
function cardRarityOf(name) {
    return cardRarity[name] ?? 3;
}
function varyPrice(base) {
    return Math.max(5, Math.round(base*(1 - PRICE_VARIANCE + Math.random()*2*PRICE_VARIANCE)/5)*5);
}
function cardPrice(card,vary = true) {
    let base = CARD_PRICES[cardRarityOf(card.name ?? card)];
    return vary ? varyPrice(base) : base;
}
function relicPrice(name,vary = true) {
    let base = RELIC_PRICES[relics[name]?.rarity] ?? RELIC_PRICES[3];
    return vary ? varyPrice(base) : base;
}
// -- SHOPS (Phase 5) --
// 5 card slots + 3 relic slots, nothing twice. One reroll per shop for SHOP_REROLL_COST (unsold slots only).
// Card removal in every shop: REMOVAL_BASE_COST, +REMOVAL_STEP per removal this run.
const SHOP_CARD_SLOTS = 5;
const SHOP_REROLL_COST = 50;
const REMOVAL_BASE_COST = 75;
const REMOVAL_STEP = 25;
const INSATIABLE_REROLLS = 5;
var shopOffers = {}; // slot element id -> the card copy it offers
var shopData = {};
var shopRerollAt = null; // the location index where this shop's reroll was used
const SHOP_RELIC_SLOTS = 3;
function shopCardSlots() {
    return [...document.querySelectorAll(".asp-main.asp-card")];
}
/**
 * Builds n slots in the shop window (kind "card" -> #asp-1-flex, "relic" -> #asp-2-flex), like specials do:
 * each event decides how many it shows with `slots` in its special data (cards default 5, relics 3).
 * Ids stay shop-card-<i>-main / -tag (and shop-relic-...), so the rest of the shop code is unchanged.
 */
function buildShopSlots(kind,n) {
    let box = byId(kind == "card" ? "asp-1-flex" : "asp-2-flex");
    if (!box) return [];
    box.innerHTML = "";
    let made = [];
    for (let i = 1; i <= n; i++) {
        let id = `shop-${kind}-${i}`;
        let slot = document.createElement("div");
        slot.id = id;
        slot.className = "asp-1";
        slot.innerHTML = `<div id="${id}-main" class="asp-main asp-${kind}"></div><div id="${id}-tag" class="asp-tag"></div>`;
        let main = slot.firstElementChild;
        main.addEventListener("click",() => onShopSlotClick(main));
        box.appendChild(slot);
        made.push(main);
    }
    return made;
}
function setShopCardSlots(n) {
    buildShopSlots("card",n);
}
function canPay(cost) {
    return p1.coins >= cost || startmod == "greg"; // Greg can go into debt
}
function markSold(element) {
    element.setAttribute("data-sold","1");
    element.removeAttribute("data-card");
    element.removeAttribute("data-relic");
    let tag = byId(element.id.replace("-main","-tag"));
    if (tag) tag.innerHTML = "SOLD";
    element.classList.add("sold");
}
function buyShopCard(element) {
    let card = shopOffers[element.id];
    if (!card || element.hasAttribute("data-sold")) return false;
    if (ownsUnique(card.name)) return false; // one copy only, and nothing is charged
    let cost = Number(element.getAttribute("data-cost"));
    if (!canPay(cost)) return false;
    p1.coins -= cost;
    addToDeck("p1",structuredClone(card),["setcard"]); // exactly the version you saw
    markSold(element);
    updateAdventureScreen();
    return true;
}
function buyShopRelic(element) {
    let relic = element.getAttribute("data-relic");
    if (!relic || element.hasAttribute("data-sold") || Object.hasOwn(p1.relics,relic)) return false;
    let cost = Number(element.getAttribute("data-cost"));
    if (!canPay(cost)) return false;
    p1.coins -= cost;
    addRelic("p1",relic);
    markSold(element);
    updateAdventureScreen();
    return true;
}
function fillShopRelicSlot(element,data,picked) {
    element.classList.remove("hide","sold");
    element.removeAttribute("data-sold");
    element.style.border = "";
    let tempLootTable = "standard";
    if (tryAccess(data,"relicloottable") && Object.hasOwn(relicLootTables,tryAccess(data,"relicloottable"))) {
        tempLootTable = data.relicloottable;
    }
    let relicName = relicPick(tempLootTable,false,picked);
    if (!relicName) { element.classList.add("hide"); element.removeAttribute("data-relic"); return; } // you own everything in this pool
    picked.push(relicName);
    let relic = structuredClone(relics[relicName]);
    element.setAttribute('data-relic',relic.name);
    let cost = relicPrice(relic.name); // Phase 5: by rarity tier, ±10%
    element.setAttribute("data-cost",cost);
    byId(element.getAttribute("id").replace("-main","-tag")).innerHTML = `${RARITY_NAMES[relic.rarity] ?? ""} · ${cost} Coda Coins`;
    displayRelic(element,relic);
}
// -- BOSS RELIC CHOICE (Phase 5) --
var relicChosenAt = null; // location index where the boss relic was taken
/** A free relic slot: `include` (a boss's signature relic) if given and not owned, otherwise a pick from the table. */
function fillChoiceRelicSlot(element,data,picked,include = null) {
    element.classList.remove("hide","sold");
    element.style.border = "";
    let name = include && !Object.hasOwn(p1.relics,include) && !picked.includes(include) ? include : relicPick(tryAccess(data,"relicloottable","boss"),false,picked);
    if (!name) { element.classList.add("hide"); element.removeAttribute("data-relic"); return; }
    picked.push(name);
    element.setAttribute("data-relic",name);
    element.removeAttribute("data-cost");
    byId(element.id.replace("-main","-tag")).innerHTML = `${RARITY_NAMES[relics[name].rarity] ?? ""} · Free`;
    displayRelic(element,structuredClone(relics[name]));
}
function takeChoiceRelic(element) {
    if (relicChosenAt == curlocationindex) return false; // one per boss
    let name = element.getAttribute("data-relic");
    if (!name || Object.hasOwn(p1.relics,name)) return false;
    addRelic("p1",name);
    relicChosenAt = curlocationindex;
    document.querySelectorAll(".asp-main.asp-relic").forEach((el) => {
        if (el == element) { byId(el.id.replace("-main","-tag")).innerHTML = "Taken"; el.style.border = "7px solid black"; }
        else el.classList.add("sold");
    });
    updateAdventureScreen();
    return true;
}
function showShopReroll() {
    let btn = byId("reroll");
    btn.innerHTML = `Reroll shop (${SHOP_REROLL_COST} coda coins)`;
    btn.style.display = shopRerollAt == curlocationindex ? "none" : "block";
}
/** One reroll per shop: new cards/relics in the slots you didn't buy. */
function rerollShop() {
    if (shopRerollAt == curlocationindex) return false;
    if (!canPay(SHOP_REROLL_COST)) return false;
    p1.coins -= SHOP_REROLL_COST;
    shopRerollAt = curlocationindex;
    unlockCounters.total_rerolls += 1;
    if (unlockCounters.total_rerolls >= INSATIABLE_REROLLS) addUnlock("a2");
    let cardsKept = shopCardSlots().filter((el) => el.hasAttribute("data-sold")).map((el) => shopOffers[el.id]?.name).filter(Boolean);
    let relicsKept = [...document.querySelectorAll(".asp-main.asp-relic")].filter((el) => el.hasAttribute("data-sold")).map((el) => el.getAttribute("data-relic")).filter(Boolean);
    if (Object.hasOwn(curspecials,"buycard")) {
        let picked = [...cardsKept];
        shopCardSlots().filter((el) => !el.hasAttribute("data-sold")).forEach((el) => fillShopCardSlot(el,curspecials.buycard,picked));
    }
    if (Object.hasOwn(curspecials,"buyrelic")) {
        let picked = [...relicsKept];
        [...document.querySelectorAll(".asp-main.asp-relic")].filter((el) => !el.hasAttribute("data-sold")).forEach((el) => fillShopRelicSlot(el,curspecials.buyrelic,picked));
    }
    showShopReroll();
    updateAdventureScreen();
    return true;
}
function removalCost() {
    return REMOVAL_BASE_COST + REMOVAL_STEP*(p1.removals ?? 0);
}
function canRemove(key) {
    let card = p1.deck[key];
    return card && Object.keys(p1.deck).length > 1 && card.name != DINO;
}
function removeFromDeckForCoins(key) {
    let cost = removalCost();
    if (!canRemove(key)) { invspecial.innerHTML = Object.keys(p1.deck).length <= 1 ? "ONLY ONE CARD LEFT" : "THIS CARD CAN'T BE REMOVED"; return false; }
    if (!canPay(cost)) { invspecial.innerHTML = `INSUFFICIENT FUNDS, NEED ${cost}`; return false; }
    p1.coins -= cost;
    p1.removals = (p1.removals ?? 0) + 1;
    let name = p1.deck[key].formal;
    delete p1.deck[key];
    invspecial.innerHTML = `${name} REMOVED (${cost} coins). Next removal: ${removalCost()}.`;
    refreshShopServices();
    updateAdventureScreen();
    return true;
}
/** Shop upgrade (Phase 5): the card's next upgrade (or a choice, if it forks) at its listed cost + SHOP_UPGRADE_MARKUP. */
const SHOP_UPGRADE_MARKUP = 30;
function upgradeForCoins(key) {
    return offerUpgrade(p1.deck[key],(node) => node.cost + SHOP_UPGRADE_MARKUP,payShop);
}
/** The shop's backpack services/** The shop's backpack services, as option cards next to "Open Shop" (click one, then click a card in your backpack). */
function addShopServices() {
    byId("shop-services")?.remove(); // never twice
    let wrap = specialEvent.createWrapper("shopservices");
    wrap.id = "shop-services";
    refreshShopServices(wrap);
}
function refreshShopServices(wrap = byId("shop-services")) {
    if (!wrap) return;
    wrap.innerHTML = "";
    let up = specialEvent.addOption(`<h2>Upgrade a Card</h2><p>Click a card in your backpack: its next upgrade, for its upgrade price + ${SHOP_UPGRADE_MARKUP}.</p>`,"shopupgrade","focus-special",wrap);
    let rm = specialEvent.addOption(`<h2>Remove a Card</h2><p>Click a card in your backpack to remove it for ${removalCost()} coins (+${REMOVAL_STEP} each time).</p>`,"shopremove","focus-special",wrap);
    [up,rm].forEach((o) => o.classList.toggle("focused", focusedSpecial == o.getAttribute("data-choice")));
}
/** Fills one shop card slot (Phase 5): a fresh copy, rolled stats, price. `picked` = names already in this shop. */
function fillShopCardSlot(element,data,picked) {
    let tempLootTable = "standard";
    if (tryAccess(data,"cardloottable") && Object.hasOwn(cardLootTables,tryAccess(data,"cardloottable"))) {
        tempLootTable = data.cardloottable;
    }
    // its own copy: the stat rolls below used to change the shared shopcards template for the rest of the run
    let card = structuredClone(shopcards[lootPick(tempLootTable,picked)]);
    picked.push(card.name); // nothing twice in one shop
    let chance = randNum(1,10);
    if (chance >= 6) { // 50% chance of getting stat buff
        let chance2 = randNum(1,10);
        if (chance2 > 0) { // guaranteed to increase stats by 1-1.4x
            if (Object.hasOwn(card,"atk")) {
                card.atk *= randNum(10,14)/10;
                card.atk = Math.round(card.atk);
            }
            if (Object.hasOwn(card,"heal")) {
                card.heal *= randNum(10,14)/10;
                card.heal = Math.round(card.heal);
            }
        } 
        if (chance2 > 4) { // 60% chance of decreasing cooldown from 1-2
            let prevcool = card.cool;
            card.cool -= randNum(1,2);
            if (card.cool < 1 && prevcool != 0) {
                card.cool = 1;
            }
            card.hp *= randNum(10,14)/10; // further applies buff
            card.hp = Math.round(card.hp);
        }
        if (chance2 > 7) { // 30% chance of decreasing mana use
            let prevuse = card.manause;
            if (card.manause >= 1) {
                card.manause -= randNum(1,3)/2;
            }
            // ensures manause stays above 0.5 (cannot make below)
            if (prevuse >= 0.5 && card.manause < 0.5) {
                card.manause = 0.5;
            }
        }
    }
    //element.innerHTML = `<h2>${card.formal}</h2>`;
    element.setAttribute("data-card",card.name);
    let cost = cardPrice(card); // Phase 5: by rarity tier, ±10%
    element.setAttribute("data-cost",cost);
    
    byId(element.getAttribute("id").replace("-main","-tag")).innerHTML = `${RARITY_NAMES[cardRarityOf(card.name)]} · ${cost} Coda Coins`;
    displayCard(element,card);
    shopOffers[element.id] = card;
    element.removeAttribute("data-sold");
    element.classList.remove("sold");
    element.style.border = "";
    byId(element.id+"-cardwrapper") && (byId(element.id+"-cardwrapper").style.border = "");
}
// -- UPGRADE PATHS (Phase 5) --
// card.upgrades is either the classic list {1: …, 2: …} (each number requires the one before) or named upgrades with
// optional `requires` (key or list) and `excludes` (key or list), for cards that fork. card.level = upgrades taken;
// card.upgradesTaken = which. The default path (?level=N) is the first available upgrade in listed order at each step.
function upgradeKeys(card) {
    return Object.keys(card?.upgrades ?? {});
}
function asList(v) {
    return v == null ? [] : [].concat(v).map(String);
}
function upgradeRequires(card,key) {
    let node = card.upgrades[key];
    if (node.requires != null) return asList(node.requires);
    let n = Number(key);
    return Number.isInteger(n) && n > 1 && Object.hasOwn(card.upgrades,String(n-1)) ? [String(n-1)] : [];
}
/** Upgrades this card has taken (older cards only stored a level: rebuilt along the default path). */
function upgradesTaken(card) {
    if (!card.upgradesTaken) {
        let taken = [];
        for (let i = 0; i < (card.level ?? 0); i++) {
            let next = upgradeKeys(card).find((k) => !taken.includes(k) && isAvailable(card,k,taken));
            if (!next) break;
            taken.push(next);
        }
        card.upgradesTaken = taken;
    }
    return card.upgradesTaken;
}
function isAvailable(card,key,taken = upgradesTaken(card)) {
    if (taken.includes(key)) return false;
    let node = card.upgrades[key];
    if (!upgradeRequires(card,key).every((r) => taken.includes(r))) return false;
    if (asList(node.excludes).some((x) => taken.includes(x))) return false;
    if (taken.some((t) => asList(card.upgrades[t]?.excludes).includes(key))) return false; // excluded by something you took
    return true;
}
/** True if a branch you already took rules this upgrade out (for display). */
function isLockedOut(card,key) {
    let taken = upgradesTaken(card);
    return asList(card.upgrades[key].excludes).some((x) => taken.includes(x)) || taken.some((t) => asList(card.upgrades[t]?.excludes).includes(key));
}
function availableUpgrades(card) {
    return upgradeKeys(card).filter((k) => isAvailable(card,k));
}
function hasUpgrade(card,key) {
    return upgradesTaken(card).includes(String(key));
}
/** Takes one upgrade: its stat changes, level +1. */
function takeUpgrade(card,key) {
    let node = card.upgrades[key];
    upgradesTaken(card).push(String(key));
    card.level = card.upgradesTaken.length;
    (node.stats ?? []).forEach(([attr,value]) => card[attr] = lib.enhUpgrade(card[attr],value));
    return node;
}
/** ?level=N: N upgrades along the default path. */
function levelUpDefault(card,levels) {
    if (!card.upgrades) return card;
    upgradesTaken(card);
    for (let i = 0; i < Number(levels); i++) {
        let next = availableUpgrades(card)[0];
        if (!next) break;
        takeUpgrade(card,next);
    }
    return card;
}
/** ?upgrades=a,b: these exact upgrades, in order (skips any that aren't available). */
function takeUpgradeList(card,list) {
    if (!card.upgrades) return card;
    upgradesTaken(card);
    String(list).split(",").map((k) => k.trim()).forEach((k) => { if (card.upgrades[k] && isAvailable(card,k)) takeUpgrade(card,k); });
    return card;
}
/**
 * Upgrading from the backpack (Uncle Rictor, Jamodar, the pedestal, shops). One available upgrade: bought straight away.
 * Several (a fork): a chooser appears in the backpack message line. price(node) -> cost; pay(cost) -> true if paid.
 */
function offerUpgrade(card,price,pay,onDone) {
    if (!card?.upgrades || upgradeKeys(card).length == 0) { invspecial.innerHTML = "THIS CARD HAS NO UPGRADES"; return false; }
    let options = availableUpgrades(card);
    if (options.length == 0) { invspecial.innerHTML = "CARD IS AT MAX LEVEL"; return false; }
    let buy = (key) => {
        let node = card.upgrades[key];
        let cost = price(node);
        if (!pay(cost)) { invspecial.innerHTML = `INSUFFICIENT FUNDS, NEED ${cost}`; return false; }
        takeUpgrade(card,key);
        invspecial.innerHTML = `${card.formal} UPGRADED: ${node.name ?? "Level "+card.level}${cost ? ` (${cost} coins)` : ""}`;
        onDone?.(node);
        updateAdventureScreen();
        return true;
    };
    if (options.length == 1) return buy(options[0]);
    invspecial.innerHTML = `Choose an upgrade for ${card.formal}: ` + options.map((k) =>
        `<button type="button" class="upgrade-pick" data-key="${k}" title="${(card.upgrades[k].desc ?? "").replace(/"/g,"&quot;")}">${card.upgrades[k].name ?? k} (${price(card.upgrades[k])})</button>`).join(" ");
    invspecial.querySelectorAll(".upgrade-pick").forEach((b) => b.addEventListener("click",() => buy(b.getAttribute("data-key"))));
    return "choosing";
}
function payStrict(cost) {
    if (p1.coins < cost) return false;
    p1.coins -= cost;
    return true;
}
function payShop(cost) {
    if (!canPay(cost)) return false; // Greg may go into debt
    p1.coins -= cost;
    return true;
}
// -- UNIQUE RELICS (Phase 5) --
/**
 * A weighted relic pick that leaves out relics you own (and names in `exclude`). null if nothing is left.
 * Relic tables are INVERSE weights: a higher number is rarer (the beans at 7-10 are the rarest). The inverse base is
 * the table's highest weight + 1 so every chance stays positive (shops used plain weights, which made beans the most
 * common relics; the old fixed base of 6 made the beans' weights negative).
 */
function relicPick(tableName,_unused = null,exclude = []) {
    let table = relicLootTables[tableName] ?? relicLootTables.standard;
    let filtered = {};
    Object.keys(table).forEach((k) => {
        if (!Object.hasOwn(p1.relics,k) && !exclude.includes(k) && relics[k]) filtered[k] = table[k];
    });
    if (Object.keys(filtered).length == 0) return null;
    let base = Math.max(...Object.values(table)) + 1;
    return lib.weight(filtered,base);
}
// -- UNIQUE + LOOT (Phase 4.14c) --
/** True if `name` is a Unique card and p1 already has it in their deck. */
function ownsUnique(name) {
    let def = cards[name];
    return !!def?.unique && Object.values(p1.deck).some((c) => c.name == name);
}
/** A weighted pick from a card loot table, leaving out Unique cards you own (and any names in `exclude`). */
function lootPick(tableName,exclude = []) {
    let table = cardLootTables[tableName] ?? cardLootTables.standard;
    let filtered = {};
    Object.keys(table).forEach((k) => {
        if (!ownsUnique(k) && !exclude.includes(k)) filtered[k] = table[k];
    });
    return lib.weight(Object.keys(filtered).length ? filtered : table);
}
// -- GROWERS (Phase 4.14b) --
// grow: {atk, hp, max}: at the start of its side's turn the card gains atk and max hp (healed too), up to max times. Kept after attacking.
function growCards(side) {
    grid(side).forEach((c) => {
        if (!c.grow || (c.growth ?? 0) >= c.grow.max) return;
        c.growth = (c.growth ?? 0) + 1;
        addStatMod(c,"atk",{add: c.grow.atk, source: "grow"});
        growHp(c,c.grow.hp);
    });
}
// -- REACH, TAUNT, CENTER SPLASH (Phase 4.14) --
// reach "pierce": hits its target and the card behind it, so it can't target the last card, unless it's the only one (default: front-most valid).
// reach "backhalf": only the back half of the line (default: the last card). Positions count non-action cards only.
const REACH_TEXT = {pierce: "not the last card", backhalf: "back half only"};
function reachPool(side) {
    return grid(side).filter((c) => c.type != "Action" && targetable(c,"Attack"));
}
function reachTargets(card,side) {
    let line = reachPool(side);
    if (card.reach == "pierce") return line.length == 1 ? line : line.slice(0,-1); // a lone card is fair game (nothing to pierce into)
    if (card.reach == "backhalf") return line.slice(Math.floor(line.length/2));
    return line;
}
function reachDefault(card,side) {
    let valid = reachTargets(card,side);
    if (valid.length == 0) return null;
    if (card.reach == "backhalf") return valid[valid.length-1];
    return valid.find((c) => c.taunt) ?? valid.find((c) => c.exposed) ?? valid[0];
}
/** Mortar splash share: 60% at the exact middle of the line, down to 25% at the ends. */
function centerSplashPct(i,len) {
    let mid = (len-1)/2;
    let centrality = mid == 0 ? 1 : 1 - Math.abs(i-mid)/mid;
    return 0.25 + 0.35*centrality;
}
/** Hovering one of your reach cards outlines the enemy cards it can hit. */
function showReach(card,on) {
    let valid = on ? reachTargets(card,"p2") : [];
    grid("p2").forEach((c,i) => byId("o"+(i+1))?.classList.toggle("reach-target",valid.includes(c)));
}
// -- DEFENSIVE KEYWORDS (Phase 4.11) --
// Card stats, on either side. They act in damageCard, so every hit from a card counts (main, splash, bash, pierce, overflow);
// direct hp damage (burn, poison, bleed, Tesla's zap) ignores them.
// armor N: each hit loses N (can reach 0). shield N: the first N hits each round are blocked. thorns N: an attacker takes N.
function shieldLeft(card) {
    return card.shieldLeft ?? card.shield ?? 0;
}
/** Damage a hit of `damage` would do to `card` after its armor and shield (for the enemy AI). */
function hitAfterKeywords(card,damage) {
    if (shieldLeft(card) > 0) return 0;
    return Math.max(0, damage - (card.armor ?? 0));
}
/** Thorns: the attacking card takes the target's thorns as direct damage. */
function applyThorns(attacker,attacked,attackerSide) {
    if (!attacked.thorns || !grid(attackerSide).includes(attacker)) return;
    attacker.hp -= attacked.thorns;
    let el = byId((attackerSide == "p1" ? "c" : "o")+(grid(attackerSide).indexOf(attacker)+1));
    if (el) indicators(getPosition(el),`-${attacked.thorns}`,"damage");
}
// -- SWAPPING (Phase 4.3) --
const SWAP_COST = 1;
/** Swaps two cards on a side's grid for SWAP_COST mana. Both can't act until that side's next turn. */
function swapCards(player,a,b) {
    let plr = Game[player];
    if (!a || !b || a == b) return false;
    if (plr.mana < SWAP_COST) {
        showEventText(`Swapping costs ${SWAP_COST} mana!`,"danger");
        return false;
    }
    let cards = grid(player);
    let ia = cards.indexOf(a);
    let ib = cards.indexOf(b);
    if (ia < 0 || ib < 0) return false;
    cards[ia] = b;
    cards[ib] = a;
    advanceOff = true; // swapping never triggers Advance (it would be farmable with mana)
    setGridOrder(player,cards);
    advanceOff = false;
    plr.mana -= SWAP_COST;
    a.moved = true;
    b.moved = true;
    return true;
}
function clearGrid(player) {
    Game[player].inventory = {};
    Game[player].order = [];
}
/**
 * The only place a grid card dies. Handles the guarded revive, Diamond Foil's 1/4 chance to lose
 * the card from the deck, and the flagship custom mode. Attacker-specific on-kill effects
 * (Soul Keeper, Bloodstained Spear) stay in damageCard because they need the attacking card.
 * @param {"p1" | "p2"} owner whose card died
 * @returns {Boolean} true if the card was removed, false if it was revived
 */
function killCard(card,owner) {
    let plr = Game[owner];
    if (card.cardmods?.includes("diamondfoil") && randNum(1,4) == 4 && card.name != DINO) {
        // diamond foil cards have 1/4 chance of getting deleted after dying
        delete plr.deck[card.source];
    }
    if (tryAccess(card.effects,"guarded") != false) {
        delete card.effects["guarded"];
        card.hp = 30;
        return false;
    }
    if (owner == "p1" && runRelicHooks("onCardDeath",card).includes(true)) return false; // R-14: e.g. Grandfather Oak
    removeFromGrid(owner,card);
    if (owner == "p1" && card.name == DINO) dinoDied();
    if (currentmode == "Custom" && customtype == "flagship" && owner == "p1") {
        plr.health = -100;
    }
    return true;
}
/**
 * Attacker's strength, then defender's block and defense. Shared by card hits (damageCard) and direct hits on a player.
 * Uses up block and the defense charge as a side effect.
 * @returns {Number} damage left after mitigation
 */
function applyMitigation(user,opponent,damage) {
    if (arrHas(Object.keys(user.effects),"strength")) {
        let key = arrFirst(Object.keys(user.effects),"strength");
        let effect = user.effects[key].attr;
        let mult = effect.multiplier;
        damage *= (100+mult)/100;
        damage = Math.round(damage);
    }
    if (arrHas(Object.keys(opponent.effects),"block")) {
        let key = arrFirst(Object.keys(opponent.effects),"block");
        let effect = opponent.effects[key].attr;
        let block = effect.block;
        let damage_diff = damage;
        effect.block -= damage;
        damage -= block;
        if (damage <= 0) {
            damage = 0;
        }
        damage_diff -= damage;
        showEventText(`${damage_diff} damage blocked!`,"block");
        if (effect.block <= 0) {
            delete opponent.effects[key];
        }
    }
    if (arrHas(Object.keys(opponent.effects),"defense")) {
        let key = arrFirst(Object.keys(opponent.effects),"defense");
        let effect = opponent.effects[key].attr;
        let mult = effect.multiplier;
        let defended = effect.defended;
        if (!defended) {
            effect.defended = true;
            damage = 0;
            showEventText("ATTACK DEFENDED!","block");
        } else {
            damage *= (100-mult)/100;
            damage = Math.round(damage);
        }
    }
    return damage;
}
/**
 * 
 * @param {Card} card The card that deals damage
 * @param {Card} attacked The card that is attacked
 * @param {Number} damage The damage dealt
 * @param {"p1" | "p2"} stropp The player who was the victim
 * @param {"p1" | "p2"} strmain The player who dealt the damage
 * @param {{overflow?: Boolean}} opts overflow: this is a main hit, so a card with `overflow` carries its excess (Phase 4.10)
 */
function damageCard(card,attacked,damage,stropp,strmain,opts = {}) {
    console.log(attacked,"hi");
    if (attacked == null || attacked == undefined) {
        return false;
    }
    let user = Game[strmain];
    let opponent = Game[stropp];
    if (tryAccess(Game,stropp) == false) {
        return false;
    }
    let predamagehp = attacked.hp;
    if (card.sound != undefined) {
        playAudio("sounds/"+card.sound);
    } else {
        playAudio("sounds/sword.mp3");
    }
    if (shieldLeft(attacked) > 0 && damage > 0) {
        attacked.shieldLeft = shieldLeft(attacked) - 1;
        showEventText(`${attacked.formal}'s shield blocked the hit!`,"block");
        applyThorns(card,attacked,strmain);
        update();
        return 0;
    }
    if (Object.hasOwn(card.effects,"predicted")) {
        // parried: the hit is undone and the attacker takes s × damage (used to crash: arrFirst on an object)
        let pattr = card.effects.predicted.attr;
        attacked.hp += damage;
        card.hp -= Math.round(pattr.s*damage);
        if (pattr.healOnParry && pattr.parrier) {
            let parrier = objectToArray(Game[stropp].inventory).find((c) => c.uid == pattr.parrier);
            if (parrier) heal(parrier,pattr.healOnParry,stropp);
        }
        showEventText("Parried!","block");
    }
    if (attacked.name == "rottenglob" && Object.hasOwn(card.effects,"poison")) {
        attacked.hp += damage*2;
    }
    let isProtector = (c) => c.name == "etherealguardian" || c.name == "juggernaut";
    if (tryAccess(Game,stropp) != false && grid(stropp).some(isProtector) && Object.keys(tryAccess(opponent,"relics",{})).includes("divineshield")) {
        let protector = grid(stropp).filter((c) => c != attacked && isProtector(c)).pop();
        if (protector) {
            protector.hp -= damage;
            if (protector.hp <= 0) {
                attacked.hp += damage/2;
            } 
            damage = 0;
            showEventText("Divine Shield - Damage Redirected!","block");
        }
        
    }
    console.log(user.effects);
    // PLAYER EFFECT INTERVENTION
    damage = applyMitigation(user,opponent,damage);
    // G4: brittle = +25% damage taken per scale
    if (tryAccess(attacked.effects,"brittle")) {
        damage = Math.round(damage*(1+0.25*attacked.effects.brittle.attr.s));
    }
    if (attacked.armor && damage > 0) {
        damage = Math.max(0, damage - attacked.armor);
    }
    // CARD INTERVENTIONS
    if (grid(stropp).some((c) => c.name == "beartrap")) {
        let positions = [-1,1,-4,4]; // behind, front, up, down
        let pos = grid(stropp).indexOf(attacked);
        positions.forEach((p) => {
            if (grid(stropp)[pos+p] != undefined) {
                let chosen = grid(stropp)[pos+p];
                if (chosen.name == "beartrap" && chosen.activated == true) {
                    chosen.coolleft = chosen.cool;
                    chosen.activated = false;
                    chosen.activating = false;
                    damage /= 2;
                    damage = Math.round(damage);
                    damageCard(chosen,card,chosen.atk,strmain,stropp);
                    addEffect(card,"bleeding",{s:chosen.stat,t:2},true,{s:chosen.stat});
                    addEffect(card,"stunned",{s:1,t:1},true,{t:1});
                }
            }
        });
    }
    let hpBeforeHit = attacked.hp;
    attacked.hp -= damage;
    applyThorns(card,attacked,strmain);
    let index = grid(stropp).indexOf(attacked)+1;
    let starter = stropp == "p1" ? "c" : "o";
    indicators(getPosition(byId(starter+index)),`-${damage}`,"damage");
    let endDamage = predamagehp-Math.max(attacked.hp,0);
    // only the hit that takes the card from alive to dead runs on-kill effects
    // (extra hits like Double Strike can land on a card that already died this attack)
    if (attacked.hp <= 0 && predamagehp > 0) {
        if (card.name == "soulkeeper") {
            card.killcount += 1;
            user.mana += 0.5;
            user.mana = Number(user.mana.toFixed(1));
            if (card.hp < 75+card.stat*5) {
                growHp(card,Math.round(card.stat*2.3)); // 7
            }
            if (user.health < user.maxhealth-25) {
                user.health += card.stat; // 3
            }
            if (card.atk < 55+card.stat*5) {
                addStatMod(card,"atk",{add:Math.round(card.stat*1.3),source:"soulkeeper"}); // 4
            }
            if (card.killcount % 5 == 0 && card.level >= 1) {
                addEffect(card,"camouflaged",{s:1,t:2});

            }
            if (card.level >= 2 && card.killcount > 10 && (card.killcount-10) % 4 == 0) {
                summonCapped(strmain,"soul",["ignoreReload","query?keeper="]);
            }
        }
        if (attacked.name == "spearman") {
            if (countCards(opponent.inventory,"bloodstainedspear") >= 1) {
                countCards(opponent.inventory,"spearman",true).forEach((x) => {
                    let y = getFirstWithValue(grid(stropp),"name","bloodstainedspear",true).stat;
                    growHp(x,y);
                    addStatMod(x,"atk",{add:y,source:"bloodstainedspear"});
                })
                if (getFirstWithValue(grid(stropp),"name","bloodstainedspear",true).level >= 1) {
                    countCards(opponent.inventory,"bloodstainedspear",true).forEach((x) => {
                        growHp(x,x.stat*3);
                    drawCard(stropp,true,"wrath",["ignoreReload"]);
                    });
                }
                
            } 
        }
        let pos = grid(stropp).indexOf(attacked);
        killCard(attacked,stropp);
        if (opts.overflow) overflowDamage(card,attacked,damage - Math.max(hpBeforeHit,0),pos,stropp,strmain);
    } else if (attacked.hp > 0) {
        if (user == p1 && Object.hasOwn(p1.relics,"morningglory") && turns == 0) {
            p1.health -= 15;
            if (p1.health < 0) {
                p1.health = 0;
            }
        }
    }
    update();
    return endDamage;
}
/**
 * Overflow (Phase 4.10): a card with `overflow` that kills with its main hit carries the excess damage
 * to the next targetable non-action card behind the victim. Carries once; never reaches the player.
 * The carried hit goes through damageCard (block/defense apply again, kills count), without on-hit effects.
 * @param {Number} pos the victim's grid index before it died
 */
function overflowDamage(card,victim,extra,pos,stropp,strmain) {
    if (!card.overflow || extra <= 0 || pos < 0) return;
    if (grid(stropp).includes(victim)) return; // revived (guarded): nothing went through
    let next = grid(stropp).slice(pos).find((c) => targetable(c,"Attack") && c.type != "Action");
    if (!next) return;
    showEventText(`Overflow! ${extra} carries to ${next.formal}`,"critical");
    damageCard(card,next,extra,stropp,strmain);
}
/**
 * Gets the first cards in a player's inventory.
 * @param {Object} pool The object that is the player's inventory. Can be p1.inventory or p2.inventory 
 * @param {Array} arr The array that has the card ids, like [c0,c1,c2]
 * @param {Integer} n The amount of cards selected.
 * @param {Boolean} alwaysArr Whether or not to return array or just return the first card. Generally false.
 * @param {[]} args Any special arguments.
 * @returns The first N cards in pool that are selected from given array.
 * @example getFirstCards(p1.inventory,[c1,c3,c5,c6],3) // -> array containing first, third, and fifth card in player 1's inventory
 */
function getFirstCards(pool,arr=null,n,alwaysArr=false,args=[]) {
    if (arr == null || arr.lenght < 1) {
        arr = [];
        for (let i =0; i < 100; i++) {
            arr.push(1);
        }
    }
    let select;
    if (args.length < 1) {
        select = arr.slice(0,n);
    } else {
        select = arr;
    }
    select = select.map((x) => {
        if (typeof x == "string") {
            return Number(x.replace(/[oc]/,""));
        } else {
            return x;
        }
    });
    let newarr = [];
    for (let c of select) {
        if (typeof c != "number") {
            console.error("Filtered index is not valid: "+c+", array given: "+arr.join(","));
        }
        let chosen = pool[Object.keys(pool)[c-1]];
        if (args.includes('attack') && !targetable(chosen,"Attack")) {
            continue;
        }
        newarr.push(chosen);
    }
    if (alwaysArr && newarr.length == 1) {
        return newarr;
    } else if (!alwaysArr && newarr.length == 1) {
        return newarr[0];
    }
    return newarr;
}
/**
 * Counts number of cards in pool with name
 * @param {Object} pool
 * @param {String} name
 * @param {Boolean} giveArray Determines whether or not to return the cards found or return the number of cards
 * @returns {Integer} The number of cards in pool with name
 */
function countCards(pool,name,giveArray=false) {
    let arr = objectToArray(pool);
    let found = [];
    let count = 0;
    for (let i = 0; i < arr.length; i++) {
        // iterate through all elems in array, try to find where subkey is value
        if (tryAccess(arr[i],"name") == name) {
            count++;
            if (giveArray) {
                found.push(arr[i]);
            }
        }
    }
    if (giveArray) {
        return found;
    }
    return count;
}
function idsToCard(pool,ids) {
    let arr = [];
    arr = ids.map((id) => {
        return pool[Object.keys(pool)[Number(id.replace(/[oc]/,""))-1]];
    });
    return arr;
}
/**
 * 
 * @param {HTMLBodyElement} element element for card
 * @param {Boolean} opp whether or not user is opponent.
 * @param {Number} index index of card/element
 * @param {Card} select selected card to use
 * @param {"p1" | "p2"} selectp selected player for used card
 * @var user - the user's object variable
 * @var opponent - the opponent's object variable
 * @var findex - the index of the selected card
 * @returns 
 */
/** Uses a card. One board redraw at the end, however many hits the card causes. */
function useCard(...args) {
    return batchRender(() => {
        let result = useCardNow(...args);
        ["p1","p2"].forEach((side) => grid(side).forEach((c) => clearStatMods(c,(m) => m.source == "shift" || m.source == "wardrum")));
        return result;
    });
}
function useCardNow(element = null,opp = null,index = null,select = null,selectp) {
    let id;
    let fid;
    let findex; // first index, the index of the first selected card (if given, defaults to card 1)
    let fmain;
    let fattacked;
    let selected;
    let opponent;
    let user;
    let stropp;
    let strmain;
    let selectMain = [];
    let selectOpp = []; 
    // if there is an element, get the id and get the index then get the card
    if (element != null) {
        id = element.getAttribute("id");
        index = Number(id.replace("c",""))-1;
    } else {
        if (index != null) {
            element = document.getElementById("o"+(index+1));
            id = element.getAttribute("id");
        }
        
    }
    // apply variables to determine opponent, player, text, etcc
    if (opp == true) {
        opponent = p1;
        user = p2;
        stropp = "p1";
        strmain = "p2";
        if (select != null) { // if a selected card to attack is given, then it will handle it here. 
            selected = Game[selectp].inventory[select];
            fmain = selectp;
            findex = index;
        }/* else {
            selected = opponent.inventory[Object.keys(opponent.inventory)[0]];
        }*/
        /*
        selectMain = selectedCards.filter(x => x.includes("o"));
        selectOpp = selectedCards.filter(x => x.includes("c"));
        if (selectOpp.length > 0) {
            selected = opponent.inventory[Object.keys(opponent.inventory)[Number(selectOpp[0].replace("c",""))]];
        } else {
            selected = opponent.inventory[Object.keys(opponent.inventory)[0]];
        }
        if (selectedCards.length > 0) {
            findex = Number(selectedCards[0].replace(/[co]/,""));
        } */
    } else {
        opponent = p2;
        user = p1;
        stropp = "p2";
        strmain = "p1";
        selectMain = selectedCards.filter(x => x.includes("c"));
        selectOpp = selectedCards.filter(x => x.includes("o"));
        if (selectMain.length > 0) {
            // your own selected card (used as the heal target). It used to read the enemy grid, off by one.
            selected = cardAt("p1",Number(selectMain[0].replace("c",""))-1);
        }
        if (select == "plr") {
            selected = "plr"; // targeted heal on yourself (Phase 4.8)
        } else if (select != null) {
            selected = Game.p1.inventory[select] ?? selected; // targeted heal: uid of your card
        }
        /* else {
            selected = opponent.inventory[Object.keys(opponent.inventory)[0]];
        }*/
        if (selectedCards.length > 0) {
            findex = Number(selectedCards[0].replace(/[co]/,""));
        }
        /*if (focused != null) {
            fid = focused.getAttribute("id");
            if (fid.includes('c')) {
                findex = Number(fid.replace("c",""))-1;
                selected = user.inventory[Object.keys(user.inventory)[findex]];
                if (selected != undefined && selected != null) {
                    fmain = "p1";
                    fattacked = Object.keys(user.inventory)[findex];
                }
                
            } else {
                findex = Number(fid.replace("o",""))-1;
                selected = opponent.inventory[Object.keys(opponent.inventory)[findex]];
                if (selected != undefined && selected != null) {
                    fmain = "p2";
                    fattacked = Object.keys(opponent.inventory)[findex];
                }
                
            }
            
            
        }*/
        
    }
    /*if (getFirstWithValue(selectedCards,"type","Sentinel")) {
        selectedCards.splice(selectedCards.indexOf(getFirstWithValue(selectedCards,"type","Sentinel",false)));
    }*/
    if (Object.keys(user.inventory).length < index+1) {
        return false;
    } else {
        let card = cardAt(strmain,index);
        if (tryAccess(card.effects,"stunned") != false || tryAccess(card.effects,"frozen") != false) {
            return false;
        }
        if (card.moved) {
            if (user == p1) showEventText(`${card.formal} was moved this turn and can't act.`,"danger");
            return false;
        }
        if (user.mana >= card.manause) {
            /// WHEN APPLYING EFFECTS: TO ALLY, DO TURN+1 | TO ENEMY, DO TURN
            if (Object.hasOwn(card,"coolleft") && card.coolleft > 0) {
                if (Object.hasOwn(card,"evadecool")) {

                } else {
                    return false;
                }
            }
            if (tryAccess(card,"activated") || tryAccess(card,"activating")) {
                return false;
            }
            if (card.type == "Attack" && card.reach) {
                // Phase 4.14: a reach card only fires at a valid target (checked before anything is spent)
                let chosen = selectOpp.length > 0 ? getFirstCards(opponent.inventory,selectOpp,1,false) : null;
                let ok = chosen ? reachTargets(card,stropp).includes(chosen) : attackTargets(card,stropp,strmain).length > 0;
                if (!ok) {
                    if (user == p1) showEventText(chosen ? `${card.formal} can't reach that card (${REACH_TEXT[card.reach]}).` : `${card.formal} has no card in reach.`,"danger");
                    return false;
                }
            }
            if (element != null) {
                // add border effect to card
                let wrapper = byId(element.id+"-cardwrapper");
                if (wrapper) wrapper.style.border = "3px solid maroon";
                window.setTimeout(unborder,500,id);
            }
            if (user == p1 && Object.hasOwn(p1.relics,"frostyhorn") && card.name != "froster" && p1.frostyHornTurn != turns) {
                // if you have frosty horn, immediately make froster's cooldown 0
                let chosen;
                for (let i = 0; i < Object.keys(p1.inventory).length; i++) {
                    let card = cardAt("p1",i);
                    if (card.name == "froster" && card.coolleft > 0) {
                        chosen = card;
                        break;
                    }
                }
                if (chosen != null) {
                    chosen.coolleft = 0;
                    p1.frostyHornTurn = turns; // once per turn
                    showEventText("Froster Summoned!","frost");
                }
                
            }
            if (Object.hasOwn(card.effects,"harness")) {
                // the first attribute, scale, determines mana gained
                opponent.mana += card.effects.harness.attr.s;
            }
            if (card.subtypes?.includes("cheesedino")) {
                if (Object.keys(user.deck).includes("sentinel_cheesedino")) {
                    addCharge(user.deck.sentinel_cheesedino,1);
                }
                let gridDino = grid(strmain).find((c) => c.name == "sentinel_cheesedino");
                if (gridDino) {
                    addCharge(gridDino,1);
                }
            }
            if (card.type == "Attack") {
                let shift = shiftBonusAtk(card,strmain); // Phase 4.13: Advance stacks + Rearguard, for every hit of this attack
                if (shift > 0) addStatMod(card,"atk",{add: shift, until: "turn", source: "shift"});
                if (user.warDrum) { // Phase 4.14b: War Drum doubles this whole attack
                    addStatMod(card,"atk",{mult: 2, until: "turn", source: "wardrum"});
                    user.warDrum = false;
                    if (user == p1) showEventText(`War Drum: ${card.formal} hits twice as hard!`,"critical");
                }
                card.advanceStacks = 0;
                let targetUids = attackTargets(card,stropp,strmain);
                let attacked = targetUids[0];
                let extraatk = 0;
                if (user.mods.some(str => str.includes("RedStarMedallion"))) {
                    // deal extra damage with redstarmedallion, equivalent to scale*healthdiff/10
                    let cm = cleanseModifier("Norm",user.mods.filter(str => str.includes("RedStarMedallion"))[0]);
                    let zextra;
                    if (user == p1) {
                        zextra = cm*((p1.maxhealth-p1.health)/10);
                    } else {
                        zextra = cm*((enemies[p2.name].health-p2.health)/10);
                    }
                    extraatk += Math.round(zextra);
                }
                let extracount = 0;
                for (let i = 0; i < card.effects.length; i++) {
                    /*if (card.effects.filter(str => str.includes("ExtraAtk")).length > extracount) {
                        let cm = cleanseModifier("Norm",card.effects.filter(str => str.includes("ExtraAtk"))[extracount]);
                        extraatk += Math.round(card.atk*(cm[0]/100));
                        extracount++;
                    }*/
                }
                if (Object.hasOwn(card.effects,"bubbly")) {
                    // do extra atk and gain extra hp if bubbly
                    let cm = card.effects.bubbly.attr.s;
                    extraatk += Math.round(card.atk*(cm/100));
                    card.hp += Math.round(card.hp*(cm/300));
                }
                
                if (user == p1 && Object.hasOwn(p1.relics,"morningglory") && turns == 0) {
                    extraatk += Math.round(card.atk*p1.relics.morningglory.attr);
                }
                if (user == p1 && Object.hasOwn(p1.relics,"quincyspillar") && card.atk+extraatk < 45) {
                    p1.coins += p1.relics.quincyspillar.attr;
                }
                if (user == p1 && Object.hasOwn(p1.relics,"quincychainsaw") && deathModeLevel > 0) { // once death mode is active
                    extraatk += Math.round(card.atk*(p1.relics.quincychainsaw.attr/100));
                }
                // CARD POWERS THAT ARE NOT OPPONENT CARD-BASED
                if (card.name == "charger") {
                    // +0.5× atk per Energy Capsule on the grid, additive, max +1.5× (it used to multiply per capsule: ×2, ×4, ×8...)
                    let capsules = countCards(user.inventory,"energycapsule",false);
                    extraatk = Math.round(card.atk*Math.min(0.5*capsules,1.5));
                    if (extraatk > 0) {
                        showEventText("Charger Energized!","mana");
                    }
                }
                if (card.name == "turret") {
                    addStatMod(card,"atk",{add:card.stat,source:"turret"});
                }
                if (card.name == "cleaver") {
                    if (attacked != "Opp" && Object.hasOwn(opponent.inventory[attacked].effects,"bleeding")) {
                        extraatk += 2*opponent.inventory[attacked].effects.bleeding.attr.s; // 3.5b: 2× the target's bleed
                    }
                    
                }
                if (card.name == "celestialstriker") {
                    drawCard(stropp,true,"comet",["summon"]);
                }
                if (card.name == "rottenglob") {
                    for (let i =0; i < randNum(2,4); i++) {
                        let chosen = randItem(grid(stropp));
                        addEffect(chosen,"poison",{s:card.poison,t:1});
                    }
                }
                if (card.name == "spiritstaff") {
                    for (let tempCard in user.inventory) {
                        let cardInfo = user.inventory[tempCard];
                        if (cardInfo.name == "soulkeeper" && cardInfo.level >= 2) {
                            summonCapped(strmain,"soul",["ignoreReload"]);
                        }
                    }
                }
                if (card.name == "cultist") {
                    let add = -card.stat; // balance out for own cultist
                    let chosen;
                    for (let i = 0; i < Object.keys(user.inventory).length; i++) { // add 8 extra damage per cultist, undodgeable
                        let tempchosen = cardAt(strmain,i);
                                if (tempchosen.name == "cultist") {
                                    add += card.stat;
                                }
                            }
                            extraatk += add;
                        }
                        if (card.name == "ninja" && card.level >= 1 && Object.hasOwn(card.effects,"camouflaged")) {
                            extraatk += Math.round(card.atk*0.2); // L1: +20% while camouflaged
                        }
                        if (card.name == "corruptedclaw" && randNum(1,100) <= card.stat) {
                            extraatk += card.atk; // stat% chance to crit for 2x
                            showEventText("Critical!","critical");
                        }
                // HANDLE OPP/CARD DAMAGE
                if (attacked == "Opp") {
                    if (card.sound != undefined) {
                        playAudio("sounds/"+card.sound);
                    } else {
                        playAudio("sounds/sword.mp3");
                    }
                    let damage = applyMitigation(user,opponent,card.atk+extraatk);
                    opponent.health -= damage; // used to subtract the raw atk, ignoring block/defense it had just used up
                    if (card.name == "beanbarrage") removeFromGrid(strmain,card); // spent even when it hits the player
                } else {
                    // PRE DAMAGE EFFECTS
                    // get the attacked card
                    let zeattacked = opponent.inventory[attacked];
                    let differentAttack = false; // VARIABLE USED TO DISABLE DEFAULT FIRST SELECTED ATTACK, USED FOR CARDS THAT ATTACK MULTIPLE CARDS
                    
                    if (selectOpp.length > 0) {
                        zeattacked = getFirstCards(opponent.inventory,selectOpp,1,false);
                        attacked = Number(selectOpp[0].replace(/[co]/,""))-1;
                    }
                    console.log(attacked);
                    // heal attacked if current card is confused
                    if (Object.hasOwn(card.effects,"confused")) {
                        zeattacked.hp += card.atk*2;
                    }
                    if (user.mods.some(str => str.includes("FlameTouch"))) {
                        let cm = cleanseModifier("Norm",user.mods.filter(str => str.includes("FlameTouch"))[0]);
                        addEffect(zeattacked,'burning',{s:cm[0],t:cm[1]});
                    }
                    if (user == p1) runRelicHooks("onAttack",card,zeattacked,{stropp, strmain}); // R-14: e.g. Soul Lantern
                    if (tryAccess(user.relics,"feebolumbullets") && tryAccess(card,"subtypes",[]).includes("shoot")) {
                        addEffect(zeattacked,"brittle",{s:1,t:2});
                    }
                    if (card.name == "deadstep") {
                        let steps = 0;
                        differentAttack = true;
                        let dino = grid(strmain).find((c) => c.name == "sentinel_cheesedino");
                        if (dino) {
                            // step back up to stat[0] places (fewer if it reaches the back)
                            let i1 = indexOfCard(strmain,dino);
                            moveCard(strmain,dino,i1+card.stat[0]);
                            steps = indexOfCard(strmain,dino)-i1;
                        }
                        for (let i =0; i < steps; i++) {
                            let firstopp = firstOpp(stropp);
                            if (firstopp != "Opp") {
                                firstopp = opponent.inventory[firstopp];
                                damageCard(card,firstopp,card.atk,stropp,strmain);
                                if (firstopp) {
                                    addEffect(firstopp,"bleeding",{s:card.stat[1],t:1},true,{s:card.stat[1]});
                                }
                            } else {
                                opponent.health -= applyMitigation(user,opponent,card.atk);
                            }
                        }
                        showEventText("Cheese Dino took "+steps+" step(s) back.","critical");
                    }
                    if (card.name == "spiritstaff") {
                        addEffect(zeattacked,"shock",{s:card.shock ?? 1,t:1}); // shock stacks come from `shock` (it used `stat`, the heal value)
                        if (card.level >= 1) {
                            // level one ability allows the card to attack 1 exstra for every soul on board
                            differentAttack = true;
                            getFirstCards(opponent.inventory,selectedCards,Math.min(card.range ?? 1,4),true).forEach((chosen) => {
                                damageCard(card,chosen,card.atk,stropp,strmain);
                            })
                        }
                    }
                    if (card.name == "spearman") { 
                        card.strikeCount = (card.strikeCount ?? 0) + 1;
                        if (card.level >= 1 && card.strikeCount % 3 == 0) {// every 3rd attack hits twice (was a random 1 in 3)
                            showEventText("Double Strike!","critical");
                            damageCard(card,zeattacked,card.atk,stropp,strmain);
                        }
                        if (card.level >= 2) {
                            addEffect(zeattacked,"bleeding",{s:10,t:2}); // 3.5b: bleed 10 for 2 turns (was 5)
                        }
                        if (card.level >= 3) {
                            let count = countCards(user.inventory,"wrath",false);
                            if (count > 0) {
                                addEffect(card,"strength",{s:count*10,t:1},true,{s:count*10});
                            }
                        }
                    }
                    if (user == p1 && Object.hasOwn(p1.relics,"mammothtusk") && card.name == "spearman") {
                        let count = grid("p1").filter((c) => c.name == "spearman").length;
                        if (count < 3) {
                            extraatk -= Math.round(card.atk*0.25); // -25% damage with fewer than 3 spearmen (used to heal the target 30%)
                        } else {
                            damageCard(card,zeattacked,Math.round(card.atk*0.65),stropp,strmain); // +65%, as the relic says (was 50%)
                        }
                    }
                    if (card.name == "cleaver") {
                        addEffect(zeattacked,"bleeding",{s:card.stat,t:2},true,{s:card.stat}); // 3.5b: 2 turns (was 1); stacks (the old call never did)
                    }
                    if (card.name == "beanbarrage") {
                        // Phase 4.14c: atk to each of the first 3 enemy cards (non-action), each hit with Overflow; then it's spent
                        differentAttack = true;
                        reachPool(stropp).slice(0,3).forEach((c) => damageCard(card,c,card.atk+extraatk,stropp,strmain,{overflow: true}));
                        removeFromGrid(strmain,card);
                        showEventText("BEAN BARRAGE!","critical");
                    }
                    if (card.name == "cultistswarm") {
                        // hits the first 3 enemy cards for atk + stat per other cultist on your grid
                        differentAttack = true;
                        let swarmDmg = card.atk + extraatk + card.stat*countCards(user.inventory,"cultist",false);
                        let swarmTargets = grid(stropp).filter((c) => targetable(c,"Attack")).slice(0,3);
                        swarmTargets.forEach((c) => damageCard(card,c,swarmDmg,stropp,strmain));
                    }
                    if (card.name == "cannoneer") {
                        addEffect(zeattacked,"stunned",{s:1,t:2});
                        let attackAmount = 1;
                        let attackMult = 0.4;
                        let superCannon = false;
                        if (card.level >= 1 && randNum(1,2) == 1) { // 1/2 chance of super cannon
                            superCannon = true;
                            attackAmount = 3;
                            attackMult = 0.7;
                            showEventText("Super Cannon Shot!","critical");
                        } 
                        // splash isn't deliberate, so it skips action cards; and it never hits the main target again (it used to: the pool started with it)
                        let attackPool = grid(stropp).filter((c) => c.type != "Action" && c != zeattacked);
                        if (selectOpp.length > 0) {
                            attackPool = getFirstCards(opponent.inventory,selectOpp,attackAmount,true);
                        }
                        for (let i = 0; i < attackAmount; i++) {
                            let chosencard;
                            chosencard = attackPool.shift();
                            damageCard(card,chosencard,Math.round(card.atk*attackMult),stropp,strmain);
                            //chosencard.hp -= Math.round(card.atk*attackMult); // deal attackmult% of damage
                            // 3.5b: splash hits don't stun (only the main target is stunned)
                        }
                    }
                    if (card.name == "bandit") {
                        // 3.5b: steals a fixed `stat` mana (2, +1 per level) instead of a random 20-60%
                        let managain = Math.max(0, Math.min(card.stat, opponent.mana));
                        user.mana += managain;
                        opponent.mana -= managain;
                        let starter = strmain == "p1" ? "c" : "o";
                        let elem_id = starter+(grid(strmain).indexOf(card)+1);
                        indicators(getPosition(byId(elem_id)),`+${Math.round(managain)}`,"mana");
                    }
                    if (card.name == "corruptedclaw") {
                        addEffect(zeattacked,"poison",{s:card.poison,t:4},true,{s:Math.round(card.poison/2),t:1});
                        // card's stat is the poison given
                    }
                    
                    if (zeattacked.name == "sandstorm") {
                        addEffect(card,"poison",{s:zeattacked.poison,t:2},true,{s:zeattacked.poison,t:2}); // full poison value (was poison/5)
                        // worsen opponent's poison
                    }
                    if (card.name == "solarprism") {
                        let beamDamage = card.atk;
                        if (card.level >= 1 && randNum(1,3) == 1 && user.mana >= card.manause + 1.5) { // Solar Beam: 50 to the player, costs 1.5 extra mana
                            beamDamage = 50;
                            user.mana -= 1.5;
                            showEventText("Solar Beam!","critical");
                        }
                        opponent.health -= beamDamage;
                    }
                    if (card.name == "radiantfists") {
                        addEffect(zeattacked,"predicted",{s:card.stat,t:1,parrier:card.uid,healOnParry:card.level >= 2 ? 15 : 0},true,{s:0.5,t:1});
                        // predicts opponent's attack
                    }
                    if (card.cardmods.includes("infernalfoil")) {
                        if (randNum(1,5) == 5) {
                            extraatk += 25;
                            addEffect(zeattacked,"burning",{s:3,t:1});
                        }
                    }
                    if (card.name == "stopsign") {

                        for (let i =0; i < grid(stropp).length; i++) {
                            let chosen = cardAt(stropp,i);
                            damageCard(card,chosen,card.atk+randNum(0,20),stropp,strmain);
                            Object.hasOwn(chosen, "coolleft") && (chosen.coolleft += randNum(0,1));
                            addEffect(chosen,"stunned",{s:1,t:1},true,{s:1,t:1}); // 3.5b: 1 turn (was 2), plus G1 immunity
                            if (card.level >= 1) {
                                addEffect(chosen,"brittle",{s:2,t:2});
                            }
                        }
                        Object.hasOwn(zeattacked, "coolleft") && (zeattacked.coolleft += card.stat);
                    }
                    
                    /* MAIN DAMAGE (deals damage to opponent themselves) */

                    predamagehp = zeattacked.hp;
                    preeffects = zeattacked.effects;
                    let line = reachPool(stropp); // non-action cards, before the hit shifts anything
                    let at = line.indexOf(zeattacked);
                    if (!differentAttack) damageCard(card,zeattacked,card.atk+extraatk,stropp,strmain,{overflow: true});
                    if (!differentAttack && card.reach == "pierce" && at >= 0 && line[at+1]) {
                        damageCard(card,line[at+1],card.atk+extraatk,stropp,strmain); // Lancer: the card behind takes a full hit
                    }
                    if (!differentAttack && card.centersplash && at >= 0) {
                        // Mortar: both neighbours take 25%..60% atk, more the closer the target is to the middle of the line
                        let pct = centerSplashPct(at,line.length);
                        [line[at-1],line[at+1]].filter(Boolean).forEach((c) => damageCard(card,c,Math.round((card.atk+extraatk)*pct),stropp,strmain));
                    }
                    // Brute targeting: the second card in line takes a full hit too
                    if (!differentAttack && targetUids.length > 1 && selectOpp.length == 0) {
                        let second = opponent.inventory[targetUids[1]];
                        if (second && second != zeattacked) damageCard(card,second,card.atk+extraatk,stropp,strmain,{overflow: true});
                    }
                    //zeattacked.hp -= card.atk+extraatk;
                    if (Object.hasOwn(zeattacked.effects,"bubbly")) {
                        // heal for x% of the damage taken based off of bubbly effect scale 
                        zeattacked.hp += Math.round(zeattacked.effects.bubbly.attr.s*(card.atk+extraatk)/100);
                    }
                    console.log(zeattacked);
                    
                    
                    /* UNMAIN DAMAGE */
                    if (card.name == "turret" && card.level >= 1 && randNum(1,4) == 1) { // 25% chance to triple shot
                        // 3.5b: the two extra shots deal 50% atk (were full)
                        window.setTimeout(damageCard,200,card,zeattacked,Math.round(card.atk*0.5),stropp,strmain);
                        window.setTimeout(damageCard,400,card,zeattacked,Math.round(card.atk*0.5),stropp,strmain);
                        showEventText("Triple Shot!","critical");
                    }
                    if (card.name == "charger") {
                        let chargeAmount = 4;
                        let superCharge = false;
                        let manaSteal = 0;
                        if (card.level >= 1 && randNum(1,5) == 1) { // enable supercharge, dealing extra damage (was level == 1 only)
                            superCharge = true;
                            chargeAmount = 10;
                            showEventText("Super Charge!","mana");
                        }
                        // discharge: atk goes back to base (it used to reset to 40, below its base of 50)
                        clearStatMods(card,(m) => m.source == "charger" || m.source == "charger-reset");
                        for (let i = 0; i < chargeAmount; i++) {
                            // shocks and (50%) stuns 4 opponent cards
                            let chosen = cardAt(stropp,i);
                            if (chosen != undefined) {
                                if (i < 2 || superCharge) addEffect(chosen,"shock",{s:1,t:1}); // shocks the first 2 (all 10 on a Super Charge)
                                if (i == 0 && randNum(1,2) == 1) {
                                    addEffect(chosen,"stunned",{s:1,t:1}); // 50% stun, first target only (the old check was always true)
                                }
                                if (superCharge) { // add manasteal
                                    manaSteal += 1;
                                    chosen.hp -= 8;
                                }
                            } else {
                                // if no card to shock, deal 20 damage
                                opponent.health -= applyMitigation(user,opponent,Math.round(card.atk/5));
                            }
                        }
                        if (superCharge) { // drain mana from opponent (used to always go p2 -> p1)
                            user.mana += stepRound(manaSteal/4,0.5);
                            opponent.mana = Math.max(0, opponent.mana - stepRound(manaSteal/4,0.5));
                        }
                    }
                    if (card.name == "wizard" && card.level >= 3) {
                        // Soul Power: +1 extra target per Soul on your grid (max +2), 50% atk each
                        let souls = Math.min(countCards(user.inventory,"soul",false),2);
                        grid(stropp).filter((c) => c != zeattacked).slice(0,souls).forEach((c) => {
                            damageCard(card,c,Math.round(card.atk*0.5),stropp,strmain);
                        });
                    }
                    if (card.name == "wizard" && card.level >= 1 && randNum(1,4) == 1) { // daze 3 enemies (3.5b: 1/4, was 1/3)
                        for (let i = 0; i < 3; i++) {
                            let chosencard = randKey(opponent.inventory);
                            if (chosencard) {
                                damageCard(card,chosencard,Math.round(card.atk/2),stropp,strmain); // deal half of attack
                                // harness 
                                addEffect(chosencard,"harness",{s:card.stat,t:3},true,{t:2});
                            }
                            
                        }
                    }
                    if (card.name == "weakener") {
                        // steals attack, if not takes 30 hp
                        let chosen;
                        weakenAmount = 1;
                        if (card.level >= 1 && randNum(1,5) == 5) {
                            showEventText("Weakening Wave!","critical");
                            weakenAmount = 5;
                        }
                        let sampleInventory = structuredClone(opponent.inventory);
                        for (let i = 0; i< weakenAmount; i++) {
                            for (let j = 0; j < Object.keys(sampleInventory).length; j++) {
                                let tempchosen = opponent.inventory[Object.keys(sampleInventory)[j]];
                                if (tempchosen.type == "Attack" || tempchosen.type == "Healing") {
                                    chosen = tempchosen;
                                    delete sampleInventory[Object.keys(sampleInventory)[j]];
                                    break;
                                }
                                
                            }
                            console.log(chosen);
                            if (chosen == null) {
                                opponent.health -= applyMitigation(user,opponent,30);
                            } else {
                                if (chosen.type == "Attack") {
                                    addStatMod(chosen,"atk",{add:-Math.round(card.stat*2),source:"weakener"});
                                    addStatMod(card,"atk",{add:card.stat,source:"weakener"});
                                }
                                if (chosen.type == "Healing") { // was "Heal", which no card has, so heal cards were never weakened
                                    addStatMod(chosen,"heal",{add:-Math.round(card.stat*2),source:"weakener"});
                                    addStatMod(card,"atk",{add:card.stat,source:"weakener"});
                                }
                            }
                        }
                        
                        
                        
                    }
                    if (card.name == "teslacoil") {
                        for (let i = 0; i < Object.keys(opponent.inventory).length; i++) {
                            // shocks every card, dealing 1/7 of coil's attack with extra shock.
                            let tempchosen = cardAt(stropp,i);
                            tempchosen.hp -= Math.ceil(card.atk/7);
                            // 3.5b: the shock only lands on the main target and its neighbours (the spread damage still hits all)
                            let mainAt = grid(stropp).indexOf(zeattacked);
                            if (mainAt >= 0 && Math.abs(i - mainAt) <= 1) tempchosen = addEffect(tempchosen,"shock",{s:1,t:1},true);
                            /*if (tempchosen.effects.some(str => str.includes("Shock")) == true) {
                                let zeval = tempchosen.effects.filter(str => str.includes("Shock"))[0];
                                let index = tempchosen.effects.indexOf(zeval);
                                let args = formateffect("Attributes",zeval);
                                args[0] = Number(args[0]);
                                args[0] += 1;
                                args[1] += 1;
                                tempchosen.effects[index] = "Shock{"+args[0]+","+args[1]+"}";
                            }
                            if (tempchosen.effects.some(str => str.includes("Shock")) == false) {
                                tempchosen.effects.push("Shock{1,1}");
                            }*/
                        }
                        let zapped = getFirstCards(opponent.inventory,selectOpp,card.level >= 1 ? 4 : 2,true); // L1 Arc Surge: zaps 4
                        console.log(zapped);
                        for (let chosen of zapped) {
                            damageCard(card,chosen,5,stropp,strmain);
                        }
                        
                    }
                    // (removed: Oblivion in slot 1 refunded its mana and +1 ammo, giving unlimited free hits)
                    if (card.name == "oblivion" && index != 0 && zeattacked.hp - card.atk <= 0) {
                        // if oblivion is not at the front it will use less mana and cooldown
                        card.cool -= 1;
                        card.manause -= 0.5
                        if (card.cool < 2) {
                            card.cool = 2; // floor was 1
                        }
                        if (card.manause < 1) {
                            card.manause = 1; // floor was 0.5
                        }
                    }
                    if (card.name == "flamethrower") {
                        let substr = "Burning";
                        // deals extra damage if player has flametouch
                        if (arrHas(user.mods,"FlameTouch")) {
                            zeattacked.hp -= 7;
                        }
                        // add burning effect to enemy
                        if (card.level < 2) {
                            zeattacked = addEffect(zeattacked,"burning",{s:1,t:1},false);
                        } else {
                            zeattacked = addEffect(zeattacked,"burning",{s:1,t:1},true,{s:1,t:1});
                        }
                        
                        if (card.level >= 1 && randNum(1,6) == 6) {
                            // Firebomb: 4 different enemy cards take 10 and catch fire (was 1/16, with attacker and victim swapped)
                            sample(grid(stropp),4).forEach((chosen) => {
                                damageCard(card,chosen,10,stropp,strmain);
                                addEffect(chosen,"burning",{s:1,t:1},true,{s:1,t:1});
                            });
                            showEventText("Firebomb!","critical");
                        }
                        
                    }
                    if (card.name == "ninja") {
                        // camouflaged for 1 turn (3.5b, was 2); doesn't refresh while already camouflaged
                        addEffect(card,"camouflaged",{s:1,t:1});
                    }
                    if (card.name == "juggernaut") {
                        let juggernaut = card;
                        let stunAmount = 1;
                        let bashDamage = 10;
                        if (card.level >= 1 && randNum(1,5) == 1) { // 20% chance of super bash at level 1
                            showEventText("Ultra Slam!","critical");
                            stunAmount = 2; // G1: was 4
                            bashDamage = 30;
                        }
                        let bashLine = grid(stropp).filter((c) => c.type != "Action"); // the bash skips action cards
                        for (let i = 0; i < 4; i++) {
                            let card = bashLine[i];
                            if (card != undefined) {
                                if (i < stunAmount) {
                                    addEffect(card,"stunned",{s:1,t:1});
                                }
                                    damageCard(juggernaut,card,bashDamage,stropp,strmain); // deal bash damage
                                } else {
                                    opponent.health -= applyMitigation(user,opponent,20);
                                }
                        }
                        for (let i = 0; i < Object.keys(opponent.inventory).length; i++) { // delete opponent card if dead
                            let card = cardAt(stropp,i);
                            if (card.hp <= 0 && card != zeattacked) {
                                killCard(card,stropp);
                            }
                        }
                    }
                    if (card.name == "soulkeeper") {
                        if (Object.hasOwn(card.effects,"camouflaged")) {
                            growHp(card,Math.round(card.atk/10));
                            addStatMod(card,"atk",{add:Math.round(card.atk/20),source:"soulkeeper"});
                        }
                        
                    }
                    if (card.name == "sniper") {
                        // pierce: the shot carries through the grid. Without Phaser Shot: 2 cards at 20% atk (used to be 0 damage).
                        let hasPhaser = Object.hasOwn(user.relics,"phasershot");
                        let pierce = hasPhaser ? 10 : 2;
                        let damage = hasPhaser ? card.atk : Math.round(card.atk*0.2);
                        if (hasPhaser) showEventText("Pierce Shot!","phaser");
                        let pierceTargets = grid(stropp).filter((c) => c != zeattacked && c.type != "Action"); // pierce skips action cards
                        for (let i = 0; i < pierce; i++) {
                            if (hasPhaser) {
                                damage -= user.relics.phasershot.attr; // decrease slower with relic
                            }
                            if (damage <= 0) break;
                            let chosen = pierceTargets[i];
                            if (chosen != undefined) {
                                if (i < 2) addEffect(chosen,"stunned",{s:1,t:1}); // G1: stuns at most 2
                                damageCard(card,chosen,damage,stropp,strmain);
                                if (Object.hasOwn(user.relics,"feebolumbullets")) {
                                    addEffect(chosen,"brittle",{s:1,t:2},true,{s:1});
                                }
                            } else {
                                opponent.health -= applyMitigation(user,opponent,Math.min(Math.round(damage/5),50));
                                break;
                            }
                        }
                        // shrapnel
                        if (card.level >= 2) {
                            for (let i = 0; i < 3; i++) {
                                let chosen = randKey(opponent.inventory);
                                if (chosen) {
                                    damageCard(card,chosen,Math.round(card.atk/5),stropp,strmain);
                                }
                            }
                        }
                        for (let i = 0; i < Object.keys(opponent.inventory).length; i++) {
                            let card = cardAt(stropp,i);
                            if (card.hp <= 0 && card != zeattacked) {
                                killCard(card,stropp);
                            }
                        }
                    }
                    if (card.name == "reaper") {
                        let substr = "Death";
                        let mosthp = 0;
                        let chosen;
                        let keyname;
                        let tries = 0;
                        // rare error found here, reason stil unknown
                        do {
                            mosthp = 0;
                            chosen = null;
                            for (let i = 0; i < Object.keys(opponent.inventory).length; i++) {
                                let tempchosen = cardAt(stropp,i);
                                if (tempchosen.hp > mosthp && tryAccess(tempchosen.effects,"death") == false) {
                                    keyname = Object.keys(opponent.inventory)[i];
                                    chosen = tempchosen;
                                    mosthp = chosen.hp;
                                }
                            }
                            tries++;
                        } while (tries < 50)
                        // 3.5b: one active death mark per Reaper (no new mark while its last one is still alive)
                        if (grid(stropp).some((c) => c.deathBy == card.uid && tryAccess(c.effects,"death") != false)) chosen = null;
                        if (chosen == null) {
                           
                        } else {
                            chosen.deathBy = card.uid;
                            addEffect(chosen,"death",{s:1,t:2});
                            if (card.level >= 1 && randNum(1,10) == 1) { // 1/10 chance of insta killing enemy
                                chosen.hp = 0;
                                killCard(chosen,stropp); // through the death path, so guarded still saves it
                            }
                        }
                    }
                    if (card.name == "froster") {
                        let substr = "Frozen";
                        let mostatk = 0;
                        let chosen;
                        let tries = 0;
                        do {
                            mostatk = 0;
                            chosen = null;
                            for (let i = 0; i < Object.keys(opponent.inventory).length; i++) {
                                let tempchosen = cardAt(stropp,i);
                                if (Object.hasOwn(tempchosen,"atk")) {
                                    if (tempchosen.atk > mostatk && tempchosen.coolleft < 2 && tryAccess(tempchosen.effects,"frozen") == false) {
                                        chosen = tempchosen;
                                        mostatk = chosen.atk;
                                    }
                                }
                                
                            }
                            tries++;
                            
                        } while (tries < 50)
                        if (chosen == null) {
                           
                        } else {
                            addEffect(chosen,"frozen",{s:1,t:2});
                        }
                    }
                    if (card.name == "jester") {
                        // confuses the first enemy Attack card that isn't confused; L1 Double Trouble confuses two
                        let confuses = card.level >= 1 ? 2 : 1;
                        grid(stropp).filter((c) => c.type == "Attack" && tryAccess(c.effects,"confused") == false).slice(0,confuses).forEach((c) => {
                            addEffect(c,"confused",{s:1,t:1},true,{t:1}); // 3.5b: 1 turn (was 2)
                        });
                        
                    }
                    if (card.name == "cultist") {
                        if (arrHas(user.mods,"RedStarMedallion")) {
                            user.mana += 0.5;
                            if (extraatk > 0) {
                                user.health += extraatk/8;
                                user.health = Math.round(user.health);
                            }
                        }
                    }
                    if (card.name == "robot" && turns < 5) {
                        let add = 0;
                        for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                            let tempchosen = cardAt(strmain,i);
                            if (tempchosen.name == "robot") {
                                add += 1;
                            }
                        }
                        user.maxhealth += add;
                        user.health += add/1;
                        user.health = Math.round(user.health);
                    }
                    // IF CURRENT ATTACKED CARD IS PHASED, TAKE NO DAMAGE
                    if (Object.hasOwn(zeattacked.effects,"phased")) {
                        console.log(zeattacked.hp,predamagehp,);
                        zeattacked.hp = predamagehp;
                        zeattacked.effects = preeffects;
                    }
                }
                console.log(card);
                card.ammo -= 1;
                console.log(card);
                if (card.ammo <= 0) {
                    card.coolleft = card.cool;
                    card.ammo = card.maxammo;
                    if (card.name == "turret") {
                        addStatMod(card,"atk",{add:-card.stat*2,source:"turret"});
                    }
                }
            }
            if (card.type == "Healing") {
                
                playAudio("sounds/heal.mp3");
                let zechosen;
                if (card.healAll) { // Phase 4.14c Grand Feast: every card of yours to full, and you +healAll
                    grid(strmain).forEach((c) => { if (c != card) heal(c,maxHp(c)-c.hp,strmain); });
                    if (user == p1) { user.health += card.healAll; capPlayerHealth(); }
                    else user.health = Math.min(enemies[p2.name]?.health ?? Infinity, user.health + card.healAll);
                    showEventText(`${card.formal}! Everything healed.`,"critical");
                    zechosen = "feast";
                } else if (selected != null) {
                    zechosen = selected;
                } else {
                    let chosen;
                    for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                        let tempchosen = cardAt(strmain,i);
                        if (tempchosen.type == "Attack") {
                            chosen = tempchosen;
                            break;
                        }
                    }
                    if (chosen == null) {
                        let min = Number.POSITIVE_INFINITY;
                        for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                            let tempchosen = cardAt(strmain,i);
                            if (tempchosen.hp < min) {
                                chosen = tempchosen;
                                min = chosen.hp;
                            }
                        }
                    }
                    zechosen = chosen;
                    if (zechosen == null) {
                        zechosen = "plr";
                    }
                }
                let healmult = 1;
                if (hasItem("p1","pinklily",1)) {
                    healmult += 0.1;
                }
                if (hasItem("p1","pinklily",7)) {
                    healmult += 0.4;
                }
                if (zechosen == "plr") {
                    user.health += Math.round(card.heal*healmult);
                    if (card.name == "bubblemancer") {
                        user.health += Math.round(card.heal*2*healmult);
                    }
                    if (user == p1) capPlayerHealth(); // overflow goes into a Life Capsule
                } else if (zechosen != "feast") {
                    if (!tryAccess(zechosen.effects,"poison") || card.name == "bubblemancer") { // you cannot heal poison, only bubblemancer can fix
                        if (card.name != "bubblemancer") {
                            console.log(Math.round(card.heal*healmult));
                            heal(zechosen,card.heal*healmult,strmain);
                            let starter = strmain == "p1" ? "c" : "o";
                            let elem_id = starter+(grid(strmain).indexOf(zechosen)+1);
                            indicators(getPosition(byId(elem_id)),`+${Math.round(card.heal*healmult)}`,"heal");
                            if (card.level >= 1 && card.name == "healorb") {
                                let goodeffects = ["bubbly","phased","strength","regeneration"];
                                addEffect(zechosen,randItem(goodeffects),{s:15,t:2});
                            }
                            if (card.level >= 1 && card.name == "healbubble") {
                                addEffect(zechosen,"bubbly",{s:5,t:2},true,{s:5,t:2});
                            }
                        }
                        if (card.name == "bubblemancer") {
                            // selected (or targeted) card + 2 random others (+1 at L1): cleanse bad effects, heal, bubbly 15
                            let targets = (zechosen && zechosen != "plr") ? [zechosen] : [];
                            let extra = (card.level >= 1 ? 3 : 2) + (targets.length ? 0 : 1);
                            targets.push(...sample(grid(strmain).filter((c) => !targets.includes(c) && c != card),extra));
                            const badEffects = ["burning","bleeding","poison","shock","frozen","fear","stunned","confused","brittle","harness","death","predicted"];
                            targets.forEach((chosencard) => {
                                // cleanse first, so poisoned cards can be healed (it checked .type on the effect name, so it never cleansed)
                                for (let effect in chosencard.effects) {
                                    if (badEffects.includes(effect)) {
                                        delete chosencard.effects[effect];
                                        clearStatMods(chosencard,(m) => m.until == "effect:"+effect);
                                    }
                                }
                                heal(chosencard,card.heal*healmult,strmain);
                                let starter = strmain == "p1" ? "c" : "o";
                                let elem_id = starter+(grid(strmain).indexOf(chosencard)+1);
                                indicators(getPosition(byId(elem_id)),`+${Math.round(card.heal*healmult)}`,"heal");
                                addEffect(chosencard,"bubbly",{s:15,t:2,d:5},true,{s:15});
                            });
                        }
                        if (hasItem("p1","pinklily",3)) {
                            addEffect(zechosen,"bubbly",{s:10,t:2,d:5},true,{s:10});
                            addEffect(zechosen,"regeneration",{s:10,t:2,d:5},true,{s:10});
                        }
                        if (hasItem("p1","pinklily",7)) {
                            for (let effect in zechosen.effects) {
                                if (effect.type == "bad") {
                                    delete zechosen.effects[effect];
                                }
                            }
                        }
                        if (hasItem("p1","pinklily",12)) {
                            addEffect(zechosen,"strength",{s:30,t:1});
                        }
                    }
                    
                    
                }

                if (!Object.hasOwn(card,"uses")) {
                    card.ammo -= 1;
                    if (card.ammo <= 0) {
                        card.coolleft = card.cool;
                        card.ammo = card.maxammo;
                    }
                } else {
                    card.uses -= 1;
                    if (card.uses <= 0) {
                        removeFromGrid(strmain,card);
                        
                    }
                }
            }
            if (card.type == "Support") {
                playAudio("sounds/item.mp3");
                if (card.name == "supplycrate") {
                    let chosen;
                    for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                        let tempchosen = cardAt(strmain,i);
                        if (tempchosen.type == "Attack") {
                            chosen = tempchosen;
                            break;
                        }
                    }
                    if (chosen == null || chosen.type != "Attack") {
                        return false;
                    }
                    if (selectMain.length > 0 && getFirstWithValue(idsToCard(user.inventory,selectMain),"type","Attack",true)) {
                        chosen = getFirstWithValue(idsToCard(user.inventory,selectMain),"type","Attack",true);
                    }
                    let gain = Math.round((100-chosen.atk)/150*card.stat); // get 100-atk, so if atk is 80 it would be 20/150*card.stat (default 10), so 20/150*10 = 1.3 ammo. with upgrade would be 2
                    // minimum 3 ammo gained
                    if (gain < 3) {
                        gain = 3;
                    }
                    chosen.ammo += gain;
                    removeFromGrid(strmain,card);
                }
                if (card.name == "wardrum") {
                    user.warDrum = true; // the next attack this turn deals ×2 (doesn't stack)
                    if (user == p1) showEventText("War Drum: your next attack this turn deals double!","critical");
                }
                if (card.name == "beanmartyr") {
                    // sacrifice: it leaves the board (the cards behind step forward, so Advance triggers), the rest heal and hit harder this turn
                    removeFromGrid(strmain,card);
                    grid(strmain).forEach((c) => {
                        heal(c,card.stat,strmain);
                        if (Object.hasOwn(c,"atk")) addStatMod(c,"atk",{mult: 1 + card.atkboost/100, until: "turn", source: "beanmartyr"});
                    });
                    showEventText(`Bean Martyr: +${card.stat} hp and +${card.atkboost}% atk this turn!`,"critical");
                }
                if (card.name == "atkpotion") {
                    let chosen;
                    for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                        let tempchosen = cardAt(strmain,i);
                        if (tempchosen.type == "Attack") {
                            chosen = tempchosen;
                            break;
                        }
                    }
                    if (chosen == null || chosen.type != "Attack") {
                        return false;
                    }
                    if (selectMain.length > 0 && getFirstWithValue(idsToCard(user.inventory,selectMain),"type","Attack",true)) {
                        chosen = getFirstWithValue(idsToCard(user.inventory,selectMain),"type","Attack",true);
                    }
                    let atkMult = 1+(card.stat/100);
                    if (card.level >= 1) {
                        let wrathCount = countCards(user.inventory,"wrath");
                        atkMult += wrathCount*0.1;
                    }
                    addStatMod(chosen,"atk",{mult:atkMult,source:card.name});
                    if (tryAccess(chosen.effects,"guarded") == false) {
                        addEffect(chosen,"guarded",{s:1,t:3});
                    }
                    chosen.ammo += 1;
                    removeFromGrid(strmain,card);
                }
                if (card.name == "factory") {
                    summonCapped(strmain,"robot",["ignoreReload"]); // 3.5b: max 3 Robots
                    card.ammo -= 1;
                    if (card.ammo <= 0) {
                        card.coolleft = card.cool;
                        card.ammo = card.maxammo;
                    }
                }
                if (card.name == "managenerator") {
                    user.mana += card.stat;
                    let starter = strmain == "p1" ? "c" : "o";
                    let elem_id = starter+(grid(strmain).indexOf(card)+1);
                    indicators(getPosition(byId(elem_id)),`+${Math.round(card.stat)}`,"mana");
                    card.ammo -= 1;
                    if (card.ammo <= 0) {
                        card.coolleft = card.cool;
                        card.ammo = card.maxammo;
                    }
                }
                if (card.name == "energycapsule" || (user == p1 && Object.hasOwn(p1.relics,"thundercrate") && card.name == "supplycrate")) {
                    let chosen;
                    for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                        let tempchosen = cardAt(strmain,i);
                        if (tempchosen.type == "Attack") {
                            chosen = tempchosen;
                            break;
                        }
                    }
                    if (chosen == null || chosen.type != "Attack") {
                        return false;
                    }
                    if (selectMain.length > 0 && getFirstWithValue(idsToCard(user.inventory,selectMain),"type","Attack",true)) {
                        chosen = getFirstWithValue(idsToCard(user.inventory,selectMain),"type","Attack",true);
                    }
                    chosen.coolleft = 0;
                    chosen.ammo += 1;
                    if (chosen.cool > 1 && !chosen.capsuleCooled) { // 3.5b: the permanent -1 cooldown only once per card
                        chosen.cool -= 1;
                        chosen.capsuleCooled = true;
                    }
                    card.ammo -= 1;
                    if (card.ammo <= 0) {
                        card.coolleft = card.cool;
                        card.ammo = card.maxammo;
                    }
                }
                if (card.name == "dysonsphere") {
                    summonCapped(strmain,"solarprism",["ignoreReload"]); // 3.5b: max 3 Prisms
                    card.ammo -= 1;
                    let chosen = firstOpp(stropp);
                    let substr = "Fear";
                    if (chosen != "Opp") {
                        chosen = opponent.inventory[chosen];
                        if (tryAccess(chosen.effects,"fear") == false) {
                            addEffect(chosen,"fear",{s:1,t:1});
                            changeAttribute(chosen,"coolleft",(x) => x + 1);
                        }
                    }
                    if (card.ammo <= 0) {
                        card.coolleft = card.cool;
                        card.ammo = card.maxammo;
                    }
                }
                if (card.name == "clonebox") {
                    // clones the selected card (slot ids are 1-based; it used to clone the card after it), or the first other card.
                    // With no selection there's a 10% chance of an Oblivion instead.
                    let toClone = null;
                    if (selectMain.length > 0) {
                        toClone = cardAt(strmain,Number(selectMain[0].replace(/[co]/,""))-1);
                    } else if (randNum(1,10) != 1) {
                        toClone = grid(strmain).find((c) => c != card && c.type != "Sentinel");
                    }
                    if (toClone && toClone.type != "Sentinel") {
                        drawCard(strmain,true,toClone,["ignoreReload","setcard"]);
                    } else {
                        drawCard(strmain,true,"oblivion",["ignoreReload"]);
                    }
                    
                    card.ammo -= 1;
                    if (card.ammo <= 0) {
                        card.coolleft = card.cool;
                        card.ammo = card.maxammo;
                    }
                }
                if (card.name == "bus") {
                    let selectedindex = 0;
                    // choose selected or first card (slot ids are 1-based; it used the id string itself as the card)
                    if (selectMain.length > 0) {
                        selectedindex = Number(selectMain[0].replace(/[co]/,""))-1;
                    }
                    let card1 = cardAt(strmain,selectedindex);
                    if (!card1 || card1 == card) return false;
                    // 3.5b Evacuate: the card leaves the board and goes back on top of your draw pile (redrawn at full health)
                    evacuate(strmain,card1);
                    
                    card.ammo -= 1;
                    if (card.ammo <= 0) {
                        card.coolleft = card.cool;
                        card.ammo = card.maxammo;
                    }
                }
                
                if (card.name == "bank") {
                    if (card.storedmana > 0) {
                        user.mana += card.storedmana;
                        let starter = strmain == "p1" ? "c" : "o";
                        let elem_id = starter+(grid(strmain).indexOf(card)+1);
                        indicators(getPosition(byId(elem_id)),`+${Math.round(card.storedmana)}`,"mana");
                        removeFromGrid(strmain,card);
                    }
                    
                }
                
                if (user == p1 && ["dysonsphere","factory"].includes(card.name) && Object.hasOwn(p1.relics,"hammerhammer")) {
                    if (card.name == "dysonsphere") {
                        summonCapped(strmain,"solarprism",["ignoreReload"]);
                        card.ammo -= 1;
                        let chosen = firstOpp(stropp);
                        let substr = "Fear";
                        if (chosen != "Opp") {
                            chosen = opponent.inventory[chosen];
                            if (tryAccess(chosen.effects,"fear") == false) {
                                addEffect(chosen,"fear",{s:1,t:1});
                                Object.hasOwn(chosen, "coolleft") && chosen.coolleft++;
                            }
                        }
                    }
                    if (card.name == "factory") {
                        summonCapped(strmain,"robot",["ignoreReload"]);
                    }
                }
            }
            if (card.type == "Action") {
                if (card.name == "ritual") {
                    showEventText("Cultists Summoned...","danger");
                    for (let i =0; i<card.cultist_spawns;i++) {
                        drawCard(strmain,true,"cultist",["ignoreReload"]);
                    }
                    removeFromGrid(strmain,card);
                    let loss = card.health_sacrifice; // was card.sacrifice (undefined), which made health NaN
                    /*if (user.health - 15 < 1) {
                        loss = user.health-1;
                    }*/ // ! safety removed to punish non-careful players
                    user.health -= loss;
                }
                if (card.name == "ashcore") {
                    showEventText("It's quite smoky in here..","danger");
                    drawCard(stropp,true,"ash",["addToBattleDeck"]);
                    drawCard(stropp,true,"ash",["addToBattleDeck"]);
                    removeFromGrid(strmain,card);
                }
                if (card.name == "drawback") {
                    let tempmana = 0;
                    let temphp = 0;
                    for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                        let tempcard = cardAt(strmain,i);
                        if (tempcard.hp/9 > 5) {
                            tempmana += 5;
                        } else {
                            tempmana += tempcard.hp/9;
                        }
                        if (tempcard.hp/4.5 > 10) {
                            temphp += tempcard.hp/20;
                        } else {
                            temphp += tempcard.hp/4.5;
                        }
                        
                    }
                    temphp = Math.round(temphp);
                    if (temphp > 75) {
                        temphp = 75;
                    }
                    tempmana = Math.round(tempmana);
                    if (tempmana > 30) {
                        tempmana = 30;
                    }
                    user.mana += tempmana;
                    user.health += temphp;
                    user.maxhealth += Math.round(temphp/3);
                    if (user == p1) capPlayerHealth();
                    else if (user.health > user.maxhealth) user.health = user.maxhealth;
                    clearGrid(strmain);
                    reload();
                    reloading = false;
                    battletext.innerHTML = "Next Card: "+user.drawarr[user.drawarrindex];
                }
                if (card.name == "armageddon") {
                    user.mana += 16;
                    opponent.mana += 6;
                    user.health -= 30;
                    opponent.health -= 30;
                    if (user.health <= 1) {
                        user.health = 1;
                    }
                    if (opponent.health <= 1) {
                        opponent.health = 1;
                    }
                    removeFromGrid(strmain,card);                    
                }
                if (card.name == "hotpotato") {
                    let newcard = structuredClone(card);
                    if (Object.keys(opponent.inventory).length >= 10) {
                        showEventText("Their grid is full!","danger");
                        return false; // used to delete their first card to make room: a free kill
                    }
                    drawCard(stropp,true,newcard,["setcard","inventory"]);
                    removeFromGrid(strmain,card);                    
                }
                if (card.name == "fishingrod") {
                    let chosenCard = selectOpp.length > 0
                        ? cardAt(stropp,Number(selectOpp[0].replace(/[co]/,""))-1)
                        : opponent.inventory[firstOpp(stropp)];
                    if (!chosenCard || chosenCard.type == "Sentinel") {
                        return false; // nothing to catch, and sentinels can't be stolen
                    }
                    drawCard(strmain,true,chosenCard,["setcard","ignoreReload"]);
                    removeFromGrid(stropp,chosenCard);
                    card.coolleft = card.cool;
                }
                if (card.name == "deafeningscream") {
                    let chosens = getFirstCards(opponent.inventory,selectOpp.length > 0 ? selectOpp : [1,2,3,4,5,6],2,true);
                    chosens.forEach((chosen) => {
                        let positions = [-1,1,-4,4]; // behind, front, up, down
                        let pos = grid(stropp).indexOf(chosen);
                        positions.forEach((p) => {
                            if (grid(stropp)[pos+p] != undefined) {
                                let chosen = grid(stropp)[pos+p];
                                addEffect(chosen,"fear",{s:card.stat[0],t:1},true,{s:card.stat[0]});
                            }
                        });
                        damageCard(card,chosen,card.atk,stropp,strmain);
                    });
                    // 3.5b: repeatable. 1st Scream ×2 atk for your cheesedino cards on the grid, each later one +25% more
                    // (×2.25, ×2.5…); the self-bleed on Cheese Dino grows 20 → 30 → 40. Grid cards only.
                    user.screams = (user.screams ?? 0) + 1;
                    if (grid(strmain).some((c) => c.name == "sentinel_cheesedino")) {
                        let chosen = grid(strmain).find((c) => c.name == "sentinel_cheesedino");
                        let bleed = card.stat[1] + 10*(user.screams-1);
                        addEffect(chosen,"bleeding",{s:bleed,t:2},true,{s:bleed});
                    }
                    grid(strmain).forEach((chosen) => {
                        if (chosen.subtypes?.includes("cheesedino")) {
                            let had = chosen.statMods?.some((m) => m.source == "deafeningscream");
                            addStatMod(chosen,"atk",{mult: had ? 1.25 : 2, source:"deafeningscream"}); // same-source mults add
                        }
                        if (chosen.subtypes?.includes("cheesedino") && Object.hasOwn(chosen,"coolleft")) {
                            chosen.coolleft = 0;
                        }
                    });
                }
                if (card.name == "hollowcore") {
                    showEventText("Memory materialized.","void");
                    drawCard(strmain,true,"memory",["ignoreReload"]);
                    removeFromGrid(strmain,card); // single use (it used to make a Memory every turn)
                }
                if (card.name == "memory") {
                    let chosen = card.storage;
                    if (Object.keys(chosen).length == 0) {
                        showEventText("No memories found.","void");
                        return false;
                    }
                    drawCard(strmain,true,card.storage,["ignoreReload","setcard"]);
                    showEventText(`Memory of ${card.storage.formal} restored.`,"void");
                    removeFromGrid(strmain,card);
                }
                if (card.subtypes?.includes("player_effect")) {
                    if (card.name == "enrage") {
                        addPlayerEffect(strmain,"strength",{multiplier:card.stat,time:1});
                    }
                    if (card.name == "defensivestance") {
                        addPlayerEffect(strmain,"defense",{multiplier:card.stat,time:2,defended:false,});
                    }
                    if (card.name == "shield") {
                        addPlayerEffect(strmain,"block",{block:card.stat[0],decay:card.stat[1],time:3}); // 3.5b: block = stat[0] (60), −stat[1] per turn
                    }
                    removeFromGrid(strmain,card);
                }
            }
            if (card.type == "Object") {
                if (card.name == "beartrap") {
                    card.activating = true;
                }
            }
            if (card.type == "Sentinel") {
                if (card.charge < card.ability.chargeuse) {
                    return;
                } else {
                    card.charge -= card.ability.chargeuse;
                    if (card.name == DINO && user.deck[DINO]) user.deck[DINO].charge = card.charge;
                }
                if (card.name == "sentinel_cheesedino") {
                    showEventText("CARD MARKED!","critical");
                    // marks the selected enemy card, or the first one (used to always look at p2 and index by the slot id string)
                    let chosen = selectOpp.length > 0 ? idsToCard(opponent.inventory,[selectOpp[0]])[0] : grid(stropp)[0];
                    if (chosen) addEffect(chosen,"marked",{s:1,t:1});
                }
            }
                user.mana -= card.manause;
                card.exposed = true; // Exposure (Phase 4.2): it acted, so it's the enemy's target until our next turn
                // Spirit Staff on the other side: heals a random ally of theirs by stat whenever you use a card
                grid(stropp).filter((c) => c.name == "spiritstaff").forEach((staff) => {
                    heal(randKey(opponent.inventory),staff.stat,stropp);
                });
                // Soul: after attacking, heals a Soul Keeper on your grid by stat
                if (card.name == "soul") {
                    let keeper = grid(strmain).find((c) => c.name == "soulkeeper");
                    if (keeper) heal(keeper,card.stat,strmain);
                }
            }
            console.log("will exhaust");
        if (tryAccess(card,"exhaust")) {
            console.log(card,"exhausting");
            exhaustCard(user,tryAccess(card,"source",""));
        }
    }
    update();
}
// -- TARGETED HEALING (Phase 4.8)
// In use mode, clicking a usable Healing card arms it (pendingHeal = its uid). The next click picks the target:
// one of your cards or your player bar. Clicking the heal card again, an enemy card, or pressing Escape cancels.
var pendingHeal = null;
/** Whether p1 could use this card right now (mirrors useCardNow's early checks, without side effects). */
function canUseNow(card) {
    if (!card) return false;
    if (tryAccess(card.effects,"stunned") != false || tryAccess(card.effects,"frozen") != false) return false;
    if (card.moved) return false;
    if (p1.mana < card.manause) return false;
    if (Object.hasOwn(card,"coolleft") && card.coolleft > 0 && !Object.hasOwn(card,"evadecool")) return false;
    if (tryAccess(card,"activated") || tryAccess(card,"activating")) return false;
    return true;
}
function cancelHeal(silent = false) {
    if (pendingHeal == null) return;
    pendingHeal = null;
    if (!silent) showEventText("Heal cancelled.","danger");
    update();
}
/** Uses the armed heal card on target: a card uid of yours, or "plr". */
function fireHeal(target) {
    let healer = Game.p1.inventory[pendingHeal];
    pendingHeal = null;
    if (!healer) { update(); return; }
    let index = indexOfCard("p1",healer);
    useCard(byId("c"+(index+1)),null,null,target,"p1");
}
function useModeClick(element) {
    let id = element.id;
    if (!id.startsWith("c")) { // enemy card
        if (pendingHeal != null) cancelHeal();
        return;
    }
    let card = cardAt("p1",Number(id.replace("c",""))-1);
    if (!card) return;
    if (pendingHeal != null) {
        if (card.uid == pendingHeal) { cancelHeal(); return; }
        fireHeal(card.uid);
        return;
    }
    if (card.type == "Healing" && !card.healAll && canUseNow(card)) {
        pendingHeal = card.uid;
        showEventText(`${card.formal}: choose one of your cards or yourself to heal (Esc cancels).`,"block");
        update();
        return;
    }
    useCard(element);
}
document.querySelector("#player-div .player-bar")?.addEventListener("click",function() {
    if (pendingHeal != null && turn == 1) fireHeal("plr");
});
document.addEventListener("keydown",function(event) {
    if (event.key == "Escape" && pendingHeal != null) cancelHeal();
});
function selectCard(element) {
    // -- NEW MULTI-SELECT
    if (!selectedCards.includes(element.id)) {
        selectedCards.push(element.id);
        byId(element.id+"-cardwrapper").style.border = "3px solid blue";
    } else {
        selectedCards.splice(selectedCards.indexOf(element.id),1);
        unborder(element.id);
    }
    selectedCards.sort();
    console.log(selectedCards);
    /* if (focused != element) {
        if (focused != null) {
            unborder(focused.id);
        }
        focused = element;
        element.style.border = "3px solid blue";
    } else {
        focused = null;
        unborder(element.id);
    }*/
}
/**
 * Discards given card from player's inventory
 * @param {"p1"|"p2"} player The player that is discarding
 * @param {Integer} index The index of the card in the inventory that is discarded
 * @returns Card is removed.
 */
function discard(player, index = null) {
    let id;
    let opponent;
    let user;
    let stropp;
    let strmain;
    if (player == "p2") {
        opponent = p1;
        user = p2;
        stropp = "p1";
        strmain = "p2";
        element = document.getElementById("o"+(index+1));
        id = element.getAttribute("id");
    } else {
        opponent = p2;
        user = p1;
        stropp = "p2";
        strmain = "p1";
        id = selectedCards[0];
        if (id == undefined) {
            showEventText("Select a card to discard first!","danger");
            return false;
        }
        index = Number(id.replace("c",""))-1;
    }
    let card = cardAt(strmain,index);
    if (cardAt(strmain,index) != undefined) {
        if (Object.hasOwn(card,"discardable") && card.discardable == false) {
            console.log("Card is not discardable!");
            return false
        }
        
        if (card.name == "gold") {
            user.coins += card.stat*40; // give 40*cardvalue
        }
        if (strmain == "p1") runRelicHooks("onDiscard",card,{opponent, stropp, strmain}); // R-14: e.g. Trash Can
        if (strmain == "p1" && Object.hasOwn(p1.relics,"goldenshovel") && p1.mana >= 3 && card.name != "gold" && (p1.shovelGold ?? 0) < 3) {
            // spawn gold when empty cell is dug (max 3 per battle, so stalling can't farm coins)
            p1.mana -= 3;
            p1.shovelGold = (p1.shovelGold ?? 0) + 1;
            dealCard("p1","gold");
        }
        if (tryAccess(user.relics,"gregsbox")) {
            user.mana += user.relics.gregsbox.attr[0];
            user.coins += user.relics.gregsbox.attr[1];
        }
        if (tryAccess(user.relics,"engineerswrench")) {
            grid(strmain).forEach((mech) => { // (used `for (card in ...)`, which overwrote the discarded card variable)
                if (mech.subtypes?.includes("mechanical")) {
                    // add scrap
                    if (tryAccess(mech,"scraps")) {
                        mech.scraps += 1;
                    } else {
                        mech.scraps = 1;
                    }
                    // boost stats
                            growHp(mech,Math.round(mech.hp*0.05));
                            addStatMod(mech,"atk",{mult:1.05,source:"engineerswrench"});
                        }
                    });
        }
        removeFromGrid(strmain,card);
        user.mana += 1;
        user.discards -= 1;
        
        update();
    } else {
        
    }
    
}
// -- CHARACTER ULTIMATES (Phase 4.12) --
// p1.ultimate = {key, charge, cooldownUntil}; definitions in data.js `ultimates`. Unleashed from the HUD panel.
const IMPLEMENTED_BEANS = ["flamebean","lightningbean"]; // legendary beans with code; Bean Addiction picks from these
function ultimateDef() {
    return p1.ultimate ? ultimates[p1.ultimate.key] : undefined;
}
/** Player turns played this battle (`turns` counts both sides). */
function playerRounds() {
    return Math.floor(turns/2);
}
/** {ready, reason}: whether the ultimate can be unleashed right now (ignores whose turn it is). */
function ultimateStatus() {
    let def = ultimateDef(), u = p1.ultimate;
    if (!def) return {ready: false, reason: "No ultimate"};
    if (def.chargeuse && u.charge < def.chargeuse) return {ready: false, reason: `Charge ${u.charge}/${def.chargeuse}`};
    if (def.battlecool && (p1.battlesFought ?? 0) < u.cooldownUntil) {
        let left = u.cooldownUntil - (p1.battlesFought ?? 0);
        return {ready: false, reason: `Recharging: ${left} more battle${left > 1 ? "s" : ""}`};
    }
    if (def.initcool && playerRounds() < def.initcool) {
        let left = def.initcool - playerRounds();
        return {ready: false, reason: `Ready in ${left} turn${left > 1 ? "s" : ""}`};
    }
    if (p1.mana < (def.manause ?? 0)) return {ready: false, reason: `Needs ${def.manause} mana`};
    return {ready: true, reason: "Ready"};
}
/** Charge caps at what the ability needs: it can't be banked past one use. */
function addUltimateCharge(n) {
    let def = ultimateDef();
    if (!def?.chargeuse) return;
    p1.ultimate.charge = Math.min(def.chargeuse, p1.ultimate.charge + n);
}
/** Same cap for a card's own charged ability (Cheese Dino's Hunter's Mark). */
function addCharge(card,n) {
    if (!card) return;
    card.charge = Math.min(card.ability?.chargeuse ?? Infinity, (card.charge ?? 0) + n);
}
function ultimateBattleStart() {
    p1.battlesFought = (p1.battlesFought ?? 0) + 1;
    p1.tempRelics = [];
    let def = ultimateDef();
    if (def?.chargeper == "battle") addUltimateCharge(1);
}
function ultimateBattleEnd() {
    (p1.tempRelics ?? []).forEach((r) => delete p1.relics[r]); // Bean Addiction's bean lasts one battle
    p1.tempRelics = [];
}
/** Unleashes your ultimate. Returns false (and says why) if it can't. */
function useUltimate() {
    if (turn != 1) return false;
    let def = ultimateDef();
    let status = ultimateStatus();
    if (!status.ready) {
        showEventText(`${def?.formal ?? "Ultimate"}: ${status.reason}`,"danger");
        return false;
    }
    let u = p1.ultimate;
    if (def.name == "unemployment") {
        showEventText("UNEMPLOYMENT ACTIVATED!","critical");
        grid("p2").forEach((chosen) => exhaustCard(p2,chosen.source));
    }
    if (def.name == "defaulted_debts") {
        let damageDeal = Math.min(-p1.coins,150); // capped: debt used to mean unlimited damage
        if (damageDeal <= 0) {
            showEventText("Defaulted Debts: you aren't in debt.","danger");
            return false;
        }
        showEventText("DEFAULTED DEBTS!","critical");
        let greg = {name: "greg", formal: "Greg", effects: {}}; // the attacker for damageCard (no card on the grid)
        let targets = grid("p2"); // snapshot: damageCard removes dead cards as we go
        for (let i = 0; i < targets.length && damageDeal > 0; i++) {
            damageDeal -= damageCard(greg,targets[i],damageDeal,"p2","p1");
        }
    }
    if (def.name == "beanaddiction") {
        let pool = IMPLEMENTED_BEANS.filter((b) => !Object.hasOwn(p1.relics,b));
        if (pool.length == 0) {
            showEventText("Bean Addiction: you already have every bean.","danger");
            return false;
        }
        let bean = randItem(pool);
        addRelic("p1",bean);
        p1.tempRelics.push(bean);
        showEventText(`BEAN ADDICTION: ${relics[bean].formal} for this battle!`,"critical");
    }
    p1.mana -= def.manause ?? 0;
    if (def.chargeuse) u.charge -= def.chargeuse;
    if (def.battlecool) u.cooldownUntil = (p1.battlesFought ?? 0) + def.battlecool + 1;
    update();
    return true;
}
// -- CHEESE DINO (Phase 4.12c) --
// Only the Cheese Dino character has his card. He starts every battle on the board and is out of the draw pool while there.
// When he dies: −DINO_DEATH_CHARGE Hunter's Mark charge, and after DINO_RESPAWN_TURNS of your turns he's shuffled back into the draw pile.
const DINO = "sentinel_cheesedino";
const DINO_RESPAWN_TURNS = 4;
const DINO_DEATH_CHARGE = 2;
function dinoLeavesPool() {
    if (p1.battledeck?.[DINO]) exhaustCard(p1,DINO);
    if (p1.drawarr) {
        let i = p1.drawarr.indexOf(DINO, p1.drawarrindex);
        if (i >= 0) p1.drawarr.splice(i,1);
    }
}
function dinoBattleStart() {
    p1.dinoRespawn = 0;
    if (!p1.deck[DINO]) return;
    drawCard("p1",true,DINO,["ignoreReload"]); // insertIntoGrid takes him out of the pool
    battletext.innerHTML = "Next Card: "+p1.drawarr[p1.drawarrindex];
}
function dinoDied() {
    let deckDino = p1.deck[DINO];
    if (!deckDino) return;
    deckDino.charge = Math.max(0, (deckDino.charge ?? 0) - DINO_DEATH_CHARGE);
    p1.dinoRespawn = DINO_RESPAWN_TURNS;
    showEventText(`Cheese Dino is down! −${DINO_DEATH_CHARGE} charge, back in ${DINO_RESPAWN_TURNS} turns.`,"danger");
}
function dinoTurnTick() {
    if (!(p1.dinoRespawn > 0)) return;
    p1.dinoRespawn--;
    if (p1.dinoRespawn > 0) return;
    if (!p1.battledeck?.[DINO] || grid("p1").some((c) => c.name == DINO)) return;
    p1.battledeck[DINO].exhausted = false;
    // shuffle him into what's left of the current draw order
    let at = randNum(p1.drawarrindex, p1.drawarr.length);
    p1.drawarr.splice(at,0,DINO);
    battletext.innerHTML = "Next Card: "+p1.drawarr[p1.drawarrindex];
    showEventText("Cheese Dino is back in your draw pile!","mana");
}
// -- UNLOCKS (localStorage) -- the copy-paste unlock code stays as export/backup
const UNLOCK_STORAGE_KEY = "questforbean.unlocks";
function storedUnlocks() {
    try { return localStorage.getItem(UNLOCK_STORAGE_KEY) ?? ""; } catch (e) { return ""; }
}
function saveUnlocks() {
    try { localStorage.setItem(UNLOCK_STORAGE_KEY, loadedUnlocks); } catch (e) {}
}
/** Characters with data-unlock="<id>" stay locked until that unlock is earned. */
function applyCharacterLocks() {
    document.querySelectorAll(".startmods[data-unlock]").forEach((el) => {
        let locked = !hasUnlock(el.getAttribute("data-unlock"));
        el.classList.toggle("locked",locked);
        el.querySelector(".lock-note")?.remove();
        if (locked) el.insertAdjacentHTML("afterbegin",`<p class="lock-note">🔒 Locked</p>`);
    });
}
loadedUnlocks = storedUnlocks();
currentUnlocks = loadedUnlocks;
if (byId("unlocks-txt")) byId("unlocks-txt").value = loadedUnlocks;
// -- ULTIMATE UI (Phase 4.12b) -- built here so index.html / style.css don't need to change
function ultimatePortraitHTML(def) {
    if (def.img) return `<img class="ult-face" src="${def.img}" alt="">`;
    return `<span class="ult-face letter">${def.character[0]}</span>`;
}
function ultimatePipsHTML(def) {
    let u = p1.ultimate;
    if (def.chargeuse) {
        let pips = "";
        for (let i = 0; i < def.chargeuse; i++) pips += `<span class="ult-pip${i < u.charge ? " full" : ""}"></span>`;
        return pips;
    }
    return "";
}
/** How it charges, in words (for tooltips and the backpack). */
function ultimateRuleText(def) {
    let parts = [];
    if (def.chargeper == "battle") parts.push(`+1 charge each battle, needs ${def.chargeuse}`);
    if (def.initcool) parts.push(`usable after ${def.initcool} turns in a battle`);
    if (def.battlecool) parts.push(`then recharges for ${def.battlecool} battles`);
    if (def.manause) parts.push(`costs ${def.manause} mana`);
    return parts.join(" · ");
}
function renderUltimatePanel() {
    let def = ultimateDef();
    let panel = byId("ultimate-panel");
    if (!def) { panel?.remove(); return; }
    if (!panel) {
        panel = document.createElement("div");
        panel.id = "ultimate-panel";
        document.querySelector("#player-div .player-bar")?.insertAdjacentElement("afterend",panel); // below the bar: the bar's free space is for modifiers/effects
        panel.addEventListener("click",(e) => { if (e.target.closest("#ultimate-btn")) useUltimate(); });
    }
    let status = ultimateStatus();
    let canClick = status.ready && turn == 1;
    panel.classList.toggle("ready",status.ready);
    panel.title = `${def.formal}: ${def.desc}\n${ultimateRuleText(def)}`;
    panel.innerHTML = `
        <span class="ult-portrait">${ultimatePortraitHTML(def)}</span>
        <span class="ult-name">${def.formal}</span>
        <span class="ult-pips">${ultimatePipsHTML(def)}</span>
        <span class="ult-status">${status.ready ? "READY" : status.reason}</span>
        <button type="button" id="ultimate-btn" ${canClick ? "" : "disabled"}>UNLEASH</button>`;
}
/** Read-only line for the backpack screen. */
function ultimateSummaryHTML() {
    let def = ultimateDef();
    if (!def) return "";
    let u = p1.ultimate, state;
    if (def.chargeuse) state = `charge ${u.charge}/${def.chargeuse}${u.charge >= def.chargeuse ? " (ready)" : ""}`;
    else {
        let left = Math.max(0, u.cooldownUntil - ((p1.battlesFought ?? 0) + 1));
        state = left > 0 ? `recharging: ${left} more battle${left > 1 ? "s" : ""}` : "ready next battle";
    }
    return `<p class="ult-summary" title="${def.desc}">${ultimatePortraitHTML(def)} <b>Ultimate: ${def.formal}</b> — ${state}</p>`;
}
// character select: show each character's ultimate
document.querySelectorAll(".startmods[data-character]").forEach((el) => {
    let def = ultimates[el.getAttribute("data-character")];
    if (def) el.insertAdjacentHTML("beforeend",`<p class="ult-select"><b>Ultimate: ${def.formal}</b> — ${def.desc} <i>(${ultimateRuleText(def)})</i></p>`);
    if (el.getAttribute("data-character") == "cheesedino") {
        let dino = cards[DINO];
        el.insertAdjacentHTML("beforeend",`<p class="ult-select"><b>Signature card: ${dino.formal}</b> — ${dino.ability.formal}: ${dino.ability.desc} <i>(+1 charge per Cheese Dino card you use: Cleaver, Deadstep, himself; needs ${dino.ability.chargeuse}; ${dino.hp} hp; when he dies he loses ${DINO_DEATH_CHARGE} charge and returns to your draw pile after ${DINO_RESPAWN_TURNS} turns)</i></p>`);
    }
});
applyCharacterLocks();
function setStartMod(mod) {
    p1.ultimate = {key: mod, charge: 0, cooldownUntil: 0}; // Phase 4.12: innate character ultimate
    shopRerollAt = null; // Phase 5: a new run's shops each get their reroll back
    relicChosenAt = null;
    p1.removals = 0;
    p1.battlesFought = 0;
    
    if (mod == "nephew") {
        addToDeck("p1","spearman");
        addToDeck("p1","spearman");
    }
    if (mod == "janjo") {
        let chosen = lootPick("standard");
        let tries = 0;
        do {
            chosen = lootPick("standard");
            tries++;
        } while (cards[chosen].type != "Attack" || tries < 100);
        addToDeck("p1",chosen);
        for (let i = 0; i < 1; i++) {
            let chosen = lootPick("standard");
            addToDeck("p1",chosen);
        }
        let chosenRelic = relicPick("standard",6);
        addRelic("p1",chosenRelic);
        p1.maxhealth = 100;
        p1.health = 100;
        p1.maxdiscards = 1;
        p1.coins = 100;
        p1.discards = 1;
        p1.managain = 4.5;
    }
    if (mod == "cheesedino") {
        addToDeck("p1",DINO);
        addToDeck("p1","cleaver");
        addToDeck("p1","deadstep");
    }
    if (mod == "greg") {
        addRelic("p1","goldenshovel");
        addToDeck("p1",changePropertiesByQuery(structuredClone(cards.spearman),"?hp=15"),["setcard"]);
        addToDeck("p1",changePropertiesByQuery(structuredClone(cards.spearman),"?hp=15"),["setcard"]);
        p1.maxhealth = 120;
        p1.health = 120;
        p1.maxdiscards = 1;
        p1.coins = 0;
        p1.discards = 1;
        p1.managain = 5;

    }
    p1.health *= difficultyScale("playerHealth");
    p1.maxhealth *= difficultyScale("playerHealth");
    p1.managain *= difficultyScale("playerManaGain");
    p1.health = Math.round(p1.health);
    p1.maxhealth = Math.round(p1.maxhealth);
    p1.managain = stepRound(p1.managain,0.1);
}
function handleSpecial(special) {
    let data = curspecials[special];
    console.log(data);
    if (!rerolled && !["chooserelic","buycard","buyrelic"].includes(special)) { // those have their own rules (Phase 5)
        rerolls = tryAccess(data,"rerolls",5);
        rerolled = true;
    }
    if (special == "chooserelic") { // Phase 5 boss reward: pick 1 of 3 relics, free
        embtnWrap.style.display = "block";
        embtn.innerHTML = "Choose a Relic";
        emtitle.innerHTML = "Choose a Relic";
        let picked = [];
        buildShopSlots("relic",tryAccess(data,"slots",SHOP_RELIC_SLOTS)).forEach((element,i) => fillChoiceRelicSlot(element,data,picked,i == 0 ? data.include : null));
    }
    if (special == "conchange") {
        if (hasUnlock(data.con) && tryAccess(data,"used") != true) {
            curlocation.loretext = data.loretext;
            if (Object.hasOwn(data,"addspecial")) {
                let newspecial = Object.keys(data.addspecial)[0];
                let newdata = data.addspecial[newspecial];
                curlocation.special[newspecial] = newdata;
                curspecials[newspecial] = newdata;
                delete curlocation.special.conchange;
                delete curspecials.conchange;
                enterAdventureScreen();
                return false;
            }
        }
    }
    if (special == "custom" && textfinished == true) {
        let specialdiv = specialEvent.createWrapper("custom");
        if (Object.hasOwn(data,"title")) {
            specialEvent.setTitle(data.title,specialdiv);
        }
        let possiblechoices = structuredClone(data.choices);
        for (let possible of Object.keys(possiblechoices)) {
            let choice = possiblechoices[possible];
            if (Object.hasOwn(choice,"con")) {
                if (typeof choice.con == "string") {
                    choice.con = [choice.con]
                }
                if (choice.con.includes("disposablecard") && Object.keys(p1.deck).length < 2) {
                    delete possiblechoices[possible];
                }
                if (choice.con.includes("haverelic") && Object.keys(p1.relics).length < 1) {
                    delete possiblechoices[possible];
                }
            }
        }

        if (Object.hasOwn(data,"choicepool") && Object.hasOwn(data,"choicecount")) {
            let choices = [];
            let pool = structuredClone(data.choicepool);
            for (let sampler of Object.keys(pool)) {
                if (Object.keys(possiblechoices).includes(sampler) == false) {
                    delete pool[sampler];
                }
            }
            for (let i = 0; i < data.choicecount; i++) {
                let chosen = lib.weight(pool);
                choices.push(chosen);
                delete pool[chosen];
            }
            for (let j =0; j < choices.length; j++) {
                let choice = data.choices[choices[j]];
                let opt = specialEvent.addOption(`<h2>${choice.h2}</h2><p>${choice.p}</p>`,choices[j],special,specialdiv);
            }
        } else {
            for (let j =0; j < Object.keys(possiblechoices).length; j++) {
                let choice = data.choices[Object.keys(possiblechoices)[j]];
                let opt = specialEvent.addOption(`<h2>${choice.h2}</h2><p>${choice.p}</p>`,Object.keys(possiblechoices)[j],special,specialdiv);
            }
        }
    }
    if (special == "setstage" && textfinished == true) {
        let specialdiv = specialEvent.createWrapper("setstage");
        if (Object.hasOwn(data,"title")) {
            specialEvent.setTitle(data.title,specialdiv);
        }
        for (let j =0; j < Object.keys(data.choices).length; j++) {
            let choice = data.choices[Object.keys(data.choices)[j]];
            let opt = specialEvent.addOption(`<h2>${choice.specialheader}</h2><p>${choice.specialdesc}</p>`,Object.keys(data.choices)[j],special,specialdiv);
        }
    }
    if (special == "setloc" && textfinished == true) {
        let specialdiv = specialEvent.createWrapper("setloc");
        if (Object.hasOwn(data,"title")) {
            specialEvent.setTitle(data.title,specialdiv);
        }
        for (let j =0; j < Object.keys(data.choices).length; j++) {
            let choice = data.choices[Object.keys(data.choices)[j]];
            let opt = specialEvent.addOption(`<h2>${choice.specialheader}</h2><p>${choice.specialdesc}</p>`,Object.keys(data.choices)[j],special,specialdiv);
        }
    }
    if (special == "addloc" && textfinished == true) {
        let specialdiv = specialEvent.createWrapper("addloc");
        if (Object.hasOwn(data,"title")) {
            specialEvent.setTitle(data.title,specialdiv);
        }
        for (let j =0; j < Object.keys(data.choices).length; j++) {
            let choice = data.choices[Object.keys(data.choices)[j]];
            let opt = specialEvent.addOption(`<h2>${choice.specialheader}</h2><p>${choice.specialdesc}</p>`,Object.keys(data.choices)[j],special,specialdiv);
        }
    }
    if (special == "gaincard" && textfinished == true) {
        byId("reroll").innerHTML = "Reroll (15 coda coins)";
        // New Way
        offerwrapper.style.display = "flex";
        cardoffer.classList.remove("hide");
        let cardName = "";
        let cardQuery = data.cardgain;
        if (cardQuery == undefined) {
            cardQuery ="";
        }
        if (data.cardloottable) {
            cardName = lootPick(data.cardloottable);
        } else {
            cardName = cardQuery.split("?")[0];
        }
        

        console.log(cardQuery,cards[cardName],cardName);
        offeredCard = changePropertiesByQuery(structuredClone(cards[cardName]),cardQuery);
        console.log(offeredCard);
        displayCard(cardoffer,offeredCard);
        if (rerolls <= 0) {
            byId("reroll").style.display = "none";
        } else {
            byId("reroll").style.display = "block";
        }
    }
    if (special == "gainrelic" && textfinished == true) {
        offerwrapper.style.display = "flex";
        relicoffer.classList.remove("hide");
        offeredRelic = data.relicgain;
        displayRelic(relicoffer,relics[offeredRelic]);
        if (rerolls <= 0) {
            byId("reroll").style.display = "none";
        } else {
            byId("reroll").style.display = "block";
        }
        // (it used to also addRelic here, on top of the click, so every offered relic was given twice)
    }
    if (special == "choosecard") {
        console.log("hi");
        embtnWrap.style.display = "block";
        embtn.innerHTML = "Choose Card";
        emtitle.innerHTML = "Choose Card";
        
        let shopUniques = []; // names already offered here (Uniques and everything else: no repeats)
        setShopCardSlots(tryAccess(data,"slots",SHOP_CARD_SLOTS)); // the event decides (default 5)
        shopCardSlots().forEach(function(element) {
            {
                let tempLootTable = "standard";
                if (tryAccess(data,"cardloottable") && Object.hasOwn(cardLootTables,tryAccess(data,"cardloottable"))) {
                    tempLootTable = data.cardloottable;
                }
                let card = structuredClone(shopcards[lootPick(tempLootTable,shopUniques)]); // its own copy (rolls used to change the shared template)
                shopUniques.push(card.name);
                shopOffers[element.id] = card;
                element.removeAttribute("data-sold");
                element.classList.remove("sold");
                card.effects = {};
                let chance = randNum(1,3); // 1/3 chance of increasing stats
                if (chance > 2) {
                    let chance2 = randNum(1,10);
                    if (chance2 > 0) { // guaranteed to provide 0.7-1.3x buff
                        if (Object.hasOwn(card,"atk")) {
                            card.atk *= randNum(7,13)/10;
                            card.atk = Math.round(card.atk);
                        }
                        if (Object.hasOwn(card,"heal")) {
                            card.heal *= randNum(7,13)/10;
                            card.heal = Math.round(card.heal);
                        }
                    } 
                    if (chance2 > 4) { // 60% chance of decreasing cooldown by 1
                        let prevcool = card.cool;
                        card.cool -= randNum(1,3);
                        if (card.cool < 1 && prevcool != 0) {
                            card.cool = 1;
                        }
                        if (card.cool < 0) {
                            card.cool = 0;
                        }
                        card.hp *= randNum(7,13)/10; // also further applies buff
                        card.hp = Math.round(card.hp);
                    }
                    if (chance2 > 7) { // 30% chance of decreasing manause by 0.5-1.5
                        let prevuse = card.manause;
                        if (card.manause >= 1) {
                            card.manause -= randNum(1,3)/2;
                        }
                        // ensures manause stays above 0.5 (cannot make below)
                        if (prevuse >= 0.5 && card.manause < 0.5) {
                            card.manause = 0.5;
                        }
                    }
                }
                element.style.width = "140px";
                element.style.height = "160px";
                displayCard(element,card);
                //element.innerHTML = `<h2>${card.formal}</h2>`;
                element.setAttribute("data-card",card.name);
                byId(element.getAttribute("id").replace("-main","-tag")).innerHTML = "";
            }
        });
        if (rerolls <= 0) {
            byId("reroll").style.display = "none";
        } else {
            byId("reroll").style.display = "block";
        }
    }
    if (special == "buycard") {
        embtnWrap.style.display = "block";
        embtn.innerHTML = "Open Shop";
        emtitle.innerHTML = "Buy Card";
        setShopCardSlots(tryAccess(data,"slots",SHOP_CARD_SLOTS));
        let picked = [];
        shopCardSlots().forEach((element) => fillShopCardSlot(element,data,picked));
        addShopServices(); // Phase 5: upgrade / remove, by clicking a backpack card
        shopData = data;
        showShopReroll();
    }
    if (special == "buyrelic") {
        let shopRelics = []; // Phase 5: no relic twice in one shop
        buildShopSlots("relic",tryAccess(data,"slots",SHOP_RELIC_SLOTS)).forEach((element) => fillShopRelicSlot(element,data,shopRelics));
        if (!Object.hasOwn(curspecials,"buycard")) addShopServices();
        shopData = data;
        showShopReroll();
        // ! SPECIAL EVENT DEPRECATED, MOVE TO THE OPEN SHOP AREA
        // TODO: HANDLE THE BUYING
        /*let specialdiv = specialEvent.createWrapper("relics");
        specialEvent.setTitle("RELICS",specialdiv);
        for (let i =0; i<3; i++) {
            let element = specialEvent.addOption("",i,"buyrelic",specialdiv);
            let relic = relics[lib.weight(relicLootTables[tryAccess(data,"relicloottable","standard")],6)]; // new weighted method
            console.log(relic);
            let chance = randNum(1,10);
            element.innerHTML = `<h2>${relic.formal}</h2>`;
            element.setAttribute("data-relic",relic.name);
            let cost = relicCosts[relic.name];
            element.setAttribute("data-cost",cost);
            element.classList.remove("tooltipholder");
            
            
            let text = `<p>${relic.desc}<br>${relic.rarity} RARITY`;
            text += ` | ${cost} COST`;
            text += "</p>";
            console.log(text);
            element.innerHTML += text;
            console.log(element.innerHTML);
            let relictooltip = document.createElement("span");
            relictooltip.style.width = "38%";
            relictooltip.className = "tooltip";
            let zehtml = `<h3 style="font-size:22px;margin:0;">${relic.formal}</h3><p style="font-size:14px;">${relic.desc}<br><br>${relic.advdesc}<br><br>Current relic stats: ${relic.attr.toString()}</p>`;
            let tries = 0;
            do {
                console.log("YE");
                if (zehtml.includes(".EXEC")) {
                    let zefunc = zehtml.splitTwo(".EXEC{","}");
                    let result = eval(zefunc);
                    if (result == "undefined" || result == undefined) {
                        result = "";
                    }
                    zehtml = zehtml.replace(".EXEC{"+zehtml.splitTwo(".EXEC{","}")+"}",result);
                }
                tries++;
            } while (tries < 50 && zehtml.includes(".EXEC"));
            relictooltip.innerHTML = zehtml;
            element.appendChild(relictooltip);
            element.classList.add("tooltipholder");
        }
        Array.from(document.getElementsByClassName("tooltip")).forEach(function(element2) {
            element2.remove();
        })
        */
        if (rerolls <= 0) {
            byId("reroll").style.display = "none";
        } else {
            byId("reroll").style.display = "block";
        }
    }
    if (special == "transformer") { // transform to rock dude
        let specialdiv = specialEvent.createWrapper(special);
        let opt1 = specialEvent.addOption("<h2>TRANSFORM</h2><p>Once you join the stone, there is no going back.</p>",1,special,specialdiv);;
        // TODO - ACTUALLY ADD THE HANDLER FOR THE SPECIAL EVENT
    }
    if (special == "speedingcar") {
        let specialdiv = specialEvent.createWrapper("speedingcar");
        specialEvent.setTitle("What to do?",specialdiv);
        specialEvent.addOption("<h2>Run Quickly</h2><p>Get out of the car's way, damaging cards in the process.</p>",1,special,specialdiv);
        specialEvent.addOption("<h2>Stay Still</h2><p>The car can't hurt you, right?</p>",2,special,specialdiv);
    }
    if (special == "redstarshrine") { // Phase 5: Red Star deals paid with max health
        let specialdiv = specialEvent.createWrapper(special);
        specialEvent.setTitle("The shrine offers:",specialdiv);
        dealPools.redstar.forEach((deal,i) => {
            if (deal.kind == "relic" && Object.hasOwn(p1.relics,deal.name)) return; // relics are unique
            let def = deal.kind == "relic" ? relics[deal.name] : cards[deal.name];
            let blurb = deal.kind == "relic" ? def.advdesc : (def.advdesc ?? def.desc);
            let opt = specialEvent.addOption(`<h2>${def.formal}</h2><p>${blurb}</p><p class="deal-cost">−${DEAL_MAX_HEALTH_COST} max health</p>`,i,special,specialdiv);
            opt.classList.add("deal");
        });
    }
    if (special == "beancandispenser") { // give 50 health for 20 coda coins
        let specialdiv = specialEvent.createWrapper(special);
        specialEvent.addOption("<h2>Bean Dispenser</h2><p>+50 health, but at the cost of 20 coda coins. Capped at max health.</p>",1,special,specialdiv);;
    }
    if (special == "drinkrobot") { // give two options: good cola and fake cola
        let specialdiv = specialEvent.createWrapper(special);
        let opt1 = specialEvent.addOption("<h2>FEEBOLE COLA</h2><p>A cola that many Feebolians drink. Sounds like ebola. 25 cost.</p>",1,special,specialdiv);;
        opt1.setAttribute("data-cost",25);
        opt1.setAttribute("data-heal",40);
        let opt2 = specialEvent.addOption("<h2>NEON ENERGY</h2><p>NEON ENERGY! AMAZING FOR THE MIND! ULTIMATE ENERGY! 100 cost.</p>",2,special,specialdiv);;
        opt2.setAttribute("data-cost",100);
        opt2.setAttribute("data-heal",-70);
    }
    if (special == "fight") { // cause fight with fakecoins
        let specialdiv = specialEvent.createWrapper(special);
        let opt1 = specialEvent.addOption(`<h2>${data.h2}</h2><p>${data.p}</p>`,1,special,specialdiv);
        opt1.setAttribute("data-cost",-50);
        opt1.setAttribute("data-fight",data.enemy);
    }
    if (special == "gainpower") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc3").style.display = "none";
        byId("sc2").style.display = "none";
        specialEvent.addOption("<h2>GAIN POWER</h2><p>BECOME THE ALMIGHTY</p>",1,special,specialdiv);;
    }
    if (special == "risk") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc2").style.display = "none";
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Take the risk.</h2><p>???</p>",1,special,specialdiv);;
    }
    if (special == "unclemanstatue") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc2").style.display = "none";
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Climb the statue.</h2><p>Seems a little dangerous.. Surely isn't that bad.. right?</p>",1,special,specialdiv);;
    }
    if (special == "flamebean") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc2").style.display = "none";
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Take the Bean Can.</h2><p>-50 health, but it must be worth it.. right?</p>",1,special,specialdiv);;
    }
    if (special == "celestial") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc2").style.display = "none";
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Join.</h2><p>Seek a better future.</p>",1,special,specialdiv);;
    }
    if (special == "crowattack") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Throw cards at them!</h2><p>Lose 2 random cards.</p>",1,special,specialdiv);;
        specialEvent.addOption("<h2>Run through the crows.</h2><p>Rahh!! They can't attack me!! -80 health.</p>",2,special,specialdiv);;
    }
    if (special == "suddenurge") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc3").style.display = "none";
        byId("sc2").style.display = "none";
        specialEvent.addOption("<h2>Steal.</h2><p>Gain an extra item for free!</p>",1,special,specialdiv);;
    }
    if (special == "danceclubspill") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Take the Cards</h2><p>Take all the cards you see, may or may not be yours.</p>",1,special,specialdiv);;
        specialEvent.addOption("<h2>Leave Quickly</h2><p>Lose a few random cards.</p>",2,special,specialdiv);;
    }
    if (special == "cardtornado") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Block the Tornado With Your Backpack</h2><p>+2 random cards.</p>",1,special,specialdiv);;
        specialEvent.addOption("<h2>Run Through the Tornado</h2><p>-80 health.</p>",2,special,specialdiv);;
    }
    if (special == "knowledge") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Book of Mana Harnessing</h2><p>+0.5 mana gain.</p>",1,special,specialdiv);;
        specialEvent.addOption("<h2>Book of Life</h2><p>+25% more max health.</p>",2,special,specialdiv);;
    }
    if (special == "rest") {
        let specialdiv = specialEvent.createWrapper(special);
        let opt1 = specialEvent.addOption("<h2>Standard Room</h2><p>+70 health, but at the cost of 50 coda coins. Capped at max health.</p>",1,special,specialdiv);
        opt1.setAttribute("data-cost",50);
        opt1.setAttribute("data-heal",70);
        let opt2 = specialEvent.addOption("<h2>ULTRA-CHEAP Room</h2><p>Dirty, old mattresses for the night. It's free, but only heals 20 health.</p>",2,special,specialdiv);
        opt2.setAttribute("data-cost",0);
        opt2.setAttribute("data-heal",20);
        
    }
    if (special == "mystery") {
        let specialdiv = specialEvent.createWrapper(special);
        specialdiv2.style.display = "none";
        byId("sc2").style.display = "none";
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Mystery Box</h2><p>Lose 120 coda coins, but get a random card with DOUBLE stats.</p>",1,special,specialdiv);
    }
    if (special == "donate") {
        let specialdiv = specialEvent.createWrapper(special);
        specialEvent.addOption("<h2>Donate</h2><p>Donate 10 coda coins for the greater good</p>",1,special,specialdiv);
    }
    if (special == "jamodarcardsdealer") {
        let specialdiv = specialEvent.createWrapper(special);
        specialdiv2.style.display = "none";
        specialEvent.addOption("<h2>1</h2><p>1 is simple. 1 is not composite or prime. 1 is superior.</p>",1,special,specialdiv);
        specialEvent.addOption("<h2>2</h2><p>2*2 and 2+2 are the same. 2 is the only even prime. 2 is the way.</p>",2,special,specialdiv);
        specialEvent.addOption("<h2>3</h2><p>3 rhymes with tree. 3 is a conservationist. #TeamThrees</p>",3,special,specialdiv);
    }
    if (special == "jamodarcardsvendingmachine") {
        let specialdiv = specialEvent.createWrapper(special);
        specialdiv2.style.display = "none";
        byId("sc2").style.display = "none";
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Use Vending Machine</h2><p>Get a random drink.</p>",1,special,specialdiv);
    }
    if (special == "strongwinds") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Keep Going</h2><p>Push further, but lose a card and a few coins along the way.</p>",1,special,specialdiv);;
        specialEvent.addOption("<h2>Succumb to the Winds</h2><p>-30 max health.</p>",2,special,specialdiv);
    }
    if (special == "filoriver") {
        let specialdiv = specialEvent.createWrapper(special);
        byId("sc2").style.display = "none";
        byId("sc3").style.display = "none";
        specialEvent.addOption("<h2>Pay the Subscription</h2><p>Pay.</p>",1,special,specialdiv);
    }
    if (special == "filomeats") {
        let specialdiv = specialEvent.createWrapper(special);
        specialEvent.addOption("<h2 class='text-brown'>Crispy BBQ Steak</h2><p>+50 max health & full stomach for 5 battles. Costs 100 CC</p>",1,special,specialdiv);
        specialEvent.addOption("<h2 class='text-yell'>Honey Chicken Wings</h2><p>+75 max health & full stomach for 3 battles. Costs 100 CC</p>",2,special,specialdiv);
        specialEvent.addOption("<h2 class='text-red'>Flaming Reaper Chicken</h2><p>-50 max health & flaming for 10 battles. Costs 50 CC",3,special,specialdiv);
    }
    if (Object.hasOwn(data,"showopt")) {
        let specialdiv = specialEvent.createWrapper(special);
        let info = specials[special];
        let opt1 = specialEvent.addOption(`<h2>${info.formal}</h2><p>${info.desc}</p>`,special,"focus-special",specialdiv);
    } else {
        if (["upgcard","sacrificecard","infernalfoil","energizer","destroycard","duplicatecard","diamondfoil","gamble"].includes(special)) {
            focusedSpecial = special;
        }
    }
}
function enterAdventureScreen() {
    adventurescreen.style.opacity = 1;
    adventurescreen.style.display = "block";
    curloctxt.innerHTML = "Current Location: "+curlocation.formal;
    console.log(curlocation);
    curlocdesctxt.innerHTML = curlocation.desc;
    if (curlocation.loretext.includes("||") == false) {
       
        currenttext = curlocation.loretext;
        textfinished = true;
    }
    if (["gaincard","gainrelic"].includes(curspecial1) == false && ["gaincard","gainrelic"].includes(curspecial2) == false) {
        offerwrapper.style.display = "none";
    }
    console.log(curlocation.loretext,textfinished);
    loretxt.innerHTML = curlocation.loretext;
    byId("shop-cards-container").style.display = "none";
    byId("shop-relics-container").style.display = "none";
    let zelist = ["destroycard","upgcard","energizer","duplicatecard","infernalfoil","diamondfoil","gaincard","gainrelic","buycard","choosecard"];
    let emmodallist = ["buycard","choosecard"];

    // SET BACK TO DEFUALT
    byId("aftertext").innerHTML = "";
    embtnWrap.style.display = "none";
    clearChildren(byId("special-wrapper"));
    byId("reroll").style.display = "none";
    focusedSpecial = null;

    if (Object.hasOwn(curlocation,"skipallowed")) {
        alttravelbtn.style.display = "block";
    } else {
        alttravelbtn.style.display = "none";
    }
    if (skipped == true && skippedAlt == false) {
        let prevLocation = locations[locationsarr[curlocationindex-1]]; // get the previous location
        if (tryAccess(prevLocation,"skipalt") && curlocation.name != tryAccess(prevLocation,"skipalt")) { // if skipalt, add it to the currentlocation
            if (tryAccess(prevLocation,"skipalt") == "none") {
                locationsarr.splice(curlocationindex,1);
            } else {
                locationsarr.splice(curlocationindex,1,tryAccess(prevLocation,"skipalt"));
            }
            skippedAlt = true;
            curlocation = locations[locationsarr[curlocationindex]];
            updateAdventureScreen();
            enterAdventureScreen();
        } else if (Object.hasOwn(prevLocation,"skipalt") == false) {
            console.log("hi3times");
            if (tryAccess(curlocation,"altdesc")) {
                curlocdesctxt.innerHTML = curlocation.altdesc;
            }
            if (tryAccess(curlocation,"alttext")) {
                curlocation.loretext = curlocation.alttext;
                currenttext = curlocation.loretext;
                loretxt.innerHTML = currenttext;
            }
            
            
        }
        
    } else if (skippedAlt == true) {
        skippedAlt = false;
    }
    if (curlocation.name == "lordkvictory") {
        p1.coins += 1000;
    }
    if (Object.hasOwn(curlocation,"proceedspecial")) {
        let splitarr1;
        let type;
        let typearg;
        if (curlocation.proceedspecial.includes("|")) {
            splitarr1 = curlocation.proceedspecial.split("|");
            type = splitarr1[0];
            typearg = splitarr1[1];
        } else {
            type = curlocation.proceedspecial;
        }
        if (type == "fight") {
            if (textfinished) {
                proceedtxt.innerHTML = "Begin Fight With "+enemies[typearg].formal;
                travelbtn.innerHTML = "Begin Fight";
            }
            
        }
    } else {
        let nextIndex = curlocationindex+1;
        if (nextIndex == locationsarr.length) {
            nextIndex = curlocationindex;
        }
        proceedtxt.innerHTML = "Travel To Next Location: "+locations[locationsarr[nextIndex]].formal;
        travelbtn.innerHTML = "Travel";
    }
    proceeddesc.innerHTML = curlocation.proceedtext;
    if (Object.hasOwn(curlocation,"special") && skipped == false) {
        curspecial1 = null;
        curspecial2 = null;
        if (tryAccess(curlocation,"excludegui") == false) {
            byId("sc1").style.display = "block";
            byId("sc2").style.display = "block";
            byId("sc3").style.display = "block";
        } else {
            byId("sc1").style.display = "none";
            byId("sc2").style.display = "none";
            byId("sc3").style.display = "none";
        }
        shopmod = null;
        if (curlocation.ultimatecharge && textfinished == true && p1.ultimate && p1.ultimateClaimedAt != curlocationindex) {
            p1.ultimateClaimedAt = curlocationindex; // once per visit
            addUltimateCharge(curlocation.ultimatecharge);
            byId("aftertext").innerHTML += `<p>Your ultimate (${ultimateDef()?.formal}) gained ${curlocation.ultimatecharge} charge.</p>`;
        }
        curspecials = structuredClone(curlocation.special);
        if (typeof curspecials == "object" && textfinished == true) {
            console.log("hi");
            for (let special in curspecials) {
                if (["buycard","choosecard"].includes(special)) {
                    byId("shop-cards-container").style.display = "block";
                }
                if (["buyrelic","chooserelic"].includes(special)) {
                    byId("shop-relics-container").style.display = "block";
                }
                handleSpecial(special);
            }
        }
        
        /*if (tryAccess(curlocation,"special") && curlocation.special.includes("|") == false) {
            curspecial1 = curlocation.special;
        } else {
            // e.g. the format goes like shop|special1|special2
            // can also be like noshop|special1 or just special1
            let secondhalf = curlocation.special.split("|");
            shopmod = secondhalf[0];
            secondhalf.splice(0, 1);
            curspecial1 = secondhalf[0];
            curspecial2 = secondhalf[1];
        }*/

        if (curspecial1 == "gaincard" && textfinished == true) {
            
        }
        
        
       
        // what does this statement even do?
        if (zelist.includes(curspecial1) || zelist.includes(curspecial2) && shopmod != "showopt" && !tryAccess(curlocation,"excludegui")) {
            let specialdiv = specialEvent.createWrapper(special);
            specialdiv2.style.display = "none";
            if (curlocation.name == "cosmeticshop") {
                let specialdiv = specialEvent.createWrapper(special);
            }
        }
        
        // END OF IMPORTANT
        
    } else {
        curspecials = {};
        let specialdiv = specialEvent.createWrapper(special);
        specialdiv2.style.display = "none";
        curspecial1 = null;
        curspecial2 = null;
    }
    statsdiv.innerHTML = `
    <p>
        ${p1.health} Health | ${p1.coins} Coda Coins
    </p>
    <p>
        ${p1.managain} Mana Gain | ${Math.floor(p1.maxdiscards)} Discards
    </p>
    `;
    statsdiv.insertAdjacentHTML("beforeend",ultimateSummaryHTML());
    console.log(textfinished);
    if (curlocation.loretext.includes("||") && textfinished == false) {
        travelbtn.innerHTML = "Next";
        alttravelbtn.style.display = "block";
        alttravelbtn.innerHTML = "Skip Dialogue";
        loretxt.innerHTML = currenttext;
        proceedtxt.style.display = "none";
        proceeddesc.style.display = "none";
        byId("reroll").style.display = "none";
        specialdiv2.style.display = "none";
        embtnWrap.style.display = "none";
        
    } else {
        alttravelbtn.innerHTML = "Skip";
        if (Object.hasOwn(curlocation,"skipallowed")) {
            alttravelbtn.style.display = "block";
        } else {
            alttravelbtn.style.display = "none";
        }
        if (Object.hasOwn(curlocation,"forceaction") && speciallock == false) {
            travelbtn.style.display = "none";
        } else {
            travelbtn.style.display = "block";
        }
        /*if (emmodallist.includes(curspecial1) || emmodallist.includes(curspecial2)) {
            embtnWrap.style.display = "block";
        } else {
            embtnWrap.style.display = "none";
        }*/
        console.log(curspecial1 != null && curspecial1 != "upgcard" && curspecial1 != "destroycard");
        if (curspecial1 != null && zelist.includes(curspecial1) == false) {
            let specialdiv = specialEvent.createWrapper(special);
            console.log("yo");
        }
        /*if (curspecial2 != null && zelist.includes(curspecial2) == false && curspecial1 != "mystery") {
            specialdiv2.style.display = "block";
        }*/
        if (emmodallist.includes(curspecial1) && (zelist.includes(curspecial2) == true || curspecial2 == null)) {
            let specialdiv = specialEvent.createWrapper(special);
            specialdiv2.style.display = "none";
        }
        if (textfinished == true) {
            loretxt.innerHTML = currenttext;
        }
        /*if (Object.keys(curspecials).includes("gaincard") == true || Object.keys(curspecials).includes("buycard") == true || Object.keys(curspecials).includes("buyrelic") == true) {
            byId("reroll").style.display = "block";
        } else {
            byId("reroll").style.display = "none";
        }*/
        proceedtxt.style.display = "block";
        proceeddesc.style.display = "block";
    }
    let invspecials = {
        "destroycard": {
            text: "Click a card to destroy it.",
            color: "rgb(90,20,20)",
        },
        "upgcard": {
            text: "Click a card to upgrade it.",
            color: "rgb(100,200,100)",
        },
        "gamble": {
            text: "Click a card to gamble.",
            color: "rgb(155,155,0)",
        },
        "energizer": {
            text: "Click a card to add an energizer foil to it.",
            color: "rgb(200,200,30)",
        },
        "diamondfoil": {
            text: "Click a card to apply a diamond foil.",
            color: "rgb(44, 130, 167)",
        },
        "duplicatecard": {
            text: "Click a card to duplicate.",
            color: "rgb(4, 0, 48)",
        },
    };
    
    // specey means special?
    for (let special in curspecials) {
        if (Object.keys(invspecials).includes(special)) {
            let zespec = special;
            invspecial.innerHTML = invspecials[zespec].text;
            invspecial.style.color = invspecials[zespec].color;
        } else {
            invspecial.innerHTML = "";
        }
    }  
    annotateText(loretxt);
    updateAdventureScreen();
    
    
}
function updateAdventureScreen() {
    checkDead();
    runRelicHooks("onUpdate");
    let totalpower = 0;
    statsdiv.innerHTML = `
    <p>
        ${p1.health}/${p1.maxhealth} Health | ${p1.coins} Coda Coins
    </p>
    <p>
        ${p1.managain} Mana Gain | ${Math.floor(p1.maxdiscards)} Discards
    </p>
    `;
    statsdiv.insertAdjacentHTML("beforeend",ultimateSummaryHTML());
    let rowlen = 4;
    if (window.matchMedia("(max-width:950px)").matches) {
        rowlen = 3;
    }
    if (screen.width/screen.height < 1.5) {
        rowlen = 3;
    }
    // -- DISPLAY INVENTORY CARDS
    if (inventorytable != null) {
        inventorytable.remove();
    }
    inventorytable = document.createElement('table');
    inventorytable.id = "inventorytable";
    inventorydiv.appendChild(inventorytable);
    let remainder = Object.keys(p1.deck).length % 4;
    let finaltr;
    
    for (let j = 0; j < Math.ceil(Object.keys(p1.deck).length/rowlen); j++) {
        let zerow = document.createElement('tr');
        if (j-Math.ceil(Object.keys(p1.deck).length/rowlen) == 1) {
            finaltr = zerow;
        }
        inventorytable.appendChild(zerow);
        for (let i = 0; i < rowlen; i++) {
            if ((j*rowlen)+i > Object.keys(p1.deck).length-1) {
                break;
            }
            let card = document.createElement('td'); // ? TESTING
            card.id = "inventorytablecard-"+Number((j*rowlen)+i);
            let curcard = p1.deck[Object.keys(p1.deck)[(j*rowlen)+i]];
            displayCard(card,curcard);
            card.setAttribute("data-card",Object.keys(p1.deck)[(j*rowlen)+i]);
            card.setAttribute("data-usetimes",0);
            card.className = "inventorytablecard";
            zerow.appendChild(card);
            totalpower += Math.round(Math.log(curcard.hp)*Math.max(Math.log(ifNo(curcard.maxammo,1)*2),1)*Math.max(Math.log(ifNo(curcard.atk,1)*2),1)*Math.max(Math.log(ifNo(curcard.heal,1)*2),1)/Math.max(Math.log(ifNo(curcard.cool,1)*2),1)/Math.max(Math.log(ifNo(curcard.manause,1)*2),1));
        }
    }
    playerpower = totalpower;
    powertxt.innerHTML = "POWER: "+playerpower;
    // RELICS
    if (relictable != null) {
        relictable.remove();
    }
    
    relictable = document.createElement('table');
    relictable.id = "inventorytable";3
    relicdiv.appendChild(relictable);
    let remainder2 = Object.keys(p1.deck).length % 4;
    let finaltr2;
    for (let j = 0; j < Math.ceil(Object.keys(p1.relics).length/rowlen); j++) {
        let zerow = document.createElement('tr');
        if (j-Math.ceil(Object.keys(p1.relics).length/rowlen) == 1) {
            finaltr2 = zerow;
        }
        relictable.appendChild(zerow);
        for (let i = 0; i < rowlen; i++) {
            if ((j*rowlen)+i > Object.keys(p1.relics).length-1) {
                break;
            }
            let relic = document.createElement('td');
            
            relic.style.width = "120px";
            relic.style.height = "120px";
            
            let currelic = p1.relics[Object.keys(p1.relics)[(j*rowlen)+i]];
            displayRelic(relic,currelic);
            zerow.appendChild(relic);
            //relic.appendChild(relictooltip);
        }
    }
    // ITEMS
    if (itemtable != null) {
        itemtable.remove();
    }
    
    itemtable = document.createElement('table');
    itemtable.id = "itemstable";
    itemdiv.appendChild(itemtable);
    
    let finaltr3;
    for (let j = 0; j < Math.ceil(Object.keys(p1.items).length/rowlen); j++) {
        let zerow = document.createElement('tr');
        if (j-Math.ceil(Object.keys(p1.items).length/rowlen) == 1) {
            finaltr3 = zerow;
        }
        itemtable.appendChild(zerow);
        for (let i = 0; i < rowlen; i++) {
            if ((j*rowlen)+i > Object.keys(p1.items).length-1) {
                break;
            }
            let item = document.createElement('td');
            item.style.width = "120px";
            item.style.height = "120px";
            let curitem = p1.items[Object.keys(p1.items)[(j*rowlen)+i]];
            displayItem(item,curitem);
            // Replaced the display Item method
            /*
            item.innerHTML = "<span class='title'>"+curitem.formal+":</span>";
            item.innerHTML += "<br><hr><span class='desc'>"+curitem.desc+"</span>";
            let tempimg;
            if (curitem.img != "") {
                tempimg = "url(img/items/"+curitem.name+".png)";  
                item.style.backgroundSize = "120px 120px";
            } else {
                tempimg = "url()";
                item.style.backgroundSize = "120px 120px";
            }
            item.style.backgroundSize = "120px 120px";
            item.style.backgroundImage = tempimg;
            item.className = "tooltipholder";
            let itemtooltip = document.createElement("span");
            itemtooltip.className = "tooltip";
            zerow.appendChild(item);
            let zehtml = `<h3 style="font-size:22px;margin:0;">${curitem.formal}</h3><p style="font-size:14px;">${curitem.desc}<br><br>${curitem.advdesc}<br><br>${curitem.attrname}: ${curitem.attr.toString()}</p>`;
            itemtooltip.innerHTML = zehtml;
            item.appendChild(itemtooltip);*/
            zerow.appendChild(item);
        }
    }
    Array.from(document.getElementsByClassName("inventorytablecard")).forEach(function(element) {
        element.addEventListener('click', function() {
            if (magnify_on) {
                magnify(p1.deck[element.getAttribute("data-card")]);
                return;
            }
            let card = p1.deck[element.getAttribute("data-card")];
            if (focusedSpecial == "shopupgrade") {
                upgradeForCoins(element.getAttribute("data-card"));
                return;
            }
            if (focusedSpecial == "shopremove") {
                removeFromDeckForCoins(element.getAttribute("data-card"));
                return;
            }
            if (focusedSpecial == "destroycard") {
                if (Object.keys(p1.deck).length == 1){
                    invspecial.innerHTML = "ONLY ONE CARD LEFT";
                    return false;
                }
                if (Object.hasOwn(curlocation,"specialmax")) {
                    if (speciallock == curlocation.specialmax) {
                        invspecial.innerHTML = "MAX DESTROYS REACHED";
                        return false;
                    }
                    if (typeof speciallock == "boolean") {
                        speciallock = 1;
                    } else {
                        speciallock++;
                    }
                }
                let card = p1.deck[element.getAttribute("data-card")];
                if (curlocation.name == "behindtallmart") {
                    p1.coins += 15;
                }
                if (curlocation.name == "roadtocoda4") {
                    if (speciallock == true) {
                        return false;
                    }
                    speciallock = true;
                    p1.coins += randNum(10,40);
                    if (randNum(1,2) == 1) {
                        p1.health += 30;
                    } else {
                        p1.health -= 30;
                    }
                    capPlayerHealth();
                    
                }
                invspecial.innerHTML = "CARD DESTROYED!";
                if (card.name == "spearman") {
                    unlockCounters.a1 += 1;
                    if (unlockCounters == 3) {
                        
                        addUnlock("a1");
                    }
                }
                delete p1.deck[element.getAttribute("data-card")];
                updateAdventureScreen();
            }
            if (focusedSpecial == "upgcard") {
                if (curlocation.name == "unclerictorappear") {
                    if (speciallock < 3) {
                        // Phase 5: through the upgrade-path engine (a forked card shows a chooser)
                        offerUpgrade(p1.deck[element.getAttribute("data-card")],(node) => node.cost,payStrict,() => {
                            speciallock = typeof speciallock == "boolean" ? 1 : speciallock + 1; // max 3 here
                        });
                    } else {
                        invspecial.innerHTML = "MAX CARD UPGRADES REACHED";
                    }
                }
                if (curlocation.name == "cosmeticshop") {
                    if (speciallock2 < 2) {
                        // speciallock means you cannot upgrade more than twice (or once if a card has been bought)
                        if (speciallock == true && speciallock2 == 1) {
                            invspecial.innerHTML = "MAX CARD UPGRADES REACHED";
                            return false;
                        } 
                        if (typeof speciallock2 == "boolean") {
                            speciallock2 = 1;
                        } else {
                            speciallock2++;
                        }
                        // buff stats by 1.1;
                        let card = p1.deck[element.getAttribute("data-card")];
                        card.hp *= 1.1;
                        card.hp = Math.round(card.hp);
                        if (Object.hasOwn(card,"atk")) {
                            card.atk *= 1.1;
                            card.atk = Math.round(card.atk);
                        }
                        if (Object.hasOwn(card,"heal")) {
                            card.heal *= 1.1;
                            card.heal = Math.round(card.heal);
                        }
                        invspecial.innerHTML = "CARD UPGRADED!";
                        updateAdventureScreen();
                    } else {
                        embtnWrap.style.display = "none";
                        invspecial.innerHTML = "MAX CARD UPGRADES REACHED";
                    }
                }
                
                if (curlocation.name == "jamodarcards2") {
                    if (speciallock < 3) {
                        // Phase 5: through the upgrade-path engine (a forked card shows a chooser)
                        offerUpgrade(p1.deck[element.getAttribute("data-card")],(node) => node.cost,payStrict,() => {
                            speciallock = typeof speciallock == "boolean" ? 1 : speciallock + 1; // max 3 here
                        });
                    } else {
                        invspecial.innerHTML = "MAX CARD UPGRADES REACHED";
                    }
                }
            }
            if (focusedSpecial == "sacrificecard") {
                if (curlocation.sacrificedcard != undefined) {
                    // Phase 5: through the upgrade-path engine, at a fifth of the price
                    offerUpgrade(p1.deck[element.getAttribute("data-card")],(node) => Math.round(node.cost/5),payStrict,() => {
                        speciallock = typeof speciallock == "boolean" ? 1 : speciallock + 1;
                        curlocation.sacrificedcard = undefined;
                    });
                } else {
                    if (Object.keys(p1.deck).length < 2) {
                        invspecial.innerHTML = "Can't sacrifice last card!";
                        return;
                    }
                    let card = p1.deck[element.getAttribute("data-card")];
                    curlocation.sacrificedcard = card;
                    delete p1.deck[element.getAttribute("data-card")];
                    invspecial.innerHTML = "CARD HAS BEEN SACRIFICED";
                    updateAdventureScreen();
                }
            }
            if (focusedSpecial == "gamble") {
                if (p1.coins < 50) {
                    invspecial.innerHTML = "INSUFFICIENT FUNDS";
                    return false;
                }
                if (Object.keys(p1.deck).length == 1) {
                    invspecial.innerHTML = "ONLY ONE CARD LEFT";
                    return false;
                }
                let card = p1.deck[element.getAttribute("data-card")];
                p1.coins -= 50;
                let chance = randNum(1,5);
                if (chance < 3) {
                    card.hp *= 1.5;
                    card.hp = Math.round(card.hp);
                    if (Object.hasOwn(card,"atk")) {
                        card.atk *= 1.5;
                        card.atk = Math.round(card.atk);
                    }
                    if (Object.hasOwn(card,"heal")) {
                        card.heal *= 1.5;
                        card.heal = Math.round(card.heal);
                    }
                } else {
                    delete p1.deck[element.getAttribute("data-card")];
                }
                updateAdventureScreen();
            }
            
            if (focusedSpecial == "energizer" && p1.coins >= 150 && speciallock2 < 2) {
                p1.coins -= 150;
                if (typeof speciallock2 == "boolean") {
                    speciallock2 = 1;
                } else {
                    speciallock2++;
                }
                let card = p1.deck[element.getAttribute("data-card")];
                card.cool -= 2;
                card.coolleft -= 2;
                if (card.cool < 1) {
                    card.cool = 1;
                }
                if (card.coolleft < 0) {
                    card.coolleft = 0;
                }
                invspecial.innerHTML = "CARD ENERGIZED!";
                updateAdventureScreen();
            }
            if (focusedSpecial == "infernalfoil" && speciallock == false && p1.deck[element.getAttribute("data-card")].cardmods.includes("infernalfoil") == false) {
                if (p1.coins < 300) {
                    invspecial.innerHTML = "Need 300 CC for Infernal Foil!";
                    return false;
                }
                if (typeof speciallock == "number") {
                    return false;
                }
                speciallock = true;
                p1.coins -= 300;
                let card = p1.deck[element.getAttribute("data-card")];
                card.cardmods.push("infernalfoil");
                invspecial.innerHTML = "Infernal Foil Applied!";
                updateAdventureScreen();
            }
            if (focusedSpecial == "diamondfoil" && p1.coins >= 200 && speciallock == false && p1.deck[element.getAttribute("data-card")].cardmods.includes("diamondfoil") == false) {
                speciallock = true;
                p1.coins -= 200;
                let card = p1.deck[element.getAttribute("data-card")];
                card.cardmods.push("diamondfoil");
                card.hp *= 5;
                card.hp = Math.round(card.hp);
                if (Object.hasOwn(card,"atk")) {
                    card.atk *= 2;
                    card.atk = Math.round(card.atk);
                }
                invspecial.innerHTML = "Diamond Foil Applied!";
                updateAdventureScreen();
            }
            if (focusedSpecial == "duplicatecard" &&speciallock == false) {
                speciallock = true;
                p1.coins += 50;
                let card = p1.deck[element.getAttribute("data-card")];
                let names = element.getAttribute("data-card");
                // gets the name
                if (/\d/.test(names)) {
                    names = names.substring(0,names.length-1);
                }
                let tries = 0;
                let newname;
                // adds a number at the end to avoid similar card names
                do {
                    newname = names+tries;
                    tries++;
                } while (Object.keys(p1.deck).includes(newname) == true && tries < 50);
                p1.deck[newname] = structuredClone(card);
                invspecial.innerHTML = "Card Duplicated!";
                updateAdventureScreen();
            }
            if (focusedSpecial == "givecard" && speciallock == false) {
                speciallock = true;
                if (Object.keys(p1.deck).length < 2) {
                    invspecial.innerHTML = "Can't give away last card!";
                    return;
                }
                let card = p1.deck[element.getAttribute("data-card")];
                delete p1.deck[element.getAttribute("data-card")];
                invspecial.innerHTML = "CARD HAS BEEN GIVEN AWAY!";
                updateAdventureScreen();
            }
        });
    });
}
/*function hideStat(element,show) {
    console.log("YES");
    let id = element.getAttribute("id");
    let index = Number(id.replace("c",""))-1;
    let card = p1.inventory[Object.keys(p1.inventory)[index]];
    console.log(card,index);
    if (show == true) {
        /*text-indent: 100%;
    white-space: nowrap;
    overflow: hidden;
        console.log("BA");
        element.style.fontSize = null;
        element.style.whiteSpace = null;
        element.style.overflow = null;
        element.style.backgroundImage = null;   
    } else {
        console.log("MA");
        element.style.fontSize = "0 !important";
        element.style.overflow = "hidden";
        if (card.name == "solarprism") {
            console.log("YAAA");
            element.style.backgroundImage = "url('img/cards/solarprism.png')";
            element.style.backgroundSize = "140px 160px";
        } else {
            console.log("NAAA");
            element.style.backgroundImage = null;   
        }
    }
}*/

turnbtn.addEventListener('click',function(){
    if (turn == 1 && blockturnover == false) {
        oppTurn();
    }
    
    
});
togglecardmode.addEventListener('click',function() {
    if (cardmode == 1) {
        cardmode = 2;
        togglecardmode.innerHTML = "Toggle Card Mode (Current: Select)";
    } else {
        cardmode = 1;
        /*if (focused != null) {
            unborder(focused.getAttribute("id"));
        }
        
        focused = null;*/
        togglecardmode.innerHTML = "Toggle Card Mode (Current: Use)";
    }
})
drawbtn.addEventListener('click',function(){
    if (p1.mana >= 3 && turn == 1 && reloading == false && drawableKeys(p1).length > 0) {
        p1.mana -= 3;
        if (Object.keys(p1.relics).includes("lightningbean")) {
            p1.mana += 1;
        }
        if (currentmode == "Custom" && customtype == "industrial") {
            dealCard("p1","factory");
        } else {
            drawCard("p1");
        }
        
        update();
    }
    
});
// Swap button (Phase 4.3), added here so index.html doesn't need to change
var swapbtn = document.createElement("button");
swapbtn.type = "button";
swapbtn.id = "swap";
swapbtn.innerHTML = `Swap (${SWAP_COST} mana)`;
swapbtn.title = "Select two of your cards (select mode), then swap their places. Moved cards can't act this turn.";
discardbtn.insertAdjacentElement("afterend",swapbtn);
discardbtn.insertAdjacentHTML("afterend","&emsp;");
swapbtn.addEventListener('click',function() {
    if (turn != 1) return;
    let mine = selectedCards.filter((id) => id.startsWith("c"));
    if (mine.length != 2) {
        showEventText("Select exactly 2 of your cards to swap (use select mode).","danger");
        return;
    }
    let a = cardAt("p1",Number(mine[0].replace("c",""))-1);
    let b = cardAt("p1",Number(mine[1].replace("c",""))-1);
    if (swapCards("p1",a,b)) {
        selectedCards = selectedCards.filter((id) => !mine.includes(id));
        update();
    }
});
discardbtn.addEventListener('click',function(){
    if (turn == 1 && Object.keys(p1.inventory).length > 0 && p1.discards > 0) {
        discard("p1");
    }
});
unselectbtn.addEventListener('click',function() {
    if (focused != null) {
        unborder(focused.getAttribute("id"));
        focused = null;
    }
    
})

playbtn.addEventListener("click",function() {
    if (unlocksLoaded == false) {
        loadUnlocks();
    }
    
    if (sob == 2 && debouncetimer > 30) {
        if (playbtn.innerHTML == "RESTART") {
            curlocation = locations.home;
            Game.p1 = newPlayer();
            p1 = Game.p1;
            addToDeck("p1","spearman");
            addToDeck("p1","spearman");
        }
        fullSD(menuscreen,adventurescreen,"none","block");
        window.setTimeout(enterAdventureScreen,200);
    }
    if (sob == 1) {
        createLocations();
        sob = 2;
        fullSD(menuscreen,modescreen,"none","flex");
    }
    
    
});
// startBattle("andreas");
Array.from(document.getElementsByClassName("modes")).forEach(function(element) {
    element.addEventListener('click', function() {
        if (debouncetimer < 30) {
            return false;
        }
        let id = element.getAttribute("id");
        let cleaned = id.replace("mode","");
        cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
        currentmode = cleaned;
        fullSD(modescreen,startmodsscreen,"none","flex");
    });
});
Array.from(document.getElementsByClassName("startmods")).forEach(function(element) {
    window.setTimeout(annotateText,1000,element.getElementsByTagName('p')[0]);
    element.addEventListener('click', function() {
        if (debouncetimer < 30) {
            return false;
        }
        if (element.classList.contains("locked")) return false; // Phase 4.12c: locked character
        startmod = element.getAttribute("data-character");
        setStartMod(startmod);
        fullSD(startmodsscreen,adventurescreen,"none","block");
        window.setTimeout(enterAdventureScreen,200);
        document.body.style.overflowY = "scroll";
        document.body.style.height = null;
        document.body.style.width = null;
    });
});
function sCondition(special) {
    let arr = [];
    if ((speciallock == false || typeof speciallock == "number") && curspecial1 == special) {
        arr = [true,1];
    } else if ((speciallock2 == false || typeof speciallock2 == "number") && curspecial2 == special) {
        arr = [true,2];
    } else {
        arr = [false,0];
    }
    return arr;
}
Array.from(document.getElementsByClassName("reroll")).forEach(function(element) {
    element.addEventListener('click', function() {
        if (curspecials && (Object.hasOwn(curspecials,"buycard") || Object.hasOwn(curspecials,"buyrelic"))) {
            rerollShop(); // Phase 5: shops have their own single reroll
            return;
        }
        if (rerolls > 0 && (p1.coins >= 15 || startmod == "greg")) {
            p1.coins -= 15;
            rerolls -= 1;
            rerolled = true;
            unlockCounters.total_rerolls += 1;
            if (unlockCounters.total_rerolls >= INSATIABLE_REROLLS) {
                addUnlock("a2");
            }
            /*Array.from(document.getElementsByClassName("specialcard")).forEach(function(element) {
                element.style.border = "2px solid black";
            });*/
            if (rerolls <= 0) {
                byId("reroll").style.display = "none";
            }
            enterAdventureScreen();
        }
    });
});
function handleSpecialCard(element) {
    if (element.hasAttribute("data-fight")) {
        if (element.hasAttribute("data-cost")) {
            p1.coins -= Number(element.getAttribute("data-cost"));
        }
        startBattle(element.getAttribute("data-fight"));
        fullSD(adventurescreen,gamescreen,"none","block");
        currenttext = "";
        textfinished = false;
        currenttextnum = 0;
        rerolled = false;
        element.removeAttribute("data-fight");
    }
    let con1 = false;
    let con2 = false;
    if (Object.hasOwn(curlocation,"actiontext") && speciallock == false) {
        con1 = true;
    }
    if (Object.hasOwn(curlocation,"forceaction") && speciallock == false) {
        con2 = true;
    }
    let special = element.getAttribute("data-special");
    let choice = Number(element.getAttribute('data-choice'));
    if (isNaN(choice)) {
        choice = element.getAttribute('data-choice');
    }
    let data = tryAccess(curlocation.special,special,{});
    if (Object.hasOwn(data,"choicecap") && Object.hasOwn(data,"choicesmade")) {
        if (data.choicesmade >= data.choicecap) {
            return;
        } else {
            data.choicesmade += 1;
        }
    }
    if (special == "custom") {
        // using data.id, you can add special stuff for custom events
        data = tryAccess(curlocation.special.custom.choices,choice,{});
    }
    if (special == "setstage") {
        data = tryAccess(curlocation.special.setstage.choices,choice,{});
    }
    if (special == "setloc") {
        data = tryAccess(curlocation.special.setloc.choices,choice,{});
    }
    if (special == "addloc") {
        data = tryAccess(curlocation.special.addloc.choices,choice,{});
    }
    if (element.hasAttribute("data-specialset")) {
        curspecial1 = element.getAttribute("data-specialset");
    }
    console.log(data,choice,special);
    if (data.id == "randomrelicloss") {
        delete p1.relics[randItem(Object.keys(p1.relics))];
    }
    if (data.id == "losecard") {
        delete p1.deck[Object.keys(p1.deck)[0]];
    }
    if (Object.hasOwn(data,"cost")) {
        console.log(data.cost);
        if ((Object.hasOwn(data,"pay") || startmod == "greg") || p1.coins >= data.cost) {
            p1.coins -= data.cost;
        } else {
            return;
        }
    }
    if (Object.hasOwn(data,"heal")) {
        p1.health += data.heal;
        if (!tryAccess(data,"maxheal")) {
            capPlayerHealth();
        }
    }
    if (Object.hasOwn(data,"maxheal")) {
        p1.maxhealth += data.maxheal;
    }
    if (Object.hasOwn(data,"coins")) {
        p1.coins += data.coins;
    }
    if (Object.hasOwn(data,"managain")) {
        p1.managain += data.managain;
    }
    if (Object.hasOwn(data,"startingmana")) {
        p1.startingmana += data.startingmana;
    }
    if (Object.hasOwn(data,"maxdiscards")) {
        p1.maxdiscards += data.maxdiscards;
    }
    if (Object.hasOwn(data,"gainitem")) {
        addItem("p1",data.gainitem[0],data.gainitem[1]);
    }
    if (Object.hasOwn(data,"gaincard")) {
        addToDeck("p1",data.gaincard);
    }
    if (Object.hasOwn(data,"gainrelic")) {
        addRelic("p1",data.gainrelic);
    }
    if (Object.hasOwn(data,"loseitem")) {
        removeItem("p1",data.loseitem[0],data.loseitem[1]);
    }
    if (special == "focus-special") {
        focusedSpecial = choice;
        if (choice == "shopupgrade") invspecial.innerHTML = "Click a card in your backpack to upgrade it.";
        if (choice == "shopremove") invspecial.innerHTML = `Click a card in your backpack to remove it (${removalCost()} coins).`;
        refreshShopServices();
    }
    if (special == "setstage") {
        setLoc("addstage",[curlocationindex,data.setstage]);
        travel();
    }
    if (special == "setloc") {
        setLoc("setloc",[curlocationindex,data.setloc]);
        travel();
    }
    if (special == "addloc") {
        setLoc("addloc",[curlocationindex,data.addloc]);
        travel();
    }
    console.log(special);
    if (special == 'gaincard' && element.hasAttribute("data-card")) {
        if (curlocation.name == "cosmeticshop" && speciallock2 == 2) {
            return false;
        }
        let num = Object.keys(curspecials).includes("gaincard");
        let card = element.getAttribute("data-card");
        if (ownsUnique(card)) return false; // Phase 4.14c
        addToDeck("p1",card);
        updateAdventureScreen();
        if (num == 1) {
            speciallock = true;
        } else {
            speciallock2 = true;
        }
        
        element.style.border = "7px solid black";
    }
    if (special == "buycard" && element.hasAttribute("data-card") && element.hasAttribute("data-cost")) {
        buyShopCard(element);
    }
    console.log(element.getAttribute('data-relic'),element.getAttribute('data-cost'),element.style.border,p1.coins,element.getAttribute('data-cost'))
    if (special == "buyrelic" && element.hasAttribute("data-relic") && element.hasAttribute("data-cost")) {
        buyShopRelic(element);
    }
    if (special == "mystery" && p1.coins >= 120 && speciallock < 3) {
        p1.coins -= 120;
        if (typeof speciallock == "boolean") {
            speciallock = 1;
        } else {
            speciallock++;
        }
        drawCard("p1",false,null,["addToDeck","doubleStats"]);
        updateAdventureScreen();
    }
    if (special == "speedingcar" && speciallock == false) { // damage card or take damage
        speciallock = true;
        console.log(choice);
        if (choice == 1) { // first option, debuffs cards
            for (let i =0; i < 2; i++) {
                let card = randKey(p1.deck);
                card.hp *= randNum(7,9)/10;
                if (Object.hasOwn(card,"atk")) {
                    card.atk = Math.round(card.atk*randNum(8,9.5)/10);
                }
                if (Object.hasOwn(card,"heal")) {
                    card.heal = Math.round(card.heal*randNum(8,9.5)/10);
                }
                if (Object.hasOwn(card,"cool") && randNum(1,2) == 1) {
                    card.cool += randNum(0,1);
                }
                if (Object.hasOwn(card,"coolleft")) {
                    card.coolleft += randNum(0,1);
                }
            }
        } else {
            p1.health -= 80; // take damage from car
        }
        
        updateAdventureScreen();
    }
    if (special == "redstarshrine") takeDeal(element,dealPools.redstar[choice]);
    if (special == "beancandispenser" && p1.coins >= 30) {
        p1.coins -= 30;
        p1.health += 50;
        p1.maxhealth += 50;
        updateAdventureScreen();
    }
    if (Object.keys(curspecials).includes("drinkrobot")) {
        if (p1.coins >= element.getAttribute("data-cost")) {
            p1.coins -= element.getAttribute("data-cost");
            p1.health += Number(element.getAttribute("data-heal"));
            capPlayerHealth();
            if (p1.health < 1) {
                p1.health = 1;
            }
            speciallock= true;
        }
        updateAdventureScreen();
    }
    if (Object.keys(curspecials).includes("gainpower") && speciallock ==false) {
        speciallock = true;
        p1.maxhealth = 1;
        p1.health = 1;
        for (let z = 0; z < Object.keys(p1.deck).length; z++) { // make all cards gain double stats, but set health to 1.
            let chosencard = p1.deck[Object.keys(p1.deck)[z]];
            chosencard.hp *= 2;
            if (Object.hasOwn(chosencard,"atk")) {
                chosencard.atk *= 2;
            }
            if (Object.hasOwn(chosencard,"heal")) {
                chosencard.heal *= 2;
            }
        }
        addItem("p1","power",1);
        updateAdventureScreen();
    }
    if (special == "risk" && Object.keys(p1.deck).length > 1) { // delete all cards except one, that card becomes the paragon.
        let card = randKey(p1.deck);
        let boostCount = 1;
        Object.keys(p1.deck).forEach(function(key) {
            if (p1.deck[key] != card) {
                boostCount += 0.25;
                delete p1.deck[key];
            }
        });
        card.hp *= boostCount;
        if (Object.hasOwn(card,"atk")) {
            card.atk *= boostCount;
        }
        if (Object.hasOwn(card,"cool")) {
            card.cool = 1;
        }
        addItem("p1","power",1);
        updateAdventureScreen();
    }
    if (special == "unclemanstatue") { // give random card at cost of 100 hp
        speciallock = true;
        let card = lootPick("standard");
        addToDeck("p1",card); // was card.name on a string, so it never gave a card
        p1.health -= 100;
        p1.coins += randNum(20,100);
        if (p1.health < 1) {
            p1.health = 1;
        }
        updateAdventureScreen();
    }
    if (special == "flamebean") { // give flamebean relic
        speciallock = true;
        p1.health -= 50;
        let key = {};
        Object.assign(key,relics.flamebean);
        p1.relics["flamebean"] = key;
        updateAdventureScreen();
    }
    if (special == "celestial") { // add celestial striker to deck
        p1.health -= 100;
        speciallock = true;
        addToDeck("p1","celestialstriker");
        addItem("p1","power",1);
    }
    if (special == "rest" && !speciallock) {
        if (p1.coins >= element.getAttribute("data-cost")) {
            p1.coins -= element.getAttribute("data-cost");
            p1.health += Number(element.getAttribute("data-heal"));
            capPlayerHealth();
            speciallock= true;
        }
        
        updateAdventureScreen();
    }
    if (special == "knowledge") {
        speciallock = true;
        if (choice == 1) {
            p1.managain += 0.5;
        } else if (choice == 2) {
            let am = Math.round(p1.maxhealth/4);
            p1.maxhealth += am;
            p1.health += am;
        }
        updateAdventureScreen();
    }
    if (special == "crowattack" && speciallock ==false) {
        // lose two random cards or 80 health
        speciallock = true;
        if (choice == 1 && Object.keys(p1.deck).length > 2) {
            let zecards = sample(Object.keys(p1.deck),2);
            for (let i =0; i < zecards.length; i++) {
                delete p1.deck[zecards[i]];
            }
        } else {
            p1.health -= 80;
        }
        updateAdventureScreen();
    }
    if (special == "suddenurge" && speciallock ==false) {
        speciallock = true;
        p1.health -= 80;
        updateAdventureScreen();
    }
    if (special=="danceclubspill" && speciallock ==false) {
        speciallock = true;
        let magnitude = [0,1];
        if (choice == 2 && Object.keys(p1.deck).length > 2) {
            let zecards = sample(Object.keys(p1.deck),randNum(magnitude[0],magnitude[1]));
            for (let i =0; i < zecards.length; i++) {
                delete p1.deck[zecards[i]];
            }
        } else {
            let zecards = sample(Object.keys(p1.deck),randNum(magnitude[0],magnitude[1]));
            for (let i =0; i < zecards.length; i++) {
                delete p1.deck[zecards[i]];
            }
            let card = lootPick("standard");
            addToDeck("p1",card);
            card = lootPick("standard");
            addToDeck("p1",card);
        }
        
    }
    if (special=="donate") {
        if (p1.coins >= 10 || startmod == "greg") {
            data.count += 1;
            p1.coins -= 10;
            if (data.count % 10 == 0) {
                addItem("p1","blessing",1);
                addUnlock("d1");
            }
        }
    }
    if (special=="cardtornado" && speciallock ==false) {
        speciallock = true;
        if (choice == 1) {
            let card = lootPick("standard");
            addToDeck("p1",card);
            card = lootPick("standard");
            addToDeck("p1",card);
        } else {
            p1.health -= 80;

        }
        
    }
    if (special=="jamodarcardsvendingmachine" && speciallock ==false && p1.coins >= 50) {
        speciallock = true;
        p1.coins -= 50;
        let rand = randNum(1,5);
        if (rand == 1) {
            p1.health += 50;
            p1.maxhealth += 50;
        } // GOOD DRINK!
        if (rand == 2) {
            p1.health += 25;
            p1.maxhealth += 25;
        } // Eh, decent!
        if (rand == 3) {
            let rand2 = randNum(-20,20);
            p1.health += rand2;
            p1.maxhealth += rand2;
        } // True rand
        if (rand == 4) {
            p1.health -= 25;
            p1.maxhealth -= 25;
        }
        if (rand == 5) {
            p1.health -= 50;
            p1.maxhealth -= 50;
        }// RIP
    }
    if (special=="jamodarcardsdealer" && speciallock ==false) {
        speciallock = true;
        let chosen = randNum(1,3);
        if (choice == chosen) {
            p1.coins += 100;
        } else {
            p1.coins -= 100;
        }
    }
    if (special=="strongwinds" && speciallock ==false) {
        speciallock = true;
        if (choice == 1 && Object.keys(p1.deck).length > 1) {
            // option 1: lose a card & a few coins
            let zecard = randItem(Object.keys(p1.deck));
            delete p1.deck[zecard];
            p1.coins -= randNum(15,70);
            if (p1.coins < 0) {
                p1.coins = 0;
            }
        } else {
            // option 2: lose 30 max health
            p1.maxhealth -= 30;
            if (p1.health > p1.maxhealth) {
                p1.health = p1.maxhealth;
            }
        }
    }
    if (special=="filoriver" && speciallock ==false) {
        // the subscription costs 150 coda coins
        speciallock = true;
        p1.coins -= 150;
    }
    if (special=="filomeats") {
        if (choice == 1 && p1.coins >= 100) {
            // option 1: +50 max health, fs for 5 battles
            p1.maxhealth += 50;
            p1.health += 50;
            addItem("p1","fullstomach",5);
            p1.coins -= 100;
        } else if (choice == 2 && p1.coins >= 100) {
            // option 2: +75 max health, fs for 3 battles
            p1.maxhealth += 75;
            p1.health += 75;
            addItem("p1","fullstomach",3);
            p1.coins -= 100;
        } else if (choice == 3 && p1.coins >= 50) {
            // option 3: -50 max health, fs 
            p1.maxhealth -= 50;
            p1.health -= 50;
            addItem("p1","flaming",10);
            p1.coins -= 50;
            checkDead();
        }
    }
    element.style.border = "7px solid black";
    
    if (Object.hasOwn(data,"choices") && Object.hasOwn(data.choices[choice],"actiontext")) {
        byId("aftertext").innerHTML += data.choices[choice].actiontext;
        annotateText(byId("aftertext"));
    }
    if (Object.hasOwn(data,"actiontext")) {
        byId("aftertext").innerHTML += data.actiontext;
        annotateText(byId("aftertext"));
    }
    if (con1) {
        byId("aftertext").innerHTML += curlocation.actiontext;
        annotateText(byId("aftertext"));
    }
    if (con2) {
        travelbtn.style.display = "block";
    }
    updateAdventureScreen();
}
Array.from(document.getElementsByClassName("specialcard")).forEach(function(element) {
    // SPECIALHANDLING BOOKMARK
    element.addEventListener('click', () => {
        handleSpecialCard(element);
    });
});
/** Click on a shop / choose-card slot (Phase 5: slots are built per event by buildShopSlots). */
function onShopSlotClick(element) {
        if (curspecials && Object.hasOwn(curspecials,"chooserelic") && element.hasAttribute("data-relic")) {
            takeChoiceRelic(element);
            return;
        }
        if (element.hasAttribute("data-specialset")) {
            curspecial1 = element.getAttribute("data-specialset");
        }

        if (Object.keys(curspecials).includes("choosecard") && element.hasAttribute("data-card")) {
            if (curlocation.name == "cosmeticshop" && speciallock2 == 2) {
                return false;
            }
            let num = Object.keys(curspecials).includes("choosecard");
            let offer = shopOffers[element.id];
            if (offer) addToDeck("p1",structuredClone(offer),["setcard"]); // exactly the version shown
            else addToDeck("p1",element.getAttribute("data-card"));
            updateAdventureScreen();
            if (num == 1) {
                speciallock = true;
            } else {
                speciallock2 = true;
            }
            // do this to impact the card wrapper
            byId(element.id+"-cardwrapper").style.border = "7px solid black";
        }
        if (Object.keys(curspecials).includes("buycard") == true && element.hasAttribute("data-card") && element.hasAttribute("data-cost")) {
            buyShopCard(element);
        }
        if (Object.keys(curspecials).includes("buyrelic") == true && element.hasAttribute("data-relic") && element.hasAttribute("data-cost")) {
            buyShopRelic(element);
        }
}
Array.from(document.getElementsByClassName("asp-main")).forEach(function(element) {
    element.addEventListener("click",() => onShopSlotClick(element));
});
function travel() {
    skipped = false;
    speciallock = false;
    speciallock2 = false;
    let specialdiv = specialEvent.createWrapper(special);
    specialdiv2.style.display = "none";
    Array.from(document.querySelectorAll(".specialcard, .asp-main")).forEach(function(element) {
        element.style.border = "2px solid black";
    });
    invspecial.innerHTML = "";
    playAudio("sounds/pop.mp3");
    console.log(curlocation);
    if (Object.hasOwn(curlocation,'special')) {
        if (Object.hasOwn(curlocation.special,'custom')) {
            if (Object.hasOwn(curlocation.special.custom,'choicesmade')) {
                curlocation.special.custom.choicesmade = 0;
            }
        }
    }

    if (travelbtn.innerHTML == "Travel") {
        if (curlocation.name == "danceclubsign") {
            skipped = true;
        }
        if (curlocation.name == "trafficlordvictory") {
            p1.coins -= 600;
            fullSD(adventurescreen,menuscreen,"none","block");
            sob = 2;
            //window.setTimeout(enterAdventureScreen,200);
            gametitle.innerHTML = "Coda At Last!";
            playbtn.innerHTML = "CONTINUE";
            byId("changelog-btn").style.display = "none";
            nextLoc();
            currenttext = "";
            textfinished = false;
            currenttextnum = 0;
            rerolled = false;
            return false;
            if (p1.coins < 600) {
                resetBattleUI();
                fullSD(adventurescreen,menuscreen,"none","block");
                sob = 2;
                //window.setTimeout(enterAdventureScreen,200);
                gametitle.innerHTML = "You Lose..";
                playbtn.innerHTML = "RESTART";
                byId("changelog-btn").style.display = "none";
                return false;
            }
        }
        if (curlocation.special == "setstage" && Object.hasOwn(curlocation,"specialopt") == false) {
            setLoc("addstage",[curlocation.name,curlocation.setstage]);
        }
        if (curlocation.special == "setloc" && Object.hasOwn(curlocation,"specialopt") == false) {
            setLoc("addloc",[curlocation.name,curlocation.setloc]);
        }
        nextLoc();
        // curlocation = locations[curlocation.nextloc];
        adventurescreen.style.opacity = 0;
        ultrawrapimg.src = "img/background/"+curlocation.locimg;
        window.setTimeout(enterAdventureScreen,200);
        textfinished = false;
        currenttext = "";
        currenttextnum = 0;
        rerolled = false;
        cardoffer.setAttribute("data-taken","no");
        relicoffer.setAttribute("data-taken","no");
        // reset offers
        offerwrapper.style.display = "none";
        offeredCard = {};
        offeredRelic = "";
        cardoffer.classList.add("hide");
        relicoffer.classList.add("hide");
         
    }
    if (travelbtn.innerHTML == "Begin Fight") {
        startBattle(curlocation.proceedspecial.split("|")[1]);
        fullSD(adventurescreen,gamescreen,"none","block");
        currenttext = "";
        textfinished = false;
        currenttextnum = 0;
        rerolled = false;
    }
    if (travelbtn.innerHTML == "Next") {
        if (curlocation.loretext.includes("||") && textfinished == false) {
            let texts = curlocation.loretext.split("||");
            let text = texts[currenttextnum];
            if (currenttextnum > 0) {
                text = "<br>"+text;
            }
            if (currenttextnum-texts.length >= -1) {
                console.log("hi");
                textfinished = true;
                currenttextnum = 0;
            } else {
                currenttextnum += 1;
            }
            currenttext += text;
            enterAdventureScreen();
        }
        
    }
}
travelbtn.addEventListener("click", function() {
    travel();
    return false;
    // ! DEPRECATED SCRIPT, USE TRAVEL() FOR FUNCTIONALITY
    skipped = false;
    speciallock = false;
    speciallock2 = false;
    let specialdiv = specialEvent.createWrapper(special);
    specialdiv2.style.display = "none";
    Array.from(document.querySelectorAll(".specialcard, .asp-main")).forEach(function(element) {
        element.style.border = "2px solid black";
    });
    invspecial.innerHTML = "";
    playAudio("sounds/pop.mp3");
    if (travelbtn.innerHTML == "Travel") {
        if (curlocation.name == "danceclubsign") {
            skipped = true;
        }
        if (curlocation.name == "trafficlordvictory") {
            p1.coins -= 600;
            fullSD(adventurescreen,menuscreen,"none","block");
            sob = 2;
            //window.setTimeout(enterAdventureScreen,200);
            gametitle.innerHTML = "Coda At Last!";
            playbtn.innerHTML = "CONTINUE";
            byId("changelog-btn").style.display = "none";
            nextLoc();
            
            currenttext = "";
            textfinished = false;
            currenttextnum = 0;
            rerolled = false;
            return false;
            if (p1.coins < 600) {
                resetBattleUI();
                fullSD(adventurescreen,menuscreen,"none","block");
                sob = 2;
                //window.setTimeout(enterAdventureScreen,200);
                gametitle.innerHTML = "You Lose..";
                playbtn.innerHTML = "RESTART";
                byId("changelog-btn").style.display = "none";
                return false;
            }
        }
        if (curlocation.special == "setpart" && Object.hasOwn(curlocation,"specialopt") == false) {
            setLoc("addpart",[curlocation.name,curlocation.setpart]);
        }
        if (curlocation.special == "setloc" && Object.hasOwn(curlocation,"specialopt") == false) {
            setLoc("addloc",[curlocation.name,curlocation.setloc]);
        }
        nextLoc();
        // curlocation = locations[curlocation.nextloc];
        adventurescreen.style.opacity = 0;
        ultrawrapimg.src = "img/background/"+curlocation.locimg;
        window.setTimeout(enterAdventureScreen,200);
        textfinished = false;
        currenttext = "";
        currenttextnum = 0;
        rerolled = false;
        cardoffer.setAttribute("data-taken","no");
        relicoffer.setAttribute("data-taken","no");
        // reset offers
        offerwrapper.style.display = "none";
        offeredCard = {};
        offeredRelic = "";
        cardoffer.classList.add("hide");
        relicoffer.classList.add("hide");
         
    }
    if (travelbtn.innerHTML == "Begin Fight") {
        startBattle(curlocation.proceedspecial.split("|")[1]);
        fullSD(adventurescreen,gamescreen,"none","block");
        currenttext = "";
        textfinished = false;
        currenttextnum = 0;
        rerolled = false;
    }
    if (travelbtn.innerHTML == "Next") {
        if (curlocation.loretext.includes("||") && textfinished == false) {
            let texts = curlocation.loretext.split("||");
            let text = texts[currenttextnum];
            if (currenttextnum > 0) {
                text = "<br>"+text;
            }
            if (currenttextnum-texts.length >= -1) {
                console.log("hi");
                textfinished = true;
                currenttextnum = 0;
            } else {
                currenttextnum += 1;
            }
            currenttext += text;
            enterAdventureScreen();
        }
        
    }
    
    
    
});
alttravelbtn.addEventListener("click", function() {
    Array.from(document.querySelectorAll(".specialcard, .asp-main")).forEach(function(element) {
        element.style.border = "2px solid black";
    });
    playAudio("sounds/pop.mp3");
    if (alttravelbtn.innerHTML == "Skip") {
        skipped = true;
        nextLoc();
        textfinished = false;
        adventurescreen.style.opacity = 0;
        currenttext = "";
        currenttextnum = 0;
        rerolls = 0;
        window.setTimeout(enterAdventureScreen,200);
    } else {
        let text = curlocation.loretext.replaceAll("||","<br>");
        textfinished = true;
        currenttextnum = 0;
        currenttext = text;
        enterAdventureScreen();
    }
    
});
cardoffer.addEventListener("click",function() {
    if (cardoffer.getAttribute("data-taken") == "no") {
        cardoffer.setAttribute("data-taken","yes");
        addToDeck("p1",offeredCard,["setcard"]);
        updateAdventureScreen();
    }
});
relicoffer.addEventListener("click",function() {
    if (relicoffer.getAttribute("data-taken") == "no") {
        relicoffer.setAttribute("data-taken","yes");
        addRelic("p1",offeredRelic);
        updateAdventureScreen();
    }
});
byId("togglevolume").addEventListener("click",function() {
    if (curvolume == 0.4) {
        curvolume = 0;
        byId("togglevolume").style.backgroundColor = `rgba(130,130,170,0.7)`;
    } else {
        curvolume = 0.4;
        byId("togglevolume").style.backgroundColor = `rgba(210, 210, 250, 0.7)`;
    }
});
/* CHANGELOG ANNOTATIONS */
var changelogtab = byId("changelogtab");
var tutorialtab = byId("tutorialtab");
var importanttab = byId("importanttab");
var annot_in = [".text-yell{",".text-blue{",".text-purp{",".text-green{",".text-red{",".text-highlight~~{",".text-linedeco~~{",".text-custom~~{",".text-woah{",".text-skewdash{",".italic{",".bold{",".text-maxi{",".plus{",".minus{",".text-number{",".text-quote{",".text-large{",".text-mini{",".text-small{",".text-white-hi{",".text-yell-hi{",".text-purp-hi{",".text-black-hi{",".text-code{",".text-feebolum{"
];
var annot_out = ["<span class='text-yell'>|||</span>","<span class='text-blue'>|||</span>","<span class='text-purp'>|||</span>","<span class='text-green'>|||</span>","<span class='text-red'>|||</span>","<mark style='background-color:zespecial;'>|||</mark>","<span style='text-decoration:zespecial;'>|||</span>","<span style='zespecial'>|||</span>","<span class='text-woah'>|||</span>","<div class='text-skewdash'><span>|||</span></div>","<span style='font-style:italic;'>|||</span>","<span style='font-weight:bolder;'>|||</span>","<span class='text-maxi'>|||</span>","<span class='text-positive'>|||</span>","<span class='text-negative'>|||</span>","<span class='text-number'>|||</span>","<span class='text-quote'>|||</span>","<span class='text-large'>|||</span>","<span class='text-mini'>|||</span>","<span class='text-small'>|||</span>","<mark class='text-white-hi'>|||</mark>","<mark class='text-yell-hi'>|||</mark>","<mark class='text-purp-hi'>|||</mark>","<mark class='text-black-hi'>|||</mark>","<span class='text-code'>|||</span>","<span class='text-feebolum'>|||</span>"];
function annotateText(element) {
    let zehtml = element.innerHTML;
    let tri = 0;
    do {
        if (zehtml.includes("${")) {
            let zefunc = zehtml.splitTwo("${","}");
            console.log(zefunc);
            zehtml = zehtml.replace("${"+zefunc+"}","["+zefunc+"]");
            element.innerHTML = zehtml;
        }
        tri++;
    } while (tri < 20 && zehtml.includes("${"));
    for (let i =0; i < annot_in.length; i++) {
        let annot = annot_in[i];
        if (element.innerText.includes(annot.replace("~~{","")) == false) {
            continue;
        }
        let tries = 0;
        do {
            let zetext = element.innerHTML;
            let annot1 = annot_out[i].split("|||")[0];
            let annot2 = annot_out[i].split("|||")[1];
            let zespecial;
            if (zetext.includes("~~") && annot.includes("~~")) {
                let substr = zetext.substring(zetext.indexOf("~~")+2,zetext.indexOf("{",zetext.indexOf("~~")));
                // 
                console.log(substr);
                zespecial = substr.replace("{","");
            }
            if (annot2.includes("zespecial") && zespecial != null) {
                annot2 = annot2.replace("zespecial",zespecial);
            }
            let index1 = zetext.indexOf(annot);
            if (zespecial) {
                index1 = zetext.indexOf("~~"+zespecial+"{");
            }
            console.log(zespecial);
            
            let textslice1 = zetext.substring(0,index1)
            let textslice2 = zetext.substring(index1,index1+zetext.substring(index1).indexOf("}"));
            
            
            let textslice3 = zetext.substring(index1+zetext.substring(index1).indexOf("}"));
            
            zetext = textslice1+textslice2.replace(annot,annot1)+textslice3.replace("}",annot2);
            if (zespecial) {
                console.log("yuh",textslice2.replace(zespecial,annot1.replace("zespecial",zespecial)));
                zetext = textslice1.replace(annot.replace("~~{",""),"")+textslice2.replace(zespecial,annot1.replace("zespecial",zespecial)).replace("~~","").replace("{","")+textslice3.replace("}",annot2);
            }
            element.innerHTML = zetext;
            /*let index2 = zetext.substring((index1-(annot_in[i].length-1))+annot_out[i].length-1).indexOf("}");
            zetext = zetext.substring(0,index2)+annot2+zetext.substring(index2+annot2.length-1);*/
            tries++;
            
        } while (element.innerHTML.includes(annot.replace("~~{","")) && tries < 20);
    }
}
Array.from(document.getElementsByClassName("modal-content")).forEach(function(element) {
    annotateText(element)
});
/* other stuff */
var backpackactive = true;
byId("backpack-toggle").addEventListener("click",function(e) {
    backpackToggle();
});
function backpackToggle() {
    if (backpackactive == true) {
        backpackactive = false;
        byId("a1").style.width = "100%";
        byId("a2").style.width = "0px";
    } else {
        backpackactive =true;
        byId("a1").style.width = "50%";
        byId("a2").style.width = "50%";
    }
}
byId("card-test-display-submit").addEventListener("click",function() {
    if (cards[byId("card-test-display-input").value.split(";")[0]] != undefined) {
        let input = byId("card-test-display-input").value;
        input = input.split(";");
        console.log(input);
        let zecard = structuredClone(cards[input[0]]);
        if (input.length > 1) {
            for (let i =0; i < input.length-1; i++) {
                let part = input[i+1].split("=");
                console.log(part);
                let part2 = part[1];
                let part1 = part[0];
                zecard[part1] = morphType(part2);
            }
        }
        
        displayCard(byId("card-test-display"),zecard);
    }
});
// hidden functions
function cheat(bool) {
    if (bool == 0) {
        byId("cheat-menu").classList.add("hide");
    } else {
        byId("cheat-menu").classList.remove("hide");
    }
}
Array.from(document.getElementsByClassName("cheat-btn")).forEach(function(element) {
    element.addEventListener("click",function() {
        let zecheat = Number(element.getAttribute("data-cheat"));
        let val = byId("cheat-input").value;
        if (zecheat == 1) {
            p2.health = 0;
            update();
        }
        if (zecheat == 2) {
            addToDeck("p1",val);
        }
        if (zecheat == 3) {
            p1.coins += Number(val);
        }
        if (zecheat == 4) {
            p1.deck[val] = levelUpDefault(p1.deck[val],1);
        }
        if (zecheat == 5) {
            addRelic("p1",val);
        }
        if (zecheat == 6) {
            if (locationsarr.includes(val)) {
                curlocationindex = locationsarr.indexOf(val)-1;
                travelbtn.innerHTML = "Travel";
                travel();
                enterAdventureScreen();
            } else {
                locationsarr.splice(curlocationindex,0,val);
                curlocationindex--;
                travelbtn.innerHTML = "Travel";
                travel();
                enterAdventureScreen();
            }
        }
        if (zecheat == 7) {
            addItem("p1",val.split(",")[0],Number(val.split(",")[1]));
        }
        updateAdventureScreen();
    });
});
dragElement(document.getElementById("cheat-menu"));

function dragElement(elmnt) {
  var pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
  if (document.getElementById(elmnt.id + "-header")) {
    // if present, the header is where you move the DIV from:
    document.getElementById(elmnt.id + "-header").onmousedown = dragMouseDown;
  } else {
    // otherwise, move the DIV from anywhere inside the DIV:
    elmnt.onmousedown = dragMouseDown;
  }

  function dragMouseDown(e) {
    e = e || window.event;
    e.preventDefault();
    // get the mouse cursor position at startup:
    pos3 = e.clientX;
    pos4 = e.clientY;
    document.onmouseup = closeDragElement;
    // call a function whenever the cursor moves:
    document.onmousemove = elementDrag;
  }

  function elementDrag(e) {
    e = e || window.event;
    e.preventDefault();
    // calculate the new cursor position:
    pos1 = pos3 - e.clientX;
    pos2 = pos4 - e.clientY;
    pos3 = e.clientX;
    pos4 = e.clientY;
    // set the element's new position:
    elmnt.style.top = (elmnt.offsetTop - pos2) + "px";
    elmnt.style.left = (elmnt.offsetLeft - pos1) + "px";
  }

  function closeDragElement() {
    // stop moving when mouse button is released:
    document.onmouseup = null;
    document.onmousemove = null;
  }
}
var lastkey;
var keylist = [];
document.addEventListener('keydown', function(event) {
    if(event.key == "c") {
        keylist.push("c");
    }
    if (lastkey == "c" && event.key == "h") {
        keylist.push("h");
    }
    if (lastkey == "h" && event.key == "e") {
        keylist.push("e");
    }
    if (lastkey == "e" && event.key =="a") {
        keylist.push("a");
    }
    if (lastkey == "a" && event.key == "t") {
        keylist.push("t");
    }
    if (keylist.toString().replaceAll(",","") == "cheat") {
        if (byId("cheat-menu").classList.contains("hide")) {
            cheat(1);
        } else {
            cheat(0);
        }
        keylist = [];
    }
    if (["c","h","e","a","t"].includes(event.key) == false) {
        keylist = [];
    }
    if (keylist.length > 5) {
        keylist = [];
    }
    console.log(lastkey,keylist);
    lastkey = event.key;
});
// (2^3)-(1*3)
function addUnlock(unlock) {
    if (currentUnlocks.includes(unlock) == false && loadedUnlocks.includes(unlock) == false && Object.keys(unlocks).includes(unlock)) {
        currentUnlocks += unlock+";";
        byId("unlocks-txt").value = currentUnlocks;
        
        byId("unlock-notif").classList.remove("hide");
        byId("unlock-notif").style.top = "50%";
        byId("unlock-notif").style.background = "ghostwhite";
        byId("unlock-title").innerHTML = unlocks[unlock].formal;
        byId("unlock-desc").innerHTML = unlocks[unlock].desc;
        loadedUnlocks = currentUnlocks;
        saveUnlocks();
        applyCharacterLocks();
    }
}
function hasUnlock(unlock) {
    let text = loadedUnlocks.split(";");
    return text.includes(unlock);
}
function loadUnlocks() {
    unlocksLoaded = true;
    loadedUnlocks = byId("unlocks-txt").value;
    handleUnlocks(loadedUnlocks);
    currentUnlocks = loadedUnlocks;
    saveUnlocks();
    applyCharacterLocks();
}
byId("load-unlocks").addEventListener("click", () => {
    loadUnlocks();
    
});
byId("save-unlocks").addEventListener("click",() => {
    let copyText = byId('unlocks-txt');
    copyText.select();
    copyText.setSelectionRange(0,99999);
    navigator.clipboard.writeText(copyText.value);
    alert("Copied text!");
});

function handleUnlocks(unlockText) {
    let unlockArr = unlockText.split(";");
    for (let i =0; i < unlockArr.length; i++) {
        let unlock = unlockArr[i];
        
        if (Object.keys(unlocks).includes(unlock) == false) {
            continue;
        }
    }
    for (let i =0; i<Object.keys(unlocks).length;i++) {
        let unlock = Object.keys(unlocks)[i];
        if (unlockArr.includes(unlock)) {
            continue
        }
        //if (unlock == "a1") delete cardLootTables.standard.bloodstainedspear;
        //if (unlock == "d1") document.querySelectorAll("[data-character='greg']")[0].classList.add("hide");
    }
}

/* RESPONSIVE LAYOUT */
function responsive() {
    if (window.matchMedia("(max-width:810px)").matches || screen.width/screen.height < 1.3) {
        let enemyDiv = byId("enemy-div");
        enemyDiv.style.position = "relative";
    }
}
responsive();