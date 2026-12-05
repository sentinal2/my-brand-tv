/* Weather from Open-Meteo: free, no key, no account. Cached for 20 minutes so the TV asks rarely,
   and the last forecast keeps showing if the internet drops. */
(function (root) {
  "use strict";
  var KEY = "mbtv.wx";
  var CODES = {
    0: ["Clear", "sun"], 1: ["Mostly clear", "sun"], 2: ["Partly cloudy", "partly"], 3: ["Cloudy", "cloud"],
    45: ["Fog", "fog"], 48: ["Fog", "fog"], 51: ["Light drizzle", "rain"], 53: ["Drizzle", "rain"], 55: ["Drizzle", "rain"],
    56: ["Freezing drizzle", "rain"], 57: ["Freezing drizzle", "rain"], 61: ["Light rain", "rain"], 63: ["Rain", "rain"],
    65: ["Heavy rain", "rain"], 66: ["Freezing rain", "rain"], 67: ["Freezing rain", "rain"], 71: ["Light snow", "snow"],
    73: ["Snow", "snow"], 75: ["Heavy snow", "snow"], 77: ["Snow grains", "snow"], 80: ["Showers", "rain"], 81: ["Showers", "rain"],
    82: ["Heavy showers", "rain"], 85: ["Snow showers", "snow"], 86: ["Snow showers", "snow"], 95: ["Thunderstorm", "storm"],
    96: ["Thunderstorm", "storm"], 99: ["Thunderstorm", "storm"]
  };
  var ICONS = {
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    partly: '<path d="M8.5 4.5v1.3M3.8 9.2h1.3M5.2 5.9l.9.9M12 6.4a3.6 3.6 0 0 0-6.3 3"/><path d="M8 19a3.5 3.5 0 0 1-.5-7 5 5 0 0 1 9.6 1.4A2.8 2.8 0 0 1 17 19z"/>',
    cloud: '<path d="M7 18.5a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 17 18.5z"/>',
    fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
    rain: '<path d="M7 15a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 17 15z"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5"/>',
    snow: '<path d="M7 14a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 17 14z"/><path d="M8 18h.01M12 19.5h.01M16 18h.01M10 21h.01M14 21h.01"/>',
    storm: '<path d="M7 15a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 17 15z"/><path d="M12.5 14l-2 3.5h3l-2 3.5"/>'
  };
  function describe(code, isDay) {
    var c = CODES[code] || ["", "cloud"], icon = c[1];
    if (!isDay && (icon === "sun" || icon === "partly")) icon = "moon";
    return { text: c[0], icon: icon };
  }
  function icon(name) { return '<svg class="wxi" viewBox="0 0 24 24">' + (ICONS[name] || ICONS.cloud) + "</svg>"; }

  function getJSON(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }
  function search(q) {
    return getJSON("https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=" + encodeURIComponent(q))
      .then(function (d) {
        return (d.results || []).map(function (r) {
          return { name: r.name, country: r.country_code || "", region: r.admin1 || "", lat: Math.round(r.latitude * 1000) / 1000, lon: Math.round(r.longitude * 1000) / 1000 };
        });
      });
  }
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }

  // city: {lat, lon}; units: "c" | "f"
  function forecast(city, units, force) {
    if (!city) return Promise.resolve(null);
    var id = city.lat + "," + city.lon + "," + units, hit = read();
    if (!force && hit && hit.id === id && Date.now() - hit.at < 20 * 60000) return Promise.resolve(hit.data);
    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + city.lat + "&longitude=" + city.lon +
      "&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,relative_humidity_2m" +
      "&hourly=temperature_2m,weather_code,is_day,precipitation_probability&forecast_hours=24" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&forecast_days=6" +
      "&timezone=auto" + (units === "f" ? "&temperature_unit=fahrenheit&wind_speed_unit=mph" : "");
    return getJSON(url).then(function (d) {
      write({ id: id, at: Date.now(), data: d });
      return d;
    }).catch(function () { return hit && hit.id === id ? hit.data : null; });
  }
  // true when the sun is down at the city (falls back to the clock)
  function isNight(d) {
    if (d && d.current && typeof d.current.is_day === "number") return d.current.is_day === 0;
    var h = new Date().getHours();
    return h >= 21 || h < 7;
  }
  root.Weather = { search: search, forecast: forecast, describe: describe, icon: icon, isNight: isNight };
})(window);
