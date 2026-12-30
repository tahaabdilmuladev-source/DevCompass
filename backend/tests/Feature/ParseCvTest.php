<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;
use ZipArchive;

class ParseCvTest extends TestCase
{
    use RefreshDatabase;

    private function authed(): array
    {
        $user = User::create([
            'name' => 'CV User',
            'email' => 'cv'.fake()->unique()->numberBetween(1, 99999).'@test.dev',
            'password' => 'password123',
        ]);

        return [$user, $user->createToken('cv-test')->plainTextToken];
    }

    /** Build a real (minimal) .docx zip in a temp path. */
    private function makeDocx(string $text): string
    {
        $path = tempnam(sys_get_temp_dir(), 'cvtest').'.docx';
        $zip = new ZipArchive;
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
        $zip->addFromString('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
        $zip->addFromString('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'
            .htmlspecialchars($text, ENT_XML1)
            .'</w:t></w:r></w:p></w:body></w:document>');
        $zip->close();

        return $path;
    }

    private function docxUpload(string $text = 'Senior Laravel Developer with 6 years of PHP experience. Email me at cv@example.com or +1 415 555 0132. Prefer Europe and Remote roles.'): UploadedFile
    {
        return new UploadedFile(
            $this->makeDocx($text),
            'cv.docx',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            null,
            true // test mode — bypasses is_uploaded_file()
        );
    }

    public function test_parse_cv_requires_authentication(): void
    {
        $this->post('/api/ai/parse-cv', ['file' => $this->docxUpload()])
            ->assertUnauthorized();
    }

    public function test_parse_cv_rejects_invalid_file_type(): void
    {
        [, $token] = $this->authed();

        $this->withToken($token)->post('/api/ai/parse-cv', [
            'file' => UploadedFile::fake()->create('cv.txt', 10, 'text/plain'),
        ])->assertUnprocessable();
    }

    public function test_parse_cv_rejects_oversized_file(): void
    {
        [, $token] = $this->authed();

        // max:2048 is kilobytes → 3 MB must fail.
        $this->withToken($token)->post('/api/ai/parse-cv', [
            'file' => UploadedFile::fake()->create('cv.pdf', 3000, 'application/pdf'),
        ])->assertUnprocessable();
    }

    public function test_parse_cv_returns_profile_shape_via_fallback(): void
    {
        config(['services.gemini.key' => null]); // force deterministic fallback
        Http::fake(); // never hit the network even if a key leaks in
        [, $token] = $this->authed();

        $res = $this->withToken($token)->post('/api/ai/parse-cv', [
            'file' => $this->docxUpload(),
        ]);

        $res->assertOk()->assertJsonStructure([
            'role', 'years_experience', 'tech_stack', 'education_level',
            'preferred_regions', 'summary_notes', 'source', 'model',
        ])->assertJsonPath('source', 'fallback');

        $this->assertSame([6], [$res->json('years_experience')]);
        $this->assertContains('PHP', $res->json('tech_stack'));
        $this->assertContains('Europe', $res->json('preferred_regions'));
        Http::assertNothingSent();
    }

    public function test_parse_cv_uses_gemini_when_key_configured(): void
    {
        config(['services.gemini.key' => 'test-cv-key']);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                ['text' => json_encode([
                                    'role' => 'Senior Backend Engineer',
                                    'years_experience' => 7,
                                    'tech_stack' => ['PHP', 'Laravel', 'AWS'],
                                    'education_level' => 'bachelor',
                                    'preferred_regions' => ['Europe'],
                                    'summary_notes' => 'Strong backend profile.',
                                ])],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);
        [, $token] = $this->authed();

        $res = $this->withToken($token)->post('/api/ai/parse-cv', [
            'file' => $this->docxUpload(),
        ]);

        $res->assertOk()
            ->assertJsonPath('source', 'gemini')
            ->assertJsonPath('role', 'Senior Backend Engineer')
            ->assertJsonPath('years_experience', 7)
            ->assertJsonPath('education_level', 'bachelor');

        Http::assertSent(fn ($r) => $r->hasHeader('x-goog-api-key', 'test-cv-key'));
    }

    public function test_parse_cv_leaves_no_file_in_storage(): void
    {
        config(['services.gemini.key' => null]);
        [, $token] = $this->authed();

        $before = Storage::disk('local')->allFiles();
        $this->withToken($token)->post('/api/ai/parse-cv', [
            'file' => $this->docxUpload(),
        ])->assertOk();
        $after = Storage::disk('local')->allFiles();

        $this->assertSame($before, $after);
    }
}
