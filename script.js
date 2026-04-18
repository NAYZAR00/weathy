const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const citySuggestionsEl = document.getElementById("citySuggestions");

const cityNameEl = document.getElementById("cityName");
const weatherIconEl = document.getElementById("weatherIcon");
const temperatureEl = document.getElementById("temperature");
const summaryEl = document.getElementById("summary");
const windEl = document.getElementById("wind");
const todayMinEl = document.getElementById("todayMin");
const todayMaxEl = document.getElementById("todayMax");
const updatedAtEl = document.getElementById("updatedAt");
const forecastListEl = document.getElementById("forecastList");

const apiKey = "p9a1to8wjqj32bwpium4n0v7pbpdbmlubijodq35";
let suggestionTimer = null;

searchBtn.addEventListener("click", () => {
  const city = cityInput.value.trim();
  if (!city) {
    alert("Enter city name");
    return;
  }
  getWeather(city);
});

cityInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    hideSuggestions();
    searchBtn.click();
  }
  if (event.key === "Escape") {
    hideSuggestions();
  }
});

cityInput.addEventListener("input", () => {
  const query = cityInput.value.trim();

  if (suggestionTimer) {
    clearTimeout(suggestionTimer);
  }

  if (query.length < 1) {
    hideSuggestions();
    return;
  }

  suggestionTimer = setTimeout(() => {
    fetchSuggestions(query);
  }, 250);
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".search-card")) {
    hideSuggestions();
  }
});

function weatherIcon(condition) {
  const value = String(condition || "").toLowerCase();

  if (value.includes("thunder")) return "⛈";
  if (value.includes("snow")) return "❄";
  if (value.includes("rain") || value.includes("shower")) return "🌧";
  if (value.includes("fog") || value.includes("mist")) return "🌫";
  if (value.includes("mostly_sunny") || value.includes("partly_sunny")) return "⛅";
  if (value.includes("sunny") || value.includes("clear")) return "☀";
  if (value.includes("cloud") || value.includes("overcast")) return "☁";

  return "☁";
}

function dayName(dateString) {
  return new Date(`${dateString}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short"
  });
}

function renderForecast(dailyData) {
  const list = dailyData.slice(0, 10);
  const mins = list.map((d) => Number(d.all_day.temperature_min));
  const maxs = list.map((d) => Number(d.all_day.temperature_max));

  const globalMin = Math.min(...mins);
  const globalMax = Math.max(...maxs);
  const spread = Math.max(globalMax - globalMin, 1);

  forecastListEl.innerHTML = "";

  list.forEach((day) => {
    const min = Number(day.all_day.temperature_min);
    const max = Number(day.all_day.temperature_max);
    const left = ((min - globalMin) / spread) * 100;
    const width = ((max - min) / spread) * 100;

    const row = document.createElement("article");
    row.className = "forecast-row";
    row.innerHTML = `
      <div class="day-cell">
        <span class="day-name">${dayName(day.day)}</span>
        <span class="day-icon">${weatherIcon(day.weather)}</span>
      </div>
      <div class="forecast-body">
        <div class="forecast-topline"><span>${day.summary}</span><span>${Math.round(max)}° / ${Math.round(min)}°</span></div>
        <div class="range-track"><span class="range-fill" style="--left: ${left.toFixed(1)}%; --width: ${Math.max(width, 8).toFixed(1)}%;"></span></div>
      </div>
    `;
    forecastListEl.appendChild(row);
  });
}

function clearWeatherData() {
  cityNameEl.textContent = "--";
  summaryEl.textContent = "Searching...";
  temperatureEl.textContent = "--";
  weatherIconEl.textContent = "☁";
  windEl.textContent = "--";
  todayMinEl.textContent = "--";
  todayMaxEl.textContent = "--";
  updatedAtEl.textContent = "Updated --:--";
  forecastListEl.innerHTML = "";
}

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP error ${response.status}`);
  }

  return response.json();
}

async function resolvePlace(city) {
  const lookupUrl = `https://www.meteosource.com/api/v1/free/find_places?text=${encodeURIComponent(city)}&language=en&key=${apiKey}`;
  const places = await fetchJson(lookupUrl);

  if (!Array.isArray(places) || places.length === 0) {
    throw new Error("No matching place found");
  }

  const settlement = places.find((place) => place.type === "settlement");
  const bestMatch = settlement || places[0];
  return {
    placeId: bestMatch.place_id,
    label: bestMatch.name
  };
}

function hideSuggestions() {
  citySuggestionsEl.innerHTML = "";
  citySuggestionsEl.classList.remove("open");
}

async function fetchSuggestions(query) {
  try {
    const lookupUrl = `https://www.meteosource.com/api/v1/free/find_places?text=${encodeURIComponent(query)}&language=en&key=${apiKey}`;
    const places = await fetchJson(lookupUrl);

    if (!Array.isArray(places) || places.length === 0) {
      hideSuggestions();
      return;
    }

    const topPlaces = places
      .filter((place) => place && place.name)
      .slice(0, 8);

    if (topPlaces.length === 0) {
      hideSuggestions();
      return;
    }

    citySuggestionsEl.innerHTML = topPlaces
      .map((place) => `<button type="button" class="suggestion-item" data-city="${place.name}">${place.name}, ${place.country || ""}</button>`)
      .join("");

    citySuggestionsEl.classList.add("open");

    citySuggestionsEl.querySelectorAll(".suggestion-item").forEach((button) => {
      button.addEventListener("click", () => {
        cityInput.value = button.dataset.city;
        hideSuggestions();
        getWeather(button.dataset.city);
      });
    });
  } catch (error) {
    hideSuggestions();
    console.error("Suggestion error", error);
  }
}

async function getWeather(city) {
  searchBtn.disabled = true;
  searchBtn.textContent = "Loading";
  clearWeatherData();

  try {
    const place = await resolvePlace(city);
    const weatherUrl = `https://www.meteosource.com/api/v1/free/point?place_id=${encodeURIComponent(place.placeId)}&sections=all&timezone=UTC&language=en&units=metric&key=${apiKey}`;
    const data = await fetchJson(weatherUrl);

    cityNameEl.textContent = place.label;
    summaryEl.textContent = data.current.summary;
    temperatureEl.textContent = Math.round(data.current.temperature);
    weatherIconEl.textContent = weatherIcon(data.current.icon);
    windEl.textContent = `${data.current.wind.speed} m/s`;

    const today = data.daily.data[0];
    todayMinEl.textContent = `${Math.round(today.all_day.temperature_min)}°`;
    todayMaxEl.textContent = `${Math.round(today.all_day.temperature_max)}°`;

    updatedAtEl.textContent = `Updated ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;

    renderForecast(data.daily.data);
    hideSuggestions();
  } catch (err) {
    clearWeatherData();
    summaryEl.textContent = "No data found";
    alert("City not found or API error");
    console.error(err);
  } finally {
    searchBtn.disabled = false;
    searchBtn.textContent = "Search";
  }
}

getWeather("Taunggyi");
