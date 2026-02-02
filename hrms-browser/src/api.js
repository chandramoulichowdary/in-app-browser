const API_URL = "http://localhost:8080/api/history";

export const api = {
    API_URL,
    // Fetch all history
    getHistory: async () => {
        try {
            const res = await fetch(API_URL);
            if (!res.ok) throw new Error("Failed to fetch history");
            return await res.json();
        } catch (e) {
            console.error(e);
            return [];
        }
    },

    // Save new search
    saveSearch: async (text) => {
        try {
            const res = await fetch(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ searchText: text }),
            });
            if (!res.ok) throw new Error("Failed to save search");
            return await res.json(); // Returns the saved object with ID
        } catch (e) {
            console.error(e);
            return null;
        }
    },

    // Update duration
    updateDuration: async (id, seconds) => {
        try {
            await fetch(`${API_URL}/${id}/duration`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(seconds), // Sending Long directly as body
            });
        } catch (e) {
            console.error("Failed to update duration", e);
        }
    },

    // Delete specific history
    deleteHistory: async (id) => {
        try {
            await fetch(`${API_URL}/${id}`, {
                method: "DELETE",
            });
        } catch (e) {
            console.error(e);
        }
    },

    // Clear all
    clearAllHistory: async () => {
        try {
            await fetch(API_URL, { method: "DELETE" });
        } catch (e) {
            console.error(e);
        }
    }
};
