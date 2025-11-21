(() => {
  const NUM_CATS = 15; // changeable
  const stage = document.getElementById('stage');
  const counter = document.getElementById('counter');
  const summary = document.getElementById('summary');
  const likedList = document.getElementById('likedList');
  const summaryTitle = document.getElementById('summaryTitle');
  const restartBtn = document.getElementById('restartBtn');
  const downloadBtn = document.getElementById('downloadBtn');

  const likeBtn = document.getElementById('likeBtn');
  const dislikeBtn = document.getElementById('dislikeBtn');
  const rewindBtn = document.getElementById('rewindBtn');

  let cards = []; // DOM nodes
  let liked = []; // objects {src}
  let history = []; // for rewind: {src, result}
  let currentIndex = 0; // how many processed

  function updateCounter() {
    counter.textContent = `${currentIndex} / ${NUM_CATS}`;
  }

  // create card element for a cat image
  function makeCard(src, idx) {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.zIndex = (NUM_CATS - idx);

    // label badges
    const likeBadge = document.createElement('div');
    likeBadge.className = 'like-badge';
    likeBadge.textContent = 'LIKE';
    const nopeBadge = document.createElement('div');
    nopeBadge.className = 'nope-badge';
    nopeBadge.textContent = 'NOPE';
    card.appendChild(likeBadge);
    card.appendChild(nopeBadge);

    const img = document.createElement('img');
    img.src = src;
    img.alt = 'cute cat';
    card.appendChild(img);

    // small shift for stacked look
    const offset = Math.min(12, idx * 4);
    card.style.transform = `translateY(${offset}px) scale(${1 - idx * 0.01})`;

    // pointer event handling for swipe
    addPointerHandlers(card, likeBadge, nopeBadge, src);

    return card;
  }

  function fetchCatUrls(n) {
    // Cataas provides an image at /cat. We create unique URLs to avoid caching.
    const urls = [];
    for (let i = 0; i < n; i++) {
      const stamp = Date.now() + '-' + i + '-' + Math.random().toString(36).slice(2, 7);
      urls.push(`https://cataas.com/cat?${stamp}`);
    }
    return Promise.resolve(urls);
  }

  function renderStack(urls) {
    stage.innerHTML = '';
    cards = [];
    urls.forEach((u, i) => {
      const c = makeCard(u, i);
      // place earlier items below later ones
      stage.appendChild(c);
      cards.push(c);
    });
    currentIndex = 0;
    liked = [];
    history = [];
    updateCounter();
  }

  // Swiping logic using pointer events (works for mouse & touch)
  function addPointerHandlers(card, likeBadge, nopeBadge, src) {
    let startX = 0,
      startY = 0;
    let currentX = 0,
      currentY = 0;
    let dragging = false;

    const threshold = 100; // px to count as swipe

    function onPointerDown(e) {
      e.preventDefault();
      dragging = true;
      card.style.transition = 'none';
      startX = (e.clientX ?? (e.touches && e.touches[0].clientX)) || 0;
      startY = (e.clientY ?? (e.touches && e.touches[0].clientY)) || 0;
      card.setPointerCapture && card.setPointerCapture(e.pointerId);
    }

    function onPointerMove(e) {
      if (!dragging) return;
      currentX = (e.clientX ?? (e.touches && e.touches[0].clientX)) || currentX;
      currentY = (e.clientY ?? (e.touches && e.touches[0].clientY)) || currentY;
      const dx = currentX - startX;
      const dy = currentY - startY;
      const rot = dx / 12; // gentle rotation
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
      const opacity = Math.min(1, Math.abs(dx) / 150);
      if (dx > 0) {
        likeBadge.style.opacity = opacity;
        likeBadge.style.transform = `scale(${0.95 + opacity * 0.1})`;
        nopeBadge.style.opacity = 0;
      } else {
        nopeBadge.style.opacity = opacity;
        nopeBadge.style.transform = `scale(${0.95 + opacity * 0.1})`;
        likeBadge.style.opacity = 0;
      }
    }

    function onPointerUp(e) {
      if (!dragging) return;
      dragging = false;
      const dx = currentX - startX;
      const dy = currentY - startY;
      card.style.transition = 'transform 300ms cubic-bezier(.2,.9,.3,1), opacity 300ms';
      likeBadge.style.opacity = 0;
      nopeBadge.style.opacity = 0;

      if (dx > threshold) {
        flyOut(card, 'right', () => handleChoice(src, 'like', card));
      } else if (dx < -threshold) {
        flyOut(card, 'left', () => handleChoice(src, 'dislike', card));
      } else {
        // snap back
        card.style.transform = '';
      }
    }

    // pointer event listeners (pointer events are broadly supported)
    card.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // also support touchstart/move/end for older browsers (safe fallback)
    card.addEventListener('touchstart', (ev) => onPointerDown(ev.touches ? ev.touches[0] : ev));
    window.addEventListener('touchmove', (ev) => onPointerMove(ev.touches ? ev.touches[0] : ev));
    window.addEventListener('touchend', onPointerUp);
  }

  function flyOut(card, dir, cb) {
    // animate card off screen and then remove it
    const x = (dir === 'right') ? window.innerWidth * 1.2 : -window.innerWidth * 1.2;
    const rotate = (dir === 'right') ? 40 : -40;
    card.style.transform = `translate(${x}px, -80px) rotate(${rotate}deg)`;
    card.style.opacity = 0;
    setTimeout(() => {
      try {
        card.remove();
      } catch (e) {}
      cb && cb();
    }, 350);
  }

  function handleChoice(src, result, card) {
    currentIndex += 1;
    updateCounter();
    history.push({
      src,
      result
    });
    if (result === 'like') liked.push({
      src
    });
    // if no more cards -> show summary
    if (currentIndex >= NUM_CATS) {
      setTimeout(showSummary, 350);
    }
  }

  function showSummary() {
    summary.style.display = 'flex';
    summaryTitle.textContent = `You liked ${liked.length} cat${liked.length === 1 ? '' : 's'}`;
    likedList.innerHTML = '';
    liked.forEach(item => {
      const im = document.createElement('img');
      im.src = item.src;
      likedList.appendChild(im);
    });

    // prepare download link
    const content = liked.map(l => l.src).join('\n');
    const blob = new Blob([content], {
      type: 'text/plain'
    });
    const url = URL.createObjectURL(blob);
    downloadBtn.href = url;
    downloadBtn.setAttribute('download', 'liked-cats.txt');
  }

  // Buttons: like and dislike simulate swipes on the top-most card
  function getTopCard() {
    // last child in stage is topmost because we appended in order
    const children = Array.from(stage.querySelectorAll('.card'));
    return children[children.length - 1] || null;
  }

  likeBtn.addEventListener('click', () => {
    const top = getTopCard();
    if (!top) return;
    // animate quickly and handle
    flyOut(top, 'right', () => {
      handleChoice(top.querySelector('img').src, 'like', top);
    });
  });
  dislikeBtn.addEventListener('click', () => {
    const top = getTopCard();
    if (!top) return;
    flyOut(top, 'left', () => {
      handleChoice(top.querySelector('img').src, 'dislike', top);
    });
  });

  // Rewind: bring back last card if any (simple approach)
  rewindBtn.addEventListener('click', () => {
    if (!history.length) return;
    const last = history.pop();
    // remove last from liked if it was liked
    if (last.result === 'like') {
      const idx = liked.findIndex(x => x.src === last.src);
      if (idx >= 0) liked.splice(idx, 1);
    }
    // create a card element and append back
    const idx = Math.max(0, NUM_CATS - (history.length + 1));
    const card = makeCard(last.src, idx);
    stage.appendChild(card);
    currentIndex = Math.max(0, currentIndex - 1);
    updateCounter();
    summary.style.display = 'none';
  });

  restartBtn.addEventListener('click', init);
  // downloadBtn is setup at summary

  // Initialize app
  function init() {
    summary.style.display = 'none';
    likedList.innerHTML = '';
    fetchCatUrls(NUM_CATS).then(renderStack);
  }

  // start
  init();

})();