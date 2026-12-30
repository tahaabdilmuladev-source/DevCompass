<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Smalot\PdfParser\Parser;
use ZipArchive;

/**
 * Extracts plain text from an uploaded CV (PDF or DOCX) entirely in memory.
 * The uploaded temp file is never moved into storage — Laravel discards it
 * after the request, and nothing here persists it.
 */
class CvTextExtractor
{
    public function extract(UploadedFile $file): string
    {
        $path = $file->getRealPath();
        if (! is_string($path) || $path === '' || ! is_file($path)) {
            throw new \RuntimeException('Uploaded file is not readable.');
        }

        $extension = strtolower($file->getClientOriginalExtension());

        return match ($extension) {
            'pdf' => $this->fromPdf($path),
            'docx' => $this->fromDocx($path),
            default => throw new \RuntimeException("Unsupported CV format: {$extension}"),
        };
    }

    private function fromPdf(string $path): string
    {
        return (new Parser)->parseFile($path)->getText();
    }

    private function fromDocx(string $path): string
    {
        $zip = new ZipArchive;
        if ($zip->open($path) !== true) {
            throw new \RuntimeException('DOCX file is not a valid zip archive.');
        }

        try {
            $xml = $zip->getFromName('word/document.xml');
        } finally {
            $zip->close();
        }

        if (! is_string($xml) || $xml === '') {
            throw new \RuntimeException('DOCX is missing word/document.xml.');
        }

        // WordprocessingML splits text across <w:t> runs; stripping tags and
        // decoding entities recovers readable plain text.
        $text = html_entity_decode(
            (string) preg_replace('/<[^>]+>/', ' ', $xml),
            ENT_QUOTES | ENT_XML1,
            'UTF-8'
        );

        return (string) preg_replace('/[ \t]+/', ' ', $text);
    }

    /**
     * Strip obvious personal data before the text leaves for the AI provider:
     * URLs, email addresses and phone-number-looking digit runs.
     */
    public function redactPii(string $text): string
    {
        $text = (string) preg_replace('~https?://\S+|www\.\S+~i', '[url]', $text);
        $text = (string) preg_replace('~[\w.+-]+@[\w-]+\.[\w.]+~', '[email]', $text);
        // Phone-like sequences: optional country code, then grouped digits —
        // requires at least 8 digits total so plain numbers (years, salaries)
        // survive untouched.
        $text = (string) preg_replace_callback(
            '~\+?\d[\d\s().-]{6,}\d~',
            function (array $m): string {
                $digits = preg_replace('/\D/', '', $m[0]);

                return strlen($digits) >= 8 ? '[phone]' : $m[0];
            },
            $text
        );

        return $text;
    }
}
