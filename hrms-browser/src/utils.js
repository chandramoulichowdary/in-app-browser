export const formatTime = (seconds) => {
    if (!seconds) return "-";
    if (seconds < 60) return `${seconds}s`;
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
};

// Known domains that usually block iframes
// Known domains that usually block iframes
const BLOCKED_DOMAINS = [
    'google.com',
    'google.co', // Catches google.co.in, google.co.uk, etc.
    'www.google.com',
    'youtube.com',
    'facebook.com',
    'twitter.com',
    'x.com',
    'instagram.com',
    'linkedin.com',
    'github.com',
    'stackoverflow.com'
];

export const isLikelyBlocked = (url) => {
    try {
        const hostname = new URL(url).hostname.toLowerCase();
        // Check if hostname includes any of the blocked domains
        return BLOCKED_DOMAINS.some(domain => hostname.includes(domain));
    } catch (e) {
        return false;
    }
};

export const normalizeUrl = (input) => {
    if (!input) return "";
    let text = input.trim();

    // 1. Check if it looks like a domain name
    // Regex: start with optional http/s, then alphanumeric+dots+alphanumeric, then TLD (2-6 chars), then optional path/query
    // We want to be careful not to catch "googlle" as a domain. "googlle" has no dot.
    // "google.com" has a dot. "code.org" has a dot.
    // "localhost:3000" has a colon.

    const hasDomainStructure = /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(:\d+)?(\/.*)?$/.test(text);
    const isLocalhost = /^(https?:\/\/)?localhost(:\d+)?(\/.*)?$/.test(text);
    const isIP = /^(https?:\/\/)?\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?(\/.*)?$/.test(text);

    if (hasDomainStructure || isLocalhost || isIP) {
        // It's a URL
        if (!/^https?:\/\//i.test(text)) {
            return `https://${text}`;
        }
        return text;
    }

    // 2. If not a URL, treat as Search Query
    // Encode the query
    return `https://www.google.com/search?q=${encodeURIComponent(text)}`;
};

export const isValidUrl = (string) => {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
};
