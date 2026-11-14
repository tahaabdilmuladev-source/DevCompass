<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Country;
use App\Models\CostOfLiving;
use App\Models\EducationCost;
use App\Models\Developer;
use Illuminate\Support\Facades\DB;

class ImportMasterData extends Command
{
    // The command you will type in the terminal
    protected $signature = 'import:master-data';
    protected $description = 'Import the cleaned DevCompass master CSV into MySQL';

    public function handle()
    {
        // Path pointing back to the Python data pipeline folder
        $path = base_path('../data_pipeline/data/processed/devcompass_master.csv');
        
        if (!file_exists($path)) {
            $this->error("CSV not found at: {$path}");
            $this->info("Make sure the path matches your folder structure!");
            return;
        }

        $this->info("Opening CSV file...");
        $file = fopen($path, 'r');
        $headers = fgetcsv($file); // Read headers

        $this->info("Importing data. This might take a minute for 47,500 rows...");
        
        $developerBatch = [];
        $countryCache = []; // Cache to avoid hitting the DB for the same country twice

        // Start a transaction so if it fails, it rolls back cleanly
        DB::beginTransaction();

        try {
            $count = 0;
            while (($row = fgetcsv($file)) !== false) {
                // Map the row data to the CSV headers
                $data = array_combine($headers, $row);

                $countryName = $data['Country'];
                
                // 1. Create Country if we haven't seen it yet
                if (!isset($countryCache[$countryName])) {
                    $country = Country::firstOrCreate(
                        ['name' => $countryName],
                        [
                            'abbreviation' => $data['Abbreviation'] ?? null,
                            'official_language' => $data['Official language'] ?? null,
                        ]
                    );
                    
                    $countryCache[$countryName] = $country->id;

                    // 2. Insert Cost of Living mapping
                    CostOfLiving::firstOrCreate(
                        ['country_id' => $country->id],
                        [
                            'cost_of_living_index' => $data['Cost of Living Index'] ?: null,
                            'local_purchasing_power_index' => $data['Local Purchasing Power Index'] ?: null,
                        ]
                    );

                    // 3. Insert Education mapping
                    EducationCost::firstOrCreate(
                        ['country_id' => $country->id],
                        [
                            'avg_tuition_usd' => $data['Avg_Tuition_USD'] ?: null,
                            'avg_student_rent_usd' => $data['Avg_Student_Rent_USD'] ?: null,
                        ]
                    );
                }

                // 4. Prepare Developer record for the batch
                $developerBatch[] = [
                    'country_id' => $countryCache[$countryName],
                    'ed_level' => $data['EdLevel'] ?: null,
                    'years_code_pro' => $data['YearsCodePro'] ?: null,
                    'dev_type' => $data['DevType'] ?: null,
                    'languages' => $data['LanguageHaveWorkedWith'] ?: null,
                    'converted_comp_yearly' => $data['ConvertedCompYearly'] ?: null,
                    'remote_work' => $data['RemoteWork'] ?: null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ];

                $count++;

                // Insert in batches of 1,000 to save memory and drastically speed up the import
                if ($count % 1000 === 0) {
                    Developer::insert($developerBatch);
                    $developerBatch = []; // Reset batch
                    $this->info("Imported {$count} developers...");
                }
            }

            // Insert any remaining records that didn't hit the 1,000 mark at the very end
            if (!empty($developerBatch)) {
                Developer::insert($developerBatch);
            }

            DB::commit();
            $this->info("✅ SUCCESS: Imported {$count} developers and all related country data into MySQL!");

        } catch (\Exception $e) {
            DB::rollBack();
            $this->error("Import failed: " . $e->getMessage());
        }

        fclose($file);
    }
}