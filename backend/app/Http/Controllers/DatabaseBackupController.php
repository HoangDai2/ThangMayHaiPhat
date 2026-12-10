<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use PDO;

class DatabaseBackupController extends Controller
{
    public function download(Request $request)
    {
        $expectedSecret = (string) env('DB_BACKUP_SECRET', '');
        if ($expectedSecret === '') {
            return response()->json([
                'message' => 'DB_BACKUP_SECRET chưa được cấu hình trên server.',
            ], 403);
        }

        $providedSecret = (string) ($request->header('X-Backup-Secret') ?? $request->input('secret', ''));
        if ($providedSecret === '' || !hash_equals($expectedSecret, $providedSecret)) {
            return response()->json([
                'message' => 'Mã bí mật không chính xác.',
            ], 403);
        }

        @set_time_limit(300);

        $pdo = DB::connection()->getPdo();
        $dbName = DB::connection()->getDatabaseName();

        $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);

        $sql = "-- Database Backup: {$dbName}\n";
        $sql .= "-- Generated at: " . now()->toDateTimeString() . "\n\n";
        $sql .= "SET FOREIGN_KEY_CHECKS=0;\n";
        $sql .= "SET SQL_MODE=\"NO_AUTO_VALUE_ON_ZERO\";\n\n";

        foreach ($tables as $table) {
            $escapedTable = str_replace('`', '``', $table);
            $createStmt = $pdo->query("SHOW CREATE TABLE `{$escapedTable}`")->fetch(PDO::FETCH_ASSOC);
            $createSql = $createStmt['Create Table'] ?? ($createStmt['Create View'] ?? null);

            if (!$createSql) {
                continue;
            }

            $sql .= "-- --------------------------------------------------------\n";
            $sql .= "-- Table structure for `{$escapedTable}`\n";
            $sql .= "-- --------------------------------------------------------\n\n";
            $sql .= "DROP TABLE IF EXISTS `{$escapedTable}`;\n";
            $sql .= $createSql . ";\n\n";

            // Skip data dump for views
            if (isset($createStmt['Create View'])) {
                continue;
            }

            $rows = $pdo->query("SELECT * FROM `{$escapedTable}`", PDO::FETCH_ASSOC);
            $batch = [];
            $columnsList = null;

            foreach ($rows as $row) {
                if ($columnsList === null) {
                    $cols = array_map(fn ($col) => '`' . str_replace('`', '``', $col) . '`', array_keys($row));
                    $columnsList = implode(', ', $cols);
                }

                $values = array_map(function ($val) use ($pdo) {
                    if ($val === null) {
                        return 'NULL';
                    }
                    if (is_int($val) || is_float($val)) {
                        return (string) $val;
                    }
                    return $pdo->quote((string) $val);
                }, array_values($row));

                $batch[] = '(' . implode(', ', $values) . ')';

                if (count($batch) >= 200) {
                    $sql .= "INSERT INTO `{$escapedTable}` ({$columnsList}) VALUES\n" . implode(",\n", $batch) . ";\n";
                    $batch = [];
                }
            }

            if (!empty($batch)) {
                $sql .= "INSERT INTO `{$escapedTable}` ({$columnsList}) VALUES\n" . implode(",\n", $batch) . ";\n";
            }

            $sql .= "\n";
        }

        $sql .= "SET FOREIGN_KEY_CHECKS=1;\n";

        $timestamp = now()->format('Y-m-d_H-i-s');
        $useGzip = function_exists('gzencode');
        $content = $useGzip ? gzencode($sql, 9) : $sql;
        $ext = $useGzip ? 'sql.gz' : 'sql';
        $filename = "backup_{$dbName}_{$timestamp}.{$ext}";

        return response($content, 200, [
            'Content-Type' => $useGzip ? 'application/gzip' : 'application/sql',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Cache-Control' => 'no-store, no-cache, must-revalidate',
        ]);
    }
}
