<!DOCTYPE html>
<html lang="{{ $locale }}" dir="{{ $locale === 'ar' ? 'rtl' : 'ltr' }}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}"><meta name="theme-color" content="#1255d5">
<meta name="description" content="Club Élite des Jeunes — un lieu pour apprendre, créer et agir ensemble. نادي نخبة الشباب">
<link rel="icon" href="/images/club/club-logo.png">
<title>Club Élite des Jeunes · نادي نخبة الشباب</title>
@viteReactRefresh
@vite(['resources/js/public.jsx'])
</head>
<body><div id="public-root"></div></body>
</html>
