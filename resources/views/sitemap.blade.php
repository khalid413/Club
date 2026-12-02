<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
@foreach ($paths as $path)
    <url>
        <loc>{{ url($path) }}</loc>
@foreach (['fr', 'ar', 'en'] as $code)
        <xhtml:link rel="alternate" hreflang="{{ $code }}" href="{{ url($path) }}?lang={{ $code }}"/>
@endforeach
    </url>
@endforeach
</urlset>
