// This is a simple weather app that shows weather for cities
// It uses Open-Meteo API for weather data and geocoding
// The app has search with suggestions and shows popular cities

// Get HTML elements we need to work with
const cityInput = document.getElementById('cityInput');
const searchButton = document.getElementById('searchButton');
const weatherCard = document.getElementById('weatherCard');
const cityName = document.getElementById('cityName');
const temperature = document.getElementById('temperature');
const condition = document.getElementById('condition');
const wind = document.getElementById('wind');
const details = document.getElementById('details');
const message = document.getElementById('message');
const popularList = document.getElementById('popularList');
const suggestionList = document.getElementById('suggestionList');

// List of popular cities to show at start
const popularCities = ['Paris', 'London', 'Tokyo', 'New York', 'Berlin', 'Rome', 'Lisbon', 'Madrid'];

// Variables to track suggestions and selected places
let suggestionPlaces = []; // Stores city suggestions from API
let selectedPlace = null; // Remembers the city user clicked on
let activeSuggestionIndex = -1; // Which suggestion is highlighted with keyboard
let suggestionTimer = null; // Timer to delay API calls while typing

// Weather codes from Open-Meteo API converted to readable text
const weatherCodes = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Heavy freezing rain',
  71: 'Snow fall',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Rain showers',
  81: 'Strong rain showers',
  82: 'Violent rain showers',
  85: 'Snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with heavy hail'
};

// Show a message to the user (like "Searching..." or error messages)
function setMessage(text) {
  message.textContent = text;
}

// Display weather information on the page
function showWeather(weather, title) {
  cityName.textContent = title;
  temperature.textContent = `${weather.temperature}°C`;
  condition.textContent = weatherCodes[weather.weathercode] || 'Unknown';
  wind.textContent = `${weather.windspeed} km/h`;
  details.textContent = `Wind direction ${weather.winddirection}°. Data time: ${weather.time}`;
  weatherCard.classList.remove('hidden');
  setMessage('');
}

// Main function to search for weather by city name
async function searchWeather(cityText) {
  if (!cityText) {
    setMessage('Please enter a city name.');
    weatherCard.classList.add('hidden');
    return;
  }

  setMessage('Searching...');
  suggestionList.classList.add('hidden');
  weatherCard.classList.add('hidden');

  try {
    // If user clicked a suggestion before, use that exact place
    if (selectedPlace && cityText === getPlaceLabel(selectedPlace)) {
      await loadWeatherForPlace(selectedPlace);
      return;
    }

    // Otherwise, find the city by name
    const place = await findCityByName(cityText);
    if (!place) {
      setMessage('City not found. Try another name.');
      return;
    }

    await loadWeatherForPlace(place);
  } catch (error) {
    console.error(error);
    setMessage('Unable to load weather data. Check your internet connection.');
  }
}

// Get weather for a specific place (city with coordinates)
async function loadWeatherForPlace(place) {
  const weather = await getWeather(place.latitude, place.longitude);
  if (!weather) {
    setMessage('Weather information is unavailable for this city.');
    return;
  }

  showWeather(weather, getPlaceLabel(place));
}

// Find a city by name using geocoding API
async function findCityByName(cityText) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityText)}&count=1`;
  const response = await fetch(url);
  const data = await response.json();
  return data.results && data.results[0];
}

// Get weather data for specific coordinates
async function getWeather(latitude, longitude) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&timezone=auto`;
  const response = await fetch(url);
  const data = await response.json();
  return data.current_weather;
}

// Load and display weather for popular cities at startup
async function loadPopularCities() {
  popularList.innerHTML = '';
  for (const city of popularCities) {
    const place = await findCityByName(city);
    if (!place) continue;

    const weather = await getWeather(place.latitude, place.longitude);
    if (!weather) continue;

    const card = document.createElement('article');
    card.className = 'popular-card';
    card.innerHTML = `
      <span class="small">${place.name}, ${place.country}</span>
      <strong>${weather.temperature}°C</strong>
      <span class="small">${weatherCodes[weather.weathercode] || 'Unknown'}</span>
    `;
    popularList.appendChild(card);
  }
}

// Create a readable label for a place (city, region, country)
function getPlaceLabel(place) {
  const region = place.admin1 ? `, ${place.admin1}` : '';
  return `${place.name}${region}, ${place.country}`;
}

