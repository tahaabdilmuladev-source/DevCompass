import React, { useEffect, useState } from 'react';
import { getDevCompassRankings } from './services/api';

function App() {
  const [rankings, setRankings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDevCompassRankings()
      .then(data => {
        setRankings(data);
        setLoading(false);
      })
      .catch(err => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <header className="max-w-6xl mx-auto mb-8">
        <h1 className="text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">
          DevCompass
        </h1>
        <p className="text-gray-400 mt-2">Global Tech Relocation & Purchasing Power Intelligence</p>
      </header>

      <main className="max-w-6xl mx-auto">
        {loading ? (
          <p className="text-center text-gray-400 py-12">Loading global developer intelligence...</p>
        ) : (
          <div className="bg-gray-800 rounded-xl shadow-xl overflow-hidden border border-gray-700">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-700/50 text-gray-300 text-sm uppercase tracking-wider">
                  <th className="p-4">Rank & Country</th>
                  <th className="p-4">Developers</th>
                  <th className="p-4">Median Salary</th>
                  <th className="p-4">Cost of Living Index</th>
                  <th className="p-4">Purchasing Power Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {rankings.slice(0, 10).map((country, index) => (
                  <tr key={country.id} className="hover:bg-gray-700/30 transition-colors">
                    <td className="p-4 font-semibold flex items-center gap-3">
                      <span className="text-gray-400 w-6">#{index + 1}</span>
                      <span>{country.name}</span>
                      {country.abbreviation && (
                        <span className="text-xs bg-gray-700 text-gray-300 px-2 py-0.5 rounded">
                          {country.abbreviation}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-gray-300">{country.developer_count}</td>
                    <td className="p-4 text-emerald-400 font-mono">${country.avg_salary_usd?.toLocaleString()}</td>
                    <td className="p-4 text-gray-300">{country.cost_of_living_index}</td>
                    <td className="p-4 font-bold text-blue-400">{country.dev_purchasing_power_score} / 100</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;