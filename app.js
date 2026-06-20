/**
 * AeroWeather - Dashboard Logic & REST API Redesign
 */

// --- Constants & Config ---
const GEO_API_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast';
const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

// Default fallback city
const DEFAULT_CITY = {
    name: 'London',
    country: 'United Kingdom',
    admin1: 'England',
    latitude: 51.5085,
    longitude: -0.1257
};

// --- Application State ---
const state = {
    currentCity: null,
    weatherData: null,
    unit: localStorage.getItem('weather-unit') || 'C', // 'C' or 'F'
    favorites: JSON.parse(localStorage.getItem('weather-favorites')) || [],
    activeSuggestionIndex: -1,
    originalSearchQuery: ''
};

// --- WMO Weather Decoder ---
const WEATHER_CODES = {
    0: { desc: 'Clear sky', theme: 'sunny', nightTheme: 'night' },
    1: { desc: 'Mainly clear', theme: 'sunny', nightTheme: 'night' },
    2: { desc: 'Partly cloudy', theme: 'cloudy', nightTheme: 'cloudy' },
    3: { desc: 'Overcast', theme: 'cloudy', nightTheme: 'cloudy' },
    45: { desc: 'Foggy', theme: 'foggy', nightTheme: 'foggy' },
    48: { desc: 'Depositing rime fog', theme: 'foggy', nightTheme: 'foggy' },
    51: { desc: 'Light drizzle', theme: 'rainy', nightTheme: 'rainy' },
    53: { desc: 'Moderate drizzle', theme: 'rainy', nightTheme: 'rainy' },
    55: { desc: 'Dense drizzle', theme: 'rainy', nightTheme: 'rainy' },
    56: { desc: 'Light freezing drizzle', theme: 'rainy', nightTheme: 'rainy' },
    57: { desc: 'Dense freezing drizzle', theme: 'rainy', nightTheme: 'rainy' },
    61: { desc: 'Slight rain', theme: 'rainy', nightTheme: 'rainy' },
    63: { desc: 'Moderate rain', theme: 'rainy', nightTheme: 'rainy' },
    65: { desc: 'Heavy rain', theme: 'rainy', nightTheme: 'rainy' },
    66: { desc: 'Light freezing rain', theme: 'rainy', nightTheme: 'rainy' },
    67: { desc: 'Heavy freezing rain', theme: 'rainy', nightTheme: 'rainy' },
    71: { desc: 'Slight snow fall', theme: 'snowy', nightTheme: 'snowy' },
    73: { desc: 'Moderate snow fall', theme: 'snowy', nightTheme: 'snowy' },
    75: { desc: 'Heavy snow fall', theme: 'snowy', nightTheme: 'snowy' },
    77: { desc: 'Snow grains', theme: 'snowy', nightTheme: 'snowy' },
    80: { desc: 'Slight rain showers', theme: 'rainy', nightTheme: 'rainy' },
    81: { desc: 'Moderate rain showers', theme: 'rainy', nightTheme: 'rainy' },
    82: { desc: 'Violent rain showers', theme: 'rainy', nightTheme: 'rainy' },
    85: { desc: 'Slight snow showers', theme: 'snowy', nightTheme: 'snowy' },
    86: { desc: 'Heavy snow showers', theme: 'snowy', nightTheme: 'snowy' },
    95: { desc: 'Thunderstorm', theme: 'stormy', nightTheme: 'stormy' },
    96: { desc: 'Thunderstorm with slight hail', theme: 'stormy', nightTheme: 'stormy' },
    99: { desc: 'Thunderstorm with heavy hail', theme: 'stormy', nightTheme: 'stormy' }
};

// --- DOM Cache Elements ---
const DOM = {
    searchForm: document.getElementById('searchForm'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    suggestionsList: document.getElementById('suggestionsList'),
    locateBtn: document.getElementById('locateBtn'),
    unitToggle: document.getElementById('unitToggle'),
    unitC: document.querySelector('.unit-c'),
    unitF: document.querySelector('.unit-f'),
    
    // Panels
    loadingOverlay: document.getElementById('loadingOverlay'),
    errorContainer: document.getElementById('errorContainer'),
    errorTitle: document.getElementById('errorTitle'),
    errorMsg: document.getElementById('errorMsg'),
    errorRetryBtn: document.getElementById('errorRetryBtn'),
    rightWeatherContent: document.getElementById('rightWeatherContent'),
    leftMainWeather: document.getElementById('leftMainWeather'),
    
    // Current Weather Left Panel
    cityName: document.getElementById('cityName'),
    countryState: document.getElementById('countryState'),
    currentDate: document.getElementById('currentDate'),
    weatherDescription: document.getElementById('weatherDescription'),
    currentTemp: document.getElementById('currentTemp'),
    tempMax: document.getElementById('tempMax'),
    tempMin: document.getElementById('tempMin'),
    cityCoords: document.getElementById('cityCoords'),
    weatherIconPlaceholder: document.getElementById('weatherIconPlaceholder'),
    favoriteToggle: document.getElementById('favoriteToggle'),
    skylineGraphic: document.getElementById('skylineGraphic'),
    
    // Favorites Drawer
    openFavoritesBtn: document.getElementById('openFavoritesBtn'),
    closeFavoritesBtn: document.getElementById('closeFavoritesBtn'),
    favoritesDrawer: document.getElementById('favoritesDrawer'),
    drawerOverlay: document.getElementById('drawerOverlay'),
    savedCitiesList: document.getElementById('savedCitiesList'),
    favBadge: document.getElementById('favBadge'),
    
    // Highlights & Gauges (Right Panel)
    metricHumidity: document.getElementById('metricHumidity'),
    metricHumidityLabel: document.getElementById('metricHumidityLabel'),
    humidityProgress: document.getElementById('humidityProgress'),
    windGaugeFill: document.getElementById('windGaugeFill'),
    windGaugePointerWrap: document.getElementById('windGaugePointerWrap'),
    metricWindSpeed: document.getElementById('metricWindSpeed'),
    metricWindUnit: document.getElementById('metricWindUnit'),
    metricWindDir: document.getElementById('metricWindDir'),
    metricPrecip: document.getElementById('metricPrecip'),
    metricPrecipDesc: document.getElementById('metricPrecipDesc'),
    metricPrecipChance: document.getElementById('metricPrecipChance'),
    precipBubbleScale: document.getElementById('precipBubbleScale'),
    metricUVIndex: document.getElementById('metricUVIndex'),
    metricUVLabel: document.getElementById('metricUVLabel'),
    uvDotsList: document.getElementById('uvDotsList'),
    metricFeelsLike: document.getElementById('metricFeelsLike'),
    metricFeelsLikeDesc: document.getElementById('metricFeelsLikeDesc'),
    feelsLikeLinearFill: document.getElementById('feelsLikeLinearFill'),
    feelsLikeLinearLabels: document.getElementById('feelsLikeLinearLabels'),
    
    // Sunrise/Sunset Arc
    sunArcPassedPath: document.getElementById('sunArcPassedPath'),
    sunNode: document.getElementById('sunNode'),
    metricSunrise: document.getElementById('metricSunrise'),
    metricSunset: document.getElementById('metricSunset'),
    dawnTime: document.getElementById('dawnTime'),
    duskTime: document.getElementById('duskTime'),
    
    // Forecast Displays
    hourlyChart: document.getElementById('hourlyChart'),
    hourlyForecastCols: document.getElementById('hourlyForecastCols'),
    dailyForecastList: document.getElementById('dailyForecastList'),
    
    // Toast Messages
    toastContainer: document.getElementById('toastContainer')
};

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    renderFavorites();
    
    // Load default content
    if (state.favorites.length > 0) {
        loadWeatherForCity(state.favorites[0]);
    } else {
        // Attempt GPS, else fallback to DEFAULT_CITY
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                const cityDetails = await reverseGeocode(lat, lon);
                loadWeatherForCity(cityDetails);
            },
            (error) => {
                console.warn('Geolocation denied or failed. Loading London.', error);
                loadWeatherForCity(DEFAULT_CITY);
            },
            { timeout: 5000 }
        );
    }
    
    updateUnitUI();
});