// Get city suggestions from API as user types
async function fetchCitySuggestions(query) {
  if (!query) return [];

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=en`;
    const response = await fetch(url);
    const data = await response.json();
    return data.results || [];
  } catch {
    return [];
  }
}

// Highlight matching text in suggestions (makes search term bold)
function highlightMatch(text, query) {
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const index = lowerText.indexOf(lowerQuery);
  if (index === -1) return text;

  const before = text.slice(0, index);
  const match = text.slice(index, index + query.length);
  const after = text.slice(index + query.length);
  return `${before}<strong>${match}</strong>${after}`;
}

// Show suggestions dropdown as user types
async function showSuggestions(value) {
  const query = value.trim();
  if (!query) {
    suggestionList.classList.add('hidden');
    suggestionList.innerHTML = '';
    suggestionPlaces = [];
    activeSuggestionIndex = -1;
    return;
  }

  suggestionPlaces = await fetchCitySuggestions(query);
  if (suggestionPlaces.length === 0) {
    suggestionList.classList.add('hidden');
    suggestionList.innerHTML = '';
    activeSuggestionIndex = -1;
    return;
  }

  const html = suggestionPlaces.slice(0, 6).map((place, index) => {
    const label = getPlaceLabel(place);
    return `<li data-index="${index}">${highlightMatch(label, query)}</li>`;
  });

  suggestionList.innerHTML = html.join('');
  suggestionList.classList.remove('hidden');
  activeSuggestionIndex = -1;
}

// Handle keyboard navigation in suggestions (up/down arrows)
function updateActiveSuggestion(direction) {
  const items = Array.from(suggestionList.querySelectorAll('li'));
  if (!items.length) return;

  if (direction === 'down') {
    activeSuggestionIndex = Math.min(activeSuggestionIndex + 1, items.length - 1);
  } else if (direction === 'up') {
    activeSuggestionIndex = Math.max(activeSuggestionIndex - 1, 0);
  }

  items.forEach((item, index) => {
    item.classList.toggle('active', index === activeSuggestionIndex);
  });

  if (activeSuggestionIndex >= 0) {
    const place = suggestionPlaces[activeSuggestionIndex];
    cityInput.value = getPlaceLabel(place);
  }
}

// Handle when user clicks on a suggestion
function selectSuggestion(item) {
  const index = Number(item.dataset.index);
  const place = suggestionPlaces[index];
  if (!place) return;

  selectedPlace = place;
  cityInput.value = getPlaceLabel(place);
  suggestionList.classList.add('hidden');
  loadWeatherForPlace(place);
}

// Event listeners for user interactions

// When user clicks search button
searchButton.addEventListener('click', () => {
  searchWeather(cityInput.value.trim());
});

// When user types in search box (with delay to avoid too many API calls)
cityInput.addEventListener('input', (event) => {
  selectedPlace = null; // Clear previous selection when typing
  clearTimeout(suggestionTimer);
  suggestionTimer = setTimeout(() => showSuggestions(event.target.value), 240);
});

// Handle keyboard in search box
cityInput.addEventListener('keydown', (event) => {
  if (suggestionList.classList.contains('hidden')) return;

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    updateActiveSuggestion('down');
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    updateActiveSuggestion('up');
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const items = Array.from(suggestionList.querySelectorAll('li'));
    if (activeSuggestionIndex >= 0 && items[activeSuggestionIndex]) {
      selectSuggestion(items[activeSuggestionIndex]);
    } else {
      searchWeather(cityInput.value.trim());
    }
  } else if (event.key === 'Escape') {
    suggestionList.classList.add('hidden');
  }
});

// Hide suggestions when clicking outside
cityInput.addEventListener('blur', () => {
  setTimeout(() => {
    if (!document.activeElement || !suggestionList.contains(document.activeElement)) {
      suggestionList.classList.add('hidden');
    }
  }, 100);
});

// Handle Enter key when suggestions are hidden
cityInput.addEventListener('keyup', (event) => {
  if (event.key === 'Enter' && suggestionList.classList.contains('hidden')) {
    searchWeather(cityInput.value.trim());
  }
});

// When user clicks on a suggestion in dropdown
suggestionList.addEventListener('mousedown', (event) => {
  const item = event.target.closest('li');
  if (!item) return;
  event.preventDefault();
  selectSuggestion(item);
});

// Load popular cities when page starts
loadPopularCities();

