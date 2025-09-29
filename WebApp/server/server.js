const express = require('express');
const cors = require('cors');
const app = express();
const port = 3001;

// Allow cross-origin requests from the React development server (default: 3000)
// This is essential so the frontend can fetch data from this server.
app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

// --- Simulated Data Generation ---

// Helper function to get a random integer
const getRandomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
// Helper function to get a random float with one decimal place
const getRandomFloat = (min, max) => parseFloat((Math.random() * (max - min) + min).toFixed(1));

/**
 * Generates simulated time series data for the 24h trend chart.
 */
const generateTrendData = () => {
    const data = [];
    for (let i = 0; i < 24; i++) {
        data.push({
            // Format time as HH:00
            time: `${i < 10 ? '0' : ''}${i}:00`,
            detections: getRandomInt(500, 2000), // Particle count
            size: parseFloat(getRandomFloat(30, 80)), // Average size (µm)
        });
    }
    return data;
};

/**
 * Generates simulated data for the particle size distribution chart.
 */
const generateDistributionData = () => [
    { name: '< 20µm', value: getRandomInt(100, 300) },
    { name: '20-50µm', value: getRandomInt(350, 600) },
    { name: '50-100µm', value: getRandomInt(150, 400) },
    { name: '> 100µm', value: getRandomInt(50, 150) },
];

/**
 * Generates the complete initial state payload for the dashboard.
 */
const generateInitialState = () => ({
    stats: {
        particleCount: getRandomInt(1000, 3000),
        confidenceScore: getRandomFloat(95, 99.9),
        avgParticleSize: getRandomFloat(40, 60), // µm
        detectionRate: getRandomFloat(5, 10), // particles/L
    },
    waterQuality: {
        ph: getRandomFloat(6.8, 7.8),
        tds: getRandomInt(150, 250), // ppm
        temperature: getRandomFloat(20, 28), // °C
        turbidity: getRandomFloat(1.0, 5.5), // NTU
    },
    trendData: generateTrendData(),
    distributionData: generateDistributionData(),
});

// --- API Endpoint ---

// Endpoint that the React app calls to get all initial dashboard data
app.get('/api/dashboard-data', (req, res) => {
    // Generate a fresh set of data every time this endpoint is hit
    const data = generateInitialState();
    console.log(`[${new Date().toLocaleTimeString()}] API call received. Sending ${data.stats.particleCount} particles.`);
    res.json(data);
});

// --- Server Start ---

app.listen(port, () => {
    console.log(`Microplastics Dashboard API listening at http://localhost:${port}`);
});
