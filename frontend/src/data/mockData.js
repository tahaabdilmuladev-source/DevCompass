// Mock fallback datasets for DevCompass.
// Used when the Laravel API is offline or a dedicated endpoint does not exist yet.
// Country `name` values match the Natural Earth names shipped in world-atlas
// (countries-110m.json), so polygons can be matched to ranking rows.

export const MOCK_COUNTRIES = [
  { id: 101, name: 'Ukraine', abbreviation: 'UA', lat: 50.45, lng: 30.52, developer_count: 345, avg_salary_usd: 54714, cost_of_living_index: 25.9, dev_purchasing_power_score: 100, avg_tuition_usd: 3500, avg_student_rent_usd: 420 },
  { id: 102, name: 'Poland', abbreviation: 'PL', lat: 52.23, lng: 21.01, developer_count: 412, avg_salary_usd: 62100, cost_of_living_index: 44.1, dev_purchasing_power_score: 85, avg_tuition_usd: 4200, avg_student_rent_usd: 480 },
  { id: 103, name: 'India', abbreviation: 'IN', lat: 28.61, lng: 77.21, developer_count: 2450, avg_salary_usd: 42800, cost_of_living_index: 29.4, dev_purchasing_power_score: 66, avg_tuition_usd: 2900, avg_student_rent_usd: 260 },
  { id: 104, name: 'Morocco', abbreviation: 'MA', lat: 33.57, lng: -7.59, developer_count: 186, avg_salary_usd: 31600, cost_of_living_index: 32.2, dev_purchasing_power_score: 62, avg_tuition_usd: 2600, avg_student_rent_usd: 310 },
  { id: 105, name: 'Germany', abbreviation: 'DE', lat: 52.52, lng: 13.4, developer_count: 1208, avg_salary_usd: 86400, cost_of_living_index: 67.2, dev_purchasing_power_score: 78, avg_tuition_usd: 250, avg_student_rent_usd: 690 },
  { id: 106, name: 'France', abbreviation: 'FR', lat: 48.86, lng: 2.35, developer_count: 934, avg_salary_usd: 77400, cost_of_living_index: 69.1, dev_purchasing_power_score: 68, avg_tuition_usd: 3100, avg_student_rent_usd: 720 },
  { id: 107, name: 'Japan', abbreviation: 'JP', lat: 35.68, lng: 139.69, developer_count: 768, avg_salary_usd: 79200, cost_of_living_index: 54.8, dev_purchasing_power_score: 71, avg_tuition_usd: 6800, avg_student_rent_usd: 560 },
  { id: 108, name: 'United States of America', abbreviation: 'US', lat: 40.71, lng: -74.0, developer_count: 8904, avg_salary_usd: 148600, cost_of_living_index: 74.5, dev_purchasing_power_score: 76, avg_tuition_usd: 28000, avg_student_rent_usd: 1450 },
  { id: 109, name: 'United Kingdom', abbreviation: 'GB', lat: 51.51, lng: -0.13, developer_count: 1152, avg_salary_usd: 96200, cost_of_living_index: 70.8, dev_purchasing_power_score: 60, avg_tuition_usd: 22000, avg_student_rent_usd: 1100 },
  { id: 110, name: 'Canada', abbreviation: 'CA', lat: 45.42, lng: -75.7, developer_count: 802, avg_salary_usd: 91400, cost_of_living_index: 67.8, dev_purchasing_power_score: 58, avg_tuition_usd: 18000, avg_student_rent_usd: 980 },
  { id: 111, name: 'Spain', abbreviation: 'ES', lat: 40.42, lng: -3.7, developer_count: 640, avg_salary_usd: 54800, cost_of_living_index: 52.4, dev_purchasing_power_score: 57, avg_tuition_usd: 1200, avg_student_rent_usd: 620 },
  { id: 112, name: 'Netherlands', abbreviation: 'NL', lat: 52.37, lng: 4.9, developer_count: 388, avg_salary_usd: 71200, cost_of_living_index: 63.5, dev_purchasing_power_score: 61, avg_tuition_usd: 2100, avg_student_rent_usd: 850 },
  { id: 113, name: 'Portugal', abbreviation: 'PT', lat: 38.72, lng: -9.14, developer_count: 264, avg_salary_usd: 41200, cost_of_living_index: 48.6, dev_purchasing_power_score: 59, avg_tuition_usd: 700, avg_student_rent_usd: 540 },
  { id: 114, name: 'Italy', abbreviation: 'IT', lat: 41.9, lng: 12.5, developer_count: 522, avg_salary_usd: 51200, cost_of_living_index: 56.8, dev_purchasing_power_score: 49, avg_tuition_usd: 1600, avg_student_rent_usd: 640 },
  { id: 115, name: 'Switzerland', abbreviation: 'CH', lat: 47.38, lng: 8.54, developer_count: 296, avg_salary_usd: 128400, cost_of_living_index: 92.4, dev_purchasing_power_score: 71, avg_tuition_usd: 1500, avg_student_rent_usd: 1250 },
  { id: 116, name: 'Sweden', abbreviation: 'SE', lat: 59.33, lng: 18.07, developer_count: 198, avg_salary_usd: 76400, cost_of_living_index: 66.2, dev_purchasing_power_score: 62, avg_tuition_usd: 13000, avg_student_rent_usd: 780 },
  { id: 117, name: 'Norway', abbreviation: 'NO', lat: 59.91, lng: 10.75, developer_count: 142, avg_salary_usd: 98200, cost_of_living_index: 78.9, dev_purchasing_power_score: 64, avg_tuition_usd: 0, avg_student_rent_usd: 1050 },
  { id: 118, name: 'Denmark', abbreviation: 'DK', lat: 55.68, lng: 12.57, developer_count: 118, avg_salary_usd: 81200, cost_of_living_index: 68.4, dev_purchasing_power_score: 61, avg_tuition_usd: 6600, avg_student_rent_usd: 820 },
  { id: 119, name: 'Finland', abbreviation: 'FI', lat: 60.17, lng: 24.94, developer_count: 132, avg_salary_usd: 69800, cost_of_living_index: 62.1, dev_purchasing_power_score: 58, avg_tuition_usd: 5200, avg_student_rent_usd: 690 },
  { id: 120, name: 'Belgium', abbreviation: 'BE', lat: 50.85, lng: 4.35, developer_count: 176, avg_salary_usd: 66800, cost_of_living_index: 61.8, dev_purchasing_power_score: 56, avg_tuition_usd: 835, avg_student_rent_usd: 780 },
  { id: 121, name: 'Austria', abbreviation: 'AT', lat: 48.21, lng: 16.37, developer_count: 154, avg_salary_usd: 72400, cost_of_living_index: 64.7, dev_purchasing_power_score: 57, avg_tuition_usd: 726, avg_student_rent_usd: 740 },
  { id: 122, name: 'Czechia', abbreviation: 'CZ', lat: 50.08, lng: 14.44, developer_count: 168, avg_salary_usd: 58200, cost_of_living_index: 47.3, dev_purchasing_power_score: 63, avg_tuition_usd: 0, avg_student_rent_usd: 480 },
  { id: 123, name: 'Ireland', abbreviation: 'IE', lat: 53.35, lng: -6.26, developer_count: 214, avg_salary_usd: 104800, cost_of_living_index: 71.2, dev_purchasing_power_score: 75, avg_tuition_usd: 3000, avg_student_rent_usd: 1150 },
  { id: 124, name: 'Estonia', abbreviation: 'EE', lat: 59.44, lng: 24.75, developer_count: 96, avg_salary_usd: 54800, cost_of_living_index: 52.8, dev_purchasing_power_score: 66, avg_tuition_usd: 3600, avg_student_rent_usd: 520 },
  { id: 125, name: 'Greece', abbreviation: 'GR', lat: 37.98, lng: 23.73, developer_count: 88, avg_salary_usd: 38600, cost_of_living_index: 49.2, dev_purchasing_power_score: 51, avg_tuition_usd: 1800, avg_student_rent_usd: 460 },
  { id: 126, name: 'Turkey', abbreviation: 'TR', lat: 41.01, lng: 28.98, developer_count: 402, avg_salary_usd: 34200, cost_of_living_index: 38.5, dev_purchasing_power_score: 55, avg_tuition_usd: 1200, avg_student_rent_usd: 320 },
  { id: 127, name: 'Israel', abbreviation: 'IL', lat: 31.77, lng: 35.21, developer_count: 236, avg_salary_usd: 96400, cost_of_living_index: 68.9, dev_purchasing_power_score: 72, avg_tuition_usd: 4200, avg_student_rent_usd: 980 },
  { id: 128, name: 'United Arab Emirates', abbreviation: 'AE', lat: 25.2, lng: 55.27, developer_count: 188, avg_salary_usd: 118600, cost_of_living_index: 66.4, dev_purchasing_power_score: 78, avg_tuition_usd: 6800, avg_student_rent_usd: 1100 },
  { id: 129, name: 'Saudi Arabia', abbreviation: 'SA', lat: 24.71, lng: 46.68, developer_count: 96, avg_salary_usd: 88200, cost_of_living_index: 58.2, dev_purchasing_power_score: 74, avg_tuition_usd: 8200, avg_student_rent_usd: 620 },
  { id: 130, name: 'South Africa', abbreviation: 'ZA', lat: -26.2, lng: 28.05, developer_count: 118, avg_salary_usd: 41800, cost_of_living_index: 44.7, dev_purchasing_power_score: 54, avg_tuition_usd: 3600, avg_student_rent_usd: 380 },
  { id: 131, name: 'Nigeria', abbreviation: 'NG', lat: 9.06, lng: 7.49, developer_count: 142, avg_salary_usd: 28900, cost_of_living_index: 41.3, dev_purchasing_power_score: 48, avg_tuition_usd: 2400, avg_student_rent_usd: 210 },
  { id: 132, name: 'Egypt', abbreviation: 'EG', lat: 30.04, lng: 31.24, developer_count: 178, avg_salary_usd: 24800, cost_of_living_index: 32.8, dev_purchasing_power_score: 53, avg_tuition_usd: 1600, avg_student_rent_usd: 190 },
  { id: 133, name: 'Kenya', abbreviation: 'KE', lat: -1.29, lng: 36.82, developer_count: 64, avg_salary_usd: 19800, cost_of_living_index: 36.4, dev_purchasing_power_score: 45, avg_tuition_usd: 2200, avg_student_rent_usd: 170 },
  { id: 134, name: 'Brazil', abbreviation: 'BR', lat: -15.79, lng: -47.88, developer_count: 486, avg_salary_usd: 38200, cost_of_living_index: 42.9, dev_purchasing_power_score: 57, avg_tuition_usd: 1800, avg_student_rent_usd: 340 },
  { id: 135, name: 'Argentina', abbreviation: 'AR', lat: -34.6, lng: -58.38, developer_count: 214, avg_salary_usd: 32400, cost_of_living_index: 36.2, dev_purchasing_power_score: 59, avg_tuition_usd: 1500, avg_student_rent_usd: 280 },
  { id: 136, name: 'Chile', abbreviation: 'CL', lat: -33.45, lng: -70.67, developer_count: 118, avg_salary_usd: 46200, cost_of_living_index: 52.6, dev_purchasing_power_score: 55, avg_tuition_usd: 6800, avg_student_rent_usd: 450 },
  { id: 137, name: 'Colombia', abbreviation: 'CO', lat: 4.71, lng: -74.07, developer_count: 96, avg_salary_usd: 28600, cost_of_living_index: 38.4, dev_purchasing_power_score: 52, avg_tuition_usd: 3600, avg_student_rent_usd: 300 },
  { id: 138, name: 'Mexico', abbreviation: 'MX', lat: 19.43, lng: -99.13, developer_count: 268, avg_salary_usd: 34200, cost_of_living_index: 39.8, dev_purchasing_power_score: 55, avg_tuition_usd: 3200, avg_student_rent_usd: 290 },
  { id: 139, name: 'China', abbreviation: 'CN', lat: 31.23, lng: 121.47, developer_count: 1680, avg_salary_usd: 42800, cost_of_living_index: 44.2, dev_purchasing_power_score: 68, avg_tuition_usd: 4200, avg_student_rent_usd: 380 },
  { id: 140, name: 'South Korea', abbreviation: 'KR', lat: 37.57, lng: 126.98, developer_count: 542, avg_salary_usd: 68400, cost_of_living_index: 58.7, dev_purchasing_power_score: 74, avg_tuition_usd: 7200, avg_student_rent_usd: 520 },
  { id: 141, name: 'Taiwan', abbreviation: 'TW', lat: 25.03, lng: 121.57, developer_count: 224, avg_salary_usd: 52400, cost_of_living_index: 52.9, dev_purchasing_power_score: 64, avg_tuition_usd: 3900, avg_student_rent_usd: 420 },
  { id: 142, name: 'Hong Kong', abbreviation: 'HK', lat: 22.32, lng: 114.17, developer_count: 186, avg_salary_usd: 98400, cost_of_living_index: 79.6, dev_purchasing_power_score: 76, avg_tuition_usd: 12800, avg_student_rent_usd: 1350 },
  { id: 143, name: 'Singapore', abbreviation: 'SG', lat: 1.35, lng: 103.82, developer_count: 168, avg_salary_usd: 128200, cost_of_living_index: 82.4, dev_purchasing_power_score: 79, avg_tuition_usd: 24000, avg_student_rent_usd: 1450 },
  { id: 144, name: 'Thailand', abbreviation: 'TH', lat: 13.76, lng: 100.5, developer_count: 132, avg_salary_usd: 24800, cost_of_living_index: 36.8, dev_purchasing_power_score: 53, avg_tuition_usd: 1900, avg_student_rent_usd: 220 },
  { id: 145, name: 'Vietnam', abbreviation: 'VN', lat: 21.03, lng: 105.85, developer_count: 208, avg_salary_usd: 22600, cost_of_living_index: 31.2, dev_purchasing_power_score: 56, avg_tuition_usd: 1600, avg_student_rent_usd: 190 },
  { id: 146, name: 'Indonesia', abbreviation: 'ID', lat: -6.21, lng: 106.85, developer_count: 148, avg_salary_usd: 19800, cost_of_living_index: 33.6, dev_purchasing_power_score: 50, avg_tuition_usd: 2400, avg_student_rent_usd: 200 },
  { id: 147, name: 'Philippines', abbreviation: 'PH', lat: 14.6, lng: 120.98, developer_count: 118, avg_salary_usd: 18200, cost_of_living_index: 30.4, dev_purchasing_power_score: 51, avg_tuition_usd: 2200, avg_student_rent_usd: 170 },
  { id: 148, name: 'Malaysia', abbreviation: 'MY', lat: 3.14, lng: 101.69, developer_count: 126, avg_salary_usd: 26400, cost_of_living_index: 35.7, dev_purchasing_power_score: 55, avg_tuition_usd: 3200, avg_student_rent_usd: 260 },
  { id: 149, name: 'Australia', abbreviation: 'AU', lat: -33.87, lng: 151.21, developer_count: 388, avg_salary_usd: 104200, cost_of_living_index: 72.8, dev_purchasing_power_score: 77, avg_tuition_usd: 26000, avg_student_rent_usd: 1150 },
  { id: 150, name: 'New Zealand', abbreviation: 'NZ', lat: -41.29, lng: 174.78, developer_count: 88, avg_salary_usd: 82400, cost_of_living_index: 69.4, dev_purchasing_power_score: 70, avg_tuition_usd: 24000, avg_student_rent_usd: 950 },
  { id: 151, name: 'Russia', abbreviation: 'RU', lat: 55.76, lng: 37.62, developer_count: 486, avg_salary_usd: 42800, cost_of_living_index: 41.6, dev_purchasing_power_score: 69, avg_tuition_usd: 3800, avg_student_rent_usd: 320 },
  { id: 152, name: 'Armenia', abbreviation: 'AM', lat: 40.18, lng: 44.51, developer_count: 42, avg_salary_usd: 32400, cost_of_living_index: 33.8, dev_purchasing_power_score: 67, avg_tuition_usd: 2800, avg_student_rent_usd: 280 },
  { id: 153, name: 'Georgia', abbreviation: 'GE', lat: 41.72, lng: 44.79, developer_count: 38, avg_salary_usd: 29800, cost_of_living_index: 31.4, dev_purchasing_power_score: 66, avg_tuition_usd: 2600, avg_student_rent_usd: 240 },
];

