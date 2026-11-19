<?php
/**
 * BaseRocky Wallet - PHP Backend Proxy for Live Stock Quotes, OHLCV Charts & Official Logos
 * Supports cPanel / Apache / LiteSpeed static+PHP deployments.
 */
@ini_set('display_errors', '0');
error_reporting(0);

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$action = isset($_GET['action']) ? strtolower(trim($_GET['action'])) : 'quotes';
$symbolParam = isset($_GET['symbol']) ? strtoupper(preg_replace('/[^A-Z0-9._-]/', '', $_GET['symbol'])) : '';

$REGISTRY = [
    'QQQ'   => ['yahoo' => 'QQQ',     'slug' => 'invesco',                          'region' => 'global'],
    'SPY'   => ['yahoo' => 'SPY',     'slug' => 'spdr-sandp500-etf-tr',              'region' => 'global'],
    'NVDA'  => ['yahoo' => 'NVDA',    'slug' => 'nvidia',                           'region' => 'global'],
    'MU'    => ['yahoo' => 'MU',      'slug' => 'micron-technology',                'region' => 'global'],
    'AMD'   => ['yahoo' => 'AMD',     'slug' => 'advanced-micro-devices',           'region' => 'global'],
    'SPCX'  => ['yahoo' => 'SPCX',    'slug' => 'spacex',                           'region' => 'global'],
    'AAPL'  => ['yahoo' => 'AAPL',    'slug' => 'apple',                            'region' => 'global'],
    'SNDK'  => ['yahoo' => 'SNDK',    'slug' => 'sandisk',                          'region' => 'global'],
    'TSLA'  => ['yahoo' => 'TSLA',    'slug' => 'tesla',                            'region' => 'global'],
    'MSFT'  => ['yahoo' => 'MSFT',    'slug' => 'microsoft',                        'region' => 'global'],
    'GOOGL' => ['yahoo' => 'GOOGL',   'slug' => 'alphabet',                         'region' => 'global'],
    'AMZN'  => ['yahoo' => 'AMZN',    'slug' => 'amazon',                           'region' => 'global'],
    'META'  => ['yahoo' => 'META',    'slug' => 'meta-platforms',                   'region' => 'global'],
    'COIN'  => ['yahoo' => 'COIN',    'slug' => 'coinbase',                         'region' => 'global'],
    'GLD'   => ['yahoo' => 'GLD',     'slug' => 'spdr-gold-trust',                  'region' => 'global'],
    'SLV'   => ['yahoo' => 'SLV',     'slug' => 'ishares',                          'region' => 'global'],
    'USO'   => ['yahoo' => 'USO',     'slug' => 'uscf-fund',                        'region' => 'global'],
    'TLT'   => ['yahoo' => 'TLT',     'slug' => 'ishares',                          'region' => 'global'],
    'BBCA'  => ['yahoo' => 'BBCA.JK', 'slug' => 'bank-central-asia',                'region' => 'indonesia'],
    'BBRI'  => ['yahoo' => 'BBRI.JK', 'slug' => 'bank-rakyat-indonesia',            'region' => 'indonesia'],
    'BMRI'  => ['yahoo' => 'BMRI.JK', 'slug' => 'bank-mandiri',                     'region' => 'indonesia'],
    'BBNI'  => ['yahoo' => 'BBNI.JK', 'slug' => 'bank-negara-indonesia-persero-tbk','region' => 'indonesia'],
    'AMMN'  => ['yahoo' => 'AMMN.JK', 'slug' => 'amman-min-inter-rp-1285',          'region' => 'indonesia'],
    'BREN'  => ['yahoo' => 'BREN.JK', 'slug' => 'barito-pacific',                   'region' => 'indonesia'],
    'TLKM'  => ['yahoo' => 'TLKM.JK', 'slug' => 'telekom-indonesia',                'region' => 'indonesia'],
    'ASII'  => ['yahoo' => 'ASII.JK', 'slug' => 'astra-international',              'region' => 'indonesia'],
    'GOTO'  => ['yahoo' => 'GOTO.JK', 'slug' => 'goto-gojek-tokopedia-rp-1',        'region' => 'indonesia'],
    'BRIS'  => ['yahoo' => 'BRIS.JK', 'slug' => 'bank-syariah-indonesia',           'region' => 'indonesia'],
    'ADRO'  => ['yahoo' => 'ADRO.JK', 'slug' => 'adaro-energy-tbk',                 'region' => 'indonesia'],
    'ANTM'  => ['yahoo' => 'ANTM.JK', 'slug' => 'antam',                            'region' => 'indonesia'],
    'ICBP'  => ['yahoo' => 'ICBP.JK', 'slug' => 'indofood-cbp',                     'region' => 'indonesia'],
    'INDF'  => ['yahoo' => 'INDF.JK', 'slug' => 'indofood',                         'region' => 'indonesia'],
    'UNVR'  => ['yahoo' => 'UNVR.JK', 'slug' => 'unilever',                         'region' => 'indonesia'],
    'KLBF'  => ['yahoo' => 'KLBF.JK', 'slug' => 'kalbe-farma',                      'region' => 'indonesia'],
];

