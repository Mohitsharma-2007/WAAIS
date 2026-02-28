import ytSearch from 'yt-search';
import axios from 'axios';
import * as cheerio from 'cheerio';
import googleIt from 'google-it';
import Parser from 'rss-parser';

const rssParser = new Parser();

export const webDeclarations = [
    {
        name: "search_web",
        description: "Search the internet using Google to find general information. Use specific terms for better results.",
        parameters: {
            type: "object",
            properties: {
                query: { type: "string", description: "The search query." }
            },
            required: ["query"]
        }
    },
    {
        name: "get_news",
        description: "Search Google News for real-time up-to-date journalism on specific topics (e.g., 'AI Summit India'). EXTREMELY reliable for recent events.",
        parameters: {
            type: "object",
            properties: {
                query: { type: "string", description: "The news topic to search for." }
            },
            required: ["query"]
        }
    },
    {
        name: "search_wikipedia",
        description: "Search Wikipedia for factual, encyclopedic information.",
        parameters: {
            type: "object",
            properties: {
                query: { type: "string", description: "The subject to look up." }
            },
            required: ["query"]
        }
    },
    {
        name: "fetch_webpage",
        description: "Extract raw text from a specific URL if you need to read a full article or webpage.",
        parameters: {
            type: "object",
            properties: {
                url: { type: "string", description: "The URL of the webpage to fetch." }
            },
            required: ["url"]
        }
    },
    {
        name: "get_weather",
        description: "Get the current weather and short forecast for a specific location.",
        parameters: {
            type: "object",
            properties: {
                location: { type: "string", description: "The city or location name (e.g., 'Tokyo', 'New York')." }
            },
            required: ["location"]
        }
    },
    {
        name: "search_youtube",
        description: "Search YouTube for videos and get their links/titles.",
        parameters: {
            type: "object",
            properties: {
                query: { type: "string", description: "The YouTube search query." }
            },
            required: ["query"]
        }
    }
];

export async function searchWeb(query) {
    try {
        const results = await googleIt({ query, disableConsole: true });
        if (!results || results.length === 0) {
            return { error: "No results found. Try a different query." };
        }
        return { results: results.slice(0, 5) };
    } catch (error) {
        console.error("Google Search failed:", error.message);
        return { error: `Search failed: ${error.message}` };
    }
}

export async function getNews(query) {
    try {
        const feed = await rssParser.parseURL(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`);
        if (!feed.items || feed.items.length === 0) {
            return { error: "No news articles found for this topic." };
        }
        return {
            topic: query,
            articles: feed.items.slice(0, 5).map(item => ({
                title: item.title,
                link: item.link,
                published: item.pubDate,
                source: item.source
            }))
        };
    } catch (error) {
        console.error("News Search failed:", error.message);
        return { error: `News search failed: ${error.message}` };
    }
}

export async function searchWikipedia(query) {
    try {
        const { data } = await axios.get(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&utf8=&format=json`);
        if (!data.query || !data.query.search || data.query.search.length === 0) {
            return { error: "No Wikipedia articles found." };
        }
        return {
            results: data.query.search.slice(0, 3).map(res => ({
                title: res.title,
                snippet: res.snippet.replace(/<\/?[^>]+(>|$)/g, ""), // strip HTML
                url: `https://en.wikipedia.org/?curid=${res.pageid}`
            }))
        };
    } catch (error) {
        console.error("Wikipedia Search failed:", error.message);
        return { error: `Wikipedia search failed: ${error.message}` };
    }
}

export async function fetchWebpage(url) {
    try {
        const { data } = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            timeout: 10000
        });
        const $ = cheerio.load(data);
        $('script, style, nav, header, footer, iframe, noscript').remove();
        let text = $('body').text().replace(/\s+/g, ' ').trim();
        if (text.length > 4000) {
            text = text.slice(0, 4000) + '... (truncated)';
        }
        return { content: text };
    } catch (error) {
        console.error(`Failed to fetch ${url}:`, error);
        return { error: `Failed to fetch webpage: ${error.message}` };
    }
}

export async function getWeather(location) {
    try {
        // First get coordinates for the location
        const geoRes = await axios.get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=en&format=json`);
        if (!geoRes.data.results || geoRes.data.results.length === 0) {
            return { error: `Could not find location: ${location}` };
        }

        const locData = geoRes.data.results[0];
        const { latitude, longitude, name, country } = locData;

        // Get weather
        const weatherRes = await axios.get(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,rain_sum,showers_sum,snowfall_sum,precipitation_hours,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant&timezone=auto`);

        return {
            location: `${name}, ${country}`,
            current: weatherRes.data.current,
            daily_forecast: weatherRes.data.daily,
            units: weatherRes.data.current_units
        };
    } catch (error) {
        console.error("Geocoding/Weather API failed:", error.message);
        return { error: `Failed to get weather: ${error.message}` };
    }
}

export async function searchYoutube(query) {
    try {
        const r = await ytSearch(query);
        const videos = r.videos.slice(0, 5);
        return {
            results: videos.map(v => ({
                title: v.title,
                url: v.url,
                duration: v.timestamp,
                views: v.views,
                author: v.author.name
            }))
        };
    } catch (error) {
        console.error("YouTube search failed:", error.message);
        return { error: `YouTube search failed: ${error.message}` };
    }
}