// --- Event Listeners Setup ---
function setupEventListeners() {
    // Autocomplete Search Debouncer
    let debounceTimer;
    DOM.searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        state.originalSearchQuery = e.target.value; // Store the original text typed by the user
        
        if (query.length > 0) {
            DOM.clearSearchBtn.style.display = 'flex';
        } else {
            DOM.clearSearchBtn.style.display = 'none';
            DOM.suggestionsList.classList.remove('active');
            state.activeSuggestionIndex = -1;
            return;
        }

        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            handleSearchAutocomplete(query);
        }, 300);
    });

    DOM.clearSearchBtn.addEventListener('click', () => {
        DOM.searchInput.value = '';
        DOM.clearSearchBtn.style.display = 'none';
        DOM.suggestionsList.classList.remove('active');
        DOM.suggestionsList.innerHTML = '';
        state.activeSuggestionIndex = -1;
        state.originalSearchQuery = '';
        DOM.searchInput.focus();
    });

    // Keyboard navigation inside search suggestions dropdown
    DOM.searchInput.addEventListener('keydown', (e) => {
        const suggestions = DOM.suggestionsList.querySelectorAll('li:not(.no-suggestions-msg)');
        if (suggestions.length === 0 || !DOM.suggestionsList.classList.contains('active')) {
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (state.activeSuggestionIndex === -1) {
                state.originalSearchQuery = DOM.searchInput.value;
            }
            state.activeSuggestionIndex = state.activeSuggestionIndex + 1;
            if (state.activeSuggestionIndex >= suggestions.length) {
                state.activeSuggestionIndex = -1; // Wrap back to input
            }
            updateHighlightedSuggestion(suggestions);
            updateInputValueFromHighlight(suggestions);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (state.activeSuggestionIndex === -1) {
                state.originalSearchQuery = DOM.searchInput.value;
            }
            state.activeSuggestionIndex = state.activeSuggestionIndex - 1;
            if (state.activeSuggestionIndex < -1) {
                state.activeSuggestionIndex = suggestions.length - 1; // Wrap to last
            }
            updateHighlightedSuggestion(suggestions);
            updateInputValueFromHighlight(suggestions);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            DOM.suggestionsList.classList.remove('active');
            state.activeSuggestionIndex = -1;
            if (state.originalSearchQuery !== undefined) {
                DOM.searchInput.value = state.originalSearchQuery;
            }
        } else if (e.key === 'Enter' || e.key === 'Tab') {
            if (state.activeSuggestionIndex >= 0 && state.activeSuggestionIndex < suggestions.length) {
                e.preventDefault();
                suggestions[state.activeSuggestionIndex].click();
            }
        }
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#searchWrapper')) {
            DOM.suggestionsList.classList.remove('active');
            state.activeSuggestionIndex = -1;
        }
    });

    DOM.searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const suggestions = DOM.suggestionsList.querySelectorAll('li:not(.no-suggestions-msg)');
        if (state.activeSuggestionIndex >= 0 && state.activeSuggestionIndex < suggestions.length) {
            suggestions[state.activeSuggestionIndex].click();
        } else if (suggestions.length > 0) {
            suggestions[0].click();
        }
    });

    // Geolocation trigger
    DOM.locateBtn.addEventListener('click', () => {
        getUserLocation();
    });

    // Unit toggle
    DOM.unitToggle.addEventListener('click', () => {
        toggleTemperatureUnit();
    });
    DOM.unitToggle.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleTemperatureUnit();
        }
    });

    DOM.errorRetryBtn.addEventListener('click', () => {
        loadWeatherForCity(state.currentCity || DEFAULT_CITY);
    });

    // Pinboard Favorite Trigger
    DOM.favoriteToggle.addEventListener('click', () => {
        toggleFavoriteCity();
    });

    // Drawer Open/Close Events
    DOM.openFavoritesBtn.addEventListener('click', () => {
        DOM.favoritesDrawer.classList.add('active');
    });
    DOM.closeFavoritesBtn.addEventListener('click', () => {
        DOM.favoritesDrawer.classList.remove('active');
    });
    DOM.drawerOverlay.addEventListener('click', () => {
        DOM.favoritesDrawer.classList.remove('active');
    });

    // Select today's highlights tiles on click / keyboard focus selection
    const highlightCards = document.querySelectorAll('.highlight-card');
    highlightCards.forEach(card => {
        card.addEventListener('click', () => {
            const isSelected = card.classList.contains('selected');
            highlightCards.forEach(c => c.classList.remove('selected'));
            if (!isSelected) {
                card.classList.add('selected');
            }
        });
    });

    // Deselect highlights on document click outside the cards
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.highlight-card')) {
            highlightCards.forEach(c => c.classList.remove('selected'));
        }
    });
}

