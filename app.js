/* =========================================================
   ОБЩИЙ API-КЛИЕНТ (axios)
   ========================================================= */
const api = axios.create({
  baseURL: 'https://jsonplaceholder.typicode.com',
  timeout: 8000,
});

/* Запасные локальные картинки (SVG), если внешние не загрузятся */
function makeFallbackPhotos(limit = 10) {
  const colors = ['#1f5eff', '#e53935', '#2e7d32', '#fb8c00', '#6a1b9a'];
  return Array.from({ length: limit }, (_, i) => {
    const color = colors[i % colors.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="300">
      <rect width="100%" height="100%" fill="${color}"/>
      <text x="50%" y="50%" fill="#fff" font-size="36" text-anchor="middle" dominant-baseline="middle">Image ${i + 1}</text>
    </svg>`;
    return {
      id: i + 1,
      title: `Slide ${i + 1}`,
      url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
    };
  });
}

/* Получение фото: сначала JSONPlaceholder, при ошибке — локальные заглушки */
async function fetchPhotos(limit = 10) {
  try {
    const { data } = await api.get('/photos', { params: { _limit: limit } });
    if (Array.isArray(data) && data.length > 0) {
      return data.map((p) => ({
        id: p.id,
        title: p.title,
        url: `https://picsum.photos/500/300?random=${p.id}`,
      }));
    }
    throw new Error('empty data');
  } catch (err) {
    console.warn('JSONPlaceholder недоступен, используем локальные заглушки', err);
    return makeFallbackPhotos(limit);
  }
}

/* =========================================================
   1. SLIDER
   ========================================================= */
(function initSlider() {
  const track = document.getElementById('sliderTrack');
  const prevBtn = document.getElementById('sliderPrev');
  const nextBtn = document.getElementById('sliderNext');
  const viewport = document.getElementById('sliderViewport');
  const loading = document.getElementById('sliderLoading');

  let slides = [];
  let current = 0;
  let startX = 0;
  let deltaX = 0;

  fetchPhotos(10)
    .then((photos) => {
      slides = photos;
      loading.hidden = true;
      render();
      update();
    })
    .catch(() => {
      loading.textContent = 'Не удалось загрузить фото';
    });

  function render() {
    track.innerHTML = '';
    slides.forEach((photo) => {
      const slide = document.createElement('article');
      slide.className = 'slider__slide';

      const img = document.createElement('img');
      img.src = photo.url;
      img.alt = photo.title;
      img.loading = 'lazy';
      img.onerror = () => {
        img.onerror = null;
        img.src = makeFallbackPhotos(1)[0].url;
      };

      const h3 = document.createElement('h3');
      h3.textContent = photo.title;

      const p = document.createElement('p');
      p.textContent = photo.title;

      slide.append(img, h3, p);
      track.appendChild(slide);
    });
  }

  /* шаг = ширина одной карточки + gap */
  function getStep() {
    const first = track.querySelector('.slider__slide');
    if (!first) return 0;
    const style = getComputedStyle(track);
    const gap = parseFloat(style.columnGap || style.gap) || 0;
    return first.getBoundingClientRect().width + gap;
  }

  /* максимальный сдвиг: правый край последней карточки у правого края окна */
  function getMaxOffset() {
    const step = getStep();
    if (!step || slides.length === 0) return 0;
    const total = slides.length * step - (parseFloat(getComputedStyle(track).gap) || 0);
    const viewportWidth = viewport.getBoundingClientRect().width;
    return Math.max(0, total - viewportWidth);
  }

  function update() {
    const step = getStep();
    const maxOff = getMaxOffset();
    let offset = current * step;
    if (offset > maxOff) {
      offset = maxOff;
      current = step ? Math.round(maxOff / step) : 0;
    }
    track.style.transform = `translateX(-${offset}px)`;
    prevBtn.disabled = offset <= 0;
    nextBtn.disabled = offset >= maxOff - 1;
  }

  function go(delta) {
    const step = getStep();
    const maxOff = getMaxOffset();
    let offset = current * step + delta * step;
    if (offset < 0) offset = 0;
    if (offset > maxOff) offset = maxOff;
    current = step ? Math.round(offset / step) : 0;
    update();
  }

  prevBtn.addEventListener('click', () => go(-1));
  nextBtn.addEventListener('click', () => go(1));

  viewport.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    deltaX = 0;
  }, { passive: true });

  viewport.addEventListener('touchmove', (e) => {
    deltaX = e.touches[0].clientX - startX;
  }, { passive: true });

  viewport.addEventListener('touchend', () => {
    const threshold = 50;
    if (deltaX > threshold) go(-1);
    else if (deltaX < -threshold) go(1);
    deltaX = 0;
  });

  window.addEventListener('resize', () => {
    current = 0;
    update();
  });
})();

/* =========================================================
   2. FORM (валидация FIO + сложность пароля)
   ========================================================= */
