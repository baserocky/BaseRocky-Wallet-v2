<?php
/**
 * BaseRocky Live Sync & Developer Control API for LiteSpeed / Apache / cPanel Hosting
 * Ensures rock-solid, bidirectional real-time synchronization between Admin Panel, Web, and APKs.
 */
@ini_set('display_errors', '0');
error_reporting(0);

// Unrestricted CORS headers so APK (Capacitor/WebView/file://), localhost, and web can sync without restriction
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

// Handle preflight OPTIONS
if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    echo json_encode(['success' => true]);
    exit;
}

$dataFile = __DIR__ . '/config.json';

/**
 * Robust JSON decoder that safely parses even if the string was corrupted with trailing garbage
 */
function safeJsonDecode($raw) {
    if (empty($raw) || !is_string($raw)) return null;
    $trimmed = trim($raw);
    $decoded = json_decode($trimmed, true);
    if (is_array($decoded)) {
        return $decoded;
    }
    // Attempt rescue: locate matching outer braces
    $firstBrace = strpos($trimmed, '{');
    $lastBrace = strrpos($trimmed, '}');
    if ($firstBrace !== false && $lastBrace !== false && $lastBrace > $firstBrace) {
        $substr = substr($trimmed, $firstBrace, $lastBrace - $firstBrace + 1);
        $res = json_decode($substr, true);
        if (is_array($res)) {
            return $res;
        }
    }
    return null;
}

/**
 * Atomic and secure file writer with LOCK_EX and chmod 0644 for LiteSpeed compatibility
 */
function atomicFileWrite($filePath, $content) {
    $dir = dirname($filePath);
    $tempFile = $dir . '/.tmp_cfg_' . uniqid('', true) . '.json';
    if (@file_put_contents($tempFile, $content, LOCK_EX) !== false) {
        @chmod($tempFile, 0644);
        if (@rename($tempFile, $filePath)) {
            @chmod($filePath, 0644);
            return true;
        }
        @unlink($tempFile);
    }
    // Direct write fallback
    $ret = @file_put_contents($filePath, $content, LOCK_EX);
    @chmod($filePath, 0644);
    return $ret !== false;
}

// Handle POST request - Save or update configuration from Admin Panel
if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        $raw = isset($_POST['data']) ? $_POST['data'] : '';
    }

    $input = safeJsonDecode($raw);
    if (!is_array($input)) {
        echo json_encode([
            'success' => false,
            'error' => 'Invalid JSON input',
            'updatedAt' => round(microtime(true) * 1000)
        ]);
        exit;
    }

    $current = [];
    if (file_exists($dataFile)) {
        $existing = safeJsonDecode(file_get_contents($dataFile));
        if (is_array($existing)) {
            $current = $existing;
        }
    }

    // Deep merge configuration properties
    foreach ($input as $key => $val) {
        if ($key === 'qrisConfig' && is_array($val)) {
            $current['qrisConfig'] = array_merge(is_array($current['qrisConfig'] ?? null) ? $current['qrisConfig'] : [], $val);
        } elseif ($key === 'systemFeatures' && is_array($val)) {
            $current['systemFeatures'] = array_merge(is_array($current['systemFeatures'] ?? null) ? $current['systemFeatures'] : [], $val);
        } elseif ($key === 'protocolFee' && is_array($val)) {
            $current['protocolFee'] = array_merge(is_array($current['protocolFee'] ?? null) ? $current['protocolFee'] : [], $val);
        } elseif ($key === 'futuresConfig' && is_array($val)) {
            $current['futuresConfig'] = array_merge(is_array($current['futuresConfig'] ?? null) ? $current['futuresConfig'] : [], $val);
        } elseif ($key === 'priceOverrides' && is_array($val)) {
            $current['priceOverrides'] = array_merge(is_array($current['priceOverrides'] ?? null) ? $current['priceOverrides'] : [], $val);
        } elseif ($key === 'accountBalances' && is_array($val)) {
            $current['accountBalances'] = array_merge(is_array($current['accountBalances'] ?? null) ? $current['accountBalances'] : [], $val);
        } elseif ($key === 'presaleCampaigns' && is_array($val)) {
            $current['presaleCampaigns'] = $val;
            $presalePayload = [
                'success' => true,
                'updatedAt' => round(microtime(true) * 1000),
                'campaigns' => $val
            ];
            atomicFileWrite(__DIR__ . '/presale_campaigns.json', json_encode($presalePayload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        } else {
            $current[$key] = $val;
        }
    }

    $current['success'] = true;
    $current['updatedAt'] = round(microtime(true) * 1000);

    $encoded = json_encode($current, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    $writeOk = atomicFileWrite($dataFile, $encoded);

    echo json_encode([
        'success' => true,
        'savedToFile' => $writeOk,
        'message' => 'Configuration saved successfully',
        'updatedAt' => $current['updatedAt'],
        'data' => $current
    ]);
    exit;
}

// Handle GET request - Retrieve latest configuration for APK and Web
if (file_exists($dataFile)) {
    $content = @file_get_contents($dataFile);
    $decoded = safeJsonDecode($content);
    if (is_array($decoded)) {
        $decoded['success'] = true;
        if (!isset($decoded['updatedAt'])) {
            $decoded['updatedAt'] = round(microtime(true) * 1000);
        }
        echo json_encode($decoded, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
        exit;
    }
}

// Fallback baseline configuration
echo json_encode([
    'success' => true,
    'fallback' => true,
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
        'depositEnabled' => true,
        'withdrawEnabled' => true,
        'swapEnabled' => true,
        'presaleEnabled' => true,
        'futuresEnabled' => true,
        'dappsEnabled' => true,
        'qrisEnabled' => true,
        'sendEnabled' => true,
        'maintenanceMode' => false,
        'maintenanceNotice' => 'Sistem BaseRocky sedang dalam pemeliharaan terencana.',
        'announcementNotice' => '',
        'minDepositUsd' => 1,
        'minWithdrawUsd' => 2,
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
