import axios from 'axios';

// Point directly to your running Laravel backend
const API = axios.create({
    baseURL: 'http://localhost:8000/api',
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    }
});

export const getDevCompassRankings = async () => {
    try {
        const response = await API.get('/rankings');
        return response.data.data; // Returns the ranked array of countries
    } catch (error) {
        console.error("Error fetching DevCompass rankings:", error);
        throw error;
    }
};