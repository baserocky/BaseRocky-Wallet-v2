<?php
/**
 * BaseRocky Presale Campaigns Sync API for LiteSpeed / Apache / cPanel Hosting
 * Handles GET, POST, DELETE, and APPROVE/REJECT actions for presale campaigns.
 * Synchronizes across all Web and APK instances in real-time.
 */
@ini_set('display_errors', '0');
error_reporting(0);

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    echo json_encode(['success' => true]);
    exit;
}

$dataFile = __DIR__ . '/config.json';
$presaleFile = __DIR__ . '/presale_campaigns.json';

function safeJsonDecode($raw) {
    if (empty($raw) || !is_string($raw)) return null;
    $trimmed = trim($raw);
    $decoded = json_decode($trimmed, true);
    if (is_array($decoded)) {
        return $decoded;
    }
    $firstBrace = strpos($trimmed, '{');
    $lastBrace = strrpos($trimmed, '}');
    if ($firstBrace !== false && $lastBrace !== false && $lastBrace > $firstBrace) {
        $substr = substr($trimmed, $firstBrace, $lastBrace - $firstBrace + 1);
        $res = json_decode($substr, true);
        if (is_array($res)) return $res;
    }
    $firstBracket = strpos($trimmed, '[');
    $lastBracket = strrpos($trimmed, ']');
    if ($firstBracket !== false && $lastBracket !== false && $lastBracket > $firstBracket) {
        $substr = substr($trimmed, $firstBracket, $lastBracket - $firstBracket + 1);
        $res = json_decode($substr, true);
        if (is_array($res)) return $res;
    }
    return null;
}

function atomicFileWrite($filePath, $content) {
    $dir = dirname($filePath);
    $tempFile = $dir . '/.tmp_ps_' . uniqid('', true) . '.json';
    if (@file_put_contents($tempFile, $content, LOCK_EX) !== false) {
        @chmod($tempFile, 0644);
        if (@rename($tempFile, $filePath)) {
            @chmod($filePath, 0644);
            return true;
        }
        @unlink($tempFile);
    }
    $ret = @file_put_contents($filePath, $content, LOCK_EX);
    @chmod($filePath, 0644);
    return $ret !== false;
}

function getStoredCampaigns() {
    global $dataFile, $presaleFile;
    // 1. Check presale_campaigns.json first
    if (file_exists($presaleFile)) {
        $content = @file_get_contents($presaleFile);
        $decoded = safeJsonDecode($content);
        if (is_array($decoded)) {
            return (isset($decoded['campaigns']) && is_array($decoded['campaigns'])) ? $decoded['campaigns'] : $decoded;
        }
    }
    // 2. Check config.json presaleCampaigns key
    if (file_exists($dataFile)) {
        $content = @file_get_contents($dataFile);
        $decoded = safeJsonDecode($content);
        if (is_array($decoded) && isset($decoded['presaleCampaigns']) && is_array($decoded['presaleCampaigns']) && count($decoded['presaleCampaigns']) > 0) {
            return $decoded['presaleCampaigns'];
        }
    }
    // 3. Fallback defaults
    return [
        [
            'id' => 'brock_main',
            'tokenName' => 'BaseRocky',
            'tokenSymbol' => 'BROCK',
            'networkId' => 'base-mainnet',
            'presaleContractAddress' => '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
            'treasuryRecipientAddress' => '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
            'softCapEth' => 5,
            'hardCapEth' => 25,
            'totalRaisedEth' => 12.8,
            'presalePriceUsd' => 0.0000536,
            'listingPriceUsd' => 0.00015,
            'minBuyEth' => 0.005,
            'maxBuyEth' => 3.0,
            'status' => 'active',
            'description' => 'Official BaseRocky ($BROCK) ecosystem token on Base L2. Sub-second swaps, perpetual staking revenue-share, and trading bot utility.',
            'telegramUrl' => 'https://t.me/baserocky',
            'twitterUrl' => 'https://twitter.com/baserocky',
            'websiteUrl' => 'https://baserocky.com',
            'isVerified' => true,
            'creatorAddress' => '0x395b00F298F2fA982C944c688c2227d8961726aA',
            'createdAt' => 1710000000000
        ]
    ];
}

