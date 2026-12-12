<?php

namespace Tualo\Office\DSPivotPanel;

use RuntimeException;
use Tualo\Office\Basic\TualoApplication;
use Tualo\Office\ExtJSCompiler\CompilerHelper;
use Tualo\Office\ExtJSCompiler\ICompiler;

class Compiler implements ICompiler
{
    public static function getFiles(): array
    {
        $files = CompilerHelper::getFiles(__DIR__, 'ds-pivot-panel', 10003);
        $db = TualoApplication::get('session')?->getDB();
        if ($db === null) return $files;

        $installed = $db->direct("SELECT 1 FROM information_schema.tables
            WHERE table_schema = DATABASE() AND table_name = 'ds_pivot_panel_preset'");
        if (!is_array($installed)) throw new RuntimeException('Could not check for the pivot preset table.');
        if ($installed === []) return $files;

        $presets = $db->direct('SELECT id FROM ds_pivot_panel_preset ORDER BY id');
        if (!is_array($presets)) throw new RuntimeException('Could not read pivot presets for compilation.');
        foreach (['classic' => 'Tualo.DSPivotPanel.List', 'modern' => 'Tualo.DataSets.grid.Grid'] as $toolkit => $base) {
            $subfiles = [];
            $subpath = 'Tualo/DSPivotPanel/preset';
            $dir = TualoApplication::get('tempPath') . '/ds-pivot-panel/' . $toolkit . '/' . $subpath;
            foreach ($presets as ['id' => $id]) {
                $name = 'P' . hash('sha256', $id);
                $definition = ['extend' => $base];
                if ($toolkit === 'classic') $definition['pivotPresetId'] = $id;
                $json = json_encode($definition, JSON_THROW_ON_ERROR);
                $file = $dir . '/' . $name . '.js';
                if ((!is_dir($dir) && !mkdir($dir, 0777, true) && !is_dir($dir))
                    || file_put_contents($file, "Ext.define('Tualo.DSPivotPanel.preset.$name', $json);\n") === false) {
                    throw new RuntimeException('Could not write the generated pivot list class.');
                }
                $subfiles[] = ['file' => $file, 'subpath' => $subpath, 'prio' => 1];
            }
            $files[] = ['toolkit' => $toolkit, 'modul' => 'ds-pivot-panel', 'prio' => 10003, 'files' => $subfiles];
        }
        return $files;
    }
}
