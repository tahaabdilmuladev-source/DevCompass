<?php

namespace Tests\Unit;

use App\Services\CvTextExtractor;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;
use ZipArchive;

class CvTextExtractorTest extends TestCase
{
    private CvTextExtractor $extractor;

    protected function setUp(): void
    {
        parent::setUp();
        $this->extractor = new CvTextExtractor;
    }

    private function upload(string $path, string $name): UploadedFile
    {
        return new UploadedFile($path, $name, null, null, true);
    }

    /** Minimal but spec-valid PDF with a real xref table. */
    private function makePdf(string $text): string
    {
        $escaped = addcslashes($text, '()\\');
        $stream = "BT /F1 12 Tf 72 720 Td ({$escaped}) Tj ET";
        $objects = [
            '<</Type/Catalog/Pages 2 0 R>>',
            '<</Type/Pages/Kids[3 0 R]/Count 1>>',
            '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
            '<</Length '.strlen($stream).'>>'."stream\n{$stream}\n".'endstream',
            '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
        ];

        $pdf = "%PDF-1.4\n";
        $offsets = [];
        foreach ($objects as $i => $body) {
            $offsets[] = strlen($pdf);
            $pdf .= ($i + 1)." 0 obj\n{$body}\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= 'xref'."\n0 ".(count($objects) + 1)."\n0000000000 65535 f \n";
        foreach ($offsets as $o) {
            $pdf .= sprintf("%010d 00000 n \n", $o);
        }
        $pdf .= 'trailer'."\n<</Size ".(count($objects) + 1)."/Root 1 0 R>>\nstartxref\n{$xref}\n%%EOF";

        return $pdf;
    }

    public function test_extracts_text_from_pdf(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'cvpdf');
        file_put_contents($path, $this->makePdf('Senior Backend Developer PHP Laravel'));

        $text = $this->extractor->extract($this->upload($path, 'cv.pdf'));
        unlink($path);

        $this->assertStringContainsString('Senior Backend Developer', $text);
        $this->assertStringContainsString('Laravel', $text);
    }

    public function test_extracts_text_from_docx(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'cvdocx').'.docx';
        $zip = new ZipArchive;
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $zip->addFromString('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Frontend Engineer React TypeScript</w:t></w:r></w:p></w:body></w:document>');
        $zip->close();

        $text = $this->extractor->extract($this->upload($path, 'cv.docx'));
        unlink($path);

        $this->assertStringContainsString('Frontend Engineer', $text);
        $this->assertStringContainsString('TypeScript', $text);
    }

    public function test_rejects_non_zip_docx(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'cvbad').'.docx';
        file_put_contents($path, 'this is not a zip');

        $this->expectException(\RuntimeException::class);
        try {
            $this->extractor->extract($this->upload($path, 'cv.docx'));
        } finally {
            unlink($path);
        }
    }

    public function test_redacts_pii_but_keeps_plain_numbers(): void
    {
        $text = 'John Doe john@example.com https://portfolio.dev/cv +1 415 555 0132 '
            .'Senior engineer, 8 years experience, salary target $120k, 2024 graduation.';

        $redacted = $this->extractor->redactPii($text);

        $this->assertStringNotContainsString('john@example.com', $redacted);
        $this->assertStringNotContainsString('portfolio.dev', $redacted);
        $this->assertStringNotContainsString('415 555 0132', $redacted);
        $this->assertStringContainsString('[email]', $redacted);
        $this->assertStringContainsString('[phone]', $redacted);
        // Experience/salary/year figures must survive — they drive matching.
        $this->assertStringContainsString('8 years', $redacted);
        $this->assertStringContainsString('$120k', $redacted);
        $this->assertStringContainsString('2024', $redacted);
    }
}
