<!DOCTYPE html>
<html lang="fr">
<body style="margin:0;padding:24px;background:#f3f7fd;font-family:Arial,Helvetica,sans-serif;color:#142845;">
<div style="max-width:560px;margin:auto;background:#fff;border-radius:12px;padding:28px;">
    <h2 style="margin-top:0;">Bienvenue, {{ $member->name }} !</h2>
    <p>Votre demande d’adhésion a été approuvée. Vous pouvez maintenant vous connecter.</p>
    <p style="background:#eff5ff;border-radius:8px;padding:14px;line-height:1.8;">
        Identifiant : <strong dir="ltr">{{ $member->email }}</strong> ou <strong dir="ltr">{{ $member->phone }}</strong><br>
        Mot de passe provisoire : <strong dir="ltr" style="font-size:18px;">{{ $temporaryPassword }}</strong>
    </p>
    <p><a href="{{ $loginUrl }}" style="background:#0c4a9e;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block;">Se connecter</a></p>
    <p style="font-size:13px;color:#4f6280;">Changez ce mot de passe dès votre première connexion (icône de clé en haut de la page).</p>
    <hr style="border:0;border-top:1px solid #e0e9f6;margin:22px 0;">
    <div dir="rtl" style="text-align:right;">
        <h2 style="margin-top:0;">مرحباً بك، {{ $member->name }}!</h2>
        <p>تمت الموافقة على طلب عضويتك. يمكنك الآن تسجيل الدخول.</p>
        <p style="background:#eff5ff;border-radius:8px;padding:14px;line-height:1.8;">
            المعرّف: <strong dir="ltr">{{ $member->email }}</strong> أو <strong dir="ltr">{{ $member->phone }}</strong><br>
            كلمة المرور المؤقتة: <strong dir="ltr" style="font-size:18px;">{{ $temporaryPassword }}</strong>
        </p>
        <p><a href="{{ $loginUrl }}" style="background:#0c4a9e;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block;">تسجيل الدخول</a></p>
        <p style="font-size:13px;color:#4f6280;">غيّر كلمة المرور عند أول دخول (أيقونة المفتاح أعلى الصفحة).</p>
    </div>
    <hr style="border:0;border-top:1px solid #e0e9f6;margin:22px 0;">
    <h2 style="margin-top:0;">Welcome, {{ $member->name }}!</h2>
    <p>Your membership request has been approved. You can now sign in.</p>
    <p style="background:#eff5ff;border-radius:8px;padding:14px;line-height:1.8;">
        Login: <strong dir="ltr">{{ $member->email }}</strong> or <strong dir="ltr">{{ $member->phone }}</strong><br>
        Temporary password: <strong dir="ltr" style="font-size:18px;">{{ $temporaryPassword }}</strong>
    </p>
    <p><a href="{{ $loginUrl }}" style="background:#0c4a9e;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block;">Sign in</a></p>
    <p style="font-size:13px;color:#4f6280;">Please change this password the first time you sign in (key icon at the top of the page).</p>
</div>
</body>
</html>
