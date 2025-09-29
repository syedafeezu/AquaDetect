import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Atom, ShieldCheck, Maximize2, TrendingUp, Droplet, Thermometer, Waves, TestTube,
  AlertTriangle, Video, MapPin, BarChart4, CheckCircle, Clock, Loader2, Settings, Download
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from 'recharts'; // Added BarChart, Bar

// --- Configuration and Constants ---

const API_URL = 'http://localhost:3001/api/dashboard-data';

const TABS = [
  { name: 'Dashboard', icon: Atom },
  { name: 'Map View', icon: MapPin },
  { name: 'Analytics', icon: BarChart4 },
  { name: 'Live Detection', icon: Video },
  { name: 'Heatmap Analysis', icon: Maximize2 },
  { name: 'Alerts', icon: AlertTriangle },
  { name: 'Settings', icon: Settings },
];

const INITIAL_DASHBOARD_STATE = {
  stats: { particlesDetected: 0, confidenceScore: 0, avgParticleSize: 0, detectionRate: 0, changeFromLastHour: 0 },
  waterQuality: { ph: 0, tds: 0, temperature: 0, turbidity: 0 },
  trendData: [],
  distributionData: [],
};

const COLORS = ['#10b981', '#f97316', '#ef4444', '#3b82f6', '#6366f1', '#1f2937']; // Used for charts

const INITIAL_ALERTS = [
  { id: 1, message: "High microplastic concentration detected", level: "critical", location: "Adyar River Point 1", time: "2:00 am", acknowledged: false },
  { id: 2, message: "TDS levels approaching threshold", level: "warning", location: "Anna University Lake", time: "1:45 am", acknowledged: false },
  { id: 3, message: "GPS accuracy improved", level: "info", location: "Current", time: "1:30 am", acknowledged: true },
];

// --- Utility Functions for Simulation ---

const getRandomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
// IMPORTANT: This returns a STRING, which must be parsed to a number before math.
const getRandomFloat = (min, max) => (Math.random() * (max - min) + min).toFixed(2); 

const getNextSimulatedStats = (currentStats) => {
    // Use || 0 defensively
    const newCount = (currentStats.particlesDetected || 0) + getRandomInt(-10, 25);
    const percentChange = ((newCount - (currentStats.particlesDetected || 0)) / (currentStats.particlesDetected || 1)) * 100 || 0;
    
    return {
        particlesDetected: Math.max(10, newCount),
        confidenceScore: parseFloat(Math.min(99.9, (currentStats.confidenceScore || 0) + parseFloat(getRandomFloat(-0.1, 0.1))).toFixed(1)),
        avgParticleSize: parseFloat(Math.max(1.5, (currentStats.avgParticleSize || 0) + parseFloat(getRandomFloat(-0.1, 0.1))).toFixed(1)),
        detectionRate: parseFloat(Math.max(5, (currentStats.detectionRate || 0) + parseFloat(getRandomFloat(-0.5, 0.5))).toFixed(1)),
        changeFromLastHour: parseFloat(percentChange.toFixed(1)),
    };
};

const getWaterQualityStatus = (key, val) => {
    switch (key) {
      case 'ph':
        if (val < 6.5 || val > 8.5) return { color: 'text-red-500', status: 'Critical' };
        if (val < 7.0 || val > 8.0) return { color: 'text-orange-500', status: 'Warning' };
        return { color: 'text-green-500', status: 'Optimal' };
      case 'turbidity':
        if (val > 5.0) return { color: 'text-red-500', status: 'High' };
        if (val > 3.0) return { color: 'text-orange-500', status: 'Moderate' };
        return { color: 'text-green-500', status: 'Low' };
      case 'tds':
          if (val > 200) return { color: 'text-orange-500', status: 'Elevated' };
          return { color: 'text-green-500', status: 'Acceptable' };
      case 'temperature':
          if (val > 28.0 || val < 20.0) return { color: 'text-red-500', status: 'Deviating' };
          return { color: 'text-green-500', status: 'Normal' };
      default:
        return { color: 'text-gray-500', status: 'Normal' };
    }
  };