function http_request($url, $method = 'GET', $body = null, $headers = [], $timeout = 6) {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, $timeout);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 4);
        curl_setopt($ch, CURLOPT_USERAGENT, 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36');
        if ($method === 'POST') {
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        }
        if (!empty($headers)) {
            curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
        }
        $resp = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $ct = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
        curl_close($ch);
        return [$code, $ct, $resp];
    }
    $ctx = stream_context_create([
        'http' => [
            'method' => $method,
            'header' => implode("\r\n", array_merge(['User-Agent: Mozilla/5.0'], $headers)),
            'content' => $body ?? '',
            'timeout' => $timeout,
            'ignore_errors' => true,
        ]
    ]);
    $resp = @file_get_contents($url, false, $ctx);
    return [$resp !== false ? 200 : 500, '', $resp];
}

function get_live_usd_idr() {
    list($code, $ct, $body) = http_request('https://open.er-api.com/v6/latest/USD', 'GET', null, [], 4);
    if ($code >= 200 && $code < 300 && $body) {
        $json = @json_decode($body, true);
        $rate = isset($json['rates']['IDR']) ? (float)$json['rates']['IDR'] : 0;
        if ($rate > 1000) return $rate;
    }
    return 18250.0;
}

function format_compact_usd($vol) {
    if ($vol >= 1000000000) return '$' . number_format($vol / 1000000000, 2, '.', '') . 'B';
    if ($vol >= 1000000) return '$' . number_format($vol / 1000000, 2, '.', '') . 'M';
    if ($vol >= 1000) return '$' . number_format($vol / 1000, 1, '.', '') . 'K';
    return '$' . (string)round($vol);
}

// =========================================================================
// 1. LOGO PROXY ACTION
// =========================================================================
if ($action === 'logo') {
    if (!$symbolParam) {
        http_response_code(400);
        exit;
    }
    $slug = isset($REGISTRY[$symbolParam]) ? $REGISTRY[$symbolParam]['slug'] : '';
    if (!$slug) {
        list($sc, $sct, $sbody) = http_request('https://symbol-search.tradingview.com/symbol_search/v3/?text=' . urlencode($symbolParam) . '&hl=0&lang=en&domain=production');
        if ($sc >= 200 && $sc < 300 && $sbody) {
            $sj = @json_decode($sbody, true);
            foreach (($sj['symbols'] ?? []) as $item) {
                if (!empty($item['logoid'])) {
                    $slug = $item['logoid'];
                    break;
                }
            }
        }
    }
    if ($slug) {
        list($lc, $lct, $lbody) = http_request('https://s3-symbol-logo.tradingview.com/' . $slug . '--big.svg');
        if ($lc >= 200 && $lc < 300 && $lbody && strlen($lbody) > 50) {
            header('Content-Type: ' . ($lct ?: 'image/svg+xml'));
            header('Cache-Control: public, max-age=86400');
            echo $lbody;
            exit;
        }
    }
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'error' => 'Logo unavailable']);
    exit;
}

