<?php

namespace Database\Seeders;

use App\Models\University;
use Illuminate\Database\Seeder;

class UniversitySeeder extends Seeder
{
    /**
     * The 24 universities previously hardcoded in the frontend mock data.
     * Idempotent via updateOrCreate on name.
     */
    private const UNIVERSITIES = [
        ['name' => 'Massachusetts Institute of Technology', 'short' => 'MIT', 'city' => 'Cambridge', 'country' => 'United States', 'country_code' => 'US', 'lat' => 42.36, 'lng' => -71.09, 'tuition_yearly' => 59000, 'monthly_rent' => 1650, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 1],
        ['name' => 'Stanford University', 'short' => 'Stanford', 'city' => 'Stanford', 'country' => 'United States', 'country_code' => 'US', 'lat' => 37.43, 'lng' => -122.17, 'tuition_yearly' => 56100, 'monthly_rent' => 1800, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 2],
        ['name' => 'Carnegie Mellon University', 'short' => 'CMU', 'city' => 'Pittsburgh', 'country' => 'United States', 'country_code' => 'US', 'lat' => 40.44, 'lng' => -79.94, 'tuition_yearly' => 58500, 'monthly_rent' => 950, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 3],
        ['name' => 'ETH Zurich', 'short' => 'ETH', 'city' => 'Zurich', 'country' => 'Switzerland', 'country_code' => 'CH', 'lat' => 47.38, 'lng' => 8.55, 'tuition_yearly' => 1500, 'monthly_rent' => 1250, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 4],
        ['name' => 'Technical University of Munich', 'short' => 'TUM', 'city' => 'Munich', 'country' => 'Germany', 'country_code' => 'DE', 'lat' => 48.15, 'lng' => 11.57, 'tuition_yearly' => 0, 'monthly_rent' => 650, 'language' => 'de', 'scholarships_available' => true, 'ranking' => 5],
        ['name' => 'Imperial College London', 'short' => 'Imperial', 'city' => 'London', 'country' => 'United Kingdom', 'country_code' => 'GB', 'lat' => 51.5, 'lng' => -0.17, 'tuition_yearly' => 42000, 'monthly_rent' => 1250, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 6],
        ['name' => 'University of Tokyo', 'short' => 'UTokyo', 'city' => 'Tokyo', 'country' => 'Japan', 'country_code' => 'JP', 'lat' => 35.71, 'lng' => 139.76, 'tuition_yearly' => 4800, 'monthly_rent' => 560, 'language' => 'ja', 'scholarships_available' => true, 'ranking' => 7],
        ['name' => 'National University of Singapore', 'short' => 'NUS', 'city' => 'Singapore', 'country' => 'Singapore', 'country_code' => 'SG', 'lat' => 1.29, 'lng' => 103.78, 'tuition_yearly' => 18000, 'monthly_rent' => 1200, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 8],
        ['name' => 'KAIST', 'short' => 'KAIST', 'city' => 'Daejeon', 'country' => 'South Korea', 'country_code' => 'KR', 'lat' => 36.37, 'lng' => 127.36, 'tuition_yearly' => 3200, 'monthly_rent' => 480, 'language' => 'ko', 'scholarships_available' => true, 'ranking' => 9],
        ['name' => 'TU Delft', 'short' => 'TU Delft', 'city' => 'Delft', 'country' => 'Netherlands', 'country_code' => 'NL', 'lat' => 51.99, 'lng' => 4.38, 'tuition_yearly' => 2100, 'monthly_rent' => 750, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 10],
        ['name' => 'Aalto University', 'short' => 'Aalto', 'city' => 'Espoo', 'country' => 'Finland', 'country_code' => 'FI', 'lat' => 60.19, 'lng' => 24.38, 'tuition_yearly' => 5200, 'monthly_rent' => 620, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 11],
        ['name' => 'University of Toronto', 'short' => 'U of T', 'city' => 'Toronto', 'country' => 'Canada', 'country_code' => 'CA', 'lat' => 43.66, 'lng' => -79.4, 'tuition_yearly' => 52000, 'monthly_rent' => 1000, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 12],
        ['name' => 'McGill University', 'short' => 'McGill', 'city' => 'Montreal', 'country' => 'Canada', 'country_code' => 'CA', 'lat' => 45.5, 'lng' => -73.58, 'tuition_yearly' => 22000, 'monthly_rent' => 900, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 13],
        ['name' => 'Tsinghua University', 'short' => 'Tsinghua', 'city' => 'Beijing', 'country' => 'China', 'country_code' => 'CN', 'lat' => 40.0, 'lng' => 116.33, 'tuition_yearly' => 4200, 'monthly_rent' => 400, 'language' => 'zh', 'scholarships_available' => true, 'ranking' => 14],
        ['name' => 'KTH Royal Institute of Technology', 'short' => 'KTH', 'city' => 'Stockholm', 'country' => 'Sweden', 'country_code' => 'SE', 'lat' => 59.33, 'lng' => 18.07, 'tuition_yearly' => 13000, 'monthly_rent' => 720, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 15],
        ['name' => 'Politecnico di Milano', 'short' => 'Polimi', 'city' => 'Milan', 'country' => 'Italy', 'country_code' => 'IT', 'lat' => 45.47, 'lng' => 9.19, 'tuition_yearly' => 1600, 'monthly_rent' => 620, 'language' => 'it', 'scholarships_available' => true, 'ranking' => 16],
        ['name' => 'Mohammed VI Polytechnic University', 'short' => 'UM6P', 'city' => 'Ben Guerir', 'country' => 'Morocco', 'country_code' => 'MA', 'lat' => 33.06, 'lng' => -8.04, 'tuition_yearly' => 2600, 'monthly_rent' => 300, 'language' => 'fr', 'scholarships_available' => true, 'ranking' => 17],
        ['name' => 'University of Warsaw', 'short' => 'UW', 'city' => 'Warsaw', 'country' => 'Poland', 'country_code' => 'PL', 'lat' => 52.24, 'lng' => 21.01, 'tuition_yearly' => 2000, 'monthly_rent' => 420, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 18],
        ['name' => 'Charles University', 'short' => 'CU', 'city' => 'Prague', 'country' => 'Czechia', 'country_code' => 'CZ', 'lat' => 50.08, 'lng' => 14.44, 'tuition_yearly' => 0, 'monthly_rent' => 450, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 19],
        ['name' => 'University of Tokyo (Waseda)', 'short' => 'Waseda', 'city' => 'Tokyo', 'country' => 'Japan', 'country_code' => 'JP', 'lat' => 35.71, 'lng' => 139.52, 'tuition_yearly' => 4800, 'monthly_rent' => 560, 'language' => 'en', 'scholarships_available' => false, 'ranking' => 20],
        ['name' => 'Seoul National University', 'short' => 'SNU', 'city' => 'Seoul', 'country' => 'South Korea', 'country_code' => 'KR', 'lat' => 37.46, 'lng' => 126.95, 'tuition_yearly' => 2800, 'monthly_rent' => 500, 'language' => 'ko', 'scholarships_available' => true, 'ranking' => 21],
        ['name' => 'Technical University of Denmark', 'short' => 'DTU', 'city' => 'Lyngby', 'country' => 'Denmark', 'country_code' => 'DK', 'lat' => 55.78, 'lng' => 12.52, 'tuition_yearly' => 6600, 'monthly_rent' => 780, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 22],
        ['name' => 'University of Amsterdam', 'short' => 'UvA', 'city' => 'Amsterdam', 'country' => 'Netherlands', 'country_code' => 'NL', 'lat' => 52.37, 'lng' => 4.9, 'tuition_yearly' => 2100, 'monthly_rent' => 850, 'language' => 'en', 'scholarships_available' => true, 'ranking' => 23],
        ['name' => 'National Taiwan University', 'short' => 'NTU', 'city' => 'Taipei', 'country' => 'Taiwan', 'country_code' => 'TW', 'lat' => 25.03, 'lng' => 121.54, 'tuition_yearly' => 3900, 'monthly_rent' => 400, 'language' => 'zh', 'scholarships_available' => true, 'ranking' => 24],
    ];