const generateHourlyData = () => {
    const data = [];
    const base = getRandomInt(150, 200);
    for (let i = 1; i <= 4; i++) {
        data.push({
            hour: `0${i}:00`,
            'Average Particles': base + getRandomInt(-20, 20),
            'Maximum Particles': base + getRandomInt(20, 50),
        });
    }
    return data;
};

// --- Reusable Components ---

const Card = ({ children, className = '' }) => (
    <div className={`bg-white p-6 rounded-xl shadow-lg border border-gray-100 ${className}`}>
        {children}
    </div>
);

const NavButton = ({ tab, active, onClick, alertCount }) => (
    <button
        onClick={() => onClick(tab.name)}
        className={`px-4 py-2 flex items-center text-sm font-medium border-b-2 transition-colors duration-200 ${
            active
                ? 'border-cyan-600 text-cyan-600'
                : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
        }`}
    >
        <tab.icon className="w-4 h-4 mr-2" />
        {tab.name}
        {alertCount > 0 && tab.name === 'Alerts' && (
            <span className="ml-2 px-2 py-0.5 text-xs font-semibold bg-red-500 text-white rounded-full">
                {alertCount}
            </span>
        )}
    </button>
);

const StatCardDashboard = ({ title, value, unit, subtext, color = 'text-gray-500' }) => (
    <Card className="flex flex-col justify-between">
        <div className="flex justify-between items-start">
            <h3 className="text-sm font-semibold text-gray-700">{title}</h3>
            <Maximize2 className="w-4 h-4 text-gray-400" />
        </div>
        <div className="mt-2">
            <p className="text-3xl font-bold text-gray-900">{value} {unit}</p>
            <p className={`text-xs ${color} mt-1`}>{subtext}</p>
        </div>
    </Card>
);

const FormGroup = ({ label, children }) => (
    <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
        {children}
    </div>
);

// --- 7 View Components ---