// =========================================================================
// 2. STOCK OHLCV CHART ACTION
// =========================================================================
if ($action === 'chart') {
    header('Content-Type: application/json');
    if (!$symbolParam) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Missing symbol']);
        exit;
    }
    $tf = isset($_GET['timeframe']) ? strtolower(trim($_GET['timeframe'])) : '15m';
    $entry = $REGISTRY[$symbolParam] ?? ['yahoo' => $symbolParam, 'region' => 'global'];
    $yahooSymbol = $entry['yahoo'];
    $isIdr = ($entry['region'] === 'indonesia');

    $range = '5d';
    $interval = '15m';
    $aggregate4h = false;
    if (in_array($tf, ['1s', '1d', '5s', '5d', '15s', '15d', '1m'])) {
        $range = '1d'; $interval = '1m';
    } elseif ($tf === '5m') {
        $range = '5d'; $interval = '5m';
    } elseif ($tf === '30m') {
        $range = '1mo'; $interval = '30m';
    } elseif (in_array($tf, ['1h', '1j', '2h', '2j'])) {
        $range = '1mo'; $interval = '1h';
    } elseif (in_array($tf, ['4h', '4j', '6h', '6j', '8h', '8j', '12h', '12j'])) {
        $range = '3mo'; $interval = '1h'; $aggregate4h = true;
    } elseif (in_array($tf, ['3d', '3h']) || (isset($_GET['timeframe']) && $_GET['timeframe'] === '1D')) {
        $range = '3mo'; $interval = '1d';
    } elseif (in_array($tf, ['1w', '1m_tf', '1y', 'all'])) {
        $range = '1y'; $interval = '1wk';
    }

    $fx = $isIdr ? get_live_usd_idr() : 1.0;
    $yUrl = 'https://query1.finance.yahoo.com/v8/finance/chart/' . urlencode($yahooSymbol) . '?range=' . urlencode($range) . '&interval=' . urlencode($interval);
    list($yc, $yct, $ybody) = http_request($yUrl);
    if ($yc >= 200 && $yc < 300 && $ybody) {
        $json = @json_decode($ybody, true);
        $res0 = $json['chart']['result'][0] ?? null;
        if ($res0 && !empty($res0['timestamp'])) {
            $meta = $res0['meta'] ?? [];
            $isIdr = strtoupper((string)($meta['currency'] ?? '')) === 'IDR' || $isIdr;
            $div = $isIdr ? ($fx > 1000 ? $fx : get_live_usd_idr()) : 1.0;
            $ts = $res0['timestamp'];
            $q = $res0['indicators']['quote'][0] ?? [];
            $candles = [];
            foreach ($ts as $i => $t) {
                $o = $q['open'][$i] ?? null;
                $h = $q['high'][$i] ?? null;
                $l = $q['low'][$i] ?? null;
                $c = $q['close'][$i] ?? null;
                if (is_numeric($o) && is_numeric($h) && is_numeric($l) && is_numeric($c) && $o > 0 && $c > 0) {
                    $candles[] = [
                        'time' => (int)$t * 1000,
                        'open' => (float)$o / $div,
                        'high' => (float)$h / $div,
                        'low' => (float)$l / $div,
                        'close' => (float)$c / $div,
                        'volume' => is_numeric($q['volume'][$i] ?? null) ? (float)$q['volume'][$i] : 0
                    ];
                }
            }
            if ($aggregate4h && count($candles) > 4) {
                $bucketed = [];
                for ($i = 0; $i < count($candles); $i += 4) {
                    $slice = array_slice($candles, $i, 4);
                    if (!$slice) continue;
                    $bucketed[] = [
                        'time' => $slice[0]['time'],
                        'open' => $slice[0]['open'],
                        'high' => max(array_column($slice, 'high')),
                        'low' => min(array_column($slice, 'low')),
                        'close' => $slice[count($slice) - 1]['close'],
                        'volume' => array_sum(array_column($slice, 'volume'))
                    ];
                }
                $candles = $bucketed;
            }
            echo json_encode(['success' => true, 'symbol' => $symbolParam, 'usdIdrRate' => $fx, 'candles' => $candles]);
            exit;
        }
    }
    http_response_code(502);
    echo json_encode(['success' => false, 'error' => 'Chart fetch failed']);
    exit;
}

// =========================================================================
// 3. BATCH QUOTES ACTION (TradingView Global Scan + FX)
// =========================================================================
header('Content-Type: application/json');
header('Cache-Control: no-cache, no-store, must-revalidate');

$extraRaw = isset($_GET['extra']) ? trim($_GET['extra']) : '';
$tickers = [];
$symRegion = [];

foreach ($REGISTRY as $sym => $info) {
    $symRegion[$sym] = $info['region'];
    if ($info['region'] === 'indonesia') {
        $tickers[] = 'IDX:' . $sym;
    } elseif (in_array($sym, ['SPY', 'GLD', 'SLV', 'USO'])) {
        $tickers[] = 'AMEX:' . $sym;
    } else {
        $tickers[] = 'NASDAQ:' . $sym;
    }
}

