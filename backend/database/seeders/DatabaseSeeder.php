<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Artisan;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // User::factory(10)->create();

        User::factory()->create([
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);

        $this->call(UniversitySeeder::class);

        // Master survey import — 44,647 Stack Overflow rows → countries,
        // developers, cost-of-living and education_costs. Reads
        // data_pipeline/data/processed/devcompass_master.csv; the command
        // prints an error and exits cleanly when the CSV is absent.
        Artisan::call('import:master-data');
    }
}