// --- 1. Dashboard View ---
const DashboardView = ({ stats, waterQuality }) => (
    <>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <StatCardDashboard 
                title="Particles Detected" 
                value={stats.particlesDetected?.toLocaleString() || '0'} // Defensive
                unit="" 
                subtext={`${stats.changeFromLastHour || 0}% from last hour`}
                color={(stats.changeFromLastHour || 0) >= 0 ? 'text-green-500' : 'text-red-500'}
            />
            <StatCardDashboard 
                title="Confidence Score" 
                value={`${stats.confidenceScore || 0}%`} 
                unit="" 
                subtext="High accuracy"
            />
            <StatCardDashboard 
                title="Avg Particle Size" 
                value={`${stats.avgParticleSize || 0}µm`} 
                unit="" 
                subtext="Range: 0-5µm"
            />
            <StatCardDashboard 
                title="Detection Rate" 
                value={`${stats.detectionRate || 0} particles/min`} 
                unit="" 
                subtext="Real-time monitoring"
            />
        </div>

        <Card>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Water Quality Parameters</h3>
            <div className="flex justify-between items-center mb-4">
                <span className="text-sm font-medium text-cyan-600 bg-cyan-50 px-3 py-1 rounded-full">All Normal</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {['ph', 'tds', 'temperature', 'turbidity'].map(key => {
                    const status = getWaterQualityStatus(key, waterQuality[key]);
                    const unit = key === 'tds' ? 'PPM' : key === 'temperature' ? '°C' : key === 'turbidity' ? 'NTU' : '';
                    const label = key.toUpperCase().replace('PH', 'pH Level');

                    return (
                        <div key={key} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                            <p className="text-xs text-gray-500 uppercase font-medium mb-1">{label}</p>
                            <p className="text-xl font-bold text-gray-900 mb-2">{waterQuality[key]}{unit}</p>
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${status.color === 'text-green-500' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                                {status.status}
                            </span>
                        </div>
                    );
                })}
            </div>
        </Card>
    </>
);

// --- 2. Map View ---
const MapView = () => (
    <Card>
        <div className="relative h-96 bg-gray-50 rounded-lg overflow-hidden border border-gray-200">
            {/* Simulation of the faded pink/red map view */}
            <div className="absolute inset-0 bg-gradient-to-tr from-pink-100 to-red-100 opacity-80"></div>
            
            {/* Simulated Data Points */}
            <div className="absolute top-[60%] left-[30%] w-4 h-4 bg-red-600 rounded-full shadow-lg" title="High Contamination"></div>
            <div className="absolute top-[20%] left-[70%] w-3 h-3 bg-orange-500 rounded-full shadow-lg" title="Moderate Contamination"></div>
            <div className="absolute top-[40%] left-[50%] w-5 h-5 bg-red-800 rounded-full shadow-xl animate-pulse" title="Critical Hotspot"></div>

            {/* Legend Box */}
            <div className="absolute top-4 right-4 bg-white p-3 rounded-lg shadow-md border border-gray-200 text-sm">
                <p className="font-semibold mb-2">Contamination Level</p>
                {['Low', 'Moderate', 'High', 'Critical'].map((level, index) => {
                    const color = ['bg-blue-500', 'bg-orange-500', 'bg-red-600', 'bg-red-800'][index];
                    return (
                        <div key={level} className="flex items-center mb-1">
                            <span className={`w-3 h-3 rounded-full mr-2 ${color}`}></span>
                            {level}
                        </div>
                    );
                })}
            </div>
        </div>
        
        <h3 className="text-lg font-semibold text-gray-800 mt-6 mb-4">Sample Location Details</h3>
        <div className="grid grid-cols-3 gap-4 text-center text-sm">
            {['Anna University Lake', 'Arbor River Point 1', 'Marine Reach Water'].map((location, index) => (
                <div key={location} className="p-3 bg-indigo-50 rounded-lg border border-indigo-200">
                    <p className="font-medium text-gray-800">{location}</p>
                    <span className="text-xs text-green-700 bg-green-100 px-2 py-0.5 rounded-full mt-1 inline-block">
                        {index === 2 ? 'Scheduled' : 'Active'}
                    </span>
                </div>
            ))}
        </div>
    </Card>
);

// --- 3. Analytics View ---
const AnalyticsView = ({ trendData, distributionData }) => {
    
    const distributionColors = ['#00BCD4', '#FFB74D', '#E53935', '#546E7A', '#78909C']; 
    const hourlyData = useMemo(() => generateHourlyData(), []);
    
    // Process trendData for LineChart
    const processedTrendData = trendData.map(d => ({
        date: d.time?.split(':')[0] + ':00', 
        'Average Particles': d.detections || 0, 
        'Maximum Particles': (d.detections || 0) * 1.5 // Simulate max for visual effect
    }));

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Line Chart */}
                <Card>
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">Detection Trends</h3>
                    <ResponsiveContainer width="100%" height={250}>
                        <LineChart data={processedTrendData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="date" tickLine={false} axisLine={false} />
                            <YAxis domain={[100, 300]} tick={{ fontSize: 10 }} label={{ value: 'Particle Count', angle: -90, position: 'insideLeft', fontSize: 12 }} />
                            <Tooltip />
                            <Line type="monotone" dataKey="Average Particles" stroke="#00BCD4" strokeWidth={2} dot={false} name="Average Particles" />
                            <Line type="monotone" dataKey="Maximum Particles" stroke="#E53935" strokeWidth={2} dot={false} name="Maximum Particles" />
                        </LineChart>
                    </ResponsiveContainer>
                    <div className="flex justify-center space-x-4 text-sm mt-4">
                        <span className="flex items-center"><span className="inline-block w-3 h-3 bg-[#00BCD4] rounded-full mr-1"></span>Average Particles</span>
                        <span className="flex items-center"><span className="inline-block w-3 h-3 bg-[#E53935] rounded-full mr-1"></span>Maximum Particles</span>
                    </div>
                </Card>

                {/* Donut Chart */}
                <Card>
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">Particle Size Distribution</h3>
                    <div className="flex items-center justify-center">
                        <ResponsiveContainer width="100%" height={250}>
                            <PieChart>
                                <Pie
                                    data={distributionData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={70}
                                    outerRadius={110}
                                    paddingAngle={5}
                                    dataKey="value"
                                    labelLine={false}
                                >
                                    {distributionData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={distributionColors[index % distributionColors.length]} />
                                    ))}
                                </Pie>
                                <Tooltip content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                      return (
                                        <div className="p-2 bg-white/95 border border-gray-300 rounded-lg shadow-lg text-xs">
                                          <p className="font-bold text-gray-800">{payload[0].name}</p>
                                          <p className="text-indigo-600">Count: {payload[0].value?.toLocaleString() || 0}</p>
                                        </div>
                                      );
                                    }
                                    return null;
                                  }} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex justify-center flex-wrap gap-x-4 gap-y-2 text-sm mt-4">
                        {distributionData.map((entry, index) => (
                            <span key={index} className="flex items-center">
                                <span className="inline-block w-3 h-3 rounded-full mr-1" style={{ backgroundColor: distributionColors[index % distributionColors.length] }}></span>
                                {entry.name}
                            </span>
                        ))}
                    </div>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Hourly Analysis Bar Chart (Placeholder Filled) */}
                <Card>
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">Hourly Analysis</h3>
                    <ResponsiveContainer width="100%" height={250}>
                        <BarChart data={hourlyData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="hour" tickLine={false} axisLine={false} />
                            <YAxis domain={[100, 300]} tick={{ fontSize: 10 }} />
                            <Tooltip />
                            <Bar dataKey="Average Particles" fill="#FFB74D" name="Average Particles" />
                            <Bar dataKey="Maximum Particles" fill="#E53935" name="Maximum Particles" />
                        </BarChart>
                    </ResponsiveContainer>
                </Card>

                {/* Export Data Panel */}
                <Card>
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">Export Data</h3>
                    <div className="flex space-x-4">
                        <button className="px-4 py-2 text-sm font-medium bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors">
                            Export CSV
                        </button>
                        <button className="px-4 py-2 text-sm font-medium bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors">
                            Export JSON
                        </button>
                        <button className="px-4 py-2 text-sm font-medium bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition-colors flex items-center">
                            <Download className="w-4 h-4 mr-1" />
                            Generate Report
                        </button>
                    </div>
                </Card>
            </div>
        </div>
    );
};

