<?php
/**
 * PHP 7.4 compatibility shims for PHP 8+ functions used in this codebase.
 *
 * Loaded from lib/config.php before anything else so every controller sees the
 * polyfills regardless of how it was reached.
 */

if (!function_exists('str_contains')) {
    /**
     * @param string $haystack
     * @param string $needle
     * @return bool
     */
    function str_contains($haystack, $needle) {
        return $needle === '' || strpos($haystack, $needle) !== false;
    }
}

if (!function_exists('str_starts_with')) {
    function str_starts_with($haystack, $needle) {
        return $needle === '' || strncmp($haystack, $needle, strlen($needle)) === 0;
    }
}

if (!function_exists('str_ends_with')) {
    function str_ends_with($haystack, $needle) {
        if ($needle === '' || $needle === $haystack) return true;
        $nl = strlen($needle);
        $hl = strlen($haystack);
        if ($nl > $hl) return false;
        return substr_compare($haystack, $needle, -$nl) === 0;
    }
}

if (!function_exists('array_is_list')) {
    function array_is_list(array $arr) {
        if ($arr === []) return true;
        $i = 0;
        foreach ($arr as $k => $_) {
            if ($k !== $i) return false;
            $i++;
        }
        return true;
    }
}