if ($extraRaw !== '') {
    foreach (array_slice(explode(',', $extraRaw), 0, 40) as $item) {
        $parts = explode(':', $item);
        $sym = strtoupper(preg_replace('/[^A-Z0-9._-]/', '', $parts[0] ?? ''));
        $reg = (isset($parts[2]) && $parts[2] === 'indonesia') ? 'indonesia' : 'global';
        if ($sym && !isset($symRegion[$sym])) {
            $symRegion[$sym] = $reg;
            if ($reg === 'indonesia') {
                $tickers[] = 'IDX:' . $sym;
            } else {
                $tickers[] = 'NASDAQ:' . $sym;
                $tickers[] = 'NYSE:' . $sym;
                $tickers[] = 'AMEX:' . $sym;
            }
        }
    }
}

$usdIdrRate = get_live_usd_idr();
$payload = json_encode([
    'symbols' => ['tickers' => array_values(array_unique($tickers))],
    'columns' => ['name', 'close', 'change', 'change_abs', 'high', 'low', 'volume', 'logoid', 'currency', 'price_52_week_high', 'price_52_week_low']
]);

list($tvCode, $tvCt, $tvBody) = http_request(
    'https://scanner.tradingview.com/global/scan',
    'POST',
    $payload,
    ['Content-Type: text/plain'],
    6
);

$quotes = [];
if ($tvCode >= 200 && $tvCode < 300 && $tvBody) {
    $parsed = @json_decode($tvBody, true);
    foreach (($parsed['data'] ?? []) as $row) {
        $d = $row['d'] ?? null;
        if (!is_array($d) || count($d) < 3) continue;
        $sym = strtoupper(trim((string)($d[0] ?? '')));
        if (!$sym) continue;
        $close = (float)($d[1] ?? 0);
        if ($close <= 0) continue;

        $fullSym = (string)($row['s'] ?? '');
        $isIdr = (strpos($fullSym, 'IDX:') === 0) || (strtoupper((string)($d[8] ?? '')) === 'IDR') || (($symRegion[$sym] ?? '') === 'indonesia');
        $div = $isIdr ? $usdIdrRate : 1.0;

        $priceUsdRaw = $close / $div;
        $priceUsd = $priceUsdRaw >= 1 ? round($priceUsdRaw, 2) : round($priceUsdRaw, 4);
        $priceIdr = $isIdr ? (int)round($close) : (int)round($priceUsdRaw * $usdIdrRate);
        $changePct = isset($d[2]) && is_numeric($d[2]) ? round((float)$d[2], 2) : 0.0;
        $changeUsd = isset($d[3]) && is_numeric($d[3])
            ? round((float)$d[3] / $div, $priceUsd < 1 ? 4 : 2)
            : round(($priceUsd * $changePct) / 100, $priceUsd < 1 ? 4 : 2);
        $volShares = isset($d[6]) && is_numeric($d[6]) ? (float)$d[6] : 0.0;
        $volRawUsd = $volShares > 0 ? (int)round($volShares * $priceUsdRaw) : 0;

        $slug = $REGISTRY[$sym]['slug'] ?? (is_string($d[7] ?? null) ? trim($d[7]) : '');
        $q = [
            'symbol' => $sym,
            'region' => $isIdr ? 'indonesia' : 'global',
            'currency' => $isIdr ? 'IDR' : 'USD',
            'priceUsd' => $priceUsd,
            'priceIdr' => $priceIdr,
            'change24h' => $changePct,
            'changeUsd' => $changeUsd,
        ];
        if (isset($d[4]) && is_numeric($d[4]) && $d[4] > 0) $q['high24h'] = round((float)$d[4] / $div, $priceUsd < 1 ? 4 : 2);
        if (isset($d[5]) && is_numeric($d[5]) && $d[5] > 0) $q['low24h'] = round((float)$d[5] / $div, $priceUsd < 1 ? 4 : 2);
        if (isset($d[9]) && is_numeric($d[9]) && $d[9] > 0) $q['week52High'] = round((float)$d[9] / $div, $priceUsd < 1 ? 4 : 2);
        if (isset($d[10]) && is_numeric($d[10]) && $d[10] > 0) $q['week52Low'] = round((float)$d[10] / $div, $priceUsd < 1 ? 4 : 2);
        if ($volRawUsd > 0) {
            $q['volumeRawUsd'] = $volRawUsd;
            $q['volume24h'] = format_compact_usd($volRawUsd);
        }
        if ($slug) {
            $q['tvSlug'] = $slug;
            $q['logoUrl'] = 'https://s3-symbol-logo.tradingview.com/' . $slug . '--big.svg';
        }
        $quotes[$sym] = $q;
    }
}

echo json_encode([
    'success' => count($quotes) > 0,
    'cached' => false,
    'updatedAt' => (int)(microtime(true) * 1000),
    'usdIdrRate' => $usdIdrRate,
    'quotes' => $quotes
]);