// --- 4. Live Detection View ---
const LiveDetectionView = ({ stats }) => {
    // State to simulate movement/new detections in the video feed
    const [particleData, setParticleData] = useState([]);
    const [frame, setFrame] = useState(0);

    // Simulate particle data changing every second
    useEffect(() => {
        const interval = setInterval(() => {
            const numParticles = Math.min(20, Math.round((stats.particlesDetected || 0) / 100)); // Max 20 particles
            
            const newParticles = Array.from({ length: numParticles }, () => ({
                id: Math.random(),
                x: getRandomInt(5, 95),
                y: getRandomInt(5, 95),
                size: getRandomInt(10, 30) // pixels
            }));

            setParticleData(newParticles);
            setFrame(f => f + 1);
        }, 1000);
        return () => clearInterval(interval);
    }, [stats.particlesDetected]); // Rerun effect if detection count changes

    return (
        <div className="space-y-6">
            <Card>
                <h3 className="text-xl font-semibold text-gray-800 mb-4">Live Video Feed</h3>
                <div className="relative h-96 bg-gray-900 rounded-lg overflow-hidden">
                    {/* Simulated Video Feed Placeholder */}
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className={`text-4xl font-mono text-gray-600 transition-opacity duration-1000 ${frame % 2 === 0 ? 'opacity-50' : 'opacity-100'}`}>
                            LIVE FEED (Frame: {frame})
                        </div>
                    </div>

                    {/* Detection Overlays */}
                    {particleData.map((p) => (
                        <div
                            key={p.id}
                            className="absolute rounded-full border-2 border-red-400 bg-red-400/30 backdrop-blur-sm animate-ping-slow"
                            style={{
                                left: `${p.x}%`,
                                top: `${p.y}%`,
                                width: `${p.size}px`,
                                height: `${p.size}px`,
                            }}
                        >
                            <div className="absolute inset-0 bg-red-400 rounded-full opacity-50"></div>
                        </div>
                    ))}
                    
                    {/* Corner Stats Overlay */}
                    <div className="absolute bottom-2 left-2 bg-black/70 text-white text-xs p-1 rounded-md font-mono">
                        Detections: {particleData.length} | FPS: 30
                    </div>
                </div>
            </Card>
            <Card>
                <h3 className="text-xl font-semibold text-gray-800 mb-4">Real-time Particle Data Stream</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-3 bg-cyan-50 rounded-lg border border-cyan-200">
                        <p className="text-xs text-gray-500">Avg. Size</p>
                        <p className="text-lg font-bold text-cyan-800">{stats.avgParticleSize || '0'} µm</p>
                    </div>
                    <div className="p-3 bg-cyan-50 rounded-lg border border-cyan-200">
                        <p className="text-xs text-gray-500">Conf. Score</p>
                        <p className="text-lg font-bold text-cyan-800">{stats.confidenceScore || '0'} %</p>
                    </div>
                    <div className="p-3 bg-cyan-50 rounded-lg border border-cyan-200">
                        <p className="text-xs text-gray-500">Particles/min</p>
                        <p className="text-lg font-bold text-cyan-800">{stats.detectionRate || '0'}</p>
                    </div>
                    <div className="p-3 bg-cyan-50 rounded-lg border border-cyan-200">
                        <p className="text-xs text-gray-500">Total Frames</p>
                        <p className="text-lg font-bold text-cyan-800">{frame}</p>
                    </div>
                </div>
            </Card>
        </div>
    );
};


