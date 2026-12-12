<?php

namespace Tualo\Office\DSPivotPanel\Commandline;

use Tualo\Office\Basic\CommandLineInstallSQL;
use Tualo\Office\Basic\ICommandline;

class Install extends CommandLineInstallSQL implements ICommandline
{
    public static function getDir(): string
    {
        return dirname(__DIR__);
    }

    public static function exitOnError(): bool
    {
        return true;
    }

    public static $shortName = 'ds-pivot-panel';
    public static $files = [
        'install/ds_pivot_panel_preset' => 'Create and register the DS pivot preset dataset',
        'install/ds_pivot_panel_user_view' => 'Create private pivot views',
        'install/ds_pivot_panel_list' => 'Register preset list base classes',
    ];
}