// --- Geolocation GPS Service ---
function getUserLocation() {
    showLoading(true);
    
    if (!navigator.geolocation) {
        showToast('Geolocation is not supported by your browser', 'error');
        showLoading(false);
        return;
    }

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            try {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                showToast('Location fetched successfully', 'success');
                
                const cityDetails = await reverseGeocode(lat, lon);
                loadWeatherForCity(cityDetails);
            } catch (err) {
                console.error(err);
                loadWeatherForCity({
                    name: 'Local Coordinates',
                    country: '',
                    admin1: `Coords: ${lat.toFixed(2)}, ${lon.toFixed(2)}`,
                    latitude: lat,
                    longitude: lon
                });
            }
        },
        (error) => {
            showLoading(false);
            let msg = 'Unable to get location';
            if (error.code === error.PERMISSION_DENIED) {
                msg = 'GPS access denied. Enter city manually.';
            }
            showToast(msg, 'error');
        },
        { enableHighAccuracy: true, timeout: 8000 }
    );
}

// --- Nominatim Reverse Geocoding ---
async function reverseGeocode(lat, lon) {
    try {
        const response = await fetch(`${NOMINATIM_REVERSE_URL}?lat=${lat}&lon=${lon}&format=json&accept-language=en`, {
            headers: { 'Accept': 'application/json' }
        });
        if (!response.ok) throw new Error();
        
        const data = await response.json();
        const addr = data.address || {};
        const name = addr.city || addr.town || addr.village || addr.suburb || addr.county || 'My Coordinates';
        
        return {
            name,
            country: addr.country || '',
            admin1: addr.state || addr.region || '',
            latitude: lat,
            longitude: lon
        };
    } catch {
        return {
            name: 'Local Weather',
            country: '',
            admin1: `Lat/Lon: ${lat.toFixed(2)}, ${lon.toFixed(2)}`,
            latitude: lat,
            longitude: lon
        };
    }
}

// --- Autocomplete Geocoding Suggester ---
async function handleSearchAutocomplete(query) {
    if (query.length < 2) {
        DOM.suggestionsList.innerHTML = '';
        DOM.suggestionsList.classList.remove('active');
        return;
    }

    try {
        const response = await fetch(`${GEO_API_URL}?name=${encodeURIComponent(query)}&count=6&language=en&format=json`);
        if (!response.ok) throw new Error();
        
        const data = await response.json();
        renderSuggestions(data.results || []);
    } catch {
        DOM.suggestionsList.innerHTML = `<li class="no-suggestions-msg">Failed to search cities</li>`;
        DOM.suggestionsList.classList.add('active');
    }
}

function renderSuggestions(results) {
    DOM.suggestionsList.innerHTML = '';
    state.activeSuggestionIndex = -1; // Reset keyboard selection index
    
    if (results.length === 0) {
        DOM.suggestionsList.innerHTML = `<li class="no-suggestions-msg">No cities found</li>`;
        DOM.suggestionsList.classList.add('active');
        return;
    }

    results.forEach(city => {
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        
        const stateRegion = city.admin1 ? `, ${city.admin1}` : '';
        const country = city.country ? `, ${city.country}` : '';
        
        li.dataset.fullName = `${city.name}${stateRegion}${country}`;
        
        li.innerHTML = `
            <span class="suggestion-name">${city.name}</span>
            <span class="suggestion-admin">${stateRegion}${country}</span>
        `;
        
        li.addEventListener('click', () => {
            const cityObj = {
                name: city.name,
                country: city.country || '',
                admin1: city.admin1 || '',
                latitude: city.latitude,
                longitude: city.longitude
            };
            
            DOM.searchInput.value = '';
            DOM.clearSearchBtn.style.display = 'none';
            DOM.suggestionsList.classList.remove('active');
            state.activeSuggestionIndex = -1;
            state.originalSearchQuery = '';
            
            loadWeatherForCity(cityObj);
        });
        
        DOM.suggestionsList.appendChild(li);
    });
    
    DOM.suggestionsList.classList.add('active');
}

function updateHighlightedSuggestion(suggestions) {
    suggestions.forEach((li, idx) => {
        if (idx === state.activeSuggestionIndex) {
            li.classList.add('highlight');
            li.scrollIntoView({ block: 'nearest' });
        } else {
            li.classList.remove('highlight');
        }
    });
}

function updateInputValueFromHighlight(suggestions) {
    if (state.activeSuggestionIndex === -1) {
        DOM.searchInput.value = state.originalSearchQuery || '';
    } else {
        const highlightedLi = suggestions[state.activeSuggestionIndex];
        if (highlightedLi && highlightedLi.dataset.fullName) {
            DOM.searchInput.value = highlightedLi.dataset.fullName;
        }
    }
}

// --- Weather Forecast Pipeline (API fetch) ---
async function loadWeatherForCity(cityObj) {
    state.currentCity = cityObj;
    showLoading(true);
    showErrorPanel(false);
    updateSidebarSelectionHighlight();

    try {
        let unitParams = '';
        if (state.unit === 'F') {
            unitParams = '&temperature_unit=fahrenheit&wind_speed_unit=mph';
        }
        
        const url = `${WEATHER_API_URL}?latitude=${cityObj.latitude}&longitude=${cityObj.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto${unitParams}`;
        
        const response = await fetch(url);
        if (!response.ok) throw new Error();
        
        state.weatherData = await response.json();
        
        renderWeatherDashboard();
        updateFavoriteButtonState();
        showLoading(false);
    } catch (err) {
        console.error(err);
        showLoading(false);
        showErrorPanel(true, 'Connection Timeout', 'Failed to retrieve weather metrics. Check connection and retry.');
    }
}