export const MOCK_UNIVERSITIES = [
  { id: 'u01', name: 'Massachusetts Institute of Technology', short: 'MIT', city: 'Cambridge', country: 'United States', countryCode: 'US', lat: 42.36, lng: -71.09, tuition_usd: 59000, rent_usd: 1650, language: 'en', scholarship: true, ranking: 1 },
  { id: 'u02', name: 'Stanford University', short: 'Stanford', city: 'Stanford', country: 'United States', countryCode: 'US', lat: 37.43, lng: -122.17, tuition_usd: 56100, rent_usd: 1800, language: 'en', scholarship: true, ranking: 2 },
  { id: 'u03', name: 'Carnegie Mellon University', short: 'CMU', city: 'Pittsburgh', country: 'United States', countryCode: 'US', lat: 40.44, lng: -79.94, tuition_usd: 58500, rent_usd: 950, language: 'en', scholarship: true, ranking: 3 },
  { id: 'u04', name: 'ETH Zurich', short: 'ETH', city: 'Zurich', country: 'Switzerland', countryCode: 'CH', lat: 47.38, lng: 8.55, tuition_usd: 1500, rent_usd: 1250, language: 'en', scholarship: true, ranking: 4 },
  { id: 'u05', name: 'Technical University of Munich', short: 'TUM', city: 'Munich', country: 'Germany', countryCode: 'DE', lat: 48.15, lng: 11.57, tuition_usd: 0, rent_usd: 650, language: 'de', scholarship: true, ranking: 5 },
  { id: 'u06', name: 'Imperial College London', short: 'Imperial', city: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.5, lng: -0.17, tuition_usd: 42000, rent_usd: 1250, language: 'en', scholarship: true, ranking: 6 },
  { id: 'u07', name: 'University of Tokyo', short: 'UTokyo', city: 'Tokyo', country: 'Japan', countryCode: 'JP', lat: 35.71, lng: 139.76, tuition_usd: 4800, rent_usd: 560, language: 'ja', scholarship: true, ranking: 7 },
  { id: 'u08', name: 'National University of Singapore', short: 'NUS', city: 'Singapore', country: 'Singapore', countryCode: 'SG', lat: 1.29, lng: 103.78, tuition_usd: 18000, rent_usd: 1200, language: 'en', scholarship: true, ranking: 8 },
  { id: 'u09', name: 'KAIST', short: 'KAIST', city: 'Daejeon', country: 'South Korea', countryCode: 'KR', lat: 36.37, lng: 127.36, tuition_usd: 3200, rent_usd: 480, language: 'ko', scholarship: true, ranking: 9 },
  { id: 'u10', name: 'TU Delft', short: 'TU Delft', city: 'Delft', country: 'Netherlands', countryCode: 'NL', lat: 51.99, lng: 4.38, tuition_usd: 2100, rent_usd: 750, language: 'en', scholarship: true, ranking: 10 },
  { id: 'u11', name: 'Aalto University', short: 'Aalto', city: 'Espoo', country: 'Finland', countryCode: 'FI', lat: 60.19, lng: 24.38, tuition_usd: 5200, rent_usd: 620, language: 'en', scholarship: true, ranking: 11 },
  { id: 'u12', name: 'University of Toronto', short: 'U of T', city: 'Toronto', country: 'Canada', countryCode: 'CA', lat: 43.66, lng: -79.4, tuition_usd: 52000, rent_usd: 1000, language: 'en', scholarship: true, ranking: 12 },
  { id: 'u13', name: 'McGill University', short: 'McGill', city: 'Montreal', country: 'Canada', countryCode: 'CA', lat: 45.5, lng: -73.58, tuition_usd: 22000, rent_usd: 900, language: 'en', scholarship: true, ranking: 13 },
  { id: 'u14', name: 'Tsinghua University', short: 'Tsinghua', city: 'Beijing', country: 'China', countryCode: 'CN', lat: 40.0, lng: 116.33, tuition_usd: 4200, rent_usd: 400, language: 'zh', scholarship: true, ranking: 14 },
  { id: 'u15', name: 'KTH Royal Institute of Technology', short: 'KTH', city: 'Stockholm', country: 'Sweden', countryCode: 'SE', lat: 59.33, lng: 18.07, tuition_usd: 13000, rent_usd: 720, language: 'en', scholarship: true, ranking: 15 },
  { id: 'u16', name: 'Politecnico di Milano', short: 'Polimi', city: 'Milan', country: 'Italy', countryCode: 'IT', lat: 45.47, lng: 9.19, tuition_usd: 1600, rent_usd: 620, language: 'it', scholarship: true, ranking: 16 },
  { id: 'u17', name: 'Mohammed VI Polytechnic University', short: 'UM6P', city: 'Ben Guerir', country: 'Morocco', countryCode: 'MA', lat: 33.06, lng: -8.04, tuition_usd: 2600, rent_usd: 300, language: 'fr', scholarship: true, ranking: 17 },
  { id: 'u18', name: 'University of Warsaw', short: 'UW', city: 'Warsaw', country: 'Poland', countryCode: 'PL', lat: 52.24, lng: 21.01, tuition_usd: 2000, rent_usd: 420, language: 'en', scholarship: true, ranking: 18 },
  { id: 'u19', name: 'Charles University', short: 'CU', city: 'Prague', country: 'Czechia', countryCode: 'CZ', lat: 50.08, lng: 14.44, tuition_usd: 0, rent_usd: 450, language: 'en', scholarship: true, ranking: 19 },
  { id: 'u20', name: 'University of Tokyo (Waseda)', short: 'Waseda', city: 'Tokyo', country: 'Japan', countryCode: 'JP', lat: 35.71, lng: 139.52, tuition_usd: 4800, rent_usd: 560, language: 'en', scholarship: false, ranking: 20 },
  { id: 'u21', name: 'Seoul National University', short: 'SNU', city: 'Seoul', country: 'South Korea', countryCode: 'KR', lat: 37.46, lng: 126.95, tuition_usd: 2800, rent_usd: 500, language: 'ko', scholarship: true, ranking: 21 },
  { id: 'u22', name: 'Technical University of Denmark', short: 'DTU', city: 'Lyngby', country: 'Denmark', countryCode: 'DK', lat: 55.78, lng: 12.52, tuition_usd: 6600, rent_usd: 780, language: 'en', scholarship: true, ranking: 22 },
  { id: 'u23', name: 'University of Amsterdam', short: 'UvA', city: 'Amsterdam', country: 'Netherlands', countryCode: 'NL', lat: 52.37, lng: 4.9, tuition_usd: 2100, rent_usd: 850, language: 'en', scholarship: true, ranking: 23 },
  { id: 'u24', name: 'National Taiwan University', short: 'NTU', city: 'Taipei', country: 'Taiwan', countryCode: 'TW', lat: 25.03, lng: 121.54, tuition_usd: 3900, rent_usd: 400, language: 'zh', scholarship: true, ranking: 24 },
];

