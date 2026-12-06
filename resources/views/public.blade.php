<!DOCTYPE html>
<html lang="{{ $locale }}" dir="{{ $locale === 'ar' ? 'rtl' : 'ltr' }}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}"><meta name="theme-color" content="#0a2a5c">
<title>{{ $meta['title'] }}</title>
<meta name="description" content="{{ $meta['description'] }}">
<link rel="canonical" href="{{ $meta['url'] }}">
@foreach ($meta['alternates'] as $code => $alternate)
<link rel="alternate" hreflang="{{ $code }}" href="{{ $alternate }}">
@endforeach
<meta property="og:site_name" content="Club Élite des Jeunes"><meta property="og:type" content="{{ $meta['type'] }}">
<meta property="og:title" content="{{ $meta['title'] }}"><meta property="og:description" content="{{ $meta['description'] }}">
<meta property="og:url" content="{{ $meta['url'] }}"><meta property="og:image" content="{{ $meta['image'] }}">
<meta property="og:locale" content="{{ ['fr' => 'fr_FR', 'ar' => 'ar_MA', 'en' => 'en_GB'][$locale] }}">
@if ($meta['imageIsDefault'])
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
@endif
<meta property="og:image:alt" content="{{ $meta['title'] }}">
@foreach (array_diff(['fr', 'ar', 'en'], [$locale]) as $other)
<meta property="og:locale:alternate" content="{{ ['fr' => 'fr_FR', 'ar' => 'ar_MA', 'en' => 'en_GB'][$other] }}">
@endforeach
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{{ $meta['title'] }}"><meta name="twitter:description" content="{{ $meta['description'] }}"><meta name="twitter:image" content="{{ $meta['image'] }}">
<script type="application/ld+json">{!! json_encode($meta['schema'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) !!}</script>
<link rel="preload" href="/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="manifest" href="/manifest.webmanifest"><meta name="application-name" content="C.Elite"><meta name="apple-mobile-web-app-title" content="C.Elite"><link rel="apple-touch-icon" sizes="180x180" href="/app-icons/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="/app-icons/club-192.png">
<script>window.__SITE__ = {!! json_encode($siteData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) !!};</script>
@viteReactRefresh
@vite(['resources/js/public.jsx'])
</head>
<body><div id="public-root"></div><noscript><h1>{{ $meta['title'] }}</h1><p>{{ $meta['description'] }}</p></noscript></body>
</html>