function saveCampaigns($campaigns) {
    global $dataFile, $presaleFile;
    if (!is_array($campaigns)) return false;
    
    // Save to presale_campaigns.json
    $payload = [
        'success' => true,
        'updatedAt' => round(microtime(true) * 1000),
        'campaigns' => $campaigns
    ];
    atomicFileWrite($presaleFile, json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

    // Also sync into config.json
    if (file_exists($dataFile)) {
        $cfg = safeJsonDecode(@file_get_contents($dataFile));
        if (is_array($cfg)) {
            $cfg['presaleCampaigns'] = $campaigns;
            $cfg['campaigns'] = $campaigns;
            $cfg['updatedAt'] = round(microtime(true) * 1000);
            atomicFileWrite($dataFile, json_encode($cfg, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        }
    }
    return true;
}

$method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper($_SERVER['REQUEST_METHOD']) : 'GET';
$idParam = isset($_GET['id']) ? $_GET['id'] : null;
$actionParam = isset($_GET['action']) ? $_GET['action'] : null;

// GET /api/presale/campaigns
if ($method === 'GET') {
    $campaigns = getStoredCampaigns();
    echo json_encode($campaigns, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    exit;
}

// POST /api/admin/presale/campaigns or bulk
if ($method === 'POST') {
    $raw = file_get_contents('php://input');
    $input = safeJsonDecode($raw);

    $campaigns = getStoredCampaigns();

    // Check if approve/reject via query parameter action
    if ($idParam && $actionParam === 'approve') {
        foreach ($campaigns as &$c) {
            if ($c['id'] === $idParam) {
                $c['status'] = 'active';
            }
        }
        saveCampaigns($campaigns);
        echo json_encode(['success' => true, 'campaigns' => $campaigns]);
        exit;
    }

    if ($idParam && $actionParam === 'reject') {
        foreach ($campaigns as &$c) {
            if ($c['id'] === $idParam) {
                $c['status'] = 'rejected';
                if (isset($input['reason'])) {
                    $c['rejectionReason'] = $input['reason'];
                }
            }
        }
        saveCampaigns($campaigns);
        echo json_encode(['success' => true, 'campaigns' => $campaigns]);
        exit;
    }

    // Bulk save
    if (is_array($input) && isset($input['campaigns']) && is_array($input['campaigns'])) {
        saveCampaigns($input['campaigns']);
        echo json_encode(['success' => true, 'campaigns' => $input['campaigns']]);
        exit;
    }

    // Single add or update
    if (is_array($input) && isset($input['id'])) {
        $found = false;
        foreach ($campaigns as &$existing) {
            if ($existing['id'] === $input['id']) {
                $existing = array_merge($existing, $input);
                $found = true;
                break;
            }
        }
        if (!$found) {
            $campaigns[] = $input;
        }
        saveCampaigns($campaigns);
        echo json_encode(['success' => true, 'campaigns' => $campaigns]);
        exit;
    }

    // If input is a direct array
    if (is_array($input) && isset($input[0]['id'])) {
        saveCampaigns($input);
        echo json_encode(['success' => true, 'campaigns' => $input]);
        exit;
    }

    echo json_encode(['success' => false, 'error' => 'Invalid presale payload']);
    exit;
}

// DELETE /api/admin/presale/campaigns/:id
if ($method === 'DELETE') {
    if (!$idParam) {
        echo json_encode(['success' => false, 'error' => 'Missing campaign ID']);
        exit;
    }
    $campaigns = getStoredCampaigns();
    $filtered = array_values(array_filter($campaigns, function($c) use ($idParam) {
        return $c['id'] !== $idParam;
    }));
    saveCampaigns($filtered);
    echo json_encode(['success' => true, 'campaigns' => $filtered]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