// Great-circle style corridors rendered as animated arcs on the globe.
export const TECH_CORRIDORS = [
  { start: { lat: 33.57, lng: -7.59 }, end: { lat: 48.86, lng: 2.35 } },   // Casablanca -> Paris
  { start: { lat: 33.57, lng: -7.59 }, end: { lat: 52.52, lng: 13.4 } },    // Casablanca -> Berlin
  { start: { lat: 33.57, lng: -7.59 }, end: { lat: 35.68, lng: 139.69 } },  // Casablanca -> Tokyo
  { start: { lat: 33.57, lng: -7.59 }, end: { lat: 45.42, lng: -75.7 } },   // Casablanca -> Montreal
  { start: { lat: 33.57, lng: -7.59 }, end: { lat: 37.43, lng: -122.17 } }, // Casablanca -> San Francisco
  { start: { lat: 40.71, lng: -74.0 }, end: { lat: 51.51, lng: -0.13 } },  // NYC -> London
  { start: { lat: 51.51, lng: -0.13 }, end: { lat: 52.37, lng: 4.9 } },    // London -> Amsterdam
  { start: { lat: 52.37, lng: 4.9 }, end: { lat: 52.52, lng: 13.4 } },     // Amsterdam -> Berlin
  { start: { lat: 52.52, lng: 13.4 }, end: { lat: 55.76, lng: 37.62 } },   // Berlin -> Moscow
  { start: { lat: 37.57, lng: 126.98 }, end: { lat: 35.68, lng: 139.69 } },// Seoul -> Tokyo
  { start: { lat: 1.35, lng: 103.82 }, end: { lat: -33.87, lng: 151.21 } },// Singapore -> Sydney
];
