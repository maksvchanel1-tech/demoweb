(() => {
  const canvas = document.querySelector('.orbit-canvas');
  const aside = canvas?.closest('.hero-aside');
  const context = canvas?.getContext('2d');
  if (!canvas || !aside || !context) return;

  let mobileMode = window.innerWidth <= 768;
  let overlay = null;
  let overlayContext = null;

  function createOverlay() {
    if (overlay || mobileMode) return;
    overlay = document.createElement('canvas');
    overlay.setAttribute('aria-hidden', 'true');
    Object.assign(overlay.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      width: '0',
      height: '0',
      pointerEvents: 'none',
      zIndex: '11',
    });
    document.body.append(overlay);
    overlayContext = overlay.getContext('2d');
  }

  createOverlay();

  const rings = [
    { rx: 112, ry: 47, rotation: -0.48, speed: 0.16, phase: 0, points: [], renderedPoints: [] },
    { rx: 83, ry: 126, rotation: 0.96, speed: -0.12, phase: 1.2, points: [], renderedPoints: [] },
  ];
  let pointCount = mobileMode ? 60 : 220;
  const pointer = { x: -1000, y: -1000, screenX: -1000, screenY: -1000, vx: 0, vy: 0, active: false, isTouch: false };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const planets = [
    { ring: 0, angle: 0.2, speed: 0.24, radius: 3.2, color: [190, 153, 255], mode: 'orbit', trail: [], hitCooldown: 0 },
    { ring: 1, angle: 2.1, speed: -0.19, radius: 2.8, color: [124, 218, 255], mode: 'orbit', trail: [], hitCooldown: 0 },
    { ring: 0, angle: 3.8, speed: -0.16, radius: 2.5, color: [157, 177, 255], mode: 'orbit', trail: [], hitCooldown: 0 },
  ];
  let width = 0;
  let height = 0;
  let pageWidth = 0;
  let pageHeight = 0;
  let lastFrameTime = 0;
  let lastPointerTime = 0;
  let pointerPageX = -1000;
  let pointerPageY = -1000;
  let pointerClientX = -1000;
  let pointerClientY = -1000;

  function resizeCanvas() {
    mobileMode = window.innerWidth <= 768;
    pointCount = mobileMode ? 60 : 220;
    const bounds = aside.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const pixelRatio = mobileMode
      ? Math.min(window.devicePixelRatio || 1, 1.5)
      : (window.devicePixelRatio || 1);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    if (mobileMode) {
      overlay?.remove();
      overlay = null;
      overlayContext = null;
      pageWidth = width;
      pageHeight = height;
      planets.forEach((planet) => {
        planet.mode = 'orbit';
        planet.trail = [];
        planet.sparks = [];
        planet.embers = [];
        planet.hitCooldown = 0;
      });
      resetPointer();
    } else {
      createOverlay();
      const overlayRatio = window.devicePixelRatio || 1;
      pageWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
      pageHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      overlay.style.width = `${pageWidth}px`;
      overlay.style.height = `${pageHeight}px`;
      overlay.width = Math.round(pageWidth * overlayRatio);
      overlay.height = Math.round(pageHeight * overlayRatio);
      overlayContext.setTransform(overlayRatio, 0, 0, overlayRatio, 0, 0);
    }

    const scale = Math.min(width / 280, height / 300, 1);
    rings[0].rx = 112 * scale;
    rings[0].ry = 47 * scale;
    rings[1].rx = 83 * scale;
    rings[1].ry = 126 * scale;
    rings.forEach((ring) => {
      ring.points = Array.from({ length: pointCount }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }));
      ring.renderedPoints = [];
    });
  }

  function drawRing(ring, centerX, centerY, elapsed) {
    const angle = ring.rotation + ring.phase + (reducedMotion ? 0 : elapsed * ring.speed);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const positions = [];
    const gapRadius = 12;
    const influenceRadius = 72;

    for (let i = 0; i < pointCount; i += 1) {
      const t = (i / pointCount) * Math.PI * 2;
      const baseX = ring.rx * Math.cos(t);
      const baseY = ring.ry * Math.sin(t);
      const x = centerX + baseX * cos - baseY * sin;
      const y = centerY + baseX * sin + baseY * cos;
      const point = ring.points[i];
      const dx = x + point.x - pointer.x;
      const dy = y + point.y - pointer.y;
      const speed = Math.hypot(pointer.vx, pointer.vy);
      const flowX = speed > 45 ? pointer.vx / speed : 1;
      const flowY = speed > 45 ? pointer.vy / speed : 0;
      const along = dx * flowX + dy * flowY;
      const across = -dx * flowY + dy * flowX;
      const longRadius = influenceRadius * 1.35;
      const shortRadius = influenceRadius * 0.62;
      const ovalDistance = Math.sqrt((along / longRadius) ** 2 + (across / shortRadius) ** 2);
      const distance = Math.hypot(dx, dy);
      let targetX = 0;
      let targetY = 0;

      if (pointer.active && ovalDistance < 1) {
        const falloff = Math.exp(-4.5 * ovalDistance * ovalDistance);
        const normal = distance || 1;
        const push = falloff * 34;
        const drag = falloff * Math.min(speed / 1800, 1) * 13;
        targetX = (dx / normal) * push + flowX * drag;
        targetY = (dy / normal) * push + flowY * drag;
      }

      point.vx = (point.vx + (targetX - point.x) * 0.13) * 0.78;
      point.vy = (point.vy + (targetY - point.y) * 0.13) * 0.78;
      point.x += point.vx;
      point.y += point.vy;
      positions.push({ x: x + point.x, y: y + point.y, distance });
    }
    ring.renderedPoints = positions;

    context.lineWidth = 1;
    for (let i = 0; i < pointCount; i += 1) {
      const a = positions[i];
      const b = positions[(i + 1) % pointCount];
      const distance = Math.min(a.distance, b.distance);
      const gap = pointer.active ? Math.max(0, 1 - distance / gapRadius) : 0;
      const edgeGlow = pointer.active
        ? Math.max(0, 1 - Math.abs(distance - gapRadius * 1.6) / 20)
        : 0;
      const alpha = 0.2 * (1 - gap);
      if (alpha <= 0.005 && edgeGlow <= 0.01) continue;

      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.strokeStyle = edgeGlow > 0.01
        ? `rgba(164, 139, 255, ${Math.max(alpha, edgeGlow * 0.58)})`
        : `rgba(155, 160, 255, ${alpha})`;
      context.shadowColor = 'rgba(151, 116, 255, 0.9)';
      context.shadowBlur = !mobileMode && edgeGlow > 0.01 ? 9 * edgeGlow : 0;
      context.stroke();
    }
    context.shadowBlur = 0;
  }

  function drawStar(centerX, centerY, elapsed) {
    const dx = pointer.x - centerX;
    const dy = pointer.y - centerY;
    const distance = Math.hypot(dx, dy);
    const near = pointer.active ? Math.max(0, 1 - distance / 105) : 0;
    const tilt = pointer.active ? Math.max(-0.16, Math.min(0.16, dx / 700)) : 0;
    const rotation = (reducedMotion ? 0 : elapsed * 0.035) + tilt;

    context.save();
    context.translate(centerX, centerY);
    context.rotate(rotation);
    context.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2 - Math.PI / 2;
      const radius = i % 2 === 0 ? 20 : 5.5;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fillStyle = `rgba(161, 151, 255, ${0.12 + near * 0.13})`;
    context.strokeStyle = `rgba(181, 174, 255, ${0.28 + near * 0.58})`;
    context.lineWidth = 1;
    context.shadowColor = 'rgba(145, 119, 255, 0.85)';
    context.shadowBlur = mobileMode ? 0 : 8 + near * 20;
    context.fill();
    context.stroke();
    context.restore();
  }

  function getOrbitScreenPosition(planet) {
    const points = rings[planet.ring].renderedPoints;
    if (!points.length) return { x: 0, y: 0 };
    const position = (planet.angle / (Math.PI * 2) * pointCount + pointCount) % pointCount;
    const index = Math.floor(position);
    const next = (index + 1) % pointCount;
    const fraction = position - index;
    const localX = points[index].x + (points[next].x - points[index].x) * fraction;
    const localY = points[index].y + (points[next].y - points[index].y) * fraction;
    if (mobileMode) return { x: localX, y: localY };
    const bounds = canvas.getBoundingClientRect();
    return {
      x: bounds.left + window.scrollX + localX * (bounds.width / width),
      y: bounds.top + window.scrollY + localY * (bounds.height / height),
    };
  }

  function knockPlanet(planet, position, now) {
    planet.mode = 'flying';
    planet.x = position.x;
    planet.y = position.y;
    planet.trail = [];
    planet.sparks = [];
    planet.embers = [];
    planet.flightStart = now;
    planet.lifeDuration = 2150;
    planet.life = 1;
    planet.hitCooldown = 0.35;

    const dx = position.x - pointerPageX;
    const dy = position.y - pointerPageY;
    const length = Math.hypot(dx, dy) || 1;
    const cursorSpeed = Math.hypot(pointer.vx, pointer.vy);
    const impulse = Math.min(cursorSpeed * 0.55, 720);
    const fallback = cursorSpeed < 70 ? 250 : 0;
    planet.vx = pointer.vx * 0.55 + (dx / length) * fallback;
    planet.vy = pointer.vy * 0.55 + (dy / length) * fallback;
    if (impulse > 0 && cursorSpeed > 0) {
      planet.vx += (pointer.vx / cursorSpeed) * impulse;
      planet.vy += (pointer.vy / cursorSpeed) * impulse;
    }
  }

  function drawPlanet(context2d, planet, x, y, alpha = 1, scale = 1) {
    const [red, green, blue] = planet.color;
    const radius = planet.radius * scale;
    context2d.save();
    context2d.globalAlpha = alpha;
    context2d.shadowColor = `rgba(${red}, ${green}, ${blue}, 0.95)`;
    context2d.shadowBlur = mobileMode ? 0 : 15;
    context2d.fillStyle = `rgb(${red}, ${green}, ${blue})`;
    context2d.beginPath();
    context2d.arc(x, y, radius, 0, Math.PI * 2);
    context2d.fill();
    context2d.shadowBlur = mobileMode ? 0 : 4;
    context2d.fillStyle = 'rgba(255,255,255,.9)';
    context2d.beginPath();
    context2d.arc(x - radius * 0.25, y - radius * 0.25, Math.max(0.7, radius * 0.35), 0, Math.PI * 2);
    context2d.fill();
    context2d.restore();
  }

  function drawFormation(context2d, planet, position, progress) {
    const [red, green, blue] = planet.color;
    const eased = 1 - (1 - progress) ** 3;
    const scale = progress < 0.68
      ? 1.3 * (1 - (1 - progress / 0.68) ** 3)
      : 1.3 - 0.3 * (1 - (1 - (progress - 0.68) / 0.32) ** 3);
    const flash = Math.max(0, 1 - progress / 0.35);

    context2d.save();
    context2d.globalCompositeOperation = 'lighter';
    context2d.shadowColor = `rgba(${red}, ${green}, ${blue}, .9)`;
    context2d.shadowBlur = 12 + flash * 20;
    context2d.fillStyle = `rgba(${red}, ${green}, ${blue}, ${0.45 + Math.sin(progress * 30) * 0.2})`;
    context2d.beginPath();
    context2d.arc(position.x, position.y, 1.2 + Math.sin(progress * 30) * 0.6, 0, Math.PI * 2);
    context2d.fill();

    for (let i = 0; i < 5; i += 1) {
      const angle = (Math.PI * 2 * i) / 5 + progress * 1.8;
      const startRadius = 23 + (i % 2) * 8;
      const radius = startRadius * (1 - eased);
      const particleX = position.x + Math.cos(angle) * radius;
      const particleY = position.y + Math.sin(angle) * radius;
      context2d.globalAlpha = Math.max(0, 1 - progress * 0.92);
      context2d.shadowBlur = 8;
      context2d.beginPath();
      context2d.arc(particleX, particleY, 1.1, 0, Math.PI * 2);
      context2d.fill();
    }

    if (flash > 0) {
      context2d.globalAlpha = flash * 0.7;
      context2d.strokeStyle = `rgba(${red}, ${green}, ${blue}, .85)`;
      context2d.lineWidth = 1;
      context2d.beginPath();
      context2d.arc(position.x, position.y, planet.radius + (1 - flash) * 15, 0, Math.PI * 2);
      context2d.stroke();
    }
    context2d.restore();
    drawPlanet(context2d, planet, position.x, position.y, Math.min(1, progress * 3), scale);
  }

  function addSpark(list, x, y, vx, vy, life, size, color) {
    list.push({ x, y, vx, vy, life, maxLife: life, size, color });
  }

  function drawSparks(context2d, particles, dt, fade = 1) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.97;
      particle.vy *= 0.97;
      const alpha = Math.min(1, particle.life / particle.maxLife) * fade;
      context2d.save();
      context2d.globalAlpha = alpha;
      context2d.shadowColor = particle.color;
      context2d.shadowBlur = particle.size * 4;
      context2d.fillStyle = particle.color;
      context2d.beginPath();
      context2d.arc(particle.x, particle.y, particle.size * Math.max(0.25, alpha), 0, Math.PI * 2);
      context2d.fill();
      context2d.restore();
    }
  }

  function drawMeteorPlanet(context2d, planet, now, dt, edgeFade) {
    const elapsed = (now - planet.flightStart) / 1000;
    const life = Math.max(0, 1 - (now - planet.flightStart) / planet.lifeDuration);
    planet.life = life;
    const heat = Math.max(0, Math.min(1, (elapsed - 1.1) / (planet.lifeDuration / 1000 - 1.1)));
    const easedHeat = heat * heat * (3 - 2 * heat);
    const base = planet.color;
    const color = [
      Math.round(base[0] + (255 - base[0]) * easedHeat),
      Math.round(base[1] + (157 - base[1]) * easedHeat),
      Math.round(base[2] + (48 - base[2]) * easedHeat),
    ];
    const burnScale = life > 0.5 ? 1 : Math.max(0, (life / 0.5) ** 1.4);
    const radius = planet.radius * burnScale;

    if (heat > 0.02) {
      const count = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i += 1) {
        const angle = Math.atan2(planet.vy, planet.vx) + Math.PI + (Math.random() - 0.5) * 1.2;
        const speed = 35 + Math.random() * 125;
        const colors = ['#ffb347', '#ff7b35', '#ff4b2b', '#ffe7a0'];
        addSpark(planet.sparks, planet.x, planet.y,
          Math.cos(angle) * speed + (Math.random() - 0.5) * 35,
          Math.sin(angle) * speed + (Math.random() - 0.5) * 35,
          0.22 + Math.random() * 0.38, 0.6 + Math.random() * 1.2,
          colors[Math.floor(Math.random() * colors.length)]);
      }
    }

    drawSparks(context2d, planet.sparks, dt, edgeFade);
    if (radius <= 0.05) return;
    context2d.save();
    context2d.globalAlpha = edgeFade;
    context2d.globalCompositeOperation = 'lighter';
    context2d.shadowColor = `rgb(${color.join(',')})`;
    context2d.shadowBlur = 13 + heat * 12;
    context2d.fillStyle = `rgb(${color.join(',')})`;
    context2d.beginPath();
    context2d.arc(planet.x, planet.y, radius, 0, Math.PI * 2);
    context2d.fill();
    context2d.shadowBlur = 5;
    context2d.fillStyle = '#fff8df';
    context2d.beginPath();
    context2d.arc(planet.x - radius * 0.25, planet.y - radius * 0.25, Math.max(0.35, radius * 0.35), 0, Math.PI * 2);
    context2d.fill();
    context2d.restore();
  }

  function drawDetachedPlanet(context2d, planet, dt, now) {
    planet.hitCooldown = Math.max(0, planet.hitCooldown - dt);
    planet.vx *= 0.998;
    planet.vy *= 0.998;
    planet.x += planet.vx * dt;
    planet.y += planet.vy * dt;

    const outside = Math.max(0, -planet.x, planet.x - pageWidth, -planet.y, planet.y - pageHeight);
    const edgeFade = Math.max(0, 1 - outside / 70);
    const elapsed = (now - planet.flightStart) / 1000;

    if (planet.life > 0) {
      planet.trail.unshift({ x: planet.x, y: planet.y, life: 1 });
      planet.trail.length = Math.min(planet.trail.length, 12);
      planet.trail.forEach((point, index) => {
        point.life *= 0.88;
        const alpha = point.life * (1 - index / planet.trail.length) * edgeFade;
        drawPlanet(context2d, planet, point.x, point.y, alpha * 0.55, 0.72 - index * 0.035);
      });

      drawMeteorPlanet(context2d, planet, now, dt, edgeFade);
      if (planet.life > 0) return;
    }

    context2d.save();
    context2d.globalCompositeOperation = 'lighter';
    context2d.globalAlpha = 0.8;
    context2d.strokeStyle = '#fff0b0';
    context2d.shadowColor = '#ff9a43';
    context2d.shadowBlur = 18;
    context2d.lineWidth = 2;
    context2d.beginPath();
    context2d.arc(planet.x, planet.y, planet.radius * 2.5, 0, Math.PI * 2);
    context2d.stroke();
    context2d.restore();

    for (let i = 0; i < 6; i += 1) {
      const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
      const speed = 35 + Math.random() * 90;
      addSpark(planet.embers, planet.x, planet.y,
        planet.vx * 0.08 + Math.cos(angle) * speed,
        planet.vy * 0.08 + Math.sin(angle) * speed,
        0.55 + Math.random() * 0.25, 0.8 + Math.random() * 1.1,
        ['#ffbd62', '#ff7138', '#ff492d'][i % 3]);
    }
    planet.mode = 'waiting';
    planet.respawnAt = now + 10000;
    planet.trail = [];
    drawSparks(context2d, planet.embers, dt, edgeFade);
  }

  function render(time) {
    const elapsed = time / 1000;
    const dt = Math.min((time - (lastFrameTime || time)) / 1000, 0.04);
    lastFrameTime = time;
    context.clearRect(0, 0, width, height);
    overlayContext?.clearRect(0, 0, pageWidth, pageHeight);

    const centerX = width * 0.48;
    const centerY = height * 0.47;
    rings.forEach((ring) => drawRing(ring, centerX, centerY, elapsed));
    drawStar(centerX, centerY, elapsed);

    if (pointer.active) {
      pointer.vx *= 0.86;
      pointer.vy *= 0.86;
    }

    planets.forEach((planet) => {
      if (planet.mode === 'orbit') {
        if (!reducedMotion) planet.angle = (planet.angle + planet.speed * dt + Math.PI * 2) % (Math.PI * 2);
        const position = getOrbitScreenPosition(planet);
        if (mobileMode) {
          drawPlanet(context, planet, position.x, position.y);
          return;
        }
        if (pointer.active) {
          const distance = Math.hypot(position.x - pointerPageX, position.y - pointerPageY);
          const captureRadius = pointer.isTouch ? 72 : 56;
          if (distance < captureRadius && planet.hitCooldown <= 0) {
            knockPlanet(planet, position, time);
            return;
          }
        }
        drawPlanet(overlayContext, planet, position.x, position.y);
      } else if (['flying', 'burning', 'embers'].includes(planet.mode)) {
        drawDetachedPlanet(overlayContext, planet, dt, time);
      } else if (planet.mode === 'waiting') {
        const outside = Math.max(0, -planet.x, planet.x - pageWidth, -planet.y, planet.y - pageHeight);
        drawSparks(overlayContext, planet.embers, dt, Math.max(0, 1 - outside / 70));
        if (time >= planet.respawnAt) {
          planet.mode = 'forming';
          planet.angle = (planet.angle + planet.speed * 10 + Math.PI * 2) % (Math.PI * 2);
          planet.formStart = time;
          planet.trail = [];
        }
      } else if (planet.mode === 'forming') {
        const position = getOrbitScreenPosition(planet);
        const progress = Math.min((time - planet.formStart) / 850, 1);
        drawFormation(overlayContext, planet, position, progress);
        if (progress >= 1) {
          planet.mode = 'orbit';
          planet.trail = [];
        }
      }
    });

    window.requestAnimationFrame(render);
  }

  function updatePointer(screenX, screenY, isTouch = false) {
    const bounds = canvas.getBoundingClientRect();
    const now = performance.now();
    const delta = Math.max(1, now - (lastPointerTime || now)) / 1000;
    pointer.x = screenX - bounds.left;
    pointer.y = screenY - bounds.top;
    pointer.vx = Math.max(-1800, Math.min(1800, (screenX - pointerClientX) / delta));
    pointer.vy = Math.max(-1800, Math.min(1800, (screenY - pointerClientY) / delta));
    pointerClientX = screenX;
    pointerClientY = screenY;
    pointerPageX = screenX + window.scrollX;
    pointerPageY = screenY + window.scrollY;
    lastPointerTime = now;
    pointer.screenX = screenX;
    pointer.screenY = screenY;
    pointer.active = true;
    pointer.isTouch = isTouch;
  }

  function resetPointer() {
    pointer.active = false;
    pointer.isTouch = false;
    pointer.x = -1000;
    pointer.y = -1000;
    pointer.vx = 0;
    pointer.vy = 0;
    pointerClientX = -1000;
    pointerClientY = -1000;
    lastPointerTime = 0;
  }

  canvas.addEventListener('pointermove', (event) => {
    if (mobileMode || event.pointerType === 'touch') return;
    updatePointer(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerleave', () => {
    if (!mobileMode) resetPointer();
  });

  if (!mobileMode) {
    canvas.addEventListener('touchstart', (event) => {
      const touch = event.touches[0];
      if (touch) updatePointer(touch.clientX, touch.clientY, true);
    }, { passive: true });
    canvas.addEventListener('touchmove', (event) => {
      const touch = event.touches[0];
      if (touch) updatePointer(touch.clientX, touch.clientY, true);
    }, { passive: true });
    canvas.addEventListener('touchend', resetPointer, { passive: true });
    canvas.addEventListener('touchcancel', resetPointer, { passive: true });
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  window.requestAnimationFrame(render);
})();
