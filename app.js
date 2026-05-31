// ==========================================
// Global Sync - Core Application Logic
// ==========================================

const { DateTime } = luxon;

// 1. Global City Database (IANA Time Zones)
const CITIES_DB = [
  { name: "서울", englishName: "Seoul", country: "대한민국", zone: "Asia/Seoul" },
  { name: "도쿄", englishName: "Tokyo", country: "일본", zone: "Asia/Tokyo" },
  { name: "베이징", englishName: "Beijing", country: "중국", zone: "Asia/Shanghai" },
  { name: "싱가포르", englishName: "Singapore", country: "싱가포르", zone: "Asia/Singapore" },
  { name: "시드니", englishName: "Sydney", country: "호주", zone: "Australia/Sydney" },
  { name: "멜버른", englishName: "Melbourne", country: "호주", zone: "Australia/Melbourne" },
  { name: "오클랜드", englishName: "Auckland", country: "뉴질랜드", zone: "Pacific/Auckland" },
  { name: "방콕", englishName: "Bangkok", country: "태국", zone: "Asia/Bangkok" },
  { name: "자카르타", englishName: "Jakarta", country: "인도네시아", zone: "Asia/Jakarta" },
  { name: "마닐라", englishName: "Manila", country: "필리핀", zone: "Asia/Manila" },
  { name: "델리", englishName: "Delhi", country: "인도", zone: "Asia/Kolkata" },
  { name: "두바이", englishName: "Dubai", country: "아랍에미리트", zone: "Asia/Dubai" },
  { name: "리야드", englishName: "Riyadh", country: "사우디아라비아", zone: "Asia/Riyadh" },
  { name: "카이로", englishName: "Cairo", country: "이집트", zone: "Africa/Cairo" },
  { name: "요하네스버그", englishName: "Johannesburg", country: "남아프리카공화국", zone: "Africa/Johannesburg" },
  { name: "런던", englishName: "London", country: "영국", zone: "Europe/London" },
  { name: "파리", englishName: "Paris", country: "프랑스", zone: "Europe/Paris" },
  { name: "베를린", englishName: "Berlin", country: "독일", zone: "Europe/Berlin" },
  { name: "로마", englishName: "Rome", country: "이탈리아", zone: "Europe/Rome" },
  { name: "이스탄불", englishName: "Istanbul", country: "터키", zone: "Europe/Istanbul" },
  { name: "뉴욕", englishName: "New York", country: "미국", zone: "America/New_York" },
  { name: "로스앤젤레스", englishName: "Los Angeles", country: "미국", zone: "America/Los_Angeles" },
  { name: "시카고", englishName: "Chicago", country: "미국", zone: "America/Chicago" },
  { name: "샌프란시스코", englishName: "San Francisco", country: "미국", zone: "America/Los_Angeles" },
  { name: "토론토", englishName: "Toronto", country: "캐나다", zone: "America/Toronto" },
  { name: "밴쿠버", englishName: "Vancouver", country: "캐나다", zone: "America/Vancouver" },
  { name: "멕시코시티", englishName: "Mexico City", country: "멕시코", zone: "America/Mexico_City" },
  { name: "상파울루", englishName: "Sao Paulo", country: "브라질", zone: "America/Sao_Paulo" },
  { name: "부에노스아이레스", englishName: "Buenos Aires", country: "아르헨티나", zone: "America/Argentina/Buenos_Aires" },
  { name: "호놀룰루", englishName: "Honolulu", country: "미국 (하와이)", zone: "Pacific/Honolulu" }
];

// 2. Application State
let state = {
  baseCity: CITIES_DB[0], // Default: Seoul
  targetCities: [],      // Added cities
  date: DateTime.now().toISODate(), // Default: Today
  startTime: 14,         // 14:00 (24h format, floating point for half hours)
  endTime: 16            // 16:00
};

