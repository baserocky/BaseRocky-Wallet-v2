<?php
/**
 * BaseRocky Live Sync & Developer Control API for LiteSpeed / Apache / PHP Hosting
 * Enables instant, bidirectional real-time synchronization between Admin Panel, Web, and APKs.
 */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$dataFile = __DIR__ . '/config.json';

// Handle POST - Save updates from Developer Control / Admin Panel
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        echo json_encode(['success' => false, 'error' => 'No data payload']);
        exit;
    }

    $input = json_decode($raw, true);
    if (!is_array($input)) {
        echo json_encode(['success' => false, 'error' => 'Invalid JSON input']);
        exit;
    }

    $current = [];
    if (file_exists($dataFile)) {
        $existing = json_decode(file_get_contents($dataFile), true);
        if (is_array($existing)) {
            $current = $existing;
        }
    }

    // Merge incoming payload
    foreach ($input as $key => $val) {
        if ($key === 'qrisConfig' && is_array($val)) {
            $current['qrisConfig'] = array_merge($current['qrisConfig'] ?? [], $val);
        } elseif ($key === 'systemFeatures' && is_array($val)) {
            $current['systemFeatures'] = array_merge($current['systemFeatures'] ?? [], $val);
        } elseif ($key === 'protocolFee' && is_array($val)) {
            $current['protocolFee'] = array_merge($current['protocolFee'] ?? [], $val);
        } elseif ($key === 'futuresConfig' && is_array($val)) {
            $current['futuresConfig'] = array_merge($current['futuresConfig'] ?? [], $val);
        } else {
            $current[$key] = $val;
        }
    }

    $current['success'] = true;
    $current['updatedAt'] = round(microtime(true) * 1000);

    @file_put_contents($dataFile, json_encode($current, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

    echo json_encode([
        'success' => true,
        'message' => 'Configuration saved successfully',
        'updatedAt' => $current['updatedAt'],
        'data' => $current
    ]);
    exit;
}

// Handle GET - Read latest configuration for APK and Web
if (file_exists($dataFile)) {
    $content = file_get_contents($dataFile);
    $decoded = json_decode($content, true);
    if (is_array($decoded)) {
        $decoded['success'] = true;
        echo json_encode($decoded, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
        exit;
    }
}

// Default fallback configuration
echo json_encode([
    'success' => true,
    'empty' => true,
    'updatedAt' => round(microtime(true) * 1000),
    'qrisConfig' => [
        'merchantName' => 'ALINA CEL',
        'exchangeRateIdrPerUsd' => 17800,
        'bankName' => 'QRIS All Payment / BCA / Mandiri / GoPay / Dana / OVO',
        'accountHolderName' => 'ALINA CEL / BaseRocky Treasury',
        'accountNumber' => 'QRIS-LIVE-888',
        'autoCreditEnabled' => true,
        'enabled' => true
    ],
    'systemFeatures' => [
        'enableSwaps' => true,
        'enableFuturesTrading' => true,
        'enableBuyCrypto' => true,
        'enablePresaleLaunchpad' => true,
        'enableDApps' => true,
        'enableGoogleDriveBackup' => true,
        'enableFiatWithdrawals' => true,
        'enableReferralSystem' => true,
        'enableP2PGateway' => true,
        'enableMultiAccount' => true,
        'enableBiometrics' => true
    ]
], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