// --- Render Operations ---
function renderWeatherDashboard() {
    const weather = state.weatherData;
    const current = weather.current;
    const daily = weather.daily;
    const hourly = weather.hourly;
    const city = state.currentCity;
    
    // --- 1. Left Weather Focus Column ---
    DOM.cityName.textContent = city.name;
    const subLabel = city.country 
        ? `${city.admin1 ? city.admin1 + ', ' : ''}${city.country}` 
        : (city.admin1 || '');
    DOM.countryState.textContent = subLabel;
    
    DOM.currentDate.textContent = formatDate(current.time);
    DOM.cityCoords.textContent = `${city.latitude.toFixed(2)}°, ${city.longitude.toFixed(2)}°`;
    
    // Decode weather code
    const wDecoded = decodeWeatherCode(current.weather_code, current.is_day);
    DOM.weatherDescription.textContent = wDecoded.desc;
    
    // Update theme classes on body
    updateThemeBackdrop(wDecoded.theme);
    
    DOM.currentTemp.textContent = Math.round(current.temperature_2m);
    DOM.tempMin.textContent = `${Math.round(daily.temperature_2m_min[0])}°`;
    DOM.tempMax.textContent = `${Math.round(daily.temperature_2m_max[0])}°`;
    
    // Weather Icon on Left (SVG template)
    DOM.weatherIconPlaceholder.innerHTML = getWeatherSVG(wDecoded.theme, current.is_day);
    
    // Silhouette skyline vector drawing
    DOM.skylineGraphic.innerHTML = getSkylineSilhouetteSVG(wDecoded.theme, current.is_day);
    
    // --- 2. Details of Today's Weather Cards (Gauges) ---
    // Humidity Card
    const hum = current.relative_humidity_2m;
    DOM.metricHumidity.textContent = `${hum}%`;
    DOM.humidityProgress.style.width = `${hum}%`;
    
    let humLabel = 'good';
    if (hum > 70) humLabel = 'bad';
    else if (hum > 40) humLabel = 'normal';
    DOM.metricHumidityLabel.textContent = humLabel;
    DOM.metricHumidityLabel.className = 'card-sub-val status-label ' + (hum > 70 ? 'text-red' : (hum > 40 ? 'text-blue' : 'text-orange'));

    // Wind circular dial
    const wSpeed = Math.round(current.wind_speed_10m);
    const speedUnit = state.unit === 'F' ? 'mph' : 'km/h';
    DOM.metricWindSpeed.textContent = wSpeed;
    DOM.metricWindUnit.textContent = speedUnit;
    DOM.metricWindDir.textContent = `Direction: ${getWindDirectionName(current.wind_direction_10m)} (${current.wind_direction_10m}°)`;
    
    // Update Speedometer arc and pointer
    const maxWind = state.unit === 'F' ? 30 : 45; // Max gauge scale representation
    const windPercent = Math.min(wSpeed / maxWind, 1);
    // stroke-dasharray is 110, so 110 - (percent * 110)
    DOM.windGaugeFill.style.strokeDashoffset = 110 - (windPercent * 110);
    // Pointer rotates from -90deg (0 speed) to 90deg (max speed)
    DOM.windGaugePointerWrap.style.transform = `rotate(${windPercent * 180 - 90}deg)`;

    // Precipitation dots bubble scale
    const precipAmount = current.precipitation || 0;
    const precipUnit = state.unit === 'F' ? 'in' : 'cm';
    DOM.metricPrecip.textContent = `${precipAmount} ${precipUnit}`;
    DOM.metricPrecipDesc.textContent = `Precipitation amount`;
    
    // Find chance of rain in the hourly current slot
    const nowHourStr = current.time.slice(0, 13) + ':00';
    const hrIndex = hourly.time.findIndex(t => t.startsWith(nowHourStr));
    const rainChance = hrIndex !== -1 ? hourly.precipitation_probability[hrIndex] : 0;
    DOM.metricPrecipChance.textContent = `Chance of rain: ${rainChance}%`;
    
    // Redraw Precip Bubble Indicators (10 dots)
    renderPrecipBubbleScale(precipAmount);

    // UV Index dots grid highlights
    const uvIdx = Math.round(daily.uv_index_max[0]);
    DOM.metricUVIndex.textContent = uvIdx;
    
    let uvLabel = 'Low';
    let uvColorClass = 'text-blue';
    if (uvIdx >= 11) { uvLabel = 'Extreme'; uvColorClass = 'text-red'; }
    else if (uvIdx >= 8) { uvLabel = 'Very High'; uvColorClass = 'text-red'; }
    else if (uvIdx >= 6) { uvLabel = 'High'; uvColorClass = 'text-orange'; }
    else if (uvIdx >= 3) { uvLabel = 'Medium'; uvColorClass = 'text-orange'; }
    
    DOM.metricUVLabel.textContent = uvLabel;
    DOM.metricUVLabel.className = 'card-sub-val status-label ' + uvColorClass;
    
    // UV segmented dots indicator
    renderUVDotsHighlight(uvIdx);

    // Feels Like continuous bar
    const feels = Math.round(current.apparent_temperature);
    DOM.metricFeelsLike.textContent = `${feels}°`;
    
    const scaleMin = state.unit === 'F' ? 32 : 0;
    const scaleMax = state.unit === 'F' ? 122 : 50;
    const feelsPercent = Math.min(Math.max((feels - scaleMin) / (scaleMax - scaleMin), 0), 1) * 100;
    DOM.feelsLikeLinearFill.style.width = `${feelsPercent}%`;
    DOM.feelsLikeLinearLabels.innerHTML = `<span>${scaleMin}°</span><span>${Math.round((scaleMax+scaleMin)/2)}°</span><span>${scaleMax}°</span>`;

    const actualDiff = feels - Math.round(current.temperature_2m);
    DOM.metricFeelsLikeDesc.textContent = actualDiff >= 3 ? 'Humidity is high.' : (actualDiff <= -3 ? 'Wind chill is present.' : 'No wind chill.');

    // Sunrise/Sunset dynamic math trajectory
    renderSunTrajectoryArc(daily.sunrise[0], daily.sunset[0], current.time);

    // --- 3. Upcoming hours temperature graph (SVG Spline) ---
    renderHourlySplineChart(hourly, current.time);

    // --- 4. 7-Day forecast details listing ---
    renderDailyForecastGrid(daily);
    
    DOM.leftMainWeather.style.display = 'flex';
    DOM.rightWeatherContent.style.display = 'block';
}