// 3. Load State from LocalStorage
function loadState() {
  const savedTargets = localStorage.getItem('gs-target-zones');
  const savedBaseZone = localStorage.getItem('gs-base-zone');
  const savedTheme = localStorage.getItem('gs-theme');

  if (savedTargets) {
    const zones = JSON.parse(savedTargets);
    state.targetCities = CITIES_DB.filter(c => zones.includes(c.zone));
  } else {
    // Default targets: New York, London, Tokyo
    state.targetCities = CITIES_DB.filter(c => ["America/New_York", "Europe/London", "Asia/Tokyo"].includes(c.zone));
  }

  if (savedBaseZone) {
    const found = CITIES_DB.find(c => c.zone === savedBaseZone);
    if (found) state.baseCity = found;
  } else {
    // Autodetect base zone if possible
    const localZone = DateTime.local().zoneName;
    const matched = CITIES_DB.find(c => c.zone === localZone);
    if (matched) state.baseCity = matched;
  }

  // Theme setup
  if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.body.classList.remove('light-mode');
    document.body.classList.add('dark-mode');
  } else {
    document.body.classList.add('light-mode');
    document.body.classList.remove('dark-mode');
  }
}

// Save Target Cities to Storage
function saveTargets() {
  const zones = state.targetCities.map(c => c.zone);
  localStorage.setItem('gs-target-zones', JSON.stringify(zones));
}

// Save Base City to Storage
function saveBaseCity() {
  localStorage.setItem('gs-base-zone', state.baseCity.zone);
}

// 4. Helper formatting functions
function formatHours(val) {
  const hours = Math.floor(val);
  const minutes = (val % 1 === 0.5) ? "30" : "00";
  return `${String(hours).padStart(2, '0')}:${minutes}`;
}

// Calculate meeting suitability based on local hours
// Good: 09:00 - 18:00 (Green)
// Fair: 07:00 - 09:00, 18:00 - 22:00 (Yellow)
// Bad: 22:00 - 07:00 (Red)
function evaluateSuitability(startVal, endVal) {
  const start = startVal;
  const end = endVal;
  
  // If overnight meeting
  if (end < start) {
    return { level: 'bad', text: '새벽/밤샘 미팅' };
  }

  // Work hour overlap checks
  if (start >= 9 && end <= 18) {
    return { level: 'good', text: '업무 시간 중' };
  } else if (start >= 22 || end <= 7 || start < 7 || end > 22) {
    return { level: 'bad', text: '늦은 밤 / 새벽' };
  } else {
    return { level: 'fair', text: '일과 외 (조기/야간)' };
  }
}

// 5. UI Elements
const baseSearchInput = document.getElementById('base-city-search');
const baseDropdown = document.getElementById('base-city-dropdown');
const baseCityInfo = document.getElementById('base-city-info');

const targetSearchInput = document.getElementById('target-city-search');
const targetDropdown = document.getElementById('target-city-dropdown');
const targetCardsContainer = document.getElementById('target-cards-container');
const emptyState = document.getElementById('empty-state');

const dateInput = document.getElementById('meeting-date');
const btnToday = document.getElementById('btn-today');

const sliderStart = document.getElementById('time-start');
const sliderEnd = document.getElementById('time-end');
const sliderTrack = document.getElementById('slider-track');
const timeRangeDisplay = document.getElementById('time-range-display');

const summaryBaseName = document.getElementById('summary-base-name');
const summaryBaseDate = document.getElementById('summary-base-date');
const summaryBaseTime = document.getElementById('summary-base-time');

const themeToggle = document.getElementById('theme-toggle');
const aiRecommendationPanel = document.getElementById('ai-recommendation-panel');

// 6. Init Functions & Event Listeners
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  initUIValues();
  setupEventListeners();
  updateCalculation();
  lucide.createIcons();
});

