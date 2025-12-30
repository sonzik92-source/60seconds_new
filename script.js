const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = 600; canvas.height = 450;

const bgMusic = new Audio('bg_music.mp3'); bgMusic.loop = true;
const entrySound = new Audio('door_open.mp3');

let day = 1;
let inventory = { food: 0, water: 0, med: 0, boots: 0 };
let pocket = []; 
let gameState = 'menu';
let historyLog = ["День 1: Мы заперлись в хрущевке. Пора выживать."];
let journalRead = false;
let saveliiHelped = false;
let rescueDay = -1;
let expedition = { member: null, daysLeft: 0 };

let group = {
    "Коля": { active: true, hp: 100, hunger: 0, thirst: 0, imgId: "char-main", normal: "char_normal.png", hungry: "char_hungry.png" },
    "Леончик": { active: false, hp: 100, hunger: 0, thirst: 0, imgId: "char-leon", normal: "char_leon.png", hungry: "char_leon_hungry.png" },
    "Адир": { active: false, hp: 100, hunger: 0, thirst: 0, imgId: "char-adir", normal: "char_adir.png", hungry: "char_adir_hungry.png" }
};

const player = { x: 300, y: 100, size: 20, speed: 3.5 };
const walls = [{x: 100, y: 150, w: 400, h: 15}, {x: 50, y: 250, w: 15, h: 100}, {x: 450, y: 300, w: 100, h: 15}];
const hatch = { x: 270, y: 15, w: 60, h: 60 };
let roomItems = [];
const keys = {};

// --- МОБИЛЬНОЕ УПРАВЛЕНИЕ ---
const joystickZone = document.getElementById('joystick-zone');
const joystickStick = document.getElementById('joystick-stick');
let jActive = false;

function handleJoystick(e) {
    if(!jActive) return;
    const t = e.touches ? e.touches[0] : e;
    const r = joystickZone.getBoundingClientRect();
    const dx = t.clientX - (r.left + 50);
    const dy = t.clientY - (r.top + 50);
    const dist = Math.min(35, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    joystickStick.style.left = (30 + Math.cos(angle) * dist) + 'px';
    joystickStick.style.top = (30 + Math.sin(angle) * dist) + 'px';
    keys['KeyW'] = dy < -10; keys['KeyS'] = dy > 10;
    keys['KeyA'] = dx < -10; keys['KeyD'] = dx > 10;
}
joystickZone.addEventListener('touchstart', (e) => { jActive = true; handleJoystick(e); });
joystickZone.addEventListener('touchmove', (e) => { e.preventDefault(); handleJoystick(e); });
joystickZone.addEventListener('touchend', () => { 
    jActive = false; joystickStick.style.left = '30px'; joystickStick.style.top = '30px';
    keys['KeyW'] = keys['KeyS'] = keys['KeyA'] = keys['KeyD'] = false;
});
document.getElementById('mobile-action-btn').addEventListener('touchstart', (e) => { e.preventDefault(); keys['Space'] = true; });
document.getElementById('mobile-action-btn').addEventListener('touchend', () => { keys['Space'] = false; });

// --- УНИВЕРСАЛЬНЫЙ КЛИК ---
function attach(id, fn) {
    const el = document.getElementById(id);
    el.addEventListener('click', (e) => { e.preventDefault(); fn(); });
    el.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); });
}

function startGame() {
    bgMusic.play().catch(() => {});
    gameState = 'scavenge';
    document.getElementById('ui-menu').classList.add('hidden');
    document.getElementById('ui-scavenge').classList.remove('hidden');
    spawnItems();
    let timeLeft = 60;
    const tId = setInterval(() => {
        timeLeft--;
        document.getElementById('timer').innerText = timeLeft;
        if(timeLeft <= 0) { clearInterval(tId); finishScavenge(); }
    }, 1000);
    requestAnimationFrame(gameLoop);
}

function spawnItems() {
    roomItems = [];
    for(let i=0; i<35; i++) {
        let r = Math.random();
        let type = r < 0.4 ? 'food' : r < 0.8 ? 'water' : 'med';
        roomItems.push({ x: 30+Math.random()*540, y: 80+Math.random()*340, type, collected: false });
    }
}

