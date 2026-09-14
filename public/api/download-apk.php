<?php
/**
 * BaseRocky Wallet - Smart APK Download & Mirror Redirector
 * Ensures users always download the genuine, uncorrupted Android APK package.
 */
@ini_set('display_errors', '0');
error_reporting(0);

$apkFileName = 'BaseRocky-Wallet-v6.4.0.apk';
$defaultReleaseUrl = 'https://github.com/baserocky/baserocky/releases/latest/download/' . $apkFileName;

// Check if dynamic GitHub release info exists
$infoFile = __DIR__ . '/apk-release.json';
if (file_exists($infoFile)) {
    $infoData = @json_decode(@file_get_contents($infoFile), true);
    if (!empty($infoData['releaseUrl'])) {
        $defaultReleaseUrl = $infoData['releaseUrl'];
    }
}

// Candidates for APK binary location on disk (cPanel / Apache / LiteSpeed)
$candidates = [
    __DIR__ . '/../' . $apkFileName,
    __DIR__ . '/../baserocky-wallet.apk',
    dirname(__DIR__) . '/' . $apkFileName,
    dirname(__DIR__) . '/baserocky-wallet.apk',
    $_SERVER['DOCUMENT_ROOT'] . '/' . $apkFileName,
    $_SERVER['DOCUMENT_ROOT'] . '/baserocky-wallet.apk'
];

$validApkPath = null;
foreach ($candidates as $candidate) {
    if (@file_exists($candidate) && @filesize($candidate) > 1000000) { // Real APK binary is > 1MB
        $validApkPath = $candidate;
        break;
    }
}

if ($validApkPath) {
    // Clear any output buffer
    if (ob_get_level()) {
        ob_end_clean();
    }

    header('Content-Type: application/vnd.android.package-archive');
    header('Content-Disposition: attachment; filename="' . $apkFileName . '"');
    header('Content-Length: ' . (string)filesize($validApkPath));
    header('Cache-Control: public, max-age=86400, must-revalidate');
    header('Pragma: public');
    header('Expires: 0');
    header('X-Content-Type-Options: nosniff');
    header('X-Android-Package: com.baserocky.wallet');

    $file = fopen($validApkPath, 'rb');
    if ($file) {
        while (!feof($file)) {
            echo fread($file, 1048576); // 1MB chunks
            flush();
        }
        fclose($file);
    } else {
        readfile($validApkPath);
    }
    exit;
}

// Fallback: If APK binary is still being synced or not yet on web host, redirect to GitHub Release
header('Cache-Control: no-cache, no-store, must-revalidate');
header('Location: ' . $defaultReleaseUrl, true, 302);
exit;