// --- 5. Heatmap Analysis View ---
const HeatmapAnalysisView = () => {
    // Simulated hotspots for the visual map
    const hotspots = useMemo(() => [
        { x: '25%', y: '35%', size: 20, color: 'bg-red-800/80', lat: 13.06, lng: 80.25, intensity: 'High' },
        { x: '70%', y: '50%', size: 15, color: 'bg-orange-500/80', lat: 13.10, lng: 80.20, intensity: 'Moderate' },
        { x: '40%', y: '80%', size: 25, color: 'bg-red-700/80', lat: 13.00, lng: 80.28, intensity: 'Critical' },
        { x: '10%', y: '15%', size: 10, color: 'bg-yellow-500/80', lat: 13.15, lng: 80.30, intensity: 'Low' },
    ], []);

    // Placeholder Google Maps Embed URL (Centered near Chennai, India - based on simulated locations)
    // NOTE: We use a static iframe for demonstration since API key setup is complex.
    const mapUrl = "https://maps.google.com/maps?q=Chennai+Water+Body&t=&z=11&ie=UTF8&iwloc=&output=embed";

    return (
        <Card className="max-w-4xl mx-auto">
            <div className="flex justify-between items-center mb-6 border-b pb-4">
                <h3 className="text-xl font-semibold text-gray-800">Contamination Heatmap Analysis</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Left Column: Heatmap Display (Integrated Map) */}
                <div className="md:col-span-2">
                    <div className="relative h-64 bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
                        {/* Google Maps Iframe */}
                        <iframe 
                            width="100%" 
                            height="100%" 
                            frameBorder="0" 
                            scrolling="no" 
                            marginHeight="0" 
                            marginWidth="0" 
                            src={mapUrl}
                            title="Simulated Contamination Map"
                            style={{ filter: 'grayscale(70%) opacity(80%)' }} // Apply a slight filter to match mock aesthetic
                        ></iframe>
                        
                        {/* Hotspot Overlays on top of the map */}
                        {hotspots.map((h, index) => (
                            <div
                                key={index}
                                className={`absolute rounded-full ${h.color} animate-pulse shadow-xl cursor-pointer ring-4 ring-offset-1 ring-white/50`}
                                title={`${h.intensity} Contamination at ${h.lat}, ${h.lng}`}
                                style={{
                                    left: h.x,
                                    top: h.y,
                                    width: `${h.size}px`,
                                    height: `${h.size}px`,
                                    transform: 'translate(-50%, -50%)',
                                    animationDelay: `${index * 0.5}s`,
                                }}
                            />
                        ))}
                    </div>
                    <div className="flex justify-between items-center mt-4">
                        <select className="p-2 border rounded-lg text-sm bg-white">
                            <option>Current Hour</option>
                            <option>Last 24 Hours</option>
                            <option>Last 7 Days</option>
                        </select>
                        <button className="px-4 py-2 text-sm font-medium bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors">
                            Export Heatmap
                        </button>
                    </div>
                </div>

                {/* Right Column: Key Metrics */}
                <div className="md:col-span-1 space-y-4">
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <p className="text-sm text-gray-500">Hotspots Identified</p>
                        <p className="text-3xl font-bold text-blue-800 mt-1">{hotspots.length}</p>
                    </div>
                    <div className="p-4 bg-orange-50 rounded-lg border border-orange-200">
                        <p className="text-sm text-gray-500">Average Contamination</p>
                        <p className="text-3xl font-bold text-orange-800 mt-1">2.8µg/L</p>
                    </div>
                    <div className="p-4 bg-red-50 rounded-lg border border-red-200">
                        <p className="text-sm text-gray-500">Critical Zones</p>
                        <p className="text-3xl font-bold text-red-800 mt-1">{hotspots.filter(h => h.intensity === 'Critical').length}</p>
                    </div>
                </div>
            </div>
            
            {/* Sample Data Table/List based on Hotspots */}
            <div className="mt-8">
                <h4 className="text-lg font-semibold text-gray-800 mb-3">Hotspot Details</h4>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Intensity</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Coordinates</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Size (simulated)</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {hotspots.map((h, index) => (
                                <tr key={index}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                            h.intensity === 'Critical' ? 'bg-red-100 text-red-800' : 
                                            h.intensity === 'High' ? 'bg-red-100 text-red-600' :
                                            h.intensity === 'Moderate' ? 'bg-orange-100 text-orange-800' : 
                                            'bg-yellow-100 text-yellow-800'
                                        }`}>{h.intensity}</span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        Lat: {h.lat}, Lng: {h.lng}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{h.size} px</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </Card>
    );
};

// --- 6. Alerts View ---
const AlertsView = ({ alerts, setAlerts }) => {
// ... (AlertsView code remains unchanged as it was already functional)
// ...
// ... (Rest of AlertsView)
// ...
    const [filter, setFilter] = useState('All Alerts');

    const acknowledgeAlert = useCallback((id) => {
        setAlerts(prev => prev.map(a => a.id === id ? { ...a, acknowledged: true } : a));
    }, [setAlerts]);

    const filteredAlerts = useMemo(() => {
        let result = alerts;
        if (filter === 'Unacknowledged') {
            result = result.filter(a => !a.acknowledged);
        }
        return result.sort((a, b) => b.id - a.id);
    }, [alerts, filter]);

    const getAlertStyles = (level, acknowledged) => {
        let base = acknowledged ? 'bg-gray-50 border-green-300' : 'bg-white border-red-300';
        let iconColor = acknowledged ? 'text-green-500' : level === 'critical' ? 'text-red-600' : 'text-orange-500';
        
        return { base, iconColor };
    };

    return (
        <Card className="max-w-4xl mx-auto">
            <div className="flex justify-between items-center mb-6 border-b pb-4">
                <h3 className="text-xl font-semibold text-gray-800">Alerts & Notifications</h3>
                <div className="flex items-center space-x-4">
                    <button className="text-sm text-gray-500 hover:text-cyan-600">Mark All Read</button>
                    <select
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        className="p-2 border rounded-lg text-sm bg-white"
                    >
                        <option>All Alerts</option>
                        <option>Unacknowledged</option>
                    </select>
                </div>
            </div>

            <div className="space-y-4">
                {filteredAlerts.map(alert => {
                    const { base, iconColor } = getAlertStyles(alert.level, alert.acknowledged);
                    return (
                        <div key={alert.id} className={`p-4 border-l-4 rounded-lg shadow-sm ${base} flex items-start`}>
                            <AlertTriangle className={`w-5 h-5 mt-1 mr-4 ${iconColor} flex-shrink-0`} />
                            <div className="flex-grow">
                                <p className={`font-semibold text-base ${alert.acknowledged ? 'text-gray-600' : 'text-gray-900'}`}>{alert.message}</p>
                                <p className="text-sm text-gray-500 mt-1">
                                    Location: {alert.location} | {alert.time}
                                </p>
                                {!alert.acknowledged && (
                                    <button
                                        onClick={() => acknowledgeAlert(alert.id)}
                                        className={`mt-3 px-3 py-1 text-sm font-medium border rounded-md transition-colors ${
                                            alert.level === 'critical' ? 'bg-red-50 text-red-600 border-red-600 hover:bg-red-100' : 'bg-orange-50 text-orange-600 border-orange-600 hover:bg-orange-100'
                                        }`}
                                    >
                                        Acknowledge
                                    </button>
                                )}
                                {alert.acknowledged && (
                                    <span className="mt-3 px-3 py-1 text-sm font-medium text-green-600 bg-green-100 rounded-md border border-green-600 inline-block">
                                        Acknowledged
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
};

// --- 7. Settings View ---
const SettingsView = () => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
        {/* Detection Settings */}
        <Card>
            <h3 className="text-lg font-semibold text-gray-800 mb-4 border-b pb-2">Detection Settings</h3>
            <FormGroup label="Default Sensitivity">
                <select className="w-full p-2 border rounded-lg bg-gray-50">
                    <option>Medium (0.8)</option>
                    <option>High (0.95)</option>
                    <option>Low (0.5)</option>
                </select>
            </FormGroup>
            <FormGroup label="Update Interval">
                <select className="w-full p-2 border rounded-lg bg-gray-50">
                    <option>5 seconds</option>
                    <option>1 second</option>
                    <option>10 seconds</option>
                </select>
            </FormGroup>
        </Card>

        {/* Data Export */}
        <Card>
            <h3 className="text-lg font-semibold text-gray-800 mb-4 border-b pb-2">Data Export</h3>
            <FormGroup label="Export Format">
                <select className="w-full p-2 border rounded-lg bg-gray-50">
                    <option>CSV</option>
                    <option>JSON</option>
                    <option>Excel</option>
                </select>
            </FormGroup>
            <div className="mb-4">
                <label className="flex items-center text-sm text-gray-700">
                    <input type="checkbox" defaultChecked className="mr-2 text-cyan-600" />
                    Last 30 days
                </label>
            </div>
            <button className="px-4 py-2 text-sm font-medium bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition-colors mt-2">
                Export Data
            </button>
        </Card>

        {/* System Configuration */}
        <Card>
            <h3 className="text-lg font-semibold text-gray-800 mb-4 border-b pb-2">System Configuration</h3>
            <FormGroup label="GPS Precision">
                <select className="w-full p-2 border rounded-lg bg-gray-50">
                    <option>Medium (±5m)</option>
                    <option>High (±1m)</option>
                    <option>Low (±10m)</option>
                </select>
            </FormGroup>
            <div className="mb-4">
                <label className="flex items-center text-sm text-gray-700">
                    <input type="checkbox" defaultChecked className="mr-2 text-cyan-600" />
                    Enable Auto-save Detections
                </label>
            </div>
            <button className="px-4 py-2 text-sm font-medium bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors mt-2">
                Reset to Defaults
            </button>
        </Card>
    </div>
);

// --- Main Application Component ---

const App = () => {
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [dashboardData, setDashboardData] = useState(INITIAL_DASHBOARD_STATE);
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [isLoading, setIsLoading] = useState(true);

  // 1. Initial Data Fetch (from Node.js server)
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch(API_URL);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setDashboardData({
        stats: {
            ...data.stats,
            changeFromLastHour: getRandomFloat(-5, 5) // Simulating small change
        },
        waterQuality: data.waterQuality,
        trendData: data.trendData,
        distributionData: data.distributionData,
      });
    } catch (error) {
      console.error("Failed to fetch dashboard data (Is the server running on port 3001?):", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 2. Continuous Real-time Simulation Update
  useEffect(() => {
    if (isLoading) return;

    const intervalId = setInterval(() => {
      // Simulate real-time updates for core stats
      setDashboardData(prev => {
        // --- PH FIX: Ensure PH calculation uses NUMBERS and not string concatenation ---
        const ph_change = parseFloat(getRandomFloat(-0.05, 0.05)); // Ensures change is a number
        let next_ph_value = (parseFloat(prev.waterQuality.ph) || 0) + ph_change; // Ensures prev.ph is parsed

        // Apply boundary check/reset
        if (getWaterQualityStatus('ph', next_ph_value).status === 'Critical') {
            next_ph_value = 7.2;
        }
        // --- END PH FIX ---

        return {
          ...prev,
          stats: getNextSimulatedStats(prev.stats),
          waterQuality: {
              ...prev.waterQuality,
              ph: next_ph_value.toFixed(1), // Call toFixed on the final numeric value
          }
        };
      });

    }, 5000); // Update every 5 seconds

    return () => clearInterval(intervalId);
  }, [isLoading]);

  // Initial load on component mount
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const unacknowledgedAlertCount = alerts.filter(a => !a.acknowledged).length;

  const renderView = () => {
    switch (activeTab) {
      case 'Dashboard': return <DashboardView stats={dashboardData.stats} waterQuality={dashboardData.waterQuality} />;
      case 'Map View': return <MapView />;
      case 'Analytics': return <AnalyticsView trendData={dashboardData.trendData} distributionData={dashboardData.distributionData} />;
      case 'Live Detection': return <LiveDetectionView stats={dashboardData.stats} />; // Added stats prop
      case 'Heatmap Analysis': return <HeatmapAnalysisView />;
      case 'Alerts': return <AlertsView alerts={alerts} setAlerts={setAlerts} />;
      case 'Settings': return <SettingsView />;
      default: return <DashboardView stats={dashboardData.stats} waterQuality={dashboardData.waterQuality} />;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="flex items-center text-cyan-600">
          <Loader2 className="w-8 h-8 animate-spin mr-3" />
          <p className="text-xl font-semibold">Loading Dashboard Data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 font-sans p-4 sm:p-8">
      {/* Header and Navigation */}
      <div className="bg-white rounded-xl shadow-lg p-4 mb-6">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-xl font-bold text-cyan-700">Microplastics Monitoring Dashboard</h1>
          <span className="text-sm font-medium text-green-700 bg-green-100 px-3 py-1 rounded-full border border-green-300">
            System Active
          </span>
        </div>
        
        <div className="flex border-b border-gray-200 overflow-x-auto">
          {TABS.map(tab => (
            <NavButton
              key={tab.name}
              tab={tab}
              active={activeTab === tab.name}
              onClick={setActiveTab}
              alertCount={unacknowledgedAlertCount}
            />
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="pb-8">
        {renderView()}
      </main>
    </div>
  );
};

export default App;