// Render SVG Area Spline graph for temperature
function renderHourlySplineChart(hourly, currentTime) {
    DOM.hourlyForecastCols.innerHTML = '';
    
    // Slice next 8 forecast indices
    const nowHourStr = currentTime.slice(0, 13) + ':00';
    let startIndex = hourly.time.findIndex(t => t.startsWith(nowHourStr));
    if (startIndex === -1) startIndex = 0;
    
    const count = 8;
    const hourlySub = [];
    
    for (let i = 0; i < count; i++) {
        const idx = startIndex + i;
        if (idx < hourly.time.length) {
            hourlySub.push({
                time: hourly.time[idx],
                temp: hourly.temperature_2m[idx],
                wCode: hourly.weather_code[idx],
                rainProb: hourly.precipitation_probability[idx]
            });
        }
    }
    
    if (hourlySub.length === 0) return;

    // Coordinate mapping
    const chartW = 800;
    const chartH = 180;
    const padX = 50;
    const padY = 40;
    
    const temperatures = hourlySub.map(h => h.temp);
    const minT = Math.min(...temperatures);
    const maxT = Math.max(...temperatures);
    const tRange = (maxT - minT) || 1;

    // Plot coordinate points (X, Y)
    const points = hourlySub.map((h, i) => {
        const x = padX + (i * (chartW - (padX * 2)) / (count - 1));
        const y = chartH - padY - ((h.temp - minT) / tRange * (chartH - (padY * 2)));
        return { x, y };
    });

    // Form Spline Path (Cubic Bezier curves representation)
    let dPath = `M ${points[0].x},${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
        const curr = points[i];
        const next = points[i + 1];
        // Control points located at midpoints
        const cpX1 = curr.x + (next.x - curr.x) / 2;
        const cpY1 = curr.y;
        const cpX2 = curr.x + (next.x - curr.x) / 2;
        const cpY2 = next.y;
        
        dPath += ` C ${cpX1},${cpY1} ${cpX2},${cpY2} ${next.x},${next.y}`;
    }

    // Gradient Area Path
    const dAreaPath = `${dPath} L ${points[points.length - 1].x},${chartH} L ${points[0].x},${chartH} Z`;

    // SVG Defs, Gradients, and Paths markup
    DOM.hourlyChart.innerHTML = `
        <defs>
            <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.3"></stop>
                <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.0"></stop>
            </linearGradient>
        </defs>
        <!-- Gradient Area Fill -->
        <path d="${dAreaPath}" fill="url(#chartGrad)"></path>
        <!-- Spline Stroke Line -->
        <path d="${dPath}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"></path>
        <!-- Dot nodes at intervals -->
        ${points.map(p => `<circle cx="${p.x}" cy="${p.y}" r="4" fill="#ffffff" stroke="var(--accent)" stroke-width="2.5"></circle>`).join('')}
    `;

    // Render hourly columns labels below SVG matching chart coordinate points
    hourlySub.forEach((h, i) => {
        const date = new Date(h.time);
        let tLabel = date.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
        tLabel = i === 0 ? 'Now' : tLabel.replace(':00 ', ' ');
        
        const hourNum = date.getHours();
        const isDay = (hourNum > 5 && hourNum < 19) ? 1 : 0;
        const wDecoded = decodeWeatherCode(h.wCode, isDay);
        
        const col = document.createElement('div');
        col.className = 'hourly-col';
        col.innerHTML = `
            <span class="col-time">${tLabel}</span>
            <span class="col-icon">${getWeatherSVG(wDecoded.theme, isDay)}</span>
            <span class="col-temp">${Math.round(h.temp)}°</span>
            <span class="col-rain">${h.rainProb}%</span>
        `;
        DOM.hourlyForecastCols.appendChild(col);
    });
}

// Precipitation bubbles indicators
function renderPrecipBubbleScale(amount) {
    DOM.precipBubbleScale.innerHTML = '';
    const maxVal = state.unit === 'F' ? 2.0 : 5.0; // Scale representation max
    const activeCount = Math.min(Math.round((amount / maxVal) * 10), 10);
    
    for (let i = 0; i < 10; i++) {
        const dot = document.createElement('span');
        dot.className = 'bubble-dot' + (i < activeCount ? ' active' : '');
        DOM.precipBubbleScale.appendChild(dot);
    }
}

// UV index dots segmenting highlights
function renderUVDotsHighlight(uvIdx) {
    const dots = DOM.uvDotsList.querySelectorAll('.uv-dot');
    const limit = Math.min(uvIdx, 10);
    
    dots.forEach((dot, i) => {
        if (i < limit) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    });
}

// Sunrise/sunset trajectory curved math calculations
function renderSunTrajectoryArc(sunriseISO, sunsetISO, currentISO) {
    const srDate = new Date(sunriseISO);
    const ssDate = new Date(sunsetISO);
    const nowDate = new Date(currentISO);
    
    // Format displays
    DOM.metricSunrise.textContent = srDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    DOM.metricSunset.textContent = ssDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    
    // Dawn/Dusk estimations (approx 30 mins offsets)
    const dawnDate = new Date(srDate.getTime() - 25 * 60 * 1000);
    const duskDate = new Date(ssDate.getTime() + 25 * 60 * 1000);
    DOM.dawnTime.textContent = dawnDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', '');
    DOM.duskTime.textContent = duskDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', '');

    const srMinutes = srDate.getHours() * 60 + srDate.getMinutes();
    const ssMinutes = ssDate.getHours() * 60 + ssDate.getMinutes();
    const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();

    let progress = 0;
    if (nowMinutes >= srMinutes && nowMinutes <= ssMinutes) {
        progress = (nowMinutes - srMinutes) / (ssMinutes - srMinutes);
    } else if (nowMinutes > ssMinutes) {
        progress = 1;
    }

    // Path details: M 20 70 A 70 70 0 0 1 160 70
    // Total path length is roughly 220
    const totalLength = 220;
    DOM.sunArcPassedPath.style.strokeDashoffset = totalLength - (progress * totalLength);

    // Compute node coordinates along the circle circumference
    // Angle: PI (left, sunrise) to 0 (right, sunset)
    const theta = Math.PI - (progress * Math.PI);
    const R = 70;
    const cx = 90 + R * Math.cos(theta);
    const cy = 70 - R * Math.sin(theta);
    
    DOM.sunNode.setAttribute('cx', cx);
    DOM.sunNode.setAttribute('cy', cy);
}

// Render Daily rows in the forecast list
function renderDailyForecastGrid(daily) {
    DOM.dailyForecastList.innerHTML = '';
    
    const minTemperatures = daily.temperature_2m_min;
    const maxTemperatures = daily.temperature_2m_max;
    const absoluteMin = Math.min(...minTemperatures);
    const absoluteMax = Math.max(...maxTemperatures);
    const absoluteRange = (absoluteMax - absoluteMin) || 1;

    for (let i = 0; i < daily.time.length; i++) {
        const rawDate = daily.time[i];
        const wCode = daily.weather_code[i];
        const minTemp = Math.round(minTemperatures[i]);
        const maxTemp = Math.round(maxTemperatures[i]);
        
        const dateObj = new Date(rawDate);
        const dayLabel = i === 0 ? 'Today' : dateObj.toLocaleDateString('en-US', { weekday: 'long' });
        
        const wDecoded = decodeWeatherCode(wCode, 1);
        
        // Dynamic slider percent metrics
        const leftPercent = ((minTemp - absoluteMin) / absoluteRange) * 100;
        const widthPercent = ((maxTemp - minTemp) / absoluteRange) * 100;
        
        const row = document.createElement('div');
        row.className = 'daily-row';
        row.innerHTML = `
            <span class="daily-day">${dayLabel}</span>
            <div class="daily-weather">
                ${getWeatherSVG(wDecoded.theme, 1)}
                <span class="daily-desc">${wDecoded.desc}</span>
            </div>
            <div class="daily-temp-bar-container">
                <div class="daily-temp-bar">
                    <div class="daily-temp-range" style="left: ${leftPercent}%; width: ${widthPercent}%;"></div>
                </div>
            </div>
            <div class="daily-temps">
                <span class="daily-min">${minTemp}°</span>
                <span class="daily-max">${maxTemp}°</span>
            </div>
        `;
        DOM.dailyForecastList.appendChild(row);
    }
}

// --- Toggle Celsius / Fahrenheit System ---
function toggleTemperatureUnit() {
    state.unit = state.unit === 'C' ? 'F' : 'C';
    localStorage.setItem('weather-unit', state.unit);
    updateUnitUI();
    if (state.currentCity) {
        loadWeatherForCity(state.currentCity);
    }
}

function updateUnitUI() {
    if (state.unit === 'F') {
        DOM.unitC.classList.remove('active');
        DOM.unitF.classList.add('active');
        DOM.unitToggle.setAttribute('aria-checked', 'true');
    } else {
        DOM.unitF.classList.remove('active');
        DOM.unitC.classList.add('active');
        DOM.unitToggle.setAttribute('aria-checked', 'false');
    }
}

// --- LocalStorage Favorites / Saved Cities Logic ---
function toggleFavoriteCity() {
    if (!state.currentCity) return;
    
    const index = state.favorites.findIndex(
        fav => fav.latitude === state.currentCity.latitude && fav.longitude === state.currentCity.longitude
    );
    
    if (index === -1) {
        state.favorites.push(state.currentCity);
        showToast(`${state.currentCity.name} saved to favorites`, 'success');
    } else {
        state.favorites.splice(index, 1);
        showToast(`${state.currentCity.name} removed from favorites`, 'success');
    }
    
    localStorage.setItem('weather-favorites', JSON.stringify(state.favorites));
    renderFavorites();
    updateFavoriteButtonState();
}

function renderFavorites() {
    DOM.savedCitiesList.innerHTML = '';
    DOM.favBadge.textContent = state.favorites.length;
    
    if (state.favorites.length === 0) {
        DOM.savedCitiesList.innerHTML = `
            <div class="no-favorites-msg">
                <p>No saved locations yet. Click the star on any city to pin it here.</p>
            </div>
        `;
        return;
    }
    
    state.favorites.forEach((favCity, idx) => {
        const item = document.createElement('div');
        item.className = 'saved-city-item';
        if (state.currentCity && favCity.latitude === state.currentCity.latitude && favCity.longitude === state.currentCity.longitude) {
            item.classList.add('active-selection');
        }
        
        const sub = favCity.country 
            ? `${favCity.admin1 ? favCity.admin1 + ', ' : ''}${favCity.country}` 
            : (favCity.admin1 || '');
            
        item.innerHTML = `
            <div class="saved-city-info">
                <span class="saved-city-name">${favCity.name}</span>
                <span class="saved-city-country">${sub}</span>
            </div>
            <button class="remove-fav-btn" title="Remove city" aria-label="Remove favorite">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
            </button>
        `;
        
        item.addEventListener('click', (e) => {
            if (e.target.closest('.remove-fav-btn')) {
                e.stopPropagation();
                state.favorites.splice(idx, 1);
                localStorage.setItem('weather-favorites', JSON.stringify(state.favorites));
                renderFavorites();
                updateFavoriteButtonState();
                showToast('Removed from favorites', 'success');
                return;
            }
            loadWeatherForCity(favCity);
            DOM.favoritesDrawer.classList.remove('active'); // Auto close drawer
        });
        
        DOM.savedCitiesList.appendChild(item);
    });
}

function updateFavoriteButtonState() {
    if (!state.currentCity) return;
    
    const isSaved = state.favorites.some(
        fav => fav.latitude === state.currentCity.latitude && fav.longitude === state.currentCity.longitude
    );
    
    if (isSaved) {
        DOM.favoriteToggle.classList.add('pinned');
        DOM.favoriteToggle.setAttribute('aria-label', 'Remove city from favorites');
        DOM.favoriteToggle.title = 'Remove favorite';
    } else {
        DOM.favoriteToggle.classList.remove('pinned');
        DOM.favoriteToggle.setAttribute('aria-label', 'Save city to favorites');
        DOM.favoriteToggle.title = 'Add favorite';
    }
}

function updateSidebarSelectionHighlight() {
    const items = DOM.savedCitiesList.querySelectorAll('.saved-city-item');
    items.forEach(item => item.classList.remove('active-selection'));
    
    if (!state.currentCity) return;
    state.favorites.forEach((fav, i) => {
        if (fav.latitude === state.currentCity.latitude && fav.longitude === state.currentCity.longitude) {
            if (items[i]) items[i].classList.add('active-selection');
        }
    });
}

function updateThemeBackdrop(theme) {
    document.body.className = '';
    document.body.classList.add(`theme-${theme}`);
    
    // Auto sync dark mode based on weather state (night, stormy theme triggers dark layout values)
    if (theme === 'night' || theme === 'stormy') {
        document.body.classList.add('dark-mode');
    } else {
        // Option: toggle dark-mode class based on browser preferences or time, we match light mockup by default
        document.body.classList.remove('dark-mode');
    }
}

function showLoading(visible) {
    if (visible) {
        DOM.loadingOverlay.classList.add('active');
    } else {
        DOM.loadingOverlay.classList.remove('active');
    }
}

function showErrorPanel(visible, title = '', msg = '') {
    if (visible) {
        DOM.errorTitle.textContent = title;
        DOM.errorMsg.textContent = msg;
        DOM.errorContainer.style.display = 'flex';
        DOM.rightWeatherContent.style.display = 'none';
    } else {
        DOM.errorContainer.style.display = 'none';
    }
}

// --- Visual Toast Notifications ---
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    toast.innerHTML = `
        <span class="toast-msg">${message}</span>
        <button class="toast-close" aria-label="Close message">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
        </button>
    `;
    
    toast.querySelector('.toast-close').addEventListener('click', () => {
        toast.classList.add('toast-fade-out');
        toast.addEventListener('animationend', () => toast.remove());
    });
    
    DOM.toastContainer.appendChild(toast);
    
    setTimeout(() => {
        if (toast.parentNode) {
            toast.classList.add('toast-fade-out');
            toast.addEventListener('animationend', () => toast.remove());
        }
    }, 4000);
}

// --- Helper Maps & Parsers ---
function decodeWeatherCode(code, isDay) {
    const match = WEATHER_CODES[code];
    if (!match) return { desc: 'Cloudy', theme: 'cloudy' };
    const active = (isDay === 0 && match.nightTheme) ? match.nightTheme : match.theme;
    return { desc: match.desc, theme: active };
}

function getWindDirectionName(deg) {
    if (deg >= 337.5 || deg < 22.5) return 'N';
    if (deg >= 22.5 && deg < 67.5) return 'NE';
    if (deg >= 67.5 && deg < 112.5) return 'E';
    if (deg >= 112.5 && deg < 157.5) return 'SE';
    if (deg >= 157.5 && deg < 202.5) return 'S';
    if (deg >= 202.5 && deg < 247.5) return 'SW';
    if (deg >= 247.5 && deg < 292.5) return 'W';
    if (deg >= 292.5 && deg < 337.5) return 'NW';
    return 'N';
}

function formatDate(rawTime) {
    const d = new Date(rawTime);
    return d.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric'
    });
}

// --- SVG WEATHER ICONS TEMPLATES ---
function getWeatherSVG(theme, isDay) {
    switch (theme) {
        case 'sunny':
            return `
                <svg viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2">
                    <circle cx="12" cy="12" r="5" fill="#fef08a" fill-opacity="0.3"></circle>
                    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.07l1.42-1.42M18.36 5.64l1.42-1.42"></path>
                </svg>
            `;
        case 'night':
            return `
                <svg viewBox="0 0 24 24" fill="none" stroke="#818cf8" stroke-width="2">
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" fill="#c7d2fe" fill-opacity="0.25"></path>
                </svg>
            `;
        case 'cloudy':
            return `
                <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2">
                    <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25" fill="#e2e8f0" fill-opacity="0.2"></path>
                </svg>
            `;
        case 'rainy':
            return `
                <svg viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2">
                    <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25" fill="#bae6fd" fill-opacity="0.15"></path>
                    <path d="M8 19v2M12 20v2M16 19v2" stroke-linecap="round"></path>
                </svg>
            `;
        case 'snowy':
            return `
                <svg viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="2">
                    <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25" fill="#f0f9ff" fill-opacity="0.15"></path>
                    <circle cx="8" cy="20" r="1" fill="currentColor"></circle>
                    <circle cx="12" cy="19" r="1" fill="currentColor"></circle>
                    <circle cx="16" cy="20" r="1" fill="currentColor"></circle>
                </svg>
            `;
        case 'stormy':
            return `
                <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" stroke-width="2">
                    <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"></path>
                    <path d="M13 14h-3l2-5H9l4-5v4h3l-4 6Z" fill="#fbbf24" stroke="#fbbf24" stroke-width="1"></path>
                </svg>
            `;
        case 'foggy':
            return `
                <svg viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" stroke-width="2">
                    <line x1="3" y1="12" x2="21" y2="12"></line>
                    <line x1="5" y1="16" x2="19" y2="16"></line>
                    <line x1="7" y1="8" x2="17" y2="8"></line>
                </svg>
            `;
        default:
            return `
                <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                </svg>
            `;
    }
}

// --- VECTOR SILHOUETTE SKYLINE GRAPHIC SVG GENERATOR (Premium visual) ---
function getSkylineSilhouetteSVG(theme, isDay) {
    let fillBuildingColor = 'rgba(255, 255, 255, 0.12)';
    let skyElement = '';

    // Custom coloring / sky shapes depending on weather theme
    if (theme === 'sunny') {
        skyElement = `
            <!-- Large glowing sun -->
            <circle cx="80" cy="80" r="30" fill="#fbbf24" opacity="0.8" class="sun-glow"></circle>
            <circle cx="80" cy="80" r="45" fill="#fef08a" opacity="0.25"></circle>
        `;
    } else if (theme === 'night') {
        fillBuildingColor = 'rgba(255, 255, 255, 0.08)';
        skyElement = `
            <!-- Crescent Moon & stars -->
            <path d="M60 40a20 20 0 0 0 30 17 20 20 0 1 1-30-17Z" fill="#c7d2fe" opacity="0.9"></path>
            <circle cx="150" cy="50" r="1.5" fill="#fff" opacity="0.7"></circle>
            <circle cx="280" cy="70" r="1.2" fill="#fff" opacity="0.8"></circle>
            <circle cx="210" cy="30" r="1.5" fill="#fff" opacity="0.5"></circle>
        `;
    } else if (theme === 'cloudy' || theme === 'foggy') {
        skyElement = `
            <!-- Overlapping clouds -->
            <path d="M30 110a12 12 0 0 1 20-5 18 18 0 0 1 32-4 15 15 0 0 1 12 19H30Z" fill="rgba(255,255,255,0.18)"></path>
            <path d="M220 90a15 15 0 0 1 26-6 22 22 0 0 1 38-4 18 18 0 0 1 14 24H220Z" fill="rgba(255,255,255,0.15)"></path>
        `;
    } else if (theme === 'rainy' || theme === 'stormy') {
        skyElement = `
            <!-- Rain clouds and dropping strokes -->
            <path d="M80 80a15 15 0 0 1 26-6 22 22 0 0 1 38-4 18 18 0 0 1 14 24H80Z" fill="rgba(255,255,255,0.15)"></path>
            <!-- rain lines -->
            <line x1="50" y1="120" x2="40" y2="150" stroke="rgba(255,255,255,0.15)" stroke-width="1"></line>
            <line x1="120" y1="110" x2="110" y2="140" stroke="rgba(255,255,255,0.15)" stroke-width="1"></line>
            <line x1="200" y1="110" x2="190" y2="140" stroke="rgba(255,255,255,0.15)" stroke-width="1"></line>
            <line x1="280" y1="120" x2="270" y2="150" stroke="rgba(255,255,255,0.15)" stroke-width="1"></line>
        `;
    } else if (theme === 'snowy') {
        skyElement = `
            <!-- Fluffy white snow clouds -->
            <path d="M80 80a15 15 0 0 1 26-6 22 22 0 0 1 38-4 18 18 0 0 1 14 24H80Z" fill="rgba(255,255,255,0.2)"></path>
            <circle cx="60" cy="115" r="2.5" fill="#fff" opacity="0.75"></circle>
            <circle cx="130" cy="130" r="2.0" fill="#fff" opacity="0.8"></circle>
            <circle cx="210" cy="115" r="2.5" fill="#fff" opacity="0.6"></circle>
        `;
    }

    return `
        <svg viewBox="0 0 320 240" fill="none" preserveAspectRatio="none" style="width: 100%; height: 100%;">
            ${skyElement}
            
            <!-- Midground Skyline Silhouette -->
            <rect x="20" y="160" width="35" height="90" fill="${fillBuildingColor}" opacity="0.8"></rect>
            <rect x="50" y="140" width="40" height="110" fill="${fillBuildingColor}" opacity="0.8"></rect>
            <rect x="85" y="170" width="30" height="80" fill="${fillBuildingColor}" opacity="0.8"></rect>
            
            <!-- Foreground Skyline Silhouette (with details, antenna tower) -->
            <!-- Empire State / Tower shape -->
            <path d="M125 240 L125 150 L135 150 L135 120 L137 120 L137 90 L138 90 L138 60 L139 60 L139 90 L140 90 L140 120 L142 120 L142 150 L152 150 L152 240 Z" fill="${fillBuildingColor}"></path>
            <rect x="155" y="130" width="45" height="120" fill="${fillBuildingColor}"></rect>
            <rect x="205" y="155" width="38" height="95" fill="${fillBuildingColor}"></rect>
            <rect x="238" y="175" width="30" height="75" fill="${fillBuildingColor}"></rect>
            <rect x="260" y="145" width="42" height="105" fill="${fillBuildingColor}"></rect>
            
            <!-- Window lighting dots (simulated) -->
            <circle cx="165" cy="150" r="1" fill="#fff" opacity="0.4"></circle>
            <circle cx="175" cy="150" r="1" fill="#fff" opacity="0.4"></circle>
            <circle cx="165" cy="165" r="1" fill="#fff" opacity="0.4"></circle>
            <circle cx="175" cy="165" r="1" fill="#fff" opacity="0.4"></circle>
            <circle cx="165" cy="180" r="1" fill="#fff" opacity="0.4"></circle>
            <circle cx="175" cy="180" r="1" fill="#fff" opacity="0.4"></circle>
            
            <circle cx="215" cy="170" r="1" fill="#fff" opacity="0.3"></circle>
            <circle cx="225" cy="170" r="1" fill="#fff" opacity="0.3"></circle>
            <circle cx="215" cy="185" r="1" fill="#fff" opacity="0.3"></circle>
            <circle cx="225" cy="185" r="1" fill="#fff" opacity="0.3"></circle>
            
            <circle cx="270" cy="160" r="1" fill="#fff" opacity="0.4"></circle>
            <circle cx="280" cy="160" r="1" fill="#fff" opacity="0.4"></circle>
            <circle cx="270" cy="175" r="1" fill="#fff" opacity="0.4"></circle>
            <circle cx="280" cy="175" r="1" fill="#fff" opacity="0.4"></circle>
        </svg>
    `;
}