function gameLoop() {
    if(gameState !== 'scavenge') return;
    let nx = player.x, ny = player.y;
    if(keys['KeyW']) ny -= player.speed; if(keys['KeyS']) ny += player.speed;
    if(keys['KeyA']) nx -= player.speed; if(keys['KeyD']) nx += player.speed;
    
    let col = walls.some(w => nx < w.x+w.w && nx+player.size > w.x && ny < w.y+w.h && ny+player.size > w.y);
    if(!col && nx > 0 && nx < 580 && ny > 0 && ny < 430) { player.x = nx; player.y = ny; }
    
    ctx.clearRect(0,0,600,450);
    ctx.fillStyle = '#1a252f'; ctx.fillRect(0,0,600,450);
    ctx.fillStyle = '#34495e'; walls.forEach(w => ctx.fillRect(w.x, w.y, w.w, w.h));
    ctx.fillStyle = '#e74c3c'; ctx.fillRect(hatch.x, hatch.y, hatch.w, hatch.h);

    roomItems.forEach(i => {
        if(!i.collected) {
            ctx.fillStyle = i.type==='food'?'#f1c40f':i.type==='water'?'#3498db':'#e74c3c';
            ctx.fillRect(i.x, i.y, 15, 15);
            if(Math.hypot(player.x-i.x, player.y-i.y) < 35 && keys['Space'] && pocket.length < 4) { 
                i.collected = true; pocket.push(i.type);
            }
        }
    });

    if(Math.hypot(player.x-(hatch.x+30), player.y-(hatch.y+30)) < 45 && keys['Space']) {
        pocket.forEach(t => inventory[t]++);
        pocket = [];
    }

    ctx.fillStyle = '#e67e22'; ctx.fillRect(player.x, player.y, player.size, player.size);
    document.getElementById('items-in-hand').innerText = pocket.length;
    requestAnimationFrame(gameLoop);
}

function finishScavenge() {
    gameState = 'bunker';
    document.getElementById('ui-scavenge').classList.add('hidden');
    document.getElementById('ui-bunker').classList.remove('hidden');
    updateBunkerUI();
}

function updateBunkerUI() {
    document.getElementById('inv-food').innerText = inventory.food;
    document.getElementById('inv-water').innerText = inventory.water;
    document.getElementById('inv-med').innerText = inventory.med;
    document.getElementById('inv-boots').innerText = inventory.boots;
    document.getElementById('day-num').innerText = day;
    for(let n in group) {
        let p = group[n]; let img = document.getElementById(p.imgId);
        if (p.active && expedition.member !== n) {
            img.classList.remove('hidden');
            img.src = (p.hunger > 2 || p.thirst > 2) ? p.hungry : p.normal;
        } else img.classList.add('hidden');
    }
}

function nextDay() {
    day++; journalRead = false;
    const btn = document.getElementById('next-day-btn');
    btn.disabled = true; btn.classList.add('locked');

    let report = [`--- День ${day} ---`];
    if(expedition.member) {
        expedition.daysLeft--;
        if(expedition.daysLeft <= 0) {
            let f = Math.floor(Math.random()*8)+1, w = Math.floor(Math.random()*8)+1, m = Math.floor(Math.random()*2);
            inventory.food += f; inventory.water += w; inventory.med += m;
            inventory.boots += (Math.random() < 0.3 ? 1 : 0);
            report.push(`${expedition.member} вернулся с добычей!`); expedition.member = null;
        }
    }
    for(let n in group) {
        let p = group[n]; if(!p.active || expedition.member === n) continue;
        p.hunger++; p.thirst++;
        if(p.hunger > 2) p.hp -= 20; if(p.thirst > 2) p.hp -= 25;
        if(p.hp <= 0) { p.active = false; report.push(`${n} погиб.`); }
    }

    if (day === 5 && !group["Леончик"].active) triggerArrival("Леончик", "char_leon.png", "Дарова! Это Леончик.");
    else if (day === 7 && !group["Адир"].active) triggerArrival("Адир", "char_adir.png", "Салам! Это Адир.");
    else if (day >= 6) {
        let d = Math.random();
        if (day >= 16 && !saveliiHelped && d < 0.1) triggerSavelii();
        else if (d < (day >= 16 ? 0.3 : 0.2)) triggerResourceEvent();
        else addJournalNote(report);
    } else report.push("Тихий день.");

    if(saveliiHelped && day === rescueDay) { alert("ПОБЕДА! ВАС СПАСЛИ!"); location.reload(); }
    historyLog.push(...report);
    updateBunkerUI();
    if(!Object.values(group).some(p => p.active)) { alert("Все погибли."); location.reload(); }
}