function initUIValues() {
  // Set Date Input
  dateInput.value = state.date;
  
  // Set Sliders
  sliderStart.value = state.startTime;
  sliderEnd.value = state.endTime;
  updateSliderTrack();

  // Populate Base City Pill
  updateBaseCityPill();
}

function setupEventListeners() {
  // Theme Toggle
  themeToggle.addEventListener('click', () => {
    if (document.body.classList.contains('light-mode')) {
      document.body.classList.replace('light-mode', 'dark-mode');
      localStorage.setItem('gs-theme', 'dark');
    } else {
      document.body.classList.replace('dark-mode', 'light-mode');
      localStorage.setItem('gs-theme', 'light');
    }
  });

  // Date Change
  dateInput.addEventListener('input', (e) => {
    state.date = e.target.value;
    updateCalculation();
  });

  // Today Button
  btnToday.addEventListener('click', () => {
    const today = DateTime.now().toISODate();
    dateInput.value = today;
    state.date = today;
    updateCalculation();
  });

  // Double Slider Controls
  sliderStart.addEventListener('input', (e) => {
    let val = parseFloat(e.target.value);
    if (val >= parseFloat(sliderEnd.value)) {
      val = parseFloat(sliderEnd.value) - 0.5;
      sliderStart.value = val;
    }
    state.startTime = val;
    updateSliderTrack();
    updateCalculation();
  });

  sliderEnd.addEventListener('input', (e) => {
    let val = parseFloat(e.target.value);
    if (val <= parseFloat(sliderStart.value)) {
      val = parseFloat(sliderStart.value) + 0.5;
      sliderEnd.value = val;
    }
    state.endTime = val;
    updateSliderTrack();
    updateCalculation();
  });

  // Base City Dropdown setup
  setupSearchDropdown(baseSearchInput, baseDropdown, (selectedCity) => {
    state.baseCity = selectedCity;
    saveBaseCity();
    updateBaseCityPill();
    updateCalculation();
    baseSearchInput.value = '';
  }, true);

  // Target City Dropdown setup
  setupSearchDropdown(targetSearchInput, targetDropdown, (selectedCity) => {
    // Add to target array if not already present
    if (!state.targetCities.some(c => c.zone === selectedCity.zone)) {
      state.targetCities.push(selectedCity);
      saveTargets();
      updateCalculation();
    }
    targetSearchInput.value = '';
  }, false);

  // Close dropdowns on clicking outside
  document.addEventListener('click', (e) => {
    if (!baseSearchInput.contains(e.target) && !baseDropdown.contains(e.target)) {
      baseDropdown.classList.add('hidden');
    }
    if (!targetSearchInput.contains(e.target) && !targetDropdown.contains(e.target)) {
      targetDropdown.classList.add('hidden');
    }
  });
}

