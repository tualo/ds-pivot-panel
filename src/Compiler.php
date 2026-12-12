<?php

namespace Tualo\Office\DSPivotPanel;

use Tualo\Office\ExtJSCompiler\CompilerHelper;
use Tualo\Office\ExtJSCompiler\ICompiler;

class Compiler implements ICompiler
{
    public static function getFiles(): array
    {
        return CompilerHelper::getFiles(__DIR__, 'ds-pivot-panel', 10003);
    }
}
