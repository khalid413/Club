<!DOCTYPE html>
<html lang="{{ $locale }}" dir="{{ $locale === 'ar' ? 'rtl' : 'ltr' }}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}"><meta name="theme-color" content="#0a2a5c">
<meta name="description" content="Club Élite des Jeunes — ateliers, rencontres et initiatives pour les jeunes. نادي نخبة الشباب">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap">
<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png">
<link rel="icon" href="/images/club/club-logo.png">
<title>Club Élite des Jeunes · نادي نخبة الشباب</title>
@viteReactRefresh
@vite(['resources/js/public.jsx'])
</head>
<body><div id="public-root"></div></body>
</html>