(function initForm() {
  const form = document.getElementById('contactForm');
  const fio = document.getElementById('fio');
  const password = document.getElementById('password');
  const fioError = document.getElementById('fioError');
  const passwordError = document.getElementById('passwordError');
  const strengthBar = document.getElementById('strengthBar');

  const lettersOnly = /^[A-Za-zА-Яа-яЁё\s]+$/;

  /* FIO: только буквы */
  function validateFio() {
    const value = fio.value.trim();
    const field = fio.closest('.form__field');
    field.classList.remove('form__field--valid', 'form__field--invalid');

    if (!value) {
      fioError.textContent = 'Поле обязательно';
      field.classList.add('form__field--invalid');
      return false;
    }
    if (!lettersOnly.test(value)) {
      fioError.textContent = 'Use only letters';
      field.classList.add('form__field--invalid');
      return false;
    }
    fioError.textContent = '';
    field.classList.add('form__field--valid');
    return true;
  }

  /* Оценка сложности пароля: длина, цифры, регистр, спецсимволы */
  function passwordScore(value) {
    let score = 0;
    if (value.length >= 8) score++;
    if (/\d/.test(value)) score++;
    if (/[a-zа-яё]/.test(value) && /[A-ZА-ЯЁ]/.test(value)) score++;
    if (/[^A-Za-zА-Яа-яЁё0-9]/.test(value)) score++;
    return score;
  }

  function validatePassword() {
    const value = password.value;
    const field = password.closest('.form__field');
    field.classList.remove('form__field--valid', 'form__field--invalid');

    const score = passwordScore(value);
    strengthBar.style.width = Math.min(score, 4) * 25 + '%';
    strengthBar.style.background =
      score <= 1 ? '#e53935' :
      score === 2 ? '#fb8c00' :
      score === 3 ? '#fdd835' : '#2e7d32';

    if (!value) {
      passwordError.textContent = 'Поле обязательно';
      field.classList.add('form__field--invalid');
      return false;
    }
    if (score < 2) {
      passwordError.textContent = 'Слишком простой пароль';
      field.classList.add('form__field--invalid');
      return false;
    }
    if (/[-*^]/.test(value)) {
      passwordError.textContent = 'Not Use -*^';
      field.classList.add('form__field--invalid');
      return false;
    }
    passwordError.textContent = '';
    field.classList.add('form__field--valid');
    return true;
  }

  fio.addEventListener('input', validateFio);
  password.addEventListener('input', validatePassword);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (validateFio() && validatePassword()) {
      alert('Форма успешно отправлена');
      form.reset();
      strengthBar.style.width = '0';
      document.querySelectorAll('.form__field').forEach((f) =>
        f.classList.remove('form__field--valid', 'form__field--invalid')
      );
      fioError.textContent = '';
      passwordError.textContent = '';
    }
  });
})();

/* =========================================================
   3. SEARCH AND FILTER
   ========================================================= */
(function initFilter() {
  const input = document.getElementById('searchInput');
  const list = document.getElementById('filterList');
  const empty = document.getElementById('filterEmpty');
  const items = Array.from(list.children);

  input.addEventListener('input', () => {
    const query = input.value.trim().toLowerCase();
    let visible = 0;

    items.forEach((li) => {
      const match = li.textContent.toLowerCase().includes(query);
      li.hidden = !match;
      if (match) visible++;
    });

    empty.hidden = visible > 0;
  });
})();

/* =========================================================
   4. CONVERTER CURRENCY (моковые данные)
   ========================================================= */
(function initCurrency() {
  const list = document.getElementById('currencyList');
  const updated = document.getElementById('currencyUpdated');
  const allBtn = document.getElementById('allCoursesBtn');

  // сайт currency-exchange.p.rapidapi.com не отвечал, поэтому харткод значений
  // должно было быть так
  // const RAPIDAPI_KEY = '...';
  // axios.get('https://currency-exchange.p.rapidapi.com/exchange',
  //   { params: { from: cur, to: 'RUB' },
  //     headers: { 'X-RapidAPI-Key': RAPIDAPI_KEY, 'X-RapidAPI-Host': 'currency-exchange.p.rapidapi.com' } });
  const mockRates = [
    { currency: 'USD', value: 91.64 },
    { currency: 'EUR', value: 99.02 },
    { currency: 'CAD', value: 67.20 },
    { currency: 'CNY', value: 12.78 },
    { currency: 'CHF', value: 102.96 },
    { currency: 'SGD', value: 67.85 },
  ];

  function render(rates) {
    list.innerHTML = rates.map(({ currency, value }) =>
      `<li><strong>${currency}</strong>: ${value.toFixed(2)}</li>`).join('');
    updated.textContent = 'Обновлено: ' + new Date().toLocaleTimeString();
  }

  function load() {
    render(mockRates);
  }

  allBtn.addEventListener('click', load);
  load();
  setInterval(load, 15 * 60 * 1000);
})();

/* =========================================================
   5. BUTTON UP
   ========================================================= */
(function initBtnUp() {
  const btn = document.getElementById('btnUp');

  function toggle() {
    btn.hidden = window.scrollY < 300;
  }

  window.addEventListener('scroll', toggle, { passive: true });
  toggle();

  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
})();