// 7. Search & Dropdown Business Logic
function setupSearchDropdown(inputEl, dropdownEl, onSelectCallback, excludeCurrentlySelectedBase = false) {
  // Show list on focus
  inputEl.addEventListener('focus', () => {
    filterDropdown(inputEl.value);
  });

  // Filter list on keyup
  inputEl.addEventListener('input', (e) => {
    filterDropdown(e.target.value);
  });

  function filterDropdown(query) {
    dropdownEl.innerHTML = '';
    const q = query.toLowerCase().trim();
    
    // Filter conditions
    let filtered = CITIES_DB.filter(c => {
      // Exclude base zone if checking targets, and vice versa
      if (excludeCurrentlySelectedBase && c.zone === state.baseCity.zone) {
        return false;
      }
      return (
        c.name.toLowerCase().includes(q) ||
        c.englishName.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.zone.toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'dropdown-item';
      emptyDiv.style.cursor = 'default';
      emptyDiv.style.color = 'var(--text-muted)';
      emptyDiv.textContent = '검색 결과가 없습니다.';
      dropdownEl.appendChild(emptyDiv);
    } else {
      // Limit results to 8 for cleaner look
      filtered.slice(0, 8).forEach(city => {
        // Calculate current UTC offset string
        const offsetStr = DateTime.now().setZone(city.zone).toFormat('ZZZZ');
        
        const item = document.createElement('div');
        item.className = 'dropdown-item';
        item.innerHTML = `
          <span>${city.name} (${city.englishName}), ${city.country}</span>
          <span class="timezone-offset">${offsetStr}</span>
        `;
        item.addEventListener('click', () => {
          onSelectCallback(city);
          dropdownEl.classList.add('hidden');
        });
        dropdownEl.appendChild(item);
      });
    }

    dropdownEl.classList.remove('hidden');
  }
}

// 8. Visual Updates
function updateSliderTrack() {
  const min = parseFloat(sliderStart.min);
  const max = parseFloat(sliderStart.max);
  const startPercent = ((state.startTime - min) / (max - min)) * 100;
  const endPercent = ((state.endTime - min) / (max - min)) * 100;
  
  // Custom slider track coloring (earth tones)
  sliderTrack.style.left = startPercent + '%';
  sliderTrack.style.width = (endPercent - startPercent) + '%';
  
  timeRangeDisplay.textContent = `${formatHours(state.startTime)} - ${formatHours(state.endTime)}`;
}

function updateBaseCityPill() {
  baseCityInfo.innerHTML = '';
  
  const offset = DateTime.now().setZone(state.baseCity.zone).toFormat('ZZZZ');
  const pill = document.createElement('div');
  pill.className = 'city-pill';
  pill.innerHTML = `
    <i data-lucide="map-pin" style="width: 14px; height: 14px;"></i>
    <span>${state.baseCity.name} (${offset})</span>
  `;
  baseCityInfo.appendChild(pill);
  lucide.createIcons();
}

// 9. CORE LOGIC: Timezone Conversion & Card Population
function updateCalculation() {
  // 1. Build Base DateTime Objects (Start & End)
  const baseYear = parseInt(state.date.split('-')[0]);
  const baseMonth = parseInt(state.date.split('-')[1]);
  const baseDay = parseInt(state.date.split('-')[2]);

  // Convert float times to hours & minutes
  const startH = Math.floor(state.startTime);
  const startM = (state.startTime % 1 === 0.5) ? 30 : 0;
  
  const endH = Math.floor(state.endTime);
  const endM = (state.endTime % 1 === 0.5) ? 30 : 0;

  // Base Start & End times in Base Timezone
  const baseStartDT = DateTime.fromObject({
    year: baseYear, month: baseMonth, day: baseDay,
    hour: startH, minute: startM
  }, { zone: state.baseCity.zone });

  const baseEndDT = DateTime.fromObject({
    year: baseYear, month: baseMonth, day: baseDay,
    hour: endH, minute: endM
  }, { zone: state.baseCity.zone });

  // Update Base Summary Card
  summaryBaseName.textContent = `${state.baseCity.name} (${baseStartDT.toFormat('ZZZZ')})`;
  summaryBaseDate.textContent = baseStartDT.setLocale('ko').toFormat('yyyy년 M월 d일 (ccc)');
  summaryBaseTime.textContent = `${formatHours(state.startTime)} ~ ${formatHours(state.endTime)}`;

  // Clear Cards Container
  targetCardsContainer.innerHTML = '';

  if (state.targetCities.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  } else {
    emptyState.classList.add('hidden');
  }

  // Populate Target Cards
  state.targetCities.forEach(city => {
    // 2. Convert Base Times to Target Zone
    const targetStartDT = baseStartDT.setZone(city.zone);
    const targetEndDT = baseEndDT.setZone(city.zone);

    // Format target times
    const startStr = targetStartDT.toFormat('HH:mm');
    const endStr = targetEndDT.toFormat('HH:mm');
    
    // 3. Day difference calculation
    // Calculate difference in start days (taking timezones into account)
    const baseStartLocalDay = baseStartDT.startOf('day');
    // We compare target date relative to the base date
    // Luxon diff can give days
    const baseDateString = baseStartDT.toFormat('yyyy-MM-dd');
    const targetDateString = targetStartDT.toFormat('yyyy-MM-dd');
    
    let dayDiffTag = '';
    if (targetDateString > baseDateString) {
      dayDiffTag = '<span class="day-diff-badge tomorrow">+1일</span>';
    } else if (targetDateString < baseDateString) {
      dayDiffTag = '<span class="day-diff-badge yesterday">-1일</span>';
    }

    // 4. Suitability Logic
    // Compute start and end hours as decimals for evaluation
    const targetStartVal = targetStartDT.hour + (targetStartDT.minute / 60);
    const targetEndVal = targetEndDT.hour + (targetEndDT.minute / 60);
    const suitability = evaluateSuitability(targetStartVal, targetEndVal);

    // 5. DST flag
    const isDST = targetStartDT.isInDST;
    const dstTag = isDST ? `
      <span class="dst-indicator" title="서머타임(DST) 적용 중">
        <i data-lucide="sun" style="width: 12px; height: 12px;"></i> DST
      </span>` : '';

    // Create Card Element
    const card = document.createElement('div');
    card.className = 'target-card';
    card.innerHTML = `
      <div class="card-top">
        <div class="city-info">
          <span class="city-name">${city.name}</span>
          <span class="timezone-code">${city.englishName} • ${targetStartDT.toFormat('ZZZZ')}</span>
        </div>
        <button class="btn-remove" data-zone="${city.zone}" aria-label="삭제">
          <i data-lucide="x" style="width: 16px; height: 16px;"></i>
        </button>
      </div>
      <div class="card-middle">
        <div class="target-time">${startStr} ~ ${endStr}</div>
        <div class="target-date">
          ${targetStartDT.setLocale('ko').toFormat('M월 d일 (ccc)')}
          ${dayDiffTag}
        </div>
      </div>
      <div class="card-bottom">
        <span class="suitability-pill ${suitability.level}">
          <span class="suitability-dot"></span>
          ${suitability.text}
        </span>
        ${dstTag}
      </div>
    `;

    // Event listener for card deletion
    card.querySelector('.btn-remove').addEventListener('click', (e) => {
      const zoneToRemove = e.currentTarget.getAttribute('data-zone');
      state.targetCities = state.targetCities.filter(c => c.zone !== zoneToRemove);
      saveTargets();
      updateCalculation();
    });

    targetCardsContainer.appendChild(card);
  });

  // Update intelligent meeting time suggestions
  updateMeetingSuggestion();

  // Re-render Lucide icons for new elements
  lucide.createIcons();
}

// 10. AI Meeting Time Suggester (Core Algorithm)
function formatDurationText(dur) {
  const hr = Math.floor(dur);
  const min = (dur % 1 === 0.5) ? 30 : 0;
  if (hr > 0 && min > 0) {
    return `${hr}시간 30분`;
  } else if (hr > 0) {
    return `${hr}시간`;
  } else {
    return `${min}분`;
  }
}

function updateMeetingSuggestion() {
  if (state.targetCities.length === 0) {
    aiRecommendationPanel.classList.add('hidden');
    return;
  }

  // 1. Get current meeting duration
  const duration = state.endTime - state.startTime;
  const baseYear = parseInt(state.date.split('-')[0]);
  const baseMonth = parseInt(state.date.split('-')[1]);
  const baseDay = parseInt(state.date.split('-')[2]);

  // Candidates for base city start time: 0.0 to 24.0 - duration
  const candidates = [];
  const step = 0.5;
  for (let t = 0; t <= 24 - duration; t += step) {
    candidates.push(t);
  }

  const results = [];

  // Evaluate each candidate
  candidates.forEach(startT => {
    const endT = startT + duration;

    // Convert start/end float values to hours/minutes
    const startH = Math.floor(startT);
    const startM = (startT % 1 === 0.5) ? 30 : 0;
    const endH = Math.floor(endT);
    const endM = (endT % 1 === 0.5) ? 30 : 0;

    // DateTime objects in base city zone
    const baseStartDT = DateTime.fromObject({
      year: baseYear, month: baseMonth, day: baseDay,
      hour: startH, minute: startM
    }, { zone: state.baseCity.zone });

    const baseEndDT = DateTime.fromObject({
      year: baseYear, month: baseMonth, day: baseDay,
      hour: endH, minute: endM
    }, { zone: state.baseCity.zone });

    // Evaluate zones
    let totalScore = 0;
    let isPerfect = true;   // Every city is in 09:00 - 18:00
    let isFlexible = true;  // Every city is in 07:00 - 21:00 (no midnight)
    let offHoursCount = 0;  // Count of city-segments in midnight
    let nightHoursCount = 0; // Count of city-segments in overtime (18:00+)
    let targetDetails = []; // Details of local times for this candidate

    // Helper: evaluate segment time (30 minute segments)
    const segmentsNum = Math.max(1, duration / 0.5);
    
    // Check all cities (base + targets)
    const allCities = [state.baseCity, ...state.targetCities];

    allCities.forEach(city => {
      const cityStartDT = baseStartDT.setZone(city.zone);
      const cityEndDT = baseEndDT.setZone(city.zone);

      // Check each 30-min segment
      let cityPerfect = true;
      let cityFlexible = true;
      let cityOffHours = 0;
      let cityNightHours = 0;

      for (let i = 0; i < segmentsNum; i++) {
        const segDT = cityStartDT.plus({ minutes: i * 30 });
        const hr = segDT.hour + (segDT.minute / 60);

        if (hr >= 9 && hr < 18) {
          totalScore += 3;
        } else if (hr >= 7 && hr < 9) {
          totalScore += 2; // 조기 기상 우대 (+2)
          cityPerfect = false;
        } else if (hr >= 18 && hr < 21) {
          totalScore += 0.5; // 야근은 덜 선호 (+0.5)
          cityPerfect = false;
          cityNightHours++;
        } else {
          totalScore -= 10; // 밤 9시(21:00) 이후 및 새벽 7시 이전은 강력 감점
          cityPerfect = false;
          cityFlexible = false;
          cityOffHours++;
          if (hr >= 21 || hr < 7) {
            cityNightHours += 2; // 21시 이후 늦은 밤 근무도 야근 패널티 대폭 추가
          }
        }
      }

      if (!cityPerfect) isPerfect = false;
      if (!cityFlexible) isFlexible = false;
      offHoursCount += cityOffHours;
      nightHoursCount += cityNightHours;

      // Save local time info for the card
      targetDetails.push({
        city: city,
        localStartStr: cityStartDT.toFormat('HH:mm'),
        localEndStr: cityEndDT.toFormat('HH:mm'),
        localStartHr: cityStartDT.hour + (cityStartDT.minute / 60),
        localEndHr: cityEndDT.hour + (cityEndDT.minute / 60),
        isPerfect: cityPerfect,
        isFlexible: cityFlexible,
        offHoursCount: cityOffHours
      });
    });

    results.push({
      baseStartT: startT,
      baseEndT: endT,
      totalScore: totalScore,
      isPerfect: isPerfect,
      isFlexible: isFlexible,
      offHoursCount: offHoursCount,
      nightHoursCount: nightHoursCount,
      targetDetails: targetDetails
    });
  });

  // Sort results
  results.sort((a, b) => {
    // 1. Prioritize perfect slots
    if (a.isPerfect && !b.isPerfect) return -1;
    if (!a.isPerfect && b.isPerfect) return 1;

    // 2. Prioritize flexible slots (no midnight)
    if (a.isFlexible && !b.isFlexible) return -1;
    if (!a.isFlexible && b.isFlexible) return 1;

    // 3. Minimize midnight slots (21:00 ~ 07:00)
    if (a.offHoursCount !== b.offHoursCount) {
      return a.offHoursCount - b.offHoursCount;
    }

    // 4. Minimize evening/night slots (18:00+) - 야근을 피하고 조기 기상 시간대를 우대
    if (a.nightHoursCount !== b.nightHoursCount) {
      return a.nightHoursCount - b.nightHoursCount;
    }

    // 5. Maximize score
    if (a.totalScore !== b.totalScore) {
      return b.totalScore - a.totalScore;
    }

    // 6. Prefer closer to current selected time
    const aDist = Math.abs(a.baseStartT - state.startTime);
    const bDist = Math.abs(b.baseStartT - state.startTime);
    if (aDist !== bDist) {
      return aDist - bDist;
    }

    // 7. Prefer standard work hours for base city (around 14:00)
    const aBaseDist = Math.abs(a.baseStartT - 14);
    const bBaseDist = Math.abs(b.baseStartT - 14);
    return aBaseDist - bBaseDist;
  });

  const best = results[0];
  if (!best) {
    aiRecommendationPanel.classList.add('hidden');
    return;
  }

  // CRITICAL REQUIREMENT: Show ONLY if there is no perfect time for all colleagues
  // If there exists a perfect time slot, hide the panel completely.
  if (best.isPerfect) {
    aiRecommendationPanel.classList.add('hidden');
    return;
  }

  // Generate Suggestion Content
  const bestStartStr = formatHours(best.baseStartT);
  const bestEndStr = formatHours(best.baseEndT);

  // Identify who needs apologies and their status
  const apologies = [];
  best.targetDetails.forEach(detail => {
    if (!detail.isPerfect) {
      let type = '';
      let desc = '';
      
      const startHr = detail.localStartHr;
      const endHr = detail.localEndHr;

      // Classify behavior
      if (startHr >= 7 && startHr < 9) {
        type = 'early';
        desc = `조기 출근 (아침 ${detail.localStartStr})`;
      } else if (endHr > 18 && endHr <= 21) {
        type = 'late';
        desc = `늦은 야근 (저녁 ${detail.localEndStr})`;
      } else if (startHr < 7 || endHr > 21) {
        type = 'midnight';
        desc = `심야/새벽 근무 (현지 ${detail.localStartStr} ~ ${detail.localEndStr})`;
      } else {
        type = 'late';
        desc = `일과 외 근무`;
      }

      apologies.push({
        city: detail.city,
        type: type,
        desc: desc,
        timeStr: `${detail.localStartStr} ~ ${detail.localEndStr}`
      });
    }
  });

  // Apology cute message configuration
  let apologyHTML = '';
  if (apologies.length > 0) {
    const earlyCities = apologies.filter(a => a.type === 'early').map(a => a.city.name);
    const lateCities = apologies.filter(a => a.type === 'late').map(a => a.city.name);
    const midnightCities = apologies.filter(a => a.type === 'midnight').map(a => a.city.name);

    let cuteMessage = '';
    let iconName = 'coffee';

    if (midnightCities.length > 0) {
      iconName = 'moon';
      cuteMessage = `🌙 <strong>${midnightCities.join(', ')}</strong> 동료에게 정말 미안하지만, 따뜻한 격려를 전하며 조금 늦은 밤/새벽 시간대(${apologies.filter(a => a.type === 'midnight')[0].timeStr})에 참석해달라고 배려를 요청해보세요! 🥺`;
    } else if (earlyCities.length > 0 && lateCities.length > 0) {
      iconName = 'smile';
      cuteMessage = `☕️🍕 <strong>${earlyCities.join(', ')}</strong> 동료에겐 모닝 커피를, <strong>${lateCities.join(', ')}</strong> 동료에겐 야근용 피자를 쏘며 한 번만 일찍 일어나거나 늦게 퇴근해달라고 배려를 요청해보세요!`;
    } else if (earlyCities.length > 0) {
      iconName = 'coffee';
      cuteMessage = `☕️ <strong>${earlyCities.join(', ')}</strong> 동료에게 미안하지만, 향긋한 모닝 커피 한 잔 약속하고 조금만 일찍 기상해달라고 배려를 요청해보세요!`;
    } else if (lateCities.length > 0) {
      iconName = 'heart';
      cuteMessage = `🍕 <strong>${lateCities.join(', ')}</strong> 동료에게 미안하지만, 맛있는 피자 한 판 배달해주며 조금만 늦게 퇴근해달라고 배려를 요청해보세요!`;
    }

    apologyHTML = `
      <div class="apology-box">
        <i data-lucide="${iconName}"></i>
        <div class="apology-text-wrapper">
          <span class="apology-text">${cuteMessage}</span>
          <span class="apology-detail">
            ${apologies.map(a => `${a.city.name} 현지: ${a.desc}`).join(' | ')}
          </span>
        </div>
      </div>
    `;
  }

  // Create City Time Matching Cards HTML
  let matchingCardsHTML = '';
  best.targetDetails.forEach(detail => {
    // Determine offset string for this specific slot
    const offsetH = Math.floor(detail.localStartHr);
    const offsetM = (detail.localStartHr % 1 === 0.5) ? '30' : '00';
    
    matchingCardsHTML += `
      <div class="matching-time-card">
        <span class="matching-city">${detail.city.name}</span>
        <span class="matching-time">${detail.localStartStr} ~ ${detail.localEndStr}</span>
        <span class="matching-duration">미팅 시간: ${formatDurationText(duration)}</span>
      </div>
    `;
  });

  // Check if current slot is the recommended slot
  const isCurrentBest = Math.abs(state.startTime - best.baseStartT) < 0.1 && Math.abs(state.endTime - best.baseEndT) < 0.1;
  const currentStatusBadge = isCurrentBest ? 
    `<span class="badge" style="background-color: var(--status-good-bg); color: var(--status-good); border-color: var(--status-good)">추천 적용됨</span>` :
    `<button class="btn-secondary btn-sm" id="btn-apply-recommendation" style="padding: 4px 10px; font-size: 12px; height: auto;">시간 적용하기</button>`;

  aiRecommendationPanel.innerHTML = `
    <div class="suggestion-header">
      <i data-lucide="sparkles"></i>
      <span>🤖 AI 미팅시간 추천</span>
      <div style="margin-left: auto;">${currentStatusBadge}</div>
    </div>
    <span class="recommendation-reason">⚠️ 모든 동료들의 시간을 맞추기가 어려운 타임존이군요!</span>
    
    <div class="suggestion-title">
      선택하신 <strong>${state.date}</strong>에 꼭 미팅을 진행해야 한다면, 다음 시간대가 가장 가능한 옵션입니다.
      <br>👉 ${state.baseCity.name} 기준: <strong>${bestStartStr} ~ ${bestEndStr} (${formatDurationText(duration)})</strong>
    </div>

    <div class="matching-list-title">
      <i data-lucide="calendar-check" style="width: 14px; height: 14px;"></i>
      동료별 현지 매칭 시간
    </div>
    <div class="matching-times-grid">
      ${matchingCardsHTML}
    </div>

    ${apologyHTML}
  `;

  // Bind click event to "Apply Recommendation" button if exists
  const applyBtn = document.getElementById('btn-apply-recommendation');
  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      state.startTime = best.baseStartT;
      state.endTime = best.baseEndT;
      sliderStart.value = best.baseStartT;
      sliderEnd.value = best.baseEndT;
      updateSliderTrack();
      updateCalculation();
    });
  }

  aiRecommendationPanel.classList.remove('hidden');
  lucide.createIcons();
}