function triggerResourceEvent() {
    const evs = [
        { n: "Грузовик", m: "Фура с припасами!", r: {f:8, w:4, m:1} },
        { n: "Аптека", m: "Нашли склад таблеток.", r: {f:0, w:0, m:5} },
        { n: "Дождь", m: "Набрали воды.", r: {f:0, w:8, m:0} },
        { n: "Посылка", m: "Еда у двери.", r: {f:4, w:4, m:2} }
    ];
    let e = evs[Math.floor(Math.random()*evs.length)];
    showEvent("box.png", e.n, e.m, [{text: "Взять", cb: () => { inventory.food += e.r.f; inventory.water += e.r.w; inventory.med += e.r.m; hideEvent(); }}]);
}

function addJournalNote(report) {
    const notes = [
        "Исчезла консерва, нашли под столом. Как?",
        "Адир видел гигантского мандарина.",
        "Коля ловил Wi-Fi кастрюлей.",
        "Коля поймал паука Аркадия.",
        "В бункере пахнет сыростью. Не к добру.",
        "Нашли зеркало. Лучше бы не смотрели.",
        "Кто-то съел сахар втихаря.",
        "Адир нарисовал на стене окно."
    ];
    report.push(notes[Math.floor(Math.random()*notes.length)]);
}

function toggleJournal() {
    journalRead = true;
    document.getElementById('next-day-btn').disabled = false;
    document.getElementById('next-day-btn').classList.remove('locked');
    document.getElementById('next-day-btn').innerText = "ЗАКОНЧИТЬ ДЕНЬ";
    document.getElementById('journal-overlay').classList.toggle('hidden');
    renderJournal();
}

function renderJournal() {
    let html = "";
    for(let n in group) {
        let p = group[n]; if(!p.active) continue;
        html += `<div class="char-card"><b>${n}</b> [${p.hp}%]<br>
            <button onclick="useItem('food','${n}')" ontouchstart="useItem('food','${n}')">🥫</button>
            <button onclick="useItem('water','${n}')" ontouchstart="useItem('water','${n}')">💧</button>
            <button onclick="useItem('med','${n}')" ontouchstart="useItem('med','${n}')">💊</button>
            <button onclick="startExpedition('${n}')" ontouchstart="startExpedition('${n}')" style="background:#8e44ad;color:white">🏃</button>
        </div>`;
    }
    document.getElementById('journal-stats').innerHTML = html;
    document.getElementById('journal-log').innerHTML = historyLog.slice(-5).map(l => `<p>${l}</p>`).join("");
}

function useItem(t, n) {
    if(inventory[t] > 0) {
        let p = group[n];
        if(t === 'food' && p.hunger > 0) { inventory.food--; p.hunger = 0; }
        else if(t === 'water' && p.thirst > 0) { inventory.water--; p.thirst = 0; }
        else if(t === 'med') { inventory.med--; p.hp = Math.min(100, p.hp+40); }
        updateBunkerUI(); renderJournal();
    }
}

function startExpedition(n) {
    if(expedition.member) return;
    expedition.member = n; expedition.daysLeft = 5;
    toggleJournal(); updateBunkerUI();
}

function triggerArrival(n, i, m) {
    showEvent(i, n, m, [{text: "Впустить", cb: () => { entrySound.play(); group[n].active=true; inventory.food+=3; inventory.water+=3; hideEvent(); }}, {text: "Нет", cb: hideEvent}]);
}

function triggerSavelii() {
    showEvent("savelii.png", "Савелий", "Дай обувь!", [{text: "Дать", cb: () => { if(inventory.boots>0){inventory.boots--; saveliiHelped=true; rescueDay=day+15; hideEvent();}else alert("Нет!"); }}, {text: "Нет", cb: hideEvent}]);
}

function showEvent(img, n, m, acts) {
    document.getElementById('event-img').src = img;
    document.getElementById('event-name').innerText = n;
    document.getElementById('event-msg').innerText = m;
    const box = document.getElementById('event-actions'); box.innerHTML = '';
    acts.forEach(a => {
        let b = document.createElement('button'); b.innerText = a.text;
        b.onclick = (e) => { e.preventDefault(); a.cb(); };
        b.ontouchstart = (e) => { e.preventDefault(); a.cb(); };
        box.appendChild(b);
    });
    document.getElementById('event-window').classList.remove('hidden');
}
function hideEvent() { document.getElementById('event-window').classList.add('hidden'); updateBunkerUI(); }

window.onload = () => {
    attach('btn-open-journal', toggleJournal);
    attach('btn-close-journal', toggleJournal);
    attach('next-day-btn', () => { if(journalRead) nextDay(); });
};

window.onkeydown = (e) => keys[e.code] = true;
window.onkeyup = (e) => keys[e.code] = false;