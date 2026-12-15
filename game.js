(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const startBtn = document.getElementById('startBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const livesEl = document.getElementById('lives');
  const W = canvas.width, H = canvas.height;

  let state = 'menu', score = 0, lives = 3, level = 1;
  let player, bullets, enemies, particles, stars, lastTime = 0, spawnTimer = 0;
  const keys = {};
  let mobileLeft = false, mobileRight = false, mobileFire = false;

  function resetGame() {
    score = 0; lives = 3; level = 1; spawnTimer = 0;
    player = { x: W/2, y: H-65, speed: 330, cooldown: 0, invuln: 0 };
    bullets = []; enemies = []; particles = [];
    updateHud();
  }
  function makeStars() {
    stars = Array.from({length:115}, () => ({
      x:Math.random()*W, y:Math.random()*H,
      r:Math.random()*1.7+.4, speed:25+Math.random()*90
    }));
  }
  function updateHud() {
    scoreEl.textContent = String(score).padStart(6,'0');
    levelEl.textContent = String(level).padStart(2,'0');
    livesEl.textContent = lives > 0 ? Array(lives).fill('♥').join(' ') : '—';
  }
  function showOverlay(title, message, buttonText) {
    overlayTitle.textContent = title;
    overlayText.textContent = message;
    startBtn.innerHTML = `${buttonText} <span>→</span>`;
    overlay.classList.remove('hidden');
  }
  function startGame() {
    resetGame(); state = 'playing'; overlay.classList.add('hidden');
    pauseBtn.disabled = false; pauseBtn.textContent = 'Ⅱ PAUSE';
  }
  function pauseGame() {
    if (state === 'playing') {
      state = 'paused'; showOverlay('MISSION PAUSED','Take a breath, pilot. Your galaxy can wait.','RESUME');
      startBtn.onclick = resumeGame; pauseBtn.textContent = '▶ RESUME';
    } else if (state === 'paused') resumeGame();
  }
  function resumeGame() {
    state = 'playing'; overlay.classList.add('hidden');
    pauseBtn.textContent = 'Ⅱ PAUSE'; startBtn.onclick = startGame;
  }
  function gameOver() {
    state = 'over'; pauseBtn.disabled = true;
    showOverlay('SHIP DESTROYED',`Final score: ${score} · You reached level ${level}.`,'PLAY AGAIN');
    startBtn.onclick = startGame;
  }
  function addExplosion(x,y,color,n=14) {
    for(let i=0;i<n;i++){
      const a=Math.random()*Math.PI*2, speed=45+Math.random()*190;
      particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,
        life:.35+Math.random()*.45,max:.8,color,size:2+Math.random()*3});
    }
  }
  function spawnEnemy() {
    const size=16+Math.random()*11;
    enemies.push({x:35+Math.random()*(W-70),y:-30-size,size,
      speed:85+Math.random()*65+level*10,
      vx:(Math.random()-.5)*55,hp:level>=4&&Math.random()<.2?2:1});
  }
  function fire() {
    if(player.cooldown<=0){
      bullets.push({x:player.x,y:player.y-24,vy:-570});
      player.cooldown=.19;
    }
  }
  function circleHit(a,b,r) { return Math.hypot(a.x-b.x,a.y-b.y)<r; }

  function update(dt) {
    stars.forEach(s=>{s.y+=s.speed*dt;if(s.y>H){s.y=-3;s.x=Math.random()*W;}});
    if(state!=='playing') return;
    let dx=0,dy=0;
    if(keys.ArrowLeft||keys.a||keys.A||mobileLeft) dx--;
    if(keys.ArrowRight||keys.d||keys.D||mobileRight) dx++;
    if(keys.ArrowUp||keys.w||keys.W) dy--;
    if(keys.ArrowDown||keys.s||keys.S) dy++;
    const mag=Math.hypot(dx,dy)||1;
    player.x+=dx/mag*player.speed*dt; player.y+=dy/mag*player.speed*dt;
    player.x=Math.max(24,Math.min(W-24,player.x));
    player.y=Math.max(H*.42,Math.min(H-28,player.y));
    player.cooldown=Math.max(0,player.cooldown-dt);
    player.invuln=Math.max(0,player.invuln-dt);
    if(keys[' ']||mobileFire) fire();

    level=1+Math.floor(score/120);
    spawnTimer-=dt;
    if(spawnTimer<=0){spawnEnemy();spawnTimer=Math.max(.32,1.05-level*.055);}
    bullets.forEach(b=>b.y+=b.vy*dt);
    bullets=bullets.filter(b=>b.y>-10);

    enemies.forEach(e=>{e.y+=e.speed*dt;e.x+=e.vx*dt;if(e.x<e.size||e.x>W-e.size)e.vx*=-1;});
    for(let i=enemies.length-1;i>=0;i--){
      const e=enemies[i];
      // An enemy that flies past the player is missed, not a hit.
      if(e.y>H+30){enemies.splice(i,1);continue;}
      // Use a tighter collision radius so near-misses do not damage the ship.
      if(player.invuln<=0&&Math.hypot(player.x-e.x,player.y-e.y)<e.size+9){
        enemies.splice(i,1);addExplosion(player.x,player.y,'#63e8f2',20);loseLife(player.x,player.y);
      }
    }
    for(let i=bullets.length-1;i>=0;i--){
      const b=bullets[i]; let hit=-1;
      for(let j=0;j<enemies.length;j++){if(circleHit(b,enemies[j],enemies[j].size*.8)){hit=j;break;}}
      if(hit>=0){
        bullets.splice(i,1);const e=enemies[hit];e.hp--;addExplosion(e.x,e.y,'#ffb35c',5);
        if(e.hp<=0){enemies.splice(hit,1);score+=10;addExplosion(e.x,e.y,'#ff627e',18);updateHud();}
      }
    }
    particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;});
    particles=particles.filter(p=>p.life>0);
    updateHud();
  }
  function loseLife(x,y) {
    if(player.invuln>0) return;
    lives--;player.invuln=1.1;updateHud();
    if(lives<=0) gameOver();
  }

  function drawShip(x,y,scale=1,color='#65e7f2') {
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.fillStyle='#ffad61';ctx.beginPath();ctx.moveTo(-7,15);ctx.lineTo(0,34+Math.random()*5);ctx.lineTo(7,15);ctx.fill();
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-27);ctx.lineTo(-24,22);ctx.lineTo(0,12);ctx.lineTo(24,22);ctx.closePath();ctx.fill();
    ctx.fillStyle='#274e8c';ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(-9,13);ctx.lineTo(9,13);ctx.closePath();ctx.fill();
    ctx.fillStyle='#f5ffff';ctx.beginPath();ctx.arc(0,-3,4,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawEnemy(e) {
    ctx.save();ctx.translate(e.x,e.y);ctx.fillStyle='#ff627e';
    ctx.beginPath();ctx.moveTo(0,e.size);ctx.lineTo(-e.size,-e.size*.4);
    ctx.lineTo(-e.size*.45,-e.size);ctx.lineTo(e.size*.45,-e.size);
    ctx.lineTo(e.size,e.size*.4);ctx.closePath();ctx.fill();
    ctx.fillStyle='#8c244b';ctx.beginPath();ctx.moveTo(0,e.size*.45);ctx.lineTo(-e.size*.5,-e.size*.3);ctx.lineTo(e.size*.5,-e.size*.3);ctx.fill();
    ctx.fillStyle='#ffc16c';ctx.beginPath();ctx.arc(0,-3,4,0,Math.PI*2);ctx.fill();
    if(e.hp>1){ctx.fillStyle='#48243b';ctx.fillRect(-e.size,-e.size-8,e.size*2,3);ctx.fillStyle='#70f0b2';ctx.fillRect(-e.size,-e.size-8,e.size*2*e.hp/2,3);}
    ctx.restore();
  }
  function draw() {
    const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#050a1b');g.addColorStop(1,'#101936');
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    // distant nebula
    const neb=ctx.createRadialGradient(W*.72,H*.42,5,W*.72,H*.42,260);
    neb.addColorStop(0,'rgba(75,70,160,.16)');neb.addColorStop(1,'rgba(5,8,25,0)');
    ctx.fillStyle=neb;ctx.fillRect(0,0,W,H);
    stars.forEach(s=>{ctx.fillStyle=`rgba(205,225,255,${.35+Math.random()*.55})`;ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill();});
    // top HUD band
    ctx.fillStyle='rgba(8,15,37,.92)';ctx.fillRect(0,0,W,43);
    ctx.strokeStyle='#27395e';ctx.beginPath();ctx.moveTo(0,43);ctx.lineTo(W,43);ctx.stroke();
    ctx.font='bold 15px Arial';ctx.fillStyle='#f4f6ff';ctx.fillText(`SCORE  ${String(score).padStart(6,'0')}`,18,27);
    ctx.fillStyle='#65e7f2';ctx.fillText(`LEVEL  ${String(level).padStart(2,'0')}`,W/2-40,27);
    ctx.fillStyle='#a5b3d2';ctx.fillText('STARFALL',W-110,27);
    bullets.forEach(b=>{ctx.shadowBlur=13;ctx.shadowColor='#65e7f2';ctx.fillStyle='#eaffff';ctx.beginPath();ctx.arc(b.x,b.y,4,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;});
    enemies.forEach(drawEnemy);
    particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;});
    if(player&&state!=='menu'&&state!=='over'){
      if(player.invuln<=0||Math.floor(performance.now()/90)%2===0)drawShip(player.x,player.y);
    }
    ctx.fillStyle='#ff748a';ctx.font='bold 14px Arial';ctx.fillText('♥ '.repeat(lives),18,H-18);
  }
  function loop(timestamp) {
    const dt=Math.min((timestamp-lastTime)/1000||0,0.035);lastTime=timestamp;
    update(dt);draw();requestAnimationFrame(loop);
  }
  window.addEventListener('keydown',e=>{
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
    keys[e.key]=true;
    if(e.key.toLowerCase()==='p'&&state!=='menu'&&state!=='over')pauseGame();
    if(e.key==='Enter'&&(state==='menu'||state==='over'))startGame();
  });
  window.addEventListener('keyup',e=>keys[e.key]=false);
  startBtn.addEventListener('click',()=>{if(state==='paused')resumeGame();else startGame();});
  pauseBtn.addEventListener('click',pauseGame);
  function holdButton(el,down,up){
    el.addEventListener('pointerdown',e=>{e.preventDefault();down();});
    ['pointerup','pointerleave','pointercancel'].forEach(ev=>el.addEventListener(ev,up));
  }
  document.querySelectorAll('[data-key="left"]').forEach(el=>holdButton(el,()=>mobileLeft=true,()=>mobileLeft=false));
  document.querySelectorAll('[data-key="right"]').forEach(el=>holdButton(el,()=>mobileRight=true,()=>mobileRight=false));
  holdButton(document.getElementById('fireBtn'),()=>mobileFire=true,()=>mobileFire=false);

  resetGame();makeStars();requestAnimationFrame(loop);
})();
