<?php
// Audit of the server code: every function that is called must exist. PHP only notices a missing function at the moment
// a user reaches that line (the page then fails with an error 500), so nothing warns about it beforehand.
//   php php_calls.php <folder with the .php files> [more folders]
$defined = []; $calls = []; $files = [];
foreach (array_slice($argv, 1) as $dir) foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir)) as $f) if (substr($f, -4) === '.php' && strpos($f, '/vendor/') === false) $files[] = (string)$f;
foreach ($files as $f) { $t = token_get_all(file_get_contents($f)); $n = count($t);
  $sig = function ($i, $d) use ($t, $n) { for ($i += $d; $i >= 0 && $i < $n; $i += $d) { if (is_array($t[$i]) && in_array($t[$i][0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT])) continue; return $i; } return -1; };
  for ($i = 0; $i < $n; $i++) { if (!is_array($t[$i])) continue; [$id, $txt, $line] = $t[$i];
    if ($id === T_FUNCTION) { $j = $sig($i, 1); if ($j >= 0 && $t[$j] === '&') $j = $sig($j, 1); if ($j >= 0 && is_array($t[$j]) && $t[$j][0] === T_STRING) $defined[strtolower($t[$j][1])] = true; continue; }
    if ($id === T_STRING || (defined('T_NAME_FULLY_QUALIFIED') && $id === T_NAME_FULLY_QUALIFIED)) { $nx = $sig($i, 1); if ($nx < 0 || $t[$nx] !== '(') continue; $pv = $sig($i, -1);
      if ($pv >= 0) { $p = $t[$pv]; if (is_array($p) && in_array($p[0], [T_FUNCTION, T_NEW, T_OBJECT_OPERATOR, T_DOUBLE_COLON, T_CLASS, T_CONST, defined('T_NULLSAFE_OBJECT_OPERATOR') ? T_NULLSAFE_OBJECT_OPERATOR : -1, defined('T_FN') ? T_FN : -1])) continue; if ($p === '&' ) { $pp = $sig($pv, -1); if ($pp >= 0 && is_array($t[$pp]) && $t[$pp][0] === T_FUNCTION) continue; } }
      $calls[] = [ltrim(strtolower($txt), '\\'), basename($f), $line]; } } }
$bad = []; foreach ($calls as [$name, $f, $line]) { if (isset($defined[$name]) || function_exists($name) || in_array($name, ['isset', 'empty', 'unset', 'list', 'array', 'exit', 'die', 'eval', 'match', 'fn', 'static', 'self', 'parent', 'print', 'echo', 'include', 'require', 'declare'])) continue; $bad[$name][] = "$f:$line"; }
echo count($files) . " files, " . count($defined) . " functions defined, " . count($calls) . " calls checked\n";
echo "Calls to functions that do not exist: " . count($bad) . "\n"; foreach ($bad as $k => $w) echo "  $k   " . implode('  ', array_slice($w, 0, 4)) . "\n";
exit($bad ? 1 : 0);