    private const SITES = [
        'Massachusetts Institute of Technology' => 'https://www.mit.edu',
        'Stanford University' => 'https://www.stanford.edu',
        'Carnegie Mellon University' => 'https://www.cmu.edu',
        'ETH Zurich' => 'https://ethz.ch',
        'Technical University of Munich' => 'https://www.tum.de',
        'Imperial College London' => 'https://www.imperial.ac.uk',
        'University of Tokyo' => 'https://www.u-tokyo.ac.jp',
        'National University of Singapore' => 'https://www.nus.edu.sg',
        'KAIST' => 'https://www.kaist.ac.kr',
        'TU Delft' => 'https://www.tudelft.nl',
        'Aalto University' => 'https://www.aalto.fi',
        'University of Toronto' => 'https://www.utoronto.ca',
        'McGill University' => 'https://www.mcgill.ca',
        'Tsinghua University' => 'https://www.tsinghua.edu.cn',
        'KTH Royal Institute of Technology' => 'https://www.kth.se',
        'Politecnico di Milano' => 'https://www.polimi.it',
        'Mohammed VI Polytechnic University' => 'https://www.um6p.ma',
        'University of Warsaw' => 'https://en.uw.edu.pl',
        'Charles University' => 'https://cuni.cz',
        'University of Tokyo (Waseda)' => 'https://www.waseda.jp',
        'Seoul National University' => 'https://www.snu.ac.kr',
        'Technical University of Denmark' => 'https://www.dtu.dk',
        'University of Amsterdam' => 'https://www.uva.nl',
        'National Taiwan University' => 'https://www.ntu.edu.tw',
    ];

    public function run(): void
    {
        foreach (self::UNIVERSITIES as $uni) {
            $uni['website_url'] = self::SITES[$uni['name']] ?? null;
            University::updateOrCreate(['name' => $uni['name']], $uni);
        }
    }
}
